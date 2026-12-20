# Hướng dẫn chạy thử AI Kids trên Windows

Hướng dẫn này dành cho người chưa quen lập trình. Bạn sẽ chạy toàn bộ AI Kids trên máy tính Windows của mình, rồi mở thử trên chính máy đó và trên điện thoại hoặc iPad dùng chung Wi-Fi.

Cách làm là dùng **Docker Desktop**. Docker tự cài và chạy giúp bạn cơ sở dữ liệu, máy chủ, giao diện và hộp thư thử nghiệm. Vì vậy bạn **không cần** tự cài Python, Node.js hay PostgreSQL.

Thời gian:

- Lần đầu mất khoảng 30–45 phút: cài đặt khoảng 15–20 phút, rồi tải các thành phần khoảng 10–15 phút tùy tốc độ mạng.
- Những lần sau chỉ cần một lệnh và khoảng 1 phút.

---

## Bước 0. Kiểm tra máy

- Máy dùng Windows 10 (bản 22H2) hoặc Windows 11, loại 64-bit.
- Máy có ít nhất 8 GB RAM và còn trống khoảng 10 GB ổ đĩa.
- Máy đã bật ảo hóa (virtualization). Cách kiểm tra:
  1. Mở **Task Manager** bằng `Ctrl + Shift + Esc`.
  2. Chọn tab **Performance**, rồi chọn **CPU**.
  3. Dòng **Virtualization** phải là **Enabled**.
  4. Nếu thấy **Disabled**, bạn cần bật nó trong BIOS. Cách vào BIOS khác nhau tùy hãng máy, hãy tìm "bật virtualization BIOS" kèm tên hãng máy.

Yêu cầu chi tiết của Docker nằm trong [trang cài đặt chính thức của Docker Desktop](https://docs.docker.com/desktop/install/windows-install/). Docker Desktop miễn phí cho cá nhân, giáo dục và doanh nghiệp nhỏ. Điều kiện cụ thể có ở trang đó.

---

## Bước 1. Cài 3 phần mềm

Chỉ tải phần mềm từ trang chính thức.

| Phần mềm | Tải ở đâu | Lưu ý khi cài |
|---|---|---|
| **Git** | https://git-scm.com/download/win | Cứ bấm Next, giữ các lựa chọn mặc định |
| **Visual Studio Code** | https://code.visualstudio.com | Nên tích "Add to PATH" |
| **Docker Desktop** | https://www.docker.com/products/docker-desktop/ | Chọn **Use WSL 2 instead of Hyper-V** |

Sau khi cài Docker Desktop:

1. Bấm nút Start, gõ `PowerShell`. Bấm chuột phải vào **Windows PowerShell** và chọn **Run as administrator**.
2. Gõ lệnh sau rồi nhấn Enter. Lệnh này cập nhật WSL, phần Docker cần để chạy:
   ```powershell
   wsl --update
   ```
3. Khởi động lại máy.
4. Mở **Docker Desktop** từ menu Start và đồng ý điều khoản.
5. Chờ đến khi góc dưới bên trái hiện **Engine running** (màu xanh). Mỗi lần muốn chạy AI Kids, bạn cần mở Docker Desktop trước.

---

## Bước 2. Tải mã nguồn về máy

1. Mở **VS Code**.
2. Mở terminal: vào menu **Terminal → New Terminal**. Terminal mặc định trên Windows là PowerShell, mọi lệnh bên dưới đều gõ ở đây.
3. Chọn nơi lưu mã nguồn, ví dụ thư mục `Documents`, rồi tải mã nguồn về:
   ```powershell
   cd $HOME\Documents
   git clone https://github.com/tdthung123/Monkey.git
   cd Monkey
   ```
   Nếu kho mã là riêng tư, một cửa sổ đăng nhập GitHub sẽ hiện ra. Hãy đăng nhập bằng tài khoản có quyền xem kho.
4. Chuyển sang nhánh mới nhất. Nhánh `sprint-6-dashboards` đã gồm mọi thứ từ Sprint 1 đến Sprint 6:
   ```powershell
   git checkout sprint-6-dashboards
   ```
5. Mở thư mục trong VS Code: vào **File → Open Folder…** và chọn thư mục `Monkey`. Sau đó mở lại terminal như ở bước 2.

> Về sau, để lấy bản cập nhật mới, hãy chạy `git pull` trong thư mục `Monkey`.

---

## Bước 3. Tạo file cấu hình (chỉ làm một lần)

Ứng dụng cần một file cấu hình riêng trên máy bạn là `backend\.env`. File này chứa các khóa bí mật ngẫu nhiên. Nó không được đưa lên GitHub và bạn không gửi nó cho ai.

Một script sẽ tự tạo file này. Chạy lệnh sau trong thư mục `Monkey`:

```powershell
powershell -ExecutionPolicy Bypass -File infra\setup-windows.ps1
```

Script sẽ làm 3 việc:

- Tạo `backend\.env` từ file mẫu `backend\.env.example`.
- Sinh 3 khóa bí mật ngẫu nhiên.
- Ghi địa chỉ IP mạng Wi-Fi của máy vào cấu hình, để điện thoại hoặc iPad vào được.

Cuối cùng script in ra hai địa chỉ:

```
  May tinh nay:      http://localhost:5173
  Dien thoai/iPad:  http://192.168.1.20:5173  (cung mang Wi-Fi)
```

Hãy ghi lại địa chỉ thứ hai. Số IP trên máy bạn sẽ khác ví dụ.

- Nếu script báo không tìm thấy IP:
  1. Gõ `ipconfig` để xem IP. Tìm dòng **IPv4 Address** của mục **Wireless LAN adapter Wi-Fi**.
  2. Chạy lại script kèm IP đó:
     ```powershell
     powershell -ExecutionPolicy Bypass -File infra\setup-windows.ps1 -LanIp 192.168.1.20
     ```
- Chạy lại script nhiều lần cũng an toàn. Các khóa bí mật cũ được giữ nguyên, chỉ địa chỉ IP được cập nhật. Hãy chạy lại mỗi khi máy đổi mạng Wi-Fi.

---

## Bước 4. Khởi động ứng dụng

```powershell
docker compose -f infra/docker-compose.yml up --build
```

Lần đầu lệnh này tải và dựng mọi thứ, mất khoảng 10–15 phút. Màn hình sẽ chạy rất nhiều dòng chữ, đó là bình thường.

Ứng dụng đã sẵn sàng khi bạn thấy các dòng tương tự:

```
backend-1   | Starting development server at http://0.0.0.0:8000/
frontend-1  |   ➜  Network: http://172.x.x.x:5173/
```

**Hãy để nguyên cửa sổ terminal này.** Đóng nó thì ứng dụng sẽ dừng. Mọi lệnh tiếp theo, hãy gõ trong một terminal mới: bấm dấu **+** ở khung terminal của VS Code.

Lúc này bạn có:

| Địa chỉ | Dùng để |
|---|---|
| http://localhost:5173 | Mở **ứng dụng AI Kids** |
| http://localhost:8025 | Mở **hộp thư thử nghiệm (Mailpit)**. Mọi email xác minh và email đặt lại mật khẩu đều về đây, không gửi ra Internet |
| http://localhost:8000/api/v1/docs/ | Xem tài liệu API, dành cho lập trình viên |

---

## Bước 5. Nạp dữ liệu mẫu và tạo tài khoản quản trị (chỉ làm một lần)

Mở một terminal mới trong VS Code và chạy lần lượt:

**5.1. Nạp bài học và trò chơi mẫu.** Mọi dữ liệu này được đánh dấu là dữ liệu mẫu (`is_demo`), tách riêng khỏi dữ liệu thật.

```powershell
docker compose -f infra/docker-compose.yml exec backend python manage.py seed_demo_content
```

Kết quả đúng là dòng: `Đã nạp dữ liệu demo (is_demo=true).`

**5.2. Tạo tài khoản quản trị cao nhất.**

```powershell
docker compose -f infra/docker-compose.yml exec backend python manage.py createsuperuser
```

Lệnh sẽ hỏi lần lượt:

- **Email:** gõ email bạn muốn dùng.
- **Full name:** gõ tên hiển thị.
- **Password:** gõ mật khẩu hai lần. Mật khẩu cần ít nhất 12 ký tự và không quá phổ biến. Khi gõ mật khẩu, màn hình sẽ không hiện ký tự nào, đó là bình thường.

Tài khoản này đã xác minh email sẵn và có mọi quyền quản trị.

---

## Bước 6. Thử ứng dụng trên máy tính

Mở http://localhost:5173.

### Tài khoản quản trị

1. Chọn **Đăng nhập** và dùng tài khoản vừa tạo ở bước 5.2.
2. Bạn sẽ vào khu **Quản trị hệ thống**. Ở đây có người dùng, hàng chờ duyệt, bài học, trò chơi, thư viện media, báo cáo…

### Tài khoản phụ huynh

1. Đăng xuất, rồi chọn **Đăng ký**. Điền thông tin, dùng email nào cũng được, kể cả email không có thật như `me@example.test`.
2. Mở http://localhost:8025 (Mailpit). Mở email xác minh và bấm vào link trong đó.
3. Đăng nhập. Ứng dụng sẽ dẫn bạn qua 3 bước: đồng ý về dữ liệu, tạo hồ sơ cho bé, đặt mã PIN phụ huynh.
4. Bấm **Cho bé học** để vào chế độ trẻ. Muốn quay lại khu phụ huynh, hãy nhập mã PIN.

### Tài khoản giáo viên

1. Mở http://localhost:5173/dang-ky-giao-vien để đăng ký. Sau đó xác minh email qua Mailpit như với phụ huynh.
2. Lúc này giáo viên sẽ thấy màn **chờ xác minh**.
3. Đăng nhập bằng tài khoản quản trị. Vào **Người dùng**, chọn tab **Giáo viên chờ xác minh**, rồi bấm **Xác minh** cho giáo viên đó.
4. Đăng nhập lại bằng tài khoản giáo viên để tạo lớp, lấy mã lớp, mời phụ huynh và giao bài.

> Mẹo: dùng một cửa sổ ẩn danh (`Ctrl + Shift + N` trong Chrome hoặc Edge) để đăng nhập hai vai trò cùng lúc.

> Hệ thống chỉ cho thử đăng nhập **5 lần mỗi phút** để chống dò mật khẩu. Nếu thấy báo phải chờ, hãy đợi đúng số giây được ghi.

---

## Bước 7. Thử trên điện thoại hoặc iPad

1. Điện thoại hoặc iPad phải dùng **cùng mạng Wi-Fi** với máy tính.
2. Trên Windows, mạng Wi-Fi đó phải được đặt là **Private**. Cách đặt:
   1. Vào **Settings → Network & Internet → Wi-Fi**.
   2. Chọn tên mạng đang dùng.
   3. Ở mục **Network profile type**, chọn **Private network**.
3. Lần đầu chạy, Windows có thể hỏi có cho Docker dùng mạng không. Hãy chọn **Allow**, chỉ cho mạng Private.
4. Trên điện thoại hoặc iPad, mở Safari hoặc Chrome và gõ địa chỉ ở bước 3, ví dụ `http://192.168.1.20:5173`. Nhớ gõ đúng `http://`, không phải `https://`.
5. Nếu dùng iPad cho bé, bạn có thể bấm **Chia sẻ → Thêm vào MH chính** để mở như một ứng dụng.

Những điều nên kiểm tra trên máy thật:

- Kéo-thả bằng ngón tay, hoặc chạm hai lần để chọn rồi đặt.
- Âm thanh và giọng đọc tiếng Việt. Giọng đọc phụ thuộc vào giọng có sẵn trên máy.
- Cỡ chữ, cỡ nút và độ dễ bấm với tay bé.

Lưu ý: link trong email xác minh trỏ tới `localhost`. Vì vậy hãy mở Mailpit và bấm link xác minh **trên máy tính**, sau đó mới đăng nhập trên điện thoại.

---

## Bước 8. Tắt và mở lại

- **Tắt ứng dụng:** quay lại terminal đang chạy ở bước 4 và nhấn `Ctrl + C`. Hoặc chạy lệnh:
  ```powershell
  docker compose -f infra/docker-compose.yml down
  ```
  Dữ liệu vẫn được giữ lại.
- **Mở lại lần sau:**
  1. Mở Docker Desktop.
  2. Mở VS Code ở thư mục `Monkey`.
  3. Chạy `docker compose -f infra/docker-compose.yml up`. Lần này không cần `--build` nếu mã chưa đổi.
- **Sau khi `git pull` bản mới:** chạy lại kèm `--build`. Cơ sở dữ liệu sẽ tự được cập nhật khi khởi động.
- **Xóa sạch dữ liệu để làm lại từ đầu:**
  ```powershell
  docker compose -f infra/docker-compose.yml down -v
  ```
  ⚠️ Lệnh này **xóa vĩnh viễn** mọi tài khoản và dữ liệu đã tạo trên máy bạn. Sau đó bạn phải làm lại bước 5.

---

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| `docker: command not found`, hoặc `error during connect … pipe/docker_engine` | Docker Desktop chưa mở hoặc chưa chạy xong. Mở Docker Desktop, chờ **Engine running** rồi chạy lại |
| Docker Desktop báo lỗi WSL | Chạy `wsl --update` trong PowerShell (Run as administrator), rồi khởi động lại máy |
| `port is already allocated`, hoặc `Bind for 0.0.0.0:5432 failed` | Một phần mềm khác đang dùng cổng đó. Hay gặp nhất là PostgreSQL cài sẵn trên máy (cổng 5432). Mở **Services** (gõ `services.msc`), dừng dịch vụ `postgresql-…`, rồi chạy lại. Các cổng khác cần trống là 6379, 8000, 5173, 8025 và 1025 |
| `backend\.env not found` hoặc `env file … not found` | Bạn chưa làm bước 3, hoặc đang đứng sai thư mục. Hãy chạy `cd $HOME\Documents\Monkey` trước |
| Chạy script báo `running scripts is disabled on this system` | Bạn đã chạy script trực tiếp. Hãy dùng đúng lệnh có `powershell -ExecutionPolicy Bypass -File …` như ở bước 3 |
| Điện thoại không mở được trang (quay mãi hoặc báo không kết nối) | Kiểm tra cùng Wi-Fi và mạng đặt là Private (bước 7). Kiểm tra gõ đúng `http://` và đúng IP. Một số mạng Wi-Fi công cộng hoặc Wi-Fi khách chặn các máy nói chuyện với nhau, khi đó hãy dùng Wi-Fi ở nhà |
| Điện thoại mở được trang nhưng đăng nhập báo **lỗi máy chủ** hoặc **Bad Request (400)** | IP của máy đã đổi, thường do đổi mạng Wi-Fi. Chạy lại script ở bước 3, rồi chạy `docker compose -f infra/docker-compose.yml up -d --force-recreate backend worker beat` |
| Không thấy email xác minh trong Mailpit | Chờ vài giây rồi tải lại trang. Nếu vẫn không có, xem terminal ở bước 4 có dòng lỗi nào bắt đầu bằng `worker-1` không |
| Đăng nhập báo phải chờ … giây | Đây là cơ chế chống dò mật khẩu (5 lần mỗi phút). Hãy chờ hết thời gian được báo |
| Lần đầu `up --build` dừng giữa chừng vì lỗi mạng | Chạy lại đúng lệnh đó. Những phần đã tải xong sẽ không phải tải lại |
| Trang trắng hoặc lỗi lạ sau khi `git pull` | Tắt ứng dụng, rồi chạy `docker compose -f infra/docker-compose.yml up --build` |

Nếu gặp lỗi khác, hãy chụp màn hình terminal, chụp cả vài chục dòng cuối, và gửi lại để được hỗ trợ. **Đừng gửi nội dung file `backend\.env`.** File đó chứa khóa bí mật.

---

## Phụ lục: chạy kiểm thử tự động (không bắt buộc)

Khi ứng dụng đang chạy, bạn có thể chạy kiểm thử tự động. Phần này chủ yếu để kiểm tra mã, dành cho lập trình viên.

```powershell
# Backend (289 test): dùng cơ sở dữ liệu tạm, không ảnh hưởng dữ liệu bạn đã tạo
docker compose -f infra/docker-compose.yml exec -e DJANGO_SETTINGS_MODULE=config.settings.test backend python -m pytest -p no:cacheprovider -q

# Frontend (57 test)
docker compose -f infra/docker-compose.yml exec frontend npx vitest run
```
