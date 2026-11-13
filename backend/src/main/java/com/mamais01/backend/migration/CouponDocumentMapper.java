package com.mamais01.backend.migration;

import com.mamais01.backend.coupon.dto.CouponImportRecord;
import org.bson.Document;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Set;

/**
 * Đọc 1 document {@code coupons} của MongoDB thành {@link CouponImportRecord}.
 * Dữ liệu cũ không đồng nhất (số khi là Double khi là Integer, có / không có expiresAt) → chuẩn hóa ở đây.
 * Dữ liệu sai nghiệp vụ (phần trăm > 100, đã dùng nhiều hơn số lượt...) → báo lỗi rõ ràng, KHÔNG tự sửa âm thầm.
 */
final class CouponDocumentMapper {

    /** C1: mã chuyển sang mặc định mỗi khách dùng 1 lần (người dùng đã duyệt 2026-11-13). */
    static final int DEFAULT_PER_USER_LIMIT = 1;
    private static final Set<String> TYPES = Set.of("percent", "fixed");

    private CouponDocumentMapper() {
    }

    static CouponImportRecord map(Document d) {
        String id = UserDocumentMapper.idOf(d.get("_id"));
        String code = d.getString("code");
        if (code == null || code.isBlank()) throw new IllegalArgumentException("thiếu mã (code)");
        code = code.trim().toUpperCase();
        if (code.length() > 50) throw new IllegalArgumentException("mã dài quá 50 ký tự");

        String type = d.getString("discountType");
        if (!TYPES.contains(type)) throw new IllegalArgumentException("loại giảm giá không hợp lệ: " + type);
        BigDecimal value = money(d.get("discountValue"));
        if (value == null || value.signum() < 0) throw new IllegalArgumentException("thiếu hoặc sai giá trị giảm");
        if ("percent".equals(type) && value.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException("giảm phần trăm lớn hơn 100");
        }
        BigDecimal minOrder = money(d.get("minOrderValue"));
        Integer maxUses = intOrNull(d.get("maxUses"));
        int usedCount = d.get("usedCount") instanceof Number n ? n.intValue() : 0;
        if (usedCount < 0) throw new IllegalArgumentException("usedCount âm");
        if (maxUses != null && usedCount > maxUses) throw new IllegalArgumentException("đã dùng nhiều hơn số lượt cho phép");

        List<String> usedBy = new ArrayList<>();
        for (Object u : d.getList("usedBy", Object.class, List.of())) {
            String uid = UserDocumentMapper.idOf(u);
            if (uid != null && !uid.isBlank()) usedBy.add(uid);
        }
        // usedBy có thể nhiều hơn usedCount nếu dữ liệu cũ lệch: tin usedCount (con số dùng để chặn lượt), cắt bớt
        if (usedBy.size() > usedCount) usedBy = new ArrayList<>(usedBy.subList(0, usedCount));
        int anonymous = usedCount - usedBy.size();

        Instant createdAt = toInstant(d.get("createdAt"));
        Instant updatedAt = toInstant(d.get("updatedAt"));
        if (createdAt == null) createdAt = updatedAt != null ? updatedAt : Instant.EPOCH;
        if (updatedAt == null) updatedAt = createdAt;

        String description = d.getString("description");
        return new CouponImportRecord(id, code, description == null ? "" : description, type, value,
                minOrder == null ? BigDecimal.ZERO.setScale(2) : minOrder, money(d.get("maxDiscount")), maxUses, usedCount,
                DEFAULT_PER_USER_LIMIT, toInstant(d.get("expiresAt")), !Boolean.FALSE.equals(d.getBoolean("isActive")),
                usedBy, anonymous, createdAt, updatedAt);
    }

    /** Tiền: Double / Integer / Long / Decimal128 → BigDecimal 2 chữ số thập phân (như cột numeric(12,2)). */
    static BigDecimal money(Object v) {
        if (v == null) return null;
        BigDecimal b;
        if (v instanceof org.bson.types.Decimal128 dec) b = dec.bigDecimalValue();
        else if (v instanceof Double || v instanceof Float) b = BigDecimal.valueOf(((Number) v).doubleValue());
        else if (v instanceof Number n) b = BigDecimal.valueOf(n.longValue());
        else throw new IllegalArgumentException("giá trị tiền không phải số: " + v);
        return b.setScale(2, RoundingMode.HALF_UP);
    }

    private static Integer intOrNull(Object v) {
        return v instanceof Number n ? n.intValue() : null;
    }

    private static Instant toInstant(Object v) {
        return v instanceof Date date ? date.toInstant() : null;
    }
}
