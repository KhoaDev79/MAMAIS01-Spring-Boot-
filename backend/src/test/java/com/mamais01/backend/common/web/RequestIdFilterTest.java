package com.mamais01.backend.common.web;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class RequestIdFilterTest {

    private final RequestIdFilter filter = new RequestIdFilter();

    private String run(String incomingHeader, MockHttpServletResponse response) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/products");
        if (incomingHeader != null) request.addHeader(RequestIdFilter.HEADER, incomingHeader);
        AtomicReference<String> seenInLog = new AtomicReference<>();
        filter.doFilter(request, response, (req, res) -> seenInLog.set(MDC.get(RequestIdFilter.MDC_KEY)));
        assertThat(MDC.get(RequestIdFilter.MDC_KEY)).as("MDC phải được dọn sau request").isNull();
        assertThat(response.getHeader(RequestIdFilter.HEADER)).isEqualTo(seenInLog.get());
        return seenInLog.get();
    }

    @Test
    void khongCoHeader_tuSinhMaMoi() throws Exception {
        String id = run(null, new MockHttpServletResponse());
        assertThat(id).matches("[0-9a-f-]{36}");
    }

    @Test
    void headerHopLe_giuNguyen() throws Exception {
        assertThat(run("checkout-abc_123", new MockHttpServletResponse())).isEqualTo("checkout-abc_123");
    }

    @Test
    void headerKhongHopLe_thayBangMaMoi() throws Exception {
        String id = run("bad value\n<script>", new MockHttpServletResponse());
        assertThat(id).doesNotContain("<", " ", "\n").matches("[0-9a-f-]{36}");
    }
}
