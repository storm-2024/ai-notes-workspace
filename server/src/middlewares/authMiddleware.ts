import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Workspace } from '../models/Workspace.ts';
import type { UserRole } from '#shared/contracts.ts';

export interface AuthPayload {
  userId: string;
  workspaceId: string;
    role: UserRole;
}

// توسيع واجهة Request في Express لتشمل بيانات المستخدم المصادق عليه
declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        status: 'error',
        message: 'غير مصرح لك بالوصول، يرجى تسجيل الدخول أولاً.',
      });
      return;
    }

    const token = authHeader.split(' ').at(1);
    const secret = process.env.JWT_SECRET;

    if (!token || !secret) {
      res.status(401).json({
        status: 'error',
        message: 'رمز الدخول غير صالح أو إعدادات الخادم ناقصة.',
      });
      return;
    }

    const decoded = jwt.verify(token, secret) as AuthPayload;

    // التحقق من سريان اشتراك المكتب
    const workspace = await Workspace.findById(decoded.workspaceId);
    if (!workspace) {
      res.status(404).json({
        status: 'error',
        message: 'المكتب أو مساحة العمل غير موجودة.',
      });
      return;
    }

    if (new Date() > new Date(workspace.expiresAt)) {
      res.status(403).json({
        status: 'error',
        message: 'انتهت الفترة التجريبية أو الاشتراك الشهري للمكتب، يرجى التجديد للمتابعة.',
      });
      return;
    }

    req.user = decoded;
    next();
  } catch {
    res.status(401).json({
      status: 'error',
      message: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.',
    });
  }
};

// وسيط للتحقق من أن المستخدم هو مدير المكتب (Admin)
export const restrictToAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== 'admin') {
    res.status(403).json({
      status: 'error',
      message: 'هذا الإجراء متاح لمدير المكتب (Admin) فقط.',
    });
    return;
  }
  next();
};
