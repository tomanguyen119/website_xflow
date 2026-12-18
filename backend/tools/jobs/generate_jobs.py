# Generates backend/src/XFlow.Api/Seed/content/10-jobs.yaml (10 job openings, VI + EN)
import yaml, json

BEN_VI = [
 "Xét tăng lương 1 lần/năm theo kết quả đánh giá năng lực.",
 "Lương tháng 13 và thưởng theo hiệu quả công việc, kết quả kinh doanh của công ty.",
 "Đóng BHXH, BHYT, BHTN đầy đủ theo Luật Lao động; 12 ngày phép năm.",
 "Bảo hiểm sức khỏe và khám sức khỏe định kỳ hằng năm.",
 "Được cấp laptop và thiết bị làm việc.",
 "Hỗ trợ chi phí đào tạo, thi chứng chỉ chuyên môn liên quan đến công việc.",
 "Du lịch, team building hằng năm và các hoạt động gắn kết nội bộ.",
 "Làm việc trực tiếp trên các sản phẩm đang vận hành tại doanh nghiệp: HrOnline, ConBase, LandBase, CrmLogistics; có lộ trình phát triển theo năng lực.",
 "Môi trường văn minh, cởi mở, đồng nghiệp sẵn sàng chia sẻ.",
]
BEN_EN = [
 "Annual salary review based on performance.",
 "13th-month salary and bonuses based on individual performance and company results.",
 "Full social, health and unemployment insurance under Vietnamese labour law; 12 days of annual leave.",
 "Health insurance and an annual health check-up.",
 "Laptop and work equipment provided.",
 "Support for training and professional certification costs related to the role.",
 "Annual company trip, team building and internal activities.",
 "Hands-on work with products running in real businesses (HrOnline, ConBase, LandBase, CrmLogistics) and a growth path based on capability.",
 "A respectful, open workplace with colleagues who share knowledge.",
]
APPLY_VI = "Gửi hồ sơ bằng form **Ứng tuyển** ở cuối trang: điền thông tin, ghi rõ vị trí và đính kèm CV (PDF, DOC hoặc DOCX). Bộ phận tuyển dụng sẽ xem xét và liên hệ khi hồ sơ phù hợp."
APPLY_EN = "Use the **Apply** form at the bottom of this page: fill in your details, state the role and attach your CV (PDF, DOC or DOCX). Our recruitment team will review it and contact you if your profile is a match."

J = []
def job(key, icon, vi, en): J.append((key, icon, vi, en))

job('job-backend-dotnet', 'server',
 dict(slug='lap-trinh-vien-backend-net', title='Lập trình viên Backend .NET (Senior)', dept='Kỹ thuật phần mềm',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 3 năm, SALVI',
  summary='Thiết kế và phát triển API, nghiệp vụ và cơ sở dữ liệu cho các nền tảng quản trị doanh nghiệp của xFlow AI trên ASP.NET Core và SQL Server.',
  desc=['Phân tích yêu cầu cùng BA, thiết kế và phát triển các module nghiệp vụ (nhân sự, tiền lương, dự án, bán hàng, kho…) trên ASP.NET Core.',
   'Thiết kế cơ sở dữ liệu SQL Server, viết truy vấn, stored procedure và tối ưu hiệu năng cho dữ liệu lớn.',
   'Xây dựng REST API cho web và ứng dụng di động; tích hợp với hệ thống kế toán, ERP, máy chấm công và dịch vụ bên ngoài.',
   'Bảo đảm phân quyền, nhật ký kiểm toán và bảo mật dữ liệu theo thiết kế.',
   'Viết unit test, tham gia review code và cải tiến kiến trúc hệ thống.',
   'Hỗ trợ đội triển khai xử lý sự cố kỹ thuật tại khách hàng.'],
  req=['Tốt nghiệp Cao đẳng/Đại học chuyên ngành CNTT hoặc tương đương.',
   'Từ 3 năm kinh nghiệm phát triển backend với C#, .NET (ASP.NET Core).',
   'Thành thạo SQL Server: thiết kế CSDL, tối ưu truy vấn, index, transaction.',
   'Hiểu rõ RESTful API, xác thực/phân quyền, OOP và các design pattern phổ biến.',
   'Sử dụng Git và làm việc theo quy trình Agile/Scrum.',
   'Có tư duy logic, chủ động và trách nhiệm với chất lượng sản phẩm.'],
  plus=['Đã làm sản phẩm ERP, HRM, CRM hoặc phần mềm quản trị doanh nghiệp.',
   'Có kinh nghiệm với Dapper, Entity Framework, Docker, Redis hoặc message queue.',
   'Từng tích hợp API của mô hình AI/LLM vào ứng dụng.']),
 dict(slug='senior-net-backend-developer', title='Senior .NET Backend Developer', dept='Software Engineering',
  tags='Full-time, Ho Chi Minh City, 3+ years of experience, SALEN',
  summary='Design and build APIs, business logic and databases for xFlow AI enterprise management platforms on ASP.NET Core and SQL Server.',
  desc=['Analyse requirements with business analysts and build business modules (HR, payroll, projects, sales, inventory…) on ASP.NET Core.',
   'Design SQL Server databases, write queries and stored procedures, and tune performance for large data sets.',
   'Build REST APIs for web and mobile apps; integrate with accounting, ERP, time-attendance devices and external services.',
   'Implement role-based access, audit logging and data security by design.',
   'Write unit tests, take part in code reviews and improve the system architecture.',
   'Support the implementation team with technical issues at customer sites.'],
  req=['College or university degree in IT or equivalent.',
   '3+ years of backend development with C# and .NET (ASP.NET Core).',
   'Strong SQL Server skills: database design, query tuning, indexing, transactions.',
   'Solid understanding of RESTful APIs, authentication and authorization, OOP and common design patterns.',
   'Comfortable with Git and Agile/Scrum ways of working.',
   'Logical thinking, ownership and care for product quality.'],
  plus=['Experience building ERP, HRM, CRM or other enterprise management software.',
   'Experience with Dapper, Entity Framework, Docker, Redis or message queues.',
   'Experience integrating AI/LLM APIs into applications.']))

job('job-frontend-react', 'code-2',
 dict(slug='lap-trinh-vien-frontend-react', title='Lập trình viên Frontend (ReactJS/TypeScript)', dept='Kỹ thuật phần mềm',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 2 năm, SALVI',
  summary='Xây dựng giao diện web cho các phần mềm quản trị doanh nghiệp: bảng biểu nghiệp vụ, dashboard, biểu mẫu phức tạp – nhanh, rõ ràng và dễ dùng.',
  desc=['Phát triển giao diện web bằng ReactJS, TypeScript và Tailwind CSS theo thiết kế UI/UX.',
   'Xây dựng màn hình nghiệp vụ phức tạp: bảng dữ liệu lớn, biểu mẫu nhiều bước, phân quyền theo vai trò, dashboard báo cáo.',
   'Kết nối REST API, quản lý trạng thái và xử lý lỗi rõ ràng cho người dùng.',
   'Tối ưu hiệu năng, khả năng truy cập (accessibility) và hiển thị trên nhiều thiết bị.',
   'Viết test cho component, tham gia review code và xây dựng thư viện component dùng chung.'],
  req=['Từ 2 năm kinh nghiệm với ReactJS và TypeScript.',
   'Nắm vững HTML, CSS, JavaScript (ES6+); có kinh nghiệm với Tailwind CSS hoặc framework CSS tương đương.',
   'Có kinh nghiệm với React Query/Redux hoặc thư viện quản lý trạng thái khác.',
   'Hiểu cách làm việc với REST API, xác thực và xử lý lỗi.',
   'Sử dụng Git thành thạo, có ý thức viết code sạch, dễ bảo trì.'],
  plus=['Đã làm giao diện cho phần mềm quản trị, ERP hoặc SaaS B2B.',
   'Có kinh nghiệm với Vite, Vitest, Playwright hoặc biểu đồ (Recharts, ECharts…).',
   'Có cảm nhận tốt về UI/UX.']),
 dict(slug='frontend-developer-react', title='Frontend Developer (ReactJS/TypeScript)', dept='Software Engineering',
  tags='Full-time, Ho Chi Minh City, 2+ years of experience, SALEN',
  summary='Build web interfaces for enterprise management software: business tables, dashboards and complex forms that are fast, clear and easy to use.',
  desc=['Build web interfaces with ReactJS, TypeScript and Tailwind CSS from UI/UX designs.',
   'Develop complex business screens: large data tables, multi-step forms, role-based views and reporting dashboards.',
   'Connect to REST APIs, manage state and handle errors clearly for users.',
   'Optimise performance, accessibility and responsive behaviour across devices.',
   'Write component tests, take part in code reviews and grow a shared component library.'],
  req=['2+ years of experience with ReactJS and TypeScript.',
   'Strong HTML, CSS and JavaScript (ES6+); experience with Tailwind CSS or a similar CSS framework.',
   'Experience with React Query, Redux or another state management library.',
   'Understanding of REST APIs, authentication and error handling.',
   'Fluent with Git and committed to clean, maintainable code.'],
  plus=['Experience building interfaces for management software, ERP or B2B SaaS.',
   'Experience with Vite, Vitest, Playwright or charting libraries (Recharts, ECharts…).',
   'A good eye for UI/UX.']))

job('job-mobile', 'smartphone',
 dict(slug='lap-trinh-vien-mobile-flutter', title='Lập trình viên Mobile (Flutter)', dept='Kỹ thuật phần mềm',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 2 năm, SALVI',
  summary='Phát triển ứng dụng di động cho người lao động và quản lý: chấm công GPS, đơn từ, phê duyệt, phiếu lương và thông báo.',
  desc=['Phát triển và bảo trì ứng dụng di động Android/iOS bằng Flutter.',
   'Xây dựng các tính năng: chấm công theo vị trí GPS, gửi và phê duyệt đề xuất, xem bảng công, phiếu lương, thông báo.',
   'Tích hợp REST API, push notification, định vị, camera và lưu trữ cục bộ.',
   'Tối ưu hiệu năng, mức dùng pin và trải nghiệm trên nhiều dòng máy.',
   'Phát hành ứng dụng lên Google Play và App Store.'],
  req=['Từ 2 năm kinh nghiệm phát triển ứng dụng di động, trong đó có Flutter/Dart.',
   'Hiểu về quản lý trạng thái (Bloc, Provider, Riverpod hoặc tương đương).',
   'Có kinh nghiệm làm việc với REST API, xác thực và lưu trữ dữ liệu trên thiết bị.',
   'Đã từng phát hành ứng dụng lên Google Play hoặc App Store.',
   'Sử dụng Git, có tinh thần trách nhiệm và chủ động.'],
  plus=['Có kinh nghiệm native Android (Kotlin) hoặc iOS (Swift).',
   'Đã làm ứng dụng chấm công, HRM hoặc ứng dụng doanh nghiệp.',
   'Có kinh nghiệm với React Native.']),
 dict(slug='mobile-developer-flutter', title='Mobile Developer (Flutter)', dept='Software Engineering',
  tags='Full-time, Ho Chi Minh City, 2+ years of experience, SALEN',
  summary='Build mobile apps for employees and managers: GPS attendance, requests, approvals, payslips and notifications.',
  desc=['Develop and maintain Android and iOS apps with Flutter.',
   'Build features such as GPS-based attendance, requests and approvals, timesheets, payslips and notifications.',
   'Integrate REST APIs, push notifications, location, camera and local storage.',
   'Optimise performance, battery usage and experience across devices.',
   'Publish apps to Google Play and the App Store.'],
  req=['2+ years of mobile development experience, including Flutter/Dart.',
   'Understanding of state management (Bloc, Provider, Riverpod or similar).',
   'Experience with REST APIs, authentication and on-device storage.',
   'Has published apps to Google Play or the App Store.',
   'Comfortable with Git; responsible and proactive.'],
  plus=['Native Android (Kotlin) or iOS (Swift) experience.',
   'Experience building attendance, HRM or enterprise apps.',
   'Experience with React Native.']))

job('job-ai-engineer', 'brain-circuit',
 dict(slug='ky-su-ai-llm', title='Kỹ sư AI (LLM, RAG, AI Agent)', dept='AI & Dữ liệu',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 2 năm, SALVI',
  summary='Đưa AI vào quy trình nghiệp vụ của doanh nghiệp: trợ lý AI nhân sự, truy xuất tri thức nội bộ, đọc chứng từ và tự động hóa bằng AI Agent.',
  desc=['Nghiên cứu và xây dựng các tính năng AI trên nền tảng của xFlow AI: trợ lý AI HR, hỏi đáp chính sách, tóm tắt và phân tích dữ liệu.',
   'Thiết kế hệ thống truy xuất tri thức (RAG): xử lý tài liệu, embedding, vector database và đánh giá chất lượng câu trả lời.',
   'Xây dựng AI Agent gọi công cụ/API để thực hiện tác vụ nghiệp vụ có kiểm soát.',
   'Triển khai nhận dạng chứng từ (OCR) và trích xuất dữ liệu có cấu trúc.',
   'Thiết lập cơ chế kiểm soát dữ liệu, phân quyền, giám sát chi phí và chất lượng khi vận hành.'],
  req=['Tốt nghiệp Đại học chuyên ngành Khoa học máy tính, CNTT, Toán – Tin hoặc tương đương.',
   'Từ 2 năm kinh nghiệm lập trình Python; có kinh nghiệm làm việc với API của các mô hình ngôn ngữ lớn.',
   'Hiểu về prompt engineering, RAG, embedding và vector database.',
   'Có kinh nghiệm xây dựng API (FastAPI hoặc tương đương) và triển khai dịch vụ.',
   'Có khả năng đọc tài liệu kỹ thuật tiếng Anh.'],
  plus=['Đã đưa sản phẩm AI vào sử dụng thực tế.',
   'Có kinh nghiệm với LangChain, LlamaIndex, OCR hoặc fine-tuning mô hình.',
   'Có kinh nghiệm với C#/.NET hoặc SQL Server.']),
 dict(slug='ai-engineer-llm', title='AI Engineer (LLM, RAG, AI Agents)', dept='AI & Data',
  tags='Full-time, Ho Chi Minh City, 2+ years of experience, SALEN',
  summary='Bring AI into business workflows: HR AI assistants, internal knowledge retrieval, document recognition and AI-agent automation.',
  desc=['Research and build AI features on the xFlow AI platforms: HR AI assistant, policy Q&A, summarisation and data analysis.',
   'Design retrieval-augmented generation (RAG): document processing, embeddings, vector databases and answer quality evaluation.',
   'Build AI agents that call tools and APIs to carry out business tasks under control.',
   'Implement document recognition (OCR) and structured data extraction.',
   'Set up data controls, access rights, and cost and quality monitoring in production.'],
  req=['University degree in Computer Science, IT, Mathematics or equivalent.',
   '2+ years of Python programming; experience working with large language model APIs.',
   'Understanding of prompt engineering, RAG, embeddings and vector databases.',
   'Experience building APIs (FastAPI or similar) and deploying services.',
   'Able to read technical documentation in English.'],
  plus=['Has shipped AI features used in production.',
   'Experience with LangChain, LlamaIndex, OCR or model fine-tuning.',
   'Experience with C#/.NET or SQL Server.']))

job('job-qa', 'check-circle',
 dict(slug='ky-su-kiem-thu-qa-qc', title='Kỹ sư kiểm thử phần mềm (QA/QC)', dept='Kỹ thuật phần mềm',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 1 năm, SALVI',
  summary='Bảo đảm chất lượng cho các phần mềm quản trị doanh nghiệp – nơi một lỗi tính lương hay phân quyền có thể ảnh hưởng hàng nghìn người dùng.',
  desc=['Phân tích yêu cầu, viết test plan, test case cho các module nghiệp vụ.',
   'Thực hiện kiểm thử chức năng, hồi quy, tích hợp và kiểm thử API.',
   'Kiểm tra kỹ các nghiệp vụ nhạy cảm: công thức lương, bảo hiểm – thuế, phân quyền, phê duyệt.',
   'Ghi nhận, theo dõi lỗi và phối hợp với lập trình viên đến khi xử lý xong.',
   'Xây dựng và duy trì bộ kiểm thử tự động cho các luồng chính.'],
  req=['Từ 1 năm kinh nghiệm kiểm thử phần mềm web hoặc mobile.',
   'Nắm vững quy trình và kỹ thuật thiết kế test case.',
   'Biết sử dụng công cụ quản lý lỗi (Jira hoặc tương đương) và kiểm thử API (Postman).',
   'Biết viết câu lệnh SQL cơ bản để kiểm tra dữ liệu.',
   'Cẩn thận, tỉ mỉ, có khả năng trình bày lỗi rõ ràng.'],
  plus=['Có kinh nghiệm kiểm thử tự động với Playwright, Selenium hoặc Cypress.',
   'Hiểu nghiệp vụ nhân sự – tiền lương, kế toán hoặc ERP.',
   'Có chứng chỉ ISTQB.']),
 dict(slug='qa-qc-engineer', title='Software QA/QC Engineer', dept='Software Engineering',
  tags='Full-time, Ho Chi Minh City, 1+ year of experience, SALEN',
  summary='Ensure the quality of enterprise management software, where a single payroll or permission bug can affect thousands of users.',
  desc=['Analyse requirements and write test plans and test cases for business modules.',
   'Run functional, regression, integration and API testing.',
   'Check sensitive business logic carefully: payroll formulas, insurance and tax, permissions, approvals.',
   'Log and track defects and work with developers until they are resolved.',
   'Build and maintain automated tests for the main user flows.'],
  req=['1+ year of experience testing web or mobile software.',
   'Solid knowledge of testing processes and test design techniques.',
   'Experience with a defect tracker (Jira or similar) and API testing (Postman).',
   'Able to write basic SQL to verify data.',
   'Careful, detail-oriented and able to report defects clearly.'],
  plus=['Test automation experience with Playwright, Selenium or Cypress.',
   'Understanding of HR and payroll, accounting or ERP processes.',
   'ISTQB certification.']))

job('job-ba', 'clipboard-list',
 dict(slug='chuyen-vien-phan-tich-nghiep-vu-ba', title='Chuyên viên phân tích nghiệp vụ (Business Analyst – ERP)', dept='Sản phẩm & Nghiệp vụ',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 2 năm, SALVI',
  summary='Cầu nối giữa doanh nghiệp và đội kỹ thuật: khảo sát quy trình, phân tích yêu cầu và thiết kế giải pháp cho các dự án ERP và phần mềm theo yêu cầu.',
  desc=['Khảo sát hiện trạng, quy trình và dữ liệu của khách hàng; xác định vấn đề và mục tiêu.',
   'Phân tích, viết tài liệu yêu cầu (BRD/SRS), user story, quy trình nghiệp vụ (BPMN) và wireframe.',
   'Phối hợp với đội phát triển trong quá trình xây dựng; làm rõ yêu cầu và nghiệm thu chức năng.',
   'Quản lý thay đổi yêu cầu trong dự án, đánh giá ảnh hưởng đến phạm vi và tiến độ.',
   'Tham gia đào tạo người dùng và hỗ trợ khách hàng vận hành sau triển khai.'],
  req=['Tốt nghiệp Đại học chuyên ngành CNTT, Hệ thống thông tin quản lý, Kinh tế hoặc tương đương.',
   'Từ 2 năm kinh nghiệm BA cho dự án phần mềm, ưu tiên ERP/HRM/CRM.',
   'Hiểu biết về một hoặc nhiều nghiệp vụ: nhân sự – tiền lương, kế toán, bán hàng, kho, xây dựng, bất động sản.',
   'Kỹ năng phỏng vấn, trình bày và viết tài liệu tốt.',
   'Biết sử dụng công cụ vẽ quy trình và wireframe (Draw.io, Figma hoặc tương đương).'],
  plus=['Biết SQL để phân tích dữ liệu.',
   'Có kinh nghiệm triển khai ERP tại doanh nghiệp xây dựng hoặc bất động sản.',
   'Có chứng chỉ BA (ECBA, CCBA) hoặc kiến thức quản lý dự án.']),
 dict(slug='business-analyst-erp', title='Business Analyst (ERP)', dept='Product & Business Analysis',
  tags='Full-time, Ho Chi Minh City, 2+ years of experience, SALEN',
  summary='The bridge between businesses and engineers: study processes, analyse requirements and design solutions for ERP and custom software projects.',
  desc=['Study customers’ current processes and data; identify problems and goals.',
   'Write requirement documents (BRD/SRS), user stories, business process models (BPMN) and wireframes.',
   'Work with the development team during the build; clarify requirements and accept features.',
   'Manage requirement changes and assess their impact on scope and schedule.',
   'Take part in user training and support customers after go-live.'],
  req=['University degree in IT, Management Information Systems, Economics or equivalent.',
   '2+ years as a BA on software projects, ideally ERP, HRM or CRM.',
   'Knowledge of one or more domains: HR and payroll, accounting, sales, inventory, construction, real estate.',
   'Strong interviewing, presentation and writing skills.',
   'Comfortable with process and wireframing tools (Draw.io, Figma or similar).'],
  plus=['SQL for data analysis.',
   'Experience implementing ERP in construction or real estate companies.',
   'BA certification (ECBA, CCBA) or project management knowledge.']))

job('job-erp-consultant', 'building-2',
 dict(slug='chuyen-vien-tu-van-trien-khai-erp', title='Chuyên viên tư vấn triển khai ERP (Xây dựng – Bất động sản)', dept='Tư vấn & Triển khai',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 2 năm, Có đi công tác, SALVI',
  summary='Triển khai ConBase và LandBase cho doanh nghiệp xây dựng, bất động sản: từ khảo sát, cấu hình hệ thống, chuyển đổi dữ liệu đến đào tạo và vận hành.',
  desc=['Khảo sát quy trình dự toán, thi công, vật tư, hợp đồng, bán hàng – giỏ hàng – booking tại doanh nghiệp khách hàng.',
   'Lập kế hoạch triển khai, cấu hình hệ thống theo quy trình của khách hàng.',
   'Chuẩn hóa và chuyển đổi dữ liệu ban đầu (danh mục, dự án, hợp đồng, công nợ…).',
   'Đào tạo người dùng theo vai trò, hỗ trợ chạy song song và nghiệm thu.',
   'Ghi nhận yêu cầu phát sinh, phối hợp với BA và đội phát triển để xử lý.'],
  req=['Tốt nghiệp Đại học chuyên ngành Kinh tế xây dựng, Quản lý dự án, Kế toán, CNTT hoặc tương đương.',
   'Từ 2 năm kinh nghiệm triển khai ERP hoặc làm việc trong doanh nghiệp xây dựng/bất động sản.',
   'Hiểu quy trình quản lý dự án xây dựng hoặc kinh doanh bất động sản.',
   'Kỹ năng giao tiếp, đào tạo và xử lý tình huống tốt.',
   'Sẵn sàng đi công tác theo dự án.'],
  plus=['Đã triển khai phần mềm quản lý dự án, ERP xây dựng hoặc CRM bất động sản.',
   'Sử dụng tốt Excel; biết SQL là lợi thế.']),
 dict(slug='erp-implementation-consultant', title='ERP Implementation Consultant (Construction & Real Estate)', dept='Consulting & Implementation',
  tags='Full-time, Ho Chi Minh City, 2+ years of experience, Business travel, SALEN',
  summary='Implement ConBase and LandBase for construction and real estate companies, from discovery and configuration to data migration, training and go-live.',
  desc=['Study estimating, site execution, materials, contracts, sales inventory and booking processes at customer companies.',
   'Plan implementations and configure the system around each customer’s processes.',
   'Clean and migrate initial data (master data, projects, contracts, receivables…).',
   'Train users by role, support parallel runs and acceptance.',
   'Capture new requirements and work with BAs and developers to resolve them.'],
  req=['University degree in Construction Economics, Project Management, Accounting, IT or equivalent.',
   '2+ years implementing ERP or working in a construction or real estate company.',
   'Understanding of construction project management or real estate sales processes.',
   'Strong communication, training and problem-solving skills.',
   'Willing to travel for projects.'],
  plus=['Has implemented project management software, construction ERP or real estate CRM.',
   'Strong Excel skills; SQL is a plus.']))

job('job-hronline-consultant', 'users',
 dict(slug='chuyen-vien-trien-khai-phan-mem-nhan-su-hronline', title='Chuyên viên triển khai phần mềm nhân sự HrOnline', dept='Tư vấn & Triển khai',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 1 năm, SALVI',
  summary='Đồng hành cùng khách hàng đưa HrOnline vào vận hành: cấu hình chấm công, ca làm việc, công thức lương, bảo hiểm – thuế và đào tạo người dùng.',
  desc=['Khảo sát quy trình nhân sự – chấm công – tiền lương của khách hàng.',
   'Cấu hình HrOnline: cơ cấu tổ chức, ca làm việc, quy định chấm công, công thức lương, phụ cấp, bảo hiểm và thuế TNCN.',
   'Hỗ trợ khách hàng chuyển đổi dữ liệu nhân sự và kết nối máy chấm công.',
   'Đào tạo phòng nhân sự, quản lý và người lao động sử dụng hệ thống (web và ứng dụng di động).',
   'Theo dõi kỳ lương đầu tiên, hỗ trợ xử lý vướng mắc và ghi nhận góp ý cải tiến sản phẩm.'],
  req=['Tốt nghiệp Cao đẳng/Đại học chuyên ngành Quản trị nhân lực, Kế toán, Kinh tế, CNTT hoặc tương đương.',
   'Từ 1 năm kinh nghiệm làm C&B, hành chính – nhân sự hoặc triển khai phần mềm.',
   'Hiểu quy định về tiền lương, bảo hiểm xã hội, thuế TNCN và Luật Lao động.',
   'Sử dụng Excel thành thạo.',
   'Giao tiếp tốt, kiên nhẫn, có tinh thần hỗ trợ khách hàng.'],
  plus=['Đã triển khai hoặc sử dụng phần mềm HRM, chấm công, tính lương.',
   'Có kinh nghiệm đào tạo người dùng.']),
 dict(slug='hronline-hr-software-implementation-specialist', title='HrOnline HR Software Implementation Specialist', dept='Consulting & Implementation',
  tags='Full-time, Ho Chi Minh City, 1+ year of experience, SALEN',
  summary='Help customers put HrOnline to work: configure attendance, shifts, payroll formulas, insurance and tax, and train users.',
  desc=['Study customers’ HR, attendance and payroll processes.',
   'Configure HrOnline: organisation structure, shifts, attendance rules, payroll formulas, allowances, insurance and personal income tax.',
   'Help customers migrate HR data and connect time-attendance devices.',
   'Train HR teams, managers and employees on the system (web and mobile app).',
   'Follow the first payroll cycle, resolve issues and collect product feedback.'],
  req=['College or university degree in Human Resource Management, Accounting, Economics, IT or equivalent.',
   '1+ year of experience in C&B, HR administration or software implementation.',
   'Understanding of Vietnamese payroll, social insurance, personal income tax and labour regulations.',
   'Strong Excel skills.',
   'Good communication, patience and a customer-support mindset.'],
  plus=['Has implemented or used HRM, attendance or payroll software.',
   'Experience training users.']))

job('job-sales', 'handshake',
 dict(slug='chuyen-vien-kinh-doanh-giai-phap-phan-mem', title='Chuyên viên kinh doanh giải pháp phần mềm doanh nghiệp (B2B)', dept='Kinh doanh',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Kinh nghiệm từ 1 năm, SALVI',
  summary='Tư vấn cho doanh nghiệp các giải pháp HrOnline, ConBase, LandBase, CrmLogistics, ERP và AI Automation phù hợp với bài toán vận hành của họ.',
  desc=['Tìm kiếm và phát triển khách hàng doanh nghiệp từ nhiều nguồn: website, hội thảo, giới thiệu, chủ động tiếp cận.',
   'Tìm hiểu nhu cầu, tư vấn giải pháp và phối hợp với đội tư vấn tổ chức demo theo quy trình thực tế của khách hàng.',
   'Lập báo giá, đề xuất giải pháp, đàm phán và ký kết hợp đồng.',
   'Quản lý cơ hội bán hàng trên CRM, theo dõi và chăm sóc khách hàng sau bán.',
   'Ghi nhận phản hồi thị trường để đóng góp cho sản phẩm.'],
  req=['Tốt nghiệp Cao đẳng/Đại học các chuyên ngành Kinh tế, Quản trị kinh doanh, CNTT hoặc liên quan.',
   'Từ 1 năm kinh nghiệm kinh doanh B2B, ưu tiên lĩnh vực phần mềm, giải pháp công nghệ.',
   'Kỹ năng giao tiếp, thuyết trình và đàm phán tốt.',
   'Chủ động, có mục tiêu và chịu được áp lực doanh số.',
   'Hiểu biết cơ bản về quản trị doanh nghiệp (nhân sự, bán hàng, dự án) là lợi thế.'],
  plus=['Đã bán phần mềm ERP, HRM, CRM hoặc SaaS.',
   'Có mạng lưới khách hàng doanh nghiệp.']),
 dict(slug='b2b-enterprise-software-sales-executive', title='B2B Enterprise Software Sales Executive', dept='Sales',
  tags='Full-time, Ho Chi Minh City, 1+ year of experience, SALEN',
  summary='Advise organizations on HrOnline, ConBase, LandBase, CrmLogistics, ERP and AI automation solutions that fit their operational challenges.',
  desc=['Find and develop business customers from many channels: website, events, referrals and outbound outreach.',
   'Understand needs, advise on solutions and work with consultants to run demos based on the customer’s real processes.',
   'Prepare quotations and proposals, negotiate and close contracts.',
   'Manage opportunities in the CRM and look after customers after the sale.',
   'Share market feedback to help shape the products.'],
  req=['College or university degree in Economics, Business Administration, IT or a related field.',
   '1+ year of B2B sales experience, ideally in software or technology solutions.',
   'Strong communication, presentation and negotiation skills.',
   'Proactive, target-driven and comfortable with sales targets.',
   'Basic understanding of business management (HR, sales, projects) is a plus.'],
  plus=['Has sold ERP, HRM, CRM or SaaS products.',
   'An existing network of business customers.']))

job('job-customer-success', 'life-buoy',
 dict(slug='chuyen-vien-cham-soc-va-ho-tro-khach-hang', title='Chuyên viên chăm sóc và hỗ trợ khách hàng (Customer Success)', dept='Chăm sóc khách hàng',
  tags='Toàn thời gian, TP. Hồ Chí Minh, Không yêu cầu kinh nghiệm, SALVI',
  summary='Giúp khách hàng sử dụng hiệu quả HrOnline và các nền tảng của xFlow AI sau triển khai: giải đáp, hướng dẫn và theo dõi mức độ sử dụng.',
  desc=['Tiếp nhận và giải đáp yêu cầu của khách hàng qua điện thoại, email, Zalo và hệ thống hỗ trợ.',
   'Hướng dẫn người dùng thao tác trên phần mềm web và ứng dụng di động.',
   'Phân loại sự cố, chuyển cho bộ phận kỹ thuật và theo dõi đến khi xử lý xong.',
   'Chủ động liên hệ định kỳ để nắm mức độ sử dụng và nhu cầu mới của khách hàng.',
   'Xây dựng tài liệu hướng dẫn, câu hỏi thường gặp và video hướng dẫn.'],
  req=['Tốt nghiệp Cao đẳng/Đại học các chuyên ngành liên quan; chấp nhận ứng viên mới tốt nghiệp.',
   'Giao tiếp rõ ràng, kiên nhẫn, thái độ tích cực.',
   'Sử dụng thành thạo máy tính, Excel và các công cụ văn phòng.',
   'Có khả năng học nhanh nghiệp vụ và sản phẩm phần mềm.'],
  plus=['Có kinh nghiệm hỗ trợ khách hàng cho sản phẩm phần mềm.',
   'Hiểu nghiệp vụ nhân sự – chấm công – tiền lương.']),
 dict(slug='customer-success-support-specialist', title='Customer Success and Support Specialist', dept='Customer Success',
  tags='Full-time, Ho Chi Minh City, No experience required, SALEN',
  summary='Help customers get the most out of HrOnline and other xFlow AI platforms after go-live: answer questions, guide users and track adoption.',
  desc=['Receive and answer customer requests by phone, email, Zalo and the support system.',
   'Guide users through the web software and the mobile app.',
   'Triage issues, escalate to the technical team and follow up until they are resolved.',
   'Check in with customers regularly to understand adoption and new needs.',
   'Create user guides, FAQs and tutorial videos.'],
  req=['College or university degree in a related field; recent graduates are welcome.',
   'Clear communication, patience and a positive attitude.',
   'Comfortable with computers, Excel and office tools.',
   'Able to learn business processes and software products quickly.'],
  plus=['Customer support experience for a software product.',
   'Understanding of HR, attendance and payroll processes.']))

assert len(J) == 10

# Monthly gross salary ranges (million VND), set from Ho Chi Minh City market levels for each role and experience level.
SALARY = {'job-backend-dotnet': (30, 45), 'job-frontend-react': (20, 32), 'job-mobile': (20, 32), 'job-ai-engineer': (30, 50), 'job-qa': (12, 20), 'job-ba': (20, 30), 'job-erp-consultant': (18, 28), 'job-hronline-consultant': (12, 18), 'job-sales': (10, 15), 'job-customer-success': (9, 13)}
def salary_tag(key, lang):
    lo, hi = SALARY[key]
    if key == 'job-sales':
        return f'Lương cứng {lo}–{hi} triệu + hoa hồng' if lang == 'vi' else f'Base VND {lo}–{hi} million + commission'
    return f'Lương {lo}–{hi} triệu (gross)' if lang == 'vi' else f'VND {lo}–{hi} million gross'

def benefits(key, lang):
    lo, hi = SALARY[key]
    vi = lang == 'vi'
    if key == 'job-sales':
        pay = (f'Lương cứng {lo}–{hi} triệu đồng/tháng (gross) cộng hoa hồng theo doanh số, không giới hạn thu nhập.' if vi
               else f'Base salary of VND {lo}–{hi} million per month (gross) plus uncapped sales commission.')
    else:
        pay = (f'Mức lương {lo}–{hi} triệu đồng/tháng (gross), thỏa thuận theo năng lực và kinh nghiệm.' if vi
               else f'Salary of VND {lo}–{hi} million per month (gross), based on capability and experience.')
    out = [pay] + (BEN_VI if vi else BEN_EN)
    if key == 'job-erp-consultant':
        out.insert(3, 'Phụ cấp công tác phí theo chính sách công ty.' if vi else 'Travel allowance under company policy.')
    return out

WORK_VI = ['Địa điểm: TP. Hồ Chí Minh.', 'Thời gian: Thứ Hai – Thứ Sáu, 8:30 – 17:30 (nghỉ trưa 1 tiếng).', 'Thử việc 2 tháng, hưởng 100% lương.']
WORK_EN = ['Location: Ho Chi Minh City.', 'Hours: Monday to Friday, 8:30 am – 5:30 pm (1-hour lunch break).', '2-month probation at 100% salary.']
H = dict(vi=('Mô tả công việc','Yêu cầu','Ưu tiên','Quyền lợi','Cách ứng tuyển'),
         en=('What you will do','What we are looking for','Nice to have','What we offer','How to apply'))
def body(lang, d, key):
    h = H[lang]
    intro = d['summary']
    parts = [f'## {h[0]}'] + [f'- {x}' for x in d['desc']] + ['', f'## {h[1]}'] + [f'- {x}' for x in d['req']]
    parts += ['', f'## {h[2]}'] + [f'- {x}' for x in d['plus']]
    parts += ['', f'## {h[3]}'] + [f'- {x}' for x in benefits(key, lang)]
    parts += ['', '## Thời gian và địa điểm làm việc' if lang == 'vi' else '## Working hours and location'] + [f'- {x}' for x in (WORK_VI if lang == 'vi' else WORK_EN)]
    parts += ['', f'## {h[4]}', APPLY_VI if lang == 'vi' else APPLY_EN]
    return '\n'.join(parts) + '\n'

items = []
for i, (key, icon, vi, en) in enumerate(J, 1):
    it = {'type': 'job', 'key': key, 'sort': i, 'icon': icon, 'date': '2026-12-18'}
    for lang, d in (('vi', vi), ('en', en)):
        seo = f"Tuyển dụng {d['title']} tại xFlow AI" if lang == 'vi' else f"{d['title']} – Careers at xFlow AI"
        it[lang] = {'slug': d['slug'], 'title': d['title'], 'subtitle': d['dept'], 'summary': d['summary'], 'tags': d['tags'].replace('SALVI' if lang == 'vi' else 'SALEN', salary_tag(key, lang)),
                    'seoTitle': seo, 'body': body(lang, d, key), 'sections': []}
    items.append(it)

class D(yaml.SafeDumper): pass
def str_rep(dumper, s):
    return dumper.represent_scalar('tag:yaml.org,2002:str', s, style='|' if '\n' in s else None)
D.add_representer(str, str_rep)
import os
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'XFlow.Api', 'Seed', 'content', '10-jobs.yaml')
with open(out, 'w') as f:
    f.write('# Job openings (type: job) – /vi/tuyen-dung/{slug}, /en/careers/{slug}\n')
    yaml.dump(items, f, Dumper=D, allow_unicode=True, sort_keys=False, width=1000)
# sanity
import re
VI = re.compile('[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]', re.I)
for it in items:
    t = json.dumps(it['en'], ensure_ascii=False)
    assert not VI.search(t), (it['key'], VI.search(t).group())
print('ok', len(items))
