# Bảo mật, sao lưu và khôi phục

## Các biện pháp đã triển khai

| Rủi ro | Biện pháp | Vị trí |
|---|---|---|
| SQL Injection | Mọi truy vấn qua Dapper với tham số. Không ghép chuỗi đầu vào vào SQL. Sắp xếp và lọc dùng whitelist. | `Data/`, `Endpoints/` |
| XSS | React tự escape. Markdown render bằng `marked` rồi qua DOMPurify. Link trong CMS chỉ chấp nhận `/`, `#`, `https://`, `http://`, `mailto:`, `tel:` (chặn `javascript:`, `//host` và `/\host`). JSON nhúng vào HTML được escape `<`, `>`, `&`. Có CSP chặt. | `SafeLink`, `Seo/SpaHostMiddleware.cs`, `Infrastructure/SecurityHeaders.cs` |
| CSRF | Cookie phiên `SameSite=Strict` và `HttpOnly`. Mọi thao tác ghi của CMS bắt buộc header `X-XSRF-TOKEN` (ASP.NET Antiforgery). | `Auth/AuthEndpoints.cs` |
| Brute force | Khóa tài khoản 15 phút sau 5 lần đăng nhập sai. Rate limit theo IP: form 5/phút, đăng nhập 10/5 phút, API 600/phút. Form có honeypot và chặn gửi quá nhanh (< 2,5 giây). | `Program.cs`, `Leads/LeadService.cs` |
| Mật khẩu | Băm bằng ASP.NET Identity `PasswordHasher` (PBKDF2). Tối thiểu 10 ký tự, có chữ hoa, chữ thường và số. | `Auth/` |
| Phân quyền | RBAC gồm 14 quyền và 5 vai trò mặc định, có thể chỉnh trong CMS. Server kiểm tra ở mọi endpoint, không chỉ ẩn nút trên giao diện. Content Editor không publish hoặc xóa được (đã có test). | `Auth/Permissions.cs` |
| Upload | Whitelist phần mở rộng. Kiểm tra magic bytes (file `.pdf` giả mạo bị từ chối). Giới hạn 10MB/file và 3 file. Tên file được làm sạch. File lead lưu ngoài web root, chỉ tải được qua API có quyền `leads.view`. Ảnh CMS được decode và encode lại sang WebP, loại bỏ payload ẩn. | `Infrastructure/FileValidation.cs`, `Endpoints/MediaEndpoints.cs` |
| Audit | Ghi lại: đăng nhập (thành công/thất bại), thay đổi nội dung, publish, xóa, cài đặt, người dùng, phân quyền, lead. Mỗi lần lưu nội dung tạo một phiên bản có thể khôi phục. | `AuditLogs`, `ContentVersions` |
| Secrets | Không có secret production trong repo. Dùng biến môi trường, `.env` (đã nằm trong gitignore) hoặc user-secrets. `appsettings.Development.json` chỉ chứa mật khẩu dev cho container local. | `.gitignore`, `.env.example` |
| HTTP headers | HSTS (production), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, CSP. | `SecurityHeaders.cs` |
| IP giả mạo | Chỉ tin header `X-Forwarded-For` từ reverse proxy đã khai báo (`ReverseProxy:KnownProxies` / `ReverseProxy:KnownNetworks`, mặc định chỉ loopback). Client không thể tự gửi `X-Forwarded-For` để né rate limit hoặc ghi sai IP vào audit. | `Program.cs` |
| CSV injection | Ô CSV xuất lead bắt đầu bằng `=`, `+`, `-`, `@`, tab hoặc CR được thêm dấu `'` để Excel không chạy như công thức. | `Endpoints/LeadAdminEndpoints.cs` |
| Thư viện | `npm audit` và `dotnet list package --vulnerable --include-transitive` không còn lỗ hổng đã biết (lần rà 12/2026). | `package.json`, `*.csproj` |
| Webhook CRM | Payload ký HMAC-SHA256 bằng `webhook_secret`. Gửi qua outbox, có retry. | `Email/Outbox.cs` |

## Checklist vận hành

- Đổi mật khẩu admin khởi tạo. Mỗi người dùng một tài khoản riêng với quyền tối thiểu (Sales chỉ xem và xử lý lead).
- Chỉ mở cổng 80/443. SQL Server và cổng 8080 chỉ lắng nghe nội bộ.
- Cập nhật image định kỳ:
  ```bash
  docker compose pull db && docker compose build --pull app && docker compose up -d
  ```
- Chạy lại `npm audit` (frontend) và `dotnet list package --vulnerable --include-transitive` (backend) mỗi tháng.
- Xem **Nhật ký hệ thống** hằng tuần, chú ý các sự kiện `auth.login_failed`.

## Sao lưu

Trên máy chủ cài bằng `deploy/install.sh`, sao lưu đã chạy tự động lúc 02:00 hằng ngày (`deploy/backup.sh`). Khôi phục bằng `deploy/restore.sh <stamp>`; xem [INSTALL-XFLOW-VN.md](INSTALL-XFLOW-VN.md). Các lệnh thủ công tương đương ở dưới.

Cần sao lưu ba thứ: **database**, **thư mục media/private** và **thư mục keys**.

```bash
# 1. Database: full backup hằng ngày, giữ 14 ngày. File nằm ở ./backups (đã mount vào container db).
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$MSSQL_SA_PASSWORD" \
  -Q "BACKUP DATABASE XFlowWebsite TO DISK='/var/opt/mssql/backup/xflow_$(date +%F).bak' WITH INIT"
find ./backups -name 'xflow_*.bak' -mtime +14 -delete

# 2. File upload và khóa
docker run --rm -v xflow_appdata:/data -v "$PWD/backups":/out alpine \
  tar czf /out/appdata_$(date +%F).tgz -C /data .
```

- Đặt hai lệnh trên vào cron, ví dụ `0 2 * * *`.
- Đồng bộ thư mục `backups/` ra kho lưu trữ ngoài máy chủ (S3, NAS, …). File đính kèm của lead có thể chứa dữ liệu cá nhân, nên cần mã hóa khi lưu ngoài.
- Với IIS hoặc SQL Server trên Windows, dùng SQL Server Agent hoặc Maintenance Plan, và sao lưu thư mục `App_Data`.

## Khôi phục

```bash
docker compose stop app
docker compose exec db /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$MSSQL_SA_PASSWORD" \
  -Q "RESTORE DATABASE XFlowWebsite FROM DISK='/var/opt/mssql/backup/xflow_YYYY-MM-DD.bak' WITH REPLACE"
docker run --rm -v xflow_appdata:/data -v "$PWD/backups":/in alpine \
  sh -c 'rm -rf /data/* && tar xzf /in/appdata_YYYY-MM-DD.tgz -C /data'
docker compose start app
```

Diễn tập khôi phục trên staging ít nhất mỗi quý.
