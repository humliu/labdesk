import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowLeft, ArrowRight, CircleAlert, ClipboardCheck, Database,
  FileClock, Search, ShieldCheck, UserRound,
} from 'lucide-react'
import { api } from '../api'
import { formatFullDateTime } from '../utils'

const actionLabels = {
  LOGIN: '用户登录', CREATE_USER: '创建用户', UPDATE_USER: '更新用户',
  CREATE_EQUIPMENT: '新增设备', UPDATE_EQUIPMENT: '更新设备', CHANGE_EQUIPMENT_STATUS: '变更设备状态', CREATE_CATEGORY: '新增分类',
  CREATE_RESERVATION: '提交预约', APPROVE_RESERVATION: '批准预约', REJECT_RESERVATION: '驳回预约', CANCEL_RESERVATION: '取消预约',
  CHECK_OUT_RESERVATION: '办理领用', RETURN_RESERVATION: '登记归还', EXPIRE_RESERVATION: '标记失约',
  CREATE_WORK_ORDER: '提交报修', START_WORK_ORDER: '开始维修', RESOLVE_WORK_ORDER: '完成维修',
}
const actionTone = (action) => action.includes('REJECT') || action.includes('EXPIRE') || action.includes('CANCEL') ? 'rose' : action.includes('APPROVE') || action.includes('RETURN') || action.includes('RESOLVE') ? 'teal' : action.includes('START') || action.includes('CHECK_OUT') ? 'blue' : action.includes('USER') || action.includes('LOGIN') ? 'violet' : 'amber'

export default function AuditPage() {
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const size = 14

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await api('/admin/audit-logs', { params: { page, size } }))
      setError('')
    } catch (caught) {
      setError(caught.message)
    } finally {
      setLoading(false)
    }
  }, [page])
  useEffect(() => { load() }, [load])

  const rows = useMemo(() => {
    const query = keyword.trim().toLowerCase()
    if (!query) return data?.content || []
    return (data?.content || []).filter((item) => [item.actorUsername, actionLabels[item.action], item.detail, item.entityType].some((value) => String(value || '').toLowerCase().includes(query)))
  }, [data, keyword])

  return (
    <div className="audit-page">
      <section className="audit-banner"><div><span><ShieldCheck size={24} /></span><div><strong>关键操作全程留痕</strong><p>登录、用户管理、设备变更、预约状态流转与维修处置均写入独立审计记录，业务记录修改不会覆盖历史日志。</p></div></div><div className="audit-seal"><FileClock size={16} />审计日志 <em>{data?.totalElements ?? '—'}</em> 条</div></section>
      <section className="toolbar table-toolbar"><div className="search-box compact-search"><Search size={17} /><input aria-label="搜索审计记录" placeholder="在当前页搜索操作人、动作或详情" value={keyword} onChange={(event) => setKeyword(event.target.value)} /></div><span className="toolbar-count"><Activity size={15} />第 {page + 1} / {Math.max(data?.totalPages || 1, 1)} 页</span></section>
      {error ? <div className="error-panel"><CircleAlert size={22} /><div><strong>审计日志加载失败</strong><p>{error}</p></div></div> : loading && !data ? <div className="table-skeleton"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div> : (
        <section className="data-panel audit-table-wrap">
          <table className="data-table audit-table">
            <thead><tr><th>发生时间</th><th>操作人</th><th>动作</th><th>业务对象</th><th>操作详情</th></tr></thead>
            <tbody>{rows.map((item) => <tr key={item.id}><td><span className="muted-date">{formatFullDateTime(item.occurredAt)}</span></td><td><div className="person-cell"><span className="mini-avatar neutral"><UserRound size={15} /></span><div><strong>@{item.actorUsername}</strong></div></div></td><td><span className={`audit-action action-${actionTone(item.action)}`}>{actionLabels[item.action] || item.action}</span></td><td><div className="entity-cell"><ClipboardCheck size={15} /><span>{entityLabels[item.entityType] || item.entityType}</span>{item.entityId && <em>#{String(item.entityId).padStart(4, '0')}</em>}</div></td><td><span className="audit-detail">{item.detail}</span></td></tr>)}</tbody>
          </table>
          {rows.length === 0 && <div className="table-empty"><Database size={20} />当前页没有匹配的审计记录</div>}
        </section>
      )}
      <div className="pagination"><span>共 {data?.totalElements || 0} 条，每页 {size} 条</span><div><button className="secondary-button compact" disabled={page === 0 || loading} onClick={() => setPage((value) => value - 1)}><ArrowLeft size={16} />上一页</button><strong>{page + 1}</strong><button className="secondary-button compact" disabled={!data || page + 1 >= data.totalPages || loading} onClick={() => setPage((value) => value + 1)}>下一页<ArrowRight size={16} /></button></div></div>
    </div>
  )
}

const entityLabels = { USER: '用户账号', EQUIPMENT: '仪器设备', CATEGORY: '设备分类', RESERVATION: '预约单', WORK_ORDER: '维修工单' }
