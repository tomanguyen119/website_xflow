# Triển khai

Ứng dụng là **một tiến trình ASP.NET Core** làm ba việc:
- phục vụ API;
- render phần `<head>` SEO phía server;
- phục vụ bundle React trong `wwwroot`.

Ứng dụng chỉ cần thêm SQL Server và (tùy chọn) SMTP.

> Ở môi trường Production, cookie đăng nhập và CSRF đều là `Secure`. Website **phải** chạy sau HTTPS: Nginx/IIS terminate TLS và gửi header `X-Forwarded-Proto: https`. Nếu truy cập trực tiếp bằng HTTP, admin sẽ không đăng nhập được.

> **Cài lên máy chủ chính thức xflow.vn:** làm theo [INSTALL-XFLOW-VN.md](INSTALL-XFLOW-VN.md). Script `deploy/install.sh` tự làm toàn bộ mục A dưới đây (Docker, SQL Server, Nginx, SSL, sao lưu).

## A. Docker Compose + Nginx (Linux, khuyến nghị)

1. Cài Docker Engine và plugin compose, sau đó clone repository.
2. Tạo file cấu hình:
   ```bash
   cp .env.example .env
   ```
   Điền:
   - `MSSQL_SA_PASSWORD`: tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt;
   - `SITE_BASE_URL`;
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`: tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và số;
   - `SMTP_*`;
   - `TRUSTED_PROXY_NETWORKS`: dải IP (CIDR, cách nhau dấu phẩy) của reverse proxy được phép gửi `X-Forwarded-For`. Mặc định `172.16.0.0/12` khớp mạng bridge của Docker khi Nginx chạy trên host. Nếu proxy nằm ở máy khác (load balancer, Cloudflare Tunnel…), khai báo đúng dải IP của proxy đó; không đặt `0.0.0.0/0`, vì khi đó ai cũng giả được IP để né rate limit.
3. Build và chạy:
   ```bash
   docker compose up -d --build
   ```
   - Lần chạy đầu, app tự tạo database, chạy migration và seed nội dung VI/EN.
   - App lắng nghe tại `127.0.0.1:8080`, không mở ra Internet.
4. Cấu hình Nginx:
   ```bash
   cp deploy/nginx/xflow.conf /etc/nginx/sites-available/
   ln -s /etc/nginx/sites-available/xflow.conf /etc/nginx/sites-enabled/
   certbot --nginx -d xflow.vn -d www.xflow.vn
   nginx -t && systemctl reload nginx
   ```
5. Đăng nhập `https://<domain>/admin`.
   - **Đổi mật khẩu admin ngay** (menu tài khoản → Đổi mật khẩu).
   - Sau đó xóa `ADMIN_PASSWORD` khỏi `.env`. Tài khoản chỉ được tạo khi bảng Users còn trống.
6. Vào **Cấu hình website** và nhập:
   - tên pháp lý, email, hotline, Zalo, địa chỉ, mã số thuế, mạng xã hội;
   - email nhận lead;
   - webhook CRM (nếu có).

   Trường nào để trống thì website không hiển thị trường đó.
7. Vào **SEO** và nhập mã xác minh Google/Bing (nếu có).
8. Gửi `https://<domain>/sitemap.xml` lên Google Search Console.

Dữ liệu được lưu bền vững trong:
- volume `sqldata`: database;
- volume `appdata` (mount tại `/data`):
  - `/data/media`: ảnh public;
  - `/data/private`: file đính kèm của lead, không public;
  - `/data/keys`: khóa Data Protection. Mất thư mục này thì người dùng phải đăng nhập lại.

Cập nhật phiên bản mới:
```bash
git pull && docker compose up -d --build app
```
Migration chạy tự động, mỗi file chỉ chạy một lần.

Môi trường staging:
- đặt `SITE_ALLOW_INDEXING=false`. Khi đó `robots.txt` chặn toàn bộ và mọi response có `X-Robots-Tag: noindex`.
- test email bằng `docker compose --profile dev up -d mailpit`, rồi đặt `SMTP_HOST=mailpit`, `SMTP_PORT=1025`, `SMTP_SECURITY=None`.

## B. IIS (Windows Server)

1. Cài:
   - **ASP.NET Core 8 Hosting Bundle**;
   - module **URL Rewrite**;
   - SQL Server (2019/2022, Express trở lên).
2. Build trên máy có Node 20+ và .NET 8 SDK:
   ```powershell
   cd frontend; npm ci; npm run build; cd ..
   dotnet publish backend/src/XFlow.Api/XFlow.Api.csproj -c Release -o C:\inetpub\xflow
   ```
3. Tạo website trong IIS:
   - Physical path: `C:\inetpub\xflow`;
   - binding HTTPS kèm chứng chỉ.
4. Cấu hình App Pool:
   - **No Managed Code**;
   - Identity: `ApplicationPoolIdentity`;
   - cấp quyền *Modify* trên `C:\inetpub\xflow\App_Data`, hoặc trỏ `Storage__*` sang thư mục dữ liệu riêng ngoài thư mục site.
5. Thay `web.config` do publish sinh ra bằng `deploy/iis/web.config`. Đặt secrets (`ConnectionStrings__Default`, `Smtp__*`, `Admin__*`) làm biến môi trường của App Pool:
   ```
   appcmd set config -section:system.applicationHost/applicationPools /+"[name='xflow'].environmentVariables.[name='ConnectionStrings__Default',value='...']" /commit:apphost
   ```
6. Kiểm tra cấu hình:
   - SQL login cần quyền `db_owner` trên database `XFlowWebsite` để migration chạy được;
   - hoặc đặt `Database__AutoMigrate=false` rồi tự chạy `backend/src/XFlow.Api/Data/Migrations/*.sql`.
7. Thực hiện các bước 5 đến 8 của mục A.

## C. Kiểm tra sau triển khai

```bash
curl -s https://<domain>/api/health          # {"status":"ok"}
curl -s https://<domain>/robots.txt          # có dòng Sitemap
curl -sI https://<domain>/vi                 # 200, có Content-Security-Policy, Strict-Transport-Security
cd frontend && E2E_BASE_URL=https://<staging-domain> npm run e2e
```

Lưu ý: chạy E2E trên **staging**, không chạy trên production. Bộ test tạo lead và bài viết thử, rồi tự xóa bài viết.

Trước khi go-live, chạy checklist trong [ACCEPTANCE.md](ACCEPTANCE.md).
