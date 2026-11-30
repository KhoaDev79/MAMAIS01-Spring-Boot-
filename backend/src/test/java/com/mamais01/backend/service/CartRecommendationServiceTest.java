package com.mamais01.backend.service;

import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.order.service.OrderStatsService;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.tracking.ShopperProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Gợi ý ở giỏ hàng: món phối được, loại món trong giỏ / hết hàng / khác giới / quá đắt, ưu tiên "hay mua cùng". */
class CartRecommendationServiceTest {

    private final ProductRepository repo = mock(ProductRepository.class);
    private final OrderStatsService stats = mock(OrderStatsService.class);

    @SuppressWarnings("unchecked")
    private CartRecommendationService service(OrderStatsService orderStats) {
        ObjectProvider<OrderStatsService> o = mock(ObjectProvider.class);
        when(o.getIfAvailable()).thenReturn(orderStats);
        ObjectProvider<InventoryService> inv = mock(ObjectProvider.class);
        ObjectProvider<ShopperProfileService> prof = mock(ObjectProvider.class);
        return new CartRecommendationService(repo, o, inv, prof);
    }

    private static Product p(String id, String category, String gender, double price, Object... sizeStock) {
        Product p = new Product();
        p.setId(id);
        p.setName(id);
        p.setCategory(category);
        p.setGender(gender);
        p.setPrice(price);
        List<Variant> vs = new ArrayList<>();
        for (int i = 0; i < sizeStock.length; i += 2) {
            Variant v = new Variant();
            v.setSize((String) sizeStock[i]);
            v.setStock((Integer) sizeStock[i + 1]);
            vs.add(v);
        }
        p.setVariants(vs);
        return p;
    }

    private static List<String> ids(CartRecommendationService.Result r) {
        return r.products().stream().map(Product::getId).toList();
    }

    @Test
    void goiYMonPhoiDuoc_khongGoiYMonTrongGio_hetHang_khacGioi_quaDat() {
        Product tee = p("tee", "TEES", "nam", 500_000, "M", 3);
        Product pants = p("pants", "PANTS", "nam", 700_000, "M", 2);
        Product cap = p("cap", "ACCESSORIES", "unisex", 300_000, "ONE SIZE", 5);
        Product tee2 = p("tee2", "TEES", "nam", 450_000, "M", 4);              // cùng loại với món trong giỏ → xếp sau
        Product dress = p("dress", "PANTS", "nu", 400_000, "M", 4);            // đồ nữ, giỏ toàn đồ nam → loại
        Product coat = p("coat", "OUTERWEAR", "nam", 5_000_000, "M", 1);        // > 1,5 lần món đắt nhất → loại
        Product soldOut = p("soldout", "SHORTS", "nam", 400_000, "M", 0);       // hết hàng → loại
        Product hidden = p("hidden", "PANTS", "nam", 400_000, "M", 9);
        hidden.setActive(false);                                                // đang ẩn → loại
        when(repo.findAll()).thenReturn(List.of(tee, pants, cap, tee2, dress, coat, soldOut, hidden));

        var r = service(null).forCart(List.of("tee"), List.of("M"), 4);

        assertThat(ids(r)).containsExactly("pants", "cap", "tee2");
        assertThat(r.strategy()).isEqualTo("complete_look");
    }

    @Test
    void hayMuaCung_lenDauVaGhiNguon() {
        Product tee = p("tee", "TEES", "unisex", 500_000, "M", 3);
        Product pants = p("pants", "PANTS", "unisex", 600_000, "M", 2);
        Product shorts = p("shorts", "SHORTS", "unisex", 400_000, "M", 2);
        when(repo.findAll()).thenReturn(List.of(tee, pants, shorts));
        when(stats.boughtTogether(any(), anyInt())).thenReturn(Map.of("shorts", 5L));

        var r = service(stats).forCart(List.of("tee"), List.of(), 4);

        assertThat(ids(r)).containsExactly("shorts", "pants");
        assertThat(r.strategy()).isEqualTo("bought_together");
    }

    @Test
    void toiDa2MonMoiDanhMuc_vaGioiHanSoLuong() {
        Product tee = p("tee", "TEES", "all", 1_000_000, "M", 3);
        List<Product> all = new ArrayList<>(List.of(tee));
        for (int i = 0; i < 5; i++) all.add(p("pants" + i, "PANTS", "all", 500_000, "M", 1));
        for (int i = 0; i < 5; i++) all.add(p("acc" + i, "ACCESSORIES", "all", 200_000, "ONE SIZE", 1));
        when(repo.findAll()).thenReturn(all);

        var r = service(null).forCart(List.of("tee"), List.of(), 4);

        assertThat(r.products()).hasSize(4);
        assertThat(r.products().stream().filter(x -> x.getCategory().equals("PANTS"))).hasSize(2);
        assertThat(r.products().stream().filter(x -> x.getCategory().equals("ACCESSORIES"))).hasSize(2);
    }

    @Test
    void loiPostgres_vanGoiYTheoCachPhoiDo() {
        Product tee = p("tee", "TEES", "all", 500_000, "M", 3);
        Product pants = p("pants", "PANTS", "all", 600_000, "M", 2);
        when(repo.findAll()).thenReturn(List.of(tee, pants));
        when(stats.boughtTogether(any(), anyInt())).thenThrow(new RuntimeException("db down"));

        assertThat(ids(service(stats).forCart(List.of("tee"), List.of(), 4))).containsExactly("pants");
    }

    @Test
    void gioiTinhBiLoai() {
        assertThat(CartRecommendationService.excludedGender(List.of(p("a", "TEES", "nam", 1)))).isEqualTo("nu");
        assertThat(CartRecommendationService.excludedGender(List.of(p("a", "TEES", "nu", 1)))).isEqualTo("nam");
        assertThat(CartRecommendationService.excludedGender(Arrays.asList(p("a", "TEES", "nam", 1), p("b", "TEES", "unisex", 1)))).isNull();
    }

    @Test
    void caNhanHoa_danhMucKhachHayXemLenTruoc_monVuaMuaKhongGoiYLai() {
        Product tee = p("tee", "TEES", "all", 800_000, "M", 3);
        Product pants = p("pants", "PANTS", "all", 700_000, "M", 2);
        Product coat = p("coat", "OUTERWEAR", "all", 900_000, "M", 2);
        Product coat2 = p("coat2", "OUTERWEAR", "all", 950_000, "M", 2);
        Product cap = p("cap", "ACCESSORIES", "all", 300_000, "ONE SIZE", 5);
        when(repo.findAll()).thenReturn(List.of(tee, pants, coat, coat2, cap));

        // Không có lịch sử: quần / phụ kiện (phối được, nhiều điểm hơn) đứng trước
        assertThat(ids(service(null).forCart(List.of("tee"), List.of(), 2))).doesNotContain("coat2");

        // Khách xem áo khoác rất nhiều, vừa mua "coat" → áo khoác khác lên đầu, "coat" bị loại, nguồn = personal
        var me = new CartRecommendationService.Shopper(Map.of("coat", 6.0, "coat2", 4.0), Map.of("coat", 1L));
        var r = service(null).forCart(List.of("tee"), List.of(), 2, me);
        assertThat(ids(r)).first().isEqualTo("coat2");
        assertThat(ids(r)).doesNotContain("coat");
        assertThat(r.strategy()).isEqualTo("personal");
    }

    @Test
    void gioTrong_goiYToi12Mon_toiDa4MonMoiLoai() {
        List<Product> all = new ArrayList<>();
        for (String cat : List.of("TEES", "PANTS", "HOODIES", "OUTERWEAR")) {
            for (int i = 0; i < 6; i++) all.add(p(cat + i, cat, "all", 500_000, "M", 1));
        }
        when(repo.findAll()).thenReturn(all);

        var r = service(null).forCart(List.of(), List.of(), 12);

        assertThat(r.products()).hasSize(12);
        assertThat(r.products().stream().collect(java.util.stream.Collectors.groupingBy(Product::getCategory)).values())
                .allSatisfy(list -> assertThat(list).hasSizeLessThanOrEqualTo(4));
        assertThat(r.strategy()).isEqualTo("popular");
    }

    @Test
    void khoItLoai_vanBuChoDuSoMon() {
        List<Product> all = new ArrayList<>();
        for (int i = 0; i < 10; i++) all.add(p("tee" + i, "TEES", "all", 500_000, "M", 1));
        all.add(p("pants", "PANTS", "all", 500_000, "M", 1));
        when(repo.findAll()).thenReturn(all);

        var r = service(null).forCart(List.of(), List.of(), 8);

        assertThat(r.products()).hasSize(8);
        assertThat(ids(r)).contains("pants");
    }
}
