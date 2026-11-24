package com.mamais01.backend.catalog.service;

import com.mamais01.backend.catalog.document.PageLayout;
import com.mamais01.backend.catalog.repository.PageLayoutRepository;
import com.mamais01.backend.common.cache.CatalogCache;
import com.mamais01.backend.exception.ApiException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Bố cục trang The New / Trang chủ do admin xếp. Lưu / xóa → xóa cache cửa hàng.
 * Kiểm tra: trang hợp lệ, loại khối được phép trên trang, đúng số ảnh của khối, ảnh / video là https,
 * độ dài chữ có giới hạn. Khớp giao diện lib/pageBlocks.js.
 */
@Service
public class PageLayoutService {

    /** Quy tắc ảnh của 1 loại khối: số ảnh ít nhất / nhiều nhất, bước (vd lưới 2 cột: 2, 4, 6…), có sản phẩm không. */
    /** {@code slots}: ô sản phẩm — ảnh không bắt buộc, mỗi ô có thể gắn 1 sản phẩm (khối productsGrid). */
    record Spec(int min, int max, int step, boolean products, boolean slots) {
        static Spec media(int min, int max, int step) { return new Spec(min, max, step, false, false); }
    }

    /** Khối ảnh / chữ / sản phẩm — dùng cho trang The New và Trang chủ. */
    static final Map<String, Spec> CONTENT_TYPES = Map.ofEntries(
            Map.entry("hero", Spec.media(1, 1, 1)),
            Map.entry("banner", Spec.media(1, 1, 1)),
            Map.entry("bannerInset", Spec.media(1, 1, 1)),
            Map.entry("portrait", Spec.media(1, 1, 1)),
            Map.entry("split", Spec.media(1, 1, 1)),
            Map.entry("splitRight", Spec.media(1, 1, 1)),
            Map.entry("pair", Spec.media(2, 2, 1)),
            Map.entry("grid2", Spec.media(2, 12, 2)),
            Map.entry("grid3", Spec.media(3, 12, 3)),
            Map.entry("grid4", Spec.media(4, 12, 4)),
            Map.entry("gridCross", Spec.media(4, 4, 1)), // 4 ảnh ghép cách chữ thập
            Map.entry("scaleFull", Spec.media(1, 1, 1)),
            Map.entry("scaleSplit", Spec.media(2, 2, 1)),
            Map.entry("text", Spec.media(0, 0, 1)),
            // dải vuốt ngang: 0 ô (tự lấy nổi bật) hoặc tối đa 24 sản phẩm admin chọn (mỗi ô: sản phẩm + ảnh của sản phẩm)
            Map.entry("products", new Spec(0, PageLayoutService.MAX_PRODUCTS, 1, true, true)),
            // 4 sản phẩm lưới 2×2: 0 ô (tự lấy nổi bật) hoặc đúng 4 ô, mỗi ô chọn sản phẩm và / hoặc tải ảnh
            Map.entry("productsGrid", new Spec(0, 4, 4, true, true)));

    /** Trang có bố cục admin xếp (trang Collections là lưới cố định, không xếp). */
    public static final Set<String> PAGES = Set.of("the-new", "home");

    static final int MAX_BLOCKS = 40;
    static final int MAX_URL = 2048;
    static final int MAX_TEXT = 120;
    static final int MAX_LINE = 160;
    static final int MAX_CAPTION = 80;
    static final int MAX_NOTES = 10;
    static final int MAX_ITEMS = 12;
    static final int MIN_PRODUCTS = 4;
    static final int MAX_PRODUCTS = 24;
    private static final Pattern HTTPS = Pattern.compile("^https://\\S+$");
    private static final Pattern PRODUCT_ID = Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    private final PageLayoutRepository layouts;
    private final CatalogCache cache;
    private final SiteMediaCleaner cleaner;

    public PageLayoutService(PageLayoutRepository layouts, CatalogCache cache, SiteMediaCleaner cleaner) {
        this.layouts = layouts;
        this.cache = cache;
        this.cleaner = cleaner;
    }

    public static void requirePage(String page) {
        if (page == null || !PAGES.contains(page)) throw ApiException.notFound("Trang không có bố cục để xếp");
    }

    public Optional<PageLayout> get(String page) {
        requirePage(page);
        return layouts.findById(page);
    }

    public PageLayout save(String page, List<PageLayout.Block> blocks, String adminId) {
        requirePage(page);
        if (blocks == null || blocks.isEmpty()) throw ApiException.badRequest("Bố cục chưa có khối nào");
        if (blocks.size() > MAX_BLOCKS) throw ApiException.badRequest("Tối đa " + MAX_BLOCKS + " khối");

        List<PageLayout.Block> clean = new ArrayList<>();
        for (int i = 0; i < blocks.size(); i++) {
            PageLayout.Block b = blocks.get(i);
            String where = "Khối " + (i + 1);
            String type = b == null ? null : b.getType();
            if (type == null || !CONTENT_TYPES.containsKey(type)) throw ApiException.badRequest(where + ": loại khối không hợp lệ");

            PageLayout.Block c = new PageLayout.Block();
            c.setType(type);
            c.setHidden(b.isHidden());
            Spec spec = CONTENT_TYPES.get(type);
            c.setKicker(text(b.getKicker(), MAX_TEXT, where, "Nhãn"));
            c.setTitle(text(b.getTitle(), MAX_TEXT, where, "Tiêu đề"));
            c.setTagline(text(b.getTagline(), MAX_TEXT, where, "Câu giới thiệu"));
            c.setNotes(lines(b.getNotes(), MAX_NOTES, MAX_LINE, where, "dòng mô tả"));
            c.setItems(lines(b.getItems(), MAX_ITEMS, MAX_CAPTION, where, "dòng danh sách"));
            c.setMedia(media(b.getMedia(), spec, where));
            if (spec.products()) {
                int n = b.getCount() == null ? 12 : b.getCount();
                if (n < MIN_PRODUCTS || n > MAX_PRODUCTS) {
                    throw ApiException.badRequest(where + ": số sản phẩm từ " + MIN_PRODUCTS + " đến " + MAX_PRODUCTS);
                }
                c.setCount(n);
            }
            clean.add(c);
        }

        java.util.Set<String> before = SiteMediaCleaner.urlsOf(layouts.findById(page).orElse(null));
        PageLayout layout = new PageLayout();
        layout.setId(page);
        layout.setBlocks(clean);
        layout.setUpdatedAt(Instant.now());
        layout.setUpdatedBy(adminId);
        PageLayout saved = layouts.save(layout);
        cache.invalidate();
        // ảnh bị bỏ khỏi bố cục → dọn trên Cloudinary (nếu không nơi nào khác dùng)
        before.removeAll(SiteMediaCleaner.urlsOf(saved));
        cleaner.cleanup(before);
        return saved;
    }

    /** Bỏ bố cục tự xếp → trang về bố cục mặc định. */
    public void clear(String page) {
        requirePage(page);
        java.util.Set<String> before = SiteMediaCleaner.urlsOf(layouts.findById(page).orElse(null));
        layouts.deleteById(page);
        cache.invalidate();
        cleaner.cleanup(before);
    }

    /** Chữ 1 dòng: cắt khoảng trắng, rỗng → null, quá dài → lỗi. */
    private static String text(String s, int max, String where, String what) {
        String t = s == null ? "" : s.trim();
        if (t.length() > max) throw ApiException.badRequest(where + ": " + what + " tối đa " + max + " ký tự");
        return t.isEmpty() ? null : t;
    }

    /** Danh sách dòng chữ: bỏ dòng trống, giới hạn số dòng và độ dài mỗi dòng. */
    private static List<String> lines(List<String> in, int maxLines, int maxLen, String where, String what) {
        List<String> out = new ArrayList<>();
        if (in == null) return out;
        for (String s : in) {
            String t = s == null ? "" : s.trim();
            if (t.isEmpty()) continue;
            if (t.length() > maxLen) throw ApiException.badRequest(where + ": mỗi " + what + " tối đa " + maxLen + " ký tự");
            out.add(t);
        }
        if (out.size() > maxLines) throw ApiException.badRequest(where + ": tối đa " + maxLines + " " + what);
        return out;
    }

    /** Ảnh / video: đúng số lượng theo loại khối, đường dẫn https (đã tải lên), chú thích ≤ 80 ký tự. */
    private static List<PageLayout.Media> media(List<PageLayout.Media> in, Spec spec, String where) {
        List<PageLayout.Media> list = in == null ? List.of() : in;
        int n = list.size();
        if (n < spec.min() || n > spec.max() || (n > 0 && n % spec.step() != 0)) {
            String need = spec.min() == spec.max() ? String.valueOf(spec.min())
                    : spec.min() + "–" + spec.max() + (spec.step() > 1 ? " (bội số của " + spec.step() + ")" : "");
            throw ApiException.badRequest(where + ": cần " + need + " ảnh (đang có " + n + ")");
        }
        List<PageLayout.Media> out = new ArrayList<>();
        for (PageLayout.Media m : list) {
            String url = m == null || m.getUrl() == null ? "" : m.getUrl().trim();
            if (url.isEmpty() && !spec.slots()) throw ApiException.badRequest(where + ": còn ảnh chưa tải lên");
            if (!url.isEmpty() && (url.length() > MAX_URL || !HTTPS.matcher(url).matches())) {
                throw ApiException.badRequest(where + ": ảnh không hợp lệ");
            }
            PageLayout.Media c = new PageLayout.Media();
            c.setUrl(url.isEmpty() ? null : url);
            c.setCaption(text(m == null ? null : m.getCaption(), MAX_CAPTION, where, "Chú thích ảnh"));
            if (spec.slots()) {
                String product = m == null || m.getProduct() == null ? "" : m.getProduct().trim();
                if (!product.isEmpty() && !PRODUCT_ID.matcher(product).matches()) {
                    throw ApiException.badRequest(where + ": sản phẩm không hợp lệ");
                }
                c.setProduct(product.isEmpty() ? null : product);
            }
            out.add(c);
        }
        return out;
    }
}
