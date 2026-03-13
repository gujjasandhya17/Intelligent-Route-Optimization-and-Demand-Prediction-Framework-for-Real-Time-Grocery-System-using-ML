import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import { admin, protect } from '../middleware/auth.js';
import User from '../models/User.js';

const router = express.Router();

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET || 'fallbacksecret', {
        expiresIn: '30d',
    });
};

router.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body;

    try {
        const userExists = await User.findOne({ email });

        if (userExists) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role: role || 'user',
        });

        if (user) {
            res.status(201).json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: generateToken(user.id),
            });
        } else {
            res.status(400).json({ message: 'Invalid user data' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (user && (await bcrypt.compare(password, user.password))) {
            if (user.role === 'driver' && user.status !== 'active') {
                user.status = 'active';
                await user.save();

                const io = req.app.get('io');
                if (io) {
                    io.emit('adminDriverStatusChanged', {
                        driverId: String(user._id),
                        status: 'active',
                    });
                }
            }

            res.json({
                _id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token: generateToken(user.id),
            });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.post('/logout', protect, async (req, res) => {
    try {
        if (req.user?.role === 'driver') {
            const driver = await User.findById(req.user._id);
            if (driver && driver.status !== 'inactive') {
                driver.status = 'inactive';
                await driver.save();

                const io = req.app.get('io');
                if (io) {
                    io.emit('adminDriverStatusChanged', {
                        driverId: String(driver._id),
                        status: 'inactive',
                    });
                }
            }
        }

        return res.json({ message: 'Logged out successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

router.get('/drivers', protect, admin, async (req, res) => {
    try {
        const drivers = await User.find({ role: 'driver' }).select('_id name email role status createdAt');
        res.json(drivers);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

export default router;
