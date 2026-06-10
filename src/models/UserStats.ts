import { Schema, Types, model } from 'mongoose';

export interface UserStatsDocument {
  userId: Types.ObjectId;
  xp: number;
  streak: number;
  lives: number;
  rank: number;
  lastActivityDate: Date | null;
}

const userStatsSchema = new Schema<UserStatsDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    xp: { type: Number, required: true, default: 0, min: 0 },
    streak: { type: Number, required: true, default: 0, min: 0 },
    lives: { type: Number, required: true, default: 5, min: 0 },
    rank: { type: Number, required: true, default: 0, min: 0 },
    lastActivityDate: { type: Date, default: null },
  },
  { versionKey: false }
);

export const UserStatsModel = model<UserStatsDocument>('UserStats', userStatsSchema);
