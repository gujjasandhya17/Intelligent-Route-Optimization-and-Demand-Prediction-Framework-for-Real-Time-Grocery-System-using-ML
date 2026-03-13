import express from 'express';
import mongoose from 'mongoose';
import { admin, protect } from '../middleware/auth.js';
import Delivery from '../models/Delivery.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

const router = express.Router();

const validStatuses = ['pending', 'preparing', 'in-transit', 'delivered', 'cancelled'];

router.post('/', protect, async (req, res) => {
    try {
        const { items, deliveryAddress } = req.body;

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: 'Order items are required' });
        }

        if (!deliveryAddress || !deliveryAddress.trim()) {
            return res.status(400).json({ message: 'Delivery address is required' });
        }

        const productIds = items.map((item) => item.productId);
        const validObjectIds = productIds.every((id) => mongoose.Types.ObjectId.isValid(id));

        if (!validObjectIds) {
            return res.status(400).json({ message: 'One or more product IDs are invalid' });
        }

        const products = await Product.find({ _id: { $in: productIds } });
        const productMap = new Map(products.map((product) => [String(product._id), product]));

        const orderItems = [];
        let total = 0;

        for (const item of items) {
            const product = productMap.get(String(item.productId));
            const quantity = Number(item.quantity);

            if (!product) {
                return res.status(404).json({ message: `Product not found: ${item.productId}` });
            }

            if (!Number.isFinite(quantity) || quantity < 1) {
                return res.status(400).json({ message: 'Quantity must be at least 1 for each product' });
            }

            orderItems.push({
                product: product._id,
                name: product.name,
                price: product.price,
                quantity,
            });

            total += product.price * quantity;
        }

        const order = await Order.create({
            user: req.user._id,
            items: orderItems,
            deliveryAddress: deliveryAddress.trim(),
            total,
        });

        await Delivery.create({ order: order._id });

        const createdOrder = await Order.findById(order._id)
            .populate('user', 'name email')
            .populate('items.product', 'name price');

        const io = req.app.get('io');
        if (io) {
            io.to(`order:${String(createdOrder._id)}`).emit('orderCreated', {
                order: createdOrder,
            });
            io.emit('adminOrderCreated', {
                order: createdOrder,
            });
        }

        return res.status(201).json(createdOrder);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.get('/my', protect, async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .populate('items.product', 'name price');

        return res.json(orders);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.get('/', protect, admin, async (req, res) => {
    try {
        const orders = await Order.find({})
            .sort({ createdAt: -1 })
            .populate('user', 'name email')
            .populate('items.product', 'name price');

        return res.json(orders);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.put('/:id/status', protect, admin, async (req, res) => {
    try {
        const { status } = req.body;

        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid order status' });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        order.status = status;
        await order.save();

        if (status === 'in-transit' || status === 'delivered') {
            const delivery = await Delivery.findOne({ order: order._id });
            if (delivery) {
                delivery.status = status;
                await delivery.save();
            }
        }

        const updatedOrder = await Order.findById(order._id)
            .populate('user', 'name email')
            .populate('items.product', 'name price');

        const io = req.app.get('io');
        if (io) {
            io.to(`order:${String(updatedOrder._id)}`).emit('orderStatusUpdated', {
                orderId: String(updatedOrder._id),
                status: updatedOrder.status,
            });
            io.emit('adminOrderUpdated', {
                order: updatedOrder,
            });
        }

        return res.json(updatedOrder);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

export default router;
