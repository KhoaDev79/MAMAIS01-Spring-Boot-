# Dựng lại logo MAMAÉ Atelier

Script tạo toàn bộ logo từ 2 font mã nguồn mở (SIL OFL): Bodoni Moda + Pinyon Script.
Kết quả: `public/brand/*.svg`, `src/components/ui/logoPaths.js` (logo trên web).
Favicon của website là chữ "M" riêng (`src/app/favicon.ico`, `src/app/apple-icon.png`) — script không đụng tới.

```bash
cd frontend
python3 -m venv /tmp/brand-venv && /tmp/brand-venv/bin/pip install fonttools
mkdir -p /tmp/brand-fonts
curl -sSfL -o /tmp/brand-fonts/BodoniModa.ttf "https://github.com/google/fonts/raw/main/ofl/bodonimoda/BodoniModa%5Bopsz,wght%5D.ttf"
curl -sSfL -o /tmp/brand-fonts/PinyonScript.ttf "https://github.com/google/fonts/raw/main/ofl/pinyonscript/PinyonScript-Regular.ttf"
/tmp/brand-venv/bin/python scripts/brand/make_logo.py /tmp/brand-fonts public/brand src/components/ui/logoPaths.js
node scripts/brand/avatars.cjs
node scripts/brand/email_logo.cjs   # logo PNG nhúng trong email → backend/src/main/resources/email/brand-logo.png
```

Chỉnh tỉ lệ / khoảng giãn chữ / dấu sắc / râu chữ A: sửa các hàm `layouts`, `wordmark`, `atelier` trong `make_logo.py` rồi chạy lại.
