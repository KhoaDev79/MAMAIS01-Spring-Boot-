package com.mamais01.backend.coupon.service;

import com.mamais01.backend.coupon.dto.CouponImportRecord;
import com.mamais01.backend.coupon.entity.CouponEntity;
import com.mamais01.backend.coupon.entity.CouponUsageEntity;
import com.mamais01.backend.coupon.repository.CouponJpaRepository;
import com.mamais01.backend.coupon.repository.CouponUsageRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Nhập mã giảm giá vào PostgreSQL (chuyển dữ liệu từ MongoDB). Chạy lại an toàn; mặc định KHÔNG ghi đè mã đã có ở
 * PostgreSQL (sau khi website chuyển sang PostgreSQL, đó mới là dữ liệu mới nhất).
 * Mỗi phần tử {@code usedBy} cũ thành 1 lượt dùng (không có mã đơn); lượt không rõ ai dùng thành lượt "ẩn danh",
 * để tổng lượt trong {@code coupon_usages} luôn khớp {@code used_count}.
 */
@Service
public class CouponImportService {

    public enum Result { CREATED, UPDATED, UNCHANGED, KEPT_TARGET }

    private final CouponJpaRepository coupons;
    private final CouponUsageRepository usages;
    private final UserAccountService accounts;

    public CouponImportService(CouponJpaRepository coupons, CouponUsageRepository usages, UserAccountService accounts) {
        this.coupons = coupons;
        this.usages = usages;
        this.accounts = accounts;
    }

    /**
     * Tài khoản trong usedBy không còn tồn tại ở PostgreSQL → tính là lượt ẩn danh (giữ đúng tổng số lượt,
     * không vướng khóa ngoại user_id).
     */
    @Transactional(readOnly = true)
    public CouponImportRecord resolveUsers(CouponImportRecord r) {
        List<String> known = new ArrayList<>();
        for (String uid : r.usedByUserIds()) {
            if (accounts.findEmailById(uid).isPresent()) known.add(uid);
        }
        return withUses(r, known, r.anonymousUses() + (r.usedByUserIds().size() - known.size()));
    }

    @Transactional
    public Result upsert(CouponImportRecord source, boolean overwriteExisting) {
        CouponImportRecord r = normalize(resolveUsers(source));
        Optional<CouponImportRecord> current = export(r.id());
        if (current.isPresent() && current.get().equals(r)) return Result.UNCHANGED;
        if (current.isPresent() && !overwriteExisting) return Result.KEPT_TARGET;

        CouponEntity c = coupons.findById(r.id()).orElseGet(CouponEntity::new);
        boolean created = c.getId() == null;
        c.setId(r.id());
        c.setCode(r.code());
        c.setDescription(r.description());
        c.setDiscountType(r.discountType());
        c.setDiscountValue(r.discountValue());
        c.setMinOrderValue(r.minOrderValue());
        c.setMaxDiscount(r.maxDiscount());
        c.setMaxUses(r.maxUses());
        c.setUsedCount(r.usedCount());
        c.setPerUserLimit(r.perUserLimit());
        c.setExpiresAt(r.expiresAt());
        c.setActive(r.active());
        c.setCreatedAt(r.createdAt());
        c.setUpdatedAt(r.updatedAt());
        c.setPreserveTimestamps(true);
        coupons.saveAndFlush(c);

        boolean usagesDiffer = current.isEmpty()
                || !current.get().usedByUserIds().equals(r.usedByUserIds())
                || current.get().anonymousUses() != r.anonymousUses();
        if (usagesDiffer) {
            // Chỉ thay các lượt nhập từ dữ liệu cũ (không gắn đơn); lượt phát sinh thật trên website giữ nguyên
            usages.deleteAll(usages.findByCouponIdOrderByUsedAtAsc(r.id()).stream().filter(u -> u.getOrderId() == null).toList());
            usages.flush();
            for (String uid : r.usedByUserIds()) usages.save(importedUse(r, uid));
            for (int i = 0; i < r.anonymousUses(); i++) usages.save(importedUse(r, null));
            usages.flush();
        }
        return created ? Result.CREATED : Result.UPDATED;
    }

    /** Đọc lại mã từ PostgreSQL ở dạng record để đối chiếu với nguồn. */
    @Transactional(readOnly = true)
    public Optional<CouponImportRecord> export(String id) {
        return coupons.findById(id).map(c -> {
            List<CouponUsageEntity> list = usages.findByCouponIdOrderByUsedAtAsc(id).stream()
                    .filter(u -> u.getOrderId() == null && u.isActive()).toList();
            List<String> byUser = list.stream().map(CouponUsageEntity::getUserId).filter(Objects::nonNull).toList();
            int anonymous = (int) list.stream().filter(u -> u.getUserId() == null && u.getGuestPhone() == null).count();
            return normalize(new CouponImportRecord(c.getId(), c.getCode(), c.getDescription(), c.getDiscountType(),
                    c.getDiscountValue(), c.getMinOrderValue(), c.getMaxDiscount(), c.getMaxUses(), c.getUsedCount(),
                    c.getPerUserLimit(), c.getExpiresAt(), c.isActive(), byUser, anonymous, c.getCreatedAt(), c.getUpdatedAt()));
        });
    }

    @Transactional(readOnly = true)
    public long count() {
        return coupons.count();
    }

    @Transactional(readOnly = true)
    public long countUsages() {
        return usages.count();
    }

    /** So sánh cùng độ chính xác: tiền 2 chữ số thập phân, thời gian tới mili giây. */
    public static CouponImportRecord normalize(CouponImportRecord r) {
        return new CouponImportRecord(r.id(), r.code(), r.description(), r.discountType(), money(r.discountValue()),
                money(r.minOrderValue()), money(r.maxDiscount()), r.maxUses(), r.usedCount(), r.perUserLimit(),
                millis(r.expiresAt()), r.active(), List.copyOf(r.usedByUserIds()), r.anonymousUses(),
                millis(r.createdAt()), millis(r.updatedAt()));
    }

    private static CouponImportRecord withUses(CouponImportRecord r, List<String> users, int anonymous) {
        return new CouponImportRecord(r.id(), r.code(), r.description(), r.discountType(), r.discountValue(),
                r.minOrderValue(), r.maxDiscount(), r.maxUses(), r.usedCount(), r.perUserLimit(), r.expiresAt(),
                r.active(), users, anonymous, r.createdAt(), r.updatedAt());
    }

    /** MongoDB không lưu thời điểm từng lượt → dùng thời điểm cập nhật mã cuối cùng làm mốc. */
    private static CouponUsageEntity importedUse(CouponImportRecord r, String userId) {
        CouponUsageEntity u = new CouponUsageEntity(r.id(), userId, null, null);
        u.setUsedAt(millis(r.updatedAt()));
        return u;
    }

    private static BigDecimal money(BigDecimal v) {
        return v == null ? null : v.setScale(2, RoundingMode.HALF_UP);
    }

    private static Instant millis(Instant t) {
        return t == null ? null : t.truncatedTo(ChronoUnit.MILLIS);
    }
}
