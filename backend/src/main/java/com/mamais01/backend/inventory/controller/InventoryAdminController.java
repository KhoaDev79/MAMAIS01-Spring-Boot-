package com.mamais01.backend.inventory.controller;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.inventory.service.InventoryMirrorService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Vận hành tồn kho cho admin (không có giao diện, dùng qua API / Swagger):
 * xem tình trạng đồng bộ bản sao MongoDB + sổ kho, chạy đối soát và sửa bản sao ngay.
 */
@RestController
@RequestMapping("/api/admin/inventory")
@PreAuthorize("hasRole('ADMIN')")
public class InventoryAdminController {

    private final InventoryMirrorService mirror;
    private final OutboxService outbox;

    public InventoryAdminController(InventoryMirrorService mirror, OutboxService outbox) {
        this.mirror = mirror;
        this.outbox = outbox;
    }

    // GET /api/admin/inventory/reconciliation — chỉ KIỂM TRA, không sửa gì
    @GetMapping("/reconciliation")
    public ResponseEntity<Map<String, Object>> check() {
        return ResponseEntity.ok(body(mirror.reconcile(false)));
    }

    // POST /api/admin/inventory/reconciliation — kiểm tra và SỬA bản sao MongoDB theo PostgreSQL
    @PostMapping("/reconciliation")
    public ResponseEntity<Map<String, Object>> fix() {
        return ResponseEntity.ok(body(mirror.reconcile(true)));
    }

    private Map<String, Object> body(InventoryMirrorService.ReconciliationReport r) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("productsChecked", r.productsChecked());
        out.put("mirrorMismatches", r.mirrorMismatches());
        out.put("mirrorFixed", r.mirrorFixed());
        out.put("productsWithoutInventory", r.productsWithoutInventory());
        out.put("ledgerMismatches", r.ledgerMismatches());
        out.put("orphanInventory", r.orphanInventory());   // tồn kho / đã bán của sản phẩm không còn (7.2)
        out.put("orphanRemoved", r.orphanRemoved());
        out.put("details", r.details());
        out.put("outbox", outbox.stats());
        return out;
    }
}
