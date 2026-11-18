package com.mamais01.backend.chatbot.service;

import com.mamais01.backend.chatbot.dto.ChatRequest;
import com.mamais01.backend.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Dựng câu lệnh hệ thống của chatbot cho mọi tình huống. Câu lệnh đi qua String.formatted nên 1 ký tự "%" lạc
 * trong văn bản là chatbot lỗi 500 hoàn toàn (đã xảy ra 15/11) — test này chặn lỗi đó.
 */
class ChatPromptBuilderTest {

    private final ChatPromptBuilder builder = new ChatPromptBuilder(new ClassPathResource("chatbot/policies.md"));

    ChatPromptBuilderTest() throws Exception {
    }

    @Test
    void dungDuocChoKhachVaKhachDaDangNhap_coRagVaKhongRag() {
        User u = new User();
        u.setId("u1");
        ChatTurnContext guest = new ChatTurnContext(null, List.of());
        ChatTurnContext member = new ChatTurnContext(u, List.of(new ChatRequest.CartItem("Áo", "M", 2, 656000.0)));
        for (boolean rag : new boolean[]{true, false}) {
            assertThat(builder.build(guest, rag)).contains("CHƯA đăng nhập").contains("getMyMembership");
            assertThat(builder.build(member, rag)).contains("ĐÃ đăng nhập").contains("1.312.000đ");
        }
        // Không RAG: toàn bộ chính sách (kể cả mục khách hàng thân thiết) nằm trong câu lệnh
        assertThat(builder.build(guest, false)).contains("Khách hàng thân thiết");
    }

    @Test
    void khachDungTiengAnh_themHuongDanTraLoiTiengAnh() {
        ChatTurnContext vi = new ChatTurnContext(null, List.of());
        ChatTurnContext en = new ChatTurnContext(null, List.of());
        en.setLanguage("en");
        assertThat(builder.build(vi, true)).doesNotContain("HOÀN TOÀN bằng tiếng Anh");
        assertThat(builder.build(en, true)).contains("HOÀN TOÀN bằng tiếng Anh").contains("<<GỢI Ý:");
        // ngôn ngữ lạ / thiếu → tiếng Việt
        vi.setLanguage("fr");
        assertThat(vi.english()).isFalse();
        vi.setLanguage(null);
        assertThat(vi.english()).isFalse();
    }
}
