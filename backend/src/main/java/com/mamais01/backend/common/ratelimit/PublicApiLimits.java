package com.mamais01.backend.common.ratelimit;

import com.mamais01.backend.common.web.ClientIp;
import com.mamais01.backend.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

/**
 * Giới hạn tần suất theo IP cho các API công khai dễ bị lạm dụng (không cần đăng nhập):
 * <ul>
 *   <li>Đặt hàng — bot đặt đơn COD ảo để giữ hết tồn kho.</li>
 *   <li>Tra cứu đơn — dò mã đơn DH+ngày+số thứ tự với 1 SĐT để xem đơn người khác.</li>
 *   <li>Kiểm tra mã giảm giá — dò mã.</li>
 * </ul>
 * Vượt mức → 429. Ngưỡng cấu hình được qua {@code security.rate-limit.*}.
 */
@Component
public class PublicApiLimits {

    private final RateLimiter limiter;
    private final ClientIp clientIp;
    private final int ordersPer10Min;
    private final int ordersPerDay;
    private final int trackPer10Min;
    private final int couponPer10Min;

    public PublicApiLimits(RateLimiter limiter, ClientIp clientIp,
                           @Value("${security.rate-limit.order-create.per-10min:10}") int ordersPer10Min,
                           @Value("${security.rate-limit.order-create.per-day:50}") int ordersPerDay,
                           @Value("${security.rate-limit.order-track.per-10min:20}") int trackPer10Min,
                           @Value("${security.rate-limit.coupon-validate.per-10min:30}") int couponPer10Min) {
        this.limiter = limiter;
        this.clientIp = clientIp;
        this.ordersPer10Min = ordersPer10Min;
        this.ordersPerDay = ordersPerDay;
        this.trackPer10Min = trackPer10Min;
        this.couponPer10Min = couponPer10Min;
    }

    public void orderCreate(HttpServletRequest request) {
        enforce("order-create", request, List.of(
                new RateLimiter.Limit("10min", Duration.ofMinutes(10), ordersPer10Min),
                new RateLimiter.Limit("day", Duration.ofDays(1), ordersPerDay)),
                "Bạn đặt quá nhiều đơn trong thời gian ngắn, vui lòng thử lại sau ít phút hoặc liên hệ shop");
    }

    public void orderTrack(HttpServletRequest request) {
        enforce("order-track", request, List.of(new RateLimiter.Limit("10min", Duration.ofMinutes(10), trackPer10Min)),
                "Bạn tra cứu quá nhiều lần, vui lòng thử lại sau ít phút");
    }

    public void couponValidate(HttpServletRequest request) {
        enforce("coupon-validate", request, List.of(new RateLimiter.Limit("10min", Duration.ofMinutes(10), couponPer10Min)),
                "Bạn thử mã giảm giá quá nhiều lần, vui lòng thử lại sau ít phút");
    }

    private void enforce(String group, HttpServletRequest request, List<RateLimiter.Limit> limits, String message) {
        if (!limiter.check(group, clientIp.of(request), limits).allowed()) {
            throw ApiException.tooManyRequests(message);
        }
    }
}
