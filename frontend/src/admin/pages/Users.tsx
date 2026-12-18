import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil } from 'lucide-react'
import { api, ApiError } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Btn, Badge, Table, Modal, Field, Input, Select, Check, useToast, useErrorText, fmtDateTime } from '../ui'

interface UserRow { id?: number; email: string; fullName: string; roleKey: string; isActive: boolean; lastLoginAt?: string; lockoutEnd?: string; preferredLang?: string; password?: string }
interface RoleRow { roleKey: string; nameVi: string; nameEn: string }

export default function UsersPage() {
  const L = useL()
  const { lang } = useAdminLang()
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<UserRow[]>('/api/admin/users') })
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api<{ roles: RoleRow[] }>('/api/admin/roles') })
  const [edit, setEdit] = useState<UserRow | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const roleName = (k: string) => {
    const r = roles.data?.roles.find((x) => x.roleKey === k)
    return r ? (lang === 'vi' ? r.nameVi : r.nameEn) : k
  }
  async function save() {
    if (!edit) return
    setErrors({})
    try {
      await api(edit.id ? `/api/admin/users/${edit.id}` : '/api/admin/users', { method: edit.id ? 'PUT' : 'POST', json: edit })
      setEdit(null)
      qc.invalidateQueries({ queryKey: ['users'] })
      toast('ok', L('Đã lưu người dùng.', 'User saved.'))
    } catch (e) {
      if (e instanceof ApiError && e.data?.fields) setErrors(e.data.fields)
      toast('error', errText(e))
    }
  }
  const pwErr = errors.password && L('Tối thiểu 10 ký tự, có chữ hoa, chữ thường và chữ số.', 'At least 10 characters with upper, lower case and a digit.')
  return (
    <>
      <PageHeader
        title={L('Người dùng', 'Users')}
        subtitle={L('Mật khẩu được băm (PBKDF2). Tài khoản bị khóa 15 phút sau 5 lần đăng nhập sai.', 'Passwords are hashed (PBKDF2). Accounts lock for 15 minutes after 5 failed sign-ins.')}
        actions={<Btn onClick={() => { setErrors({}); setEdit({ email: '', fullName: '', roleKey: 'content_editor', isActive: true, preferredLang: 'vi' }) }}><Plus className="h-4 w-4" /> {L('Thêm người dùng', 'Add user')}</Btn>}
      />
      {users.isLoading ? <Loading /> : (
        <Table head={[L('Họ tên', 'Name'), 'Email', L('Vai trò', 'Role'), L('Trạng thái', 'Status'), L('Đăng nhập gần nhất', 'Last sign-in'), '']}>
          {(users.data ?? []).map((u) => (
            <tr key={u.id}>
              <td className="px-4 py-2.5 text-sm font-semibold">{u.fullName}</td>
              <td className="px-4 py-2.5 text-sm text-ink-muted">{u.email}</td>
              <td className="px-4 py-2.5 text-xs">{roleName(u.roleKey)}</td>
              <td className="px-4 py-2.5">{u.isActive ? <Badge tone="published">{L('Hoạt động', 'Active')}</Badge> : <Badge tone="draft">{L('Đã khóa', 'Disabled')}</Badge>}</td>
              <td className="px-4 py-2.5 text-xs text-ink-muted">{fmtDateTime(u.lastLoginAt, lang)}</td>
              <td className="px-4 py-2.5 text-right">
                <button type="button" className="p-1.5 text-ink-faint hover:text-cobalt" onClick={() => { setErrors({}); setEdit({ ...u, password: '' }) }} aria-label={L('Sửa', 'Edit')}><Pencil className="h-4 w-4" /></button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? L('Sửa người dùng', 'Edit user') : L('Thêm người dùng', 'New user')} footer={<><Btn variant="secondary" onClick={() => setEdit(null)}>{L('Hủy', 'Cancel')}</Btn><Btn onClick={save}>{L('Lưu', 'Save')}</Btn></>}>
        {edit && (
          <div className="space-y-4">
            <Field label={L('Họ tên', 'Full name')} error={errors.fullName && L('Bắt buộc', 'Required')}><Input value={edit.fullName} onChange={(e) => setEdit({ ...edit, fullName: e.target.value })} /></Field>
            <Field label="Email" error={errors.email && L('Email không hợp lệ', 'Invalid email')}><Input type="email" autoComplete="off" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={L('Vai trò', 'Role')}>
                <Select value={edit.roleKey} onChange={(e) => setEdit({ ...edit, roleKey: e.target.value })}>
                  {(roles.data?.roles ?? []).map((r) => <option key={r.roleKey} value={r.roleKey}>{lang === 'vi' ? r.nameVi : r.nameEn}</option>)}
                </Select>
              </Field>
              <Field label={L('Ngôn ngữ email', 'Email language')}>
                <Select value={edit.preferredLang ?? 'vi'} onChange={(e) => setEdit({ ...edit, preferredLang: e.target.value })}>
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </Select>
              </Field>
            </div>
            <Field label={edit.id ? L('Mật khẩu mới (để trống nếu không đổi)', 'New password (leave empty to keep)') : L('Mật khẩu', 'Password')} error={pwErr}>
              <Input type="password" autoComplete="new-password" value={edit.password ?? ''} onChange={(e) => setEdit({ ...edit, password: e.target.value })} />
            </Field>
            <Check label={L('Đang hoạt động', 'Active')} checked={edit.isActive} onChange={(v) => setEdit({ ...edit, isActive: v })} />
            {edit.id && <p className="text-xs text-ink-faint">{L('Đổi vai trò, mật khẩu hoặc khóa tài khoản sẽ đăng xuất người dùng khỏi mọi phiên.', 'Changing role, password or status signs the user out of all sessions.')}</p>}
          </div>
        )}
      </Modal>
    </>
  )
}
