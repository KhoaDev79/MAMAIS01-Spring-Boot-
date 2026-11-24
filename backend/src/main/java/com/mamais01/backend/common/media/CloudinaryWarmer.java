package com.mamais01.backend.common.media;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * "Làm nóng" ảnh vừa tải lên: tải thử sẵn mọi cỡ ảnh website sẽ dùng → Cloudinary tạo sẵn các bản thu nhỏ ngay,
 * khách xem lần đầu không phải chờ Cloudinary tạo ảnh (~1 giây / ảnh). Chạy nền, lỗi chỉ ghi log.
 *
 * <p>Link phải GIỐNG HỆT link giao diện dùng (frontend {@code src/lib/cloudinaryLoader.js}), cỡ ảnh khớp
 * {@code src/lib/imageWidths.mjs}. Ảnh cũ: {@code npm run warm-images} ở frontend.
 */
@Component
public class CloudinaryWarmer {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryWarmer.class);

    /** Khớp frontend src/lib/imageWidths.mjs (SMALL_WIDTHS + DEVICE_WIDTHS). */
    static final int[] WIDTHS = {128, 256, 384, 640, 828, 1200, 1600, 2000};
    /** Bản nét nhất cho ảnh phóng to ở trang sản phẩm (2 cỡ lớn nhất). */
    static final int[] ZOOM_WIDTHS = {1600, 2000};
    /** f_auto tạo riêng AVIF / WebP theo trình duyệt → làm nóng cả 2. */
    private static final String[] ACCEPTS = {"image/avif,image/webp,image/*,*/*;q=0.8", "image/webp,image/*,*/*;q=0.8"};
    private static final String UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
    private static final Pattern IMAGE = Pattern.compile("^(https://res\\.cloudinary\\.com/[^/]+/image/upload/)(.+)$");
    private static final Pattern VERSION = Pattern.compile("^v\\d+$");

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    /** Link các bản ảnh cần tạo sẵn (giống cloudinaryLoader.js). Không phải ảnh Cloudinary → rỗng. */
    static List<String> variants(String url, boolean zoom) {
        List<String> out = new ArrayList<>();
        Matcher m = url == null ? null : IMAGE.matcher(url.trim());
        if (m == null || !m.matches()) return out;
        String[] parts = m.group(2).split("/");
        int start = 0;
        for (int i = 0; i < parts.length; i++) if (VERSION.matcher(parts[i]).matches()) { start = i; break; }
        String path = String.join("/", java.util.Arrays.copyOfRange(parts, start, parts.length));
        for (int w : WIDTHS) out.add(m.group(1) + "f_auto,q_auto:good,w_" + w + ",c_limit/" + path);
        if (zoom) for (int w : ZOOM_WIDTHS) out.add(m.group(1) + "f_auto,q_auto:best,w_" + w + ",c_limit/" + path);
        return out;
    }

    /** Tạo sẵn các bản ảnh (chạy nền). {@code zoom}: ảnh sản phẩm — thêm bản nét nhất cho phóng to. */
    @Async
    public void warm(String url, boolean zoom) {
        int made = 0;
        for (String v : variants(url, zoom)) {
            for (String accept : ACCEPTS) {
                try {
                    HttpResponse<Void> r = http.send(HttpRequest.newBuilder(URI.create(v))
                            .header("Accept", accept).header("User-Agent", UA).timeout(Duration.ofSeconds(30)).GET().build(),
                            HttpResponse.BodyHandlers.discarding());
                    if (r.statusCode() == 200) made++;
                } catch (Exception e) {
                    log.debug("[cloudinary] làm nóng lỗi {}: {}", v, e.getMessage());
                }
            }
        }
        log.info("[cloudinary] làm nóng xong {} bản ảnh cho {}", made, url);
    }
}
