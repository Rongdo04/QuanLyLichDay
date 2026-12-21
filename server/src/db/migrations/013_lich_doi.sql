-- Các lần đổi lịch giữa chừng của lớp, xếp theo ngày: [{"tu":"2026-12-28","thu":{"7":"SC"}}]
-- lich_tuan là lịch ban đầu; từ ngày "tu" trở đi thì theo "thu" của lần đổi đó.
ALTER TABLE lop ADD COLUMN lich_doi TEXT;
