# Cài website xFlow AI lên Windows Server 2016 – xflow.vn

Tài liệu này hướng dẫn từng bước cài website lên **Windows Server 2016**, dùng IIS, SQL Server Express và .NET 8. Cách làm áp dụng được cho cả Windows Server 2019 và 2022.

## Kiến trúc trên máy chủ

```
Internet ──► IIS (cổng 80/443, SSL Let's Encrypt qua win-acme)
               │  site "xflow", App Pool "xflow" (No Managed Code, luôn chạy)
               ▼
            ASP.NET Core 8 (in-process)  ── C:\xflow\app
               │  Windows Authentication (tài khoản IIS AppPool\xflow, không dùng mật khẩu SQL)
               ▼
            SQL Server Express (.\SQLEXPRESS), database XFlowWebsite
```

| Thư mục | Nội dung |
|---|---|
| `C:\xflow\app` | Website. File cấu hình `appsettings.Production.json` nằm ở đây. |
| `C:\xflow\data` | Ảnh tải lên (`media`), file đính kèm lead (`private`), khóa đăng nhập (`keys`) |
| `C:\xflow\backups` | Bản sao lưu hằng ngày |
| `C:\xflow\scripts` | Script quản trị: `backup.ps1`, `restore.ps1`, `update.ps1` |
| `C:\xflow\win-acme` | Công cụ xin và gia hạn SSL |

Website tự chuyển `http://` → `https://` và `www.xflow.vn` → `xflow.vn`. Không cần cài module URL Rewrite.

## 1. Chuẩn bị

### Máy chủ

| Hạng mục | Tối thiểu | Khuyến nghị |
|---|---|---|
| Hệ điều hành | Windows Server 2016 Standard/Datacenter (bản có giao diện hoặc Server Core) | Windows Server 2016 đã cập nhật Windows Update mới nhất |
| CPU | 2 vCPU | 4 vCPU |
| RAM | 4 GB | 8 GB |
| Ổ đĩa | 40 GB trống trên ổ C: | 80 GB |

Trước khi cài:
- Chạy **Windows Update** đến khi hết bản cập nhật, rồi khởi động lại. .NET 8 cần các bản vá mới của Windows Server 2016.
- Máy chủ cần ra được Internet để tải .NET Hosting Bundle, SQL Server Express và win-acme. Các nguồn tải: `builds.dotnet.microsoft.com`, `go.microsoft.com`, `download.microsoft.com`, `api.github.com`, `github.com`.

### Tên miền

Tại nơi quản lý DNS của `xflow.vn`, tạo hai bản ghi:

| Loại | Tên | Giá trị |
|---|---|---|
| A | `@` | IP máy chủ |
| A | `www` | IP máy chủ |

Lưu ý:
- Xóa bản ghi `AAAA` nếu nó không trỏ về máy chủ này.
- Nếu dùng Cloudflare, để chế độ **DNS only** khi xin SSL.
- Kiểm tra bằng lệnh `nslookup xflow.vn`.

### Tường lửa của nhà cung cấp

- Mở cổng **80** và **443**.
- Cổng **3389** (Remote Desktop) chỉ nên mở cho IP văn phòng.
- Không mở cổng 1433 (SQL Server).

### SQL Server

- **Máy chưa có SQL Server:** script tự cài **SQL Server 2019 Express** (miễn phí; database tối đa 10 GB, quá đủ cho website).
- **Máy đã có SQL Server** (instance `SQLEXPRESS` hoặc instance mặc định): script dùng luôn instance đó. Tài khoản Windows chạy script phải có quyền **sysadmin** trên SQL Server.

## 2. Tải gói lên máy chủ

Gói cài đặt là file `xflow-website-windows-YYYYMMDD-<commit>.zip`, kèm file `.sha256`. Gói đã build sẵn, nên máy chủ không cần cài Node.js hay .NET SDK.

1. Copy file zip lên máy chủ, qua Remote Desktop (copy/paste) hoặc tải từ nơi lưu trữ, ví dụ vào `C:\Users\Administrator\Downloads`.
2. Mở **PowerShell bằng quyền Administrator**: chuột phải Start → *Windows PowerShell (Admin)*.
3. Kiểm tra file và giải nén:
   ```powershell
   cd $env:USERPROFILE\Downloads
   (Get-FileHash .\xflow-website-windows-*.zip -Algorithm SHA256).Hash.ToLower()
   # So sánh với chuỗi trong file .sha256 – phải giống hệt
   Expand-Archive .\xflow-website-windows-*.zip -DestinationPath C:\xflow-setup -Force
   cd (Get-ChildItem C:\xflow-setup -Directory | Select-Object -First 1).FullName
   ```

## 3. Chạy script cài đặt

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1 -AdminEmail admin@xflow.vn -LetsEncryptEmail it@xflow.vn
```

Script tự làm các bước sau. Lần đầu mất khoảng 10–30 phút, tùy việc có phải cài SQL Server hay không.

1. **IIS:** bật IIS, gồm Application Initialization để website luôn chạy.
2. **.NET 8:** cài **ASP.NET Core 8 Hosting Bundle**, bản mới nhất lấy từ Microsoft.
3. **SQL Server:** cài **SQL Server 2019 Express** nếu máy chưa có.
4. **File và quyền:** copy website vào `C:\xflow\app` và phân quyền thư mục.
5. **Database:** tạo database `XFlowWebsite`. App Pool truy cập bằng Windows Authentication, nên không có mật khẩu SQL nào phải lưu.
6. **IIS:** tạo App Pool và Site `xflow` với binding `xflow.vn` và `www.xflow.vn`; dừng *Default Web Site*.
7. **Cấu hình:** tạo `appsettings.Production.json` kèm mật khẩu admin tạm ngẫu nhiên. Chỉ Administrators và website đọc được file này.
8. **Khởi động:** chạy website. Lần đầu tự tạo bảng và nạp toàn bộ nội dung VI/EN.
9. **Tường lửa:** mở cổng 80 và 443 trên Windows Firewall.
10. **SSL:** xin chứng chỉ **Let's Encrypt** bằng win-acme, gắn binding HTTPS và tạo task tự gia hạn.
11. **Sao lưu:** tạo Scheduled Task **xFlow backup** chạy lúc 02:00 hằng ngày.

Cuối cùng script in ra:
```
Website:  https://xflow.vn
Quản trị: https://xflow.vn/admin
Tài khoản admin: admin@xflow.vn
Mật khẩu tạm:    xxxxxxxxxxxxxxxxx
```

**Lưu lại mật khẩu tạm.** Script chỉ hiển thị một lần.

Các tùy chọn của `install.ps1`:

| Tham số | Ý nghĩa |
|---|---|
| `-Domain xflow.vn` | Tên miền (mặc định `xflow.vn`) |
| `-NoWww` | Không dùng `www.xflow.vn` |
| `-SqlInstance ".\SQLEXPRESS"` | Chỉ định instance SQL Server có sẵn |
| `-SkipSql` | Không tự cài SQL Server (báo lỗi nếu chưa có) |
| `-SkipSsl` | Chưa xin SSL, ví dụ khi DNS chưa trỏ về máy chủ |
| `-KeepDefaultWebSite` | Không dừng *Default Web Site* |

Script chạy lại được nhiều lần. Cấu hình, database và chứng chỉ đã có sẽ được giữ nguyên.

> **DNS chưa trỏ về máy chủ:**
> 1. Chạy với `-SkipSsl` để cài trước.
> 2. Khi DNS đã đúng, mở `C:\xflow\app\appsettings.Production.json`:
>    - đổi `"BaseUrl": "https://xflow.vn"`;
>    - đổi `"CanonicalRedirect": true`.
> 3. Chạy lại `install.ps1`, không kèm `-SkipSsl`.
>
> Lưu ý: khu vực admin chỉ đăng nhập được qua **HTTPS**.

## 4. Việc cần làm ngay sau khi cài

1. **Đổi mật khẩu admin.**
   - Vào `https://xflow.vn/admin` và đăng nhập bằng mật khẩu tạm.
   - Bấm nút **Đổi mật khẩu** ở thanh trên cùng.
   - Mở `C:\xflow\app\appsettings.Production.json` bằng Notepad (chạy Notepad bằng quyền Administrator) và xóa giá trị `"Password"` trong mục `"Admin"`.
2. **Cấu hình SMTP** để gửi email thông báo lead và email xác nhận cho khách. Trong cùng file, sửa mục `"Smtp"`:
   ```json
   "Smtp": {
     "Host": "smtp.example.com",
     "Port": 587,
     "User": "no-reply@xflow.vn",
     "Password": "...",
     "Security": "StartTls",
     "FromEmail": "no-reply@xflow.vn",
     "FromName": "xFlow AI"
   }
   ```
   Rồi áp dụng bằng PowerShell (Admin):
   ```powershell
   Restart-WebAppPool xflow
   ```
3. **Cấu hình website** (`/admin` → Cấu hình website):
   - tên pháp lý, mã số thuế, địa chỉ;
   - hotline, email, Zalo, mạng xã hội;
   - **email nhận lead**.
4. **Tạo tài khoản cho từng người** (`/admin` → Người dùng), mỗi người với quyền tối thiểu cần dùng.
5. **SEO:**
   - nhập mã xác minh Google và Bing trong `/admin` → Cấu hình SEO;
   - gửi `https://xflow.vn/sitemap.xml` lên Google Search Console.
6. **Thử form tư vấn** trên website, rồi kiểm tra:
   - lead xuất hiện trong admin;
   - email thông báo đến nơi.

## 5. Kiểm tra

Trong PowerShell:
```powershell
Invoke-WebRequest https://xflow.vn/api/health -UseBasicParsing | Select-Object StatusCode, Content
Invoke-WebRequest http://xflow.vn -MaximumRedirection 0 -UseBasicParsing -ErrorAction SilentlyContinue | Select-Object StatusCode, @{n='Location';e={$_.Headers.Location}}
Invoke-WebRequest https://www.xflow.vn/vi -MaximumRedirection 0 -UseBasicParsing -ErrorAction SilentlyContinue | Select-Object StatusCode, @{n='Location';e={$_.Headers.Location}}
```

Kết quả kỳ vọng:

| Request | Kết quả |
|---|---|
| `/api/health` | `200` |
| `http://xflow.vn` | `301` → `https://xflow.vn/` |
| `https://www.xflow.vn/vi` | `301` → `https://xflow.vn/vi` |

Kiểm tra thêm:
- **SSL:** https://www.ssllabs.com/ssltest/.
- **Hạng SSL thấp hơn A:** Windows Server 2016 mặc định vẫn bật TLS 1.0/1.1 và một số cipher cũ. Dùng công cụ miễn phí **IIS Crypto** (Nartac), chọn template *Best Practices*, rồi khởi động lại máy chủ.

## 6. Vận hành

Chạy trong PowerShell (Admin):

| Việc | Lệnh |
|---|---|
| Khởi động lại website | `Restart-WebAppPool xflow` |
| Trạng thái | `Get-WebAppPoolState xflow; Get-Website xflow` |
| Sao lưu ngay | `powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\backup.ps1` |
| Nhật ký sao lưu | `Get-Content C:\xflow\backups\backup.log -Tail 20` |
| Danh sách bản sao lưu | `powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\restore.ps1` |
| Khôi phục | `powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\restore.ps1 -Stamp 2026-12-19_0200` |
| Gia hạn SSL thủ công | `C:\xflow\win-acme\wacs.exe --renew --force` |

Xem lỗi website:
- *Event Viewer* → *Windows Logs* → *Application*, nguồn **IIS AspNetCore Module V2**;
- hoặc đặt `stdoutLogEnabled="true"` trong `C:\xflow\app\web.config` rồi xem thư mục `C:\xflow\app\logs`. Nhớ tắt lại sau khi xong.

### Sao lưu ra ngoài máy chủ

`C:\xflow\backups` nằm trên cùng máy chủ. Hãy chép thư mục này ra nơi khác hằng ngày: NAS, ổ mạng, OneDrive/SharePoint của công ty hoặc object storage. Ví dụ dùng Scheduled Task chạy:
```powershell
robocopy C:\xflow\backups \\nas\backups\xflow /MIR /R:2 /W:5
```

File đính kèm lead có thể chứa dữ liệu cá nhân (CV, hồ sơ), nên cần giới hạn quyền truy cập ở nơi lưu.

## 7. Cập nhật phiên bản mới

1. Copy gói mới lên máy chủ.
2. Kiểm tra SHA256 như ở bước 2.
3. Chạy:
   ```powershell
   powershell -ExecutionPolicy Bypass -File C:\xflow\scripts\update.ps1 -Package C:\Users\Administrator\Downloads\xflow-website-windows-<mới>.zip
   ```

Script sẽ:
- sao lưu trước;
- dừng website và chép file mới, giữ nguyên `appsettings.Production.json` và dữ liệu;
- khởi động lại.

Migration database và bài viết mới được nạp tự động. Nội dung đã chỉnh trong CMS không bị ghi đè.

Nếu bản mới lỗi:
1. Chạy lại `update.ps1` với gói cũ.
2. Nếu cần, chạy `restore.ps1` với bản sao lưu vừa tạo.

## 8. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| **HTTP Error 500.19** | Hosting Bundle cài trước khi bật IIS. Chạy lại bộ cài Hosting Bundle (trong `C:\xflow\setup`), chọn *Repair*, rồi chạy `iisreset`. |
| **HTTP Error 500.30 / 500.31** | Website không khởi động được, thường do không kết nối được SQL Server. Xem Event Viewer → Application; kiểm tra dịch vụ `SQL Server (SQLEXPRESS)` đang chạy. |
| **HTTP Error 502.5 / 503** | App Pool bị dừng. Chạy `Start-WebAppPool xflow` và xem Event Viewer. |
| Không xin được SSL | DNS chưa trỏ đúng IP, hoặc cổng 80 bị chặn ở firewall của nhà cung cấp. Sửa xong chạy lại `install.ps1`. |
| Không đăng nhập được admin | Phải dùng `https://`. Nếu nhập sai 5 lần, tài khoản bị khóa 15 phút. |
| Không nhận được email | Kiểm tra mục `Smtp`, rồi chạy `Restart-WebAppPool xflow`. Ô **Email chờ gửi** ở trang Tổng quan của admin cho biết số email đã gửi hoặc bị lỗi; email lỗi sẽ tự gửi lại khi SMTP đúng. |
| Cài SQL Server tự động lỗi | Tải *SQL Server 2019 Express* từ trang Microsoft, cài bản **Basic**, giữ tên instance `SQLEXPRESS`, rồi chạy lại `install.ps1`. |
| Ổ đĩa đầy | Kiểm tra `C:\xflow\backups` (giữ 14 ngày) và log IIS ở `C:\inetpub\logs\LogFiles`. |

## 9. Bảo mật – nhắc lại

- **File cấu hình:** `appsettings.Production.json` chứa mật khẩu SMTP. Chỉ Administrators, SYSTEM và website đọc được file này; không gửi file qua chat hay email.
- **SQL Server:** không mở cổng 1433 ra Internet. Bản cài tự động chỉ nhận kết nối nội bộ (TCP/IP tắt).
- **Remote Desktop:**
  - giới hạn IP được phép kết nối;
  - dùng mật khẩu mạnh;
  - bật Network Level Authentication.
- **Windows Update:** bật cập nhật tự động hoặc cập nhật hằng tháng. Hosting Bundle .NET 8 cũng được cập nhật qua Microsoft Update.
- **Hỗ trợ của Windows Server 2016:** Microsoft hỗ trợ đến **01/2027**. Nên lên kế hoạch chuyển sang Windows Server 2022/2025. Khi chuyển, chạy lại `install.ps1` trên máy mới rồi dùng `restore.ps1` với bản sao lưu từ máy cũ.
