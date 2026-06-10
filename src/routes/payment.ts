import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { requireAuth } from '../middleware/auth';
import { SubscriptionModel } from '../models/Subscription';
import { Snap } from 'midtrans-client';

function buildSnapClient(): Snap {
  return new Snap({
    isProduction: env.midtransIsProduction,
    serverKey: env.midtransServerKey,
    clientKey: env.midtransClientKey,
  });
}

function generateOrderId(planId: string, userId: string): string {
  const timestamp = Date.now().toString(36);
  const shortUser = userId.slice(-6);
  return `cl-${planId.slice(0, 3)}-${shortUser}-${timestamp}`;
}

export const paymentRouter = Router();

paymentRouter.get('/my-subscription', requireAuth, async (_req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const subscriptions = await SubscriptionModel.find({ userId: authUserId })
    .sort({ createdAt: -1 })
    .lean();

  const active = subscriptions.find((s) => s.status === 'active') ?? null;

  res.json({
    currentPlan: active
      ? { plan: active.plan, status: active.status, orderId: active.orderId, grossAmount: active.grossAmount }
      : null,
    history: subscriptions.map((s) => ({
      orderId: s.orderId,
      plan: s.plan,
      status: s.status,
      grossAmount: s.grossAmount,
      transactionStatus: s.transactionStatus,
      createdAt: s.createdAt.toISOString(),
    })),
  });
});

paymentRouter.post('/create-transaction', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const { planId, amount } = req.body as { planId?: string; amount?: number };

  if (!planId || typeof amount !== 'number' || amount < 0) {
    res.status(400).json({ message: 'planId and valid amount are required' });
    return;
  }

  if (!env.midtransServerKey || !env.midtransClientKey) {
    res.status(500).json({ message: 'Midtrans credentials are not configured' });
    return;
  }

  const orderId = generateOrderId(planId, authUserId);

  try {
    const snap = buildSnapClient();
    const parameter = {
      transaction_details: {
        order_id: orderId,
        gross_amount: amount,
      },
      credit_card: {
        secure: true,
      },
      customer_details: {
        user_id: authUserId,
      },
    };

    const transaction = await snap.createTransaction(parameter);

    await SubscriptionModel.create({
      userId: authUserId,
      plan: planId as 'free' | 'starter' | 'pro',
      status: 'pending',
      orderId,
      grossAmount: amount,
    });

    res.json({ token: transaction.token, redirectUrl: transaction.redirect_url });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create transaction';
    res.status(500).json({ message });
  }
});

paymentRouter.post('/notification', async (req, res) => {
  try {
    if (!env.midtransServerKey || !env.midtransClientKey) {
      res.status(500).json({ message: 'Midtrans credentials are not configured' });
      return;
    }

    const snap = buildSnapClient();
    const statusResponse = await snap.transaction.notification(req.body as Record<string, unknown>);

    const { order_id: orderId, transaction_status: transactionStatus, fraud_status: fraudStatus } = statusResponse;

    let status: 'active' | 'pending' | 'cancelled' | 'expired' = 'pending';

    if (transactionStatus === 'capture') {
      status = fraudStatus === 'challenge' ? 'pending' : 'active';
    } else if (transactionStatus === 'settlement') {
      status = 'active';
    } else if (transactionStatus === 'deny') {
      status = 'cancelled';
    } else if (transactionStatus === 'cancel' || transactionStatus === 'expire') {
      status = 'expired';
    } else if (transactionStatus === 'pending') {
      status = 'pending';
    }

    await SubscriptionModel.findOneAndUpdate(
      { orderId },
      { status, transactionStatus },
      { new: true }
    );

    res.json({ orderId, status, transactionStatus });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Notification handling failed';
    res.status(500).json({ message });
  }
});
