// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, apiRequest } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('API 客户端', () => {
  it('自动携带 JWT、编码查询参数并返回统一响应中的数据', async () => {
    localStorage.setItem('labdesk_token', 'signed-token')
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ success: true, code: 'OK', data: [{ id: 1 }] }),
    })
    vi.stubGlobal('fetch', fetchMock)
    const result = await api('/equipments', { params: { status: 'AVAILABLE', keyword: '光谱', empty: '' } })
    expect(result).toEqual([{ id: 1 }])
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toContain('/api/equipments?')
    expect(url).toContain('status=AVAILABLE')
    expect(url).toContain('keyword=%E5%85%89%E8%B0%B1')
    expect(url).not.toContain('empty=')
    expect(options.headers.Authorization).toBe('Bearer signed-token')
  })

  it('把业务冲突转换为带错误码的 ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 409,
      json: async () => ({ success: false, code: 'TIME_CONFLICT', message: '该时段已被预约' }),
    }))
    await expect(apiRequest('/reservations', { method: 'POST', body: {} })).rejects.toMatchObject({
      name: 'ApiError', code: 'TIME_CONFLICT', status: 409, message: '该时段已被预约',
    })
  })

  it('受保护请求返回 401 时通知应用清理登录状态', async () => {
    localStorage.setItem('labdesk_token', 'expired-token')
    const listener = vi.fn()
    window.addEventListener('labdesk:unauthorized', listener, { once: true })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 401,
      json: async () => ({ success: false, code: 'UNAUTHORIZED', message: '登录已失效' }),
    }))
    await expect(apiRequest('/dashboard')).rejects.toBeInstanceOf(ApiError)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
