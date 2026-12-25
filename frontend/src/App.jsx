import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import { isSystemAdmin } from './utils'
import AuditPage from './pages/AuditPage'
import DashboardPage from './pages/DashboardPage'
import EquipmentPage from './pages/EquipmentPage'
import LoginPage from './pages/LoginPage'
import ReservationsPage from './pages/ReservationsPage'
import UsersPage from './pages/UsersPage'
import WorkOrdersPage from './pages/WorkOrdersPage'

function Protected({ children }) {
  const { user, ready } = useAuth()
  if (!ready) return <div className="app-loading"><div className="brand-mark"><span className="spinner light" /></div><strong>LabDesk</strong><p>正在载入工作台...</p></div>
  if (!user) return <Navigate to="/login" replace />
  return children
}

function AdminOnly({ children }) {
  const { user } = useAuth()
  return isSystemAdmin(user) ? children : <Navigate to="/" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<DashboardPage />} />
        <Route path="equipment" element={<EquipmentPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="work-orders" element={<WorkOrdersPage />} />
        <Route path="users" element={<AdminOnly><UsersPage /></AdminOnly>} />
        <Route path="audit" element={<AdminOnly><AuditPage /></AdminOnly>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
