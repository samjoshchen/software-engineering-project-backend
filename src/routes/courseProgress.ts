import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth';
import { CourseProgressModel } from '../models/CourseProgress';
import { UserStatsModel } from '../models/UserStats';
import { recordDailyActivity } from '../services/streak';

export const courseProgressRouter = Router();

const lessonEnabledModuleSlugs = new Set([
  'introduction',
  'sql-injection',
  'xss-attacks',
  'buffer-overflow',
  'final-mission',
  'javascript-mvp',
]);

const baseLessonXp = 100;
const lessonBonusXp = 1000;
const lessonNodePrefix = 'lesson:';

courseProgressRouter.get('/', requireAuth, async (_req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const progress = await CourseProgressModel.find({ userId: authUserId }).lean();

  res.json({ items: progress.map((item) => ({
    moduleSlug: item.moduleSlug,
    completedNodes: item.completedNodes,
    currentNode: item.currentNode,
  })) });
});

courseProgressRouter.post('/complete-lesson', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const { moduleSlug, lessonId } = req.body as {
    lessonId?: string;
    moduleSlug?: string;
  };

  if (!moduleSlug || !lessonId) {
    res.status(400).json({ message: 'moduleSlug and lessonId are required' });
    return;
  }

  if (!lessonEnabledModuleSlugs.has(moduleSlug)) {
    res.status(400).json({ message: 'Lesson completion is not enabled for this module' });
    return;
  }

  await recordDailyActivity(authUserId);

  const completedLessonNode = `${lessonNodePrefix}${lessonId}`;

  const updatedProgress = await CourseProgressModel.findOneAndUpdate(
    {
      userId: authUserId,
      moduleSlug,
      completedNodes: { $ne: completedLessonNode },
    },
    {
      $addToSet: { completedNodes: completedLessonNode },
      $set: { currentNode: 'completed' },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  ).lean();

  const isAlreadyCompleted = !updatedProgress;

  if (isAlreadyCompleted) {
    const currentStats = await UserStatsModel.findOne({ userId: authUserId }).lean();

    res.json({
      alreadyCompleted: true,
      awardedXp: 0,
      lessonId,
      moduleSlug,
      totalXp: currentStats?.xp ?? 0,
    });
    return;
  }

  const awardedXp = baseLessonXp + lessonBonusXp;

  const updatedStats = await UserStatsModel.findOneAndUpdate(
    { userId: authUserId },
    { $inc: { xp: awardedXp } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();

  res.json({
    alreadyCompleted: false,
    awardedXp,
    lessonId,
    moduleSlug,
    totalXp: updatedStats?.xp ?? 0,
  });
});
