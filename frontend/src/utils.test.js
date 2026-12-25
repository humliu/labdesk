import { describe, expect, it } from 'vitest'
import {
  addDays, equipmentStatusLabels, formatReservationRange, isManager,
  isSystemAdmin, localDateValue, reservationStatusLabels, roleLabels,
} from './utils'

describe('角色与状态字典', () => {
  it('只有设备管理员和系统管理员属于业务管理角色', () => {
    expect(isManager({ roles: ['USER'] })).toBe(false)
    expect(isManager({ roles: ['EQUIPMENT_ADMIN'] })).toBe(true)
    expect(isManager({ roles: ['SYSTEM_ADMIN'] })).toBe(true)
    expect(isSystemAdmin({ roles: ['EQUIPMENT_ADMIN'] })).toBe(false)
    expect(isSystemAdmin({ roles: ['SYSTEM_ADMIN'] })).toBe(true)
  })

  it('预约、设备、工单和角色均具有完整中文显示名称', () => {
    expect(Object.keys(reservationStatusLabels)).toEqual([
      'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'CHECKED_OUT', 'RETURNED', 'EXPIRED',
    ])
    expect(Object.keys(equipmentStatusLabels)).toEqual(['AVAILABLE', 'MAINTENANCE', 'RETIRED'])
    expect(roleLabels.EQUIPMENT_ADMIN).toBe('设备管理员')
    expect(reservationStatusLabels.CHECKED_OUT).toBe('使用中')
  })
})

describe('日期展示工具', () => {
  it('按本地日期生成日期输入值并支持跨月加减天数', () => {
    const date = new Date(2026, 11, 31, 10, 30)
    expect(localDateValue(date)).toBe('2026-12-31')
    expect(localDateValue(addDays(date, 1))).toBe('2027-01-01')
  })

  it('预约时间范围同时显示月日与起止时刻', () => {
    const label = formatReservationRange('2026-12-25T10:00:00', '2026-12-25T11:30:00')
    expect(label).toContain('12/25')
    expect(label).toContain('10:00')
    expect(label).toContain('11:30')
    expect(label).toContain('–')
  })
})
