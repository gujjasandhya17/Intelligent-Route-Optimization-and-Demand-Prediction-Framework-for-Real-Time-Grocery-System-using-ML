import axios from 'axios';

// Warehouse location (can be configured via environment variables)
const WAREHOUSE_LOCATION = {
    lat: parseFloat(process.env.WAREHOUSE_LAT) || 17.385044,
    lng: parseFloat(process.env.WAREHOUSE_LNG) || 78.486671,
    address: process.env.WAREHOUSE_ADDRESS || 'Warehouse, Hyderabad'
};

// Nominatim API - Convert address to coordinates
const NOMINATIM_API = 'https://nominatim.openstreetmap.org/search';

// OSRM API - Calculate optimized routes
const OSRM_API = 'http://router.project-osrm.org/route/v1/driving';

// Hyderabad area bounding box for fallback coordinates
const HYDERABAD_AREA = {
    minLat: 17.28, maxLat: 17.52,
    minLng: 78.35, maxLng: 78.62
};

/**
 * Generate a deterministic fallback coordinate near warehouse based on address string
 * This ensures the same address always gets the same fallback position
 */
function getFallbackCoordinate(address, index) {
    // Use address characters to create deterministic offset
    const hash = address.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const latOffset = ((hash * 7 + index * 13) % 200 - 100) / 2000; // ±0.05 degrees
    const lngOffset = ((hash * 11 + index * 17) % 200 - 100) / 2000;
    return {
        lat: Math.min(Math.max(WAREHOUSE_LOCATION.lat + latOffset, HYDERABAD_AREA.minLat), HYDERABAD_AREA.maxLat),
        lng: Math.min(Math.max(WAREHOUSE_LOCATION.lng + lngOffset, HYDERABAD_AREA.minLng), HYDERABAD_AREA.maxLng)
    };
}

/**
 * Append city/region to improve geocoding success for short addresses
 */
function enrichAddress(address) {
    const lower = address.toLowerCase();
    const hasCity = ['hyderabad', 'secunderabad', 'india', 'telangana', 'andhra'].some(c => lower.includes(c));
    return hasCity ? address : `${address}, Hyderabad, India`;
}

/**
 * Extract Indian 6-digit PIN code from an address string.
 * Returns { pincode, cleaned } where cleaned has the PIN code removed.
 */
function extractPincode(address) {
    const match = address.match(/\b(\d{6})\b/);
    if (match) {
        const pincode = match[1];
        const cleaned = address.replace(match[0], '').replace(/,\s*,/g, ',').replace(/,\s*$/, '').trim();
        return { pincode, cleaned };
    }
    return { pincode: null, cleaned: address };
}

/**
 * Perform a single Nominatim query with given params. Returns first result or null.
 */
async function nominatimQuery(params) {
    const response = await axios.get(NOMINATIM_API, {
        params: { format: 'json', limit: 1, countrycodes: 'in', ...params },
        headers: { 'User-Agent': 'RouteOptimizationSystem/1.0 (contact@groceryai.com)' },
        timeout: 8000
    });
    if (response.data && response.data.length > 0) {
        return { lat: parseFloat(response.data[0].lat), lng: parseFloat(response.data[0].lon), displayName: response.data[0].display_name };
    }
    return null;
}

/**
 * Convert an address to geographic coordinates using Nominatim API.
 * Tries multiple strategies to improve match rate for Indian addresses with PIN codes.
 * Returns fallback coordinates near warehouse if all strategies fail.
 */
export async function geocodeAddress(address, fallbackIndex = 0) {
    const { pincode, cleaned } = extractPincode(address);

    // Build list of query strategies to try in order
    const strategies = [];

    if (pincode) {
        // Strategy 1: structured search — locality text + postalcode param separately
        const localityText = enrichAddress(cleaned);
        strategies.push({ q: localityText, postalcode: pincode });
        // Strategy 2: cleaned address free-text (no PIN in text)
        strategies.push({ q: localityText });
        // Strategy 3: just PIN code + city
        strategies.push({ q: `Hyderabad, India`, postalcode: pincode });
    } else {
        // No PIN code — try enriched address as-is
        strategies.push({ q: enrichAddress(address) });
    }

    // Strategy 4 (last resort): first comma-segment + Hyderabad
    const firstSegment = address.split(',')[0].trim();
    if (firstSegment && firstSegment.length > 2) {
        strategies.push({ q: `${firstSegment}, Hyderabad, India` });
    }

    for (const params of strategies) {
        try {
            const result = await nominatimQuery(params);
            if (result) {
                return { lat: result.lat, lng: result.lng, displayName: result.displayName, geocoded: true };
            }
        } catch (err) {
            // ignore per-strategy errors, try next
        }
    }

    // All strategies exhausted — use deterministic fallback
    console.warn(`Geocoding failed for "${address}" after ${strategies.length} attempts, using estimated coords`);
    const fallback = getFallbackCoordinate(address, fallbackIndex);
    return { ...fallback, displayName: address, geocoded: false };
}

/**
 * Calculate optimized route using OSRM API
 */
export async function calculateRoute(coordinates) {
    try {
        const coordinatesString = coordinates
            .map(coord => `${coord.lng},${coord.lat}`)
            .join(';');

        const url = `${OSRM_API}/${coordinatesString}`;

        const response = await axios.get(url, {
            params: {
                overview: 'full',
                geometries: 'geojson',
                steps: true
            },
            timeout: 10000
        });

        if (response.data && response.data.routes && response.data.routes.length > 0) {
            const route = response.data.routes[0];
            return {
                distance: route.distance,
                duration: route.duration,
                geometry: route.geometry,
                legs: route.legs
            };
        }

        throw new Error('No route found');
    } catch (error) {
        console.error('Route calculation error:', error.message);
        throw error;
    }
}

/**
 * Get optimized route using OSRM trip optimization.
 * Falls back to regular route if trip API fails.
 */
export async function getOptimizedTrip(coordinates) {
    try {
        const OSRM_TRIP_API = 'http://router.project-osrm.org/trip/v1/driving';

        const coordinatesString = coordinates
            .map(coord => `${coord.lng},${coord.lat}`)
            .join(';');

        const url = `${OSRM_TRIP_API}/${coordinatesString}`;

        const response = await axios.get(url, {
            params: {
                overview: 'full',
                geometries: 'geojson',
                steps: true,
                source: 'first',
                roundtrip: false
            },
            timeout: 10000
        });

        if (response.data && response.data.trips && response.data.trips.length > 0) {
            const trip = response.data.trips[0];
            return {
                distance: trip.distance,
                duration: trip.duration,
                geometry: trip.geometry,
                legs: trip.legs,
                waypoints: response.data.waypoints
            };
        }

        throw new Error('No optimized trip found');
    } catch (error) {
        console.error('Trip optimization error, falling back to regular route:', error.message);
        return calculateRoute(coordinates);
    }
}

/**
 * Build a straight-line "route" geometry when OSRM is unavailable
 */
function buildFallbackGeometry(coordinates) {
    return {
        type: 'LineString',
        coordinates: coordinates.map(c => [c.lng, c.lat])
    };
}

/**
 * Estimate straight-line distance between two points in meters (Haversine)
 */
function haversineDistance(a, b) {
    const R = 6371000;
    const dLat = (b.lat - a.lat) * Math.PI / 180;
    const dLng = (b.lng - a.lng) * Math.PI / 180;
    const s = Math.sin(dLat / 2) ** 2 +
              Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) *
              Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

/**
 * Main function to optimize delivery route.
 * Always returns a result — falls back gracefully when geocoding or routing fails.
 */
export async function optimizeDeliveryRoute(deliveryAddresses) {
    // Step 1: Start with warehouse coordinates
    const allCoordinates = [{
        lat: WAREHOUSE_LOCATION.lat,
        lng: WAREHOUSE_LOCATION.lng,
        address: WAREHOUSE_LOCATION.address,
        type: 'warehouse',
        geocoded: true
    }];

    // Step 2: Geocode all delivery addresses with fallback
    for (let i = 0; i < deliveryAddresses.length; i++) {
        const address = deliveryAddresses[i];

        // Respect Nominatim rate limit: 1 req/sec
        if (i > 0) {
            await new Promise(resolve => setTimeout(resolve, 1100));
        }

        const coords = await geocodeAddress(address, i + 1);
        allCoordinates.push({
            ...coords,
            address,
            type: 'delivery',
            index: i + 1
        });
    }

    // Step 3: Calculate route (always succeeds now — at worst uses fallback coords)
    let routeData;
    let usedFallbackRouting = false;
    try {
        routeData = await getOptimizedTrip(allCoordinates);
    } catch (routeError) {
        console.warn('OSRM routing failed, building estimated route:', routeError.message);
        usedFallbackRouting = true;
        // Build fallback estimates using Haversine distances
        let totalDist = 0;
        const legs = [];
        for (let i = 0; i < allCoordinates.length - 1; i++) {
            const d = haversineDistance(allCoordinates[i], allCoordinates[i + 1]);
            totalDist += d;
            legs.push({
                distance: d,
                duration: d / 10,   // ~36 km/h average city speed
                steps: []
            });
        }
        routeData = {
            distance: totalDist,
            duration: totalDist / 10,
            geometry: buildFallbackGeometry(allCoordinates),
            legs
        };
    }

    // Step 4: Format response
    const distanceKm = (routeData.distance / 1000).toFixed(2);
    const durationMinutes = Math.ceil(routeData.duration / 60);

    return {
        success: true,
        distance: `${distanceKm} km`,
        distanceMeters: routeData.distance,
        duration: `${durationMinutes} minutes`,
        durationSeconds: routeData.duration,
        route: routeData.geometry?.coordinates || [],
        waypoints: allCoordinates,
        usedFallbackRouting,
        geocodedCount: allCoordinates.filter(c => c.geocoded).length - 1, // exclude warehouse
        legs: routeData.legs?.map((leg, index) => ({
            from: allCoordinates[index]?.address || 'Unknown',
            to: allCoordinates[index + 1]?.address || 'Unknown',
            distance: `${(leg.distance / 1000).toFixed(2)} km`,
            duration: `${Math.ceil(leg.duration / 60)} minutes`
        })) || [],
        warehouse: WAREHOUSE_LOCATION,
        deliverySequence: allCoordinates.slice(1).map((coord, idx) => ({
            order: idx + 1,
            address: coord.address,
            coordinates: { lat: coord.lat, lng: coord.lng },
            geocoded: coord.geocoded
        }))
    };
}

/**
 * Get warehouse location
 */
export function getWarehouseLocation() {
    return WAREHOUSE_LOCATION;
}

export default {
    geocodeAddress,
    calculateRoute,
    getOptimizedTrip,
    optimizeDeliveryRoute,
    getWarehouseLocation
};
