import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerWorkspace,
  login,
  addAgent,
  getMe,
} from '../controllers/authController.ts';
import { protect, restrictToAdmin } from '../middlewares/authMiddleware.ts';

const router = Router();

// حماية مشددة ضد هجمات تخمين كلمات المرور (10 محاولات كل 15 دقيقة)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    status: 'error',
    message: 'محاولات دخول كثيرة جداً، يرجى الانتظار 15 دقيقة والمحاولة مجدداً.',
  },
});

router.post('/register', authLimiter, registerWorkspace);
router.post('/login', authLimiter, login);
router.get('/me', protect, getMe);
router.post('/agents', protect, restrictToAdmin, addAgent);

export default router;
