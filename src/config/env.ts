import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 5000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/cyberlearn',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-jwt-secret-change-me',
  openRouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
  openRouterModel: process.env.OPENROUTER_MODEL ?? 'openai/gpt-4o-mini',
  openRouterBaseUrl: process.env.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
  cfSecretKey: process.env.CF_SECRET_KEY ?? '',
  midtransServerKey: process.env.MIDTRANS_SERVER_KEY ?? '',
  midtransClientKey: process.env.MIDTRANS_CLIENT_KEY ?? '',
  midtransIsProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
};
