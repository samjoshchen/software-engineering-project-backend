import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth';
import { UserModel } from '../models/User';
import { deriveAvatarInitial } from '../utils/user';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (_req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const user = await UserModel.findById(authUserId).lean();

  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  res.json({
    id: String(user._id),
    username: user.username,
    email: user.email,
    avatarInitial: user.avatarInitial,
    bio: user.bio,
  });
});

usersRouter.put('/me', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;
  const { username, bio, avatarInitial } = req.body as {
    username?: string;
    bio?: string;
    avatarInitial?: string;
  };

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const nextUsername = username?.trim();

  if (!nextUsername) {
    res.status(400).json({ message: 'username is required' });
    return;
  }

  const user = await UserModel.findByIdAndUpdate(
    authUserId,
    {
      username: nextUsername,
      bio: bio?.trim() ?? '',
      avatarInitial: avatarInitial?.trim().charAt(0).toUpperCase() || deriveAvatarInitial(nextUsername),
    },
    { new: true }
  ).lean();

  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  res.json({
    id: String(user._id),
    username: user.username,
    email: user.email,
    avatarInitial: user.avatarInitial,
    bio: user.bio,
  });
});

usersRouter.post('/change-password', requireAuth, async (req, res) => {
  const authUserId = res.locals.authUserId as string | undefined;
  const { currentPassword, nextPassword } = req.body as {
    currentPassword?: string;
    nextPassword?: string;
  };

  if (!authUserId || !mongoose.isValidObjectId(authUserId)) {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  if (!currentPassword || !nextPassword) {
    res.status(400).json({ message: 'currentPassword and nextPassword are required' });
    return;
  }

  const user = await UserModel.findById(authUserId);

  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);

  if (!matches) {
    res.status(401).json({ message: 'Current password is invalid' });
    return;
  }

  user.passwordHash = await bcrypt.hash(nextPassword, 10);
  await user.save();

  res.json({ message: 'Password updated' });
});
