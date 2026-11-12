-- =====================================================================================
-- Flyway callback: chạy sau MỖI lần migrate (kể cả khi không có migration mới).
-- Cấp quyền tối thiểu cho tài khoản ứng dụng ${appDbUser}:
--   * Chỉ SELECT / INSERT / UPDATE / DELETE dữ liệu; KHÔNG tạo / sửa / xóa bảng, KHÔNG TRUNCATE.
--   * Không được động vào lịch sử migration (flyway_schema_history).
--   * Bảng / sequence tạo ở các migration sau (V2, V3...) được cấp quyền tự động (default privileges).
-- An toàn khi chạy lại nhiều lần. Nếu tài khoản chưa tồn tại (ví dụ môi trường test) thì bỏ qua.
-- =====================================================================================
DO $$
DECLARE
    app_role text := '${appDbUser}';
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = app_role) THEN
        RAISE NOTICE 'Tài khoản ứng dụng % chưa tồn tại, bỏ qua cấp quyền', app_role;
        RETURN;
    END IF;

    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', app_role);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', app_role);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', app_role);
    EXECUTE format('REVOKE ALL ON TABLE flyway_schema_history FROM %I', app_role);

    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', app_role);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I', app_role);
END
$$;
