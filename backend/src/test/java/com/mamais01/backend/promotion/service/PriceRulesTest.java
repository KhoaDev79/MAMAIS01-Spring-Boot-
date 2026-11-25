package com.mamais01.backend.promotion.service;

import com.mamais01.backend.promotion.service.PriceRules.Quote;
import com.mamais01.backend.promotion.service.PriceRules.Rule;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Quy tắc giá khuyến mãi (hàm thuần): tính %, cố định, giá riêng, không cộng dồn, không làm giá tăng, đúng giờ. */
class PriceRulesTest {

    private static final String P = "aaaaaaaaaaaaaaaaaaaaaaaa";
    private static final Instant NOW = Instant.parse("2026-11-27T05:00:00Z");
    private static final Instant START = NOW.minusSeconds(3600);
    private static final Instant END = NOW.plusSeconds(3600);

    private static Rule rule(long id, String type, double value, int priority, String state, Instant s, Instant e,
                             Map<String, BigDecimal> items) {
        return new Rule(id, "r" + id, "Rule " + id, "CUSTOM", state, type, BigDecimal.valueOf(value), priority, s, e,
                null, null, null, null, items);
    }

    private static Rule percent(long id, double v) {
        return rule(id, "PERCENT", v, 0, "PUBLISHED", START, END, item(null));
    }

    private static Map<String, BigDecimal> item(BigDecimal custom) {
        Map<String, BigDecimal> m = new HashMap<>();
        m.put(P, custom);
        return m;
    }

    private static Quote quote(double price, Double original, Rule... rules) {
        return PriceRules.quote(P, BigDecimal.valueOf(price), original == null ? null : BigDecimal.valueOf(original), NOW, List.of(rules));
    }

    @Test
    void phanTram_lamTronToi1000d_tinhTrenGiaNiemYet() {
        Quote q = quote(199_000, null, percent(1, 30));
        assertThat(q.onPromotion()).isTrue();
        assertThat(q.price()).isEqualByComparingTo("139000"); // 139.300 → 139.000
        assertThat(q.listPrice()).isEqualByComparingTo("199000");
    }

    @Test
    void soTienCoDinh_vaGiaRieng() {
        assertThat(quote(500_000, null, rule(1, "FIXED", 120_000, 0, "PUBLISHED", START, END, item(null))).price())
                .isEqualByComparingTo("380000");
        assertThat(quote(500_000, null, rule(1, "CUSTOM", 0, 0, "PUBLISHED", START, END, item(BigDecimal.valueOf(299_000)))).price())
                .isEqualByComparingTo("299000");
        // CUSTOM nhưng thiếu giá riêng → không áp
        assertThat(quote(500_000, null, rule(1, "CUSTOM", 0, 0, "PUBLISHED", START, END, item(null))).onPromotion()).isFalse();
        // giá riêng ghi đè cả kiểu %
        assertThat(quote(500_000, null, rule(1, "PERCENT", 10, 0, "PUBLISHED", START, END, item(BigDecimal.valueOf(250_000)))).price())
                .isEqualByComparingTo("250000");
    }

    @Test
    void daGiamThuCong_tinhTrenGiaGoc_layGiaThapHon_khongGiamChong() {
        // gốc 1.000.000, đang bán 800.000 (giảm tay 20%)
        Quote q30 = quote(800_000, 1_000_000.0, percent(1, 30));
        assertThat(q30.price()).as("30% trên giá gốc = 700.000 < 800.000").isEqualByComparingTo("700000");
        assertThat(q30.listPrice()).isEqualByComparingTo("1000000");
        Quote q10 = quote(800_000, 1_000_000.0, percent(1, 10));
        assertThat(q10.onPromotion()).as("10% trên giá gốc = 900.000 > giá đang bán → giữ giá thủ công").isFalse();
        assertThat(q10.price()).isEqualByComparingTo("800000");
    }

    @Test
    void nhieuChuongTrinh_chiApGiaThapNhat_bangNhauThiUuTienCaoHon() {
        Rule a = rule(1, "PERCENT", 20, 0, "PUBLISHED", START, END, item(null));
        Rule b = rule(2, "PERCENT", 40, 0, "PUBLISHED", START, END, item(null));
        Quote q = quote(1_000_000, null, a, b);
        assertThat(q.price()).as("không cộng dồn 20% + 40%").isEqualByComparingTo("600000");
        assertThat(q.promotion().id()).isEqualTo(2);

        Rule low = rule(3, "PERCENT", 30, 1, "PUBLISHED", START, END, item(null));
        Rule high = rule(4, "FIXED", 300_000, 9, "PUBLISHED", START, END, item(null));
        assertThat(quote(1_000_000, null, low, high).promotion().id()).as("cùng 700.000 → ưu tiên 9").isEqualTo(4);
    }

    @Test
    void chiApKhiDangActive_dungTungGiay() {
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "DRAFT", START, END, item(null))).onPromotion()).isFalse();
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "PAUSED", START, END, item(null))).onPromotion()).isFalse();
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "ENDED", START, END, item(null))).onPromotion()).isFalse();
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "PUBLISHED", NOW.plusSeconds(1), END, item(null))).onPromotion())
                .as("chưa tới giờ").isFalse();
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "PUBLISHED", NOW, END, item(null))).onPromotion())
                .as("đúng giây bắt đầu").isTrue();
        assertThat(quote(100_000, null, rule(1, "PERCENT", 50, 0, "PUBLISHED", START, NOW, item(null))).onPromotion())
                .as("đúng giây kết thúc → đã hết").isFalse();
    }

    @Test
    void khongApChoSanPhamNgoaiChuongTrinh_vaKhongDuoiToiThieu() {
        Rule other = rule(1, "PERCENT", 50, 0, "PUBLISHED", START, END, Map.of("bbbbbbbbbbbbbbbbbbbbbbbb", BigDecimal.ONE));
        assertThat(quote(100_000, null, other).onPromotion()).isFalse();
        assertThat(quote(1_500, null, percent(1, 90)).onPromotion()).as("dưới 1.000đ → không áp").isFalse();
    }

    @Test
    void trangThaiHienThi() {
        assertThat(PromotionStatus.of("DRAFT", START, END, NOW)).isEqualTo(PromotionStatus.DRAFT);
        assertThat(PromotionStatus.of("PUBLISHED", NOW.plusSeconds(5), END, NOW)).isEqualTo(PromotionStatus.SCHEDULED);
        assertThat(PromotionStatus.of("PUBLISHED", START, END, NOW)).isEqualTo(PromotionStatus.ACTIVE);
        assertThat(PromotionStatus.of("PUBLISHED", START, NOW, NOW)).isEqualTo(PromotionStatus.ENDED);
        assertThat(PromotionStatus.of("PAUSED", START, END, NOW)).isEqualTo(PromotionStatus.PAUSED);
        assertThat(PromotionStatus.of("PAUSED", START, NOW.minusSeconds(1), NOW)).as("tạm dừng nhưng đã hết giờ").isEqualTo(PromotionStatus.ENDED);
        assertThat(PromotionStatus.of("ENDED", START, END, NOW)).isEqualTo(PromotionStatus.ENDED);
    }

    @Test
    void slugVaPhanTram() {
        assertThat(PromotionService.slugify("Black Friday 2026 – Giảm đến 50%")).isEqualTo("black-friday-2026-giam-den-50");
        assertThat(PromotionService.slugify("Đồ Hè")).isEqualTo("do-he");
        assertThat(PromotionService.percentOff(BigDecimal.valueOf(199_000), BigDecimal.valueOf(139_000))).isEqualTo(30);
    }
}
