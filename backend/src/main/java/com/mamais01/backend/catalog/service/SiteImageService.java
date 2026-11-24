package com.mamais01.backend.catalog.service;

import com.mamais01.backend.catalog.document.SiteImage;
import com.mamais01.backend.catalog.repository.SiteImageRepository;
import com.mamais01.backend.common.cache.CatalogCache;
import com.mamais01.backend.exception.ApiException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Ảnh các vị trí trên website do admin thay (không cần sửa code). Đổi / khôi phục → xóa cache cửa hàng + dọn ảnh cũ. */
@Service
public class SiteImageService {

    /** Mã vị trí: chữ thường + dấu chấm, vd "home.hero", "menu.accessories". */
    private static final Pattern KEY = Pattern.compile("^[a-z][a-zA-Z0-9]{1,30}(\\.[a-zA-Z0-9]{1,30}){1,2}$");
    private static final int MAX_URL = 2048;

    private final SiteImageRepository images;
    private final CatalogCache cache;
    private final SiteMediaCleaner cleaner;

    public SiteImageService(SiteImageRepository images, CatalogCache cache, SiteMediaCleaner cleaner) {
        this.images = images;
        this.cache = cache;
        this.cleaner = cleaner;
    }

    /** Vị trí → URL của các ảnh đã thay. */
    public Map<String, String> overrides() {
        Map<String, String> out = new LinkedHashMap<>();
        images.findAll().forEach(i -> out.put(i.getKey(), i.getUrl()));
        return out;
    }

    public SiteImage replace(String key, String url, String publicId, String adminId) {
        checkKey(key);
        if (url == null || url.isBlank() || url.length() > MAX_URL || !url.startsWith("https://")) {
            throw ApiException.badRequest("Ảnh không hợp lệ (cần đường dẫn https)");
        }
        String previous = images.findById(key).map(SiteImage::getUrl).orElse(null);
        SiteImage image = new SiteImage();
        image.setKey(key);
        image.setUrl(url.trim());
        image.setPublicId(publicId == null || publicId.isBlank() ? null : publicId.trim());
        image.setUpdatedAt(Instant.now());
        image.setUpdatedBy(adminId);
        SiteImage saved = images.save(image);
        cache.invalidate();
        // ảnh cũ của vị trí này không còn dùng → xóa trên Cloudinary (nếu không nơi nào khác dùng)
        if (previous != null && !previous.equals(saved.getUrl())) cleaner.cleanup(List.of(previous));
        return saved;
    }

    /** Bỏ ảnh đã thay → vị trí dùng lại ảnh mặc định. */
    public void reset(String key) {
        checkKey(key);
        String previous = images.findById(key).map(SiteImage::getUrl).orElse(null);
        images.deleteById(key);
        cache.invalidate();
        if (previous != null) cleaner.cleanup(List.of(previous));
    }

    private static void checkKey(String key) {
        if (key == null || !KEY.matcher(key).matches()) throw ApiException.badRequest("Vị trí ảnh không hợp lệ");
    }
}
