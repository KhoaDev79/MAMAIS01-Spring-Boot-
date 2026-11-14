package com.mamais01.backend.common.cache;

import com.mamais01.backend.event.CatalogChangedEvent;
import com.mamais01.backend.event.ProductChangedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Nghe các sự kiện thay đổi dữ liệu cửa hàng → bỏ cache (sau khi giao dịch commit nếu đang trong giao dịch). */
@Component
class CatalogCacheInvalidator {

    private final CatalogCache cache;

    CatalogCacheInvalidator(CatalogCache cache) {
        this.cache = cache;
    }

    @EventListener
    void onProductChanged(ProductChangedEvent e) {
        cache.invalidate();
    }

    @EventListener
    void onCatalogChanged(CatalogChangedEvent e) {
        cache.invalidate();
    }
}
