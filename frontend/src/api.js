const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, code = 'ERROR', status = 0) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, params, token = localStorage.getItem('labdesk_token') } = options
  let url = `${API_BASE}${path}`
  if (params) {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, value)
    })
    const suffix = query.toString()
    if (suffix) url += `?${suffix}`
  }

  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('无法连接后端服务，请确认后端已启动', 'NETWORK_ERROR')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError('服务器返回了无法识别的内容', 'INVALID_RESPONSE', response.status)
  }

  if (!response.ok || !payload.success) {
    if (response.status === 401 && path !== '/auth/login') {
      window.dispatchEvent(new CustomEvent('labdesk:unauthorized'))
    }
    throw new ApiError(payload.message || '请求失败', payload.code, response.status)
  }
  return payload
}

export function api(path, options) {
  return apiRequest(path, options).then((payload) => payload.data)
}
