import express from 'express';
import { admin, protect } from '../middleware/auth.js';
import Delivery from '../models/Delivery.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { geocodeAddress, getWarehouseLocation, optimizeDeliveryRoute } from '../services/routeOptimizationService.js';

const router = express.Router();

const deliveryStatuses = ['assigned', 'picked-up', 'in-transit', 'delivered'];

const statusToOrderStatus = {
    assigned: 'preparing',
    'picked-up': 'preparing',
    'in-transit': 'in-transit',
    delivered: 'delivered',
};

const isDriverOrAdmin = (req, res, next) => {
    if (req.user && (req.user.role === 'driver' || req.user.role === 'admin')) {
        return next();
    }
    return res.status(403).json({ message: 'Not authorized as driver or admin' });
};

router.get('/my', protect, isDriverOrAdmin, async (req, res) => {
    try {
        const query = req.user.role === 'admin' ? {} : { agent: req.user._id };
        const deliveries = await Delivery.find(query)
            .sort({ updatedAt: -1 })
            .populate({
                path: 'order',
                populate: [
                    { path: 'user', select: 'name email' },
                    { path: 'items.product', select: 'name price' },
                ],
            })
            .populate('agent', 'name email role');

        return res.json(deliveries);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.put('/:deliveryId/assign', protect, admin, async (req, res) => {
    try {
        const { agentId } = req.body;

        if (!agentId) {
            return res.status(400).json({ message: 'agentId is required' });
        }

        const agent = await User.findById(agentId).select('_id name email role');

        if (!agent || agent.role !== 'driver') {
            return res.status(400).json({ message: 'Selected user is not a valid driver' });
        }

        const delivery = await Delivery.findById(req.params.deliveryId).populate('order');

        if (!delivery) {
            return res.status(404).json({ message: 'Delivery not found' });
        }

        delivery.agent = agent._id;
        delivery.status = delivery.status === 'delivered' ? 'delivered' : 'assigned';
        delivery.trackingEvents.push({
            status: 'assigned',
            note: `Assigned to ${agent.name}`,
        });
        await delivery.save();

        if (delivery.order) {
            const order = await Order.findById(delivery.order._id);
            if (order && order.status === 'pending') {
                order.status = 'preparing';
                await order.save();
            }
        }

        const updatedDelivery = await Delivery.findById(delivery._id)
            .populate({
                path: 'order',
                populate: [
                    { path: 'user', select: 'name email' },
                    { path: 'items.product', select: 'name price' },
                ],
            })
            .populate('agent', 'name email role');

        const io = req.app.get('io');
        if (io) {
            io.to(`order:${String(updatedDelivery.order?._id)}`).emit('deliveryAssigned', {
                orderId: String(updatedDelivery.order?._id),
                deliveryId: String(updatedDelivery._id),
                driver: updatedDelivery.agent,
                status: updatedDelivery.status,
            });
            io.to(`driver:${String(updatedDelivery.agent?._id)}`).emit('deliveryAssigned', {
                delivery: updatedDelivery,
            });
            io.emit('adminDeliveryUpdated', { delivery: updatedDelivery });
        }

        return res.json(updatedDelivery);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.put('/:deliveryId/status', protect, isDriverOrAdmin, async (req, res) => {
    try {
        const { status, note } = req.body;

        if (!deliveryStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid delivery status' });
        }

        const delivery = await Delivery.findById(req.params.deliveryId)
            .populate('order')
            .populate('agent', 'name email role');

        if (!delivery) {
            return res.status(404).json({ message: 'Delivery not found' });
        }

        if (req.user.role === 'driver' && String(delivery.agent?._id) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized for this delivery' });
        }

        delivery.status = status;
        delivery.trackingEvents.push({ status, note: note || '' });
        await delivery.save();

        if (delivery.order) {
            const order = await Order.findById(delivery.order._id);
            if (order) {
                order.status = statusToOrderStatus[status] || order.status;
                await order.save();
            }
        }

        const updatedDelivery = await Delivery.findById(delivery._id)
            .populate({
                path: 'order',
                populate: [
                    { path: 'user', select: 'name email' },
                    { path: 'items.product', select: 'name price' },
                ],
            })
            .populate('agent', 'name email role');

        const io = req.app.get('io');
        if (io) {
            io.to(`order:${String(updatedDelivery.order?._id)}`).emit('orderStatusUpdated', {
                orderId: String(updatedDelivery.order?._id),
                status: statusToOrderStatus[status] || status,
                deliveryStatus: updatedDelivery.status,
            });
            io.to(`driver:${String(updatedDelivery.agent?._id)}`).emit('deliveryStatusUpdated', {
                deliveryId: String(updatedDelivery._id),
                status: updatedDelivery.status,
            });
            io.emit('adminDeliveryUpdated', { delivery: updatedDelivery });
        }

        return res.json(updatedDelivery);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.put('/:deliveryId/location', protect, isDriverOrAdmin, async (req, res) => {
    try {
        const { lat, lng } = req.body;

        if (typeof lat !== 'number' || typeof lng !== 'number') {
            return res.status(400).json({ message: 'lat and lng must be numbers' });
        }

        const delivery = await Delivery.findById(req.params.deliveryId)
            .populate('order')
            .populate('agent', 'name email role');

        if (!delivery) {
            return res.status(404).json({ message: 'Delivery not found' });
        }

        if (req.user.role === 'driver' && String(delivery.agent?._id) !== String(req.user._id)) {
            return res.status(403).json({ message: 'Not authorized for this delivery' });
        }

        delivery.currentLocation = { lat, lng, updatedAt: new Date() };
        delivery.trackingEvents.push({
            status: delivery.status,
            location: { lat, lng },
            note: 'Live location update',
        });
        await delivery.save();

        const io = req.app.get('io');
        if (io) {
            io.to(`order:${String(delivery.order?._id)}`).emit('deliveryLocationUpdated', {
                orderId: String(delivery.order?._id),
                deliveryId: String(delivery._id),
                location: delivery.currentLocation,
                deliveryStatus: delivery.status,
            });
            io.to(`driver:${String(delivery.agent?._id)}`).emit('deliveryLocationUpdated', {
                deliveryId: String(delivery._id),
                location: delivery.currentLocation,
            });
        }

        return res.json(delivery);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.get('/order/:orderId', protect, async (req, res) => {
    try {
        const delivery = await Delivery.findOne({ order: req.params.orderId })
            .populate({
                path: 'order',
                populate: [
                    { path: 'user', select: 'name email' },
                    { path: 'items.product', select: 'name price' },
                ],
            })
            .populate('agent', 'name email role');

        if (!delivery) {
            return res.status(404).json({ message: 'Delivery not found for order' });
        }

        const isOwner = String(delivery.order?.user?._id) === String(req.user._id);
        const isAssignedDriver = String(delivery.agent?._id) === String(req.user._id);
        const isAdmin = req.user.role === 'admin';

        if (!isOwner && !isAssignedDriver && !isAdmin) {
            return res.status(403).json({ message: 'Not authorized to view this delivery' });
        }

        return res.json(delivery);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// Route Optimization Endpoints

// Get warehouse location
router.get('/warehouse-location', protect, isDriverOrAdmin, async (req, res) => {
    try {
        const warehouse = getWarehouseLocation();
        return res.json({
            success: true,
            warehouse
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// Geocode a single address
router.post('/geocode', protect, isDriverOrAdmin, async (req, res) => {
    try {
        const { address } = req.body;
        
        if (!address) {
            return res.status(400).json({ message: 'Address is required' });
        }

        const coordinates = await geocodeAddress(address);
        return res.json({
            success: true,
            coordinates
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// Optimize route for driver's assigned deliveries
router.get('/optimize-route', protect, isDriverOrAdmin, async (req, res) => {
    try {
        // Get all pending/in-progress deliveries for the driver
        const query = req.user.role === 'admin' 
            ? { status: { $nin: ['delivered'] } }
            : { agent: req.user._id, status: { $nin: ['delivered'] } };

        const deliveries = await Delivery.find(query)
            .populate({
                path: 'order',
                select: 'deliveryAddress user items total',
                populate: { path: 'user', select: 'name email' }
            })
            .sort({ createdAt: 1 });

        if (deliveries.length === 0) {
            return res.json({
                success: true,
                message: 'No pending deliveries found',
                distance: '0 km',
                duration: '0 minutes',
                route: [],
                waypoints: [],
                warehouse: getWarehouseLocation(),
                deliverySequence: []
            });
        }

        // Extract delivery addresses
        const deliveryAddresses = deliveries
            .map(d => d.order?.deliveryAddress)
            .filter(addr => addr && addr.trim().length > 0);

        if (deliveryAddresses.length === 0) {
            return res.status(400).json({ message: 'No valid delivery addresses found' });
        }

        // Calculate optimized route
        const optimizedRoute = await optimizeDeliveryRoute(deliveryAddresses);

        // Map delivery details to the route
        const deliveryDetails = deliveries.map((delivery, index) => ({
            deliveryId: delivery._id,
            orderId: delivery.order?._id,
            customer: delivery.order?.user?.name || 'Customer',
            address: delivery.order?.deliveryAddress,
            status: delivery.status,
            total: delivery.order?.total,
            items: delivery.order?.items?.length || 0
        }));

        return res.json({
            ...optimizedRoute,
            deliveries: deliveryDetails
        });

    } catch (error) {
        console.error('Route optimization error:', error);
        return res.status(500).json({ message: error.message });
    }
});

// Optimize route with custom addresses (for admin planning)
router.post('/optimize-route', protect, admin, async (req, res) => {
    try {
        const { addresses } = req.body;

        if (!addresses || !Array.isArray(addresses) || addresses.length === 0) {
            return res.status(400).json({ message: 'addresses array is required' });
        }

        if (addresses.length > 20) {
            return res.status(400).json({ message: 'Maximum 20 addresses allowed per optimization request' });
        }

        const optimizedRoute = await optimizeDeliveryRoute(addresses);
        return res.json(optimizedRoute);

    } catch (error) {
        console.error('Route optimization error:', error);
        return res.status(500).json({ message: error.message });
    }
});

export default router;
