package com.mamais01.backend.service;

import com.mamais01.backend.order.service.OrderStatsService;
import com.mamais01.backend.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/** Số liệu cho Dashboard / Reports của admin (task 5.8): đơn hàng tính bằng SQL ở PostgreSQL, sản phẩm ở MongoDB. */
@Service
public class OrderReportService {

    static final int MAX_DAYS = 365;

    private final OrderStatsService stats;
    private final ProductRepository products;

    public OrderReportService(OrderStatsService stats, ProductRepository products) {
        this.stats = stats;
        this.products = products;
    }

    public Map<String, Object> adminStats() {
        Map<String, Object> out = new LinkedHashMap<>(stats.overview());
        out.put("totalProducts", products.countByDeletedAtIsNull());
        return out;
    }

    /** {@code days} ngoài 1..365 được đưa về trong khoảng (tránh truy vấn quá lớn / số âm). */
    public Map<String, Object> adminReports(int days) {
        int d = Math.max(1, Math.min(MAX_DAYS, days));
        return Map.of(
                "revenueByDay", stats.revenueByDay(d),
                "topProducts", stats.topProducts(5),
                "ordersByStatus", stats.ordersByStatus());
    }
}
