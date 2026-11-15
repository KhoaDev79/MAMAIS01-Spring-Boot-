package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Quy tắc hồ sơ khách (task 9.1) — 1 nơi duy nhất, dùng cho cả khách tự sửa lẫn admin sửa.
 * Mọi lỗi trả 400 kèm lý do tiếng Việt.
 */
final class ProfileRules {

    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    static final int MIN_AGE = 13;
    static final Set<String> GENDERS = Set.of("male", "female", "other", "undisclosed");

    /** Chữ cái (kể cả tiếng Việt có dấu), khoảng trắng, dấu nháy, chấm, gạch ngang — không chữ số / ký tự lạ. */
    private static final Pattern NAME = Pattern.compile("^[\\p{L}\\p{M}][\\p{L}\\p{M} .'\\-]*$");

    private ProfileRules() {
    }

    /** Họ tên: bỏ khoảng trắng thừa, 2–100 ký tự, chỉ chữ cái và vài dấu thường gặp. */
    static String name(String raw) {
        String v = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
        if (v.length() < 2 || v.length() > 100) throw ApiException.badRequest("Họ tên phải từ 2 đến 100 ký tự");
        if (!NAME.matcher(v).matches()) throw ApiException.badRequest("Họ tên chỉ gồm chữ cái, không chứa số hay ký tự đặc biệt");
        return v;
    }

    /** SĐT Việt Nam → dạng 0xxxxxxxxx (10 số). Nhận 09…, +849…, 849…, có dấu cách / chấm / gạch. */
    static String phone(String raw) {
        String digits = raw == null ? "" : raw.replaceAll("[\\s.\\-()]", "");
        if (digits.startsWith("+84")) digits = "0" + digits.substring(3);
        else if (digits.startsWith("84") && digits.length() == 11) digits = "0" + digits.substring(2);
        if (!digits.matches("0[35789]\\d{8}")) throw ApiException.badRequest("Số điện thoại không hợp lệ (10 số, ví dụ 0901234567)");
        return digits;
    }

    /** Ngày sinh yyyy-MM-dd: không ở tương lai, không trước 1900, đủ {@value #MIN_AGE} tuổi (theo giờ VN). */
    static LocalDate birthDate(String raw, Clock clock) {
        LocalDate d;
        try {
            d = LocalDate.parse(raw == null ? "" : raw.trim());
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("Ngày sinh không hợp lệ");
        }
        LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
        if (d.isAfter(today)) throw ApiException.badRequest("Ngày sinh không được ở tương lai");
        if (d.isBefore(LocalDate.of(1900, 1, 1))) throw ApiException.badRequest("Ngày sinh không hợp lệ");
        if (d.plusYears(MIN_AGE).isAfter(today)) throw ApiException.badRequest("Bạn cần từ " + MIN_AGE + " tuổi trở lên");
        return d;
    }

    static String gender(String raw) {
        String v = raw == null ? "" : raw.trim().toLowerCase();
        if (!GENDERS.contains(v)) throw ApiException.badRequest("Giới tính không hợp lệ");
        return v;
    }
}
