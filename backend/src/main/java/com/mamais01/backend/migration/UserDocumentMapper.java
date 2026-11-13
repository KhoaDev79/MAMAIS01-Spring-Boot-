package com.mamais01.backend.migration;

import com.mamais01.backend.user.dto.UserImportRecord;
import org.bson.Document;
import org.bson.types.ObjectId;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 * Chuyển document "users" thô của MongoDB thành {@link UserImportRecord}.
 * Đọc document thô (không qua model User) để không bỏ sót trường nào (mật khẩu, googleId, token đặt lại mật khẩu...).
 * Giá trị thiếu dùng đúng mặc định mà ứng dụng cũ đang dùng.
 */
final class UserDocumentMapper {

    private UserDocumentMapper() {
    }

    static UserImportRecord map(Document d) {
        String id = idOf(d.get("_id"));
        String email = d.getString("email");
        if (email == null || email.isBlank()) throw new IllegalArgumentException("thiếu email");
        String password = d.getString("password");
        if (password == null || password.isBlank()) throw new IllegalArgumentException("thiếu mật khẩu");

        String name = d.getString("name");
        if (name == null || name.isBlank()) name = email.substring(0, email.indexOf('@') > 0 ? email.indexOf('@') : email.length());

        List<UserImportRecord.Address> addresses = new ArrayList<>();
        for (Document a : d.getList("addresses", Document.class, List.of())) {
            addresses.add(new UserImportRecord.Address(
                    a.getString("fullName"), a.getString("phone"), a.getString("street"), a.getString("ward"),
                    blankToNull(a.getString("district")), a.getString("province"), Boolean.TRUE.equals(a.getBoolean("isDefault"))));
        }
        // Cùng quy tắc với lúc lưu hồ sơ: đúng 1 địa chỉ mặc định (dữ liệu cũ có thể thiếu do lỗi 2.3a)
        int defaultIndex = com.mamais01.backend.user.entity.UserEntity.defaultAddressIndex(
                addresses.stream().map(UserImportRecord.Address::isDefault).toList());
        for (int i = 0; i < addresses.size(); i++) {
            UserImportRecord.Address x = addresses.get(i);
            addresses.set(i, new UserImportRecord.Address(x.fullName(), x.phone(), x.street(), x.ward(), x.district(),
                    x.province(), i == defaultIndex));
        }
        List<String> wishlist = new ArrayList<>();
        for (Object p : d.getList("wishlist", Object.class, List.of())) {
            String pid = idOf(p);
            if (pid != null && !wishlist.contains(pid)) wishlist.add(pid); // bỏ trùng, giữ thứ tự
        }

        Instant createdAt = toInstant(d.get("createdAt"));
        Instant updatedAt = toInstant(d.get("updatedAt"));
        if (createdAt == null) createdAt = updatedAt != null ? updatedAt : Instant.now();
        if (updatedAt == null) updatedAt = createdAt;

        return new UserImportRecord(
                id, name, email, password,
                "admin".equals(d.getString("role")) ? "admin" : "user",
                nullToEmpty(d.getString("avatar")),
                nullToEmpty(d.getString("phone")),
                !Boolean.FALSE.equals(d.getBoolean("isActive")),
                blankToNull(d.getString("googleId")),
                "google".equals(d.getString("authProvider")) ? "google" : "local",
                blankToNull(d.getString("resetPasswordToken")),
                toInstant(d.get("resetPasswordExpire")),
                addresses, wishlist, createdAt, updatedAt);
    }

    static String idOf(Object value) {
        if (value instanceof ObjectId oid) return oid.toHexString();
        return value == null ? null : value.toString();
    }

    private static Instant toInstant(Object value) {
        if (value instanceof Date date) return date.toInstant();
        if (value instanceof Instant instant) return instant;
        return null;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
