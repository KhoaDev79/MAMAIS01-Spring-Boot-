package com.mamais01.backend.catalog;

import com.mamais01.backend.catalog.document.SiteImage;
import com.mamais01.backend.catalog.repository.SiteImageRepository;
import com.mamais01.backend.catalog.service.SiteImageService;
import com.mamais01.backend.catalog.service.SiteMediaCleaner;
import com.mamais01.backend.common.cache.CatalogCache;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SiteImageServiceTest {

    private final SiteImageRepository repo = mock(SiteImageRepository.class);
    private final CatalogCache cache = mock(CatalogCache.class);
    private final SiteMediaCleaner cleaner = mock(SiteMediaCleaner.class);
    private final SiteImageService service = new SiteImageService(repo, cache, cleaner);

    @Test
    void doiAnh_luu_vaXoaCache() {
        when(repo.save(any(SiteImage.class))).thenAnswer(i -> i.getArgument(0));
        SiteImage saved = service.replace("home.hero", "https://res.cloudinary.com/x/a.jpg", "mamais01/site/a", "admin-1");
        assertThat(saved.getKey()).isEqualTo("home.hero");
        assertThat(saved.getUpdatedBy()).isEqualTo("admin-1");
        verify(cache).invalidate();
    }

    @Test
    void tuChoiViTriLa_vaLinkKhongPhaiHttps() {
        assertThatThrownBy(() -> service.replace("$where", "https://a/b.jpg", null, "a")).hasMessageContaining("Vị trí");
        assertThatThrownBy(() -> service.replace("home.hero", "javascript:alert(1)", null, "a")).hasMessageContaining("https");
        assertThatThrownBy(() -> service.replace("home.hero", "http://a/b.jpg", null, "a")).hasMessageContaining("https");
        verify(repo, never()).save(any());
    }

    @Test
    void khoiPhucMacDinh() {
        service.reset("shop.banner");
        verify(repo).deleteById("shop.banner");
        verify(cache).invalidate();
    }

    @Test
    void doiAnh_donAnhCuCuaViTri() {
        SiteImage old = new SiteImage();
        old.setKey("menu.men");
        old.setUrl("https://res.cloudinary.com/x/image/upload/mamais01/site/old.jpg");
        when(repo.findById("menu.men")).thenReturn(java.util.Optional.of(old));
        when(repo.save(any(SiteImage.class))).thenAnswer(i -> i.getArgument(0));
        service.replace("menu.men", "https://res.cloudinary.com/x/image/upload/mamais01/site/new.jpg", null, "a");
        verify(cleaner).cleanup(java.util.List.of(old.getUrl()));

        service.reset("menu.men");
        verify(cleaner, times(2)).cleanup(java.util.List.of(old.getUrl()));
    }
}
