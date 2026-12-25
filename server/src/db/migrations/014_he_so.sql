-- 014: hệ số nhân vào đơn giá của lớp (VD lớp đông > 60 SV ở EPU: × 1.3). Mặc định 1 = không đổi.
-- Tiền một buổi = don_gia × he_so (theo tiết: × tiet_moi_buoi). Không nhân vào tiền di chuyển.
ALTER TABLE lop ADD COLUMN he_so REAL NOT NULL DEFAULT 1;
