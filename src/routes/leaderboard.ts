import { Router } from 'express';
import { UserStatsModel } from '../models/UserStats';
import { UserModel } from '../models/User';

export const leaderboardRouter = Router();

leaderboardRouter.get('/', async (_req, res) => {
  const topStats = await UserStatsModel.find()
    .sort({ xp: -1 })
    .limit(10)
    .lean();

  const userIds = topStats.map((stats) => stats.userId);
  const users = await UserModel.find({ _id: { $in: userIds } }).lean();

  const usersById = new Map(users.map((user) => [String(user._id), user]));

  const items = topStats.map((stats, index) => {
    const user = usersById.get(String(stats.userId));

    return {
      rank: index + 1,
      userId: String(stats.userId),
      name: user?.username ?? 'Unknown Operative',
      xp: stats.xp,
      avatarInitial: user?.avatarInitial ?? 'U',
    };
  });

  res.json({ items });
});
