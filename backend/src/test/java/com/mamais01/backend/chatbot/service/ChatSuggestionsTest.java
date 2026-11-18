package com.mamais01.backend.chatbot.service;

import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class ChatSuggestionsTest {

    @Test
    void khachKhongBaoGioThayDongGoiY_kiCaKhiBiCatGiuaHaiGoi() {
        assertThat(ChatSuggestions.visiblePart("Áo này còn size M.\n<<GỢI Ý: Tư vấn size")).isEqualTo("Áo này còn size M.\n");
        // Gói đang dừng ở 1 dấu "<": tạm giữ lại, chưa gửi
        assertThat(ChatSuggestions.visiblePart("Áo này còn size M.\n<")).isEqualTo("Áo này còn size M.\n");
        assertThat(ChatSuggestions.visiblePart("Giá 500k.")).isEqualTo("Giá 500k.");
    }

    @Test
    void tachGoiY_lamSach_boTrung_toiDa3() {
        assertThat(ChatSuggestions.parse("Xong.\n<<GỢI Ý: \"Tư vấn size cho mình\" | - Còn màu khác không? | tư vấn size cho mình | Có mã giảm giá không | Thêm 1 câu>>"))
                .containsExactly("Tư vấn size cho mình", "Còn màu khác không?", "Có mã giảm giá không");
        // Viết không dấu / thiếu ">>" ở cuối vẫn nhận
        assertThat(ChatSuggestions.parse("ok <<goi y: Hạng thành viên của tôi | Tra cứu đơn")).containsExactly("Hạng thành viên của tôi", "Tra cứu đơn");
        assertThat(ChatSuggestions.parse("Không có dòng gợi ý")).isEmpty();
    }

    @Test
    void duPhongTheoCongCuDaDung() {
        assertThat(ChatSuggestions.fallback(Set.of("searchProducts"), false)).contains("Tư vấn size cho mình").hasSizeLessThanOrEqualTo(3);
        assertThat(ChatSuggestions.fallback(Set.of("trackOrder"), false)).contains("Liên hệ nhân viên");
        assertThat(ChatSuggestions.fallback(Set.of(), true)).isNotEmpty();
    }

    @Test
    void duPhongTiengAnh() {
        assertThat(ChatSuggestions.fallback(Set.of("searchProducts"), false, true)).contains("Help me choose a size").hasSizeLessThanOrEqualTo(3);
        assertThat(ChatSuggestions.fallback(Set.of("trackOrder"), false, true)).contains("Talk to staff");
        assertThat(ChatSuggestions.fallback(Set.of(), true, false)).contains("Sản phẩm bán chạy nhất");
    }
}
