/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { motion } from 'framer-motion'
import {
    Activity,
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    Brain,
    Clock,
    Map,
    Plus,
    ShoppingCart,
    Trash2,
    TrendingUp,
    Truck
} from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { AuthContext } from '../context/AuthContext'
export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'overview' | 'demand' | 'routes' | 'inventory'>('overview')
  const { user } = useContext(AuthContext)

  const [products, setProducts] = useState<any[]>([])
  const [newProduct, setNewProduct] = useState({
    name: '',
    price: '',
    category: 'General',
    image: '',
    description: '',
    stockQuantity: '0',
  })
  
  const [orders, setOrders] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [deliveries, setDeliveries] = useState<any[]>([])
  const [selectedDrivers, setSelectedDrivers] = useState<Record<string, string>>({})
  const [demandPredictions, setDemandPredictions] = useState<any[]>([])
  const [optimizedRoute, setOptimizedRoute] = useState<any>(null)
  const socketRef = useRef<Socket | null>(null)
  const [dashboardData, setDashboardData] = useState({
    totalOrders: 0,
    revenue: 0,
    activeDrivers: 0,
    predictedDemand: 0,
    routeSummary: {
      totalDistanceKm: 0,
      estimatedTravelMinutes: 0,
      stops: 0,
    },
  })

  async function fetchDashboardMetrics() {
    try {
      const res = await fetch('http://localhost:5000/api/dashboard', {
        headers: { Authorization: `Bearer ${user?.token}` }
      })

      if (res.ok) {
        const data = await res.json()
        setDashboardData({
          totalOrders: Number(data.totalOrders || 0),
          revenue: Number(data.revenue || 0),
          activeDrivers: Number(data.activeDrivers || 0),
          predictedDemand: Number(data.predictedDemand || 0),
          routeSummary: {
            totalDistanceKm: Number(data.routeSummary?.totalDistanceKm || 0),
            estimatedTravelMinutes: Number(data.routeSummary?.estimatedTravelMinutes || 0),
            stops: Number(data.routeSummary?.stops || 0),
          },
        })
      }
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchOrdersAndDrivers() {
    try {
      const auth = { headers: { Authorization: `Bearer ${user?.token}` } }
      const [ordersRes, driversRes, deliveriesRes] = await Promise.all([
        fetch('http://localhost:5000/api/orders', auth),
        fetch('http://localhost:5000/api/auth/drivers', auth),
        fetch('http://localhost:5000/api/deliveries/my', auth)
      ])
      if (ordersRes.ok) setOrders(await ordersRes.json())
      if (driversRes.ok) setDrivers(await driversRes.json())
      if (deliveriesRes.ok) setDeliveries(await deliveriesRes.json())
    } catch (err) { console.error(err) }
  }

  const getDeliveryForOrder = (orderId: string) => deliveries.find((delivery) => String(delivery.order?._id) === String(orderId))

  const handleAssignDriver = async (orderId: string) => {
    const delivery = getDeliveryForOrder(orderId)
    const selectedDriverId = selectedDrivers[orderId]

    if (!delivery?._id) {
      alert('Delivery not found for this order')
      return
    }

    if (!selectedDriverId) {
      alert('Select a driver before assigning')
      return
    }

    try {
      const res = await fetch(`http://localhost:5000/api/deliveries/${delivery._id}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ agentId: selectedDriverId })
      })

      if (res.ok) {
        fetchOrdersAndDrivers()
        fetchDashboardMetrics()
      } else {
        const err = await res.json()
        alert(err.message || 'Failed to assign driver')
      }
    } catch (err) {
      console.error(err)
    }
  }

  const updateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await fetch(`http://localhost:5000/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ status })
      })

      if (res.ok) {
        fetchOrdersAndDrivers()
        fetchDashboardMetrics()
      } else {
        const err = await res.json()
        alert(err.message || 'Failed to update order status')
      }
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchDemandPredictions() {
    try {
      const res = await fetch('http://localhost:5000/api/dashboard/demand', {
        headers: { Authorization: `Bearer ${user?.token}` }
      })
      if (res.ok) setDemandPredictions(await res.json())
    } catch (err) { console.error(err) }
  }

  async function fetchRoute() {
    try {
      const res = await fetch('http://localhost:5000/api/dashboard/route', {
        headers: { Authorization: `Bearer ${user?.token}` }
      })
      if (res.ok) setOptimizedRoute(await res.json())
    } catch (err) { console.error(err) }
  }

  async function fetchProducts() {
    try {
      const res = await fetch('http://localhost:5000/api/products', {
        headers: { Authorization: `Bearer ${user?.token}` }
      })
      const data = await res.json()
      if (res.ok) setProducts(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (user?.token) {
      if (activeTab === 'inventory') fetchProducts()
      else if (activeTab === 'overview') {
        fetchOrdersAndDrivers()
        fetchDashboardMetrics()
      }
      else if (activeTab === 'demand') fetchDemandPredictions()
      else if (activeTab === 'routes') fetchRoute()
    }
  }, [activeTab, user])

  useEffect(() => {
    if (!user?.token || activeTab !== 'overview') return

    const refresh = () => {
      fetchOrdersAndDrivers()
      fetchDashboardMetrics()
    }

    refresh()
    const interval = setInterval(refresh, 5000)

    return () => clearInterval(interval)
  }, [activeTab, user?.token])

  useEffect(() => {
    if (!user?.token) return

    const socket = io('http://localhost:5000')
    socketRef.current = socket

    const refreshOverview = () => {
      if (activeTab !== 'overview') return
      fetchOrdersAndDrivers()
      fetchDashboardMetrics()
    }

    socket.on('adminOrderCreated', refreshOverview)
    socket.on('adminOrderUpdated', refreshOverview)
    socket.on('adminDeliveryUpdated', refreshOverview)
    socket.on('adminDriverStatusChanged', refreshOverview)

    return () => {
      socket.off('adminOrderCreated', refreshOverview)
      socket.off('adminOrderUpdated', refreshOverview)
      socket.off('adminDeliveryUpdated', refreshOverview)
      socket.off('adminDriverStatusChanged', refreshOverview)
      socket.disconnect()
      socketRef.current = null
    }
  }, [user?.token, activeTab])

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch('http://localhost:5000/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          name: newProduct.name,
          price: Number(newProduct.price),
          category: newProduct.category,
          image: newProduct.image,
          description: newProduct.description,
          stockQuantity: Number(newProduct.stockQuantity)
        })
      })
      if (res.ok) {
        setNewProduct({
          name: '',
          price: '',
          category: 'General',
          image: '',
          description: '',
          stockQuantity: '0',
        })
        fetchProducts()
      } else {
        const err = await res.json()
        alert(err.message)
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:5000/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user?.token}` }
      })
      if (res.ok) fetchProducts()
    } catch (err) {
      console.error(err)
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'demand', label: 'Demand Prediction', icon: Brain },
    { id: 'routes', label: 'Route Optimization', icon: Map },
    { id: 'inventory', label: 'Inventory', icon: ShoppingCart },
  ]

  const stats = [
    {
      label: 'Total Orders',
      value: dashboardData.totalOrders.toLocaleString(),
      change: 'Live',
      icon: ShoppingCart,
      color: 'indigo'
    },
    {
      label: 'Active Drivers',
      value: dashboardData.activeDrivers.toString(),
      change: 'Live',
      icon: Truck,
      color: 'emerald'
    },
    {
      label: 'Revenue',
      value: `$${dashboardData.revenue.toFixed(2)}`,
      change: 'Live',
      icon: TrendingUp,
      color: 'purple'
    },
    {
      label: 'Predicted Demand',
      value: `${dashboardData.predictedDemand}`,
      change: 'Daily',
      icon: Clock,
      color: 'amber'
    },
  ]

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Admin Dashboard</h1>
          <p className="text-slate-400">Monitor operations, predictions, and optimize routes</p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-2 mb-8 overflow-x-auto pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center space-x-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${activeTab === tab.id
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                  }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, index) => {
                const Icon = stat.icon
                const isPositive = stat.change.startsWith('+')
                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="relative group"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-slate-800/50 to-slate-900/50 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                    <div className="relative p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl hover:border-${stat.color}-500/50 transition-all">
                      <div className="flex items-center justify-between mb-4">
                        <div className={`w-12 h-12 rounded-xl bg-${stat.color}-500/20 flex items-center justify-center`}>
                          <Icon className={`w-6 h-6 text-${stat.color}-400`} />
                        </div>
                        <div className={`flex items-center space-x-1 ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                          {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                          <span className="text-sm font-medium">{stat.change}</span>
                        </div>
                      </div>
                      <div className="text-3xl font-bold text-white mb-1">{stat.value}</div>
                      <div className="text-slate-400">{stat.label}</div>
                    </div>
                  </motion.div>
                )
              })}
            </div>

            {/* Orders and Drivers Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Recent Orders */}
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                  <ShoppingCart className="w-5 h-5 mr-2 text-indigo-400" />
                  Recent Orders
                </h3>
                <div className="space-y-4">
                  {orders.slice(0, 4).map((order: any, index: number) => (
                    <motion.div
                      key={order._id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-center justify-between p-4 bg-slate-800/50 rounded-xl hover:bg-slate-800 transition-colors"
                    >
                      <div>
                        <div className="text-white font-semibold">Order #{order._id?.slice(-6)}</div>
                        <div className="text-sm text-slate-400">{order.user?.name || 'Customer'}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          Driver: {getDeliveryForOrder(order._id)?.agent?.name || 'Unassigned'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`px-3 py-1 rounded-full text-xs font-medium ${order.status === 'delivered' ? 'bg-emerald-500/20 text-emerald-400' :
                            order.status === 'in-transit' ? 'bg-blue-500/20 text-blue-400' :
                              order.status === 'preparing' ? 'bg-amber-500/20 text-amber-400' :
                                'bg-slate-500/20 text-slate-400'
                          }`}>
                          {order.status}
                        </div>
                        <div className="text-sm text-white font-semibold mt-1">${order.total.toFixed(2)}</div>
                        <div className="flex gap-2 mt-2 justify-end">
                          <button
                            onClick={() => updateOrderStatus(order._id, 'preparing')}
                            className="text-xs px-2 py-1 rounded bg-amber-500/20 text-amber-300"
                          >
                            Preparing
                          </button>
                          <button
                            onClick={() => updateOrderStatus(order._id, 'in-transit')}
                            className="text-xs px-2 py-1 rounded bg-blue-500/20 text-blue-300"
                          >
                            In Transit
                          </button>
                          <button
                            onClick={() => updateOrderStatus(order._id, 'delivered')}
                            className="text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-300"
                          >
                            Delivered
                          </button>
                        </div>
                        <div className="flex gap-2 mt-2 justify-end">
                          <select
                            value={selectedDrivers[order._id] || ''}
                            onChange={(e) => setSelectedDrivers((prev) => ({ ...prev, [order._id]: e.target.value }))}
                            className="text-xs bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
                          >
                            <option value="">Select driver</option>
                            {drivers.map((driver: any) => (
                              <option key={driver._id} value={driver._id}>{driver.name}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleAssignDriver(order._id)}
                            className="text-xs px-2 py-1 rounded bg-indigo-500/20 text-indigo-300"
                          >
                            Assign
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                  {orders.length === 0 && <p className="text-slate-400">No orders yet.</p>}
                </div>
              </div>

              {/* Driver Status */}
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                  <Truck className="w-5 h-5 mr-2 text-emerald-400" />
                  Driver Status
                </h3>
                <div className="space-y-4">
                  {drivers.map((driver: any, index: number) => (
                    (() => {
                      const isDelivering = deliveries.some((delivery) => String(delivery.agent?._id) === String(driver._id) && delivery.status !== 'delivered')
                      return (
                    <motion.div
                      key={driver._id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-center justify-between p-4 bg-slate-800/50 rounded-xl hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center space-x-3">
                        <div className={`w-3 h-3 rounded-full ${isDelivering ? 'bg-blue-400' : 'bg-emerald-400'
                          }`} />
                        <div>
                          <div className="text-white font-semibold">{driver.name}</div>
                          <div className="text-sm text-slate-400">{driver.email}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-indigo-300 font-semibold">
                          {deliveries.filter((delivery) => String(delivery.agent?._id) === String(driver._id) && delivery.status !== 'delivered').length} active
                        </div>
                        <div className={`px-3 py-1 rounded-full text-xs font-medium ${isDelivering ? 'bg-blue-500/20 text-blue-400' : 'bg-emerald-500/20 text-emerald-400'
                          }`}>
                          {isDelivering ? 'delivering' : 'available'}
                        </div>
                      </div>
                    </motion.div>
                      )
                    })()
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'demand' && (
          <div className="space-y-8">
            {/* Demand Prediction Chart */}
            <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-white flex items-center">
                  <Brain className="w-5 h-5 mr-2 text-purple-400" />
                  Demand Prediction - Organic Apples
                </h3>
                <div className="flex items-center space-x-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-indigo-500" />
                    <span className="text-slate-400">Predicted</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-3 h-3 rounded-full bg-emerald-500" />
                    <span className="text-slate-400">Actual</span>
                  </div>
                </div>
              </div>

              <div className="relative h-80">
                {/* Y-axis labels */}
                <div className="absolute left-0 top-0 bottom-8 w-12 flex flex-col justify-between text-xs text-slate-500">
                  <span>70</span>
                  <span>60</span>
                  <span>50</span>
                  <span>40</span>
                  <span>30</span>
                  <span>20</span>
                  <span>10</span>
                  <span>0</span>
                </div>

                {/* Chart area */}
                <div className="ml-12 h-full">
                  <div className="relative h-full border-l border-b border-slate-700">
                    {/* Grid lines */}
                    {[...Array(7)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-full border-t border-slate-700/30"
                        style={{ bottom: `${i * 14.28}%` }}
                      />
                    ))}

                    {/* Predicted bars */}
                    {demandPredictions.map((data: any, index: number) => {
                      const height = (data.predicted / 70) * 100
                      return (
                        <motion.div
                          key={index}
                          initial={{ height: 0 }}
                          animate={{ height: `${height}%` }}
                          transition={{ duration: 0.6, delay: index * 0.05 }}
                          className="absolute bottom-0 bg-gradient-to-t from-indigo-600 to-indigo-400 rounded-t-lg hover:from-indigo-500 hover:to-indigo-300 transition-colors cursor-pointer group"
                          style={{ left: `${(index / demandPredictions.length) * 100}%`, width: `${100 / demandPredictions.length - 2}%` }}
                        >
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-800 rounded text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                            {data.predicted} units
                          </div>
                        </motion.div>
                      )
                    })}

                    {/* Actual bars */}
                    {demandPredictions.filter((d: any) => d.actual !== null).map((data: any, index: number) => {
                      const height = (data.actual! / 70) * 100
                      return (
                        <motion.div
                          key={`actual-${index}`}
                          initial={{ height: 0 }}
                          animate={{ height: `${height}%` }}
                          transition={{ duration: 0.6, delay: index * 0.05 + 0.2 }}
                          className="absolute bottom-0 bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-lg opacity-80"
                          style={{ left: `${(index / demandPredictions.length) * 100}%`, width: `${100 / demandPredictions.length - 2}%`, marginLeft: '20%' }}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* X-axis labels */}
              <div className="ml-12 mt-4 flex justify-between text-xs text-slate-500">
                {demandPredictions.map((data: any, index: number) => (
                  <span key={index}>{data.hour}:00</span>
                ))}
              </div>
            </div>

            {/* Model Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <Activity className="w-8 h-8 text-purple-400 mb-4" />
                <h4 className="text-lg font-bold text-white mb-2">Model Type</h4>
                <p className="text-slate-400">LSTM Neural Network with attention mechanism for time series forecasting</p>
              </div>
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <TrendingUp className="w-8 h-8 text-emerald-400 mb-4" />
                <h4 className="text-lg font-bold text-white mb-2">Accuracy</h4>
                <p className="text-3xl font-bold text-emerald-400 mb-2">94.2%</p>
                <p className="text-slate-400">Based on last 30 days validation</p>
              </div>
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <Brain className="w-8 h-8 text-indigo-400 mb-4" />
                <h4 className="text-lg font-bold text-white mb-2">Features Used</h4>
                <p className="text-slate-400">Historical sales, time of day, day of week, weather, holidays, events</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'routes' && (
          <div className="space-y-8">
            {/* Route Optimization Visualization */}
            <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-white flex items-center">
                  <Map className="w-5 h-5 mr-2 text-emerald-400" />
                  Optimized Route - Driver DRV-001
                </h3>
                <div className="flex items-center space-x-4">
                  <div className="text-sm text-slate-400">
                    <span className="text-white font-semibold">{optimizedRoute?.estimatedTravelTime || 0}</span> min
                  </div>
                  <div className="text-sm text-slate-400">
                    <span className="text-white font-semibold">{optimizedRoute?.totalDistance || 0}</span> km
                  </div>
                  <div className="text-sm text-emerald-400">
                    <span className="font-semibold">{optimizedRoute?.fuelSavings || 0}%</span> fuel saved
                  </div>
                </div>
              </div>

              {/* Map Visualization */}
              <div className="relative h-96 bg-slate-800/50 rounded-xl overflow-hidden">
                {/* Grid background */}
                <div className="absolute inset-0" style={{
                  backgroundImage: `
                    linear-gradient(rgba(99, 102, 241, 0.1) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(99, 102, 241, 0.1) 1px, transparent 1px)
                  `,
                  backgroundSize: '40px 40px'
                }} />

                {/* Route path */}
                <svg className="absolute inset-0 w-full h-full">
                  <defs>
                    <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#a855f7" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 100 300 Q 200 200 300 150 T 500 100 T 700 200"
                    stroke="url(#routeGradient)"
                    strokeWidth="4"
                    fill="none"
                    strokeLinecap="round"
                    className="animate-pulse"
                  />
                </svg>

                {/* Driver location */}
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute w-8 h-8 bg-blue-500 rounded-full border-4 border-blue-300 shadow-lg shadow-blue-500/50"
                  style={{ left: '15%', top: '75%' }}
                >
                  <Truck className="w-4 h-4 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </motion.div>

                {/* Delivery points */}
                {optimizedRoute?.optimizedRoute && optimizedRoute.optimizedRoute.map((stop: any, index: number) => {
                  const positions = [
                    { left: '35%', top: '35%' },
                    { left: '55%', top: '22%' },
                    { left: '75%', top: '48%' }
                  ]
                  return (
                    <motion.div
                      key={stop.order_id}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: index * 0.2 }}
                      className="absolute w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full border-4 border-white/20 shadow-lg shadow-indigo-500/30 flex items-center justify-center text-white font-bold"
                      style={{ left: positions[index].left, top: positions[index].top }}
                    >
                      {index + 1}
                    </motion.div>
                  )
                })}

                {/* Legend */}
                <div className="absolute bottom-4 left-4 bg-slate-900/90 backdrop-blur-xl rounded-lg p-3 border border-slate-700">
                  <div className="flex items-center space-x-4 text-sm">
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-blue-500 rounded-full" />
                      <span className="text-slate-300">Driver</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full" />
                      <span className="text-slate-300">Delivery</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Route Steps */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                {optimizedRoute?.optimizedRoute && optimizedRoute.optimizedRoute.map((stop: any, index: number) => (
                  <motion.div
                    key={stop.order_id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="p-4 bg-slate-800/50 rounded-xl border border-slate-700/50"
                  >
                    <div className="flex items-center space-x-3 mb-3">
                      <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
                        {index + 1}
                      </div>
                      <div>
                        <div className="text-white font-semibold">{stop.order_id}</div>
                        <div className="text-xs text-slate-400">{stop.address}</div>
                      </div>
                    </div>
                    <div className="text-sm text-slate-400">
                      <span className="text-indigo-400">Lat:</span> {stop.lat.toFixed(4)},
                      <span className="text-indigo-400 ml-2">Lng:</span> {stop.lng.toFixed(4)}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Algorithm Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <Map className="w-8 h-8 text-emerald-400 mb-4" />
                <h4 className="text-lg font-bold text-white mb-2">Algorithm</h4>
                <p className="text-slate-400">OSRM (Open Source Routing Machine) with real OpenStreetMap data for optimal route calculation</p>
              </div>
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl">
                <TrendingUp className="w-8 h-8 text-indigo-400 mb-4" />
                <h4 className="text-lg font-bold text-white mb-2">Optimization Results</h4>
                <p className="text-slate-400">Shortest path routing with distance and travel time optimization. Uses Nominatim for geocoding.</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Add New Product Form */}
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl col-span-1 h-fit">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                  <Plus className="w-5 h-5 mr-2 text-indigo-400" />
                  Add New Product
                </h3>
                <form onSubmit={handleAddProduct} className="flex flex-col gap-4">
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Product Name</label>
                    <input
                      type="text"
                      required
                      value={newProduct.name}
                      onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Price</label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={newProduct.price}
                      onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Category</label>
                    <input
                      type="text"
                      required
                      value={newProduct.category}
                      onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Image URL</label>
                    <input
                      type="url"
                      placeholder="https://example.com/image.jpg"
                      value={newProduct.image}
                      onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Stock Quantity</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={newProduct.stockQuantity}
                      onChange={(e) => setNewProduct({ ...newProduct, stockQuantity: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-slate-400 mb-1 block">Description</label>
                    <textarea
                      value={newProduct.description}
                      onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                      className="w-full p-3 bg-slate-800 rounded border-none outline-none focus:ring-2 focus:ring-indigo-500 text-white"
                      rows={3}
                    />
                  </div>
                  <button type="submit" className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded transition-colors w-full">
                    Add Product
                  </button>
                </form>
              </div>

              {/* Database Products List */}
              <div className="p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl col-span-1 lg:col-span-2">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center">
                  <ShoppingCart className="w-5 h-5 mr-2 text-amber-400" />
                  Database Products
                </h3>

                <div className="space-y-4">
                  {products.length === 0 ? (
                    <p className="text-slate-400">No products found in the database.</p>
                  ) : (
                    products.map((product, index) => (
                      <motion.div
                        key={product._id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="p-4 bg-slate-800/50 rounded-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-white font-semibold text-lg">{product.name}</div>
                          <div className="text-slate-400 text-sm mt-1">{product.description || 'No description'}</div>
                          <div className="text-xs text-indigo-300 mt-1">Category: {product.category || 'General'}</div>
                          <div className="text-xs text-amber-300 mt-1">Stock: {product.stockQuantity ?? 0}</div>
                          <div className="text-xs text-slate-500 mt-2">Added by: {product.adminId?.name || 'Admin'}</div>
                        </div>
                        <div className="flex flex-col items-end gap-3">
                          <span className="text-emerald-400 font-bold text-xl">${product.price.toFixed(2)}</span>
                          <button
                            onClick={() => handleDeleteProduct(product._id)}
                            className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}