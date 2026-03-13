/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { motion } from 'framer-motion'
import { Clock, Map, MapPin, Navigation, Package, Route, Truck } from 'lucide-react'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { RouteMap } from '../components/RouteMap'
import { AuthContext } from '../context/AuthContext'

interface RouteData {
  success: boolean
  distance: string
  duration: string
  route: [number, number][]
  waypoints: any[]
  deliverySequence: {
    order: number
    address: string
    coordinates: { lat: number; lng: number }
  }[]
  warehouse: {
    lat: number
    lng: number
    address: string
  }
  deliveries?: any[]
}

export function DriverDashboard() {
  const { user } = useContext(AuthContext)
  const [deliveries, setDeliveries] = useState<any[]>([])
  const [locationSharing, setLocationSharing] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  
  // Route optimization state
  const [routeData, setRouteData] = useState<RouteData | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState<string | null>(null)
  const [driverLocation, setDriverLocation] = useState<{ lat: number; lng: number } | null>(null)

  const fetchMyDeliveries = async () => {
    if (!user?.token) return
    try {
      const res = await fetch('http://localhost:5000/api/deliveries/my', {
        headers: { Authorization: `Bearer ${user.token}` },
      })
      const data = await res.json()
      if (res.ok) setDeliveries(data)
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchMyDeliveries()
  }, [user?.token])

  useEffect(() => {
    if (!user?._id) return

    const socket = io('http://localhost:5000')
    socketRef.current = socket
    socket.emit('joinDriverRoom', { driverId: user._id })

    socket.on('deliveryAssigned', () => {
      fetchMyDeliveries()
    })

    socket.on('deliveryStatusUpdated', ({ deliveryId, status }) => {
      setDeliveries((prev) => prev.map((delivery) => String(delivery._id) === String(deliveryId)
        ? { ...delivery, status }
        : delivery))
    })

    socket.on('deliveryLocationUpdated', ({ deliveryId, location }) => {
      setDeliveries((prev) => prev.map((delivery) => String(delivery._id) === String(deliveryId)
        ? { ...delivery, currentLocation: location }
        : delivery))
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [user?._id])

  useEffect(() => {
    if (!locationSharing) return
    const interval = setInterval(() => {
      updateCurrentLocation()
    }, 10000)
    return () => clearInterval(interval)
  }, [locationSharing, deliveries])

  const activeDelivery = useMemo(() => {
    return deliveries.find((delivery) => delivery.status !== 'delivered') || deliveries[0]
  }, [deliveries])

  const updateDeliveryStatus = async (status: 'picked-up' | 'in-transit' | 'delivered') => {
    if (!activeDelivery?._id || !user?.token) return
    try {
      const res = await fetch(`http://localhost:5000/api/deliveries/${activeDelivery._id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) {
        const error = await res.json()
        alert(error.message || 'Failed to update status')
      } else {
        fetchMyDeliveries()
      }
    } catch (err) {
      console.error(err)
    }
  }

  const sendLocation = async (lat: number, lng: number) => {
    if (!activeDelivery?._id || !user?.token) return
    try {
      await fetch(`http://localhost:5000/api/deliveries/${activeDelivery._id}/location`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ lat, lng }),
      })
    } catch (err) {
      console.error(err)
    }
  }

  const updateCurrentLocation = () => {
    if (!activeDelivery) return

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          sendLocation(position.coords.latitude, position.coords.longitude)
        },
        () => {
          const fallbackLat = 34.05 + Math.random() * 0.02
          const fallbackLng = -118.24 + Math.random() * 0.02
          sendLocation(fallbackLat, fallbackLng)
        }
      )
      return
    }

    const fallbackLat = 34.05 + Math.random() * 0.02
    const fallbackLng = -118.24 + Math.random() * 0.02
    sendLocation(fallbackLat, fallbackLng)
  }

  const statusColor = (status: string) => {
    if (status === 'delivered') return 'text-emerald-400 bg-emerald-500/20'
    if (status === 'in-transit') return 'text-blue-400 bg-blue-500/20'
    if (status === 'picked-up') return 'text-indigo-400 bg-indigo-500/20'
    return 'text-amber-400 bg-amber-500/20'
  }

  // Optimize route for all pending deliveries
  const optimizeRoute = async () => {
    if (!user?.token) return
    
    setRouteLoading(true)
    setRouteError(null)
    
    try {
      const res = await fetch('http://localhost:5000/api/deliveries/optimize-route', {
        headers: { Authorization: `Bearer ${user.token}` },
      })
      const data = await res.json()
      
      if (res.ok && data.success) {
        setRouteData(data)
      } else {
        setRouteError(data.message || 'Failed to optimize route')
      }
    } catch (err) {
      console.error('Route optimization error:', err)
      setRouteError('Network error. Please try again.')
    } finally {
      setRouteLoading(false)
    }
  }

  // Track driver's current location
  useEffect(() => {
    if (!locationSharing) return
    
    const updateDriverLocation = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setDriverLocation({
              lat: position.coords.latitude,
              lng: position.coords.longitude
            })
          },
          () => {
            // Fallback to simulated location near Hyderabad
            setDriverLocation({
              lat: 17.385 + (Math.random() - 0.5) * 0.02,
              lng: 78.486 + (Math.random() - 0.5) * 0.02
            })
          }
        )
      }
    }
    
    updateDriverLocation()
    const interval = setInterval(updateDriverLocation, 10000)
    return () => clearInterval(interval)
  }, [locationSharing])

  // Auto-optimize route when deliveries change
  useEffect(() => {
    const pendingDeliveries = deliveries.filter(d => d.status !== 'delivered')
    if (pendingDeliveries.length > 0 && user?.token && !routeData) {
      optimizeRoute()
    }
  }, [deliveries, user?.token])

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div>
          <h1 className="text-4xl font-bold text-white mb-2">Driver Portal</h1>
          <p className="text-slate-400">Live assigned deliveries and tracking updates</p>
        </div>

        {!activeDelivery && (
          <div className="p-6 bg-slate-900/50 border border-slate-700/50 rounded-2xl text-slate-300">
            No assigned deliveries yet.
          </div>
        )}

        {activeDelivery && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-6 bg-slate-900/50 border border-slate-700/50 rounded-2xl"
          >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
              <h3 className="text-xl font-bold text-white flex items-center">
                <Package className="w-5 h-5 mr-2 text-indigo-400" />
                Order #{activeDelivery.order?._id?.slice(-6)}
              </h3>
              <div className={`px-3 py-1 rounded-lg text-sm font-medium w-fit ${statusColor(activeDelivery.status)}`}>
                {activeDelivery.status}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="p-4 bg-slate-800/50 rounded-xl">
                <div className="text-sm text-slate-400 mb-1">Customer</div>
                <div className="text-white font-semibold">{activeDelivery.order?.user?.name || 'Customer'}</div>
              </div>
              <div className="p-4 bg-slate-800/50 rounded-xl">
                <div className="text-sm text-slate-400 mb-1">Total</div>
                <div className="text-emerald-400 font-semibold">${activeDelivery.order?.total?.toFixed(2) || '0.00'}</div>
              </div>
              <div className="p-4 bg-slate-800/50 rounded-xl md:col-span-2">
                <div className="text-sm text-slate-400 mb-1">Delivery Address</div>
                <div className="text-white">{activeDelivery.order?.deliveryAddress}</div>
              </div>
            </div>

            <div className="space-y-2 mb-6">
              {activeDelivery.order?.items?.map((item: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/30 rounded-lg">
                  <span className="text-white">{item.name}</span>
                  <span className="text-indigo-300">x{item.quantity}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <button
                onClick={() => updateDeliveryStatus('picked-up')}
                className="py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
              >
                Picked Up
              </button>
              <button
                onClick={() => updateDeliveryStatus('in-transit')}
                className="py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium"
              >
                In Transit
              </button>
              <button
                onClick={() => updateDeliveryStatus('delivered')}
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
              >
                Delivered
              </button>
              <button
                onClick={() => {
                  setLocationSharing((prev) => !prev)
                  if (!locationSharing) updateCurrentLocation()
                }}
                className={`py-3 rounded-xl font-medium ${locationSharing ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-slate-700 hover:bg-slate-600 text-white'}`}
              >
                {locationSharing ? 'Stop Live Location' : 'Start Live Location'}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap gap-4 text-sm text-slate-300">
              <div className="flex items-center"><Truck className="w-4 h-4 mr-2 text-blue-400" />Status synced in realtime</div>
              <div className="flex items-center"><Navigation className="w-4 h-4 mr-2 text-emerald-400" />Location updates every 10s</div>
              {activeDelivery.currentLocation?.updatedAt && (
                <div className="flex items-center"><Clock className="w-4 h-4 mr-2 text-indigo-400" />Last GPS: {new Date(activeDelivery.currentLocation.updatedAt).toLocaleTimeString()}</div>
              )}
            </div>

            {activeDelivery.currentLocation?.lat && activeDelivery.currentLocation?.lng && (
              <div className="mt-4 text-xs text-indigo-300 flex items-center">
                <MapPin className="w-4 h-4 mr-1" />
                {activeDelivery.currentLocation.lat.toFixed(4)}, {activeDelivery.currentLocation.lng.toFixed(4)}
              </div>
            )}
          </motion.div>
        )}

        {/* Route Optimization Map Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-6 bg-slate-900/50 border border-slate-700/50 rounded-2xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <h3 className="text-lg font-bold text-white flex items-center">
              <Map className="w-5 h-5 mr-2 text-indigo-400" />
              Optimized Delivery Route
            </h3>
            <button
              onClick={optimizeRoute}
              disabled={routeLoading || deliveries.filter(d => d.status !== 'delivered').length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors"
            >
              <Route className="w-4 h-4" />
              {routeLoading ? 'Optimizing...' : 'Optimize Route'}
            </button>
          </div>

          {/* Route Stats */}
          {routeData && !routeLoading && !routeError && (
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="p-3 bg-slate-800/50 rounded-xl text-center">
                <div className="text-2xl font-bold text-emerald-400">{routeData.distance}</div>
                <div className="text-xs text-slate-400">Total Distance</div>
              </div>
              <div className="p-3 bg-slate-800/50 rounded-xl text-center">
                <div className="text-2xl font-bold text-blue-400">{routeData.duration}</div>
                <div className="text-xs text-slate-400">Est. Time</div>
              </div>
              <div className="p-3 bg-slate-800/50 rounded-xl text-center">
                <div className="text-2xl font-bold text-indigo-400">{routeData.deliverySequence?.length || 0}</div>
                <div className="text-xs text-slate-400">Delivery Stops</div>
              </div>
            </div>
          )}

          {/* Map Container */}
          <div className="h-[450px] rounded-xl overflow-hidden border border-slate-700/50">
            <RouteMap
              routeData={routeData}
              isLoading={routeLoading}
              error={routeError}
              driverLocation={locationSharing ? driverLocation : null}
            />
          </div>

          {/* Delivery Sequence */}
          {routeData?.deliverySequence && routeData.deliverySequence.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-slate-400 mb-3">Delivery Sequence:</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-3 p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-lg">
                  <div className="w-6 h-6 flex items-center justify-center bg-indigo-500 text-white text-xs font-bold rounded-full">
                    W
                  </div>
                  <div className="flex-1">
                    <div className="text-white text-sm font-medium">Warehouse</div>
                    <div className="text-slate-400 text-xs">{routeData.warehouse?.address}</div>
                  </div>
                  <div className="text-indigo-400 text-xs">Start</div>
                </div>
                {routeData.deliverySequence.map((stop, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                    <div className="w-6 h-6 flex items-center justify-center bg-emerald-500 text-white text-xs font-bold rounded-full">
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="text-white text-sm font-medium">Stop {idx + 1}</div>
                      <div className="text-slate-400 text-xs truncate">{stop.address}</div>
                    </div>
                    <div className="text-emerald-400 text-xs">
                      {stop.coordinates.lat.toFixed(4)}, {stop.coordinates.lng.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>

        <div className="p-6 bg-slate-900/50 border border-slate-700/50 rounded-2xl">
          <h3 className="text-lg font-bold text-white mb-4">Assigned Deliveries</h3>
          <div className="space-y-3">
            {deliveries.map((delivery) => (
              <div key={delivery._id} className="p-4 bg-slate-800/40 rounded-xl flex items-center justify-between">
                <div>
                  <div className="text-white font-semibold">Order #{delivery.order?._id?.slice(-6)}</div>
                  <div className="text-slate-400 text-sm">{delivery.order?.deliveryAddress}</div>
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium ${statusColor(delivery.status)}`}>
                  {delivery.status}
                </div>
              </div>
            ))}
            {deliveries.length === 0 && <p className="text-slate-400">No deliveries assigned.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}