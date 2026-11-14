package com.mamais01.backend.order.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * Sinh mã đơn dễ đọc cho khách / CSKH (E7): {@code DH} + ngày đặt theo giờ Việt Nam (yyMMdd) + số thứ tự 4+ chữ số,
 * ví dụ {@code DH2611140001}. Số thứ tự lấy từ sequence PostgreSQL {@code order_number_seq}: tăng dần, không bao giờ trùng
 * kể cả khi nhiều đơn được tạo cùng lúc (không cần khóa). Có thể "nhảy số" khi giao dịch bị hủy — đúng như mọi hệ thống
 * dùng sequence, không ảnh hưởng tính duy nhất.
 */
@Component
public class OrderNumberGenerator {

    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyMMdd");

    private final JdbcTemplate jdbc;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public OrderNumberGenerator(JdbcTemplate jdbc) {
        this(jdbc, Clock.system(VIETNAM));
    }

    OrderNumberGenerator(JdbcTemplate jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    public String next() {
        Long seq = jdbc.queryForObject("SELECT nextval('order_number_seq')", Long.class);
        return format(LocalDate.now(clock.withZone(VIETNAM)), seq == null ? 0 : seq);
    }

    /** Mã đơn theo NGÀY ĐẶT thực tế (giờ VN) — dùng khi chuyển đơn cũ để mã phản ánh đúng ngày đặt. */
    public String nextFor(java.time.Instant createdAt) {
        Long seq = jdbc.queryForObject("SELECT nextval('order_number_seq')", Long.class);
        return format(LocalDate.ofInstant(createdAt, VIETNAM), seq == null ? 0 : seq);
    }

    static String format(LocalDate day, long seq) {
        return "DH" + day.format(DAY) + String.format("%04d", seq);
    }
}
