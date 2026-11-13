package com.mamais01.backend.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.User;
import com.mamais01.backend.service.OrderService;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // POST /api/orders (Public / Protected mixed)
    @PostMapping
    public ResponseEntity<Map<String, Object>> createOrder(
            @RequestBody Order order,
            @AuthenticationPrincipal User currentUser) {
        Order created = orderService.createOrder(order, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("success", true, "order", created));
    }

    // GET /api/orders/my
    @GetMapping("/my")
    public ResponseEntity<Map<String, Object>> getMyOrders(
            @AuthenticationPrincipal User currentUser,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit) {
        
        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100

        Page<Order> orderPage = orderService.getMyOrders(currentUser, status, page, limit);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "orders", orderPage.getContent(),
                "pagination", Map.of(
                        "page", page,
                        "limit", limit,
                        "total", orderPage.getTotalElements(),
                        "pages", orderPage.getTotalPages()
                )
        ));
    }

    // POST /api/orders/track (Public) — body: { "code": "ABCD1234", "phone": "09xxxxxxxx" }
    @PostMapping("/track")
    public ResponseEntity<Map<String, Object>> trackOrder(@RequestBody Map<String, String> body) {
        Map<String, Object> order = orderService.trackOrder(body.get("code"), body.get("phone"));
        return ResponseEntity.ok(Map.of("success", true, "order", order));
    }

    // GET /api/orders/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getOrderById(
            @PathVariable String id,
            @AuthenticationPrincipal User currentUser) {
        Order order = orderService.getOrderById(id, currentUser);
        return ResponseEntity.ok(Map.of("success", true, "order", order));
    }

    // PUT /api/orders/{id}/cancel
    @PutMapping("/{id}/cancel")
    public ResponseEntity<Map<String, Object>> cancelOrder(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User currentUser) {
        String reason = body.get("reason");
        Order order = orderService.cancelOrder(id, reason, currentUser);
        return ResponseEntity.ok(Map.of("success", true, "order", order));
    }
}
