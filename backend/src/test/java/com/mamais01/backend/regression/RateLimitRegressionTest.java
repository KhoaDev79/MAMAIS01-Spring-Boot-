package com.mamais01.backend.regression;

import com.mamais01.backend.chatbot.service.ChatRateLimiter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Task 6.2 (lỗi #9): giới hạn tần suất tracking / chatbot đếm trên Redis của cả ứng dụng; đổi header X-Forwarded-For
 * mỗi lần KHÔNG còn vượt được giới hạn.
 */
class RateLimitRegressionTest extends FullAppTestBase {

    @Autowired ChatRateLimiter chat;
    @Autowired StringRedisTemplate redis;

    private MockHttpServletRequestBuilder event(String ip, int i) {
        return post("/api/events").contentType(MediaType.APPLICATION_JSON)
                .content("{\"events\":[]}")
                .header("X-Forwarded-For", "10.9." + (i / 250) + "." + (i % 250)) // kẻ spam đổi header mỗi lần
                .with(r -> { r.setRemoteAddr(ip); return r; });
    }

    @Test
    void tracking_60LanMoiPhut_doiHeaderIpKhongVuotDuoc_khachKhacKhongBiAnhHuong() throws Exception {
        String ip = "198.51.100." + (1 + (int) (Math.random() * 200));
        redis.delete(redis.keys("rl2:events:*:" + ip));
        int accepted = 0, limited = 0;
        for (int i = 0; i < 65; i++) {
            int s = mvc.perform(event(ip, i)).andReturn().getResponse().getStatus();
            if (s == 202) accepted++;
            if (s == 429) limited++;
        }
        assertThat(accepted).isEqualTo(60);
        assertThat(limited).isEqualTo(5);
        assertThat(redis.keys("rl2:events:minute:" + ip)).as("bộ đếm nằm trên Redis").hasSize(1);
        assertThat(mvc.perform(event("203.0.113." + (1 + (int) (Math.random() * 200)), 0)).andReturn().getResponse().getStatus())
                .as("khách khác vẫn gửi được").isEqualTo(202);
    }

    @Test
    void chatbot_10TinMoiPhut_thongBaoTiengViet_demTrenRedis() {
        String ip = "chat-" + UUID.randomUUID();
        for (int i = 0; i < 10; i++) assertThat(chat.check(ip)).isEmpty();
        assertThat(chat.check(ip)).contains("Bạn đang nhắn hơi nhanh, vui lòng đợi 1 phút rồi thử lại nhé!");
        assertThat(redis.keys("rl2:chat:*:" + ip)).as("2 bộ đếm: phút + ngày").hasSize(2);
        assertThat(redis.opsForHash().get(redis.keys("rl2:chat:day:*:" + ip).iterator().next(), "c"))
                .as("lần bị chặn không trừ lượt trong ngày").isEqualTo("10");
    }
}
