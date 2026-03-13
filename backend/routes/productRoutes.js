import express from 'express';
import { admin, protect } from '../middleware/auth.js';
import Product from '../models/Product.js';

const router = express.Router();

// @desc    Fetch all products
// @route   GET /api/products
// @access  Public
router.get('/', async (req, res) => {
    try {
        const products = await Product.find({}).populate('adminId', 'name');
        res.json(products);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Create a product
// @route   POST /api/products
// @access  Private/Admin
router.post('/', protect, admin, async (req, res) => {
    const { name, price, category, image, description, stockQuantity } = req.body;

    try {
        if (!name || !Number.isFinite(Number(price))) {
            return res.status(400).json({ message: 'Valid name and price are required' });
        }

        const parsedStock = Number(stockQuantity ?? 0);
        if (!Number.isFinite(parsedStock) || parsedStock < 0) {
            return res.status(400).json({ message: 'Stock quantity must be 0 or more' });
        }

        const product = new Product({
            name,
            price: Number(price),
            category: category || 'General',
            image: image || '',
            description,
            stockQuantity: parsedStock,
            adminId: req.user._id,
        });

        const createdProduct = await product.save();
        res.status(201).json(createdProduct);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private/Admin
router.delete('/:id', protect, admin, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (product) {
            // Use deleteOne() instead of remove() as remove() is deprecated in newer Mongoose versions
            await Product.deleteOne({ _id: product._id });
            res.json({ message: 'Product removed' });
        } else {
            res.status(404).json({ message: 'Product not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

export default router;
