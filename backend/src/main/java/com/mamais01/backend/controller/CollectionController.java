package com.mamais01.backend.controller;

import com.mamais01.backend.model.Collection;
import com.mamais01.backend.service.CollectionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/collections")
public class CollectionController {

    private final CollectionService collectionService;

    public CollectionController(CollectionService collectionService) {
        this.collectionService = collectionService;
    }

    // GET /api/collections
    @GetMapping
    public ResponseEntity<Map<String, Object>> getCollections(
            @RequestParam(required = false) String admin) {
        
        boolean isAdmin = "true".equals(admin);
        List<Collection> collections = collectionService.getAllCollections(isAdmin);
        
        return ResponseEntity.ok(Map.of(
                "success", true,
                "collections", collections
        ));
    }

    // POST /api/collections (Admin only)
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createCollection(@RequestBody Collection collection) {
        Collection created = collectionService.createCollection(collection);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "collection", created
        ));
    }

    // PUT /api/collections/{id} (Admin only)
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateCollection(
            @PathVariable String id,
            @RequestBody Collection collection) {
        Collection updated = collectionService.updateCollection(id, collection);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "collection", updated
        ));
    }

    // DELETE /api/collections/{id} (Admin only)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteCollection(@PathVariable String id) {
        collectionService.deleteCollection(id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Collection deleted"
        ));
    }
}
