-- 012: API key của AI không lưu trong database nữa, chỉ đặt trong file .env của máy chủ.
-- Xóa các key đã lưu trước đây (bi_mat_gemini_api_key, bi_mat_anthropic_api_key)
DELETE FROM cai_dat WHERE khoa LIKE 'bi\_mat\_%' ESCAPE '\';
