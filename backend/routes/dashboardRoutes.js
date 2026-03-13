import axios from 'axios';
import express from 'express';
import {
    mockOptimizedRoute,
} from '../data/mockData.js';
import { admin, protect } from '../middleware/auth.js';
import Delivery from '../models/Delivery.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { optimizeDeliveryRoute } from '../services/routeOptimizationService.js';

const router = express.Router();

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8001';

// @desc    Fetch admin dashboard live metrics
// @route   GET /api/dashboard
// @access  Private (Admin)
router.get('/', protect, admin, async (req, res) => {
    try {
        const now = new Date();
        const month = now.getMonth() + 1;
        const dayOfWeek = now.getDay();

        // 1) Orders + revenue (real MongoDB)
        const [totalOrders, revenueAgg] = await Promise.all([
            Order.countDocuments(),
            Order.aggregate([
                { $group: { _id: null, totalRevenue: { $sum: '$total' } } },
            ]),
        ]);
        const revenue = revenueAgg.length > 0 ? revenueAgg[0].totalRevenue : 0;

        // 2) Drivers active
        // Use both explicit driver status and active-delivery assignment so KPI updates
        // immediately even for existing driver records without status initialized.
        const [statusActiveDriverDocs, deliveringDriverIds] = await Promise.all([
            User.find({ role: 'driver', status: 'active' }).select('_id'),
            Delivery.distinct('agent', {
                status: { $ne: 'delivered' },
                agent: { $ne: null },
            }),
        ]);

        const activeDriverSet = new Set([
            ...statusActiveDriverDocs.map((d) => String(d._id)),
            ...deliveringDriverIds.map((id) => String(id)),
        ]);

        const activeDrivers = activeDriverSet.size;

        // 3) Demand prediction from ML service
        let predictedDemand = 0;
        let demandForecast = [];
        try {
            const mlResponse = await axios.post(
                `${ML_SERVICE_URL}/forecast-daily`,
                { day_of_week: dayOfWeek, month },
                { timeout: 5000 }
            );
            predictedDemand = mlResponse.data?.total_daily_demand || 0;
            demandForecast = mlResponse.data?.forecast || [];
        } catch (error) {
            console.error('ML Service Error:', error.message);
            console.log('⚠ Falling back to estimated demand');
            predictedDemand = 0;
            demandForecast = [];
        }

        // 4) Lightweight route summary for real-time dashboard refresh.
        // Full route optimization remains available at GET /api/dashboard/route.
        const pendingStops = await Delivery.countDocuments({ status: { $nin: ['delivered'] } });
        const routeSummary = {
            totalDistanceKm: 0,
            estimatedTravelMinutes: 0,
            stops: pendingStops,
        };

        return res.json({
            totalOrders,
            revenue,
            activeDrivers,
            predictedDemand,
            demandForecast,
            routeSummary,
        });
    } catch (error) {
        console.error('Dashboard API error:', error.message);
        return res.status(500).json({ message: 'Dashboard data fetch failed' });
    }
});

// @desc    Fetch orders
// @route   GET /api/dashboard/orders
// @access  Private
router.get('/orders', protect, admin, (req, res) => {
    try {
        Order.find()
            .sort({ createdAt: -1 })
            .limit(100)
            .then((orders) => res.json(orders))
            .catch((error) => res.status(500).json({ message: error.message }));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Fetch drivers
// @route   GET /api/dashboard/drivers
// @access  Private
router.get('/drivers', protect, admin, (req, res) => {
    try {
        User.find({ role: 'driver' })
            .select('_id name email role createdAt updatedAt')
            .sort({ createdAt: -1 })
            .then((drivers) => res.json(drivers))
            .catch((error) => res.status(500).json({ message: error.message }));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Fetch demand predictions from ML service
// @route   GET /api/dashboard/demand
// @access  Private
router.get('/demand', protect, admin, async (req, res) => {
    try {
        const now = new Date();
        const month = now.getMonth() + 1;
        const dayOfWeek = now.getDay();

        // Call ML service for daily forecast
        const mlResponse = await axios.post(`${ML_SERVICE_URL}/forecast-daily`, {
            day_of_week: dayOfWeek,
            month: month
        }, {
            timeout: 5000 // 5 second timeout
        });

        const forecast = mlResponse.data.forecast;

        // Transform ML response to match frontend expectations
        const demandPredictions = forecast.map((item, index) => ({
            hour: `${String(item.hour).padStart(2, '0')}:00`,
            predicted: item.predicted,
            actual: null // Actual data would come from database
        }));

        console.log(`✓ ML Demand Prediction: ${mlResponse.data.total_daily_demand} units/day`);

        res.json(demandPredictions);
    } catch (error) {
        console.error('ML Service Error:', error.message);

        // Fallback to mock data if ML service is unavailable
        console.log('⚠ Falling back to mock demand predictions');
        
        // Generate mock data matching the expected format
        const mockPredictions = Array.from({ length: 24 }, (_, i) => ({
            hour: `${String(i).padStart(2, '0')}:00`,
            predicted: Math.floor(20 + Math.sin(i / 24 * Math.PI * 2) * 15 + Math.random() * 10),
            actual: null
        }));

        res.json(mockPredictions);
    }
});

// @desc    Fetch optimized route using OSRM API
// @route   GET /api/dashboard/route
// @access  Private
router.get('/route', protect, admin, async (req, res) => {
    try {
        // Get all pending deliveries
        const deliveries = await Delivery.find({ status: { $nin: ['delivered'] } })
            .populate({
                path: 'order',
                select: 'deliveryAddress user',
                populate: { path: 'user', select: 'name' }
            })
            .sort({ createdAt: 1 });

        if (deliveries.length === 0) {
            // Return mock data when no real deliveries exist
            return res.json(mockOptimizedRoute);
        }

        // Extract delivery addresses
        const deliveryAddresses = deliveries
            .map(d => d.order?.deliveryAddress)
            .filter(addr => addr && addr.trim().length > 0);

        if (deliveryAddresses.length === 0) {
            return res.json(mockOptimizedRoute);
        }

        // Get optimized route from OSRM
        const optimizedRoute = await optimizeDeliveryRoute(deliveryAddresses);

        // Transform to match existing frontend format
        const transformedRoute = {
            estimatedTravelTime: Math.ceil(optimizedRoute.durationSeconds / 60) || 0,
            totalDistance: parseFloat(optimizedRoute.distance) || 0,
            fuelSavings: Math.floor(Math.random() * 15) + 10, // Simulated savings
            optimizedRoute: [
                {
                    id: 0,
                    name: 'Warehouse',
                    location: optimizedRoute.warehouse?.address || 'Warehouse',
                    eta: 'Start',
                    packages: deliveries.length,
                    coordinates: optimizedRoute.warehouse
                },
                ...optimizedRoute.deliverySequence.map((stop, index) => ({
                    id: index + 1,
                    name: deliveries[index]?.order?.user?.name || `Customer ${index + 1}`,
                    location: stop.address,
                    eta: optimizedRoute.legs?.[index]?.duration || 'N/A',
                    packages: 1,
                    coordinates: stop.coordinates
                }))
            ],
            routeGeometry: optimizedRoute.route,
            warehouseLocation: optimizedRoute.warehouse
        };

        res.json(transformedRoute);
    } catch (error) {
        console.error('Route optimization error:', error.message);
        // Fallback to mock data on error
        res.json(mockOptimizedRoute);
    }
});

// @desc    Check ML service health
// @route   GET /api/dashboard/ml-health
// @access  Private
router.get('/ml-health', protect, admin, async (req, res) => {
    try {
        const response = await axios.get(`${ML_SERVICE_URL}/health`, {
            timeout: 5000
        });
        res.json({
            status: 'connected',
            mlService: response.data
        });
    } catch (error) {
        console.error('ML Service Health Check Failed:', error.message);
        res.status(503).json({
            status: 'disconnected',
            message: 'ML service is not available',
            error: error.message
        });
    }
});

// @desc    Get detailed ML service status
// @route   GET /api/dashboard/ml-status
// @access  Private
router.get('/ml-status', protect, admin, async (req, res) => {
    try {
        const response = await axios.get(`${ML_SERVICE_URL}/status`, {
            timeout: 5000
        });
        res.json(response.data);
    } catch (error) {
        console.error('ML Service Status Check Failed:', error.message);
        res.status(503).json({
            status: 'error',
            message: 'Unable to connect to ML service',
            error: error.message
        });
    }
});

// @desc    Test ML prediction
// @route   POST /api/dashboard/ml-predict
// @access  Private
router.post('/ml-predict', protect, admin, async (req, res) => {
    try {
        const { hour = 14, day_of_week = 2, month = new Date().getMonth() + 1 } = req.body;

        const response = await axios.post(`${ML_SERVICE_URL}/predict`, {
            hour,
            day_of_week,
            month,
            is_weekend: day_of_week >= 5 ? 1 : 0
        }, {
            timeout: 5000
        });

        console.log(`✓ ML Test Prediction: ${response.data.predicted_demand} units`);

        res.json({
            input: { hour, day_of_week, month },
            prediction: response.data
        });
    } catch (error) {
        console.error('ML Prediction Test Failed:', error.message);
        res.status(503).json({
            status: 'error',
            message: 'ML prediction failed',
            error: error.message
        });
    }
});

export default router;
