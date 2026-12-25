import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, CheckCircle2, CircleAlert, Clock3, FlaskConical, MapPin,
  MessageSquareText, Plus, Search, ShieldCheck, Sparkles, UserRound, Wrench,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { formatFullDateTime, isManager, priorityLabels } from '../utils'

const columns = [
  { status: 'OPEN', title: '待处理', hint: '等待管理员受理', icon: Clock3 },
  { status: 'IN_PROGRESS', title: '维修中', hint: '设备已暂停预约', icon: Wrench },
  { status: 'RESOLVED', title: '已完成', hint: '设备恢复可用', icon: CheckCircle2 },
]
const emptyReport = { equipmentId: '', title: '', description: '', priority: 'MEDIUM' }

export default function WorkOrdersPage() {
  const { user } = useAuth()
  const { notify } = useToast()
  const manager = isManager(user)
  const [orders, setOrders] = useState([])
  const [equipment, setEquipment] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [keyword, setKeyword] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState(emptyReport)
  const [action, setAction] = useState(null)
  const [note, setNote] = useState('')
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [orderData, equipmentData] = await Promise.all([api('/work-orders'), api('/equipments')])
      setOrders(orderData)
      setEquipment(equipmentData.filter((item) => item.operationalStatus === 'AVAILABLE'))
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const query = keyword.trim().toLowerCase()
    if (!query) return orders
    return orders.filter((item) => [item.equipmentName, item.assetCode, item.title, item.reporterName, item.description]
      .some((value) => String(value || '').toLowerCase().includes(query)))
  }, [orders, keyword])

  const submitReport = async (event) => {
    event.preventDefault()
    setWorking(true)
    try {
      await api('/work-orders', { method: 'POST', body: { ...form, equipmentId: Number(form.equipmentId) } })
      notify('故障报修已提交，设备管理员将尽快处理')
      setCreateOpen(false)
      setForm(emptyReport)
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    } finally {
      setWorking(false)
    }
  }

  const executeAction = async () => {
    if (action.kind === 'resolve' && !note.trim()) {
      notify('请填写维修处理结果', 'error')
      return
    }
    setWorking(true)
    try {
      await api(`/work-orders/${action.order.id}/${action.kind}`, {
        method: 'PATCH',
        ...(action.kind === 'resolve' ? { body: { note } } : {}),
      })
      notify(action.kind === 'start' ? '工单已受理，设备进入维修状态' : '维修已完成，设备恢复可预约')
      setAction(null)
      setNote('')
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    } finally {
      setWorking(false)
    }
  }

  const counts = Object.fromEntries(columns.map((column) => [column.status, orders.filter((item) => item.status === column.status).length]))

  return (
    <div className="work-orders-page">
      <section className="workorder-head">
        <div className="workorder-intro"><span className="intro-icon"><ShieldCheck size={23} /></span><div><strong>设备健康闭环</strong><p>报修工单受理后，设备会自动进入“维修中”并停止接受预约；完成维修并通过处理说明后恢复开放。</p></div></div>
        <div className="workorder-head-actions"><div className="search-box compact-search"><Search size={17} /><input aria-label="搜索工单" placeholder="搜索设备、故障标题或报修人" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div><button className="primary-button" onClick={() => { setForm({ ...emptyReport, equipmentId: equipment[0]?.id ? String(equipment[0].id) : '' }); setCreateOpen(true) }}><Plus size={18} />提交故障报修</button></div>
      </section>

      <section className="workorder-stats">
        <div><span className="wo-stat-icon amber"><Clock3 size={19} /></span><strong>{counts.OPEN || 0}</strong><small>待处理工单</small></div>
        <div><span className="wo-stat-icon rose"><Wrench size={19} /></span><strong>{counts.IN_PROGRESS || 0}</strong><small>正在维修</small></div>
        <div><span className="wo-stat-icon teal"><CheckCircle2 size={19} /></span><strong>{counts.RESOLVED || 0}</strong><small>已完成维修</small></div>
        <p><Sparkles size={17} />维修处置结果全程记录，关键操作同步写入审计日志。</p>
      </section>

      {error ? <div className="error-panel"><CircleAlert size={22} /><div><strong>工单加载失败</strong><p>{error}</p></div></div> : loading ? <div className="board-skeleton">{[1, 2, 3].map((item) => <div className="skeleton" key={item} />)}</div> : orders.length === 0 ? <EmptyState icon={Wrench} title="还没有维修工单" description="设备出现异常时，可提交故障报修供管理员受理。" /> : (
        <section className="kanban-board">
          {columns.map(({ status, title, hint, icon: Icon }) => {
            const columnOrders = filtered.filter((item) => item.status === status)
            return (
              <div className={`kanban-column kanban-${status.toLowerCase()}`} key={status}>
                <header><div><span><Icon size={18} /></span><div><h3>{title}</h3><p>{hint}</p></div></div><em>{columnOrders.length}</em></header>
                <div className="kanban-stack">
                  {columnOrders.map((order) => (
                    <article className="work-card" key={order.id}>
                      <div className="work-card-top"><span className={`priority priority-${order.priority.toLowerCase()}`}><AlertTriangle size={13} />{priorityLabels[order.priority]}优先级</span><small>工单 #{String(order.id).padStart(4, '0')}</small></div>
                      <h4>{order.title}</h4>
                      <div className="work-device"><span><FlaskConical size={17} /></span><div><strong>{order.equipmentName}</strong><small>{order.assetCode} · <MapPin size={11} />{order.location}</small></div></div>
                      <p className="work-description">{order.description}</p>
                      {order.resolutionNote && <div className="resolution-note"><strong><CheckCircle2 size={15} />维修处理结果</strong><p>{order.resolutionNote}</p></div>}
                      <div className="work-meta"><span><UserRound size={14} />{order.reporterName} 报修</span><span>{formatFullDateTime(order.createdAt)}</span></div>
                      {order.assigneeName && <div className="assignee-row"><span>经办人</span><strong>{order.assigneeName}</strong>{order.resolvedAt && <small>完成于 {formatFullDateTime(order.resolvedAt)}</small>}</div>}
                      {manager && order.status === 'OPEN' && <button className="work-action start" onClick={() => { setNote(''); setAction({ kind: 'start', order }) }}><Wrench size={16} />受理并开始维修</button>}
                      {manager && order.status === 'IN_PROGRESS' && <button className="work-action resolve" onClick={() => { setNote(''); setAction({ kind: 'resolve', order }) }}><CheckCircle2 size={16} />填写结果并完成维修</button>}
                    </article>
                  ))}
                  {columnOrders.length === 0 && <div className="column-empty"><MessageSquareText size={20} /><span>暂无{title}工单</span></div>}
                </div>
              </div>
            )
          })}
        </section>
      )}

      <Modal open={createOpen} title="提交故障报修" description="请尽量具体地描述异常现象，便于管理员判断处置方式" onClose={() => !working && setCreateOpen(false)} size="wide"
        footer={<><button className="secondary-button" onClick={() => setCreateOpen(false)} disabled={working}>取消</button><button className="primary-button" type="submit" form="report-form" disabled={working}>{working ? '正在提交...' : '提交报修工单'}</button></>}>
        <form id="report-form" className="form-grid two-columns" onSubmit={submitReport}>
          <label className="form-field"><span>故障设备</span><select value={form.equipmentId} onChange={(event) => setForm({ ...form, equipmentId: event.target.value })} required><option value="">请选择设备</option>{equipment.map((item) => <option key={item.id} value={item.id}>{item.assetCode} · {item.name}</option>)}</select></label>
          <label className="form-field"><span>优先级</span><select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="LOW">低 · 不影响近期实验</option><option value="MEDIUM">中 · 影响部分使用</option><option value="HIGH">高 · 设备无法正常使用</option></select></label>
          <label className="form-field span-two"><span>故障标题</span><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength="100" placeholder="用一句话概括异常，例如：开机后显示屏无响应" required /></label>
          <label className="form-field span-two"><span>故障现象描述</span><textarea rows="5" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="1200" placeholder="说明发生时间、操作步骤、错误提示及已尝试的排查方式" required /></label>
        </form>
      </Modal>

      <Modal open={Boolean(action)} title={action?.kind === 'start' ? '受理工单并开始维修' : '完成维修并恢复设备'} description={action ? `${action.order.equipmentName} · 工单 #${String(action.order.id).padStart(4, '0')}` : ''} onClose={() => !working && setAction(null)}
        footer={<><button className="secondary-button" onClick={() => setAction(null)} disabled={working}>取消</button><button className="primary-button" onClick={executeAction} disabled={working}>{working ? '正在处理...' : action?.kind === 'start' ? '确认开始维修' : '确认完成维修'}</button></>}>
        {action?.kind === 'start' ? <div className="confirm-box"><Wrench size={21} /><div><strong>设备将立即停止接受新预约</strong><p>系统会再次检查该设备是否存在待审批、已批准或使用中的预约。如有有效预约，请先联系申请人并完成预约处置。</p></div></div> : <label className="form-field"><span>维修处理结果</span><textarea rows="5" value={note} onChange={(event) => setNote(event.target.value)} maxLength="1000" placeholder="说明故障原因、维修措施、更换部件及复测结果" autoFocus required /></label>}
      </Modal>
    </div>
  )
}
