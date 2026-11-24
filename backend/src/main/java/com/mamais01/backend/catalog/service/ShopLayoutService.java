package com.mamais01.backend.catalog.service;

import com.mamais01.backend.catalog.document.ShopLayout;
import com.mamais01.backend.catalog.repository.ShopLayoutRepository;
import com.mamais01.backend.common.cache.CatalogCache;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Bố cục trang Shop do admin xếp: khối nào, sản phẩm nào nằm ở đâu. Lưu / xóa → xóa cache cửa hàng.
 * Kiểm tra: đúng loại khối, đủ số sản phẩm của khối, sản phẩm có thật (chưa xóa) và không trùng giữa các khối.
 */
@Service
public class ShopLayoutService {

    /** Loại khối → [sản phẩm ít nhất, sản phẩm nhiều nhất, số ảnh tải lên]. Khớp giao diện utils/shopLayout.js. */
    static final Map<String, int[]> TYPES = Map.ofEntries(
            Map.entry("grid1", new int[]{4, 4, 0}),
            Map.entry("grid2", new int[]{8, 8, 0}),
            Map.entry("grid3", new int[]{3, 3, 0}),
            Map.entry("big", new int[]{2, 2, 0}),
            Map.entry("rail", new int[]{5, 30, 0}),
            Map.entry("featureLeft", new int[]{2, 2, 1}),
            Map.entry("featureRight", new int[]{2, 2, 1}),
            Map.entry("tallLeft", new int[]{4, 4, 1}),
            Map.entry("tallRight", new int[]{4, 4, 1}),
            Map.entry("imageProduct", new int[]{1, 1, 1}),
            Map.entry("banner", new int[]{0, 0, 1}),
            Map.entry("bannerFull", new int[]{0, 0, 1}),
            Map.entry("duo", new int[]{0, 0, 2}),
            Map.entry("trio", new int[]{0, 0, 3}),
            Map.entry("strip", new int[]{0, 0, 4}));
    static final int MAX_URL = 2048;
    static final int MAX_CAPTION = 80;
    /** Link khi bấm ảnh: đường dẫn trong web ("/collections/…") hoặc https. */
    private static final java.util.regex.Pattern LINK = java.util.regex.Pattern.compile("^(/(?!/)\\S*|https://\\S+)$");
    static final int MAX_BLOCKS = 60;

    private final ShopLayoutRepository layouts;
    private final ProductRepository products;
    private final CatalogCache cache;
    private final SiteMediaCleaner cleaner;

    public ShopLayoutService(ShopLayoutRepository layouts, ProductRepository products, CatalogCache cache, SiteMediaCleaner cleaner) {
        this.layouts = layouts;
        this.products = products;
        this.cache = cache;
        this.cleaner = cleaner;
    }

    public Optional<ShopLayout> get() {
        return layouts.findById(ShopLayout.ID);
    }

    public ShopLayout save(List<ShopLayout.Block> blocks, String adminId) {
        if (blocks == null || blocks.isEmpty()) throw ApiException.badRequest("Bố cục chưa có khối nào");
        if (blocks.size() > MAX_BLOCKS) throw ApiException.badRequest("Tối đa " + MAX_BLOCKS + " khối");

        List<ShopLayout.Block> clean = new ArrayList<>();
        Set<String> used = new HashSet<>();
        for (int i = 0; i < blocks.size(); i++) {
            ShopLayout.Block b = blocks.get(i);
            String where = "Khối " + (i + 1);
            if (b == null || b.getType() == null || !TYPES.containsKey(b.getType())) {
                throw ApiException.badRequest(where + ": loại khối không hợp lệ");
            }
            int[] spec = TYPES.get(b.getType());
            List<String> ids = b.getProductIds() == null ? List.of()
                    : b.getProductIds().stream().map(s -> s == null ? "" : s.trim()).toList();
            if (ids.size() < spec[0] || ids.size() > spec[1]) {
                throw ApiException.badRequest(where + ": cần " + (spec[0] == spec[1] ? spec[0] : spec[0] + "–" + spec[1])
                        + " sản phẩm (đang có " + ids.size() + ")");
            }
            for (String id : ids) {
                if (id.isEmpty()) throw ApiException.badRequest(where + ": còn ô chưa chọn sản phẩm");
                if (!used.add(id)) throw ApiException.badRequest(where + ": 1 sản phẩm chỉ được xếp 1 lần trên trang");
            }
            List<ShopLayout.Image> images = b.getImages() == null ? List.of() : b.getImages();
            if (images.size() != spec[2]) {
                throw ApiException.badRequest(where + ": cần " + spec[2] + " ảnh (đang có " + images.size() + ")");
            }
            List<ShopLayout.Image> cleanImages = new ArrayList<>();
            for (ShopLayout.Image im : images) cleanImages.add(cleanImage(im, where));

            ShopLayout.Block c = new ShopLayout.Block();
            c.setType(b.getType());
            c.setProductIds(new ArrayList<>(ids));
            c.setImages(cleanImages);
            clean.add(c);
        }

        // Sản phẩm phải có thật và chưa bị xóa
        Set<String> live = new HashSet<>();
        products.findAllById(used).forEach(p -> { if (p.getDeletedAt() == null) live.add(p.getId()); });
        Set<String> missing = new HashSet<>(used);
        missing.removeAll(live);
        if (!missing.isEmpty()) throw ApiException.badRequest("Có sản phẩm không còn tồn tại: " + String.join(", ", missing));

        Set<String> before = SiteMediaCleaner.urlsOf(layouts.findById(ShopLayout.ID).orElse(null));
        ShopLayout layout = new ShopLayout();
        layout.setBlocks(clean);
        layout.setUpdatedAt(Instant.now());
        layout.setUpdatedBy(adminId);
        ShopLayout saved = layouts.save(layout);
        cache.invalidate();
        // ảnh bị bỏ khỏi bố cục → dọn trên Cloudinary (nếu không nơi nào khác dùng)
        before.removeAll(SiteMediaCleaner.urlsOf(saved));
        cleaner.cleanup(before);
        return saved;
    }

    /** Ảnh phải là https (đã tải lên); link trong web "/…" hoặc https; chú thích ≤ 80 ký tự. Rỗng → null. */
    private static ShopLayout.Image cleanImage(ShopLayout.Image im, String where) {
        String url = im == null || im.getUrl() == null ? "" : im.getUrl().trim();
        if (url.isEmpty()) throw ApiException.badRequest(where + ": còn ảnh chưa tải lên");
        if (!url.startsWith("https://") || url.length() > MAX_URL) throw ApiException.badRequest(where + ": ảnh không hợp lệ");
        String link = im.getLink() == null ? "" : im.getLink().trim();
        if (!link.isEmpty() && (link.length() > MAX_URL || !LINK.matcher(link).matches())) {
            throw ApiException.badRequest(where + ": link phải bắt đầu bằng / (trang trong web) hoặc https://");
        }
        String caption = im.getCaption() == null ? "" : im.getCaption().trim();
        if (caption.length() > MAX_CAPTION) throw ApiException.badRequest(where + ": chú thích tối đa " + MAX_CAPTION + " ký tự");
        ShopLayout.Image c = new ShopLayout.Image();
        c.setUrl(url);
        c.setLink(link.isEmpty() ? null : link);
        c.setCaption(caption.isEmpty() ? null : caption);
        return c;
    }

    /** Bỏ bố cục tự xếp → trang Shop về bố cục tự động. */
    public void clear() {
        Set<String> before = SiteMediaCleaner.urlsOf(layouts.findById(ShopLayout.ID).orElse(null));
        layouts.deleteById(ShopLayout.ID);
        cache.invalidate();
        cleaner.cleanup(before);
    }
}
