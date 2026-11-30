package com.mamais01.backend.tracking;

import org.junit.jupiter.api.Test;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

/** Hồ sơ sở thích: điểm theo loại thao tác, nguội dần theo thời gian, không nhận diện được khách → không truy vấn. */
class ShopperProfileServiceTest {

    private final Instant now = Instant.parse("2026-11-30T00:00:00Z");

    @Test
    void diemTheoLoaiThaoTac_vaNguoiDanSau7Ngay() {
        assertThat(ShopperProfileService.weight("add_to_cart", Date.from(now), now)).isEqualTo(3.0);
        assertThat(ShopperProfileService.weight("view_product", Date.from(now), now)).isEqualTo(1.0);
        assertThat(ShopperProfileService.weight("view_product", Date.from(now.minus(Duration.ofDays(7))), now)).isCloseTo(0.5, within(1e-9));
        assertThat(ShopperProfileService.weight("search", Date.from(now), now)).isZero();
    }

    @Test
    void khongCoDinhDanhHopLe_khongDocMongo() {
        MongoTemplate mongo = mock(MongoTemplate.class);
        var service = new ShopperProfileService(mongo);
        assertThat(service.productInterest(null, null)).isEmpty();
        assertThat(service.productInterest("", "bad id!")).isEmpty();
        verifyNoInteractions(mongo);
    }
}
