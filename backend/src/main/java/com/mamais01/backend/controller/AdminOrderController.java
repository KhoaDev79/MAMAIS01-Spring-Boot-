package com.mamais01.backend.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.service.AdminOrderService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/orders")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOrderController {

    private final AdminOrderService orderService;

    private final com.mamais01.backend.service.OrderReportService reports;

    public AdminOrderController(AdminOrderService orderService, com.mamais01.backend.service.OrderReportService reports) {
        this.orderService = orderService;
        this.reports = reports;
    }

    // GET /api/admin/orders
    @GetMapping
    public ResponseEntity<Map<String, Object>> getAllOrders(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String paymentStatus,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "createdAt") String sort,
            @RequestParam(defaultValue = "desc") String order,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit) {

        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100

        Page<Order> orderPage = orderService.getAllOrders(status, paymentStatus, search, sort, order, page, limit);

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

    // PUT /api/admin/orders/{id}/status
    @PutMapping("/{id}/status")
    public ResponseEntity<Map<String, Object>> updateOrderStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {
        String orderStatus = body.get("orderStatus");
        String paymentStatus = body.get("paymentStatus");

        // Lịch sử trạng thái ghi đúng tài khoản admin thực hiện (A3)
        Order updated = orderService.updateOrderStatus(id, orderStatus, paymentStatus, admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", updated));
    }

    // PUT /api/admin/orders/{id}/shipping
    @PutMapping("/{id}/shipping")
    public ResponseEntity<Map<String, Object>> updateOrderShippingInfo(
            @PathVariable String id,
            @RequestBody com.mamais01.backend.model.ShippingInfo shippingInfo,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {

        Order updated = orderService.updateOrderShippingInfo(id, shippingInfo, admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", updated));
    }

    // PUT /api/admin/orders/{id}/tracking — body { trackingUrl, trackingNumber?, notify? }
    @PutMapping("/{id}/tracking")
    public ResponseEntity<Map<String, Object>> updateTracking(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User admin) {
        Object url = body.get("trackingUrl");
        Object number = body.get("trackingNumber");
        Order updated = orderService.updateTracking(id, url == null ? null : url.toString(), number == null ? null : number.toString(),
                Boolean.TRUE.equals(body.get("notify")), admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of("success", true, "order", updated));
    }

    // GET /api/admin/orders/stats
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAdminStats() {
        Map<String, Object> stats = reports.adminStats();
        return ResponseEntity.ok(Map.of("success", true, "stats", stats));
    }

    // GET /api/admin/orders/reports
    @GetMapping("/reports")
    public ResponseEntity<Map<String, Object>> getAdminReports(
            @RequestParam(defaultValue = "30") int days) {
        Map<String, Object> data = reports.adminReports(days);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "revenueByDay", data.get("revenueByDay"),
            "topProducts", data.get("topProducts"),
            "ordersByStatus", data.get("ordersByStatus")
        ));
    }
}
