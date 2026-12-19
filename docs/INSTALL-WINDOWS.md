# Cài website xFlow AI lên Windows Server 2016 + SQL Server 2014 – xflow.vn

Gói cài đặt dựng sẵn, cùng cách đóng gói với website ConBase: giải nén, chạy **một script** `cai-dat.ps1`. Chạy lại script đó với gói mới để cập nhật. Máy chủ không cần Node.js, .NET SDK hay Git.

Hướng dẫn rút gọn để mở bằng Notepad trên máy chủ nằm trong gói: `DOC-TRUOC.txt` (nguồn: `deploy/windows/DOC-TRUOC.txt`).

## Môi trường hỗ trợ

| Thành phần | Hỗ trợ |
|---|---|
| Windows | Server 2016 (build 14393) trở lên: 2016, 2019, 2022, 2025 |
| IIS | 10 (script tự bật) |
| .NET | ASP.NET Core 8 Hosting Bundle (script tự tải và cài, hoặc đặt file vào `prereqs\` nếu máy chủ không có Internet) |
| SQL Server | **2014 SP3** trở lên (2014, 2016, 2017, 2019, 2022), bản Express, Standard hoặc Enterprise. Dùng luôn instance có sẵn, ví dụ instance đang chạy ERP. |

**Tương thích SQL Server 2014.** Toàn bộ schema, migration và câu lệnh của website dùng cú pháp có từ SQL Server 2012. Không dùng các tính năng chỉ có từ 2016 trở lên như `OPENJSON`, `STRING_AGG`, `STRING_SPLIT`, `CREATE OR ALTER`, `DROP ... IF EXISTS`, `TRIM`. Khóa chỉ mục dài nhất 470 byte, dưới giới hạn 900 byte của SQL 2014.

Đã kiểm thử trên database đặt mức tương thích 120 (mức của SQL 2014):
- 63/63 kiểm thử backend đạt;
- website tạo bảng và nạp nội dung từ đầu thành công;
- kiểm thử trình duyệt duyệt toàn bộ trang công khai và quản trị.

Lưu ý: SQL Server 2014 hết hỗ trợ bảo mật từ 09/07/2024, Windows Server 2016 hết hỗ trợ ngày 12/01/2027. Nên lên kế hoạch chuyển sang Windows Server 2022/2025 và SQL Server 2022. Các bước cài giống hệt.

## Kiến trúc trên máy chủ

```
Internet ──► IIS (80/443, chứng chỉ Let's Encrypt qua win-acme, tự gia hạn)
               │  site "xflow" (xflow.vn, www.xflow.vn), App Pool "xflow" (No Managed Code, luôn chạy)
               ▼
            ASP.NET Core 8 in-process  ── C:\xflow\app
               │  Windows Authentication bằng tài khoản IIS AppPool\xflow (không có mật khẩu SQL)
               ▼
            SQL Server 2014 có sẵn (instance "." hoặc ".\TEN"), database riêng XFlowWebsite
```

| Thư mục | Nội dung |
|---|---|
| `C:\xflow\app` | Website đang chạy |
| `C:\xflow\app-previous` | Phiên bản trước; tự đưa trở lại nếu bản mới không khởi động |
| `C:\xflow\data` | Ảnh tải lên (`media`), file đính kèm lead (`private`), khóa đăng nhập (`keys`) |
| `C:\xflow\secrets` | `appsettings.Production.json`: bản gốc của cấu hình, chỉ Administrators và SYSTEM đọc được. Mỗi lần cài, script chép file này vào `app\`. |
| `C:\xflow\backups` | Sao lưu hằng ngày 02:00, giữ 14 ngày |
| `C:\xflow\logs` | Nhật ký cài đặt, sao lưu, khôi phục |
| `C:\xflow\tools` | `backup.ps1`, `restore.ps1`, `common.ps1` |
| `C:\xflow\win-acme` | Công cụ xin và gia hạn chứng chỉ |

Script chỉ tạo các đối tượng của riêng website: site và App Pool `xflow`, database `XFlowWebsite`, login Windows `IIS AppPool\xflow`, user `xflow-scheduled-tasks` cho tác vụ sao lưu (SYSTEM, quyền `db_backupoperator`), Scheduled Task `xFlow backup`, rule tường lửa `xFlow HTTP/HTTPS`.

Script không dừng "Default Web Site", không sửa site IIS khác và không đụng database khác. Nếu một site khác đã giữ binding `xflow.vn`, script dừng lại và báo lỗi.

## Các bước

1. **Chuẩn bị**
   - SQL Server 2014 nên ở SP3: `SELECT @@VERSION` có "SP3", hoặc số phiên bản ≥ 12.0.6024.
   - Đăng nhập Windows bằng tài khoản là `sysadmin` của SQL: `SELECT IS_SRVROLEMEMBER('sysadmin')` trả về 1.
   - Mở cổng 80/443 từ Internet.
2. **Trỏ DNS**: bản ghi A của `@` và `www` về IP máy chủ.
3. **Giải nén gói** `xflow-website-windows-<ngày>-<commit>.zip`, ví dụ vào `C:\cai-dat\xflow`.
4. **Chạy cài đặt** trong PowerShell mở bằng "Run as administrator":

   ```powershell
   cd C:\cai-dat\xflow
   powershell -ExecutionPolicy Bypass -File .\cai-dat.ps1
   ```

   | Tham số | Khi nào dùng |
   |---|---|
   | `-SqlInstance "."` hoặc `-SqlInstance ".\SQL2014"` | Máy có nhiều instance SQL. Có 1 instance thì script tự nhận. |
   | `-SkipSsl` | DNS chưa trỏ về máy chủ: cài bằng http, chạy lại script sau để bật https |
   | `-AdminEmail`, `-AdminPassword`, `-LetsEncryptEmail` | Không muốn script hỏi |
   | `-Domain`, `-NoWww` | Tên miền khác `xflow.vn` |
   | `-NoBackupTask` | Không tạo lịch sao lưu |

Thứ tự script thực hiện:
1. Kiểm tra SQL Server (phiên bản ≥ 2014, quyền sysadmin) **trước khi thay đổi bất cứ thứ gì**; cảnh báo nếu SQL 2014 chưa có SP3.
2. Bật IIS, cài Hosting Bundle.
3. Tạo thư mục và phân quyền theo SID, nên chạy được cả trên Windows tiếng Việt.
4. Nếu đây là bản cập nhật: **sao lưu database và file tải lên**.
5. Tạo database và login Windows. User được tìm theo SID, nên database khôi phục từ máy khác vẫn dùng được.
6. Lần đầu: hỏi email và mật khẩu quản trị (≥ 10 ký tự, có chữ hoa, chữ thường, chữ số), tạo `C:\xflow\secrets\appsettings.Production.json`.
7. Tạo App Pool và site. Thêm binding nội bộ `xflow-health.localhost`, chỉ dùng để script kiểm tra website.
8. Chép bản mới (bản đang chạy chuyển sang `app-previous`), khởi động. Kiểm tra `/api/health` và một API có đọc database. Không đạt thì **tự quay lại bản cũ**.
9. Tài khoản quản trị đã được tạo: **xóa mật khẩu khỏi file cấu hình**.
10. Mở tường lửa, xin chứng chỉ Let's Encrypt. Khi có HTTPS: đặt `Site:BaseUrl = https://xflow.vn` và bật `Site:CanonicalRedirect`. Website tự chuyển http→https và www→apex, không cần URL Rewrite.
11. Lịch sao lưu 02:00 hằng ngày, chạy bằng tài khoản SYSTEM. SQL Express không có SQL Agent.

## Sau khi cài

- Thông tin liên hệ, mạng xã hội, email nhận thông báo lead: nhập ở `/admin` → **Cấu hình website**. Website không tự tạo thông tin liên hệ.
- Gửi email: điền phần `Smtp` trong `C:\xflow\secrets\appsettings.Production.json` (mở Notepad bằng quyền Administrator), rồi chạy lại `cai-dat.ps1`.

## Cập nhật

Giải nén gói mới, chạy lại `cai-dat.ps1`. Script không hỏi lại gì. Cấu hình, database và file tải lên được giữ nguyên.

Migration database và nội dung mới trong gói chạy tự động khi website khởi động. Seed chỉ thêm nội dung mới, không ghi đè bài đã sửa trong CMS.

## Sao lưu và khôi phục

```powershell
powershell -ExecutionPolicy Bypass -File C:\xflow\tools\backup.ps1                      # sao lưu ngay
powershell -ExecutionPolicy Bypass -File C:\xflow\tools\restore.ps1                     # danh sách bản sao lưu
powershell -ExecutionPolicy Bypass -File C:\xflow\tools\restore.ps1 -Stamp 2026-12-20_020000
```

- `restore.ps1` sao lưu dữ liệu hiện tại trước, rồi mới khôi phục. Bản sao lưu không bao giờ bị ghi đè.
- File dữ liệu được đặt vào thư mục mặc định của instance (RESTORE ... MOVE), nên khôi phục được bản sao lưu từ máy chủ khác.
- Bản `.bak` chỉ khôi phục được lên SQL Server **cùng hoặc mới hơn**. Bản sao lưu từ SQL 2019/2022 (máy dev, Docker) **không** khôi phục được lên SQL 2014. Website tự tạo lại toàn bộ nội dung khi chạy lần đầu, nên không cần chuyển database từ máy dev.
- Nên chép `C:\xflow\backups` sang máy khác hoặc ổ lưu trữ.

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| `Cannot connect to SQL Server` | Sai tên instance (`Get-Service MSSQL*`), hoặc dịch vụ SQL chưa chạy |
| `not sysadmin` | Đăng nhập Windows bằng tài khoản quản trị SQL |
| `Several SQL Server instances` | Thêm `-SqlInstance` |
| Website không khởi động, SQL 2014 cũ | Cài SQL Server 2014 SP3 (TLS 1.2) |
| Tải Hosting Bundle lỗi | Tải `dotnet-hosting-8.x.x-win.exe` bằng máy khác, chép vào `prereqs\` của gói |
| HTTPS lỗi | Kiểm tra DNS và cổng 80 mở từ Internet, chạy lại script |
| Lỗi 500.30 | Event Viewer → Windows Logs → Application (nguồn "IIS AspNetCore Module V2"); hoặc đặt `stdoutLogEnabled="true"` trong `C:\xflow\app\web.config` và xem `C:\xflow\app\logs` |

Nhật ký cài đặt: `C:\xflow\logs\cai-dat-<ngày>.log`.

## Đóng gói (máy build)

```bash
bash deploy/windows/package.sh    # cần Node 20+ và .NET 8 SDK; chạy được trên Linux/macOS
```

Kết quả: `release/xflow-website-windows-<yyyymmdd>-<commit>.zip` và file `.sha256`.

| Trong gói | Nội dung |
|---|---|
| `DOC-TRUOC.txt` | Hướng dẫn, UTF-8 có BOM, xuống dòng CRLF để Notepad trên Server 2016 hiển thị đúng tiếng Việt |
| `cai-dat.ps1` | Cài đặt và cập nhật |
| `version.txt` | Phiên bản gói |
| `app\` | Website: bản publish win-x64 phụ thuộc framework, kèm `web.config` |
| `tools\` | `common.ps1`, `backup.ps1`, `restore.ps1` |
| `prereqs\` | Để trống; dùng cho máy chủ không có Internet |

Script đóng gói:
- từ chối đóng gói nếu `.ps1` có ký tự ngoài ASCII (Windows PowerShell 5.1 đọc file không BOM theo ANSI);
- từ chối nếu trong gói có mật khẩu;
- không bao giờ đưa `appsettings.Production.json` vào gói.
