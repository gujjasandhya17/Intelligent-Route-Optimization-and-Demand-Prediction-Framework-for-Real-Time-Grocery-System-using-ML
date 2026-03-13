import { jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockOrder = {
    countDocuments: jest.fn(),
    aggregate: jest.fn(),
};

const mockUser = {
    countDocuments: jest.fn(),
    find: jest.fn(),
};

const mockDelivery = {
    countDocuments: jest.fn(),
    distinct: jest.fn(),
    find: jest.fn(),
};

const mockOptimizeDeliveryRoute = jest.fn();
const mockAxiosPost = jest.fn();
const mockAxiosGet = jest.fn();

jest.unstable_mockModule('../../middleware/auth.js', () => ({
    protect: (req, _res, next) => next(),
    admin: (req, _res, next) => next(),
}));

jest.unstable_mockModule('../../models/Order.js', () => ({
    default: mockOrder,
}));

jest.unstable_mockModule('../../models/User.js', () => ({
    default: mockUser,
}));

jest.unstable_mockModule('../../models/Delivery.js', () => ({
    default: mockDelivery,
}));

jest.unstable_mockModule('../../services/routeOptimizationService.js', () => ({
    optimizeDeliveryRoute: mockOptimizeDeliveryRoute,
}));

jest.unstable_mockModule('axios', () => ({
    default: {
        post: mockAxiosPost,
        get: mockAxiosGet,
    },
}));

const { default: dashboardRoutes } = await import('../../routes/dashboardRoutes.js');

describe('GET /api/dashboard', () => {
    beforeEach(() => {
        jest.clearAllMocks();

        mockOrder.countDocuments.mockResolvedValue(12);
        mockOrder.aggregate.mockResolvedValue([{ totalRevenue: 2450.5 }]);

        mockUser.find.mockReturnValue({
            select: jest.fn().mockResolvedValue([]),
        });

        const pendingDeliveries = [
            { order: { deliveryAddress: 'Madhapur, Hyderabad' } },
            { order: { deliveryAddress: 'Gachibowli, Hyderabad' } },
        ];

        mockDelivery.countDocuments.mockResolvedValue(2);
        mockDelivery.distinct.mockResolvedValue(['driver-1', 'driver-2']);

        mockDelivery.find.mockReturnValue({
            populate: jest.fn().mockReturnThis(),
            sort: jest.fn().mockResolvedValue(pendingDeliveries),
        });

        mockOptimizeDeliveryRoute.mockResolvedValue({
            distanceMeters: 10200,
            durationSeconds: 1800,
            deliverySequence: [{}, {}],
        });

        mockAxiosPost.mockResolvedValue({
            data: {
                total_daily_demand: 320,
                forecast: [{ hour: 10, predicted: 25 }],
            },
        });
    });

    test('returns live dashboard metrics shape', async () => {
        const app = express();
        app.use(express.json());
        app.use('/api/dashboard', dashboardRoutes);

        const res = await request(app).get('/api/dashboard');

        expect(res.statusCode).toBe(200);
        expect(res.body).toHaveProperty('totalOrders', 12);
        expect(res.body).toHaveProperty('revenue', 2450.5);
        expect(res.body).toHaveProperty('activeDrivers', 2);
        expect(res.body).toHaveProperty('predictedDemand', 320);
        expect(res.body).toHaveProperty('demandForecast');
        expect(res.body).toHaveProperty('routeSummary');
        expect(res.body.routeSummary).toHaveProperty('totalDistanceKm', 0);
        expect(res.body.routeSummary).toHaveProperty('stops', 2);
    });
});
