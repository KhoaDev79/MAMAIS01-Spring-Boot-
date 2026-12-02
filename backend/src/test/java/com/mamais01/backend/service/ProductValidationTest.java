package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Admin tạo / sửa sản phẩm giá âm phải bị chặn (400); gõ chữ vào ô "giá từ" không được gây 500. */
class ProductValidationTest {

    private final ProductRepository repository = mock(ProductRepository.class);
    private final ProductService service = new ProductService(repository, mock(ApplicationEventPublisher.class),
            mock(InventoryService.class));

    private static Product product(double price) {
        Product p = new Product();
        p.setName("Áo");
        p.setDescription("Mô tả");
        p.setPrice(price);
        return p;
    }

    private static void assert400(Runnable call, String message) {
        assertThatThrownBy(call::run).isInstanceOf(ApiException.class)
                .hasMessageContaining(message)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(400));
    }

    @Test
    void taoSanPhamGiaAm_bi400_vaKhongLuu() {
        assert400(() -> service.createProduct(product(-1000)), "Giá bán phải lớn hơn 0");
        assert400(() -> service.createProduct(product(0)), "Giá bán phải lớn hơn 0");
        Product p = product(100000);
        p.setOriginalPrice(-5.0);
        assert400(() -> service.createProduct(p), "Giá gốc không được âm");
        verify(repository, never()).save(any());
    }

    @Test
    void suaSanPhamGiaAm_bi400_conDoiTruongKhacThiVanDuoc() {
        Product existing = product(200000);
        existing.setId("p1");
        when(repository.findById("p1")).thenReturn(Optional.of(existing));
        when(repository.save(any(Product.class))).thenAnswer(inv -> inv.getArgument(0));

        Product bad = new Product();
        bad.setPrice(-1.0);
        assert400(() -> service.updateProduct("p1", bad, Set.of("price")), "Giá bán phải lớn hơn 0");
        assertThat(existing.getPrice()).isEqualTo(200000.0);

        // Chỉ đổi vị trí (không gửi giá) → không bị kiểm tra giá
        Product move = new Product();
        move.setPosition(3);
        service.updateProduct("p1", move, Set.of("position"));
        assertThat(existing.getPosition()).isEqualTo(3);
    }

    @Test
    void locGia_chuHoacAm_bi400_trongThiBoQua() {
        assert400(() -> ProductService.priceFilter("abc", "Giá từ"), "Giá từ phải là số");
        assert400(() -> ProductService.priceFilter("NaN", "Giá từ"), "phải là số");
        assert400(() -> ProductService.priceFilter("-10", "Giá đến"), "Giá đến không được âm");
        assertThat(ProductService.priceFilter(null, "Giá từ")).isNull();
        assertThat(ProductService.priceFilter("  ", "Giá từ")).isNull();
        assertThat(ProductService.priceFilter("150000", "Giá từ")).isEqualTo(150000.0);
    }

    @Test
    void danhSachSanPham_giaTuLaChu_bi400KhongPhai500() {
        assert400(() -> service.getProducts(null, null, null, null, null, "abc", null, null, null, "asc", 1, 12, null, null),
                "Giá từ phải là số");
    }

    /** Slug giữ đủ chữ khi tên có dấu (trước đây "Áo thun" → "o-thun-…"). */
    @Test
    void slug_boDauTiengViet_khongMatChu() {
        assertThat(ProductService.generateSlug("Áo Thun Đen")).matches("ao-thun-den-\\d+");
        assertThat(ProductService.generateSlug("Đầm Suông - Họa Tiết")).matches("dam-suong-hoa-tiet-\\d+");
        assertThat(ProductService.generateSlug("  Quần  Jean (2026)  ")).matches("quan-jean-2026-\\d+");
        assertThat(ProductService.generateSlug("★★★")).matches("san-pham-\\d+");
    }
}
