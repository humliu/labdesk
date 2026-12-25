import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Clock3, Info, MapPin } from 'lucide-react'
import { api } from '../api'
import { addDays, localDateValue, todayValue } from '../utils'
import Modal from './Modal'

function hourLabel(value) {
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
}

export default function BookingModal({ equipment, onClose, onCreated }) {
  const today = new Date()
  const [date, setDate] = useState(localDateValue(addDays(today, 1)))
  const [availability, setAvailability] = useState(null)
  const [loading, setLoading] = useState(false)
  const [startValue, setStartValue] = useState('')
  const [endValue, setEndValue] = useState('')
  const [purpose, setPurpose] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!equipment) return
    setLoading(true)
    setError('')
    setStartValue('')
    setEndValue('')
    api(`/equipments/${equipment.id}/availability`, { params: { date } })
      .then(setAvailability)
      .catch((caught) => setError(caught.message))
      .finally(() => setLoading(false))
  }, [equipment, date])

  const slots = useMemo(() => availability?.slots || [], [availability])
  const freeSlots = useMemo(() => slots.filter((slot) => slot.state === 'FREE'), [slots])
  const maxMinutes = Math.min(equipment?.maxDurationMinutes || 240, 240)

  const endOptions = useMemo(() => {
    if (!startValue) return []
    const index = slots.findIndex((slot) => slot.start === startValue)
    if (index < 0) return []
    const result = []
    for (let cursor = index; cursor < slots.length && cursor < index + maxMinutes / 30; cursor += 1) {
      if (slots[cursor].state !== 'FREE') break
      result.push(slots[cursor])
    }
    return result
  }, [slots, startValue, maxMinutes])

  useEffect(() => {
    if (endValue && !endOptions.some((slot) => slot.end === endValue)) setEndValue('')
  }, [endOptions, endValue])

  const submit = async (event) => {
    event.preventDefault()
    if (!startValue || !endValue || !purpose.trim()) {
      setError('请选择预约时段并填写使用用途')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await api('/reservations', {
        method: 'POST',
        body: { equipmentId: equipment.id, startTime: startValue, endTime: endValue, purpose: purpose.trim() },
      })
      onCreated?.()
      onClose?.()
    } catch (caught) {
      setError(caught.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={Boolean(equipment)} title="提交设备预约" description="时间以 30 分钟为单位，申请提交后由设备管理员审批" onClose={onClose} size="wide"
      footer={<><button type="button" className="secondary-button" onClick={onClose}>暂不预约</button><button type="submit" form="booking-form" className="primary-button" disabled={submitting || loading}>{submitting ? '正在提交...' : '提交预约申请'}</button></>}>
      {equipment && (
        <form id="booking-form" className="booking-form" onSubmit={submit}>
          <div className="booking-equipment">
            <div className="booking-device-icon"><CalendarDays size={23} /></div>
            <div><strong>{equipment.name}</strong><span>{equipment.assetCode} · {equipment.brandModel}</span><p><MapPin size={14} />{equipment.location}</p></div>
            <em>单次最长 {maxMinutes} 分钟</em>
          </div>
          <div className="form-grid two-columns">
            <label className="form-field"><span>预约日期</span><input type="date" value={date} min={todayValue()} max={localDateValue(addDays(today, 14))} onChange={(event) => setDate(event.target.value)} required /></label>
            <label className="form-field"><span>使用用途</span><input value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength="300" placeholder="例如：材料性能测试" required /></label>
          </div>
          <div className="availability-head"><div><strong>选择可用时段</strong><span>开放时间 08:00–22:00</span></div>
            <div className="availability-legend"><span><i className="legend-free" />可选</span><span><i className="legend-booked" />已占用</span><span><i className="legend-past" />不可用</span></div>
          </div>
          {loading ? <div className="availability-loading"><span className="spinner dark" />正在查询设备时段...</div> : error && !availability ? (
            <div className="inline-error">{error}</div>
          ) : freeSlots.length === 0 ? (
            <div className="no-slots"><Clock3 size={21} /><div><strong>当天没有可预约时段</strong><span>请切换其他日期，或选择另一台设备。</span></div></div>
          ) : (
            <>
              <div className="slot-strip">
                {slots.map((slot) => <span key={slot.start} className={`slot-dot slot-${slot.state.toLowerCase()}`} title={`${hourLabel(slot.start)}–${hourLabel(slot.end)} · ${slot.state}`}>{hourLabel(slot.start)}</span>)}
              </div>
              <div className="form-grid two-columns">
                <label className="form-field"><span>开始时间</span><select value={startValue} onChange={(event) => { setStartValue(event.target.value); setEndValue('') }} required><option value="">请选择开始时间</option>{freeSlots.map((slot) => <option key={slot.start} value={slot.start}>{hourLabel(slot.start)}</option>)}</select></label>
                <label className="form-field"><span>结束时间</span><select value={endValue} onChange={(event) => setEndValue(event.target.value)} required disabled={!startValue}><option value="">{startValue ? '请选择结束时间' : '请先选择开始时间'}</option>{endOptions.slice(1).map((slot) => <option key={slot.end} value={slot.end}>{hourLabel(slot.end)}</option>)}</select></label>
              </div>
            </>
          )}
          {error && availability && <div className="form-error">{error}</div>}
          <div className="form-hint"><Info size={16} /><span>待审批或已批准的预约都会占用对应时段。开始前 15 分钟至开始后 30 分钟内凭审批结果领用，超过保留期将记为失约。</span></div>
        </form>
      )}
    </Modal>
  )
}
