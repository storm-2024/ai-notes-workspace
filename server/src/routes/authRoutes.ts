import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerWorkspace,
  login,
  addAgent,
  getMe,
  getAgents,
  deleteAgent,
  forgotPassword,
  resetPassword,
  requestRenewal,
  sendSupportMessage,
  checkWorkspaceStatus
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
router.get('/agents', protect, restrictToAdmin, getAgents);
router.post('/agents', protect, restrictToAdmin, addAgent);
router.delete('/agents/:id', protect, restrictToAdmin, deleteAgent);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);
router.post('/request-renewal', authLimiter, requestRenewal);
router.post('/support', authLimiter, sendSupportMessage);
router.post('/check-status', authLimiter, checkWorkspaceStatus);

export default router;
