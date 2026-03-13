import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, default: 'General' },
    image: { type: String, default: '' },
    description: { type: String },
    price: { type: Number, required: true },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // The admin who created it
}, { timestamps: true });

export default mongoose.model('Product', productSchema);
