package com.mamais01.backend.controller;

import com.cloudinary.utils.ObjectUtils;
import com.cloudinary.Transformation;
import com.mamais01.backend.common.media.CloudinaryMedia;
import com.mamais01.backend.common.media.CloudinaryWarmer;
import com.mamais01.backend.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Admin tải ảnh lên Cloudinary (ảnh sản phẩm, album, ảnh trang chủ) — thay cho việc dán URL.
 *
 * <ul>
 *   <li>Chỉ nhận ảnh JPG / PNG / WebP / GIF / AVIF, tối đa {@value #MAX_BYTES_MB} MB (kiểm tra cả loại khai báo lẫn chữ ký
 *       file, không tin đuôi file).</li>
 *   <li>Lưu theo thư mục: {@code mamais01/products | collections | site}; Cloudinary tự đặt tên duy nhất.</li>
 *   <li>URL trả về có {@code f_auto,q_auto}: Cloudinary tự chọn định dạng / chất lượng nhẹ nhất cho từng trình duyệt.</li>
 * </ul>
 * Thiếu cấu hình Cloudinary trong .env → báo lỗi rõ ràng (503) thay vì lỗi 500 khó hiểu.
 */
@RestController
@RequestMapping("/api/admin/upload")
public class UploadController {

    private static final Logger log = LoggerFactory.getLogger(UploadController.class);
    static final int MAX_BYTES_MB = 10;
    private static final long MAX_BYTES = MAX_BYTES_MB * 1024L * 1024L;
    /** Video chỉ cho ảnh vị trí website (vd banner đầu trang chủ); 100 MB = giới hạn 1 file video của Cloudinary gói free. */
    static final int MAX_VIDEO_MB = 100;
    private static final long MAX_VIDEO_BYTES = MAX_VIDEO_MB * 1024L * 1024L;
    private static final Set<String> FOLDERS = Set.of("products", "collections", "site");
    private static final Set<String> TYPES = Set.of("image/jpeg", "image/png", "image/webp", "image/gif", "image/avif");
    private static final Set<String> VIDEO_TYPES = Set.of("video/mp4", "video/webm", "video/quicktime");

    /** Ảnh gốc lưu trên Cloudinary tối đa 2400px (ảnh máy ảnh ~3500px, 4 MB) → tạo bản thu nhỏ nhanh hơn, tốn ít dung lượng. */
    static final int MAX_STORED_WIDTH = 2400;

    private final CloudinaryMedia cloudinary;
    private final CloudinaryWarmer warmer;

    public UploadController(CloudinaryMedia cloudinary, CloudinaryWarmer warmer) {
        this.cloudinary = cloudinary;
        this.warmer = warmer;
    }

    // POST /api/admin/upload?folder=products  (multipart: file)
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file,
                                                           @RequestParam(defaultValue = "products") String folder) {
        if (!cloudinary.configured()) {
            throw new ApiException("Chưa cấu hình Cloudinary (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET trong backend/.env)",
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE);
        }
        if (!FOLDERS.contains(folder)) throw ApiException.badRequest("Thư mục ảnh không hợp lệ");
        if (file == null || file.isEmpty()) throw ApiException.badRequest("Chưa chọn ảnh");
        String type = String.valueOf(file.getContentType()).toLowerCase();
        boolean video = VIDEO_TYPES.contains(type);
        if (video && !"site".equals(folder)) throw ApiException.badRequest("Video chỉ dùng cho hình ảnh website (banner)");
        if (video ? file.getSize() > MAX_VIDEO_BYTES : file.getSize() > MAX_BYTES) {
            throw ApiException.badRequest(video ? "Video quá lớn (tối đa " + MAX_VIDEO_MB + " MB)"
                    : "Ảnh quá lớn (tối đa " + MAX_BYTES_MB + " MB)");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Không đọc được file");
        }
        if (video ? !looksLikeVideo(bytes) : !TYPES.contains(type) || !looksLikeImage(bytes)) {
            throw ApiException.badRequest("site".equals(folder) ? "Chỉ nhận ảnh JPG, PNG, WebP, GIF, AVIF hoặc video MP4, WebM, MOV"
                    : "Chỉ nhận ảnh JPG, PNG, WebP, GIF hoặc AVIF");
        }

        try {
            Map<String, Object> options = ObjectUtils.asMap(
                    "folder", "mamais01/" + folder,
                    "use_filename", false,
                    "unique_filename", true,
                    "overwrite", false,
                    "resource_type", video ? "video" : "image");
            // ảnh: thu nhỏ ngay lúc lưu (giữ tỉ lệ, không phóng to ảnh nhỏ)
            if (!video) options.put("transformation", new Transformation().width(MAX_STORED_WIDTH).crop("limit"));
            Map<?, ?> result = cloudinary.client().uploader().upload(bytes, options);
            String url = optimized((String) result.get("secure_url"));
            // tạo sẵn các cỡ ảnh website sẽ dùng (chạy nền) → khách xem lần đầu không phải chờ
            if (!video) warmer.warm(url, "products".equals(folder));
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("url", url);
            body.put("publicId", result.get("public_id"));
            body.put("width", result.get("width"));
            body.put("height", result.get("height"));
            body.put("type", video ? "video" : "image");
            return ResponseEntity.ok(body);
        } catch (Exception e) {
            log.warn("[upload] Cloudinary lỗi: {}", e.getMessage());
            throw new ApiException("Tải ảnh lên Cloudinary thất bại, vui lòng thử lại", org.springframework.http.HttpStatus.BAD_GATEWAY);
        }
    }

    /** Thêm f_auto,q_auto vào URL Cloudinary: tự chọn định dạng (WebP / AVIF) + chất lượng phù hợp → ảnh nhẹ hơn nhiều. */
    static String optimized(String secureUrl) {
        if (secureUrl == null || secureUrl.contains("/upload/f_auto") || secureUrl.contains("/upload/q_auto")) return secureUrl;
        if (secureUrl.contains("/image/upload/")) return secureUrl.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
        // Video: chỉ nén chất lượng tự động, giữ nguyên định dạng (MP4 phát được trên mọi trình duyệt)
        if (secureUrl.contains("/video/upload/")) return secureUrl.replace("/video/upload/", "/video/upload/q_auto/");
        return secureUrl;
    }

    /** Chữ ký đầu file MP4 / MOV ("ftyp" ở byte 4, không phải ảnh AVIF) hoặc WebM (EBML 1A 45 DF A3). */
    static boolean looksLikeVideo(byte[] b) {
        if (b == null || b.length < 12) return false;
        boolean ftyp = b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p';
        boolean avif = ftyp && b[8] == 'a' && b[9] == 'v' && b[10] == 'i';
        boolean webm = (b[0] & 0xFF) == 0x1A && (b[1] & 0xFF) == 0x45 && (b[2] & 0xFF) == 0xDF && (b[3] & 0xFF) == 0xA3;
        return (ftyp && !avif) || webm;
    }

    /** Chữ ký đầu file (magic bytes) của JPG / PNG / GIF / WebP / AVIF — chặn file khác đổi đuôi thành ảnh. */
    static boolean looksLikeImage(byte[] b) {
        if (b == null || b.length < 12) return false;
        boolean jpg = (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
        boolean png = (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
        boolean gif = b[0] == 'G' && b[1] == 'I' && b[2] == 'F';
        boolean webp = b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
        boolean avif = b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p' && b[8] == 'a' && b[9] == 'v' && b[10] == 'i';
        return jpg || png || gif || webp || avif;
    }
}
