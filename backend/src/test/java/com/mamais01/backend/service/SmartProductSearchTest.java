package com.mamais01.backend.service;

import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService;
import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService.ProductMatch;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Tìm kiếm thông minh: lọc điểm Vector DB, xếp theo độ liên quan, quay về tìm thường khi Vector DB lỗi. */
class SmartProductSearchTest {

    private final ProductRepository repo = mock(ProductRepository.class);
    private final KnowledgeBaseService kb = mock(KnowledgeBaseService.class);
    private final Sort sort = Sort.by("position");

    @SuppressWarnings("unchecked")
    private SmartProductSearch service(KnowledgeBaseService knowledge) {
        ObjectProvider<KnowledgeBaseService> k = mock(ObjectProvider.class);
        when(k.getIfAvailable()).thenReturn(knowledge);
        ObjectProvider<InventoryService> inv = mock(ObjectProvider.class);
        return new SmartProductSearch(repo, k, inv, 0.79, 0.03, 8);
    }

    private static Product product(String id, String name, String description) {
        Product p = new Product();
        p.setId(id);
        p.setName(name);
        p.setDescription(description);
        return p;
    }

    @SuppressWarnings("unchecked")
    private void repoReturns(Product... ps) {
        when(repo.findProductsWithFilters(anyString(), any(List.class), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), isNull(), isNull(), eq(false), any(Pageable.class))).thenReturn(new PageImpl<>(List.of(ps)));
    }

    @Test
    void pick_diemToiThieu_ganDinh_toiDa() {
        List<ProductMatch> m = List.of(new ProductMatch("a", 0.835), new ProductMatch("b", 0.824), new ProductMatch("c", 0.808),
                new ProductMatch("d", 0.801), new ProductMatch("e", 0.78));
        // đỉnh 0,835 → cắt 0,805: nhận a, b, c (d cách đỉnh quá xa, e dưới mức tối thiểu)
        assertThat(SmartProductSearch.pick(m, 0.79, 0.03, 8)).containsOnlyKeys("a", "b", "c");
        // tối đa 2 sản phẩm, giữ điểm cao nhất
        assertThat(SmartProductSearch.pick(m, 0.79, 0.03, 2).keySet()).containsExactly("a", "b");
        // câu vô nghĩa: điểm đều thấp → không nhận gì
        assertThat(SmartProductSearch.pick(List.of(new ProductMatch("x", 0.756)), 0.79, 0.03, 8)).isEmpty();
    }

    @Test
    void textRank_tenTruoc_moTaSau_aiCuoi() {
        assertThat(SmartProductSearch.textRank(product("1", "SSMA Racing HOODIE", ""), "hoodie")).isZero();
        assertThat(SmartProductSearch.textRank(product("2", "Bomber", "áo khoác kiểu hoodie"), "hoodie")).isEqualTo(1);
        assertThat(SmartProductSearch.textRank(product("3", "Knit sweater", "len ấm"), "hoodie")).isEqualTo(2);
    }

    @Test
    void xepTheoDoLienQuan_vaGanNhanAi() {
        when(kb.isReady()).thenReturn(true);
        when(kb.searchProducts(eq("áo khoác đen"), anyInt())).thenReturn(List.of(
                new ProductMatch("p-coat", 0.82), new ProductMatch("p-bomber", 0.835)));
        // Mongo trả theo vị trí hiển thị; khớp tên phải lên đầu, các món chỉ khớp ý nghĩa xếp theo điểm
        repoReturns(product("p-coat", "Thorns Coat", "dáng dài"), product("p-tee", "Áo khoác đen basic", ""),
                product("p-bomber", "Mama Bomber", "nylon"));

        SmartProductSearch.Result r = service(kb).search("áo khoác đen", null, null, null, null, null, null, null,
                null, sort, 1, 12);

        assertThat(r.page().getContent()).extracting(Product::getId).containsExactly("p-tee", "p-bomber", "p-coat");
        assertThat(r.aiMatchIds()).containsExactlyInAnyOrder("p-bomber", "p-coat");
        assertThat(r.smart()).isTrue();
        assertThat(r.page().getTotalElements()).isEqualTo(3);
    }

    @Test
    void vectorDbLoi_quayVeTimThuong() {
        when(kb.isReady()).thenReturn(true);
        when(kb.searchProducts(anyString(), anyInt())).thenThrow(new IllegalStateException("Atlas down"));
        repoReturns(product("p1", "Hoodie đen", ""));

        SmartProductSearch.Result r = service(kb).search("hoodie", null, null, null, null, null, null, null,
                null, sort, 1, 12);

        assertThat(r.page().getContent()).extracting(Product::getId).containsExactly("p1");
        assertThat(r.aiMatchIds()).isEmpty();
        assertThat(r.smart()).isFalse();
    }

    @Test
    void khongCoVectorDb_vanTimDuoc() {
        repoReturns(product("p1", "Jeans", ""));
        SmartProductSearch.Result r = service(null).search("jeans", null, null, null, null, null, null, null,
                null, sort, 1, 12);
        assertThat(r.page().getContent()).hasSize(1);
        assertThat(r.smart()).isFalse();
    }

    private static Product product(String id, String name, String category, boolean active) {
        Product p = product(id, name, "");
        p.setCategory(category);
        p.setActive(active);
        return p;
    }

    @Test
    void sanPhamTuongTu_cungLoaiTruoc_boMonAn_khongTraChinhNo() {
        when(kb.isReady()).thenReturn(true);
        Product jeans = product("j1", "Distressed jeans", "PANTS", true);
        when(kb.similarProducts(eq("j1"), anyInt())).thenReturn(List.of(
                new ProductMatch("bomber", 0.83), new ProductMatch("j2", 0.82), new ProductMatch("hidden", 0.81)));
        when(repo.findAllById(any())).thenReturn(List.of(product("bomber", "Bomber", "OUTERWEAR", true),
                product("j2", "MMF jeans", "PANTS", true), product("hidden", "Ẩn", "PANTS", false)));
        when(repo.findProductsWithFilters(isNull(), any(), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), eq(false), any(Pageable.class))).thenReturn(new PageImpl<>(List.of(jeans)));

        List<Product> out = service(kb).similar(jeans, 8);

        // jeans cùng loại lên đầu dù điểm thấp hơn bomber; sản phẩm đang ẩn bị bỏ; không gợi ý chính nó
        assertThat(out).extracting(Product::getId).containsExactly("j2", "bomber");
    }

    @Test
    void sanPhamTuongTu_vectorDbLoi_dungCungDanhMuc() {
        when(kb.isReady()).thenReturn(true);
        when(kb.similarProducts(anyString(), anyInt())).thenThrow(new IllegalStateException("Atlas down"));
        Product tee = product("t1", "Basic tee", "TEES", true);
        when(repo.findProductsWithFilters(isNull(), any(), isNull(), isNull(), isNull(), isNull(), isNull(), isNull(),
                isNull(), eq(false), any(Pageable.class))).thenReturn(new PageImpl<>(List.of(tee,
                product("t2", "Striped tee", "TEES", true), product("t3", "Icy tee", "TEES", true))));

        assertThat(service(kb).similar(tee, 8)).extracting(Product::getId).containsExactly("t2", "t3");
    }

    /** Khớp tên / mô tả không phân biệt dấu → không bị gắn nhầm nhãn "tìm nhờ AI" (rank 2). */
    @org.junit.jupiter.api.Test
    void textRank_khongPhanBietDau() {
        com.mamais01.backend.model.Product p = new com.mamais01.backend.model.Product();
        p.setName("Áo Thun Basic");
        p.setDescription("Chất cotton thoáng mát");
        org.assertj.core.api.Assertions.assertThat(SmartProductSearch.textRank(p, "ao thun")).isEqualTo(0);
        org.assertj.core.api.Assertions.assertThat(SmartProductSearch.textRank(p, "thoang mat")).isEqualTo(1);
        org.assertj.core.api.Assertions.assertThat(SmartProductSearch.textRank(p, "quan jean")).isEqualTo(2);
    }
}
