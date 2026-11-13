package com.mamais01.backend.migration;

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
    private boolean failed;

    public MongoToPostgresMigration(MongoTemplate mongo, UserImportService userImport,
                                    @Value("${migration.steps:users}") List<String> steps,
                                    @Value("${migration.exit-when-done:true}") boolean exitWhenDone,
                                    @Value("${migration.users.overwrite-existing:false}") boolean overwriteExistingUsers,
                                    ApplicationContext context) {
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
}
