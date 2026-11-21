package com.mamais01.backend.user.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Xác minh ID token Google: dùng bộ xác minh giả thay cho GoogleIdTokenVerifier (không gọi mạng). */
class GoogleIdentityClientTest {

    private static GoogleIdToken token(String sub, String email, Boolean verified) {
        GoogleIdToken.Payload p = new GoogleIdToken.Payload();
        p.setSubject(sub);
        p.setEmail(email);
        p.setEmailVerified(verified);
        p.set("name", "Khách");
        p.set("picture", "https://p");
        GoogleIdToken t = mock(GoogleIdToken.class);
        when(t.getPayload()).thenReturn(p);
        return t;
    }

    private static int status(Throwable e) {
        return ((ApiException) e).getStatus().value();
    }

    @Test
    void tokenHopLe_layDuocHoSo() {
        GoogleIdToken t = token("1234567890", "Khach@Gmail.com", true);
        GoogleIdentityClient c = new GoogleIdentityClient(List.of("web-client"), raw -> "good".equals(raw) ? t : null);
        var p = c.fetchProfile("good");
        assertThat(p.googleId()).isEqualTo("1234567890");
        assertThat(p.email()).isEqualTo("Khach@Gmail.com");
        assertThat(p.name()).isEqualTo("Khách");
        assertThat(p.picture()).isEqualTo("https://p");
    }

    @Test
    void tokenSai_hetHan_hoacCapChoAppKhac_bi401() {
        // GoogleIdTokenVerifier trả null khi chữ ký / aud / iss / hạn dùng không hợp lệ
        GoogleIdentityClient c = new GoogleIdentityClient(List.of("web-client"), raw -> null);
        assertThatThrownBy(() -> c.fetchProfile("token-cua-app-khac")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
        GoogleIdentityClient broken = new GoogleIdentityClient(List.of("web-client"), raw -> { throw new java.io.IOException("x"); });
        assertThatThrownBy(() -> broken.fetchProfile("x")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
    }

    @Test
    void emailChuaXacMinh_hoacThieu_bi401() {
        for (Boolean v : new Boolean[]{false, null}) {
            GoogleIdToken t = token("1", "a@gmail.com", v);
            GoogleIdentityClient c = new GoogleIdentityClient(List.of("web-client"), raw -> t);
            assertThatThrownBy(() -> c.fetchProfile("t")).as("email_verified=" + v)
                    .satisfies(e -> assertThat(status(e)).isEqualTo(401));
        }
        GoogleIdToken noEmail = token("1", null, true);
        assertThatThrownBy(() -> new GoogleIdentityClient(List.of("web-client"), raw -> noEmail).fetchProfile("t"))
                .satisfies(e -> assertThat(status(e)).isEqualTo(401));
    }

    @Test
    void chuaCauHinhClientId_tatDangNhapGoogle_503() {
        GoogleIdentityClient c = new GoogleIdentityClient("");
        assertThat(c.isEnabled()).isFalse();
        assertThatThrownBy(() -> c.fetchProfile("t")).satisfies(e -> assertThat(status(e)).isEqualTo(503));
        assertThat(new GoogleIdentityClient(" a.apps.googleusercontent.com , b ").isEnabled()).isTrue();
    }

    @Test
    void verifierThat_tuChoiTokenRac_khongCanMang() {
        // Bộ xác minh thật của thư viện Google: chuỗi không phải JWT → lỗi định dạng → 401 (không gọi mạng)
        GoogleIdentityClient c = new GoogleIdentityClient("web-client.apps.googleusercontent.com");
        assertThatThrownBy(() -> c.fetchProfile("khong-phai-jwt")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
    }

    @Test
    void maTuPopup_doiLayIdToken_roiXacMinh() {
        GoogleIdToken t = token("sub-1", "a@gmail.com", true);
        GoogleIdentityClient c = new GoogleIdentityClient(List.of("web-client"),
                raw -> "id-token-tu-google".equals(raw) ? t : null,
                code -> "ma-dung-1-lan".equals(code) ? "id-token-tu-google" : null);
        assertThat(c.fetchProfileFromCode("ma-dung-1-lan").googleId()).isEqualTo("sub-1");
        // mã sai / đã dùng: Google từ chối đổi → 401
        GoogleIdentityClient bad = new GoogleIdentityClient(List.of("web-client"), raw -> t,
                code -> { throw new java.io.IOException("invalid_grant"); });
        assertThatThrownBy(() -> bad.fetchProfileFromCode("x")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
    }

    @Test
    void chuaCoClientSecret_khongDoiMaDuoc_503() {
        GoogleIdentityClient c = new GoogleIdentityClient("web-client.apps.googleusercontent.com", "");
        assertThatThrownBy(() -> c.fetchProfileFromCode("code")).satisfies(e -> assertThat(status(e)).isEqualTo(503));
    }
}
