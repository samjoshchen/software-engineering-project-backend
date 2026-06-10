import bcrypt from 'bcryptjs';
import { env } from './config/env';
import { connectDatabase } from './db/mongoose';
import { CourseProgressModel } from './models/CourseProgress';
import { UserModel } from './models/User';
import { UserStatsModel } from './models/UserStats';
import { deriveAvatarInitial } from './utils/user';

const PASSWORD = 'demo1234';

const seedUsers = [
  { username: 'ZeroDay_Hero', email: 'zeroday@cyberlearn.io', xp: 35200, streak: 21, lives: 5 },
  { username: 'CypherQueen', email: 'cypher@cyberlearn.io', xp: 31800, streak: 18, lives: 5 },
  { username: 'Bit_Storm', email: 'bitstorm@cyberlearn.io', xp: 29750, streak: 14, lives: 4 },
  { username: 'KernelShade', email: 'kernel@cyberlearn.io', xp: 24400, streak: 12, lives: 4 },
  { username: 'NullNinja', email: 'nullninja@cyberlearn.io', xp: 19800, streak: 10, lives: 5 },
  { username: 'HexGuardian', email: 'hex@cyberlearn.io', xp: 16000, streak: 9, lives: 4 },
  { username: 'CipherFox', email: 'cipherfox@cyberlearn.io', xp: 12200, streak: 6, lives: 3 },
  { username: 'StackWarden', email: 'stack@cyberlearn.io', xp: 9300, streak: 4, lives: 3 },
  { username: 'PacketPilot', email: 'packet@cyberlearn.io', xp: 3800, streak: 2, lives: 2 },
  { username: 'Operative_501', email: 'demo@cyberlearn.io', xp: 1250, streak: 7, lives: 5 },
] as const;

const moduleSlugs = ['introduction', 'sql-injection', 'xss-attacks', 'buffer-overflow', 'final-mission'] as const;

async function seed(): Promise<void> {
  await connectDatabase();

  await CourseProgressModel.deleteMany({});
  await UserStatsModel.deleteMany({});
  await UserModel.deleteMany({});

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const [index, seedUser] of seedUsers.entries()) {
    const user = await UserModel.create({
      username: seedUser.username,
      email: seedUser.email,
      passwordHash,
      avatarInitial: deriveAvatarInitial(seedUser.username),
      bio: 'CyberLearn operative in training.',
    });

    await UserStatsModel.create({
      userId: user._id,
      xp: seedUser.xp,
      streak: seedUser.streak,
      lives: seedUser.lives,
      rank: index + 1,
    });

    for (const [moduleIndex, moduleSlug] of moduleSlugs.entries()) {
      const completed = moduleIndex < 2 ? ['1', '2', 'lesson:1'] : moduleIndex < 4 ? ['1'] : [];

      await CourseProgressModel.create({
        userId: user._id,
        moduleSlug,
        completedNodes: completed,
        currentNode: completed.length > 0 ? String(completed.length + 1) : '1',
      });
    }
  }

  console.log(`Seed complete for ${seedUsers.length} users on ${env.mongoUri}`);
  process.exit(0);
}

seed().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown seed error';
  console.error(`Seed failed: ${message}`);
  process.exit(1);
});
