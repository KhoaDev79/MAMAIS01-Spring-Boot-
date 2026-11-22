-- V16: đổi tên HIỂN THỊ của hạng thành viên cao nhất theo thương hiệu mới (MAMAÉ Atelier).
--   Giữ nguyên MÃ hạng 'MAMAIS01' (đơn cũ, hạng của khách và code đều tham chiếu theo mã) — chỉ đổi tên khách nhìn thấy.
--   Chỉ đổi khi tên vẫn là mặc định cũ (admin đã tự đặt tên khác thì giữ nguyên).
UPDATE membership_tiers SET name = 'MAMAÉ', updated_at = now() WHERE code = 'MAMAIS01' AND name = 'MAMAIS01';
