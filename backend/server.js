import dotenv from 'dotenv';
import http from 'http';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
const io = new SocketIOServer(server, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
});

// Make socket.io accessible inside route handlers via req.app.get('io')
app.set('io', io);

io.on('connection', (socket) => {
    socket.on('joinOrderRoom', ({ orderId }) => {
        if (orderId) socket.join(`order:${orderId}`);
    });
    socket.on('joinDriverRoom', ({ driverId }) => {
        if (driverId) socket.join(`driver:${driverId}`);
    });
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Stop the existing backend or reuse the running server.`);
        process.exit(1);
    }

    console.error('Server startup error:', err);
    process.exit(1);
});

const shutdown = async () => {
    try {
        await mongoose.connection.close();
        server.close(() => process.exit(0));
    } catch (error) {
        console.error('Shutdown error:', error);
        process.exit(1);
    }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// ── Connect to MongoDB then start server ────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');
        server.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error('Failed to connect to MongoDB', err);
        process.exit(1);
    });

