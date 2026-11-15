package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.entity.UserProfileChangeEntity;
import com.mamais01.backend.user.repository.UserProfileChangeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

/**
 * Sửa hồ sơ khách (task 9.1) — áp quy tắc và ghi nhật ký {@code user_profile_changes} cho mỗi thay đổi.
 *
 * <ul>
 *   <li><b>Khách tự sửa:</b> họ tên, giới tính sửa tự do; <b>ngày sinh chỉ đặt 1 lần</b> (voucher sinh nhật — chống đổi
 *       liên tục để nhận quà); <b>SĐT chỉ thêm khi chưa có</b> (SĐT dùng để tra đơn, nhận diện khách vãng lai khi dùng mã,
 *       chống bom hàng). Email không đổi được ở đây. Quy tắc chỉ kiểm khi giá trị THẬT SỰ đổi → gửi lại giá trị cũ
 *       (form gửi đủ trường) không bị lỗi.</li>
 *   <li><b>Admin sửa</b> (khi khách liên hệ shop): đổi được họ tên, SĐT, ngày sinh, giới tính.</li>
 * </ul>
 * Luôn kiểm tra ở server — giao diện khóa ô chỉ để khách dễ hiểu.
 */
@Service
public class ProfileService {

    private final UserProfileChangeRepository changes;
    private final Clock clock;

    @Autowired
    public ProfileService(UserProfileChangeRepository changes) {
        this(changes, Clock.systemUTC());
    }

    ProfileService(UserProfileChangeRepository changes, Clock clock) {
        this.changes = changes;
        this.clock = clock;
    }

    /** Khách tự sửa hồ sơ của mình. {@code null} = không gửi trường đó → giữ nguyên. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void applyOwn(UserEntity u, String name, String phone, String birthDate, String gender) {
        String actor = u.getId();
        if (name != null && !name.trim().replaceAll("\\s+", " ").equals(u.getName())) {
            setName(u, ProfileRules.name(name), actor);
        }
        if (phone != null && !phone.isBlank() && !phone.trim().equals(u.getPhone())) { // gửi lại đúng SĐT cũ → bỏ qua
            String normalized = ProfileRules.phone(phone);
            String current = blankToNull(u.getPhone());
            if (current == null) {
                log(u, "phone", null, normalized, actor);
                u.setPhone(normalized);
            } else if (!normalized.equals(sameFormat(current))) {
                throw ApiException.badRequest("Số điện thoại đã được xác nhận. Để đổi số điện thoại, vui lòng liên hệ shop");
            }
        }
        if (birthDate != null && !birthDate.isBlank()) {
            LocalDate d = ProfileRules.birthDate(birthDate, clock);
            if (u.getBirthDate() == null) {
                log(u, "birthDate", null, d.toString(), actor);
                u.setBirthDate(d);
            } else if (!d.equals(u.getBirthDate())) {
                throw ApiException.badRequest("Ngày sinh chỉ cập nhật được 1 lần. Vui lòng liên hệ shop nếu cần đổi");
            }
        }
        if (gender != null && !gender.isBlank()) setGender(u, ProfileRules.gender(gender), actor);
    }

    /** Admin sửa hồ sơ khách. Chuỗi rỗng ở ngày sinh / giới tính = xóa giá trị. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void applyByAdmin(UserEntity u, String name, String phone, String birthDate, String gender, String adminId) {
        if (name != null && !name.trim().replaceAll("\\s+", " ").equals(u.getName())) setName(u, ProfileRules.name(name), adminId);
        if (phone != null && !phone.trim().equals(Objects.requireNonNullElse(u.getPhone(), ""))) { // gửi lại SĐT cũ → bỏ qua
            String v = phone.isBlank() ? "" : ProfileRules.phone(phone);
            if (!v.equals(Objects.requireNonNullElse(u.getPhone(), ""))) {
                log(u, "phone", blankToNull(u.getPhone()), blankToNull(v), adminId);
                u.setPhone(v);
            }
        }
        if (birthDate != null) {
            LocalDate d = birthDate.isBlank() ? null : ProfileRules.birthDate(birthDate, clock);
            if (!Objects.equals(d, u.getBirthDate())) {
                log(u, "birthDate", str(u.getBirthDate()), str(d), adminId);
                u.setBirthDate(d);
            }
        }
        if (gender != null) {
            if (gender.isBlank()) {
                if (u.getGender() != null) {
                    log(u, "gender", u.getGender(), null, adminId);
                    u.setGender(null);
                }
            } else {
                setGender(u, ProfileRules.gender(gender), adminId);
            }
        }
    }

    /** Ghi nhật ký đổi email (admin đổi email đăng nhập của khách). */
    @Transactional(propagation = Propagation.MANDATORY)
    public void logEmailChange(UserEntity u, String oldEmail, String newEmail, String adminId) {
        log(u, "email", oldEmail, newEmail, adminId);
    }

    @Transactional(readOnly = true)
    public List<UserProfileChangeEntity> history(String userId) {
        return changes.findByUserIdOrderByChangedAtAscIdAsc(userId);
    }

    private void setName(UserEntity u, String v, String actor) {
        log(u, "name", u.getName(), v, actor);
        u.setName(v);
    }

    private void setGender(UserEntity u, String v, String actor) {
        if (v.equals(u.getGender())) return;
        log(u, "gender", u.getGender(), v, actor);
        u.setGender(v);
    }

    private void log(UserEntity u, String field, String oldValue, String newValue, String actor) {
        changes.save(new UserProfileChangeEntity(u.getId(), field, oldValue, newValue, actor));
    }

    /** SĐT cũ có thể lưu kiểu "0901 234 567" → so sánh theo cùng định dạng; SĐT cũ không hợp lệ thì so nguyên văn. */
    private static String sameFormat(String current) {
        try {
            return ProfileRules.phone(current);
        } catch (ApiException e) {
            return current;
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private static String str(LocalDate d) {
        return d == null ? null : d.toString();
    }
}
