import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth';
import { UserStatsModel } from '../models/UserStats';

export const statsRouter = Router();

statsRouter.get('/me', requireAuth, async (_req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const stats = await UserStatsModel.findOne({ userId: authUserId }).lean();

  if (!stats) {
    res.status(404).json({ message: 'Stats not found' });
    return;
  }

  res.json({
    xp: stats.xp,
    streak: stats.streak,
    lives: stats.lives,
    rank: stats.rank,
  });
});
