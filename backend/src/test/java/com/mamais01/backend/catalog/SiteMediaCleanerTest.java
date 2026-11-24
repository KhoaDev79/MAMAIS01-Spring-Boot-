package com.mamais01.backend.catalog;

import com.mamais01.backend.catalog.document.PageLayout;
import com.mamais01.backend.catalog.document.SiteImage;
import com.mamais01.backend.catalog.repository.PageLayoutRepository;
import com.mamais01.backend.catalog.repository.ShopLayoutRepository;
import com.mamais01.backend.catalog.repository.SiteImageRepository;
import com.mamais01.backend.catalog.service.SiteMediaCleaner;
import com.mamais01.backend.common.media.CloudinaryMedia;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Dọn ảnh website trên Cloudinary: chỉ ảnh thư mục mamais01/site của chính tài khoản, và chỉ khi không còn nơi nào dùng. */
class SiteMediaCleanerTest {

    private static final String BASE = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1712/";

    private final CloudinaryMedia cloudinary = spy(new CloudinaryMedia("demo", "key", "secret"));
    private final SiteImageRepository siteImages = mock(SiteImageRepository.class);
    private final PageLayoutRepository pageLayouts = mock(PageLayoutRepository.class);
    private final ShopLayoutRepository shopLayouts = mock(ShopLayoutRepository.class);
    private final SiteMediaCleaner cleaner = new SiteMediaCleaner(cloudinary, siteImages, pageLayouts, shopLayouts);

    @Test
    void docUrl_chiNhanAnhWebsiteCuaTaiKhoan() {
        assertThat(cloudinary.parse(BASE + "mamais01/site/abc.jpg", "site"))
                .contains(new CloudinaryMedia.Asset("image", "mamais01/site/abc"));
        assertThat(cloudinary.parse("https://res.cloudinary.com/demo/video/upload/q_auto/v9/mamais01/site/clip.mp4", "site"))
                .contains(new CloudinaryMedia.Asset("video", "mamais01/site/clip"));
        assertThat(cloudinary.parse(BASE + "mamais01/products/abc.jpg", "site")).as("ảnh sản phẩm").isEmpty();
        assertThat(cloudinary.parse("https://res.cloudinary.com/khac/image/upload/mamais01/site/abc.jpg", "site")).as("tài khoản khác").isEmpty();
        assertThat(cloudinary.parse("https://res.cloudinary.com/demo/image/upload/v1/cover.jpg", "site")).as("ảnh mặc định").isEmpty();
        assertThat(cloudinary.parse("https://example.com/mamais01/site/a.jpg", "site")).isEmpty();
    }

    @Test
    void chiXoaAnhKhongConDung() {
        doNothing().when(cloudinary).destroy(any());
        // ảnh "dung" vẫn còn trong bố cục trang chủ (vd bố cục chép ảnh đã thay vào khối)
        PageLayout home = new PageLayout();
        PageLayout.Block b = new PageLayout.Block();
        PageLayout.Media m = new PageLayout.Media();
        m.setUrl(BASE + "mamais01/site/dung.jpg");
        b.setMedia(List.of(m));
        home.setBlocks(List.of(b));
        when(pageLayouts.findAll()).thenReturn(List.of(home));
        SiteImage menu = new SiteImage();
        menu.setUrl(BASE + "mamais01/site/menu.jpg");
        when(siteImages.findAll()).thenReturn(List.of(menu));
        when(shopLayouts.findAll()).thenReturn(List.of());

        cleaner.cleanup(List.of(
                BASE + "mamais01/site/dung.jpg",
                BASE + "mamais01/site/bo.jpg",
                BASE + "mamais01/products/sp.jpg",
                "https://res.cloudinary.com/demo/image/upload/v1/macdinh.jpg"));

        verify(cloudinary).destroy(new CloudinaryMedia.Asset("image", "mamais01/site/bo"));
        verify(cloudinary, times(1)).destroy(any());
    }
}
