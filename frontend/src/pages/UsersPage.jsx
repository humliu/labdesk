import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Check, CircleAlert, KeyRound, Mail, Pencil, Plus, Search, ShieldCheck,
  UserCheck, UsersRound, UserX,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { formatDateTime, initials, roleLabels } from '../utils'

const emptyForm = { username: '', displayName: '', email: '', department: '', roles: ['USER'], enabled: true, newPassword: '' }

export default function UsersPage() {
  const { user: currentUser } = useAuth()
  const { notify } = useToast()
  const [users, setUsers] = useState([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setUsers(await api('/admin/users'))
      setError('')
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const query = keyword.trim().toLowerCase()
    if (!query) return users
    return users.filter((item) => [item.username, item.displayName, item.email, item.department].some((value) => String(value || '').toLowerCase().includes(query)))
  }, [users, keyword])

  const openCreate = () => { setEditing(null); setForm(emptyForm); setModalOpen(true) }
  const openEdit = (item) => { setEditing(item); setForm({ username: item.username, displayName: item.displayName, email: item.email || '', department: item.department || '', roles: item.roles, enabled: item.enabled, newPassword: '' }); setModalOpen(true) }
  const toggleRole = (role) => {
    setForm((previous) => ({ ...previous, roles: previous.roles.includes(role) ? previous.roles.filter((item) => item !== role) : [...previous.roles, role] }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (form.roles.length === 0) {
      notify('请至少为用户分配一个角色', 'error')
      return
    }
    if (!editing && form.newPassword.length < 8) {
      notify('初始密码至少需要 8 位', 'error')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        const body = { displayName: form.displayName, email: form.email || null, department: form.department || null, roles: form.roles, enabled: form.enabled }
        if (form.newPassword) body.newPassword = form.newPassword
        await api(`/admin/users/${editing.id}`, { method: 'PUT', body })
        notify('账号资料与权限已更新')
      } else {
        await api('/admin/users', { method: 'POST', body: { username: form.username, password: form.newPassword, displayName: form.displayName, email: form.email || null, department: form.department || null, roles: form.roles } })
        notify('新账号已创建')
      }
      setModalOpen(false)
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const enabledCount = users.filter((item) => item.enabled).length
  const managerCount = users.filter((item) => item.roles.some((role) => role !== 'USER')).length

  return (
    <div className="users-page">
      <section className="users-overview">
        <div><span className="overview-icon teal"><UsersRound size={21} /></span><div><strong>{users.length}</strong><small>平台账号总数</small></div></div>
        <div><span className="overview-icon blue"><UserCheck size={21} /></span><div><strong>{enabledCount}</strong><small>当前启用账号</small></div></div>
        <div><span className="overview-icon violet"><ShieldCheck size={21} /></span><div><strong>{managerCount}</strong><small>管理类角色账号</small></div></div>
        <button className="primary-button" onClick={openCreate}><Plus size={18} />创建账号</button>
      </section>

      <section className="toolbar table-toolbar"><div className="search-box compact-search"><Search size={17} /><input aria-label="搜索用户" placeholder="搜索姓名、用户名、邮箱或院系" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div><span className="toolbar-count">共 {filtered.length} 个账号</span></section>

      {error ? <div className="error-panel"><CircleAlert size={22} /><div><strong>用户加载失败</strong><p>{error}</p></div></div> : loading ? <div className="table-skeleton"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div> : (
        <section className="data-panel user-table-wrap">
          <table className="data-table user-table">
            <thead><tr><th>用户</th><th>院系与联系方式</th><th>角色权限</th><th>状态</th><th>创建时间</th><th className="align-right">操作</th></tr></thead>
            <tbody>{filtered.map((item) => (
              <tr key={item.id}>
                <td><div className="person-cell large"><span className="mini-avatar">{initials(item.displayName)}</span><div><strong>{item.displayName}{item.username === currentUser.username && <em>当前账号</em>}</strong><span>@{item.username}</span></div></div></td>
                <td><div className="contact-cell"><strong>{item.department || '未填写院系'}</strong><span><Mail size={13} />{item.email || '未填写邮箱'}</span></div></td>
                <td><div className="role-list">{item.roles.map((role) => <span key={role} className={`role-badge role-${role.toLowerCase()}`}>{roleLabels[role]}</span>)}</div></td>
                <td><span className={item.enabled ? 'account-state enabled' : 'account-state disabled'}>{item.enabled ? <UserCheck size={14} /> : <UserX size={14} />}{item.enabled ? '已启用' : '已停用'}</span></td>
                <td><span className="muted-date">{formatDateTime(item.createdAt, true)}</span></td>
                <td><div className="row-actions"><button className="ghost-button compact" onClick={() => openEdit(item)}><Pencil size={15} />编辑</button></div></td>
              </tr>
            ))}</tbody>
          </table>
          {filtered.length === 0 && <div className="table-empty">没有符合“{keyword}”的账号</div>}
        </section>
      )}

      <Modal open={modalOpen} title={editing ? '编辑账号与权限' : '创建平台账号'} description={editing ? `正在编辑 @${editing.username}` : '新账号默认可立即登录，请妥善告知初始密码'} onClose={() => !saving && setModalOpen(false)} size="wide"
        footer={<><button className="secondary-button" onClick={() => setModalOpen(false)} disabled={saving}>取消</button><button className="primary-button" type="submit" form="user-form" disabled={saving}>{saving ? '正在保存...' : editing ? '保存账号设置' : '创建账号'}</button></>}>
        <form id="user-form" className="form-grid two-columns" onSubmit={submit}>
          {!editing && <label className="form-field"><span>用户名</span><input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} pattern="[A-Za-z0-9_.-]{3,40}" maxLength="40" placeholder="3–40位字母、数字或._-" required /></label>}
          <label className="form-field"><span>姓名</span><input value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} maxLength="60" placeholder="请输入真实姓名" required /></label>
          <label className="form-field"><span>所属院系或部门</span><input value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} maxLength="80" placeholder="例如：信息学院" /></label>
          <label className="form-field"><span>电子邮箱</span><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} maxLength="120" placeholder="name@example.edu.cn" /></label>
          <label className="form-field"><span>{editing ? '重置密码（不修改请留空）' : '初始密码'}</span><div className="input-with-icon"><KeyRound size={17} /><input type="password" minLength={form.newPassword ? 8 : undefined} maxLength="72" value={form.newPassword} onChange={(event) => setForm({ ...form, newPassword: event.target.value })} placeholder="至少 8 位，建议包含大小写与符号" required={!editing} /></div></label>
          <fieldset className="role-fieldset span-two"><legend>角色与权限</legend><div className="role-options">
            {Object.entries(roleLabels).map(([value, label]) => <label key={value} className={form.roles.includes(value) ? 'role-option selected' : 'role-option'}><input type="checkbox" checked={form.roles.includes(value)} onChange={() => toggleRole(value)} /><span className="custom-check">{form.roles.includes(value) && <Check size={14} />}</span><div><strong>{label}</strong><small>{value === 'USER' ? '预约设备、取消本人预约、查看并提交自己的报修' : value === 'EQUIPMENT_ADMIN' ? '管理设备及分类、审批预约、领用归还和维修处置' : '包含业务管理权限，并维护账号与查看审计日志'}</small></div></label>)}
          </div></fieldset>
          {editing && <label className="switch-row span-two"><div><strong>账号启用状态</strong><span>停用后该用户无法登录，既有业务记录仍会保留。</span></div><input type="checkbox" checked={form.enabled} onChange={(event) => setForm({ ...form, enabled: event.target.checked })} /><i /></label>}
        </form>
      </Modal>
    </div>
  )
}
