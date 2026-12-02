package com.mamais01.backend.common.web;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cloudflare Turnstile: tắt khi chưa có secret, chặn token thiếu / sai / sai action, Cloudflare sập thì cho qua. */
class TurnstileVerifierTest {

    private static TurnstileVerifier.Result ok(String action) {
        return new TurnstileVerifier.Result(true, action, new String[0]);
    }

    @Test
    void noSecret_skipsVerification() {
        TurnstileVerifier v = new TurnstileVerifier("", (s, t, ip) -> { throw new AssertionError("không được gọi Cloudflare"); });
        assertThat(v.isEnabled()).isFalse();
        assertThatCode(() -> v.verify(null, TurnstileVerifier.ACTION_LOGIN, "1.2.3.4")).doesNotThrowAnyException();
    }

    @Test
    void missingToken_rejectedWithoutCallingCloudflare() {
        TurnstileVerifier v = new TurnstileVerifier("secret", (s, t, ip) -> { throw new AssertionError("không được gọi Cloudflare"); });
        assertThatThrownBy(() -> v.verify("  ", TurnstileVerifier.ACTION_LOGIN, null))
                .isInstanceOf(ApiException.class).hasMessage(TurnstileVerifier.MISSING);
    }

    @Test
    void validToken_passesSecretTokenAndIp() {
        AtomicReference<String> seen = new AtomicReference<>();
        TurnstileVerifier v = new TurnstileVerifier(" secret ", (s, t, ip) -> {
            seen.set(s + "|" + t + "|" + ip);
            return ok("checkout");
        });
        v.verify("tok", TurnstileVerifier.ACTION_CHECKOUT, "1.2.3.4");
        assertThat(seen.get()).isEqualTo("secret|tok|1.2.3.4");
    }

    @Test
    void rejectedToken_is400() {
        TurnstileVerifier v = new TurnstileVerifier("secret",
                (s, t, ip) -> new TurnstileVerifier.Result(false, null, new String[]{"timeout-or-duplicate"}));
        assertThatThrownBy(() -> v.verify("tok", TurnstileVerifier.ACTION_LOGIN, null))
                .isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(400));
    }

    @Test
    void tokenFromOtherAction_rejected() {
        TurnstileVerifier v = new TurnstileVerifier("secret", (s, t, ip) -> ok("login"));
        assertThatThrownBy(() -> v.verify("tok", TurnstileVerifier.ACTION_CHECKOUT, null))
                .isInstanceOf(ApiException.class).hasMessage(TurnstileVerifier.FAILED);
    }

    @Test
    void cloudflareUnreachable_failsOpen() {
        TurnstileVerifier v = new TurnstileVerifier("secret", (s, t, ip) -> { throw new java.io.IOException("timeout"); });
        assertThatCode(() -> v.verify("tok", TurnstileVerifier.ACTION_CHECKOUT, null)).doesNotThrowAnyException();
    }
}
