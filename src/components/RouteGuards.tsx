import type { ReactNode } from 'react'
import { useContext } from 'react'
import { Navigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'

const getRoleHomePath = (role?: string) => {
  if (role === 'admin') return '/admin'
  if (role === 'driver') return '/driver'
  return '/customer'
}

export function ProtectedRoute({
  children,
  allowedRoles,
  allowGuests = false,
}: {
  children: ReactNode
  allowedRoles: string[]
  allowGuests?: boolean
}) {
  const { user } = useContext(AuthContext)

  if (!user) {
    if (allowGuests) return <>{children}</>
    return <Navigate to="/login" replace />
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />
  }

  return <>{children}</>
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user } = useContext(AuthContext)

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />
  }

  return <>{children}</>
}
