package com.mamais01.backend.common.media;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Kết nối Cloudinary dùng chung: tải ảnh lên (UploadController) và xóa ảnh không còn dùng (dọn ảnh website).
 * Thiếu cấu hình trong .env → {@link #configured()} = false (tải lên báo lỗi rõ ràng, dọn ảnh bỏ qua).
 */
@Component
public class CloudinaryMedia {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryMedia.class);

    /**
     * URL ảnh / video Cloudinary → (cloud, loại, public_id). Bỏ qua các đoạn biến đổi (f_auto,q_auto…) và phiên bản (v123),
     * bỏ đuôi file. Vd https://res.cloudinary.com/abc/image/upload/f_auto,q_auto/v17/mamais01/site/x1.jpg → mamais01/site/x1.
     */
    private static final Pattern URL = Pattern.compile(
            "^https://res\\.cloudinary\\.com/([^/]+)/(image|video)/upload/(?:[^/]+/)*?(?:v\\d+/)?(mamais01/[^?#]+?)(?:\\.[A-Za-z0-9]+)?(?:[?#].*)?$");

    /** 1 tài nguyên trên Cloudinary. */
    public record Asset(String resourceType, String publicId) {}

    private final Cloudinary cloudinary;
    private final String cloudName;
    private final boolean configured;

    public CloudinaryMedia(
            @Value("${cloudinary.cloud-name:}") String cloudName,
            @Value("${cloudinary.api-key:}") String apiKey,
            @Value("${cloudinary.api-secret:}") String apiSecret) {
        this.cloudName = cloudName;
        this.configured = !cloudName.isBlank() && !apiKey.isBlank() && !apiSecret.isBlank();
        this.cloudinary = new Cloudinary(ObjectUtils.asMap(
                "cloud_name", cloudName,
                "api_key", apiKey,
                "api_secret", apiSecret,
                "secure", true));
    }

    public boolean configured() {
        return configured;
    }

    public Cloudinary client() {
        return cloudinary;
    }

    /** Tài nguyên của CHÍNH tài khoản này nằm trong thư mục {@code mamais01/<folder>/}; URL khác (ảnh ngoài, ảnh mặc định) → rỗng. */
    public Optional<Asset> parse(String url, String folder) {
        if (url == null) return Optional.empty();
        Matcher m = URL.matcher(url.trim());
        if (!m.matches() || !m.group(1).equals(cloudName) || !m.group(3).startsWith("mamais01/" + folder + "/")) return Optional.empty();
        return Optional.of(new Asset(m.group(2), m.group(3)));
    }

    /** Xóa 1 tài nguyên; lỗi chỉ ghi log (dọn ảnh không được làm hỏng thao tác chính). */
    public void destroy(Asset asset) {
        if (!configured) return;
        try {
            Map<?, ?> r = cloudinary.uploader().destroy(asset.publicId(),
                    ObjectUtils.asMap("resource_type", asset.resourceType(), "invalidate", true));
            log.info("[cloudinary] xóa {} ({}) → {}", asset.publicId(), asset.resourceType(), r.get("result"));
        } catch (Exception e) {
            log.warn("[cloudinary] không xóa được {}: {}", asset.publicId(), e.getMessage());
        }
    }
}
