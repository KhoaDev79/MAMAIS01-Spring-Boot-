package com.mamais01.backend.chatbot.dto;

import com.mamais01.backend.model.Product;

import java.util.List;

/** Thẻ sản phẩm hiển thị trong khung chat (có chọn size + thêm vào giỏ). */
public record ProductCard(
        String id,
        String slug,
        String name,
        Double price,
        Double originalPrice,
        String image,
        String condition,
        List<SizeStock> sizes) {

    public record SizeStock(String size, int stock) {}

    public static ProductCard from(Product p) {
        List<SizeStock> sizes = p.getVariants() == null ? List.of() : p.getVariants().stream()
                .map(v -> new SizeStock(v.getSize(), v.getStock() == null ? 0 : v.getStock()))
                .toList();
        String image = p.getImages() == null || p.getImages().isEmpty() ? "" : p.getImages().get(0);
        return new ProductCard(p.getId(), p.getSlug(), p.getName(), p.getPrice(), p.getOriginalPrice(),
                image, p.getCondition() == null ? "" : p.getCondition(), sizes);
    }
}
