package com.mamais01.backend.common.media;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Link ảnh làm nóng phải giống hệt link giao diện tạo ra (frontend src/lib/cloudinaryLoader.js). */
class CloudinaryWarmerTest {

    @Test
    void linkGiongLoaderGiaoDien() {
        var v = CloudinaryWarmer.variants(
                "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v17/mamais01/products/a.jpg", true);
        assertThat(v).hasSize(CloudinaryWarmer.WIDTHS.length + CloudinaryWarmer.ZOOM_WIDTHS.length);
        assertThat(v).contains(
                "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:good,w_640,c_limit/v17/mamais01/products/a.jpg",
                "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best,w_2000,c_limit/v17/mamais01/products/a.jpg");
    }

    @Test
    void khongPhaiAnhCloudinary_boQua() {
        assertThat(CloudinaryWarmer.variants("https://example.com/a.jpg", false)).isEmpty();
        assertThat(CloudinaryWarmer.variants("https://res.cloudinary.com/demo/video/upload/v1/a.mp4", false)).isEmpty();
        assertThat(CloudinaryWarmer.variants(null, false)).isEmpty();
    }
}
