import { Schema, Types, model } from 'mongoose';

export interface CourseProgressDocument {
  userId: Types.ObjectId;
  moduleSlug: string;
  completedNodes: string[];
  currentNode: string;
}

const courseProgressSchema = new Schema<CourseProgressDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    moduleSlug: { type: String, required: true, trim: true },
    completedNodes: { type: [String], required: true, default: [] },
    currentNode: { type: String, required: true },
  },
  { versionKey: false }
);

courseProgressSchema.index({ userId: 1, moduleSlug: 1 }, { unique: true });

export const CourseProgressModel = model<CourseProgressDocument>('CourseProgress', courseProgressSchema);
