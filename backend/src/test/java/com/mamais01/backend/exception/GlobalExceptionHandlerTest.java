package com.mamais01.backend.exception;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static org.assertj.core.api.Assertions.assertThat;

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
}
