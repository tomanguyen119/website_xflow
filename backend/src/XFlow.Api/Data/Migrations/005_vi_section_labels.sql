-- Generic section labels on Vietnamese pages were in English (CONTACT, INSIGHTS, CORE VALUES, ...).
-- Product/brand taglines (ENTERPRISE AI PLATFORM, HR MANAGEMENT PLATFORM, ...) stay in English on purpose.
-- Only untouched seed values are replaced; labels edited in the CMS are left alone.
-- Labels with '&' appear both raw and JSON-escaped (\u0026) depending on how the row was saved: both are handled.
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"ABOUT XFLOW AI"', N'"eyebrow":"VỀ XFLOW AI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"ABOUT XFLOW AI"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"AI & AUTOMATION SOLUTIONS"', N'"eyebrow":"GIẢI PHÁP AI & TỰ ĐỘNG HÓA"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"AI & AUTOMATION SOLUTIONS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"AI \u0026 AUTOMATION SOLUTIONS"', N'"eyebrow":"GIẢI PHÁP AI & TỰ ĐỘNG HÓA"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"AI \u0026 AUTOMATION SOLUTIONS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"AI & AUTOMATION"', N'"eyebrow":"AI & TỰ ĐỘNG HÓA"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"AI & AUTOMATION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"AI \u0026 AUTOMATION"', N'"eyebrow":"AI & TỰ ĐỘNG HÓA"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"AI \u0026 AUTOMATION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"CASE STUDIES"', N'"eyebrow":"DỰ ÁN TIÊU BIỂU"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"CASE STUDIES"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"CONSULTATION"', N'"eyebrow":"ĐĂNG KÝ TƯ VẤN"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"CONSULTATION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"CONTACT"', N'"eyebrow":"LIÊN HỆ"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"CONTACT"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"CORE VALUES"', N'"eyebrow":"GIÁ TRỊ CỐT LÕI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"CORE VALUES"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"CUSTOM ENTERPRISE SOFTWARE DEVELOPMENT"', N'"eyebrow":"PHẦN MỀM THIẾT KẾ THEO YÊU CẦU"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"CUSTOM ENTERPRISE SOFTWARE DEVELOPMENT"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"DEVELOPMENT PHILOSOPHY"', N'"eyebrow":"TRIẾT LÝ PHÁT TRIỂN"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"DEVELOPMENT PHILOSOPHY"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"DIGITAL TRANSFORMATION"', N'"eyebrow":"CHUYỂN ĐỔI SỐ"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"DIGITAL TRANSFORMATION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"ENTERPRISE ERP"', N'"eyebrow":"ERP DOANH NGHIỆP"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"ENTERPRISE ERP"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"ENTERPRISE SOLUTIONS"', N'"eyebrow":"GIẢI PHÁP DOANH NGHIỆP"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"ENTERPRISE SOLUTIONS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"INDUSTRY SOLUTIONS"', N'"eyebrow":"GIẢI PHÁP THEO NGÀNH"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"INDUSTRY SOLUTIONS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"INSIGHTS"', N'"eyebrow":"KIẾN THỨC CÔNG NGHỆ"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"INSIGHTS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"LEADERSHIP"', N'"eyebrow":"BAN LÃNH ĐẠO"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"LEADERSHIP"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"LEGAL"', N'"eyebrow":"PHÁP LÝ"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"LEGAL"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"NEWS"', N'"eyebrow":"TIN TỨC"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"NEWS"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"PROJECTS & DELIVERY"', N'"eyebrow":"DỰ ÁN & TRIỂN KHAI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"PROJECTS & DELIVERY"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"PROJECTS \u0026 DELIVERY"', N'"eyebrow":"DỰ ÁN & TRIỂN KHAI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"PROJECTS \u0026 DELIVERY"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"TECHNOLOGY CAPABILITIES"', N'"eyebrow":"NĂNG LỰC CÔNG NGHỆ"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"TECHNOLOGY CAPABILITIES"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"VISION & MISSION"', N'"eyebrow":"TẦM NHÌN & SỨ MỆNH"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"VISION & MISSION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"VISION \u0026 MISSION"', N'"eyebrow":"TẦM NHÌN & SỨ MỆNH"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"VISION \u0026 MISSION"%';
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"XFLOW AI ECOSYSTEM"', N'"eyebrow":"HỆ SINH THÁI XFLOW AI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"XFLOW AI ECOSYSTEM"%';
-- 004 only matched the raw '&' form of this industry label.
UPDATE ContentTranslations SET Sections = REPLACE(Sections, N'"eyebrow":"RETAIL \u0026 DISTRIBUTION"', N'"eyebrow":"BÁN LẺ & PHÂN PHỐI"') WHERE Lang = 'vi' AND Sections LIKE N'%"eyebrow":"RETAIL \u0026 DISTRIBUTION"%';
