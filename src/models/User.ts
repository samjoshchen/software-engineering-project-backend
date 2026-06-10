import { Schema, model } from 'mongoose';

export interface UserDocument {
  username: string;
  email: string;
  passwordHash: string;
  avatarInitial: string;
  bio: string;
  createdAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    username: { type: String, required: true, trim: true, minlength: 2, maxlength: 30 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    avatarInitial: { type: String, required: true, maxlength: 1 },
    bio: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

export const UserModel = model<UserDocument>('User', userSchema);
