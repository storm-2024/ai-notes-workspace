import mongoose, { Document, Schema } from 'mongoose';

export interface IWorkspace extends Document {
  name: string;
  industry: 'real_estate' | 'ecommerce' | 'legal' | 'general';
  plan: 'trial' | 'pro';
  expiresAt: Date;
  dailyQueryCount: number;
  lastQueryDate: string;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    name: {
      type: String,
      required: [true, 'اسم المكتب أو الشركة مطلوب'],
      trim: true,
    },
    industry: {
      type: String,
      enum: ['real_estate', 'ecommerce', 'legal', 'general'],
      default: 'real_estate',
    },
    plan: {
      type: String,
      enum: ['trial', 'pro'],
      default: 'trial',
    },
    // فترة تجريبية تلقائية لمدة 14 يوماً عند إنشاء الحساب
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    dailyQueryCount: {
      type: Number,
      default: 0,
    },
    lastQueryDate: {
      type: String,
      default: () => new Date().toISOString().split('T').at(0) || '',
    },
  },
  { timestamps: true }
);

export const Workspace = mongoose.model<IWorkspace>('Workspace', WorkspaceSchema);
