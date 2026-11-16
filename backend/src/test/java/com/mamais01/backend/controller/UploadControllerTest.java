package com.mamais01.backend.controller;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Upload ảnh: chỉ nhận ảnh thật (kiểm tra chữ ký file), đúng thư mục, URL trả về được tối ưu. */
class UploadControllerTest {

    private final UploadController configured = new UploadController("demo", "key", "secret");

    @Test
    void chuKyFileAnh() {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
        byte[] jpg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0, 0, 0, 0, 0, 0, 0};
        byte[] webp = {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'};
        byte[] fakePng = "<script>alert(1)</script>".getBytes();
        assertThat(UploadController.looksLikeImage(png)).isTrue();
        assertThat(UploadController.looksLikeImage(jpg)).isTrue();
        assertThat(UploadController.looksLikeImage(webp)).isTrue();
        assertThat(UploadController.looksLikeImage(fakePng)).isFalse();
    }

    @Test
    void urlToiUu() {
        assertThat(UploadController.optimized("https://res.cloudinary.com/x/image/upload/v1/mamais01/products/a.jpg"))
                .isEqualTo("https://res.cloudinary.com/x/image/upload/f_auto,q_auto/v1/mamais01/products/a.jpg");
    }

    @Test
    void tuChoiFileKhongPhaiAnh_thuMucLa_vaThieuCauHinh() {
        MockMultipartFile html = new MockMultipartFile("file", "a.png", "image/png", "<html>hack</html>".getBytes());
        assertThatThrownBy(() -> configured.uploadImage(html, "products")).isInstanceOf(ApiException.class).hasMessageContaining("Chỉ nhận ảnh");
        assertThatThrownBy(() -> configured.uploadImage(html, "../etc")).hasMessageContaining("Thư mục");
        assertThatThrownBy(() -> new UploadController("", "", "").uploadImage(html, "products")).hasMessageContaining("Chưa cấu hình Cloudinary");
    }
}
