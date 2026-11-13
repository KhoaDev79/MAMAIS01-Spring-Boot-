package com.mamais01.backend.service;

import com.mamais01.backend.event.ProductChangedEvent;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** ProductService phải phát ProductChangedEvent để chatbot cập nhật Vector Database. */
class ProductServiceEventTest {

    private final ProductRepository repository = mock(ProductRepository.class);
    private final ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
    private final InventoryService inventory = mock(InventoryService.class);
    private final ProductService service = new ProductService(repository, publisher, inventory);

    @Test
    void createProduct_phatSuKien() {
        Product input = new Product();
        input.setName("Áo mới");
        input.setPrice(100000.0);
        input.setDescription("Mô tả");
        when(repository.save(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            p.setId("new-id");
            return p;
        });

        service.createProduct(input);

        verify(publisher).publishEvent(new ProductChangedEvent("new-id", false));
    }

    @Test
    void updateProduct_phatSuKien() {
        Product existing = new Product();
        existing.setId("p1");
        existing.setName("Áo cũ");
        when(repository.findById("p1")).thenReturn(Optional.of(existing));
        when(repository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        Product update = new Product();
        update.setDescription("Mô tả mới");
        update.setActive(true);
        service.updateProduct("p1", update);

        verify(publisher).publishEvent(new ProductChangedEvent("p1", false));
    }

    @Test
    void deleteProduct_phatSuKienDaXoa() {
        Product existing = new Product();
        existing.setId("p1");
        when(repository.findById("p1")).thenReturn(Optional.of(existing));

        service.deleteProduct("p1");

        verify(publisher).publishEvent(new ProductChangedEvent("p1", true));
    }
}
