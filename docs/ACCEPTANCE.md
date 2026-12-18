# Checklist nghiệm thu

Kết quả kiểm chứng trên môi trường dev, ngày 18/12/2026. Dùng:
- SQL Server 2022 (container);
- Mailpit;
- Chromium chạy qua Playwright.

Lệnh tái kiểm chứng ghi ở cột cuối.

| # | Hạng mục | Kết quả | Kiểm chứng |
|---|---|---|---|
| 1 | Website chạy được | Đạt | `dotnet run` và `/api/health`. Bản publish Release đã chạy thử trong image `mcr.microsoft.com/dotnet/aspnet:8.0` với user không phải root: `/vi` trả 200, healthcheck OK, ảnh upload được chuyển sang WebP. |
| 2 | Responsive | Đạt | `e2e/mobile.spec.ts` (Pixel 7): không tràn ngang, menu drawer và CTA nổi hoạt động. Header đã kiểm tra ở 1280 và 1440 px. |
| 3 | Song ngữ VI/EN | Đạt | URL `/vi/...` và `/en/...`, có hreflang. Crawl xác nhận trang EN không chứa ký tự tiếng Việt (trừ tên riêng). Unit test cũng kiểm tra seed EN và từ điển EN. |
| 4 | Menu, nút CTA | Đạt | Crawl 144 URL theo mọi link nội bộ: tất cả trả 200. |
| 5 | Form lưu dữ liệu | Đạt | `e2e/forms.spec.ts`: tư vấn/demo, phần mềm theo yêu cầu kèm file, liên hệ. Lead xuất hiện trong CMS. |
| 6 | Email | Đạt (dev) | Email xác nhận cho khách và email thông báo sales được gửi qua outbox → SMTP (Mailpit), có ghi activity "Email sent". **Production:** cần nhập SMTP thật và *Email nhận lead*. |
| 7 | CMS quản trị nội dung | Đạt | Tạo → nháp (404 công khai) → xem trước → publish (200) → phiên bản → xóa (404): `e2e/admin.spec.ts` và integration test. |
| 8 | Trang admin | Đạt | 15 module, tất cả route tải đúng tiêu đề. |
| 9 | Phân quyền | Đạt | Content Editor bị chặn publish, xóa, lead, user (403). Request ẩn danh trả 401. Thiếu CSRF trả 400. |
| 10 | SEO | Đạt | Server render title, description, canonical, OG, Twitter, JSON-LD, hreflang. Crawl kiểm tra mọi trang có đúng 1 thẻ h1. |
| 11 | Sitemap / robots | Đạt | `/sitemap.xml` có xhtml:alternate và loại trừ dự án demo. `/robots.txt` chặn `/admin` và `/api/`. Staging có noindex. |
| 12 | Ảnh tối ưu | Đạt | Upload được chuyển sang WebP kèm nhiều kích thước. Ảnh lazy-load. Asset có hash, cache 1 năm. Bật nén Brotli/gzip. |
| 12b | Tốc độ, khả năng tiếp cận | Đạt | Lighthouse mobile (12/2026): trang chủ Performance 93, trang sản phẩm 99, bài viết 94 (LCP 1,2 s nhờ preload ảnh bìa từ HTML server); Accessibility 100, Best Practices 100. Điểm SEO trong môi trường dev thấp chỉ vì `AllowIndexing=false`. |
| 13 | Không có link chết | Đạt | Crawl toàn site (454 URL, gồm kiểm tra file PDF và video) và kiểm tra 404 cho URL lạ. |
| 14 | Không dữ liệu giả | Đạt | Thông tin liên hệ, công ty và MXH để trống, chờ nhập trong CMS. Không có khách hàng, đối tác, giải thưởng hay số liệu tự tạo. Cột mốc và giải thưởng trên trang Giới thiệu lấy từ hronline.vn/gioi-thieu theo yêu cầu của chủ doanh nghiệp; theo yêu cầu sau đó của chủ doanh nghiệp, logo khách hàng, số liệu HrOnline (5.000+ khách hàng, 100+ tính năng, 150+ lĩnh vực) và ảnh đội ngũ cũng được lấy từ hronline.vn, có ghi rõ là số liệu của HrOnline. Nhận xét khách hàng là trích nguyên văn từ các câu chuyện đã công bố, không tự viết. KPI trong hình minh họa hiển thị "—" và hình được gắn nhãn "Giao diện minh họa". Dự án mẫu gắn cờ Demo và không public. 24 case study HrOnline chỉ dùng dữ kiện từ bài gốc đã công bố trên hronline.vn và có ghi nguồn (`check_customers.py`). |
| 15 | Build production | Đạt | `npm run build` (tsc + vite) không lỗi. `dotnet publish -c Release` không lỗi. |
| 16 | Không lỗi nghiêm trọng | Đạt | Crawl kiểm tra không có lỗi console. Có 56 xUnit, 4 Vitest và 13 Playwright test, tất cả pass. |
| 17 | Tài liệu cài đặt | Đạt | `README.md` |
| 18 | Tài liệu triển khai | Đạt | `docs/DEPLOYMENT.md`, `docs/SECURITY.md` (bao gồm sao lưu), `docs/CMS-GUIDE.md` |

## Việc chủ website cần làm trước khi go-live

Các việc này không thể tự làm thay vì cần dữ liệu thật:

1. Nhập thông tin liên hệ thật trong **Admin → Cấu hình website**:
   - tên pháp lý, MST, email, hotline, Zalo, địa chỉ;
   - mạng xã hội, bản đồ.
2. Cấu hình SMTP và danh sách email nhận lead. Gửi một lead thử để kiểm tra email đến.
3. (Tuỳ chọn) Cấu hình webhook CRM.
4. Đổi mật khẩu admin khởi tạo và tạo tài khoản cho từng nhân sự.
5. Xác nhận các khách hàng có logo trên website đồng ý cho sử dụng logo. Sau khi nhập thông tin liên hệ, chạy lại `npm run company-profile` và `npm run product-videos`.
6. 10 tin tuyển dụng dùng mức lương và quyền lợi theo mặt bằng thị trường (theo yêu cầu của chủ doanh nghiệp); điều chỉnh nếu chính sách nội bộ khác, chuyển về Nháp các vị trí đã tuyển đủ.
7. Rà soát và chỉnh nội dung seed (sản phẩm, giải pháp, ngành, bài viết) cho đúng thực tế. Thêm case study thật khi có sự đồng ý của khách hàng.
8. Gửi sitemap lên Google Search Console. Đặt lịch sao lưu theo `docs/SECURITY.md`.

## Ghi chú môi trường kiểm thử

- Lệnh `docker build` đầy đủ không chạy được trong sandbox dev vì container build không truy cập được NuGet qua proxy.
- Vì vậy, các bước của Dockerfile đã được kiểm chứng tách rời:
  - `npm run build`;
  - `dotnet publish`;
  - chạy kết quả publish trong image runtime `aspnet:8.0`.
- Trên máy chủ có Internet bình thường, chạy `docker compose up -d --build`.
