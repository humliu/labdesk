export const reservationStatusLabels = {
  PENDING: '待审批',
  APPROVED: '已批准',
  REJECTED: '已驳回',
  CANCELLED: '已取消',
  CHECKED_OUT: '使用中',
  RETURNED: '已归还',
  EXPIRED: '已失约',
}

export const equipmentStatusLabels = {
  AVAILABLE: '可预约',
  MAINTENANCE: '维修中',
  RETIRED: '已停用',
}

export const workOrderStatusLabels = {
  OPEN: '待处理',
  IN_PROGRESS: '维修中',
  RESOLVED: '已完成',
}

export const priorityLabels = { LOW: '低', MEDIUM: '中', HIGH: '高' }
export const roleLabels = { USER: '普通用户', EQUIPMENT_ADMIN: '设备管理员', SYSTEM_ADMIN: '系统管理员' }

export function isManager(user) {
  return Boolean(user?.roles?.some((role) => role === 'EQUIPMENT_ADMIN' || role === 'SYSTEM_ADMIN'))
}

export function isSystemAdmin(user) {
  return Boolean(user?.roles?.includes('SYSTEM_ADMIN'))
}

export function formatDateTime(value, withYear = false) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    ...(withYear ? { year: 'numeric' } : {}),
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatFullDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

export function formatReservationRange(start, end) {
  if (!start || !end) return '—'
  const startDate = new Date(start)
  const endDate = new Date(end)
  const day = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(startDate)
  const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${day} ${time.format(startDate)}–${time.format(endDate)}`
}

export function localDateValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function todayValue() {
  return localDateValue(new Date())
}

export function addDays(date, days) {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function initials(name = '') {
  return name.trim().slice(-2) || '用户'
}

export function cx(...values) {
  return values.filter(Boolean).join(' ')
}
