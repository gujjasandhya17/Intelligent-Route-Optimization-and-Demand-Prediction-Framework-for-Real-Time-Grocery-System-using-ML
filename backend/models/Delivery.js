import mongoose from 'mongoose';

const deliverySchema = new mongoose.Schema(
    {
        order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
        agent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: {
            type: String,
            enum: ['assigned', 'picked-up', 'in-transit', 'delivered'],
            default: 'assigned',
        },
        routeInfo: {
            estimatedMinutes: { type: Number, default: 0 },
            distanceKm: { type: Number, default: 0 },
        },
        currentLocation: {
            lat: { type: Number },
            lng: { type: Number },
            updatedAt: { type: Date },
        },
        trackingEvents: [
            {
                status: { type: String },
                location: {
                    lat: { type: Number },
                    lng: { type: Number },
                },
                note: { type: String },
                timestamp: { type: Date, default: Date.now },
            },
        ],
    },
    { timestamps: true }
);

export default mongoose.model('Delivery', deliverySchema);
