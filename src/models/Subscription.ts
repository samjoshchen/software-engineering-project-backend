import { Schema, Types, model } from 'mongoose';

export type SubscriptionPlan = 'free' | 'starter' | 'pro';
export type SubscriptionStatus = 'active' | 'pending' | 'cancelled' | 'expired';

export interface SubscriptionDocument {
  userId: Types.ObjectId;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  orderId: string;
  transactionStatus?: string;
  grossAmount: number;
  expiresAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<SubscriptionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['free', 'starter', 'pro'], required: true },
    status: { type: String, enum: ['active', 'pending', 'cancelled', 'expired'], required: true, default: 'pending' },
    orderId: { type: String, required: true, unique: true },
    transactionStatus: { type: String, default: null },
    grossAmount: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, default: null },
  },
  { versionKey: false, timestamps: true }
);

subscriptionSchema.index({ userId: 1, status: 1 });

export const SubscriptionModel = model<SubscriptionDocument>('Subscription', subscriptionSchema);
