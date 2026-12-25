import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, ArrowUpRight, CalendarCheck2, CheckCircle2, CircleAlert, Clock3,
  FlaskConical, PackageCheck, ShieldAlert, TrendingUp, UsersRound, Wrench,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { roleLabels, isManager } from '../utils'

const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' })

function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 11) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/dashboard').then(setData).catch((caught) => setError(caught.message))
  }, [])

  if (error) return <div className="error-panel"><CircleAlert size={22} /><div><strong>数据加载失败</strong><p>{error}</p></div></div>
  if (!data) return <DashboardSkeleton />

  const { summary, reservationTrend, topEquipment, categoryDistribution } = data
  const maxTrend = Math.max(...reservationTrend.map((item) => item.count), 1)
  const maxCategory = Math.max(...Object.values(categoryDistribution), 1)
  const today = new Date()
  const manager = isManager(user)
  const role = user.roles.map((item) => roleLabels[item]).join(' / ')

  const stats = [
    { label: '可预约设备', value: summary.availableEquipment, suffix: `/ ${summary.totalEquipment} 台`, icon: PackageCheck, tone: 'teal', note: '当前开放预约的资源' },
    { label: '待审批预约', value: summary.pendingReservations, suffix: '项', icon: Clock3, tone: 'amber', note: manager ? '等待设备管理员处理' : '申请正在等待审批' },
    { label: '使用中借用', value: summary.activeLoans, suffix: '台', icon: Activity, tone: 'blue', note: summary.overdueLoans ? `${summary.overdueLoans} 项已逾期，请及时催还` : '当前借用状态正常' },
    { label: '未完成工单', value: summary.openWorkOrders, suffix: '张', icon: Wrench, tone: 'rose', note: `${summary.maintenanceEquipment} 台设备正在维修` },
  ]

  return (
    <div className="dashboard-page">
      <section className="welcome-strip">
        <div>
          <span className="welcome-date">{today.getMonth() + 1}月{today.getDate()}日 · {weekday.format(today)}</span>
          <h2>{greeting()}，{user.displayName}</h2>
          <p>{manager ? '重点处理待审批预约与设备异常，保障实验室资源有序运转。' : '发现合适设备后提交预约，获批后请按时领用并爱护仪器。'}</p>
        </div>
        <div className="welcome-actions">
          <span className="role-chip">{role}</span>
          <Link className="primary-button" to="/reservations">
            {manager ? <><CalendarCheck2 size={18} />处理预约</> : <><CalendarCheck2 size={18} />预约设备</>}
          </Link>
        </div>
      </section>

      <section className="stat-grid">
        {stats.map(({ label, value, suffix, icon: Icon, tone, note }) => (
          <article className="stat-card" key={label}>
            <div className={`stat-icon tone-${tone}`}><Icon size={22} /></div>
            <div className="stat-content">
              <span>{label}</span>
              <div><strong>{value}</strong><small>{suffix}</small></div>
              <p className={tone === 'rose' && summary.overdueLoans ? 'attention-text' : ''}>{note}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel trend-panel">
          <header className="panel-header">
            <div><span className="panel-kicker"><TrendingUp size={15} />近 7 日预约</span><h3>预约需求趋势</h3></div>
            <div className="trend-total"><strong>{reservationTrend.reduce((sum, item) => sum + item.count, 0)}</strong><span>次有效预约</span></div>
          </header>
          <div className="bar-chart" aria-label="近7日预约趋势柱状图">
            {reservationTrend.map((item) => {
              const date = new Date(`${item.date}T00:00:00`)
              const isToday = item.date === reservationTrend.at(-1)?.date
              return (
                <div className="bar-column" key={item.date}>
                  <span className="bar-value">{item.count}</span>
                  <div className="bar-track"><div className={`bar-fill ${isToday ? 'today' : ''}`} style={{ height: `${Math.max(8, item.count / maxTrend * 100)}%` }} /></div>
                  <span className={isToday ? 'bar-label today' : 'bar-label'}>{isToday ? '今天' : `${date.getMonth() + 1}/${date.getDate()}`}</span>
                </div>
              )
            })}
          </div>
          <footer className="panel-foot"><span className="legend-dot" />统计待审批、已批准、使用中及已归还的有效预约</footer>
        </article>

        <article className="panel category-panel">
          <header className="panel-header">
            <div><span className="panel-kicker"><FlaskConical size={15} />资源结构</span><h3>设备分类分布</h3></div>
          </header>
          <div className="category-list">
            {Object.entries(categoryDistribution).map(([name, count], index) => (
              <div className="category-row" key={name}>
                <div><span className={`category-dot dot-${index % 4}`} /><strong>{name}</strong><span>{count} 台</span></div>
                <div className="thin-track"><i className={`dot-bg-${index % 4}`} style={{ width: `${Math.max(12, count / maxCategory * 100)}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="category-summary"><div><UsersRound size={19} /><span>平台账号</span><strong>{summary.totalUsers}</strong></div><div><CheckCircle2 size={19} /><span>可预约率</span><strong>{summary.totalEquipment ? Math.round(summary.availableEquipment / summary.totalEquipment * 100) : 0}%</strong></div></div>
        </article>
      </section>

      <section className="dashboard-grid lower-grid">
        <article className="panel ranking-panel">
          <header className="panel-header">
            <div><span className="panel-kicker"><ArrowUpRight size={15} />使用热度</span><h3>近 30 日热门设备</h3></div>
          </header>
          {topEquipment.length ? <div className="ranking-list">
            {topEquipment.map((item, index) => (
              <div className="rank-row" key={item.equipmentId}>
                <span className={`rank-number rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
                <div className="rank-main"><strong>{item.name}</strong><span>{item.bookings} 次预约 · {item.hours} 小时</span></div>
                <div className="rank-bar"><i style={{ width: `${Math.max(18, item.bookings / topEquipment[0].bookings * 100)}%` }} /></div>
              </div>
            ))}
          </div> : <p className="muted-copy">近 30 日暂无预约记录。</p>}
        </article>

        <article className="panel attention-panel">
          <header className="panel-header">
            <div><span className="panel-kicker"><ShieldAlert size={15} />运行关注</span><h3>需要留意的状态</h3></div>
          </header>
          <div className="attention-list">
            <div className={summary.overdueLoans ? 'attention-item warning' : 'attention-item ok'}><span><Clock3 size={19} /></span><div><strong>{summary.overdueLoans ? `${summary.overdueLoans} 项借用已逾期` : '借用时限正常'}</strong><p>{summary.overdueLoans ? '建议管理员核对设备去向并完成归还登记。' : '当前没有超过预约结束时间的使用记录。'}</p></div></div>
            <div className={summary.maintenanceEquipment ? 'attention-item info' : 'attention-item ok'}><span><Wrench size={19} /></span><div><strong>{summary.maintenanceEquipment} 台设备处于维修中</strong><p>维修中的设备会自动停止接受新的预约申请。</p></div></div>
            <div className={summary.pendingReservations ? 'attention-item neutral' : 'attention-item ok'}><span><CalendarCheck2 size={19} /></span><div><strong>{summary.pendingReservations} 项预约等待审批</strong><p>待审批申请同样会占用目标时段，请及时处理。</p></div></div>
          </div>
        </article>
      </section>
    </div>
  )
}

function DashboardSkeleton() {
  return <div className="dashboard-skeleton"><div className="skeleton skeleton-hero" /><div className="skeleton-row">{[1, 2, 3, 4].map((item) => <div className="skeleton skeleton-card" key={item} />)}</div><div className="skeleton skeleton-chart" /></div>
}
