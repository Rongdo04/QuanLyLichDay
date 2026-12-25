# Hướng dẫn sử dụng phần mềm Quản lý giảng dạy

Phần mềm giúp giáo viên thỉnh giảng theo dõi lịch dạy ở nhiều trường, tính tiền dạy, tiền di chuyển, thuế, xuất file Excel nộp trường và sinh đề thi.
Mỗi tài khoản có dữ liệu riêng hoàn toàn, không ai thấy dữ liệu của người khác.

## Menu

- **Tổng quan**: số buổi, tiền dạy, tiền di chuyển, tổng tiền trong kỳ; bảng theo trường mở rộng xuống từng lớp; lịch dạy xem theo tuần hoặc theo tháng, mỗi lớp một màu (tô đậm = đã dạy, viền nét đứt = dự kiến), bấm tên lớp để chỉ làm nổi lớp đó, có báo khi lớp đổi lịch hoặc trùng buổi.
- **Chấm buổi**: tích ô Sáng / Chiều sau mỗi buổi dạy, lưu ngay. Lớp tự chuyển sang "hoàn thành" khi tích đủ số buổi kế hoạch (bỏ tích thì quay lại "đang dạy").
- **Lớp học**: danh sách lớp, lọc theo kỳ học; thêm lớp, sinh lịch, xem chi tiết từng lớp. Kỳ học tự đặt tên theo ngày bắt đầu (HK1 từ tháng 8 đến tháng 1, HK2 từ tháng 2 đến tháng 7).
- **Trường**: danh sách trường, % thuế của từng trường, ẩn trường không còn dạy.
- **Địa điểm**: các cơ sở dạy và tiền di chuyển mỗi ngày của từng cơ sở.
- **Xuất / Nhập Excel**: nhập file Excel cũ; xuất file Excel đúng mẫu theo trường hoặc theo tháng để nộp; xuất bảng tổng hợp.
- **Đề thi**: ngân hàng câu hỏi theo môn (AI soạn, dán từ Word, gõ tay), bốc đề, sinh file Word theo mẫu từng trường.
- **Cài đặt**: thông tin giáo viên, năm học, ngày nghỉ, số tiết một buổi, sao lưu, chọn AI (Gemini / Claude / Muse), đổi mật khẩu.
- **Tài khoản** (chỉ quản trị): tạo, khóa tài khoản, đặt lại mật khẩu.

## Quy tắc tính tiền

- **Tiền dạy** = số buổi đã dạy × giá một buổi. Mỗi ô Sáng hoặc Chiều được tích là một buổi.
  - Lớp tính theo buổi: giá một buổi = đơn giá của lớp.
  - Lớp tính theo tiết: giá một buổi = số tiết một buổi (thường 5) × đơn giá một tiết.
  - Lớp có **hệ số** (ô Hệ số ở trang lớp, mặc định 1): giá trên nhân thêm hệ số. VD lớp đông > 60 sinh viên ở EPU hệ số 1,3: đơn giá 80 nghìn/tiết → 104 nghìn/tiết. Hệ số không nhân vào tiền di chuyển.
- **Tiền di chuyển (DC)** tính theo **ngày**, không theo buổi: mỗi ngày có ít nhất một buổi đã dạy được cộng tiền DC của địa điểm của lớp. Ngày dạy cả sáng và chiều chỉ tính một lần. Có thể tắt tiền DC cho từng ngày. Ngày chưa dạy không tính.
- **Tiền nhận về** = tiền dạy + tiền DC.
- **Thuế** = % thuế của trường × tiền dạy (mặc định 10%, có trường 0%), làm tròn đến nghìn đồng, **không** tính trên tiền DC. **Tổng kể cả thuế** = tiền nhận về + thuế.
- Ví dụ: 10 ngày dạy, 15 buổi, đơn giá 400.000 đ, tiền DC 66.000 đ/ngày → tiền dạy 6.000.000 đ, tiền DC 660.000 đ, tiền nhận về 6.660.000 đ.
- Đánh dấu **đã thanh toán** cho lớp khi trường đã trả tiền, để theo dõi số tiền còn chờ.

## Thao tác thường gặp

- **Thêm lớp mới**: Lớp học → Thêm lớp → điền trường, địa điểm, học phần, số buổi (hoặc số tiết), đơn giá → "Tạo lớp và sinh lịch" → chọn thứ trong tuần và sáng/chiều → xem trước → Xác nhận.
- **Sinh thêm ngày / thêm ngày lẻ / xóa ngày / bật tắt tiền DC**: mở chi tiết lớp.
- **Lớp đổi lịch giữa chừng** (VD chiều T2, T4 chuyển sang cả ngày T7): mở lớp hoặc trang Chấm buổi → "Đổi lịch từ ngày…" → chọn ngày bắt đầu lịch mới và các thứ mới → xem trước → Đổi lịch. Các ngày trước mốc và ngày đã chấm giữ nguyên. Đổi nhầm thì vào chi tiết lớp bấm "Bỏ lần đổi này".
- **Đổi tiền di chuyển của một cơ sở**: Địa điểm → sửa số tiền. Áp dụng cho mọi lớp dạy ở cơ sở đó.
- **Đổi thuế của trường**: Trường → sửa % thuế.
- **Nộp bảng giờ giảng**: Xuất / Nhập Excel → chọn trường → Tải file Excel (chọn "Tháng này" nếu nộp theo tháng).
- **Đưa dữ liệu Excel cũ vào**: Xuất / Nhập Excel → kéo thả file → kiểm tra bảng xem trước → Xác nhận.
- **Sao lưu**: phần mềm tự sao lưu mỗi ngày (giữ 30 bản); có nút "Sao lưu ngay" trong Cài đặt.
- **Chuyển dữ liệu sang máy khác / khôi phục**: Cài đặt → "Chuyển dữ liệu sang máy khác". Bấm "Tải dữ liệu về" để lấy file .zip; trên máy mới đăng nhập rồi bấm "Khôi phục từ file…" và chọn file .zip đó (hoặc file .db sao lưu cũ). Dữ liệu hiện tại được tự sao lưu trước khi bị thay.
- **AI soạn câu hỏi / trợ lý**: cần API key đặt trong file .env của máy chủ (GEMINI_API_KEY, hoặc MUSE_API_KEY nếu chọn Muse), người quản trị máy chủ cài đặt.
