import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarClock, CalendarPlus, Check, CheckCircle2, ChevronRight, CircleAlert,
  CircleX, Clock3, DoorOpen, FlaskConical, MapPin, PackageCheck,
  RotateCcw, Search, TimerOff, X,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import BookingModal from '../components/BookingModal'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import StatusBadge from '../components/StatusBadge'
import { useToast } from '../components/Toast'
import { formatReservationRange, isManager, reservationStatusLabels } from '../utils'

const tabs = [
  { value: '', label: '全部' },
  { value: 'PENDING', label: '待审批' },
  { value: 'APPROVED', label: '已批准' },
  { value: 'CHECKED_OUT', label: '使用中' },
  { value: 'RETURNED', label: '已归还' },
]

export default function ReservationsPage() {
  const { user } = useAuth()
  const { notify } = useToast()
  const manager = isManager(user)
  const [items, setItems] = useState([])
  const [equipment, setEquipment] = useState([])
  const [tab, setTab] = useState('')
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [choosing, setChoosing] = useState(false)
  const [booking, setBooking] = useState(null)
  const [action, setAction] = useState(null)
  const [note, setNote] = useState('')
  const [working, setWorking] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [reservations, equipments] = await Promise.all([api('/reservations'), api('/equipments')])
      setItems(reservations)
      setEquipment(equipments.filter((item) => item.operationalStatus === 'AVAILABLE'))
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    const result = { '': items.length }
    items.forEach((item) => { result[item.status] = (result[item.status] || 0) + 1 })
    return result
  }, [items])

  const visibleItems = useMemo(() => {
    const query = keyword.trim().toLowerCase()
    return items.filter((item) => (!tab || item.status === tab)
      && (!query || [item.equipmentName, item.assetCode, item.applicantName, item.purpose, item.location]
        .some((value) => String(value || '').toLowerCase().includes(query))))
  }, [items, tab, keyword])

  const performAction = async () => {
    if (!action) return
    if (action.kind === 'reject' && !note.trim()) {
      notify('请填写驳回原因', 'error')
      return
    }
    const { kind, reservation } = action
    const id = reservation.id
    let request
    if (kind === 'approve' || kind === 'reject') request = api(`/reservations/${id}/decision`, { method: 'PATCH', body: { approved: kind === 'approve', note } })
    if (kind === 'cancel') request = api(`/reservations/${id}/cancel`, { method: 'PATCH', body: { note } })
    if (kind === 'checkout') request = api(`/reservations/${id}/checkout`, { method: 'PATCH' })
    if (kind === 'no-show') request = api(`/reservations/${id}/no-show`, { method: 'PATCH' })
    if (kind === 'return') request = api(`/reservations/${id}/return`, { method: 'PATCH', body: { note } })
    setWorking(true)
    try {
      await request
      notify(actionMessages[kind])
      setAction(null)
      setNote('')
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    } finally {
      setWorking(false)
    }
  }

  const openAction = (kind, reservation) => { setNote(''); setAction({ kind, reservation }) }
  const now = new Date()
  const summaryCards = [
    { label: '待审批', value: counts.PENDING || 0, icon: Clock3, tone: 'amber' },
    { label: '已批准待领用', value: counts.APPROVED || 0, icon: CalendarClock, tone: 'blue' },
    { label: '使用中的设备', value: counts.CHECKED_OUT || 0, icon: PackageCheck, tone: 'teal' },
    { label: '累计已归还', value: counts.RETURNED || 0, icon: RotateCcw, tone: 'slate' },
  ]

  return (
    <div className="reservations-page">
      <section className="summary-strip">
        {summaryCards.map(({ label, value, icon: Icon, tone }) => <div className={`summary-cell summary-${tone}`} key={label}><span><Icon size={20} /></span><div><strong>{value}</strong><small>{label}</small></div></div>)}
        <button className="primary-button reserve-button" onClick={() => setChoosing(true)}><CalendarPlus size={18} />{manager ? '代提交预约' : '发起设备预约'}</button>
      </section>

      <section className="toolbar table-toolbar">
        <div className="status-tabs" role="tablist" aria-label="预约状态筛选">
          {tabs.map((item) => <button role="tab" aria-selected={tab === item.value} key={item.value} className={tab === item.value ? 'active' : ''} onClick={() => setTab(item.value)}>{item.label}<span>{counts[item.value] || 0}</span></button>)}
        </div>
        <div className="search-box compact-search"><Search size={17} /><input aria-label="搜索预约记录" placeholder="搜索设备、编号或用途" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div>
      </section>

      {error ? <div className="error-panel"><CircleAlert size={22} /><div><strong>预约记录加载失败</strong><p>{error}</p></div></div> : loading ? <div className="table-skeleton"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div> : visibleItems.length === 0 ? (
        <EmptyState icon={CalendarClock} title="当前没有预约记录" description={tab ? '该状态下暂时没有记录，可以切换其他状态查看。' : '选择一台可预约设备，发起第一条使用申请。'} action={<button className="primary-button" onClick={() => setChoosing(true)}><CalendarPlus size={17} />发起预约</button>} />
      ) : (
        <section className="data-panel reservation-table-wrap">
          <table className="data-table reservation-table">
            <thead><tr><th>预约设备</th>{manager && <th>申请人</th>}<th>预约时段</th><th>使用用途</th><th>状态</th><th className="align-right">操作</th></tr></thead>
            <tbody>
              {visibleItems.map((item) => {
                const start = new Date(item.startTime)
                const earliest = new Date(start.getTime() - 15 * 60000)
                const latest = new Date(start.getTime() + 30 * 60000)
                const canCheckout = item.status === 'APPROVED' && now >= earliest && now <= latest
                const canNoShow = item.status === 'APPROVED' && now > latest
                const canCancel = !manager && ['PENDING', 'APPROVED'].includes(item.status) && now < start
                return (
                  <tr key={item.id}>
                    <td><div className="device-cell"><span className="table-device-icon"><FlaskConical size={19} /></span><div><strong>{item.equipmentName}</strong><span>{item.assetCode} · {item.categoryName}</span><small><MapPin size={12} />{item.location}</small></div></div></td>
                    {manager && <td><div className="person-cell"><span className="mini-avatar">{item.applicantName.slice(-1)}</span><div><strong>{item.applicantName}</strong><span>@{item.applicantUsername}</span></div></div></td>}
                    <td><div className="time-cell"><strong>{formatReservationRange(item.startTime, item.endTime)}</strong><span>预约单 #{String(item.id).padStart(4, '0')}</span></div></td>
                    <td><p className="purpose-cell" title={item.purpose}>{item.purpose}</p>{item.decisionNote && <small className="note-preview">{item.decisionNote}</small>}</td>
                    <td><StatusBadge value={item.status}>{reservationStatusLabels[item.status]}</StatusBadge>{item.overdue && <span className="overdue-tag"><TimerOff size={12} />已逾期</span>}</td>
                    <td><div className="row-actions">
                      {manager && item.status === 'PENDING' && <><button className="action-button approve" onClick={() => openAction('approve', item)}><Check size={15} />批准</button><button className="action-button danger" onClick={() => openAction('reject', item)}><X size={15} />驳回</button></>}
                      {manager && canCheckout && <button className="action-button primary" onClick={() => openAction('checkout', item)}><DoorOpen size={15} />办理领用</button>}
                      {manager && canNoShow && <button className="action-button danger" onClick={() => openAction('no-show', item)}><TimerOff size={15} />标记失约</button>}
                      {manager && item.status === 'CHECKED_OUT' && <button className="action-button approve" onClick={() => openAction('return', item)}><RotateCcw size={15} />登记归还</button>}
                      {canCancel && <button className="action-button danger" onClick={() => openAction('cancel', item)}><CircleX size={15} />取消预约</button>}
                      {!canCancel && !(manager && (item.status === 'PENDING' || item.status === 'CHECKED_OUT' || canCheckout || canNoShow)) && <span className="no-action">—</span>}
                    </div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}

      <Modal open={choosing} title="选择预约设备" description="仅显示当前处于“可预约”状态的设备" onClose={() => setChoosing(false)} size="wide">
        <div className="device-picker">
          {equipment.map((item) => <button type="button" key={item.id} className="device-pick-card" onClick={() => { setChoosing(false); setBooking(item) }}><span className="table-device-icon"><FlaskConical size={21} /></span><div><strong>{item.name}</strong><span>{item.assetCode} · {item.brandModel}</span><small><MapPin size={13} />{item.location} · 最长 {item.maxDurationMinutes} 分钟</small></div><ChevronRight size={18} /></button>)}
          {equipment.length === 0 && <EmptyState icon={FlaskConical} title="暂无可预约设备" description="所有设备当前均处于维修中或已停用状态。" />}
        </div>
      </Modal>
      <BookingModal equipment={booking} onClose={() => setBooking(null)} onCreated={() => { notify('预约申请已提交，等待管理员审批'); setTab(''); load() }} />

      <Modal open={Boolean(action)} title={action ? actionTitles[action.kind] : ''} description={action ? `${action.reservation.equipmentName} · 预约单 #${String(action.reservation.id).padStart(4, '0')}` : ''} onClose={() => !working && setAction(null)}
        footer={<><button className="secondary-button" onClick={() => setAction(null)} disabled={working}>取消</button><button className={`primary-button ${['reject', 'no-show', 'cancel'].includes(action?.kind) ? 'danger-fill' : ''}`} onClick={performAction} disabled={working}>{working ? '正在处理...' : action ? actionConfirm[action.kind] : ''}</button></>}>
        {action && <>
          <div className={`action-context action-context-${action.kind}`}>
            {action.kind === 'approve' || action.kind === 'checkout' || action.kind === 'return' ? <CheckCircle2 size={20} /> : ['reject', 'no-show', 'cancel'].includes(action.kind) ? <CircleAlert size={20} /> : <RotateCcw size={20} />}
            <div><strong>{action.reservation.applicantName}</strong><span>{formatReservationRange(action.reservation.startTime, action.reservation.endTime)}</span><p>{action.reservation.purpose}</p></div>
          </div>
          {!['checkout', 'no-show'].includes(action.kind) && <label className="form-field"><span>{actionNoteLabels[action.kind]}</span><textarea rows="3" value={note} onChange={(event) => setNote(event.target.value)} maxLength="400" placeholder={actionPlaceholders[action.kind]} autoFocus /></label>}
          {action.kind === 'checkout' && <p className="confirm-copy">确认已核验申请人身份并交付设备。系统将记录领用时间与经办管理员，预约状态变更为“使用中”。</p>}
          {action.kind === 'no-show' && <p className="confirm-copy">确认申请人超过预约开始后 30 分钟仍未领用。该操作会将预约定为失约并立即释放已占用时段。</p>}
        </>}
      </Modal>
    </div>
  )
}

const actionTitles = { approve: '批准预约申请', reject: '驳回预约申请', cancel: '取消预约申请', checkout: '办理设备领用', 'no-show': '标记预约失约', return: '登记设备归还' }
const actionConfirm = { approve: '确认批准', reject: '确认驳回', cancel: '确认取消预约', checkout: '确认已交付设备', 'no-show': '确认标记失约', return: '确认设备已归还' }
const actionMessages = { approve: '预约已批准', reject: '预约已驳回', cancel: '预约已取消', checkout: '设备领用登记成功', 'no-show': '已标记失约并释放时段', return: '设备归还登记成功' }
const actionNoteLabels = { approve: '审批意见（选填）', reject: '驳回原因', cancel: '取消说明（选填）', return: '归还备注（选填）' }
const actionPlaceholders = { approve: '例如：请提前十分钟到实验室核验身份', reject: '请说明驳回原因，方便申请人调整计划', cancel: '例如：实验安排调整', return: '例如：外观及附件完好' }
