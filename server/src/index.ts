import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import express, { type Request, type Response } from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.ts';
import { initSocket } from './config/socket.ts';
import authRoutes from './routes/authRoutes.ts';
import noteRoutes from './routes/noteRoutes.ts';
import { globalErrorHandler } from './middlewares/errorHandler.ts';
import propertyRoutes from './routes/propertyRoutes.ts';

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// الوثوق في وكيل الاستضافة السحابية (Railway / Nginx) لعمل Rate Limiter بدقة
app.set('trust proxy', 1);

// 1. تهيئة قاعدة البيانات والاتصال اللحظي المعزول
connectDB();
initSocket(httpServer);

// 2. وسائط الأمان والحماية
app.use(helmet());

// إعداد CORS للسماح بالطلبات من العميل الرئيسي وبيئات المعاينة
const allowedOrigin = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  const mainClient = process.env.CLIENT_URL || 'http://localhost:5173';
  const isProjectPreview =
    typeof origin === 'string' &&
    origin.startsWith('https://ai-notes-workspace-') &&
    origin.endsWith('.vercel.app');

  if (!origin || origin === mainClient || isProjectPreview) {
    callback(null, true);
  } else {
    callback(new Error('Not allowed by CORS'));
  }
};

app.use(cors({ origin: allowedOrigin }));

app.use(express.json({ limit: '10kb' }));

// تحديد معدل الطلبات العام
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { status: 'error', message: 'تجاوزت الحد المسموح من الطلبات، حاول لاحقاً.' },
});
app.use('/api', limiter);

// 3. المسارات (Routes)
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', message: 'Production-grade Multi-Tenant server is running!' });
});

app.use('/api/notes', noteRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);

// 4. معالج الأخطاء المركزي
app.use(globalErrorHandler);

httpServer.listen(PORT, () => {
  console.log(`Server & WebSockets running on http://localhost:${PORT}`);
});
