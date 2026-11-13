package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Xác minh token Google với máy chủ Google giả lập (không gọi Google thật). */
class GoogleIdentityClientTest {

    private static final String URL = "https://google.test/userinfo";

    private record Setup(GoogleIdentityClient client, MockRestServiceServer server) {
    }

    private static Setup setup() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        return new Setup(new GoogleIdentityClient(builder.build(), URL), server);
    }

    @Test
    void tokenHopLe_layDuocHoSo_guiDungHeader() {
        Setup s = setup();
        s.server().expect(requestTo(URL)).andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer tok-1"))
                .andRespond(withSuccess("""
                        {"sub":"1234567890","email":"Khach@Gmail.com","email_verified":true,"name":"Khách","picture":"https://p"}""",
                        MediaType.APPLICATION_JSON));
        var p = s.client().fetchProfile("tok-1");
        assertThat(p.googleId()).isEqualTo("1234567890");
        assertThat(p.email()).isEqualTo("Khach@Gmail.com");
        assertThat(p.name()).isEqualTo("Khách");
        s.server().verify();
    }

    @Test
    void tokenSai_googleTra401_thanh401() {
        Setup s = setup();
        s.server().expect(requestTo(URL)).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        assertThatThrownBy(() -> s.client().fetchProfile("sai")).isInstanceOf(ApiException.class)
                .hasMessage("Invalid Google access token");
    }

    @Test
    void thieuEmailHoacSub_bi401() {
        Setup s = setup();
        s.server().expect(requestTo(URL)).andRespond(withSuccess("{\"sub\":\"1\"}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> s.client().fetchProfile("x")).hasMessage("Invalid Google access token");

        Setup s2 = setup();
        s2.server().expect(requestTo(URL)).andRespond(withSuccess("{\"email\":\"a@b.c\"}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> s2.client().fetchProfile("x")).hasMessage("Invalid Google access token");
    }

    @Test
    void emailChuaXacMinh_bi401_chongChiemTaiKhoan() {
        Setup s = setup();
        s.server().expect(requestTo(URL)).andRespond(withSuccess(
                "{\"sub\":\"1\",\"email\":\"nan.nhan@mail.com\",\"email_verified\":false}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> s.client().fetchProfile("x"))
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(401))
                .hasMessage("Email Google chưa được xác minh");
    }
}
