import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api'

const AuthContext = createContext(null)

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('labdesk_user'))
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('labdesk_token')
    if (!token) {
      setUser(null)
      setReady(true)
      return
    }
    api('/auth/me')
      .then((current) => {
        setUser(current)
        localStorage.setItem('labdesk_user', JSON.stringify(current))
      })
      .catch(() => {
        localStorage.removeItem('labdesk_token')
        localStorage.removeItem('labdesk_user')
        setUser(null)
      })
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      localStorage.removeItem('labdesk_token')
      localStorage.removeItem('labdesk_user')
      setUser(null)
    }
    window.addEventListener('labdesk:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('labdesk:unauthorized', handleUnauthorized)
  }, [])

  const login = async (username, password) => {
    const result = await api('/auth/login', {
      method: 'POST',
      body: { username, password },
      token: null,
    })
    localStorage.setItem('labdesk_token', result.token)
    localStorage.setItem('labdesk_user', JSON.stringify(result.user))
    setUser(result.user)
    return result.user
  }

  const logout = () => {
    localStorage.removeItem('labdesk_token')
    localStorage.removeItem('labdesk_user')
    setUser(null)
  }

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
