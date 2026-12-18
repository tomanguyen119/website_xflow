# Hướng dẫn sử dụng CMS

Đăng nhập tại `/admin`. Giao diện quản trị có 2 ngôn ngữ (VI/EN), chuyển ở góc dưới thanh menu.

## Vai trò mặc định

Super Admin có thể chỉnh lại bảng quyền trong **Phân quyền**.

| Vai trò | Quyền |
|---|---|
| Super Admin | Toàn quyền. Không thể bị khóa quyền. |
| Marketing Admin | Nội dung (sửa, publish, xóa), media, menu, lead, cấu hình website, SEO, ngôn ngữ, nhật ký |
| Content Editor | Xem và sửa nội dung ở dạng **nháp**, quản lý media. Không publish hoặc xóa được. |
| Sales | Xem và xử lý lead, lịch demo |
| Viewer | Chỉ xem nội dung và lead |

## Nội dung

Các loại nội dung: Trang, Sản phẩm, Giải pháp, Ngành nghề, Dự án, Bài viết kiến thức, Tin tức.

Mỗi nội dung có bản **VI** và **EN** riêng biệt. Mỗi bản có slug, SEO và trạng thái riêng. Nút **Tạo bản tiếng Anh** sao chép cấu trúc section để dịch.

Trạng thái:
- **Bản nháp**: không hiển thị công khai.
- **Đã xuất bản**: hiển thị công khai.
- **Hẹn giờ**: tự hiển thị khi đến thời điểm đã đặt.

Để ẩn một nội dung đã xuất bản, chuyển nó về **Bản nháp**.

Thao tác khác:
- **Xem trước**: xem bản nháp đúng như giao diện thật. Chỉ người đã đăng nhập mới xem được.
- **Phiên bản**: mỗi lần lưu tạo một phiên bản. Có thể khôi phục về bất kỳ phiên bản nào.
- **Section**: trang được ghép từ các khối (hero, tính năng, quy trình, FAQ, form, lưới sản phẩm, …). Có thể thêm, sắp xếp, nhân bản hoặc xóa khối.

Các khối dùng để tăng độ tin cậy:
- **Số liệu (stats)**: mỗi mục có Tiêu đề là con số (ví dụ `5.000+`) và Mô tả là nhãn. Phụ đề của khối là chú thích nguồn số liệu.
- **Logo khách hàng (logos)**: mỗi mục có Tiêu đề (tên khách hàng, dùng làm alt), Ảnh (`/images/clients/...webp` hoặc ảnh trong Media) và Link tùy chọn tới câu chuyện khách hàng.
- **Nhận xét khách hàng (testimonials)**: Mô tả là lời nhận xét, Tiêu đề là người nói, Phụ đề là chức vụ – công ty, Link là câu chuyện khách hàng. **Chỉ đăng lời nhận xét thật**, có nguồn và được khách hàng đồng ý.
- **Video**: nhập đường dẫn file video (`/videos/...mp4`) và ảnh poster.
- Khối **Chia đôi (split)** có thêm trường Ảnh: khi có ảnh, ảnh thay cho hình minh họa (dùng cho ảnh CEO, ảnh đội ngũ).

Trang **Tuyển dụng** (`/vi/tuyen-dung`, `/en/careers`) dùng khối Form loại **Ứng tuyển (kèm CV)**: bắt buộc vị trí ứng tuyển và tệp CV (PDF/DOC/DOCX). Hồ sơ vào mục **Lead** với loại *Ứng tuyển*, CV tải về được từ trang chi tiết lead.

Vị trí tuyển dụng (**Admin → Tuyển dụng**):
- Mỗi vị trí có trang riêng `/vi/tuyen-dung/{slug}` và `/en/careers/{slug}`, có form ứng tuyển điền sẵn tên vị trí, và được khai báo dữ liệu có cấu trúc JobPosting (Google Jobs) cùng sitemap.
- **Phụ đề** = bộ phận; **Tóm tắt** = mô tả ngắn trên thẻ; **Thông tin vị trí** (phân tách bằng dấu phẩy) = hình thức, địa điểm, kinh nghiệm, mức lương… Nếu có "Thực tập/Intern" hoặc "Bán thời gian/Part-time", loại hình trong JobPosting được đặt tương ứng; nếu có "Hồ Chí Minh" thì khai báo địa điểm TP.HCM.
- **Mô tả công việc (Markdown)**: dùng các tiêu đề `##` (Mô tả công việc, Yêu cầu, Ưu tiên, Quyền lợi, Cách ứng tuyển).
- Khi tuyển xong, chuyển vị trí về **Bản nháp** để gỡ khỏi website. Ngày đăng là ngày xuất bản; JobPosting có hạn 90 ngày, nên đăng lại (cập nhật ngày xuất bản) nếu vẫn tuyển.
- Khối **Danh sách vị trí tuyển dụng (job-list)** hiển thị tất cả vị trí đang xuất bản.

Dự án:
- Đánh dấu **Demo** cho dự án minh họa. Dự án demo chỉ xem được qua **Xem trước** trong CMS. Website công khai và sitemap không hiển thị dự án demo.
- Câu chuyện khách hàng HrOnline (khóa `customer-*`) là dự án thật đã được công bố trên hronline.vn. Ngành nghề nằm ở trường Phụ đề và hiển thị trên thẻ dự án. Nếu khách hàng yêu cầu gỡ, chuyển bài về Nháp hoặc xóa trong CMS; lần khởi động sau API sẽ không nạp lại.
- **Chỉ nhập khách hàng thật khi đã có sự đồng ý của khách hàng.**

## Lead

Mọi form trên website đều tạo lead, kèm theo:
- mã lead;
- nguồn (trang gửi, referrer, UTM);
- sản phẩm, ngành nghề.

Khi có lead mới, hệ thống gửi:
- email cho khách hàng;
- email thông báo tới danh sách *Email nhận lead* (trong Cấu hình website);
- webhook (nếu đã cấu hình).

Cách xử lý lead:
- Lọc theo trạng thái, loại, sản phẩm, ngành, người phụ trách, khoảng thời gian. Xuất CSV.
- Trong chi tiết lead:
  - đổi trạng thái và người phụ trách (mọi thay đổi được ghi vào lịch sử);
  - thêm ghi chú cuộc gọi, email, Zalo;
  - tải file đính kèm;
  - gọi, gửi email hoặc mở Zalo trực tiếp.
- Lịch demo: xác nhận thời gian, link họp, trạng thái.

Webhook CRM gửi `POST` JSON tới URL đã cấu hình, có header `X-XFlow-Signature: sha256=<HMAC của body với webhook_secret>`.

## Cấu hình khác

- **Menu**: header và footer cho từng ngôn ngữ, menu con một cấp, chọn mega menu.
- **Cấu hình website**: thông tin liên hệ, mạng xã hội, logo, bản đồ, email nhận lead, webhook.
- **SEO**: tiêu đề và mô tả mặc định, ảnh OG, mã xác minh, nội dung robots bổ sung.
- **Ngôn ngữ**: bật hoặc tắt tiếng Anh. Có thể ghi đè từng chuỗi giao diện (nút, nhãn form, …).
- **Nhật ký hệ thống**: ai làm gì, lúc nào, từ IP nào.
