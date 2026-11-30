package com.mamais01.backend.order.service;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Thống kê đơn hàng bằng SQL ở PostgreSQL (task 5.8) — không tải toàn bộ đơn vào bộ nhớ.
 *
 * <ul>
 *   <li><b>Giờ Việt Nam</b> (lỗi #7): "hôm nay", "tháng này", doanh số theo ngày tính theo Asia/Ho_Chi_Minh, không theo
 *       múi giờ máy chủ (Docker chạy UTC → đơn đặt 0h–7h sáng bị tính sang ngày hôm trước).</li>
 *   <li><b>E5 — tách 2 loại doanh thu:</b>
 *     <ul>
 *       <li>Thực thu: tiền ĐÃ THU (lần thanh toán "paid") của đơn không bị hủy — số tiền shop thật sự có.</li>
 *       <li>Dự kiến: giá trị đơn chưa hủy nhưng CHƯA THU (COD đang xử lý / đang giao, chờ chuyển khoản).</li>
 *     </ul>
 *   </li>
 *   <li>Đơn đã hủy nhưng đã thu tiền → đếm riêng "cần hoàn tiền", không tính vào doanh thu.</li>
 *   <li>Doanh số theo ngày: giá trị đơn chưa hủy theo NGÀY ĐẶT (giờ VN), đủ mọi ngày trong khoảng (ngày không có đơn = 0).</li>
 *   <li>Sản phẩm bán chạy: từ ảnh chụp món trong đơn chưa hủy (số lượng + tiền theo GIÁ LÚC BÁN), không phải giá hiện tại.</li>
 * </ul>
 */
@Service
public class OrderStatsService {

    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String NOT_CANCELLED = "o.order_status <> 'cancelled'";

    private final NamedParameterJdbcTemplate jdbc;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public OrderStatsService(NamedParameterJdbcTemplate jdbc) {
        this(jdbc, Clock.system(VIETNAM));
    }

    OrderStatsService(NamedParameterJdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    /** Số liệu thẻ tổng quan. Tiền trả về là số (đồng). */
    @Transactional(readOnly = true)
    public Map<String, Object> overview() {
        LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate prevStart = monthStart.minusMonths(1);
        // So sánh cùng số ngày: 1 → hôm nay của tháng này với 1 → cùng ngày của tháng trước (không so tháng dở với tháng đủ)
        LocalDate prevSameDay = prevStart.plusDays(Math.min(today.getDayOfMonth(), prevStart.lengthOfMonth()) - 1);

        BigDecimal received = money("SELECT coalesce(sum(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id "
                + "WHERE p.status = 'paid' AND " + NOT_CANCELLED, new MapSqlParameterSource());
        BigDecimal expected = money("SELECT coalesce(sum(o.total_price), 0) FROM orders o "
                + "WHERE " + NOT_CANCELLED + " AND o.payment_status IN ('pending', 'failed')", new MapSqlParameterSource());
        BigDecimal month = receivedBetween(monthStart, today);
        BigDecimal prev = receivedBetween(prevStart, prevSameDay);

        Map<String, Object> counts = jdbc.queryForMap("SELECT count(*) AS total, "
                + "count(*) FILTER (WHERE order_status = 'pending') AS pending, "
                + "count(*) FILTER (WHERE order_status = 'cancelled' AND payment_status = 'paid') AS refund "
                + "FROM orders", new MapSqlParameterSource());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalRevenue", received.doubleValue());
        out.put("expectedRevenue", expected.doubleValue());
        out.put("monthRevenue", month.doubleValue());
        out.put("revenueGrowth", growth(month, prev));
        out.put("totalOrders", ((Number) counts.get("total")).longValue());
        out.put("pendingOrders", ((Number) counts.get("pending")).longValue());
        out.put("refundPendingOrders", ((Number) counts.get("refund")).longValue());
        return out;
    }

    /** Doanh số theo ngày đặt (giờ VN), đủ {@code days} ngày gần nhất tính cả hôm nay. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> revenueByDay(int days) {
        LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
        LocalDate from = today.minusDays(days - 1L);
        MapSqlParameterSource p = new MapSqlParameterSource()
                .addValue("from", Timestamp.from(from.atStartOfDay(VIETNAM).toInstant()))
                .addValue("to", Timestamp.from(today.plusDays(1).atStartOfDay(VIETNAM).toInstant()));
        Map<String, Object[]> byDay = new LinkedHashMap<>();
        jdbc.query("SELECT to_char(o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS d, "
                + "sum(o.total_price) AS revenue, count(*) AS orders FROM orders o "
                + "WHERE " + NOT_CANCELLED + " AND o.created_at >= :from AND o.created_at < :to GROUP BY 1", p,
                rs -> {
                    byDay.put(rs.getString("d"), new Object[]{rs.getBigDecimal("revenue"), rs.getLong("orders")});
                });
        List<Map<String, Object>> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(today); d = d.plusDays(1)) {
            Object[] v = byDay.get(d.toString());
            out.add(Map.of("_id", d.toString(),
                    "revenue", v == null ? 0.0 : ((BigDecimal) v[0]).doubleValue(),
                    "orders", v == null ? 0L : (Long) v[1]));
        }
        return out;
    }

    /** Số đơn theo trạng thái (mọi thời gian). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> ordersByStatus() {
        return jdbc.query("SELECT order_status, count(*) AS c FROM orders GROUP BY order_status ORDER BY order_status",
                new MapSqlParameterSource(),
                (rs, i) -> Map.<String, Object>of("_id", rs.getString("order_status"), "count", rs.getLong("c")));
    }

    /** Sản phẩm bán chạy theo số lượng trong đơn chưa hủy; tiền theo giá lúc bán; tên / ảnh lấy từ lần bán gần nhất. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> topProducts(int limit) {
        return jdbc.query("""
                SELECT i.product_id,
                       (array_agg(i.name  ORDER BY o.created_at DESC))[1] AS name,
                       (array_agg(i.image ORDER BY o.created_at DESC))[1] AS image,
                       sum(i.qty) AS sold, sum(i.price * i.qty) AS revenue
                FROM order_items i JOIN orders o ON o.id = i.order_id
                WHERE o.order_status <> 'cancelled'
                GROUP BY i.product_id
                ORDER BY sold DESC, revenue DESC, i.product_id
                LIMIT :limit""", new MapSqlParameterSource("limit", limit),
                (rs, i) -> Map.<String, Object>of(
                        "name", rs.getString("name") == null ? "Unknown" : rs.getString("name"),
                        "image", rs.getString("image") == null ? "" : rs.getString("image"),
                        "totalSold", rs.getLong("sold"),
                        "totalRevenue", rs.getBigDecimal("revenue").doubleValue()));
    }

    private BigDecimal receivedBetween(LocalDate fromDay, LocalDate toDayInclusive) {
        MapSqlParameterSource p = new MapSqlParameterSource()
                .addValue("from", Timestamp.from(fromDay.atStartOfDay(VIETNAM).toInstant()))
                .addValue("to", Timestamp.from(toDayInclusive.plusDays(1).atStartOfDay(VIETNAM).toInstant()));
        return money("SELECT coalesce(sum(p.amount), 0) FROM payments p JOIN orders o ON o.id = p.order_id "
                + "WHERE p.status = 'paid' AND " + NOT_CANCELLED + " AND p.paid_at >= :from AND p.paid_at < :to", p);
    }

    private BigDecimal money(String sql, MapSqlParameterSource p) {
        BigDecimal v = jdbc.queryForObject(sql, p, BigDecimal.class);
        return v == null ? BigDecimal.ZERO : v;
    }

    /** % tăng / giảm, 1 chữ số thập phân. Kỳ trước 0 → 100 nếu kỳ này có thu, 0 nếu không. */
    static double growth(BigDecimal current, BigDecimal previous) {
        if (previous.signum() == 0) return current.signum() > 0 ? 100.0 : 0.0;
        return current.subtract(previous).multiply(BigDecimal.valueOf(100))
                .divide(previous, 1, RoundingMode.HALF_UP).doubleValue();
    }

    /**
     * "Hay được mua cùng" (gợi ý ở giỏ hàng): sản phẩm KHÁC nằm chung đơn (chưa hủy) với bất kỳ sản phẩm nào trong
     * {@code productIds}, kèm số đơn mua chung, nhiều nhất trước. Không gồm chính các sản phẩm truyền vào.
     */
    @Transactional(readOnly = true)
    public Map<String, Long> boughtTogether(java.util.Collection<String> productIds, int limit) {
        if (productIds == null || productIds.isEmpty()) return Map.of();
        String sql = """
                SELECT b.product_id AS pid, COUNT(DISTINCT b.order_id) AS n
                FROM order_items a
                JOIN order_items b ON b.order_id = a.order_id AND b.product_id NOT IN (:ids)
                JOIN orders o ON o.id = a.order_id
                WHERE a.product_id IN (:ids) AND %s
                GROUP BY b.product_id
                ORDER BY n DESC, b.product_id
                LIMIT :limit
                """.formatted(NOT_CANCELLED);
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.query(sql, new MapSqlParameterSource().addValue("ids", productIds).addValue("limit", limit),
                rs -> { out.put(rs.getString("pid"), rs.getLong("n")); });
        return out;
    }

    /**
     * Sản phẩm 1 khách đã mua (đơn chưa hủy) trong {@code days} ngày gần nhất → số lượng đã mua.
     * Dùng cho gợi ý cá nhân: hiểu gu của khách và KHÔNG gợi ý lại món vừa mua.
     */
    @Transactional(readOnly = true)
    public Map<String, Long> recentPurchases(String userId, int days) {
        if (userId == null || userId.isBlank()) return Map.of();
        String sql = """
                SELECT i.product_id AS pid, SUM(i.qty) AS n
                FROM order_items i JOIN orders o ON o.id = i.order_id
                WHERE o.user_id = :uid AND o.created_at >= :since AND %s
                GROUP BY i.product_id
                """.formatted(NOT_CANCELLED);
        Timestamp since = Timestamp.from(clock.instant().minus(java.time.Duration.ofDays(days)));
        Map<String, Long> out = new LinkedHashMap<>();
        jdbc.query(sql, new MapSqlParameterSource().addValue("uid", userId).addValue("since", since),
                rs -> { out.put(rs.getString("pid"), rs.getLong("n")); });
        return out;
    }
}
