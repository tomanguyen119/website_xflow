# Cài đặt website xFlow AI lên máy chủ chính thức – xflow.vn

Tài liệu này hướng dẫn từng bước, từ một máy chủ Ubuntu trống đến website chạy chính thức tại `https://xflow.vn`.

## Kiến trúc trên máy chủ

```
Internet ──► Nginx (cổng 80/443, SSL Let's Encrypt, chuyển www.xflow.vn → xflow.vn)
               │
               ▼  127.0.0.1:8080 (không mở ra Internet)
            Docker: app  (ASP.NET Core 8 + React đã build)
               │
               ▼  mạng nội bộ Docker (không mở cổng)
            Docker: db   (SQL Server 2022 Express)
```

Dữ liệu được lưu bền vững trong:
- volume `xflow_sqldata`: database;
- volume `xflow_appdata`: ảnh tải lên, file đính kèm lead, khóa đăng nhập;
- thư mục `/opt/xflow/backups`: bản sao lưu hằng ngày.

## 1. Chuẩn bị

### Máy chủ

| Hạng mục | Tối thiểu | Khuyến nghị |
|---|---|---|
| Hệ điều hành | Ubuntu 22.04 LTS | Ubuntu 24.04 LTS |
| CPU | 2 vCPU | 4 vCPU |
| RAM | 4 GB (SQL Server cần riêng 2 GB) | 8 GB |
| Ổ đĩa | 40 GB SSD | 80 GB SSD |
| Mạng | IPv4 tĩnh | IPv4 tĩnh |

Máy chủ cần ra được Internet để tải Docker image, gói npm/NuGet và chứng chỉ SSL.

### Tên miền

Tại nơi quản lý DNS của `xflow.vn`, tạo hai bản ghi:

| Loại | Tên | Giá trị | TTL |
|---|---|---|---|
| A | `@` (xflow.vn) | IP máy chủ | 300 |
| A | `www` | IP máy chủ | 300 |

- Nếu có bản ghi `AAAA` (IPv6) không trỏ về máy chủ này, hãy xóa. Nếu không, Let's Encrypt có thể kiểm tra sai máy và không cấp chứng chỉ.
- Nếu dùng Cloudflare, để chế độ **DNS only** (đám mây xám) khi cài đặt.
- Kiểm tra từ máy tính của bạn:
  ```bash
  nslookup xflow.vn
  nslookup www.xflow.vn
  ```
  Cả hai phải trả về IP máy chủ.

### Tường lửa của nhà cung cấp

Mở các cổng sau trong security group hoặc firewall của VPS:
- **22**: SSH;
- **80**: HTTP, cần cho Let's Encrypt;
- **443**: HTTPS.

Không mở cổng 1433 (SQL Server) hay 8080.

### Email gửi thư (SMTP)

Chuẩn bị một tài khoản SMTP để gửi thông báo lead và email xác nhận cho khách. Có thể dùng Google Workspace, Microsoft 365 hoặc dịch vụ email giao dịch. Cần có:
- host;
- cổng;
- user;
- mật khẩu (Google/Microsoft thường dùng *app password*);
- địa chỉ gửi, ví dụ `no-reply@xflow.vn`.

## 2. Tải gói cài đặt lên máy chủ

Gói cài đặt là file `xflow-website-YYYYMMDD-<commit>.tar.gz`, kèm file `.sha256` để kiểm tra.

Từ máy tính của bạn:
```bash
scp xflow-website-*.tar.gz xflow-website-*.tar.gz.sha256 root@<IP-máy-chủ>:/root/
```

Trên máy chủ:
```bash
ssh root@<IP-máy-chủ>
cd /root
sha256sum -c xflow-website-*.tar.gz.sha256      # phải in ra: OK
mkdir -p /opt/xflow
tar xzf xflow-website-*.tar.gz --strip-components=1 -C /opt/xflow
cd /opt/xflow
```

Cách khác, nếu máy chủ có quyền đọc repository:
```bash
git clone <repo-url> /opt/xflow
cd /opt/xflow
```

## 3. Chạy script cài đặt

```bash
cd /opt/xflow
sudo bash deploy/install.sh
```

Script hỏi ba thông tin:

| Câu hỏi | Ví dụ |
|---|---|
| Domain | `xflow.vn` (Enter để giữ mặc định) |
| Email đăng nhập admin đầu tiên | `admin@xflow.vn` |
| Email nhận thông báo SSL Let's Encrypt | `it@xflow.vn` |

Sau đó script tự làm các bước sau, lần đầu mất khoảng 5–15 phút:
1. Cài Docker Engine (từ kho chính thức của Docker), Nginx, Certbot.
2. Tạo file `/opt/xflow/.env`, quyền 600, với mật khẩu SQL Server và mật khẩu admin tạm được sinh ngẫu nhiên.
3. Build và chạy website cùng SQL Server. Lần chạy đầu tự tạo database và nạp toàn bộ nội dung VI/EN: trang, sản phẩm, 150 bài kiến thức, case study, tin tuyển dụng.
4. Xin chứng chỉ SSL cho `xflow.vn` và `www.xflow.vn`, rồi cấu hình Nginx:
   - HTTPS, HTTP/2;
   - chuyển `http://` và `www` về `https://xflow.vn`;
   - tự gia hạn chứng chỉ.
5. Cài lịch sao lưu tự động lúc 02:00 hằng ngày, giữ 14 ngày.

Cuối cùng script in ra:
```
Website:  https://xflow.vn
Quản trị: https://xflow.vn/admin
Tài khoản admin: admin@xflow.vn
Mật khẩu tạm:    xxxxxxxxxxxxxxxxx
```

**Lưu lại mật khẩu tạm này.** Script chỉ hiển thị một lần.

> Cài khi DNS chưa trỏ về máy chủ: chạy `sudo SKIP_SSL=yes bash deploy/install.sh` để có bản HTTP, truy cập bằng IP hoặc sửa file hosts. Lưu ý: không đăng nhập admin được qua HTTP, vì cookie đăng nhập chỉ gửi qua HTTPS. Khi DNS đã đúng, mở `/opt/xflow/.env`, đổi `SITE_BASE_URL=https://xflow.vn`, rồi chạy lại `sudo bash deploy/install.sh` (không kèm `SKIP_SSL`) để lấy SSL.
>
> Không dùng `www`: chạy với `WITH_WWW=no`.

## 4. Tường lửa trên máy chủ (khuyến nghị)

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw enable
```

Nếu SSH chạy ở cổng khác 22, mở cổng đó trước khi `ufw enable`, ví dụ `ufw allow 2222/tcp`. Nếu quên, bạn sẽ bị khóa khỏi máy chủ.

## 5. Việc cần làm ngay sau khi cài

1. **Đổi mật khẩu admin.**
   - Vào `https://xflow.vn/admin` và đăng nhập bằng mật khẩu tạm.
   - Bấm nút **Đổi mật khẩu** ở thanh trên cùng, cạnh tên tài khoản.
   - Sau đó xóa giá trị dòng `ADMIN_PASSWORD=` trong `/opt/xflow/.env`.
2. **Cấu hình SMTP.** Mở `/opt/xflow/.env` (ví dụ `nano /opt/xflow/.env`) và điền:
   ```
   SMTP_HOST=smtp.example.com
   SMTP_PORT=587
   SMTP_USER=no-reply@xflow.vn
   SMTP_PASSWORD=...
   SMTP_SECURITY=StartTls
   SMTP_FROM_EMAIL=no-reply@xflow.vn
   ```
   Rồi áp dụng:
   ```bash
   cd /opt/xflow && docker compose up -d app
   ```
3. **Cấu hình website** (`/admin` → Cấu hình website):
   - tên pháp lý, mã số thuế, địa chỉ;
   - hotline, email, Zalo, mạng xã hội;
   - **email nhận lead**.

   Trường nào để trống thì website không hiển thị trường đó.
4. **Tạo tài khoản cho từng người** (`/admin` → Người dùng), mỗi người với quyền tối thiểu cần dùng (Sales, Content Editor…).
5. **SEO:**
   - Nhập mã xác minh Google Search Console và Bing trong `/admin` → Cấu hình SEO.
   - Thêm property `https://xflow.vn` trên Google Search Console.
   - Gửi sitemap `https://xflow.vn/sitemap.xml`.
6. **Thử form:** gửi một yêu cầu tư vấn từ website, rồi kiểm tra:
   - lead xuất hiện trong `/admin` → Lead;
   - email thông báo đến hộp thư nhận lead;
   - khách nhận được email xác nhận.

## 6. Kiểm tra sau khi cài

```bash
curl -s https://xflow.vn/api/health                 # {"status":"ok",...}
curl -sI http://xflow.vn | head -3                   # 301 → https://xflow.vn/
curl -sI https://www.xflow.vn/vi | grep -i location  # https://xflow.vn/vi
curl -s https://xflow.vn/robots.txt | tail -1        # Sitemap: https://xflow.vn/sitemap.xml
curl -sI https://xflow.vn/vi | grep -iE 'strict-transport|content-security'
```

Kiểm tra thêm:
- chứng chỉ SSL tại https://www.ssllabs.com/ssltest/ (kỳ vọng hạng A);
- tự gia hạn SSL: `certbot renew --dry-run`.

## 7. Vận hành hằng ngày

Mọi lệnh chạy trong thư mục `/opt/xflow`.

| Việc | Lệnh |
|---|---|
| Trạng thái | `docker compose ps` |
| Xem log website | `docker compose logs -f --tail 100 app` |
| Khởi động lại website | `docker compose restart app` |
| Khởi động lại toàn bộ | `docker compose restart` |
| Sao lưu ngay | `sudo bash deploy/backup.sh` |
| Xem log sao lưu | `tail /var/log/xflow-backup.log` |
| Danh sách bản sao lưu | `ls -lh backups/` |
| Khôi phục | `sudo bash deploy/restore.sh <stamp>`, ví dụ `2026-12-19_0200` |
| Dung lượng Docker | `docker system df` |

Website và SQL Server tự khởi động lại khi máy chủ reboot (`restart: unless-stopped`).

### Sao lưu ra ngoài máy chủ

Bản sao lưu nằm trên cùng máy chủ thì không bảo vệ được khi mất máy chủ. Hãy chép thư mục `backups/` ra nơi khác hằng ngày, ví dụ:
- sang NAS hoặc máy chủ khác bằng `rsync` qua SSH:
  ```bash
  rsync -az /opt/xflow/backups/ backup@nas.local:/backups/xflow/
  ```
- hoặc lên object storage (S3, R2…) bằng `rclone`.

File đính kèm lead có thể chứa dữ liệu cá nhân (CV, hồ sơ), nên cần mã hóa hoặc giới hạn quyền truy cập ở nơi lưu.

## 8. Cập nhật phiên bản mới

1. Tải gói mới lên `/root/` như ở bước 2.
2. Chạy:
   ```bash
   cd /opt/xflow
   sha256sum -c /root/xflow-website-<mới>.tar.gz.sha256
   sudo bash deploy/update.sh /root/xflow-website-<mới>.tar.gz
   ```

Script sẽ:
- sao lưu trước;
- giải nén bản mới (giữ nguyên `.env` và `backups/`);
- build lại và khởi động.

Migration database và bài viết mới được nạp tự động khi website khởi động. Nội dung đã chỉnh trong CMS không bị ghi đè.

Nếu bản mới lỗi:
1. Giải nén lại gói cũ bằng lệnh `update.sh` với file gói cũ.
2. Nếu cần, chạy `deploy/restore.sh` với bản sao lưu vừa tạo.

## 9. Sự cố thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
|---|---|
| Không xin được chứng chỉ SSL | DNS chưa trỏ đúng IP, hoặc cổng 80 bị chặn. Kiểm tra `nslookup xflow.vn`, firewall của VPS, bản ghi AAAA thừa. Sửa xong chạy lại `sudo bash deploy/install.sh`. |
| 502 Bad Gateway | Website chưa chạy hoặc đang khởi động. Xem `docker compose ps` và `docker compose logs --tail 100 app`. |
| SQL Server không khởi động | Thiếu RAM: SQL Server cần ít nhất 2 GB riêng. Xem `docker compose logs db`. |
| Không đăng nhập được admin | Phải truy cập bằng `https://`. Nếu khóa tài khoản do nhập sai 5 lần, chờ 15 phút. |
| Không nhận được email | Kiểm tra SMTP trong `.env`, rồi xem ô **Email chờ gửi** (số đã gửi / lỗi) ở trang Tổng quan của `/admin`. Email chưa gửi được sẽ tự gửi lại khi SMTP đúng. Với Gmail/M365 cần app password. |
| Ổ đĩa đầy | `docker system prune -f` (xóa image build cũ), kiểm tra dung lượng `backups/`. |
| Dùng Cloudflare proxy (đám mây cam) | Đặt SSL mode **Full (strict)**. Muốn rate limit theo IP thật của khách thì cấu hình `real_ip` của Nginx với dải IP Cloudflare. Nếu chưa làm được, giữ chế độ DNS only. |

## 10. Bảo mật – nhắc lại

- **File `.env`:** chứa mật khẩu SQL Server và SMTP. Chỉ root đọc được (quyền 600). Không gửi qua chat hay email.
- **SQL Server:** không mở ra Internet. Muốn truy vấn trực tiếp thì dùng
  ```bash
  docker compose exec db /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa
  ```
- **Cập nhật hệ điều hành** định kỳ:
  ```bash
  apt update && apt upgrade -y
  ```
- **Cập nhật image SQL Server:**
  ```bash
  docker compose pull db && docker compose up -d db
  ```
- **Xem thêm** [SECURITY.md](SECURITY.md) (biện pháp bảo mật, checklist vận hành) và [DEPLOYMENT.md](DEPLOYMENT.md) (triển khai trên IIS/Windows).
