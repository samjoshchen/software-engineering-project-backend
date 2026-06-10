import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { UserModel } from '../models/User';
import { UserStatsModel } from '../models/UserStats';
import { signAuthToken } from '../utils/jwt';
import { deriveAvatarInitial } from '../utils/user';

const SALT_ROUNDS = 10;

async function verifyTurnstileToken(token: string | undefined): Promise<boolean> {
  if (!token || !env.cfSecretKey) {
    return false;
  }
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: env.cfSecretKey, response: token }),
  });
  const data = await response.json() as { success?: boolean };
  return data.success === true;
}

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { username, email, password, turnstileToken } = req.body as {
    username?: string;
    email?: string;
    password?: string;
    turnstileToken?: string;
  };

  if (!username || !email || !password) {
    res.status(400).json({ message: 'username, email, and password are required' });
    return;
  }

  const turnstileValid = await verifyTurnstileToken(turnstileToken);
  if (!turnstileValid) {
    res.status(403).json({ message: 'Turnstile verification failed' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();

  if (existing) {
    res.status(409).json({ message: 'Email already registered' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await UserModel.create({
    username: username.trim(),
    email: normalizedEmail,
    passwordHash,
    avatarInitial: deriveAvatarInitial(username),
    bio: '',
  });

  await UserStatsModel.create({
    userId: user._id,
    xp: 0,
    streak: 0,
    lives: 5,
    rank: 0,
  });

  const token = signAuthToken({ userId: String(user._id) });

  res.status(201).json({
    token,
    user: {
      id: String(user._id),
      username: user.username,
      email: user.email,
      avatarInitial: user.avatarInitial,
      bio: user.bio,
    },
  });
});

authRouter.post('/login', async (req, res) => {
  const { email, password, turnstileToken } = req.body as { email?: string; password?: string; turnstileToken?: string };

  if (!email || !password) {
    res.status(400).json({ message: 'email and password are required' });
    return;
  }

  const turnstileValid = await verifyTurnstileToken(turnstileToken);
  if (!turnstileValid) {
    res.status(403).json({ message: 'Turnstile verification failed' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail });

  if (!user) {
    res.status(401).json({ message: 'Invalid credentials' });
    return;
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    res.status(401).json({ message: 'Invalid credentials' });
    return;
  }

  const token = signAuthToken({ userId: String(user._id) });

  res.json({
    token,
    user: {
      id: String(user._id),
      username: user.username,
      email: user.email,
      avatarInitial: user.avatarInitial,
      bio: user.bio,
    },
  });
});
