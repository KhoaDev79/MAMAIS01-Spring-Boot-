package com.mamais01.backend.tracking;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** "Most searched" là công khai: không bao giờ hiện từ khóa giống số điện thoại / email / mã dài. */
class PopularSearchTermTest {

    @Test
    void chiHienTuKhoaBinhThuong() {
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("áo khoác đen")).isTrue();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("hoodie 01")).isTrue();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("0901234567")).isFalse();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("sdt 090123")).isFalse();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("khach@mail.com")).isFalse();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("a")).isFalse();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm("x".repeat(41))).isFalse();
        assertThat(TrackingAnalyticsService.isPublicSearchTerm(null)).isFalse();
    }
}
