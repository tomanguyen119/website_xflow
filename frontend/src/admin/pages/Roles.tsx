import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock } from 'lucide-react'
import { api } from '../../lib/api'
import { useAdminLang, useL, PageHeader, Loading, Btn, useToast, useErrorText } from '../ui'
import { PERMISSIONS, label } from '../labels'
import { useCan } from '../AdminApp'

interface Role { roleKey: string; nameVi: string; nameEn: string; isSystem: boolean; users: number; permissions: string[]; locked: boolean }

export default function Roles() {
  const L = useL()
  const { lang } = useAdminLang()
  const can = useCan()
  const editable = can('roles.manage')
  const qc = useQueryClient()
  const toast = useToast()
  const errText = useErrorText()
  const q = useQuery({ queryKey: ['roles'], queryFn: () => api<{ permissions: string[]; roles: Role[] }>('/api/admin/roles') })
  const [roles, setRoles] = useState<Role[]>([])
  const [dirty, setDirty] = useState<Set<string>>(new Set())
  useEffect(() => {
    if (q.data) {
      setRoles(structuredClone(q.data.roles))
      setDirty(new Set())
    }
  }, [q.data])
  if (!q.data) return <Loading />

  const toggle = (rk: string, p: string) => {
    setRoles((rs) => rs.map((r) => (r.roleKey !== rk ? r : { ...r, permissions: r.permissions.includes(p) ? r.permissions.filter((x) => x !== p) : [...r.permissions, p] })))
    setDirty((d) => new Set(d).add(rk))
  }
  async function save() {
    try {
      for (const rk of dirty) {
        const r = roles.find((x) => x.roleKey === rk)!
        await api(`/api/admin/roles/${rk}`, { method: 'PUT', json: { permissions: r.permissions } })
      }
      toast('ok', L('Đã lưu phân quyền.', 'Permissions saved.'))
      qc.invalidateQueries({ queryKey: ['roles'] })
    } catch (e) {
      toast('error', errText(e))
    }
  }
  return (
    <>
      <PageHeader
        title={L('Vai trò & phân quyền', 'Roles & permissions')}
        subtitle={L('Phân quyền được kiểm tra ở máy chủ cho từng API, không chỉ ẩn trên giao diện.', 'Permissions are enforced server-side on every API, not just hidden in the UI.')}
        actions={editable && <Btn onClick={save} disabled={!dirty.size}>{L('Lưu thay đổi', 'Save changes')}</Btn>}
      />
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-line">
        <table className="min-w-full text-sm">
          <thead className="bg-surface">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-ink-muted">{L('Quyền', 'Permission')}</th>
              {roles.map((r) => (
                <th key={r.roleKey} className="px-3 py-3 text-center text-xs font-semibold text-ink">
                  {lang === 'vi' ? r.nameVi : r.nameEn}
                  <span className="block font-normal text-ink-faint">{r.users} {L('người', 'users')}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {q.data.permissions.map((p) => (
              <tr key={p}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-ink">{label(PERMISSIONS, p, lang)}</p>
                  <code className="text-[11px] text-ink-faint">{p}</code>
                </td>
                {roles.map((r) => (
                  <td key={r.roleKey} className="px-3 py-2.5 text-center">
                    {r.locked ? (
                      <Lock className="mx-auto h-4 w-4 text-emerald-600" aria-label="always" />
                    ) : (
                      <input type="checkbox" className="h-4 w-4 rounded border-line text-cobalt focus:ring-cyan" checked={r.permissions.includes(p)} disabled={!editable} onChange={() => toggle(r.roleKey, p)} aria-label={`${r.roleKey} ${p}`} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
