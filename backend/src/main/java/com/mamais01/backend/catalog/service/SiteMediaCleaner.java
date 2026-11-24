package com.mamais01.backend.catalog.service;

import com.mamais01.backend.catalog.document.PageLayout;
import com.mamais01.backend.catalog.document.ShopLayout;
import com.mamais01.backend.catalog.document.SiteImage;
import com.mamais01.backend.catalog.repository.PageLayoutRepository;
import com.mamais01.backend.catalog.repository.ShopLayoutRepository;
import com.mamais01.backend.catalog.repository.SiteImageRepository;
import com.mamais01.backend.common.media.CloudinaryMedia;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Dọn ảnh / video website trên Cloudinary khi admin thay ảnh, xóa khối hoặc bỏ bố cục — tránh ảnh cũ nằm lại tốn dung lượng.
 *
 * <p>An toàn: chỉ xóa ảnh trong thư mục {@code mamais01/site/} của chính tài khoản (không đụng ảnh sản phẩm, bộ sưu tập,
 * ảnh mặc định trong code) và chỉ khi ảnh KHÔNG còn được dùng ở đâu: ảnh vị trí website, bố cục The New / Trang chủ,
 * bố cục trang Shop (1 ảnh có thể dùng ở nhiều nơi, vd bố cục mặc định chép ảnh đã thay vào khối).
 * Chạy nền sau khi lưu → không làm chậm thao tác của admin; lỗi chỉ ghi log.
 */
@Service
public class SiteMediaCleaner {

    private static final String FOLDER = "site";

    private final CloudinaryMedia cloudinary;
    private final SiteImageRepository siteImages;
    private final PageLayoutRepository pageLayouts;
    private final ShopLayoutRepository shopLayouts;

    public SiteMediaCleaner(CloudinaryMedia cloudinary, SiteImageRepository siteImages,
                            PageLayoutRepository pageLayouts, ShopLayoutRepository shopLayouts) {
        this.cloudinary = cloudinary;
        this.siteImages = siteImages;
        this.pageLayouts = pageLayouts;
        this.shopLayouts = shopLayouts;
    }

    /** Các URL vừa bị bỏ (đã lưu trạng thái mới) → xóa những ảnh không còn ai dùng. */
    @Async
    public void cleanup(Collection<String> removedUrls) {
        if (!cloudinary.configured() || removedUrls == null || removedUrls.isEmpty()) return;
        List<CloudinaryMedia.Asset> candidates = removedUrls.stream().distinct()
                .map(u -> cloudinary.parse(u, FOLDER)).flatMap(java.util.Optional::stream).distinct().toList();
        if (candidates.isEmpty()) return;
        Set<String> inUse = publicIdsInUse();
        candidates.stream().filter(a -> !inUse.contains(a.publicId())).forEach(cloudinary::destroy);
    }

    /** URL ảnh trong 1 bố cục The New / Trang chủ. */
    public static Set<String> urlsOf(PageLayout layout) {
        Set<String> out = new HashSet<>();
        if (layout == null || layout.getBlocks() == null) return out;
        layout.getBlocks().stream().filter(Objects::nonNull).map(PageLayout.Block::getMedia).filter(Objects::nonNull)
                .flatMap(List::stream).filter(Objects::nonNull).map(PageLayout.Media::getUrl).filter(Objects::nonNull).forEach(out::add);
        return out;
    }

    /** URL ảnh trong bố cục trang Shop. */
    public static Set<String> urlsOf(ShopLayout layout) {
        Set<String> out = new HashSet<>();
        if (layout == null || layout.getBlocks() == null) return out;
        layout.getBlocks().stream().filter(Objects::nonNull).map(ShopLayout.Block::getImages).filter(Objects::nonNull)
                .flatMap(List::stream).filter(Objects::nonNull).map(ShopLayout.Image::getUrl).filter(Objects::nonNull).forEach(out::add);
        return out;
    }

    /** public_id của mọi ảnh website đang được dùng ở bất kỳ đâu. */
    private Set<String> publicIdsInUse() {
        Stream<String> urls = Stream.of(
                siteImages.findAll().stream().map(SiteImage::getUrl),
                pageLayouts.findAll().stream().flatMap(l -> urlsOf(l).stream()),
                shopLayouts.findAll().stream().flatMap(l -> urlsOf(l).stream())).flatMap(s -> s);
        Set<String> ids = new HashSet<>();
        urls.forEach(u -> cloudinary.parse(u, FOLDER).ifPresent(a -> ids.add(a.publicId())));
        return ids;
    }
}
