package com.mamais01.backend.migration;

import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductDocumentMapperTest {

    @Test
    void mapHopLe_tuDongSinhSkuKhiThieu() {
        ObjectId pId = new ObjectId();
        Document doc = new Document("_id", pId)
                .append("sold", 12)
                .append("variants", List.of(
                        new Document("size", "S").append("stock", 5),
                        new Document("size", "M").append("stock", 10),
                        new Document("size", "L").append("stock", 0).append("sku", "CUSTOM-L")
                ));

        ProductInventoryImportRecord record = ProductDocumentMapper.map(doc);

        assertThat(record.productId()).isEqualTo(pId.toHexString());
        assertThat(record.sold()).isEqualTo(12);
        assertThat(record.variants()).hasSize(3);

        // Variant S: tự sinh SKU
        assertThat(record.variants().get(0).sku()).isEqualTo(pId.toHexString() + "-S");
        assertThat(record.variants().get(0).size()).isEqualTo("S");
        assertThat(record.variants().get(0).stock()).isEqualTo(5);
        assertThat(record.variants().get(0).color()).isNull();

        // Variant M: tự sinh SKU
        assertThat(record.variants().get(1).sku()).isEqualTo(pId.toHexString() + "-M");
        assertThat(record.variants().get(1).stock()).isEqualTo(10);

        // Variant L: giữ SKU đã có (chuẩn hóa in hoa)
        assertThat(record.variants().get(2).sku()).isEqualTo("CUSTOM-L");
        assertThat(record.variants().get(2).stock()).isZero();
    }

    @Test
    void chanTonKhoAm() {
        ObjectId pId = new ObjectId();
        Document doc = new Document("_id", pId)
                .append("variants", List.of(
                        new Document("size", "XL").append("stock", -3)
                ));

        assertThatThrownBy(() -> ProductDocumentMapper.map(doc))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tồn kho không được âm");
    }

    @Test
    void chanSoldAm() {
        ObjectId pId = new ObjectId();
        Document doc = new Document("_id", pId)
                .append("sold", -1);

        assertThatThrownBy(() -> ProductDocumentMapper.map(doc))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("sold không được âm");
    }

    @Test
    void chanTrungLapSizeTrongMotSanPham() {
        ObjectId pId = new ObjectId();
        Document doc = new Document("_id", pId)
                .append("variants", List.of(
                        new Document("size", "M").append("stock", 5),
                        new Document("size", "M").append("stock", 8)
                ));

        assertThatThrownBy(() -> ProductDocumentMapper.map(doc))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("trùng lặp size M");
    }
}

