import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowRight, CalendarCheck2, Eye, EyeOff, FlaskConical, LockKeyhole,
  ShieldCheck, Sparkles, UserRound, Workflow,
} from 'lucide-react'
import { useAuth } from '../auth'

const demoAccounts = [
  { role: '学生用户', username: 'student01', password: 'Student@LabDesk2026', hint: '预约设备、查看进度与故障报修' },
  { role: '设备管理员', username: 'equipadmin', password: 'Equip@LabDesk2026', hint: '审批预约、领用归还与维修处置' },
  { role: '系统管理员', username: 'admin', password: 'Admin@LabDesk2026', hint: '用户权限、全局统计与操作审计' },
]

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (user) return <Navigate to="/" replace />

  const submit = async (event) => {
    event.preventDefault()
    if (!form.username.trim() || !form.password) {
      setError('请输入用户名和密码')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await login(form.username.trim(), form.password)
      navigate('/', { replace: true })
    } catch (caught) {
      setError(caught.message || '登录失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (account) => {
    setForm({ username: account.username, password: account.password })
    setError('')
  }

  return (
    <div className="login-screen">
      <section className="login-story">
        <div className="story-orb orb-one" />
        <div className="story-orb orb-two" />
        <div className="story-grid" />
        <div className="login-brand"><span><FlaskConical size={25} /></span><strong>LabDesk</strong></div>
        <div className="story-main">
          <div className="eyebrow"><Sparkles size={15} /> 实验室设备协同平台</div>
          <h1>让每一台设备<br />在正确的时间<span>发挥作用。</span></h1>
          <p>从预约申请、审批到领用归还与维修闭环，用清晰的数据流连接每一次实验任务。</p>
          <div className="story-features">
            <div><span><CalendarCheck2 size={20} /></span><div><strong>可信预约</strong><p>设备级锁与事务控制，杜绝重叠时段重复占用。</p></div></div>
            <div><span><Workflow size={20} /></span><div><strong>全流程闭环</strong><p>预约、领用、归还、报修与审计全程可追溯。</p></div></div>
            <div><span><ShieldCheck size={20} /></span><div><strong>分级授权</strong><p>Spring Security 为每类角色守住数据边界。</p></div></div>
          </div>
        </div>
        <div className="story-foot">高校实验室设备预约与运维管理系统</div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-heading">
            <span className="login-kicker">欢迎回来</span>
            <h2>登录工作台</h2>
            <p>使用实验设备处分配的账号进入系统</p>
          </div>
          <form onSubmit={submit} className="login-form">
            <label className="field-label" htmlFor="username">用户名</label>
            <div className="input-with-icon">
              <UserRound size={18} />
              <input id="username" name="username" autoComplete="username" placeholder="请输入用户名"
                value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} />
            </div>
            <label className="field-label" htmlFor="password">密码</label>
            <div className="input-with-icon">
              <LockKeyhole size={18} />
              <input id="password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete="current-password" placeholder="请输入登录密码" value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })} />
              <button type="button" className="password-toggle" aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button type="submit" className="primary-button login-submit" disabled={submitting}>
              {submitting ? <><span className="spinner" />正在验证...</> : <>进入工作台 <ArrowRight size={18} /></>}
            </button>
          </form>
          <div className="demo-divider"><span>本地演示账号，点击即可填入</span></div>
          <div className="demo-accounts">
            {demoAccounts.map((account) => (
              <button type="button" key={account.username} className="demo-account" onClick={() => fillDemo(account)}>
                <span className="demo-avatar">{account.role.slice(0, 1)}</span>
                <span><strong>{account.role}</strong><small>{account.hint}</small></span>
              </button>
            ))}
          </div>
          <p className="login-footnote">演示数据仅用于课程验收；上传公开仓库前请阅读安全说明。</p>
        </div>
      </section>
    </div>
  )
}
