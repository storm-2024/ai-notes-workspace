import mongoose, { Document, Schema } from 'mongoose';

export interface IProperty extends Document {
  workspaceId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  title: string;
  propertyType: 'apartment' | 'villa' | 'commercial' | 'land' | 'other';
  district: string;
  area: number;
  price: number;
  status: 'available' | 'reserved' | 'sold';
  publicDescription: string;
  privateNotes: string;
  imageUrls: string[];
  embedding: number[];
  createdAt: Date;
  updatedAt: Date;
}

const PropertySchema = new Schema<IProperty>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'عنوان الوحدة مطلوب'],
      trim: true,
    },
    propertyType: {
      type: String,
      enum: ['apartment', 'villa', 'commercial', 'land', 'other'],
      default: 'apartment',
    },
    district: {
      type: String,
      required: [true, 'الحي أو المنطقة مطلوب'],
      trim: true,
      index: true,
    },
    area: {
      type: Number,
      required: [true, 'المساحة مطلوبة'],
      min: [1, 'المساحة يجب أن تكون أكبر من صفر'],
    },
    price: {
      type: Number,
      required: [true, 'السعر المعلن مطلوب'],
      min: [0, 'السعر لا يمكن أن يكون سالباً'],
      index: true,
    },
    status: {
      type: String,
      enum: ['available', 'reserved', 'sold'],
      default: 'available',
      index: true,
    },
    // المواصفات المعلنة التي يمكن مشاركتها مع العميل
    publicDescription: {
      type: String,
      required: [true, 'وصف الوحدة مطلوب'],
      trim: true,
      maxlength: [2000, 'الوصف طويل جداً'],
    },
    // الأسرار الداخلية للمكتب (أقل سعر، رقم المالك، العمولة) - لا تُشارك مع العملاء
    privateNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'الملاحظات السرية طويلة جداً'],
    },
    // روابط صور خارجية فقط (لحماية مساحة MongoDB المجانية)
    imageUrls: {
      type: [String],
      default: [],
    },
    // المتجه الرياضي (768 أبعاد) - مخفي افتراضياً لتسريع الجلب
    embedding: {
      type: [Number],
      required: true,
      select: false,
    },
  },
  { timestamps: true }
);

export const Property = mongoose.model<IProperty>('Property', PropertySchema);
