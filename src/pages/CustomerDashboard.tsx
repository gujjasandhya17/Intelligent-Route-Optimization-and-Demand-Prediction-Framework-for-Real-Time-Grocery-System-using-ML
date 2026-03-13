/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { AnimatePresence, motion } from 'framer-motion'
import {
    CheckCircle,
    Clock,
    MapPin,
    Minus,
    Package,
    Plus,
    Search,
    ShoppingCart,
    Truck,
    X
} from 'lucide-react'
import { useContext, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { io, type Socket } from 'socket.io-client'
import { AuthContext } from '../context/AuthContext'

export function CustomerDashboard() {
  const { user } = useContext(AuthContext)
  const navigate = useNavigate()
  const [products, setProducts] = useState<any[]>([])
  const [orders, setOrders] = useState<any[]>([])
  const [deliveriesByOrder, setDeliveriesByOrder] = useState<Record<string, any>>({})
  const [cart, setCart] = useState<{ productId: string; quantity: number }[]>([])
  const [deliveryAddress, setDeliveryAddress] = useState('123 Main Street, Apt 4B, Los Angeles, CA 90001')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [showCart, setShowCart] = useState(false)
  const [activeTab, setActiveTab] = useState<'shop' | 'orders'>('shop')
  const socketRef = useRef<Socket | null>(null)

  async function fetchProducts() {
    try {
      const res = await fetch('http://localhost:5000/api/products')
      const data = await res.json()
      if (res.ok) setProducts(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (activeTab !== 'shop') return

    const intervalId = window.setInterval(() => {
      fetchProducts()
    }, 15000)

    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') {
        fetchProducts()
      }
    }

    window.addEventListener('focus', refreshOnFocus)
    document.addEventListener('visibilitychange', refreshOnFocus)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', refreshOnFocus)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [activeTab])

  async function fetchMyOrders() {
    try {
      const res = await fetch('http://localhost:5000/api/orders/my', {
        headers: { Authorization: `Bearer ${user?.token}` }
      })
      const data = await res.json()
      if (res.ok) {
        setOrders(data)
        await fetchDeliveriesForOrders(data)
      }
    } catch (err) {
      console.error(err)
    }
  }

  async function fetchDeliveriesForOrders(orderList: any[]) {
    if (!user?.token || orderList.length === 0) {
      setDeliveriesByOrder({})
      return
    }

    try {
      const results = await Promise.all(
        orderList.map(async (order) => {
          const res = await fetch(`http://localhost:5000/api/deliveries/order/${order._id}`, {
            headers: { Authorization: `Bearer ${user?.token}` }
          })

          if (!res.ok) return null
          const delivery = await res.json()
          return [order._id, delivery] as const
        })
      )

      const map = Object.fromEntries(results.filter(Boolean) as Array<readonly [string, any]>)
      setDeliveriesByOrder(map)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (activeTab === 'shop') fetchProducts()
    if (activeTab === 'orders' && user?.token) fetchMyOrders()
  }, [activeTab, user])

  useEffect(() => {
    if (!user && activeTab === 'orders') {
      setActiveTab('shop')
    }
  }, [user, activeTab])

  useEffect(() => {
    if (!user?.token) return

    const socket = io('http://localhost:5000')
    socketRef.current = socket

    socket.on('orderStatusUpdated', ({ orderId, status }) => {
      setOrders((prev) => prev.map((order) => String(order._id) === String(orderId) ? { ...order, status } : order))
    })

    socket.on('deliveryLocationUpdated', ({ orderId, location, deliveryStatus }) => {
      setDeliveriesByOrder((prev) => {
        const current = prev[orderId] || {}
        return {
          ...prev,
          [orderId]: {
            ...current,
            status: deliveryStatus || current.status,
            currentLocation: location,
          },
        }
      })
    })

    socket.on('deliveryAssigned', ({ orderId }) => {
      if (orderId) {
        fetchMyOrders()
      }
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [user?.token])

  useEffect(() => {
    if (!socketRef.current) return
    orders.forEach((order) => {
      socketRef.current?.emit('joinOrderRoom', { orderId: order._id })
    })
  }, [orders])

  const handlePlaceOrder = async () => {
    if (!user?.token) {
      alert('Please login to place an order')
      navigate('/login')
      return
    }

    if (cart.length === 0) return
    if (!deliveryAddress.trim()) {
      alert('Please enter a delivery address')
      return
    }

    try {
      const res = await fetch('http://localhost:5000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          items: cart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
          deliveryAddress
        })
      })

      const data = await res.json()

      if (!res.ok) {
        alert(data.message || 'Failed to place order')
        return
      }

      setCart([])
      setShowCart(false)
      setActiveTab('orders')
      fetchMyOrders()
    } catch (err) {
      console.error(err)
      alert('Failed to place order')
    }
  }

  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category || 'General')))]

  const filteredProducts = products.filter(
    (product) =>
      (selectedCategory === 'All' || (product.category || 'General') === selectedCategory) &&
      product.name.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const cartTotal = cart.reduce((total, item) => {
    const product = products.find((p) => p._id === item.productId)
    return total + (product?.price || 0) * item.quantity
  }, 0)

  const cartItemCount = cart.reduce((total, item) => total + item.quantity, 0)

  const addToCart = (productId: string) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId)
      if (existing) {
        return prev.map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      return [...prev, { productId, quantity: 1 }]
    })
  }

  const removeFromCart = (productId: string) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId)
      if (existing && existing.quantity > 1) {
        return prev.map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity - 1 } : item
        )
      }
      return prev.filter((item) => item.productId !== productId)
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'
      case 'in-transit': return 'text-blue-400 bg-blue-500/10 border-blue-500/30'
      case 'preparing': return 'text-amber-400 bg-amber-500/10 border-amber-500/30'
      default: return 'text-slate-400 bg-slate-500/10 border-slate-500/30'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered': return CheckCircle
      case 'in-transit': return Truck
      case 'preparing': return Package
      default: return Clock
    }
  }

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Customer Portal</h1>
          <p className="text-slate-400">Shop groceries and track your deliveries</p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-4 mb-8">
          <button
            onClick={() => setActiveTab('shop')}
            className={`px-6 py-3 rounded-xl font-medium transition-all ${activeTab === 'shop'
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
          >
            <ShoppingCart className="w-5 h-5 inline mr-2" />
            Shop
          </button>
          {user && (
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-6 py-3 rounded-xl font-medium transition-all ${activeTab === 'orders'
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                }`}
            >
              <Package className="w-5 h-5 inline mr-2" />
              My Orders
            </button>
          )}
        </div>

        {activeTab === 'shop' && (
          <>
            {!user && (
              <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/30 rounded-xl text-indigo-200 flex items-center justify-between gap-4">
                <span>Browse products freely. Login is required to add to cart and place orders.</span>
                <button
                  onClick={() => navigate('/login')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white text-sm font-medium"
                >
                  Login
                </button>
              </div>
            )}

            {/* Search and Filter Bar */}
            <div className="flex flex-col md:flex-row gap-4 mb-8">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-900/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500/50"
                />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-4 py-2 rounded-lg whitespace-nowrap transition-all ${selectedCategory === category
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                        : 'bg-slate-800/50 text-slate-400 border border-slate-700/50 hover:border-slate-600'
                      }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
              {filteredProducts.length === 0 ? (
                <p className="text-slate-400 col-span-full">No products found. (Admins have not added any yet!)</p>
              ) : filteredProducts.map((product) => {
                const cartItem = cart.find((item) => item.productId === product._id)
                return (
                  <motion.div
                    key={product._id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative group"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />
                    <div className="relative p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl hover:border-indigo-500/50 transition-all duration-300">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-32 object-cover rounded-xl mb-4"
                        />
                      ) : (
                        <div className="text-6xl mb-4 text-center">🛒</div>
                      )}
                      <div className="text-xs text-indigo-400 font-medium mb-1">{product.category || 'General'}</div>
                      <h3 className="text-lg font-bold text-white mb-2">{product.name}</h3>
                      <p className="text-xs text-slate-400 mb-4 truncate">{product.description || 'No description'}</p>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-2xl font-bold text-emerald-400">${product.price.toFixed(2)}</span>
                        <span className={`text-xs font-medium ${Number(product.stockQuantity ?? 0) > 0 ? 'text-emerald-300' : 'text-red-300'}`}>
                          {Number(product.stockQuantity ?? 0) > 0 ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </div>
                      {!user ? (
                        <button
                          onClick={() => navigate('/login')}
                          className="w-full py-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 font-semibold hover:bg-slate-700 transition-colors"
                        >
                          Login to Order
                        </button>
                      ) : Number(product.stockQuantity ?? 0) <= 0 ? (
                        <button
                          disabled
                          className="w-full py-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-500 font-semibold cursor-not-allowed"
                        >
                          Out of Stock
                        </button>
                      ) : cartItem ? (
                        <div className="flex items-center justify-between">
                          <button
                            onClick={() => removeFromCart(product._id)}
                            className="p-2 bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="text-white font-semibold">{cartItem.quantity}</span>
                          <button
                            onClick={() => addToCart(product._id)}
                            className="p-2 bg-indigo-500 rounded-lg hover:bg-indigo-600 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(product._id)}
                          className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl text-white font-semibold hover:scale-105 transition-transform flex items-center justify-center space-x-2"
                        >
                          <Plus className="w-5 h-5" />
                          <span>Add to Cart</span>
                        </button>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            {orders.map((order) => {
              const StatusIcon = getStatusIcon(order.status)
              const delivery = deliveriesByOrder[order._id]
              return (
                <motion.div
                  key={order._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="relative group"
                >
                  <div className="relative p-6 bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl hover:border-indigo-500/50 transition-all">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start space-x-4">
                        <div className={`p-3 rounded-xl ${getStatusColor(order.status)} border`}>
                          <StatusIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="text-sm text-slate-400 mb-1">Order #{order._id?.slice(-6)}</div>
                          <h3 className="text-lg font-bold text-white mb-2">{order.deliveryAddress}</h3>
                          <div className="flex flex-wrap gap-2">
                            {order.items.map((item: any, idx: number) => (
                              <span key={idx} className="px-3 py-1 bg-slate-800 rounded-lg text-sm text-slate-300">
                                {item.name} x{item.quantity}
                              </span>
                            ))}
                          </div>
                          {delivery?.agent?.name && (
                            <div className="text-sm text-slate-400 mt-2">Driver: {delivery.agent.name}</div>
                          )}
                          {delivery?.currentLocation?.lat && delivery?.currentLocation?.lng && (
                            <div className="text-xs text-indigo-300 mt-1">
                              Live Location: {delivery.currentLocation.lat.toFixed(4)}, {delivery.currentLocation.lng.toFixed(4)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="text-2xl font-bold text-emerald-400">${order.total.toFixed(2)}</div>
                        <div className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
                          {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </div>
                        <div className="flex items-center text-slate-400 text-sm">
                          <Clock className="w-4 h-4 mr-1" />
                          {new Date(order.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )
            })}
            {orders.length === 0 && <p className="text-slate-400">No orders placed yet.</p>}
          </div>
        )}

        {/* Floating Cart Button */}
        <AnimatePresence>
          {user && cartItemCount > 0 && (
            <motion.button
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              onClick={() => setShowCart(true)}
              className="fixed bottom-8 right-8 p-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl shadow-2xl shadow-indigo-500/25 hover:scale-105 transition-transform z-50"
            >
              <div className="relative">
                <ShoppingCart className="w-6 h-6 text-white" />
                <span className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 rounded-full text-white text-xs font-bold flex items-center justify-center">
                  {cartItemCount}
                </span>
              </div>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Cart Sidebar */}
        <AnimatePresence>
          {user && showCart && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowCart(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
              />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                className="fixed right-0 top-0 h-full w-full max-w-md bg-slate-900 border-l border-slate-700/50 z-50 p-6 overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-bold text-white">Your Cart</h2>
                  <button
                    onClick={() => setShowCart(false)}
                    className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <X className="w-6 h-6 text-slate-400" />
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div className="text-center py-12">
                    <ShoppingCart className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                    <p className="text-slate-400">Your cart is empty</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-4 mb-8">
                      {cart.map((item) => {
                        const product = products.find((p) => p._id === item.productId)
                        if (!product) return null
                        return (
                          <div key={item.productId} className="flex items-center space-x-4 p-4 bg-slate-800/50 rounded-xl">
                            <span className="text-4xl">🛒</span>
                            <div className="flex-1">
                              <h4 className="text-white font-semibold">{product.name}</h4>
                              <div className="text-indigo-400">${product.price.toFixed(2)}</div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => removeFromCart(product._id)}
                                className="p-2 bg-slate-700 rounded-lg hover:bg-slate-600"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span className="text-white font-medium w-8 text-center">{item.quantity}</span>
                              <button
                                onClick={() => addToCart(product._id)}
                                className="p-2 bg-indigo-500 rounded-lg hover:bg-indigo-600"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="border-t border-slate-700 pt-6">
                      <div className="mb-4">
                        <label className="block text-slate-400 text-sm mb-2">Delivery Address</label>
                        <textarea
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          className="w-full p-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500/50"
                          rows={3}
                          placeholder="Enter delivery address"
                        />
                      </div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-slate-400">Subtotal</span>
                        <span className="text-white font-semibold">${cartTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-slate-400">Delivery</span>
                        <span className="text-emerald-400 font-semibold">Free</span>
                      </div>
                      <div className="flex items-center justify-between mb-6 text-xl">
                        <span className="text-white font-bold">Total</span>
                        <span className="text-emerald-400 font-bold">${cartTotal.toFixed(2)}</span>
                      </div>
                      <button
                        onClick={handlePlaceOrder}
                        className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl text-white font-semibold hover:scale-105 transition-transform flex items-center justify-center space-x-2"
                      >
                        <MapPin className="w-5 h-5" />
                        <span>Place Order</span>
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}