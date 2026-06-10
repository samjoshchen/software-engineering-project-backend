import { UserStatsModel } from '../models/UserStats';

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function recordDailyActivity(userId: string): Promise<void> {
  const stats = await UserStatsModel.findOne({ userId });

  if (!stats) {
    await UserStatsModel.create({
      userId,
      xp: 0,
      streak: 1,
      lives: 5,
      rank: 0,
      lastActivityDate: new Date(),
    });
    return;
  }

  const now = new Date();
  const todayKey = toDayKey(now);
  const lastKey = stats.lastActivityDate ? toDayKey(stats.lastActivityDate) : null;

  if (lastKey === todayKey) {
    return;
  }

  stats.streak += 1;
  stats.lastActivityDate = now;
  await stats.save();
}
