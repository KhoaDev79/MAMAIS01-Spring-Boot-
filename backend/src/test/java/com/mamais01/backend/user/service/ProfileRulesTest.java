package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Quy tắc hồ sơ (9.1): họ tên, SĐT Việt Nam, ngày sinh, giới tính. */
class ProfileRulesTest {

    /** 15/11/2026 00:30 giờ VN (vẫn là 14/11 theo UTC). */
    static final Clock NOW = Clock.fixed(Instant.parse("2026-11-14T17:30:00Z"), ZoneOffset.UTC);

    @Test
    void hoTen_chuanHoaKhoangTrang_chapNhanTiengVietCoDau_tuChoiSoVaKyTuLa() {
        assertThat(ProfileRules.name("  Nguyễn   Thị  Ánh ")).isEqualTo("Nguyễn Thị Ánh");
        assertThat(ProfileRules.name("Đặng-Lê O'Neil Jr.")).isEqualTo("Đặng-Lê O'Neil Jr.");
        assertThatThrownBy(() -> ProfileRules.name("A")).isInstanceOf(ApiException.class).hasMessageContaining("2 đến 100");
        assertThatThrownBy(() -> ProfileRules.name("Khách 123")).hasMessageContaining("không chứa số");
        assertThatThrownBy(() -> ProfileRules.name("<script>")).hasMessageContaining("không chứa số");
        assertThatThrownBy(() -> ProfileRules.name("x".repeat(101))).hasMessageContaining("2 đến 100");
    }

    @Test
    void soDienThoai_chuanHoaNhieuCachViet_tuChoiSai() {
        assertThat(ProfileRules.phone("0901 234 567")).isEqualTo("0901234567");
        assertThat(ProfileRules.phone("+84901234567")).isEqualTo("0901234567");
        assertThat(ProfileRules.phone("84.901.234.567")).isEqualTo("0901234567");
        assertThat(ProfileRules.phone("(090) 123-4567")).isEqualTo("0901234567");
        for (String bad : new String[]{"0123456789", "090123456", "09012345678", "abc", "", "0201234567"}) {
            assertThatThrownBy(() -> ProfileRules.phone(bad)).as(bad).hasMessageContaining("Số điện thoại không hợp lệ");
        }
    }

    @Test
    void ngaySinh_theoGioVietNam_khongTuongLai_du13Tuoi() {
        assertThat(ProfileRules.birthDate("2005-09-07", NOW)).isEqualTo(LocalDate.of(2005, 9, 7));
        assertThat(ProfileRules.birthDate("2013-11-15", NOW)).as("tròn 13 tuổi đúng hôm nay (giờ VN)").isEqualTo(LocalDate.of(2013, 11, 15));
        assertThatThrownBy(() -> ProfileRules.birthDate("2013-11-16", NOW)).hasMessageContaining("13 tuổi");
        assertThatThrownBy(() -> ProfileRules.birthDate("2026-11-16", NOW)).hasMessageContaining("tương lai");
        assertThatThrownBy(() -> ProfileRules.birthDate("1899-12-31", NOW)).hasMessageContaining("không hợp lệ");
        assertThatThrownBy(() -> ProfileRules.birthDate("07/09/2005", NOW)).hasMessageContaining("không hợp lệ");
        assertThatThrownBy(() -> ProfileRules.birthDate("2005-02-30", NOW)).hasMessageContaining("không hợp lệ");
    }

    @Test
    void gioiTinh_4GiaTri() {
        assertThat(ProfileRules.gender(" Female ")).isEqualTo("female");
        assertThat(ProfileRules.gender("undisclosed")).isEqualTo("undisclosed");
        assertThatThrownBy(() -> ProfileRules.gender("unknown")).hasMessageContaining("Giới tính không hợp lệ");
    }
}
