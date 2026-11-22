import { Schema, model } from 'mongoose';
import { ENUM_SUPPORT_STATUS, SUPPORT_SOURCES } from './support.enum';
import { ISupport } from './support.interface';

const supportSchema = new Schema<ISupport>(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User' },
        source: { type: String, enum: SUPPORT_SOURCES, default: 'app' },
        name: { type: String, trim: true, maxlength: 100 },
        email: { type: String, trim: true, lowercase: true, maxlength: 254 },
        contactReason: { type: String, required: true, trim: true, maxlength: 100 },
        message: { type: String, required: true, maxlength: 5000 },
        status: {
            type: String,
            enum: Object.values(ENUM_SUPPORT_STATUS),
            default: ENUM_SUPPORT_STATUS.TODO,
        },
        adminNote: { type: String, trim: true, maxlength: 1000 },
        resolvedAt: { type: Date },
        resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

supportSchema.index({ status: 1, createdAt: -1 });
supportSchema.index({ source: 1, createdAt: -1 });

export const Support = model<ISupport>('Support', supportSchema);
