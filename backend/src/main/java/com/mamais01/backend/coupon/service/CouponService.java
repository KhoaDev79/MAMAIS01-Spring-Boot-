package com.mamais01.backend.coupon.service;

import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.entity.CouponEntity;
import com.mamais01.backend.coupon.entity.CouponUsageEntity;
import com.mamais01.backend.coupon.repository.CouponJpaRepository;
import com.mamais01.backend.coupon.repository.CouponUsageRepository;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Coupon;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Mã giảm giá (PostgreSQL) — MỘT bộ quy tắc duy nhất cho: kiểm tra mã ở bước thanh toán, chatbot, và áp mã khi đặt hàng.
 *
 * <p>Quy tắc nghiệp vụ:
 * <ul>
 *   <li>Mã phải đang bật, chưa hết hạn, còn lượt (max_uses), đơn đạt giá trị tối thiểu.</li>
 *   <li>C1: mỗi khách tối đa {@code per_user_limit} lượt — theo tài khoản, khách vãng lai theo số điện thoại.</li>
 *   <li>Tiền giảm: phần trăm (có trần max_discount) hoặc số tiền cố định; KHÔNG BAO GIỜ vượt tiền hàng.</li>
 *   <li>Giành lượt nguyên tử: nhiều khách cùng giành lượt cuối thì chỉ 1 người được.</li>
 *   <li>E3: đơn bị hủy trước khi giao → hoàn lượt.</li>
 * </ul>
 */
@Service
public class CouponService {

    private static final Logger log = LoggerFactory.getLogger(CouponService.class);
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_-]{2,50}$");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final CouponJpaRepository coupons;
    private final CouponUsageRepository usages;

    public CouponService(CouponJpaRepository coupons, CouponUsageRepository usages) {
        this.coupons = coupons;
        this.usages = usages;
    }

    // ===================================================================== Khách hàng / chatbot

    /** Kiểm tra mã cho giỏ hàng có tổng tiền hàng {@code orderTotal} (không biết là ai). */
    @Transactional(readOnly = true)
    public Coupon validateCoupon(String code, double orderTotal) {
        return validateCoupon(code, orderTotal, null);
    }

    /**
     * Cùng 1 câu (và cùng mã 400) cho mã không tồn tại / đã tắt / hết hạn / hết lượt: không để kẻ gian thử hàng loạt mã
     * rồi phân biệt được mã nào có thật trong hệ thống. Kèm giới hạn số lần thử theo IP (PublicApiLimits).
     */
    public static final String UNUSABLE = "Mã giảm giá không hợp lệ hoặc đã hết hạn";

    /** Kiểm tra mã; biết tài khoản thì kiểm tra luôn giới hạn mỗi khách (C1). Không giữ / trừ lượt. */
    @Transactional(readOnly = true)
    public Coupon validateCoupon(String code, double orderTotal, String userId) {
        CouponEntity c = findUsable(code, BigDecimal.valueOf(orderTotal));
        if (c.getMaxUses() != null && c.getUsedCount() >= c.getMaxUses()) {
            throw ApiException.badRequest(UNUSABLE);
        }
        if (userId != null) checkPerCustomerLimit(c, userId, null);
        return toView(c, List.of());
    }

    /** Số tiền giảm (đồng, làm tròn) nếu áp mã cho tiền hàng {@code orderTotal}; không vượt tiền hàng. */
    public long calculateDiscount(Coupon coupon, double orderTotal) {
        return discount(coupon.getDiscountType(), BigDecimal.valueOf(coupon.getDiscountValue()),
                coupon.getMaxDiscount() == null ? null : BigDecimal.valueOf(coupon.getMaxDiscount()),
                BigDecimal.valueOf(orderTotal));
    }

    // ===================================================================== Đặt hàng / hủy đơn

    /**
     * Áp mã vào 1 đơn đang tạo: kiểm tra đủ quy tắc, GIÀNH 1 lượt (nguyên tử), ghi lượt dùng gắn với đơn.
     * Phải gọi trong giao dịch của việc tạo đơn: đơn tạo lỗi → giao dịch rollback → lượt tự được trả lại.
     * Mã không dùng được → 400 kèm lý do (không lặng lẽ bỏ mã — người dùng duyệt 3.0).
     */
    @Transactional
    public AppliedCoupon applyToOrder(String code, double itemsPrice, String userId, String guestPhone, String orderId) {
        String phone = userId == null ? normalizePhone(guestPhone) : null;
        BigDecimal total = BigDecimal.valueOf(itemsPrice);
        CouponEntity c = findUsable(code, total);
        if (userId == null && phone == null && c.getPerUserLimit() != null) {
            throw ApiException.badRequest("Vui lòng nhập số điện thoại hợp lệ để dùng mã giảm giá");
        }

        // 1) Giành lượt trước: câu UPDATE khóa dòng mã tới hết giao dịch → các đơn cùng mã xếp hàng tại đây
        if (coupons.claimUse(c.getId()) == 0) {
            throw ApiException.badRequest(UNUSABLE);
        }
        // 2) Đếm lượt của khách SAU khi đã giữ khóa → 2 đơn cùng lúc của cùng 1 khách không lọt qua giới hạn C1
        checkPerCustomerLimit(c, userId, normalizePhone(guestPhone));
        // 3) Ghi lượt dùng gắn với đơn
        try {
            usages.saveAndFlush(new CouponUsageEntity(c.getId(), userId, phone, orderId));
        } catch (DataIntegrityViolationException e) {
            // Chỉ lỗi "1 đơn đã có lượt của mã này" mới là lỗi nghiệp vụ; lỗi ràng buộc khác là lỗi hệ thống thật
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains("ux_coupon_usages_order_coupon")) {
                throw ApiException.badRequest("Đơn hàng này đã áp dụng mã giảm giá");
            }
            throw e;
        }
        long amount = discount(c.getDiscountType(), c.getDiscountValue(), c.getMaxDiscount(), total);
        return new AppliedCoupon(c.getCode(), amount);
    }

    /**
     * E3: hoàn lượt dùng mã của 1 đơn (đơn bị hủy trước khi giao). Gọi nhiều lần không hoàn trùng.
     * @return số lượt đã hoàn
     */
    @Transactional
    public int releaseForOrder(String orderId) {
        if (orderId == null) return 0;
        List<CouponUsageEntity> active = usages.findActiveByOrderId(orderId);
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        for (CouponUsageEntity u : active) {
            u.setReleasedAt(now);
            usages.saveAndFlush(u);
            coupons.releaseUse(u.getCouponId());
        }
        if (!active.isEmpty()) log.info("Hoàn {} lượt dùng mã cho đơn bị hủy", active.size());
        return active.size();
    }

    // ===================================================================== Quản trị

    @Transactional(readOnly = true)
    public List<Coupon> getAllCoupons() {
        List<CouponEntity> list = coupons.findAllByOrderByCreatedAtDesc();
        Map<String, List<String>> usedBy = usedByUsers(list.stream().map(CouponEntity::getId).toList());
        return list.stream().map(c -> toView(c, usedBy.getOrDefault(c.getId(), List.of()))).toList();
    }

    @Transactional
    public Coupon createCoupon(Coupon in) {
        CouponEntity c = new CouponEntity();
        c.setId(new ObjectId().toHexString());
        c.setPerUserLimit(1); // C1: mặc định mỗi khách 1 lần
        apply(c, in, true);
        save(c);
        return toView(c, List.of());
    }

    @Transactional
    public Coupon updateCoupon(String id, Coupon in) {
        CouponEntity c = load(id);
        apply(c, in, false);
        if (c.getMaxUses() != null && c.getMaxUses() < c.getUsedCount()) {
            throw ApiException.badRequest("Số lượt tối đa không được nhỏ hơn số lượt đã dùng (" + c.getUsedCount() + ")");
        }
        save(c);
        return toView(c, usedByUsers(List.of(id)).getOrDefault(id, List.of()));
    }

    /** Mã đã có người dùng thì không xóa (giữ lịch sử lượt dùng cho đơn / báo cáo) — hãy tắt mã. */
    @Transactional
    public void deleteCoupon(String id) {
        CouponEntity c = load(id);
        if (!usages.findByCouponIdOrderByUsedAtAsc(id).isEmpty()) {
            throw ApiException.badRequest("Mã đã có khách sử dụng nên không thể xóa (để giữ lịch sử đơn hàng). Hãy tắt mã thay vì xóa.");
        }
        coupons.delete(c);
    }

    @Transactional
    public Coupon toggleCoupon(String id) {
        CouponEntity c = load(id);
        c.setActive(!c.isActive());
        coupons.saveAndFlush(c);
        return toView(c, List.of());
    }

    // ===================================================================== Hàm phụ

    /** Mã tồn tại, đang bật, chưa hết hạn, đơn đạt tối thiểu (các điều kiện không đổi theo người dùng). */
    private CouponEntity findUsable(String code, BigDecimal orderTotal) {
        if (code == null || code.isBlank()) throw ApiException.badRequest("Vui lòng nhập mã giảm giá");
        CouponEntity c = coupons.findByCode(code.trim())
                .filter(CouponEntity::isActive)
                .orElseThrow(() -> ApiException.badRequest(UNUSABLE));
        if (c.getExpiresAt() != null && !c.getExpiresAt().isAfter(Instant.now())) {
            throw ApiException.badRequest(UNUSABLE);
        }
        if (orderTotal.compareTo(c.getMinOrderValue()) < 0) {
            throw ApiException.badRequest("Đơn hàng cần tối thiểu " + vnd(c.getMinOrderValue()) + " (tiền hàng) để dùng mã này");
        }
        return c;
    }

    /** C1: số lượt CÒN HIỆU LỰC của khách (tài khoản hoặc SĐT) với mã này chưa vượt giới hạn. */
    private void checkPerCustomerLimit(CouponEntity c, String userId, String phone) {
        Integer limit = c.getPerUserLimit();
        if (limit == null) return;
        long used = (userId == null && phone == null) ? 0
                : usages.countActiveByCustomer(c.getId(), userId == null ? "" : userId, phone == null ? "" : phone);
        // Lượt của đơn đang tạo được ghi SAU bước này, nên số đã dùng phải nhỏ hơn giới hạn
        if (used >= limit) {
            throw ApiException.badRequest(limit == 1 ? "Bạn đã sử dụng mã giảm giá này rồi"
                    : "Bạn đã dùng hết " + limit + " lượt của mã giảm giá này");
        }
    }

    /** Tiền giảm: phần trăm (có trần) hoặc cố định; không vượt tiền hàng; làm tròn tới đồng. */
    static long discount(String type, BigDecimal value, BigDecimal maxDiscount, BigDecimal orderTotal) {
        BigDecimal amount = CouponEntity.TYPE_PERCENT.equals(type)
                ? orderTotal.multiply(value).divide(HUNDRED, 2, RoundingMode.HALF_UP)
                : value;
        if (CouponEntity.TYPE_PERCENT.equals(type) && maxDiscount != null) amount = amount.min(maxDiscount);
        amount = amount.min(orderTotal).max(BigDecimal.ZERO);
        return amount.setScale(0, RoundingMode.HALF_UP).longValueExact();
    }

    /** SĐT Việt Nam → dạng 0xxxxxxxxx (84xxxxxxxxx, +84..., có dấu cách / chấm đều chuẩn hóa). Không hợp lệ → null. */
    public static String normalizePhone(String raw) {
        if (raw == null) return null;
        String digits = raw.replaceAll("\\D", "");
        if (digits.startsWith("84")) digits = "0" + digits.substring(2);
        if (!digits.startsWith("0")) digits = "0" + digits;
        return digits.length() >= 10 && digits.length() <= 11 ? digits : null;
    }

    private void apply(CouponEntity c, Coupon in, boolean creating) {
        if (in == null) throw ApiException.badRequest("Thiếu dữ liệu mã giảm giá");
        if (creating || in.getCode() != null) {
            String code = in.getCode() == null ? "" : in.getCode().trim().toUpperCase();
            if (!CODE_PATTERN.matcher(code).matches()) {
                throw ApiException.badRequest("Mã chỉ gồm chữ không dấu, số, '-' hoặc '_' (2–50 ký tự)");
            }
            if (coupons.existsByCodeExcept(code, c.getId() == null ? "" : c.getId())) {
                throw ApiException.badRequest("Mã giảm giá đã tồn tại");
            }
            c.setCode(code);
        }
        if (in.getDescription() != null) {
            if (in.getDescription().length() > 500) throw ApiException.badRequest("Mô tả quá dài (tối đa 500 ký tự)");
            c.setDescription(in.getDescription());
        }
        if (creating || in.getDiscountType() != null) {
            if (!CouponEntity.TYPE_PERCENT.equals(in.getDiscountType()) && !CouponEntity.TYPE_FIXED.equals(in.getDiscountType())) {
                throw ApiException.badRequest("Loại giảm giá phải là phần trăm (percent) hoặc số tiền (fixed)");
            }
            c.setDiscountType(in.getDiscountType());
        }
        if (creating || in.getDiscountValue() != null) {
            if (in.getDiscountValue() == null || in.getDiscountValue() <= 0) throw ApiException.badRequest("Giá trị giảm phải lớn hơn 0");
            c.setDiscountValue(money(in.getDiscountValue()));
        }
        if (c.isPercent() && c.getDiscountValue().compareTo(HUNDRED) > 0) {
            throw ApiException.badRequest("Giảm theo phần trăm tối đa 100%");
        }
        if (creating || in.getMinOrderValue() != null) {
            double min = in.getMinOrderValue() == null ? 0 : in.getMinOrderValue();
            if (min < 0) throw ApiException.badRequest("Giá trị đơn tối thiểu không được âm");
            c.setMinOrderValue(money(min));
        }
        if (in.getMaxDiscount() != null && in.getMaxDiscount() < 0) throw ApiException.badRequest("Mức giảm tối đa không được âm");
        c.setMaxDiscount(in.getMaxDiscount() == null ? null : money(in.getMaxDiscount()));
        if (in.getMaxUses() != null && in.getMaxUses() < 0) throw ApiException.badRequest("Số lượt tối đa không được âm");
        c.setMaxUses(in.getMaxUses());
        if (in.getPerUserLimit() != null) {
            if (in.getPerUserLimit() < 0) throw ApiException.badRequest("Số lượt mỗi khách không được âm");
            c.setPerUserLimit(in.getPerUserLimit() == 0 ? null : in.getPerUserLimit()); // 0 = không giới hạn
        }
        c.setExpiresAt(in.getExpiresAt());
        if (creating) c.setActive(in.isActive()); // khi sửa: bật / tắt bằng nút riêng (giữ hành vi cũ)
    }

    private void save(CouponEntity c) {
        try {
            coupons.saveAndFlush(c);
        } catch (DataIntegrityViolationException e) {
            throw ApiException.badRequest("Mã giảm giá đã tồn tại hoặc dữ liệu không hợp lệ");
        }
    }

    private CouponEntity load(String id) {
        return coupons.findById(id).orElseThrow(() -> ApiException.notFound("Coupon not found"));
    }

    private Map<String, List<String>> usedByUsers(Collection<String> couponIds) {
        if (couponIds.isEmpty()) return Map.of();
        // 1 truy vấn cho mọi mã (trước đây mỗi mã 1 câu → N+1); giữ thứ tự cũ trước trong từng mã
        return usages.findActiveByCouponIdIn(couponIds).stream()
                .filter(u -> u.getUserId() != null)
                .collect(Collectors.groupingBy(CouponUsageEntity::getCouponId, java.util.LinkedHashMap::new,
                        Collectors.mapping(CouponUsageEntity::getUserId, Collectors.toList())));
    }

    /** Dữ liệu API (giữ nguyên JSON cũ của admin / kiểm tra mã; thêm perUserLimit). */
    static Coupon toView(CouponEntity c, List<String> usedBy) {
        Coupon v = new Coupon();
        v.setId(c.getId());
        v.setCode(c.getCode());
        v.setDescription(c.getDescription());
        v.setDiscountType(c.getDiscountType());
        v.setDiscountValue(c.getDiscountValue().doubleValue());
        v.setMinOrderValue(c.getMinOrderValue().doubleValue());
        v.setMaxDiscount(c.getMaxDiscount() == null ? null : c.getMaxDiscount().doubleValue());
        v.setMaxUses(c.getMaxUses());
        v.setUsedCount(c.getUsedCount());
        v.setUsedBy(new java.util.ArrayList<>(usedBy));
        v.setPerUserLimit(c.getPerUserLimit());
        v.setExpiresAt(c.getExpiresAt());
        v.setActive(c.isActive());
        v.setCreatedAt(c.getCreatedAt());
        v.setUpdatedAt(c.getUpdatedAt());
        return v;
    }

    private static BigDecimal money(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }

    private static String vnd(BigDecimal amount) {
        return NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN")).format(amount.setScale(0, RoundingMode.HALF_UP)) + "đ";
    }
}
