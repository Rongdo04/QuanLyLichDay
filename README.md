# Quản lý giảng dạy

Phần mềm chạy trên máy cá nhân để theo dõi lịch dạy thỉnh giảng, tính tiền dạy và tiền di chuyển, rồi xuất file Excel đúng mẫu để nộp trường. Đặc tả đầy đủ ở [SPEC.md](SPEC.md).

## Cách dùng hằng ngày

1. Nháy đúp **`start.bat`**. Lần đầu tiên phần mềm sẽ cài thư viện, mất vài phút và cần có mạng.
2. Trình duyệt tự mở **http://localhost:3000**.
3. Giữ cửa sổ đen mở trong lúc dùng. Đóng cửa sổ đó là tắt phần mềm.

Máy cần cài **Node.js bản LTS** (https://nodejs.org).

## Bắt đầu nhanh

- **Đưa dữ liệu cũ vào:** vào *Xuất / Nhập Excel*, kéo thả các file `THỐNG KÊ GỜ GIẢNG TRƯỜNG …xlsx`, kiểm tra bảng xem trước rồi bấm *Xác nhận*.
- **Lớp mới:** vào *Lớp học*, bấm *Thêm lớp*, điền thông tin rồi bấm *Tạo lớp và sinh lịch*. Chọn thứ trong tuần, xem trước rồi bấm *Xác nhận*.
- **Sau mỗi buổi dạy:** vào *Chấm buổi*, bấm vào ô Sáng hoặc Chiều. Dữ liệu được lưu ngay.
- **Nộp trường:** vào *Xuất / Nhập Excel*, chọn trường, bấm *Tải file Excel*. Chọn *Tháng này* nếu cần nộp theo tháng.

## Trợ lý AI

Bấm nút tròn ở **góc phải dưới** màn hình để hỏi bằng lời, ví dụ: *"Dạy xong tất cả các lớp thì tôi nhận bao nhiêu?"*, *"Tiền di chuyển ở từng cơ sở là bao nhiêu?"*, *"Tháng nào tôi được nhiều tiền nhất?"*, *"Làm sao đổi thuế của trường?"*.

- Số tiền do phần mềm tính theo đúng quy tắc của trang Tổng quan. AI (Gemini) chỉ hiểu câu hỏi, chọn số liệu cần lấy rồi diễn đạt lại.
- Cần API key Gemini trong file `.env` (xem phần *AI* bên dưới). Câu hỏi và số liệu liên quan được gửi tới Google để trả lời.
- Lịch sử trò chuyện không được lưu: tải lại trang là mất.

## Khóa API cho AI

Chép `.env.example` thành `.env` rồi điền `GEMINI_API_KEY=` (lấy key miễn phí tại https://aistudio.google.com/apikey), khởi động lại phần mềm. Key **chỉ đặt trong `.env`**, không lưu trong dữ liệu, nên không lên GitHub và không nằm trong bản sao lưu. Mọi tài khoản dùng chung key này cho *AI soạn câu hỏi* và *Trợ lý AI*.

## Sinh đề thi

Vào mục **Đề thi**. Đề là đề lý thuyết tự luận, mỗi lần sinh được nhiều đề, kèm đáp án và thang điểm.

1. **Ngân hàng câu hỏi:** mỗi môn có một ngân hàng câu hỏi riêng. Môn đặt tên giống học phần của lớp để phần mềm tự nhận ra. Có 3 cách đưa câu hỏi vào:
   - **AI soạn câu hỏi:** mặc định dùng **Gemini của Google (miễn phí)**: key đặt trong file `.env` (xem *Khóa API cho AI* ở trên). Có thể chuyển sang Claude (trả phí, đặt `ANTHROPIC_API_KEY`) trong *Cài đặt → AI soạn câu hỏi*. Cần có mạng. Câu AI soạn chỉ được lưu sau khi thầy đọc và duyệt.
   - **Dán câu hỏi từ Word:** chép đề cũ vào, phần mềm tự tách từng câu, điểm và đáp án.
   - **Thêm câu:** gõ từng câu bằng tay.
2. **Sinh đề:**
   - Chọn lớp. Phần mềm tự điền học phần, lớp, môn và chọn mẫu của trường.
   - Đặt số đề và điểm từng câu, chọn mức độ nếu muốn, rồi bấm *Bốc đề*.
   - Xem trước, đổi câu nếu cần, rồi bấm *Sinh file Word*.
   - Phần mềm không lặp câu trong cùng một đề, hạn chế trùng câu giữa các đề và ưu tiên câu ít được dùng.
3. **Mẫu đề theo trường:** có sẵn mẫu Trường Trung cấp Hà Nội, mẫu TC Kỹ thuật Đa ngành và một mẫu chung. Trường khác chưa có mẫu thì làm như sau:
   - Tải *Mẫu chung* về, sửa theo mẫu của trường, giữ nguyên các ô `{…}`.
   - Tải lên trong tab *Mẫu đề theo trường*. Nhận cả file `.doc`, phần mềm tự chuyển sang `.docx` nhờ Word có trên máy.
4. Các đề đã sinh được lưu trong tab *Đề đã sinh* để tải lại. Sửa ngân hàng câu hỏi sau đó không làm thay đổi đề cũ.

## Tài khoản (nhiều người dùng)

- Mở phần mềm sẽ thấy màn **đăng nhập** (bằng tên đăng nhập hoặc email). Nếu chưa có tài khoản nào thì hiện form *Tạo tài khoản*: tài khoản đầu tiên là **quản trị** và giữ toàn bộ dữ liệu đang có.
- Quản trị vào menu **Tài khoản** để tạo tài khoản cho người khác, đặt lại mật khẩu khi họ quên, hoặc khóa tài khoản. Mỗi người có dữ liệu **riêng hoàn toàn**: trường, lớp, lịch, đề thi, cài đặt, sao lưu. Không ai thấy dữ liệu của người khác.
- Mỗi người tự đổi mật khẩu trong **Cài đặt → Đổi mật khẩu**. Đăng xuất ở góc dưới thanh menu.
- **Quản trị quên mật khẩu:** trên máy chạy server, mở cửa sổ lệnh trong thư mục phần mềm và chạy
  `npm run tai-khoan -w server -- dat-lai <tên đăng nhập hoặc email> <mật khẩu mới>`.
  Xem danh sách tài khoản: `npm run tai-khoan -w server -- ds`. Tạo tài khoản: `npm run tai-khoan -w server -- tao <tên> <mật khẩu> [email] [họ tên] [--quan-tri]`.
- **Đưa lên mạng cho người ở xa dùng:** cách dễ nhất là [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/), trỏ về `http://localhost:3000`. Tunnel tự có HTTPS, và server vẫn chỉ nghe trên máy này. Muốn máy khác trong mạng nội bộ vào thẳng thì chạy với `HOST=0.0.0.0`.

## Dữ liệu và sao lưu

- Toàn bộ dữ liệu nằm trong thư mục **`data/`**. Muốn chuyển sang máy khác, chỉ cần chép cả thư mục phần mềm, trong đó có `data/`.
- Mỗi lần mở phần mềm sẽ tự sao lưu vào `data/backups/` nếu bản gần nhất đã quá 24 giờ. Phần mềm giữ 30 bản mới nhất. Có thể bấm *Sao lưu ngay* hoặc đổi thư mục sao lưu trong *Cài đặt*.
- Tài khoản và phiên đăng nhập nằm trong `data/he-thong.db`. Dữ liệu của quản trị đầu tiên vẫn là `data/giangday.db`; người dùng khác ở `data/nguoi-dung/<số>/` (có `giangday.db`, `backups/`, `mau-de/` riêng).
- Mẫu đề tải lên nằm trong `data/mau-de/`. Bản sao lưu tự động chỉ chép file dữ liệu `.db`.
- **Chuyển dữ liệu sang máy khác** (*Cài đặt → Chuyển dữ liệu sang máy khác*): bấm *Tải dữ liệu về* trên máy cũ để lấy file `.zip` (gồm dữ liệu và mẫu đề đã tải lên), sang máy mới đăng nhập rồi bấm *Khôi phục từ file…* và chọn file đó. Mỗi người tự làm với tài khoản của mình.
- **Khôi phục từ bản sao lưu:** cũng dùng *Khôi phục từ file…*, chọn file `.db` (`giangday.db` hoặc `giangday_YYYYMMDD_HHmmss.db` trong thư mục sao lưu). Dữ liệu từ phiên bản cũ được tự nâng cấp. Trước khi thay, phần mềm tự sao lưu dữ liệu hiện tại nên có thể quay lại.

## Chạy bằng Docker

Mỗi lần push lên `main` (test đạt), GitHub tự build image cho cả máy thường (amd64) và máy ARM (arm64, như Oracle Ampere), rồi đẩy lên `ghcr.io/rongdo04/quanlylichday` với tag `latest` và mã commit.

Máy nào có Docker cũng chạy được, chỉ cần file `docker-compose.yml` và `.env`:

```bash
cp .env.example .env        # sửa mật khẩu siêu quản trị, GEMINI_API_KEY
docker compose up -d        # mở http://localhost:3000
docker compose pull && docker compose up -d   # cập nhật lên bản mới
docker compose logs -f      # xem nhật ký
```

- Dữ liệu nằm trong volume `quanlylichday_qlld-data`. Cập nhật image hay xóa container đều không làm mất dữ liệu. Chỉ lệnh `docker compose down -v` mới xóa volume này.
- Sao lưu cả volume ra file: `docker compose exec qlld tar -czf - -C / data > du-lieu.tar.gz`. Hoặc dùng *Cài đặt → Tải dữ liệu về* trong phần mềm.
- Muốn máy khác trong mạng LAN vào thẳng: trong `docker-compose.yml` đổi `127.0.0.1:3000:3000` thành `3000:3000`.
- Muốn tự build từ mã nguồn thay vì kéo image: `docker compose up -d --build`.
- Image chạy bằng người dùng thường (không phải root), theo giờ Việt Nam.

## Đưa lên máy chủ (Oracle Cloud…)

Phần mềm chạy trên một máy Ubuntu: Nginx nhận HTTPS rồi chuyển vào phần mềm ở `127.0.0.1:3000`. Dữ liệu nằm ở `/var/lib/qlld/data`, tách khỏi mã nguồn nên cập nhật không đụng tới dữ liệu. Các file nằm trong thư mục `deploy/`.

**Cài lần đầu** (Oracle Cloud Free: nên chọn máy Ampere A1, Ubuntu 24.04):

1. Oracle Cloud → VCN → Security List: mở Ingress TCP **80** và **443**.
2. SSH vào máy rồi chạy:
   ```bash
   curl -fsSLO https://raw.githubusercontent.com/Rongdo04/QuanLyLichDay/main/deploy/cai-dat-may-chu.sh
   sudo TEN_MIEN=lich.example.com bash cai-dat-may-chu.sh
   ```
   Repo riêng tư: thêm `REPO=git@github.com:Rongdo04/QuanLyLichDay.git`, script sẽ in deploy key để dán vào GitHub.
3. Sửa `/opt/qlld/app/.env` (mật khẩu siêu quản trị, `GEMINI_API_KEY`), rồi `sudo systemctl restart qlld`.
4. HTTPS: `sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d lich.example.com`.
5. Đăng nhập và dùng *Cài đặt → Khôi phục từ file…* để đưa dữ liệu cũ lên.

**Cập nhật tự động (GitHub Actions):** mỗi lần push, `.github/workflows/ci-cd.yml` kiểm tra kiểu, chạy test và build. Push lên `main` mà đạt thì nó SSH vào máy chủ chạy `deploy/deploy.sh`. Script cài thư viện, build, dừng phần mềm, **sao lưu toàn bộ thư mục dữ liệu** vào `/var/lib/qlld/sao-luu-deploy/` (giữ 10 bản), rồi chạy bản mới và kiểm tra. Bản mới không chạy được thì tự trả lại dữ liệu từ bản sao lưu đó và quay lại mã nguồn cũ; dữ liệu của bản lỗi được để riêng ở `/var/lib/qlld/data.loi_<thời điểm>` để xem lại, xem xong có thể xóa. Cần đặt các secret trong GitHub (*Settings → Secrets and variables → Actions*):

| Secret | Giá trị |
|---|---|
| `DEPLOY_HOST` | IP hoặc tên miền máy chủ |
| `DEPLOY_USER` | `ubuntu` (người dùng SSH có sudo) |
| `DEPLOY_SSH_KEY` | khóa SSH riêng dùng để đăng nhập máy chủ (nên tạo khóa riêng cho việc này) |
| `DEPLOY_KNOWN_HOSTS` | kết quả lệnh `ssh-keyscan <IP máy chủ>` (chống giả mạo máy chủ) |

Chưa đặt `DEPLOY_HOST` thì chỉ kiểm tra, không deploy. Cập nhật thủ công: `sudo bash /opt/qlld/app/deploy/deploy.sh`. Xem nhật ký: `journalctl -u qlld -f`.

## Dành cho người phát triển

```
npm install
npm run dev     # server :3000 (tự chạy lại khi sửa code) + giao diện Vite :5173
npm test        # vitest phía server
npm start       # build giao diện, chạy một cổng duy nhất :3000
```

Mẫu đề có sẵn nằm ở `server/mau-de/` và được tạo từ file gốc trong `server/mau-de/goc/` bằng lệnh `npx tsx scripts/taoMauDe.ts` (chạy trong thư mục `server`).

Các test nhập Excel đọc trực tiếp các file thật ở thư mục cha (`D:\Các Trường\…`). Thiếu file thì test tự bỏ qua. Có thể đổi đường dẫn bằng biến môi trường `THU_MUC_FILE_CU`.
