import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Box, Check, CircleAlert, Clock3, Cpu, Filter, FlaskConical, FolderPlus, Gauge,
  MapPin, Pencil, Plus, RadioTower, Search, Settings2,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import BookingModal from '../components/BookingModal'
import EmptyState from '../components/EmptyState'
import Modal from '../components/Modal'
import StatusBadge from '../components/StatusBadge'
import { useToast } from '../components/Toast'
import { equipmentStatusLabels, isManager } from '../utils'

const emptyForm = { assetCode: '', name: '', categoryId: '', brandModel: '', location: '', description: '', maxDurationMinutes: 180 }
const categoryIcons = [FlaskConical, Cpu, RadioTower, Gauge, Box]

export default function EquipmentPage() {
  const { user } = useAuth()
  const { notify } = useToast()
  const manager = isManager(user)
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [filters, setFilters] = useState({ keyword: '', status: '', categoryId: '' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [booking, setBooking] = useState(null)
  const [editing, setEditing] = useState(null)
  const [editingOpen, setEditingOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [categoryForm, setCategoryForm] = useState({ name: '', description: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [equipmentData, categoryData] = await Promise.all([
        api('/equipments', { params: filters }),
        api('/categories'),
      ])
      setItems(equipmentData)
      setCategories(categoryData)
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    const timer = window.setTimeout(load, 180)
    return () => window.clearTimeout(timer)
  }, [load])

  const categoryIndex = useMemo(() => Object.fromEntries(categories.map((item, index) => [item.id, index])), [categories])
  const openCreate = () => { setEditing(null); setEditingOpen(true) }
  const openEdit = (item) => { setEditing(item); setEditingOpen(true) }
  const saved = (message) => { notify(message); setEditingOpen(false); load() }

  const changeStatus = async (item, status) => {
    try {
      await api(`/equipments/${item.id}/status`, { method: 'PATCH', body: { status } })
      notify(status === 'RETIRED' ? '设备已停用' : '设备已恢复启用')
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    }
  }

  const createCategory = async (event) => {
    event.preventDefault()
    try {
      await api('/categories', { method: 'POST', body: categoryForm })
      notify('设备分类已新增')
      setCategoryOpen(false)
      setCategoryForm({ name: '', description: '' })
      load()
    } catch (caught) {
      notify(caught.message, 'error')
    }
  }

  return (
    <div className="equipment-page">
      <section className="toolbar">
        <div className="search-box"><Search size={18} /><input aria-label="搜索设备" placeholder="搜索设备名称、资产编号或位置" value={filters.keyword} onChange={(event) => setFilters({ ...filters, keyword: event.target.value })} /></div>
        <div className="toolbar-filters">
          <div className="select-with-icon"><Filter size={16} /><select aria-label="按设备状态筛选" value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">全部状态</option>{Object.entries(equipmentStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          <select aria-label="按设备分类筛选" className="plain-select" value={filters.categoryId} onChange={(event) => setFilters({ ...filters, categoryId: event.target.value })}><option value="">全部分类</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </div>
        {manager && <div className="toolbar-actions"><button className="secondary-button" onClick={() => setCategoryOpen(true)}><FolderPlus size={17} />新增分类</button><button className="primary-button" onClick={openCreate}><Plus size={18} />新增设备</button></div>}
      </section>

      <div className="result-summary"><span>设备资源</span><strong>{items.length}</strong><span>台</span>{filters.keyword && <small>关键词“{filters.keyword}”</small>}</div>

      {error ? <div className="error-panel"><CircleAlert size={22} /><div><strong>设备加载失败</strong><p>{error}</p></div></div> : loading ? <div className="card-skeleton-grid">{[1, 2, 3, 4, 5, 6].map((item) => <div className="skeleton skeleton-equipment" key={item} />)}</div> : items.length === 0 ? (
        <EmptyState icon={Search} title="没有找到匹配的设备" description="请调整关键词或筛选条件后重试。" action={<button className="secondary-button" onClick={() => setFilters({ keyword: '', status: '', categoryId: '' })}>清除筛选</button>} />
      ) : (
        <section className="equipment-grid">
          {items.map((item) => {
            const Icon = categoryIcons[(categoryIndex[item.categoryId] || 0) % categoryIcons.length]
            const available = item.operationalStatus === 'AVAILABLE'
            return (
              <article className={`equipment-card equipment-${item.operationalStatus.toLowerCase()}`} key={item.id}>
                <div className="equipment-card-top"><span className={`equipment-icon equipment-tone-${(categoryIndex[item.categoryId] || 0) % 4}`}><Icon size={25} /></span><div className="equipment-code"><small>资产编号</small><strong>{item.assetCode}</strong></div><StatusBadge value={item.operationalStatus}>{equipmentStatusLabels[item.operationalStatus]}</StatusBadge></div>
                <div className="equipment-title"><span>{item.categoryName}</span><h3>{item.name}</h3><p>{item.brandModel}</p></div>
                <p className="equipment-description">{item.description || '该设备暂未填写详细说明。'}</p>
                <div className="equipment-meta"><span><MapPin size={15} />{item.location}</span><span><Clock3 size={15} />单次最长 {item.maxDurationMinutes} 分钟</span></div>
                <div className="equipment-actions">
                  {available ? <button className="primary-button compact" onClick={() => setBooking(item)}><Clock3 size={16} />查看时段并预约</button> : <span className="unavailable-note">{item.operationalStatus === 'MAINTENANCE' ? '维修期间暂停接受预约' : '设备已办理停用，不再开放预约'}</span>}
                  {manager && <button className="ghost-button compact" onClick={() => openEdit(item)}><Pencil size={15} />编辑</button>}
                </div>
                {manager && item.operationalStatus !== 'MAINTENANCE' && (
                  <div className="manager-status-row">{item.operationalStatus === 'AVAILABLE' ? <button onClick={() => changeStatus(item, 'RETIRED')}><Settings2 size={14} />停用设备</button> : <button onClick={() => changeStatus(item, 'AVAILABLE')}><Check size={14} />恢复启用</button>}<span>维修状态仅由工单流转</span></div>
                )}
              </article>
            )
          })}
        </section>
      )}

      <BookingModal equipment={booking} onClose={() => setBooking(null)} onCreated={() => { notify('预约申请已提交，请等待审批'); load() }} />
      <EquipmentFormModal open={editingOpen} item={editing} categories={categories} onClose={() => setEditingOpen(false)} onSaved={saved} />
      <Modal open={categoryOpen} title="新增设备分类" description="创建后可立即用于设备登记" onClose={() => setCategoryOpen(false)}
        footer={<><button className="secondary-button" onClick={() => setCategoryOpen(false)}>取消</button><button className="primary-button" type="submit" form="category-form">保存分类</button></>}>
        <form id="category-form" onSubmit={createCategory} className="stack-form"><label className="form-field"><span>分类名称</span><input value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} maxLength="60" placeholder="例如：生命科学仪器" required /></label><label className="form-field"><span>分类说明</span><textarea rows="3" value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} maxLength="240" placeholder="简要说明该类设备的用途" /></label></form>
      </Modal>
    </div>
  )
}

function EquipmentFormModal({ open, item, categories, onClose, onSaved }) {
  const { notify } = useToast()
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!open) return
    setForm(item ? { assetCode: item.assetCode, name: item.name, categoryId: String(item.categoryId), brandModel: item.brandModel, location: item.location, description: item.description || '', maxDurationMinutes: item.maxDurationMinutes } : { ...emptyForm, categoryId: categories[0]?.id ? String(categories[0].id) : '' })
  }, [open, item, categories])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const body = { ...form, categoryId: Number(form.categoryId), maxDurationMinutes: Number(form.maxDurationMinutes) }
      await api(item ? `/equipments/${item.id}` : '/equipments', { method: item ? 'PUT' : 'POST', body })
      onSaved(item ? '设备资料已更新' : '新设备已登记')
    } catch (caught) {
      notify(caught.message, 'error')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal open={open} title={item ? '编辑设备资料' : '登记新设备'} description={item ? `资产编号 ${item.assetCode} · 当前状态：${equipmentStatusLabels[item.operationalStatus]}` : '新登记的固定资产默认开放预约'} onClose={onClose} size="wide"
      footer={<><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" type="submit" form="equipment-form" disabled={saving}>{saving ? '正在保存...' : '保存设备资料'}</button></>}>
      <form id="equipment-form" className="form-grid two-columns" onSubmit={submit}>
        <label className="form-field"><span>资产编号</span><input value={form.assetCode} onChange={(event) => setForm({ ...form, assetCode: event.target.value })} maxLength="40" placeholder="例如：SEM-07" required /></label>
        <label className="form-field"><span>设备名称</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength="100" placeholder="请输入设备全称" required /></label>
        <label className="form-field"><span>设备分类</span><select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} required><option value="">请选择分类</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="form-field"><span>品牌与型号</span><input value={form.brandModel} onChange={(event) => setForm({ ...form, brandModel: event.target.value })} maxLength="100" placeholder="例如：ZEISS Gemini 360" required /></label>
        <label className="form-field"><span>存放位置</span><input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} maxLength="120" placeholder="楼栋、房间或实验室名称" required /></label>
        <label className="form-field"><span>单次最长预约</span><select value={form.maxDurationMinutes} onChange={(event) => setForm({ ...form, maxDurationMinutes: event.target.value })} required>{[30, 60, 90, 120, 150, 180, 210, 240].map((minutes) => <option key={minutes} value={minutes}>{minutes} 分钟</option>)}</select></label>
        <label className="form-field span-two"><span>设备说明</span><textarea rows="4" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="1000" placeholder="说明主要用途、适用样品或使用注意事项" /></label>
      </form>
    </Modal>
  )
}
