# Quản lý giảng dạy

Phần mềm chạy trên máy cá nhân để theo dõi lịch dạy thỉnh giảng, tính tiền dạy và tiền di chuyển, rồi xuất file Excel đúng mẫu để nộp trường. Đặc tả đầy đủ ở [SPEC.md](SPEC.md).

## Cách dùng hằng ngày

1. Nháy đúp **`start.bat`**. Lần đầu tiên phần mềm sẽ cài thư viện, mất vài phút và cần có mạng.
2. Trình duyệt tự mở **http://localhost:3000**.
3. Giữ cửa sổ đen mở trong lúc dùng. Đóng cửa sổ đó là tắt phần mềm.

Máy cần cài **Node.js bản LTS** (https://nodejs.org). Không muốn cài Node.js thì dùng Docker: xem mục *Chạy bằng Docker*.

## Bắt đầu nhanh

- **Đưa dữ liệu cũ vào:** vào *Xuất / Nhập Excel*, kéo thả các file `THỐNG KÊ GỜ GIẢNG TRƯỜNG …xlsx`, kiểm tra bảng xem trước rồi bấm *Xác nhận*.
- **Lớp mới:** vào *Lớp học*, bấm *Thêm lớp*, điền thông tin rồi bấm *Tạo lớp và sinh lịch*. Chọn thứ trong tuần, xem trước rồi bấm *Xác nhận*.
- **Sau mỗi buổi dạy:** vào *Chấm buổi*, bấm vào ô Sáng hoặc Chiều. Dữ liệu được lưu ngay.
- **Nộp trường:** vào *Xuất / Nhập Excel*, chọn trường, bấm *Tải file Excel*. Chọn *Tháng này* nếu cần nộp theo tháng.

## Trợ lý AI

Bấm nút tròn ở **góc phải dưới** màn hình để hỏi bằng lời, ví dụ: *"Dạy xong tất cả các lớp thì tôi nhận bao nhiêu?"*, *"Tiền di chuyển ở từng cơ sở là bao nhiêu?"*, *"Tháng nào tôi được nhiều tiền nhất?"*, *"Làm sao đổi thuế của trường?"*.

- Số tiền do phần mềm tính theo đúng quy tắc của trang Tổng quan. AI (Gemini, hoặc Muse nếu chọn trong Cài đặt) chỉ hiểu câu hỏi, chọn số liệu cần lấy rồi diễn đạt lại.
- Cần API key trong file `.env` (xem phần *AI* bên dưới). Câu hỏi và số liệu liên quan được gửi tới Google (hoặc Meta, nếu chọn Muse) để trả lời.
- Lịch sử trò chuyện không được lưu: tải lại trang là mất.

## Khóa API cho AI

Chép `.env.example` thành `.env` rồi điền `GEMINI_API_KEY=` (lấy key miễn phí tại https://aistudio.google.com/apikey), khởi động lại phần mềm. Key **chỉ đặt trong `.env`**, không lưu trong dữ liệu, nên không lên GitHub và không nằm trong bản sao lưu. Mọi tài khoản dùng chung key này cho *AI soạn câu hỏi* và *Trợ lý AI*.

Muốn dùng **Muse của Meta** (trả phí): tạo key tại https://dev.meta.ai (mục *API keys*), điền `MUSE_API_KEY=` trong `.env`, khởi động lại, rồi vào *Cài đặt → AI soạn câu hỏi* chọn **Muse** và bấm *Gọi thử key*. Khi đó cả *AI soạn câu hỏi* và *Trợ lý AI* đều chạy bằng Muse. Mặc định dùng `muse-spark-1.3`; muốn rẻ hơn thì đặt `MUSE_MODEL=muse-ember-1.1`.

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

## Chạy bằng Docker (không cần cài Node.js)

Cách này không cần cài Node.js, không cần tải mã nguồn, không cần gõ `npm`. Máy chỉ cần **Docker** và **2 file**. Các bước dưới đây dành cho Windows.

### Bước 1. Cài Docker Desktop (chỉ làm một lần)

1. Tải **Docker Desktop** tại https://www.docker.com/products/docker-desktop/ rồi cài như phần mềm bình thường. Nếu trình cài hỏi về **WSL 2** thì cứ để mặc định và đồng ý.
2. Khởi động lại máy nếu được yêu cầu.
3. Mở **Docker Desktop**, chờ tới khi góc dưới bên trái hiện **Engine running** (màu xanh). Không cần đăng nhập tài khoản Docker, có thể bấm *Skip*.
4. Nên bật *Settings → General → Start Docker Desktop when you sign in to your computer* để phần mềm tự chạy mỗi khi mở máy.

### Bước 2. Tải 2 file cần thiết

Mở **PowerShell** (bấm phím Windows, gõ `PowerShell`, Enter) rồi chạy từng dòng:

```powershell
mkdir D:\QuanLyLichDay
cd D:\QuanLyLichDay
curl.exe -fsSLo docker-compose.yml https://raw.githubusercontent.com/Rongdo04/QuanLyLichDay/main/docker-compose.yml
curl.exe -fsSLo .env https://raw.githubusercontent.com/Rongdo04/QuanLyLichDay/main/.env.example
```

Thư mục `D:\QuanLyLichDay` giờ có 2 file: `docker-compose.yml` và `.env`. Có thể đặt thư mục ở chỗ khác, miễn là sau này luôn `cd` vào đúng thư mục đó trước khi gõ lệnh.

### Bước 3. Đặt tài khoản quản trị

```powershell
notepad .env
```

Sửa hai dòng này rồi lưu lại (Ctrl+S):

```
SIEU_QUAN_TRI_TEN=admin
SIEU_QUAN_TRI_MAT_KHAU=mat-khau-cua-ban
```

- Mật khẩu **ít nhất 10 ký tự**. Đây là tài khoản dùng để đăng nhập lần đầu và tạo tài khoản cho người khác.
- Muốn dùng Trợ lý AI và AI soạn câu hỏi thì điền thêm `GEMINI_API_KEY=` (xem mục *Khóa API cho AI*). Không có thì phần mềm vẫn chạy, chỉ thiếu phần AI.

### Bước 4. Chạy phần mềm

```powershell
docker compose up -d
```

Lần đầu máy sẽ tải phần mềm về (khoảng 500 MB, mất vài phút tùy mạng). Khi thấy dòng `Container qlld Started`, mở trình duyệt vào **http://localhost:3000** và đăng nhập bằng tài khoản vừa đặt ở bước 3.

**Có dữ liệu cũ từ máy khác?** Trên máy cũ vào *Cài đặt → Tải dữ liệu về*. Trên máy này vào *Cài đặt → Khôi phục từ file…* và chọn file vừa tải. Xem thêm mục *Dữ liệu và sao lưu*.

### Dùng hằng ngày

Sau khi cài xong, chỉ cần **Docker Desktop đang chạy** là phần mềm tự chạy theo, kể cả sau khi khởi động lại máy. Không cần cửa sổ đen, không cần gõ lệnh. Cứ mở **http://localhost:3000**.

Các lệnh khác, luôn gõ trong thư mục `D:\QuanLyLichDay`:

| Việc cần làm | Lệnh |
|---|---|
| Cập nhật lên bản mới nhất | `docker compose pull` rồi `docker compose up -d` |
| Tắt phần mềm | `docker compose stop` |
| Bật lại | `docker compose start` |
| Sửa `.env` xong, áp dụng thay đổi | `docker compose up -d` |
| Xem nhật ký khi có lỗi | `docker compose logs --tail 50` |

Dữ liệu **không mất** khi cập nhật, tắt/bật, khởi động lại máy hay xóa container. **Không bao giờ** chạy `docker compose down -v`: chữ `-v` xóa luôn toàn bộ dữ liệu.

### Gặp lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `docker` is not recognized… | Chưa cài Docker Desktop, hoặc cần mở lại PowerShell sau khi cài. |
| `Cannot connect to the Docker daemon` / `error during connect` | Docker Desktop chưa mở hoặc chưa chạy xong. Mở nó và chờ *Engine running*. |
| `port is already allocated` / `ports are not available` | Cổng 3000 đang bị dùng, thường do phần mềm đang chạy theo cách cũ (`start.bat`). Tắt cửa sổ đó rồi chạy lại `docker compose up -d`. |
| `no configuration file provided` | Đang đứng sai thư mục. Gõ `cd D:\QuanLyLichDay` trước. |
| Đăng nhập báo sai, hoặc nhật ký ghi *Chưa bật siêu quản trị* | Mật khẩu trong `.env` ngắn hơn 10 ký tự hoặc gõ sai. Sửa `.env` rồi chạy `docker compose up -d`. |
| Quên mật khẩu tài khoản quản trị | Đặt mật khẩu mới trong `.env` rồi chạy `docker compose up -d`. |

### Thêm cho người rành kỹ thuật

- Image `ghcr.io/rongdo04/quanlylichday` được GitHub tự build mỗi lần push lên `main` (test đạt), cho cả amd64 và arm64. Có tag `latest` và tag theo mã commit để quay lại bản cũ.
- Máy khác trong mạng LAN vào thẳng: trong `docker-compose.yml` đổi `127.0.0.1:3000:3000` thành `3000:3000`, rồi vào bằng `http://<IP máy này>:3000`.
- Dữ liệu nằm trong volume `quanlylichday_qlld-data`. Sao lưu cả volume ra file: `docker compose exec qlld tar -czf - -C / data > du-lieu.tar.gz`.
- Chạy code đang sửa thay vì image trên GitHub: `git clone` repo rồi `docker compose up -d --build`.
- Image chạy bằng người dùng thường (không phải root), theo giờ Việt Nam. Mac/Linux dùng cùng các lệnh trên, thay `curl.exe` bằng `curl` và `notepad` bằng trình soạn thảo bất kỳ.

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
