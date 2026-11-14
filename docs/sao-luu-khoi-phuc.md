# Sao lưu và khôi phục PostgreSQL

PostgreSQL giữ dữ liệu tiền và hàng của shop: tài khoản, đơn hàng, thanh toán, tồn kho, mã giảm giá. Tài liệu này hướng dẫn sao lưu và khôi phục phần dữ liệu đó.

## Sao lưu tự động

- Dịch vụ `db-backup` trong `docker-compose.yml` tự sao lưu **lúc 03:00 sáng mỗi ngày (giờ Việt Nam)**.
- File được lưu ở `backups/postgres/` trên máy, đặt tên theo dạng `mamais01-<năm tháng ngày-giờ phút giây>.dump`.
  - Mỗi file đi kèm một file `.sha256`, dùng để phát hiện file hỏng.
- Hệ thống giữ **7 bản gần nhất** và tự xóa các bản cũ hơn.
- Thư mục `backups/` **không được commit lên git** vì chứa dữ liệu khách hàng.
- Giờ sao lưu và số bản giữ lại chỉnh trong `docker-compose.yml`, ở 2 biến `BACKUP_AT` và `BACKUP_KEEP`.

Xem lịch sao lưu và lỗi (nếu có):

```sh
docker logs mamais01-db-backup
```

## Sao lưu ngay

Nên chạy trước khi nâng cấp hoặc sửa dữ liệu lớn:

```sh
sh scripts/db-backup.sh
```

## Kiểm tra một bản sao lưu dùng được

Lệnh này **thử khôi phục thật** bản sao lưu vào một database tạm. Sau đó nó đối chiếu số dòng của mọi bảng, cùng tổng tiền đơn, tiền đã thu, tồn kho và lượt mã giảm giá, với database đang chạy. Xong thì tự xóa database tạm. Dữ liệu thật không bị đụng tới.

```sh
sh scripts/db-verify-backup.sh                       # bản mới nhất
sh scripts/db-verify-backup.sh mamais01-20261114-234828.dump
```

Cách đọc kết quả:
- **"khớp":** bản sao lưu dùng tốt.
- **"KHÁC":** bình thường nếu có đơn hoặc tài khoản mới phát sinh *sau* giờ sao lưu.
- **"HỎNG":** không dùng được bản này.

## Khôi phục

```sh
sh scripts/db-restore.sh mamais01-20261114-234828.dump
```

- Lệnh sẽ hỏi xác nhận: gõ `KHOI PHUC`.
- Website (backend) **tạm dừng** trong lúc khôi phục, rồi tự bật lại.
- Database hiện tại **không bị xóa** mà được đổi tên thành `mamais01_before_restore_<thời gian>`. Nếu khôi phục nhầm vẫn quay lại được. Xóa database cũ này khi chắc chắn không cần nữa (ví dụ trong Adminer).
- Dữ liệu phát sinh **sau** giờ sao lưu sẽ không có trong database đã khôi phục.
- Nếu file hỏng hoặc khôi phục lỗi, database đang chạy **không bị thay đổi**.

Muốn khôi phục thử mà không ảnh hưởng website, truyền thêm tên một database khác:

```sh
sh scripts/db-restore.sh mamais01-20261114-234828.dump mamais01_thu
```

## Lưu ý

- Bản sao lưu nằm trên **cùng máy** với database. Nếu ổ đĩa hỏng thì mất cả hai. Khi chạy thật, nên chép thư mục `backups/postgres/` sang nơi khác định kỳ (Google Drive, ổ ngoài, S3…).
- MongoDB (nội dung sản phẩm, Vector DB chatbot, tracking) nằm trên MongoDB Atlas và được sao lưu riêng theo gói Atlas. Phần này không thuộc các script trên.
