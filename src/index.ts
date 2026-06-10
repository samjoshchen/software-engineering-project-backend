import express from 'express';
import cors from 'cors';
import { env } from './config/env';
import { connectDatabase } from './db/mongoose';
import { aiRouter } from './routes/ai';
import { authRouter } from './routes/auth';
import { courseProgressRouter } from './routes/courseProgress';
import { leaderboardRouter } from './routes/leaderboard';
import { paymentRouter } from './routes/payment';
import { statsRouter } from './routes/stats';
import { usersRouter } from './routes/users';

const app = express();
const PORT = env.port;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/stats', statsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/ai', aiRouter);
app.use('/api/course-progress', courseProgressRouter);
app.use('/api/payment', paymentRouter);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  void _next;
  const message = error instanceof Error ? error.message : 'Internal server error';
  res.status(500).json({ message });
});

async function bootstrap(): Promise<void> {
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`CyberLearn server running on port ${PORT}`);
  });
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown startup error';
  console.error(`Failed to bootstrap server: ${message}`);
  process.exit(1);
});

export default app;
