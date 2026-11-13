package com.mamais01.backend.exception;

import com.mamais01.backend.common.web.RequestIdFilter;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.MDC;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(OutputCaptureExtension.class)
class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void duongDanKhongTonTai_tra404TiengViet() {
        var res = handler.handleNotFound(new NoResourceFoundException(HttpMethod.GET, "abc.png"));
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(res.getBody()).containsEntry("message", "Không tìm thấy đường dẫn");
    }

    @Test
    void loiNghiepVu_vanGiuMaVaThongBaoCu() {
        var res = handler.handleApiException(ApiException.notFound("Product not found"));
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(res.getBody()).containsEntry("message", "Product not found");
    }

    @Test
    void loiBatNgo_khongLoChiTietChoNguoiDung_nhungLogDayDu(CapturedOutput output) {
        MDC.put(RequestIdFilter.MDC_KEY, "req-test-1");
        try {
            var res = handler.handleGeneral(new IllegalStateException("ERROR: relation \"users\" does not exist (SQL bí mật)"),
                    new MockHttpServletRequest("POST", "/api/orders"));
            assertThat(res.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
            assertThat(res.getBody()).containsEntry("message", "Đã xảy ra lỗi, vui lòng thử lại")
                    .containsEntry("requestId", "req-test-1");
            assertThat(res.getBody().toString()).doesNotContain("relation", "SQL", "IllegalStateException");
            // Người vận hành vẫn thấy đầy đủ trong log
            assertThat(output).contains("Lỗi không mong muốn tại POST /api/orders", "SQL bí mật", "IllegalStateException");
        } finally {
            MDC.remove(RequestIdFilter.MDC_KEY);
        }
    }

    @Test
    void jsonHong_tra400TiengViet_khongLoParser() {
        var ex = new HttpMessageNotReadableException("JSON parse error: Unexpected character ('h')",
                new MockHttpInputMessage(new byte[0]));
        var res = handler.handleUnreadableBody(ex);
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(res.getBody()).containsEntry("message", "Dữ liệu gửi lên không hợp lệ");
    }

    @Test
    void haiNguoiCungSua_nguoiSauNhan409() {
        var res = handler.handleOptimisticLock(
                new org.springframework.orm.ObjectOptimisticLockingFailureException("UserEntity", "64b7f0c2a1b2c3d4e5f60001"));
        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(res.getBody().get("message")).contains("vừa được thay đổi");
    }
}
