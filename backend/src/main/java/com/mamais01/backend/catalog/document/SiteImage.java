package com.mamais01.backend.catalog.document;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/**
 * Ảnh admin đã thay cho 1 vị trí trên website (banner trang chủ, banner Shop, ảnh menu…). Collection "site_images".
 * Chỉ lưu vị trí ĐÃ THAY; vị trí chưa thay dùng ảnh mặc định khai báo ở giao diện ({@code lib/siteImages.js}).
 */
@Data
@Document(collection = "site_images")
public class SiteImage {
    /** Mã vị trí, ví dụ "home.hero", "shop.banner". */
    @Id
    private String key;
    private String url;
    /** public_id trên Cloudinary (để tra / dọn ảnh sau này). */
    private String publicId;
    private Instant updatedAt;
    private String updatedBy;
}
