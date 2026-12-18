import type { AdminLang } from './ui'

type Dict = Record<string, [string, string]>
const pick = (d: Dict, k: string | null | undefined, lang: AdminLang) => (k && d[k] ? d[k][lang === 'vi' ? 0 : 1] : k ?? '—')

export const LEAD_TYPES: Dict = {
  consultation: ['Tư vấn giải pháp', 'Consultation'],
  demo: ['Đặt lịch Demo', 'Demo request'],
  quote: ['Yêu cầu báo giá', 'Quote request'],
  erp_consulting: ['Tư vấn ERP', 'ERP consulting'],
  ai_consulting: ['Tư vấn AI', 'AI consulting'],
  custom_software: ['Thiết kế phần mềm', 'Custom software'],
  contact: ['Liên hệ', 'Contact'],
  career: ['Ứng tuyển', 'Job application'],
}
export const LEAD_STATUSES: Dict = {
  new: ['Mới', 'New'],
  contacted: ['Đã liên hệ', 'Contacted'],
  qualified: ['Đủ điều kiện', 'Qualified'],
  proposal: ['Đã gửi đề xuất', 'Proposal'],
  won: ['Thành công', 'Won'],
  lost: ['Không thành công', 'Lost'],
  spam: ['Spam', 'Spam'],
}
export const DEMO_STATUSES: Dict = {
  requested: ['Chờ xác nhận', 'Requested'],
  confirmed: ['Đã xác nhận', 'Confirmed'],
  completed: ['Đã demo', 'Completed'],
  cancelled: ['Đã hủy', 'Cancelled'],
  no_show: ['Không tham dự', 'No show'],
}
export const CONTENT_STATUSES: Dict = {
  draft: ['Bản nháp', 'Draft'],
  published: ['Đã xuất bản', 'Published'],
  scheduled: ['Hẹn giờ', 'Scheduled'],
}
export const PRODUCTS: Record<string, string> = { hronline: 'HrOnline', conbase: 'ConBase', landbase: 'LandBase', crmlogistics: 'CrmLogistics' }
export const INDUSTRIES: Dict = {
  construction: ['Xây dựng', 'Construction'],
  'real-estate': ['Bất động sản', 'Real estate'],
  manufacturing: ['Sản xuất', 'Manufacturing'],
  logistics: ['Logistics', 'Logistics'],
  retail: ['Bán lẻ & Phân phối', 'Retail & distribution'],
  education: ['Giáo dục', 'Education'],
  healthcare: ['Y tế', 'Healthcare'],
  hospitality: ['Nhà hàng – Khách sạn', 'Hospitality'],
  'professional-services': ['Dịch vụ chuyên nghiệp', 'Professional services'],
  'multi-industry': ['Tập đoàn đa ngành', 'Multi-industry group'],
  other: ['Khác', 'Other'],
}
export const SLOTS: Dict = { morning: ['Buổi sáng', 'Morning'], afternoon: ['Buổi chiều', 'Afternoon'], evening: ['Ngoài giờ', 'After hours'] }
export const ACTIVITY: Dict = {
  note: ['Ghi chú', 'Note'],
  call: ['Cuộc gọi', 'Call'],
  email: ['Email', 'Email'],
  meeting: ['Cuộc họp', 'Meeting'],
  status_change: ['Đổi trạng thái', 'Status change'],
  assignment: ['Phân công', 'Assignment'],
  system: ['Hệ thống', 'System'],
}
export const CONTENT_KINDS: Record<string, { type: string; postKind?: string; vi: string; en: string }> = {
  page: { type: 'page', vi: 'Trang', en: 'Pages' },
  product: { type: 'product', vi: 'Sản phẩm', en: 'Products' },
  solution: { type: 'solution', vi: 'Giải pháp', en: 'Solutions' },
  industry: { type: 'industry', vi: 'Ngành nghề', en: 'Industries' },
  project: { type: 'project', vi: 'Dự án', en: 'Projects' },
  job: { type: 'job', vi: 'Vị trí tuyển dụng', en: 'Job openings' },
  knowledge: { type: 'post', postKind: 'knowledge', vi: 'Bài viết kiến thức', en: 'Insights' },
  news: { type: 'post', postKind: 'news', vi: 'Tin tức', en: 'News' },
}
export const PERMISSIONS: Dict = {
  'content.view': ['Xem nội dung', 'View content'],
  'content.edit': ['Soạn/sửa nội dung (bản nháp)', 'Edit content (drafts)'],
  'content.publish': ['Xuất bản / hẹn giờ', 'Publish / schedule'],
  'content.delete': ['Xóa nội dung', 'Delete content'],
  'media.manage': ['Quản lý media', 'Manage media'],
  'menus.manage': ['Quản lý menu', 'Manage menus'],
  'leads.view': ['Xem lead', 'View leads'],
  'leads.manage': ['Xử lý lead, xuất file', 'Manage & export leads'],
  'users.manage': ['Quản lý người dùng', 'Manage users'],
  'roles.manage': ['Quản lý phân quyền', 'Manage roles'],
  'settings.manage': ['Cấu hình website', 'Website settings'],
  'seo.manage': ['Cấu hình SEO', 'SEO settings'],
  'languages.manage': ['Quản lý ngôn ngữ', 'Manage languages'],
  'audit.view': ['Xem nhật ký hệ thống', 'View audit log'],
}

export const label = (d: Dict, k: string | null | undefined, lang: AdminLang) => pick(d, k, lang)
