import { useMemo } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpenCheck, CalendarClock, ChevronRight, FlaskConical, LayoutDashboard,
  LogOut, MonitorCog, ScrollText, UsersRound, Wrench,
} from 'lucide-react'
import { useAuth } from '../auth'
import { formatFullDateTime, initials, isManager, isSystemAdmin } from '../utils'

const pageMeta = {
  '/': ['运行总览', '掌握设备状态、预约业务与待办事项'],
  '/equipment': ['设备资源', '查看实验室设备与可预约时段'],
  '/reservations': ['预约业务', '管理设备预约申请及领用归还流程'],
  '/work-orders': ['故障工单', '跟踪设备报修、维修及恢复过程'],
  '/users': ['用户与权限', '维护账号、角色及启用状态'],
  '/audit': ['操作审计', '追溯关键业务操作与责任主体'],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const manager = isManager(user)
  const admin = isSystemAdmin(user)
  const navItems = useMemo(() => [
    { to: '/', label: '运行总览', icon: LayoutDashboard, end: true },
    { to: '/equipment', label: '设备资源', icon: FlaskConical },
    { to: '/reservations', label: manager ? '预约管理' : '我的预约', icon: CalendarClock },
    { to: '/work-orders', label: manager ? '维修工单' : '故障报修', icon: Wrench },
    ...(admin ? [
      { to: '/users', label: '用户与权限', icon: UsersRound },
      { to: '/audit', label: '操作审计', icon: ScrollText },
    ] : []),
  ], [manager, admin])

  const [title, subtitle] = pageMeta[location.pathname] || pageMeta['/']
  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><MonitorCog size={25} /></div>
          <div><strong>LabDesk</strong><span>实验室设备协同平台</span></div>
        </div>
        <div className="nav-section-label">工作空间</div>
        <nav className="sidebar-nav" aria-label="主导航">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end || to === '/reservations'} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={19} strokeWidth={1.9} />
              <span>{label}</span>
              <ChevronRight className="nav-chevron" size={16} />
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-note">
          <BookOpenCheck size={20} />
          <div><strong>规范使用提示</strong><span>预约获批后请在开始前 15 分钟至开始后 30 分钟内领用。</span></div>
        </div>
        <div className="account-card">
          <div className="avatar">{initials(user?.displayName)}</div>
          <div className="account-copy"><strong>{user?.displayName}</strong><span>{user?.department || '未填写院系'}</span></div>
          <button type="button" className="logout-button" onClick={handleLogout} title="退出登录" aria-label="退出登录">
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div><h1>{title}</h1><p>{subtitle}</p></div>
          <div className="topbar-meta"><span className="live-dot" /><span>{formatFullDateTime(new Date())}</span></div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
    </div>
  )
}
