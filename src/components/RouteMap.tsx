import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'

// Fix for default marker icons in Leaflet with bundlers
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

// Fix Leaflet's default icon paths
delete (L.Icon.Default.prototype as L.Icon.Default & { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

interface Waypoint {
  lat: number
  lng: number
  address: string
  type: 'warehouse' | 'delivery'
  index?: number
}

interface RouteData {
  success: boolean
  distance: string
  duration: string
  route: [number, number][] // [lng, lat] pairs from OSRM
  waypoints: Waypoint[]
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
}

interface RouteMapProps {
  routeData: RouteData | null
  isLoading?: boolean
  error?: string | null
  driverLocation?: { lat: number; lng: number } | null
}

// Custom icons
const createCustomIcon = (color: string, label?: string | number) => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
      <path fill="${color}" stroke="#fff" stroke-width="1" d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z"/>
      ${label ? `<text x="12" y="16" text-anchor="middle" fill="white" font-size="10" font-weight="bold">${label}</text>` : '<circle cx="12" cy="12" r="4" fill="white"/>'}
    </svg>
  `
  return L.divIcon({
    html: svg,
    className: 'custom-marker',
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -36]
  })
}

const warehouseIcon = createCustomIcon('#4F46E5') // Indigo
const deliveryIcon = (index: number) => createCustomIcon('#10B981', index) // Emerald with number
const driverIcon = L.divIcon({
  html: `
    <div style="
      width: 32px;
      height: 32px;
      background: #3B82F6;
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <svg xmlns="http://www.w3.org/2000/svg" width="22" height="18" viewBox="0 0 56 44" fill="none">
        <!-- Rear wheel -->
        <circle cx="44" cy="34" r="8" stroke="white" stroke-width="2.5" fill="none"/>
        <!-- Front wheel -->
        <circle cx="10" cy="34" r="8" stroke="white" stroke-width="2.5" fill="none"/>
        <!-- Motorcycle frame -->
        <path d="M18 34 L26 20 L38 24 L44 26 L44 34" stroke="white" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
        <!-- Front fork -->
        <path d="M10 26 L18 20 L26 20" stroke="white" stroke-width="2" fill="none" stroke-linecap="round"/>
        <!-- Handlebar -->
        <line x1="14" y1="17" x2="14" y2="23" stroke="white" stroke-width="2" stroke-linecap="round"/>
        <!-- Delivery box on rear -->
        <rect x="42" y="14" width="10" height="9" rx="1.5" fill="white"/>
        <!-- Rider body leaning forward -->
        <path d="M36 6 L30 18 L38 22 L36 12 Z" fill="white"/>
        <!-- Rider arm to handlebar -->
        <path d="M32 14 L22 18" stroke="white" stroke-width="2" stroke-linecap="round"/>
        <!-- Rider head / helmet -->
        <circle cx="37" cy="4" r="5" fill="white"/>
        <!-- Helmet visor -->
        <path d="M33 5 Q37 3 41 5" stroke="#3B82F6" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      </svg>
    </div>
  `,
  className: 'driver-marker',
  iconSize: [32, 32],
  iconAnchor: [16, 16]
})

export function RouteMap({ routeData, isLoading, error, driverLocation }: RouteMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.LayerGroup | null>(null)
  const routeLineRef = useRef<L.Polyline | null>(null)
  const driverMarkerRef = useRef<L.Marker | null>(null)

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return

    // Default center (Hyderabad, India)
    const defaultCenter: [number, number] = [17.385044, 78.486671]

    mapRef.current = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 12,
      zoomControl: true
    })

    // Add OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(mapRef.current)

    // Create markers layer group
    markersRef.current = L.layerGroup().addTo(mapRef.current)

    return () => {
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
    }
  }, [])

  // Update route and markers when data changes
  useEffect(() => {
    if (!mapRef.current || !markersRef.current) return

    // Clear existing markers and route
    markersRef.current.clearLayers()
    if (routeLineRef.current) {
      routeLineRef.current.remove()
      routeLineRef.current = null
    }

    if (!routeData?.waypoints?.length) return

    const bounds = L.latLngBounds([])

    // Add warehouse marker
    if (routeData.warehouse) {
      const warehouseMarker = L.marker(
        [routeData.warehouse.lat, routeData.warehouse.lng],
        { icon: warehouseIcon }
      )
      warehouseMarker.bindPopup(`
        <div style="min-width: 150px;">
          <strong style="color: #4F46E5;">📦 Warehouse</strong><br/>
          <span style="font-size: 12px;">${routeData.warehouse.address}</span>
        </div>
      `)
      markersRef.current.addLayer(warehouseMarker)
      bounds.extend([routeData.warehouse.lat, routeData.warehouse.lng])
    }

    // Add delivery markers
    routeData.deliverySequence?.forEach((delivery, index) => {
      const marker = L.marker(
        [delivery.coordinates.lat, delivery.coordinates.lng],
        { icon: deliveryIcon(index + 1) }
      )
      marker.bindPopup(`
        <div style="min-width: 150px;">
          <strong style="color: #10B981;">📍 Stop ${index + 1}</strong><br/>
          <span style="font-size: 12px;">${delivery.address}</span>
        </div>
      `)
      markersRef.current?.addLayer(marker)
      bounds.extend([delivery.coordinates.lat, delivery.coordinates.lng])
    })

    // Draw route line
    if (routeData.route?.length > 0) {
      // OSRM returns coordinates as [lng, lat], convert to [lat, lng] for Leaflet
      const routeCoords: [number, number][] = routeData.route.map(
        (coord) => [coord[1], coord[0]] as [number, number]
      )

      routeLineRef.current = L.polyline(routeCoords, {
        color: '#4F46E5',
        weight: 4,
        opacity: 0.8,
        smoothFactor: 1
      }).addTo(mapRef.current)

      routeCoords.forEach(coord => bounds.extend(coord))
    }

    // Fit map to show all markers
    if (bounds.isValid()) {
      mapRef.current.fitBounds(bounds, { padding: [50, 50] })
    }
  }, [routeData])

  // Update driver location marker
  useEffect(() => {
    if (!mapRef.current) return

    if (driverMarkerRef.current) {
      driverMarkerRef.current.remove()
      driverMarkerRef.current = null
    }

    if (driverLocation) {
      driverMarkerRef.current = L.marker(
        [driverLocation.lat, driverLocation.lng],
        { icon: driverIcon, zIndexOffset: 1000 }
      )
      driverMarkerRef.current.bindPopup('<strong>🏍️ Your Location</strong>')
      driverMarkerRef.current.addTo(mapRef.current)
    }
  }, [driverLocation])

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-xl overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full" style={{ minHeight: '400px' }} />
      
      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center z-[1000]">
          <div className="text-center">
            <div className="animate-spin w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-white font-medium">Optimizing route...</p>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center z-[1000]">
          <div className="text-center p-4">
            <div className="text-red-400 text-4xl mb-3">⚠️</div>
            <p className="text-white font-medium mb-1">Route Optimization Failed</p>
            <p className="text-slate-400 text-sm">{error}</p>
          </div>
        </div>
      )}

      {/* No data message */}
      {!isLoading && !error && !routeData && (
        <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center z-[1000]">
          <div className="text-center p-4">
            <div className="text-slate-400 text-4xl mb-3">🗺️</div>
            <p className="text-white font-medium">No route data available</p>
            <p className="text-slate-400 text-sm mt-1">Click "Optimize Route" to calculate the best delivery path</p>
          </div>
        </div>
      )}

      {/* Route info overlay */}
      {routeData && !isLoading && !error && (
        <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur-sm rounded-lg p-3 z-[1000] shadow-lg">
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-emerald-400">📍</span>
              <span className="text-white font-medium">{routeData.distance}</span>
            </div>
            <div className="w-px h-4 bg-slate-600" />
            <div className="flex items-center gap-2">
              <span className="text-blue-400">⏱️</span>
              <span className="text-white font-medium">{routeData.duration}</span>
            </div>
            <div className="w-px h-4 bg-slate-600" />
            <div className="flex items-center gap-2">
              <span className="text-indigo-400">🛑</span>
              <span className="text-white font-medium">{routeData.deliverySequence?.length || 0} stops</span>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 right-4 bg-slate-900/90 backdrop-blur-sm rounded-lg p-3 z-[1000] shadow-lg">
        <div className="text-xs text-slate-400 mb-2 font-medium">Legend</div>
        <div className="flex flex-col gap-1.5 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-indigo-500 rounded-full" />
            <span className="text-white">Warehouse</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-emerald-500 rounded-full" />
            <span className="text-white">Delivery Stop</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full" />
            <span className="text-white">Delivery Rider</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-0.5 bg-indigo-500" />
            <span className="text-white">Route</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RouteMap
