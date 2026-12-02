package com.mamais01.backend.common.text;

import org.junit.jupiter.api.Test;

import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

class VietnameseTextTest {

    private static boolean matches(String query, String text) {
        return Pattern.compile(VietnameseText.accentInsensitiveRegex(query), Pattern.CASE_INSENSITIVE).matcher(text).find();
    }

    @Test
    void fold_boDauVaChuThuong() {
        assertThat(VietnameseText.fold("Áo Thun ĐEN Phối Viền")).isEqualTo("ao thun den phoi vien");
        assertThat(VietnameseText.fold("Đầm Ưu Tiên")).isEqualTo("dam uu tien");
        assertThat(VietnameseText.fold(null)).isNull();
    }

    @Test
    void regex_khongPhanBietDauHoaThuong() {
        assertThat(matches("ao thun", "Áo Thun Basic")).isTrue();
        assertThat(matches("AO THUN", "áo thun basic")).isTrue();
        assertThat(matches("áo thun", "AO THUN")).isTrue();       // gõ có dấu vẫn khớp chữ không dấu
        assertThat(matches("dam", "Đầm suông")).isTrue();
        assertThat(matches("uu dai", "ƯU ĐÃI")).isTrue();
        assertThat(matches("ao thun", "Áo sơ mi")).isFalse();
    }

    @Test
    void regex_kyTuDacBietLaChuThuong() {
        assertThat(matches("(size)", "Áo (size) M")).isTrue();
        assertThat(matches("a*b", "aaab")).isFalse();
        assertThat(matches(".", "abc")).isFalse();
        assertThat(VietnameseText.accentInsensitiveRegex("")).isEmpty();
    }

    @Test
    void containsFolded() {
        assertThat(VietnameseText.containsFolded("Áo Thun Basic", "ao thun")).isTrue();
        assertThat(VietnameseText.containsFolded("Áo Thun Basic", "quan")).isFalse();
        assertThat(VietnameseText.containsFolded(null, "ao")).isFalse();
    }
}
