import { LayoutDashboard, LogIn, LogOut, Menu, ShoppingCart, Truck, X } from 'lucide-react'
import type { ComponentType, SVGProps } from 'react'
import { useContext, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AuthContext } from '../context/AuthContext'

type NavIcon = ComponentType<SVGProps<SVGSVGElement>>

export function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const { user, logout } = useContext(AuthContext)

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const getNavItems = () => {
    const items: Array<{ path: string; label: string; icon: NavIcon | null }> = [{ path: '/', label: 'Home', icon: null }]
    if (!user) {
      items.push({ path: '/login', label: 'Login', icon: LogIn })
    } else {
      if (user.role === 'admin') {
        items.push({ path: '/admin', label: 'Admin', icon: LayoutDashboard })
      } else if (user.role === 'driver') {
        items.push({ path: '/driver', label: 'Driver', icon: Truck })
      } else {
        items.push({ path: '/customer', label: 'Customer', icon: ShoppingCart })
      }
    }
    return items
  }

  const navItems = getNavItems()

  return (
    <nav className="sticky top-0 z-50 backdrop-blur-xl bg-slate-950/70 border-b border-indigo-500/20 text-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
              GroceryAI
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300 ${isActive
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  <span className="font-medium">{item.label}</span>
                </Link>
              )
            })}
            {user && (
              <button
                onClick={handleLogout}
                className="flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300 text-slate-400 hover:text-red-400 hover:bg-slate-800/50"
              >
                <LogOut className="w-4 h-4" />
                <span className="font-medium">Logout</span>
              </button>
            )}
            {user && (
              <div className="ml-4 pl-4 border-l border-slate-700 flex items-center">
                <span className="text-sm font-medium text-indigo-400">Hi, {user.name}</span>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/50"
          >
            {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Navigation */}
        {isOpen && (
          <div className="md:hidden py-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-300 ${isActive
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`}
                >
                  {Icon && <Icon className="w-5 h-5" />}
                  <span className="font-medium">{item.label}</span>
                </Link>
              )
            })}
            {user && (
              <button
                onClick={() => { setIsOpen(false); handleLogout() }}
                className="w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-300 text-slate-400 hover:text-red-400 hover:bg-slate-800/50 text-left"
              >
                <LogOut className="w-5 h-5" />
                <span className="font-medium">Logout</span>
              </button>
            )}
          </div>
        )}
      </div>
    </nav>
  )
}