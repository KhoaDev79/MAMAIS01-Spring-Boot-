package com.mamais01.backend.common.outbox;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Duration;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Outbox (B1) trên PostgreSQL thật: ghi cùng giao dịch, gộp trùng, nhận theo lô không trùng, thử lại, nhận lại khi treo. */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({OutboxService.class, JacksonAutoConfiguration.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class OutboxServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired OutboxService outbox;
    @Autowired OutboxEventRepository events;
    @Autowired PlatformTransactionManager txManager;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void clean() {
        jdbc.update("DELETE FROM outbox_events");
    }

    private void enqueue(String id) {
        new TransactionTemplate(txManager).executeWithoutResult(s ->
                outbox.enqueue("PRODUCT", id, "StockChanged", Map.of("productId", id)));
    }

    @Test
    void phaiGhiTrongGiaoDich_vaRollbackThiMatLuon() {
        assertThatThrownBy(() -> outbox.enqueue("PRODUCT", "p1", "StockChanged", Map.of()))
                .as("ngoài giao dịch → từ chối (MANDATORY)").isInstanceOf(IllegalTransactionStateException.class);

        try {
            new TransactionTemplate(txManager).executeWithoutResult(s -> {
                outbox.enqueue("PRODUCT", "p1", "StockChanged", Map.of("productId", "p1"));
                throw new IllegalStateException("thay đổi dữ liệu lỗi");
            });
        } catch (IllegalStateException expected) {
            // giao dịch rollback
        }
        assertThat(events.count()).as("dữ liệu rollback thì sự kiện cũng mất").isZero();
    }

    @Test
    void nhieuThayDoiCungSanPham_chiGiu1SuKienChoXuLy() {
        enqueue("p1");
        enqueue("p1");
        enqueue("p2");
        assertThat(events.count()).isEqualTo(2);
        assertThat(events.findAll().get(0).getPayload()).contains("\"productId\"");
    }

    @Test
    void nhanTheoLo_haiMayChuNhanCungLuc_khongTrung() throws Exception {
        for (int i = 0; i < 40; i++) enqueue("p" + i);
        CompletableFuture<List<OutboxEventEntity>> a = CompletableFuture.supplyAsync(() -> outbox.claim(25));
        CompletableFuture<List<OutboxEventEntity>> b = CompletableFuture.supplyAsync(() -> outbox.claim(25));
        Set<Long> ids = new HashSet<>();
        a.get().forEach(e -> ids.add(e.getId()));
        int total = a.get().size() + b.get().size();
        b.get().forEach(e -> ids.add(e.getId()));
        assertThat(ids).as("không sự kiện nào bị nhận 2 lần").hasSize(total);
        assertThat(total).isEqualTo(40);
        assertThat(a.get()).allSatisfy(e -> {
            assertThat(e.getStatus()).isEqualTo(OutboxEventEntity.PROCESSING);
            assertThat(e.getAttempts()).isEqualTo(1);
        });
        assertThat(outbox.claim(10)).as("đã nhận hết").isEmpty();
    }

    @Test
    void loi_thuLaiSauKhiCho_thanhCongThiDone() {
        enqueue("p1");
        OutboxEventEntity e = outbox.claim(10).get(0);
        outbox.markFailed(e.getId(), "MongoDB không phản hồi");
        OutboxEventEntity failed = events.findById(e.getId()).orElseThrow();
        assertThat(failed.getStatus()).isEqualTo(OutboxEventEntity.FAILED);
        assertThat(failed.getLastError()).contains("MongoDB");
        assertThat(outbox.claim(10)).as("chưa đến hạn thử lại").isEmpty();

        jdbc.update("UPDATE outbox_events SET available_at = now() - interval '1 second' WHERE id = ?", e.getId());
        OutboxEventEntity retry = outbox.claim(10).get(0);
        assertThat(retry.getAttempts()).isEqualTo(2);
        outbox.markDone(retry.getId());
        assertThat(events.findById(e.getId()).orElseThrow().getStatus()).isEqualTo(OutboxEventEntity.DONE);
        assertThat(outbox.stats()).containsEntry(OutboxEventEntity.DONE, 1L).containsEntry(OutboxEventEntity.PENDING, 0L);
    }

    @Test
    void choTangDan_toiDa10Phut_quaSoLanThiDung() {
        assertThat(OutboxService.backoff(1)).isEqualTo(Duration.ofSeconds(2));
        assertThat(OutboxService.backoff(3)).isEqualTo(Duration.ofSeconds(8));
        assertThat(OutboxService.backoff(30)).isEqualTo(Duration.ofMinutes(10));

        enqueue("p1");
        jdbc.update("UPDATE outbox_events SET status = 'FAILED', attempts = ?, available_at = now() - interval '1 second'",
                OutboxService.MAX_ATTEMPTS);
        assertThat(outbox.claim(10)).as("quá số lần thử → không tự thử nữa (chờ người vận hành)").isEmpty();
    }

    @Test
    void mayChuChetGiuaChung_suKienTreoDuocNhanLai() {
        enqueue("p1");
        Long id = outbox.claim(10).get(0).getId();
        assertThat(outbox.claim(10)).as("đang được xử lý").isEmpty();
        jdbc.update("UPDATE outbox_events SET available_at = now() - interval '6 minutes' WHERE id = ?", id);
        assertThat(outbox.claim(10)).extracting(OutboxEventEntity::getId).containsExactly(id);
    }
}
