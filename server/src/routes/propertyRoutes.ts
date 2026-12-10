import { Router } from 'express';
import {
  getProperties,
  createProperty,
  updateProperty,
  deleteProperty,
  askPropertyAssistant,
} from '../controllers/propertyController.ts';
import { protect } from '../middlewares/authMiddleware.ts';

const router = Router();

// حماية جميع مسارات العقارات بتسجيل الدخول وفحص اشتراك المكتب
router.use(protect);

router.get('/', getProperties);
router.post('/', createProperty);
router.put('/:id', updateProperty);
router.delete('/:id', deleteProperty);
router.post('/ask', askPropertyAssistant);

export default router;
