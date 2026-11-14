package com.mamais01.backend.migration;

import com.mamais01.backend.coupon.dto.CouponImportRecord;
import com.mamais01.backend.coupon.service.CouponImportService;
import com.mamais01.backend.order.dto.OrderImportRecord;
import com.mamais01.backend.order.service.OrderImportService;
import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord;
import com.mamais01.backend.inventory.service.InventoryImportService;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Công cụ chuyển dữ liệu MongoDB → PostgreSQL. CHỈ chạy khi bật profile "migrate", không bao giờ tự chạy cùng website.
 * MongoDB chỉ được ĐỌC (không sửa / xóa gì), giữ nguyên làm bản sao lưu.
 *
 * Cách chạy (từ thư mục backend, sau khi build jar):
 *   java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=migrate --migration.steps=users
 *   java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=migrate --migration.steps=coupons
 *   java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=migrate --migration.steps=orders
 *
 * Mỗi bước: đọc nguồn → ghi đè an toàn vào PostgreSQL → đọc ngược lại đối chiếu từng bản ghi → in báo cáo.
 * Có thể chạy lại nhiều lần (không tạo trùng). Thoát với mã 1 nếu có bản ghi lỗi / lệch.
 */
@Component
@Profile("migrate")
public class MongoToPostgresMigration implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(MongoToPostgresMigration.class);

    private final MongoTemplate mongo;
    private final UserImportService userImport;
    private final List<String> steps;
    private final ApplicationContext context;
    private final boolean exitWhenDone;
    private final boolean overwriteExistingUsers;
    private final CouponImportService couponImport;
    private final boolean overwriteExistingCoupons;
    private final InventoryImportService inventoryImport;
    private final boolean overwriteExistingInventory;
    private final OrderImportService orderImport;
    private final boolean overwriteExistingOrders;
    private boolean failed;

    public MongoToPostgresMigration(MongoTemplate mongo, UserImportService userImport,
                                    @Value("${migration.steps:users}") List<String> steps,
                                    @Value("${migration.exit-when-done:true}") boolean exitWhenDone,
                                    @Value("${migration.users.overwrite-existing:false}") boolean overwriteExistingUsers,
                                    CouponImportService couponImport,
                                    @Value("${migration.coupons.overwrite-existing:false}") boolean overwriteExistingCoupons,
                                    InventoryImportService inventoryImport,
                                    @Value("${migration.inventory.overwrite-existing:false}") boolean overwriteExistingInventory,
                                    OrderImportService orderImport,
                                    @Value("${migration.orders.overwrite-existing:false}") boolean overwriteExistingOrders,
                                    ApplicationContext context) {
        this.orderImport = orderImport;
        this.overwriteExistingOrders = overwriteExistingOrders;
        this.couponImport = couponImport;
        this.overwriteExistingCoupons = overwriteExistingCoupons;
        this.inventoryImport = inventoryImport;
        this.overwriteExistingInventory = overwriteExistingInventory;
        this.mongo = mongo;
        this.userImport = userImport;
        this.steps = steps;
        this.exitWhenDone = exitWhenDone;
        this.overwriteExistingUsers = overwriteExistingUsers;
        this.context = context;
    }

    public boolean hasFailed() {
        return failed;
    }

    @Override
    public void run(ApplicationArguments args) {
        for (String step : steps) {
            switch (step.trim()) {
                case "users" -> migrateUsers();
                case "coupons" -> migrateCoupons();
                case "inventory" -> migrateInventory();
                case "orders" -> migrateOrders();
                default -> {
                    log.error("[migration] Bước không hỗ trợ: {}", step);
                    failed = true;
                }
            }
        }
        if (exitWhenDone) {
            int code = failed ? 1 : 0; // mã thoát khác 0 khi có lỗi: dùng được trong script / CI
            System.exit(SpringApplication.exit(context, () -> code));
        }
    }

    private void migrateUsers() {
        log.info("[migration] === Bước users: MongoDB.users → PostgreSQL.users / user_addresses / user_wishlist ===");
        Map<UserImportService.Result, Integer> results = new EnumMap<>(UserImportService.Result.class);
        List<String> skipped = new ArrayList<>();
        List<String> mismatched = new ArrayList<>();
        List<String> kept = new ArrayList<>();
        List<UserImportRecord> sources = new ArrayList<>();
        int sourceCount = 0, sourceAddresses = 0, sourceWishlist = 0;

        for (Document d : mongo.getCollection("users").find()) {
            sourceCount++;
            String id = UserDocumentMapper.idOf(d.get("_id"));
            try {
                UserImportRecord record = UserDocumentMapper.map(d);
                UserImportService.Result result = userImport.upsert(record, overwriteExistingUsers);
                results.merge(result, 1, Integer::sum);
                if (result == UserImportService.Result.KEPT_TARGET) kept.add(id);
                else sources.add(record);
                sourceAddresses += record.addresses().size();
                sourceWishlist += record.wishlist().size();
            } catch (Exception e) {
                skipped.add(id + " (" + e.getMessage() + ")");
            }
        }

        // Đối chiếu: đọc ngược từ PostgreSQL, so từng trường với nguồn
        for (UserImportRecord source : sources) {
            Optional<UserImportRecord> stored = userImport.export(source.id());
            if (stored.isEmpty() || !UserImportService.sameData(source, stored.get())) mismatched.add(source.id());
        }

        long targetCount = userImport.count();
        log.info("[migration] Nguồn MongoDB: {} tài khoản ({} địa chỉ, {} mục wishlist)", sourceCount, sourceAddresses, sourceWishlist);
        log.info("[migration] Kết quả: tạo mới {}, cập nhật {}, không đổi {}, giữ bản PostgreSQL {}, bỏ qua {}",
                results.getOrDefault(UserImportService.Result.CREATED, 0),
                results.getOrDefault(UserImportService.Result.UPDATED, 0),
                results.getOrDefault(UserImportService.Result.UNCHANGED, 0), kept.size(), skipped.size());
        if (!kept.isEmpty()) {
            log.warn("[migration] {} tài khoản ở PostgreSQL mới hơn MongoDB nên được GIỮ NGUYÊN (website đã dùng PostgreSQL). "
                    + "Chỉ ghi đè khi chắc chắn: --migration.users.overwrite-existing=true", kept.size());
        }
        log.info("[migration] PostgreSQL hiện có {} tài khoản. Đối chiếu các bản ghi vừa nhập / không đổi: {} khớp, {} lệch",
                targetCount, sources.size() - mismatched.size(), mismatched.size());
        skipped.forEach(s -> log.warn("[migration] Bỏ qua tài khoản {}", s));
        mismatched.forEach(id -> log.error("[migration] LỆCH dữ liệu tài khoản {}", id));
        if (!skipped.isEmpty() || !mismatched.isEmpty() || targetCount < sourceCount) failed = true;
        log.info("[migration] Bước users: {}", failed ? "CÓ LỖI, xem chi tiết ở trên" : "THÀNH CÔNG");
    }

    private void migrateCoupons() {
        log.info("[migration] === Bước coupons: MongoDB.coupons → PostgreSQL.coupons / coupon_usages ===");
        Map<CouponImportService.Result, Integer> results = new EnumMap<>(CouponImportService.Result.class);
        List<String> skipped = new ArrayList<>();
        List<String> mismatched = new ArrayList<>();
        List<CouponImportRecord> sources = new ArrayList<>();
        int sourceCount = 0, sourceUsedCount = 0, sourceUsedBy = 0, missingUsers = 0;
        boolean failedBefore = failed;

        for (Document d : mongo.getCollection("coupons").find()) {
            sourceCount++;
            String id = UserDocumentMapper.idOf(d.get("_id"));
            try {
                CouponImportRecord record = CouponDocumentMapper.map(d);
                sourceUsedCount += record.usedCount();
                sourceUsedBy += record.usedByUserIds().size();
                CouponImportRecord resolved = couponImport.resolveUsers(record);
                missingUsers += record.usedByUserIds().size() - resolved.usedByUserIds().size();
                CouponImportService.Result result = couponImport.upsert(record, overwriteExistingCoupons);
                results.merge(result, 1, Integer::sum);
                if (result != CouponImportService.Result.KEPT_TARGET) sources.add(resolved);
            } catch (Exception e) {
                skipped.add(id + " (" + e.getMessage() + ")");
            }
        }

        for (CouponImportRecord source : sources) {
            Optional<CouponImportRecord> stored = couponImport.export(source.id());
            if (stored.isEmpty() || !stored.get().equals(CouponImportService.normalize(source))) mismatched.add(source.id());
        }

        long target = couponImport.count();
        log.info("[migration] Nguồn MongoDB: {} mã, tổng lượt đã dùng {} ({} lượt có ghi tài khoản)", sourceCount, sourceUsedCount, sourceUsedBy);
        log.info("[migration] Kết quả: tạo mới {}, cập nhật {}, không đổi {}, giữ bản PostgreSQL {}, bỏ qua {}",
                results.getOrDefault(CouponImportService.Result.CREATED, 0),
                results.getOrDefault(CouponImportService.Result.UPDATED, 0),
                results.getOrDefault(CouponImportService.Result.UNCHANGED, 0),
                results.getOrDefault(CouponImportService.Result.KEPT_TARGET, 0), skipped.size());
        if (missingUsers > 0) {
            log.warn("[migration] {} lượt dùng trỏ tới tài khoản không còn tồn tại → ghi thành lượt ẩn danh (vẫn tính vào tổng lượt)", missingUsers);
        }
        log.info("[migration] PostgreSQL hiện có {} mã, {} lượt dùng. Đối chiếu từng mã: {} khớp, {} lệch",
                target, couponImport.countUsages(), sources.size() - mismatched.size(), mismatched.size());
        skipped.forEach(s -> log.warn("[migration] Bỏ qua mã {}", s));
        mismatched.forEach(id -> log.error("[migration] LỆCH dữ liệu mã {}", id));
        if (!skipped.isEmpty() || !mismatched.isEmpty() || target < sourceCount) failed = true;
        log.info("[migration] Bước coupons: {}", failed && !failedBefore ? "CÓ LỖI, xem chi tiết ở trên" : "THÀNH CÔNG");
    }

    private void migrateInventory() {
        log.info("[migration] === Bước inventory: MongoDB.products (variants, sold) → PostgreSQL.product_variants / product_sales / inventory_movements ===");
        Map<InventoryImportService.Result, Integer> results = new EnumMap<>(InventoryImportService.Result.class);
        List<String> skipped = new ArrayList<>();
        List<String> mismatched = new ArrayList<>();
        List<ProductInventoryImportRecord> sources = new ArrayList<>();
        int sourceProducts = 0, sourceVariants = 0, sourceStock = 0, sourceSold = 0;
        boolean failedBefore = failed;

        for (Document d : mongo.getCollection("products").find()) {
            sourceProducts++;
            String id = UserDocumentMapper.idOf(d.get("_id"));
            try {
                ProductInventoryImportRecord record = ProductDocumentMapper.map(d);
                sourceSold += record.sold();
                sourceVariants += record.variants().size();
                for (ProductInventoryImportRecord.VariantImportRecord v : record.variants()) {
                    sourceStock += v.stock();
                }

                InventoryImportService.Result result = inventoryImport.upsert(record, overwriteExistingInventory);
                results.merge(result, 1, Integer::sum);
                if (result != InventoryImportService.Result.KEPT_TARGET) {
                    sources.add(record);
                }
            } catch (Exception e) {
                skipped.add(id + " (" + e.getMessage() + ")");
            }
        }

        // Đối chiếu từng sản phẩm với PostgreSQL
        for (ProductInventoryImportRecord source : sources) {
            Optional<ProductInventoryImportRecord> stored = inventoryImport.export(source.productId());
            if (stored.isEmpty() || !InventoryImportService.sameData(source, stored.get())) {
                mismatched.add(source.productId());
            }
        }

        long targetVariants = inventoryImport.countVariants();
        long targetSales = inventoryImport.countSales();
        long targetStock = inventoryImport.totalStock();
        long targetSold = inventoryImport.totalSold();
        long targetMovements = inventoryImport.countMovements();
        long targetDelta = inventoryImport.totalDelta();

        log.info("[migration] Nguồn MongoDB: {} sản phẩm, {} biến thể (SKU tự sinh), tổng tồn kho {}, tổng sold {}",
                sourceProducts, sourceVariants, sourceStock, sourceSold);
        log.info("[migration] Kết quả sản phẩm: tạo mới {}, cập nhật {}, không đổi {}, giữ bản PostgreSQL {}, bỏ qua {}",
                results.getOrDefault(InventoryImportService.Result.CREATED, 0),
                results.getOrDefault(InventoryImportService.Result.UPDATED, 0),
                results.getOrDefault(InventoryImportService.Result.UNCHANGED, 0),
                results.getOrDefault(InventoryImportService.Result.KEPT_TARGET, 0), skipped.size());
        log.info("[migration] PostgreSQL hiện có: {} biến thể, {} bản ghi sold, tổng tồn kho {}, tổng sold {}",
                targetVariants, targetSales, targetStock, targetSold);
        log.info("[migration] Sổ biến động kho (A2): {} dòng ghi nhận ban đầu, tổng delta = {}",
                targetMovements, targetDelta);

        // Đối soát nghiệp vụ: Tổng delta của sổ kho phải khớp chính xác với tổng tồn kho
        boolean auditMatched = targetStock == targetDelta;
        if (!auditMatched) {
            log.error("[migration] LỆCH ĐỐI SOÁT SỔ KHO: tổng delta ({}) khác tổng tồn kho ({})!", targetDelta, targetStock);
        } else {
            log.info("[migration] ĐỐI SOÁT SỔ KHO: KHỚP 100% (SUM(delta) = {} == totalStock = {})", targetDelta, targetStock);
        }

        log.info("[migration] Đối chiếu từng sản phẩm: {} khớp, {} lệch",
                sources.size() - mismatched.size(), mismatched.size());

        skipped.forEach(s -> log.warn("[migration] Bỏ qua sản phẩm {}", s));
        mismatched.forEach(id -> log.error("[migration] LỆCH dữ liệu tồn kho sản phẩm {}", id));

        if (!skipped.isEmpty() || !mismatched.isEmpty() || targetVariants < sourceVariants || !auditMatched) {
            failed = true;
        }
        log.info("[migration] Bước inventory: {}", failed && !failedBefore ? "CÓ LỖI, xem chi tiết ở trên" : "THÀNH CÔNG");
    }

    private void migrateOrders() {
        log.info("[migration] === Bước orders: MongoDB.orders → PostgreSQL.orders / order_items / order_status_history / payments ===");
        // Danh mục hiện tại của sản phẩm để chụp vào món (đơn cũ không lưu danh mục)
        Map<String, String> categoryByProduct = new java.util.HashMap<>();
        for (Document p : mongo.getCollection("products").find().projection(new Document("category", 1))) {
            String c = p.getString("category");
            if (c != null) categoryByProduct.put(UserDocumentMapper.idOf(p.get("_id")), c);
        }

        Map<OrderImportService.Result, Integer> results = new EnumMap<>(OrderImportService.Result.class);
        List<String> skipped = new ArrayList<>();
        List<String> mismatched = new ArrayList<>();
        List<OrderImportRecord> sources = new ArrayList<>();
        int sourceCount = 0, sourceItems = 0, guests = 0, missingUsers = 0, totalFormula = 0, itemsFormula = 0, deletedProducts = 0;
        java.math.BigDecimal sourceTotal = java.math.BigDecimal.ZERO;
        boolean failedBefore = failed;

        // Theo thứ tự thời gian đặt → mã đơn cấp mới tăng dần đúng thứ tự đặt hàng
        for (Document d : mongo.getCollection("orders").find().sort(new Document("createdAt", 1).append("_id", 1))) {
            sourceCount++;
            String id = UserDocumentMapper.idOf(d.get("_id"));
            try {
                OrderImportRecord record = OrderDocumentMapper.map(d, categoryByProduct);
                sourceItems += record.items().size();
                sourceTotal = sourceTotal.add(record.totalPrice());
                if (record.userId() == null) guests++;
                if (!OrderImportService.totalConsistent(record)) totalFormula++;
                if (!OrderImportService.itemsConsistent(record)) itemsFormula++;
                deletedProducts += (int) record.items().stream().filter(it -> !categoryByProduct.containsKey(it.productId())).count();
                OrderImportRecord resolved = orderImport.resolveUser(record);
                if (record.userId() != null && resolved.userId() == null) missingUsers++;
                OrderImportService.Result result = orderImport.upsert(record, overwriteExistingOrders);
                results.merge(result, 1, Integer::sum);
                if (result != OrderImportService.Result.KEPT_TARGET) sources.add(resolved);
            } catch (Exception e) {
                skipped.add(id + " (" + e.getMessage() + ")");
            }
        }

        for (OrderImportRecord source : sources) {
            Optional<OrderImportRecord> stored = orderImport.export(source.id());
            if (stored.isEmpty() || !stored.get().equals(OrderImportService.normalize(source))) mismatched.add(source.id());
        }

        long target = orderImport.count();
        log.info("[migration] Nguồn MongoDB: {} đơn, {} món, tổng tiền {}đ, khách vãng lai {}", sourceCount, sourceItems,
                String.format("%,.0f", sourceTotal), guests);
        log.info("[migration] Kết quả: tạo mới {}, cập nhật {}, không đổi {}, giữ bản PostgreSQL {}, bỏ qua {}",
                results.getOrDefault(OrderImportService.Result.CREATED, 0),
                results.getOrDefault(OrderImportService.Result.UPDATED, 0),
                results.getOrDefault(OrderImportService.Result.UNCHANGED, 0),
                results.getOrDefault(OrderImportService.Result.KEPT_TARGET, 0), skipped.size());
        log.info("[migration] Ghi nhận (giữ nguyên số liệu nguồn, không tự sửa tiền): tổng tiền ≠ hàng + ship − giảm: {} đơn; "
                + "tiền hàng ≠ tổng các món: {} đơn; món của sản phẩm đã xóa: {}; tài khoản không còn: {}", totalFormula, itemsFormula,
                deletedProducts, missingUsers);
        log.info("[migration] PostgreSQL hiện có {} đơn, tổng tiền {}đ. Đối chiếu từng đơn: {} khớp, {} lệch", target,
                String.format("%,.0f", orderImport.sumTotal()), sources.size() - mismatched.size(), mismatched.size());
        skipped.forEach(x -> log.warn("[migration] Bỏ qua đơn {}", x));
        mismatched.forEach(id -> log.error("[migration] LỆCH dữ liệu đơn {}", id));
        if (!skipped.isEmpty() || !mismatched.isEmpty() || target < sourceCount) failed = true;
        log.info("[migration] Bước orders: {}", failed && !failedBefore ? "CÓ LỖI, xem chi tiết ở trên" : "THÀNH CÔNG");
    }
}
