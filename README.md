# xFlow AI: website doanh nghiệp và CMS

Website B2B song ngữ (VI/EN) cho **xFlow AI – ENTERPRISE AI PLATFORM**. Hệ thống gồm:

- website public, server-side SEO;
- quản lý lead (khách hàng tiềm năng);
- CMS quản trị nội dung có phân quyền.

| Thành phần | Công nghệ |
|---|---|
| Frontend | React 18, TypeScript, Vite 5, Tailwind CSS 3, React Router 6, TanStack Query 5 |
| Backend | ASP.NET Core 8 (Minimal API), Dapper, MailKit, SkiaSharp (chuyển ảnh sang WebP) |
| Cơ sở dữ liệu | SQL Server 2019/2022 (Express trở lên) |
| Triển khai | Docker + Nginx, hoặc IIS (Windows Server) |
| Kiểm thử | xUnit (unit + integration), Vitest, Playwright (E2E, crawl toàn site) |

```
backend/
  src/XFlow.Api/            API + SSR head + phục vụ SPA (wwwroot)
    Data/Migrations/*.sql   migration SQL (nhúng vào assembly, tự chạy khi khởi động)
    Seed/                   nội dung khởi tạo VI/EN (YAML), menu, danh mục, cấu hình rỗng
  tests/XFlow.Api.Tests/    xUnit
frontend/
  src/                      site public (pages, sections, forms) + admin CMS (src/admin)
  e2e/                      Playwright
deploy/                     nginx, IIS
docs/                       triển khai, bảo mật & sao lưu, nghiệm thu
```

## 1. Chạy môi trường phát triển

Yêu cầu:
- .NET 8 SDK;
- Node.js 20 hoặc 22;
- Docker (dùng để chạy SQL Server và Mailpit).

```bash
# SQL Server + Mailpit (hộp thư test, UI tại http://localhost:8025)
docker run -d --name xflow-sql -e ACCEPT_EULA=Y -e MSSQL_SA_PASSWORD='Dev_Passw0rd!2026' -p 1433:1433 mcr.microsoft.com/mssql/server:2022-latest
docker run -d --name mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit

# Frontend: build vào backend/src/XFlow.Api/wwwroot
cd frontend && npm ci && npm run build && cd ..

# API: tự migrate và seed, chạy tại http://localhost:5080
cd backend/src/XFlow.Api
ASPNETCORE_ENVIRONMENT=Development dotnet run --urls http://localhost:5080
```

- Website: http://localhost:5080/vi (tiếng Việt) và http://localhost:5080/en (tiếng Anh).
- Admin: http://localhost:5080/admin. Tài khoản dev nằm trong `appsettings.Development.json`, chỉ dùng trên máy local.
- Phát triển giao diện với hot reload: chạy thêm `cd frontend && npm run dev` (cổng 5173, proxy `/api` sang 5080).

## 2. Cấu hình

Cấu hình đọc theo thứ tự: `appsettings.json` → `appsettings.{Environment}.json` → biến môi trường → user-secrets (khi Development).

Với biến môi trường, dùng `__` thay cho `:`. Ví dụ: `ConnectionStrings__Default`.

| Khóa | Ý nghĩa |
|---|---|
| `ConnectionStrings:Default` | Chuỗi kết nối SQL Server. **Bắt buộc.** |
| `Site:BaseUrl` | URL chính thức, dùng cho canonical, hreflang, sitemap và OG (ví dụ `https://xflow.ai`). |
| `Site:AllowIndexing` | `false` cho staging: robots chặn toàn bộ và trang trả về `noindex`. |
| `Admin:Email`, `Admin:Password` | Tài khoản Super Admin đầu tiên. Chỉ tạo khi bảng Users còn trống. |
| `Smtp:*` | `Host`, `Port`, `User`, `Password`, `Security` (`StartTls`, `SslOnConnect` hoặc `None`), `FromEmail`, `FromName`. |
| `Storage:MediaRoot` / `PrivateRoot` / `KeysRoot` | Thư mục ảnh public, file đính kèm lead (không public) và khóa Data Protection. |
| `RateLimits:*` | `FormsPerMinute` (mặc định 5), `LoginPer5Minutes` (10), `ApiPerMinute` (600). |
| `Database:AutoMigrate`, `Database:Seed` | Mặc định `true`. Seed chỉ thêm dữ liệu còn thiếu, không ghi đè nội dung đã sửa trong CMS. |
| `Security:ContentSecurityPolicy` | Ghi đè CSP mặc định (khi cần). |

**Thông tin công ty không nằm trong code.** Các thông tin sau được nhập trong **Admin → Cấu hình website**:
- email, hotline, Zalo, địa chỉ, mã số thuế, mạng xã hội, bản đồ;
- email nhận lead, webhook CRM.

Trường nào để trống thì website không hiển thị trường đó. Seed để trống toàn bộ để tránh dữ liệu giả.

Secrets (mật khẩu DB, SMTP, admin) **không** commit vào Git. Tùy môi trường, đặt chúng qua:
- file `.env` cho docker compose;
- biến môi trường của App Pool trên IIS;
- `dotnet user-secrets` khi phát triển.

## 3. Triển khai

Cài lên máy chủ chính thức `xflow.vn` (Ubuntu): xem [docs/INSTALL-XFLOW-VN.md](docs/INSTALL-XFLOW-VN.md). Đóng gói bằng `bash deploy/package.sh`, trên máy chủ chạy `sudo bash deploy/install.sh`.

Các cách triển khai khác xem trong [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Tóm tắt:

```bash
cp .env.example .env    # điền mật khẩu, SMTP, domain
docker compose up -d --build
# Đặt Nginx phía trước: deploy/nginx/xflow.conf (TLS, gzip, giới hạn upload 40MB)
```

Windows Server 2016+ (IIS) với SQL Server 2014 SP3 trở lên: xem [docs/INSTALL-WINDOWS.md](docs/INSTALL-WINDOWS.md). Đóng gói bằng `bash deploy/windows/package.sh`, trên máy chủ đọc `DOC-TRUOC.txt` rồi chạy `cai-dat.ps1` (cài mới và cập nhật).

## 4. Kiểm thử

```bash
# Backend: unit + integration. Integration tự tạo rồi xóa một DB tạm.
XFLOW_TEST_SQL='Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True' dotnet test backend

# Frontend: kiểu, lint, unit
cd frontend && npm run typecheck && npm run lint && npm test

# E2E: cần API đang chạy, mặc định ở http://localhost:5080
cd frontend && npm run e2e
```

Đổi URL đích bằng `E2E_BASE_URL`. Nếu Chromium không nằm ở vị trí mặc định của Playwright, đặt `PW_CHROMIUM_PATH`.

Bộ E2E kiểm tra:
- crawl mọi URL trong sitemap và mọi link nội bộ: không có link chết, mỗi trang có đúng 1 thẻ h1, có SEO/hreflang, trang EN không chứa tiếng Việt, không có lỗi console;
- form lead (validate, file đính kèm, chặn file giả mạo);
- luồng Draft → Preview → Publish → Delete;
- RBAC, CSRF, xử lý lead, upload ảnh sang WebP;
- hiển thị trên mobile.

## 5. Bài viết kiến thức (blog)

Có 156 bài song ngữ VI/EN. Trong đó có 150 bài chuẩn SEO, mỗi bài gồm:
- seoTitle, meta description;
- cấu trúc H2/H3, bảng, FAQ (sinh structured data FAQPage);
- link nội bộ;
- ảnh bìa và sơ đồ minh họa riêng cho từng ngôn ngữ.

Nơi lưu:
- nội dung: `backend/src/XFlow.Api/Seed/content/08-blog-*.yaml`;
- ảnh WebP: `frontend/public/images/blog/`.

Bài được nạp vào SQL khi API khởi động. Bảng `SeedHistory` ghi lại các mục đã nạp, nên:
- bài mới được thêm vào database đang chạy;
- bài đã chỉnh sửa hoặc xóa trong CMS không bị ghi đè.

```bash
python3 backend/tools/blog/check_posts.py   # kiểm tra SEO, link nội bộ, ảnh, không có số liệu tự tạo, EN không lẫn tiếng Việt
cd frontend && npm run blog-images           # sinh lại ảnh bìa và sơ đồ từ trường figure trong YAML
```

Quy tắc viết bài nằm trong `backend/tools/blog/WRITING_BRIEF.md`.

## 6. Câu chuyện khách hàng HrOnline (case study)

Có 24 câu chuyện khách hàng song ngữ VI/EN, biên tập lại theo chuẩn SEO từ mục "Khách hàng" của hronline.vn. Chúng được hiển thị dưới dạng Dự án tại `/vi/du-an/...` và `/en/projects/...`, đồng thời được liệt kê ở trang `/vi/du-an`.

Nguyên tắc nội dung:
- chỉ dùng dữ kiện có trong bài gốc, không thêm số liệu, kết quả hay trích dẫn;
- cuối mỗi bài có link ghi nguồn tới bài gốc trên hronline.vn;
- HrOnline được ghi là giải pháp của xFlow AI; đơn vị cung cấp và triển khai được ghi là xFlow AI;
- ảnh bìa và sơ đồ được tạo mới theo nhận diện xFlow AI, không dùng logo hay ảnh của khách hàng.

Nơi lưu:
- danh sách: `backend/tools/customers/stories.tsv`;
- nội dung: `backend/src/XFlow.Api/Seed/content/09-customers-*.yaml`;
- ảnh WebP: `frontend/public/images/customers/`.

```bash
python3 backend/tools/customers/check_customers.py   # kiểm tra SEO, link, ghi nguồn, không số liệu/trích dẫn tự tạo
cd frontend && npm run blog-images                    # sinh ảnh cho cả blog và câu chuyện khách hàng
```

Quy tắc viết nằm trong `backend/tools/customers/WRITING_BRIEF.md`. Trước khi xuất bản, nên xác nhận khách hàng vẫn đồng ý cho công bố.

## 7. Logo, số liệu, video sản phẩm và hồ sơ năng lực

- Logo khách hàng (`frontend/public/images/clients/`), số liệu HrOnline (5.000+ khách hàng, 100+ tính năng, 150+ lĩnh vực, từ 2016), ảnh đội ngũ và các mốc/giải thưởng được lấy từ hronline.vn theo yêu cầu của chủ doanh nghiệp. Số liệu luôn được ghi là của HrOnline.
- Nhận xét khách hàng trên trang chủ và trang HrOnline là trích nguyên văn từ các câu chuyện khách hàng đã công bố (Gemini Coffee, Y tế Minh Khang, Cường Thịnh Corp); bản EN là bản dịch.
- Video giới thiệu 4 sản phẩm (VI/EN, khoảng 30 giây, không âm thanh) và ảnh poster nằm ở `frontend/public/videos/`. Giao diện trong video là hình minh họa trừu tượng.
- Hồ sơ năng lực PDF: `frontend/public/downloads/xflow-ai-ho-so-nang-luc.pdf` và `xflow-ai-company-profile.pdf` (15 trang A4). Nội dung lấy từ seed YAML. Thông tin liên hệ lấy từ cấu hình CMS qua API.

```bash
cd frontend
npm run product-videos              # sinh lại video (tùy chọn: hronline vi)
npm run company-profile             # sinh lại hồ sơ năng lực VI + EN (API cần đang chạy để lấy thông tin liên hệ)
```

Sau khi nhập hotline, email, website và địa chỉ trong **Admin → Cấu hình website**, hãy chạy lại hai lệnh trên để PDF và video có thông tin liên hệ, rồi build và triển khai lại.

## 8. Vị trí tuyển dụng

10 vị trí (VI/EN) được seed từ `backend/src/XFlow.Api/Seed/content/10-jobs.yaml`, sinh bằng `python3 backend/tools/jobs/generate_jobs.py`. Sau khi seed, quản lý vị trí trong **Admin → Tuyển dụng** (xem `docs/CMS-GUIDE.md`). Mức lương (gross/tháng), quyền lợi, giờ làm và thời gian thử việc được đặt theo mặt bằng thị trường TP. Hồ Chí Minh; chỉnh trong `generate_jobs.py` (bảng `SALARY`, `BEN_VI`/`BEN_EN`, `WORK_VI`/`WORK_EN`) hoặc trực tiếp trong CMS. Khoảng lương trong thẻ thông tin được khai báo `baseSalary` trong JobPosting.

## 9. Tài liệu khác

- [docs/INSTALL-XFLOW-VN.md](docs/INSTALL-XFLOW-VN.md): cài đặt máy chủ chính thức xflow.vn, vận hành, sao lưu, cập nhật.
- [docs/INSTALL-WINDOWS.md](docs/INSTALL-WINDOWS.md): cài đặt trên Windows Server 2016+ (IIS, SQL Server 2014 SP3+).
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): Docker, Nginx, IIS, cập nhật phiên bản.
- [docs/SECURITY.md](docs/SECURITY.md): các biện pháp bảo mật, sao lưu và khôi phục.
- [docs/CMS-GUIDE.md](docs/CMS-GUIDE.md): hướng dẫn sử dụng CMS và phân quyền.
- [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md): checklist nghiệm thu và cách kiểm chứng.
