import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import  crypto  from 'node:crypto';
import { Workspace } from '../models/Workspace.ts';
import { User } from '../models/User.ts';
import type { AuthPayload } from '../middlewares/authMiddleware.ts';
import { sendRenewalEmails, sendResetOtpEmail, sendSupportTicketEmail } from '../services/emailService.ts';

// دالة مساعدة لتوليد توكين JWT
const signToken = (payload: AuthPayload): string => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET is missing in environment variables');
    }
    return jwt.sign(payload, secret, { expiresIn: '7d' });
};

// دالة وقائية للتحقق من أن المدخل نص نظيف (منع NoSQL Injection)
const isCleanString = (val: unknown): val is string =>
    typeof val === 'string' && val.trim().length > 0;

const isStrongPassword = (pwd: string): boolean =>
    pwd.length >= 8 && /[a-zA-Z\u0600-\u06FF]/.test(pwd) && /\d/.test(pwd);


// للتحقق من نوع النشاط
const ALLOWED_INDUSTRIES = ['real_estate', 'ecommerce', 'legal', 'general'] as const;
type IndustryType = (typeof ALLOWED_INDUSTRIES)[number];

const isValidIndustry = (val: unknown): val is IndustryType =>
    typeof val === 'string' && ALLOWED_INDUSTRIES.includes(val as IndustryType);

/**
 * 1. تسجيل مكتب عقاري جديد + حساب مدير المكتب (Admin)
 */
export const registerWorkspace = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { workspaceName, industry, adminName, email, password } = req.body;

        if (
            !isCleanString(workspaceName) ||
            !isCleanString(adminName) ||
            !isCleanString(email) ||
            !isCleanString(password)
        ) {
            res.status(400).json({
                status: 'error',
                message: 'يرجى إدخال اسم المكتب، اسم المدير، البريد الإلكتروني، وكلمة المرور بشكل صحيح.',
            });
            return;
        }

        if (!isStrongPassword(password)) {
            res.status(400).json({
                status: 'error',
                message: 'كلمة المرور يجب أن تكون 8 خانات على الأقل وتحتوي على حروف وأرقام.',
            });
            return;
        }

        // التحقق من عدم تكرار البريد الإلكتروني
        const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            res.status(409).json({
                status: 'error',
                message: 'هذا البريد الإلكتروني مسجل بالفعل.',
            });
            return;
        }

        // إنشاء المكتب بفترة تجريبية 14 يوماً
        const workspace = await Workspace.create({
            name: workspaceName.trim(),
            industry: isValidIndustry(industry) ? industry : 'real_estate',
        });

        // إنشاء حساب مدير المكتب (Admin)
        const user = await User.create({
            name: adminName.trim(),
            email: email.toLowerCase().trim(),
            password,
            role: 'admin',
            workspaceId: workspace._id,
        });

        const token = signToken({
            userId: String(user._id),
            workspaceId: String(workspace._id),
            role: user.role,
        });

        res.status(201).json({
            status: 'success',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
            workspace: {
                id: workspace._id,
                name: workspace.name,
                industry: workspace.industry,
                plan: workspace.plan,
                expiresAt: workspace.expiresAt,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 2. تسجيل الدخول للمدير أو موظف المبيعات
 */
export const login = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { email, password } = req.body;

        if (!isCleanString(email) || !isCleanString(password)) {
            res.status(400).json({
                status: 'error',
                message: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.',
            });
            return;
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
        if (!user || !(await user.comparePassword(password))) {
            res.status(401).json({
                status: 'error',
                message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
            });
            return;
        }

        const workspace = await Workspace.findById(user.workspaceId);
        if (!workspace) {
            res.status(404).json({
                status: 'error',
                message: 'لم يتم العثور على المكتب المرتبط بهذا الحساب.',
            });
            return;
        }

        if (new Date() > new Date(workspace.expiresAt)) {
            res.status(403).json({
                status: 'error',
                code: 'SUBSCRIPTION_EXPIRED',
                workspaceName: workspace.name,
                message: 'انتهت الفترة التجريبية أو الاشتراك الشهري للمكتب، يرجى التجديد للمتابعة.',
            });
            return;
        }

        const token = signToken({
            userId: String(user._id),
            workspaceId: String(workspace._id),
            role: user.role,
        });

        res.json({
            status: 'success',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
            workspace: {
                id: workspace._id,
                name: workspace.name,
                industry: workspace.industry,
                plan: workspace.plan,
                expiresAt: workspace.expiresAt,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 3. إضافة موظف مبيعات جديد داخل نفس المكتب (متاح للمدير Admin فقط)
 */
export const addAgent = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { name, email, password } = req.body;
        const workspaceId = req.user?.workspaceId;

        if (!workspaceId) {
            res.status(401).json({
                status: 'error',
                message: 'غير مصرح لك بالوصول، يرجى تسجيل الدخول مجدداً.',
            });
            return;
        }


        if (!isCleanString(name) || !isCleanString(email) || !isCleanString(password)) {
            res.status(400).json({
                status: 'error',
                message: 'يرجى إدخال اسم الموظف، البريد الإلكتروني، وكلمة المرور.',
            });
            return;
        }

        if (!isStrongPassword(password)) {
            res.status(400).json({
                status: 'error',
                message: 'كلمة المرور يجب أن تكون 8 خانات على الأقل وتحتوي على حروف وأرقام.',
            });
            return;
        }
        
        const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            res.status(409).json({
                status: 'error',
                message: 'هذا البريد الإلكتروني مستخدم بالفعل.',
            });
            return;
        }

        const agent = await User.create({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            password,
            role: 'agent',
            workspaceId,
        });

        res.status(201).json({
            status: 'success',
            agent: {
                id: agent._id,
                name: agent.name,
                email: agent.email,
                role: agent.role,
            },
        });
    } catch (error) {
        next(error);
    }
};

/**
 * 4. جلب بيانات المستخدم الحالي والمكتب
 */
export const getMe = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = await User.findById(req.user?.userId);
        const workspace = await Workspace.findById(req.user?.workspaceId);

        if (!user || !workspace) {
            res.status(404).json({
                status: 'error',
                message: 'الحساب غير موجود.',
            });
            return;
        }

        res.json({
            status: 'success',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
            workspace: {
                id: workspace._id,
                name: workspace.name,
                industry: workspace.industry,
                plan: workspace.plan,
                expiresAt: workspace.expiresAt,
            },
        });
    } catch (error) {
        next(error);
    }
};


/**
 * 5. جلب قائمة موظفي المكتب الحالي (متاح للمدير Admin فقط)
 */
export const getAgents = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const workspaceId = req.user?.workspaceId;
    if (!workspaceId) {
      res.status(401).json({ status: 'error', message: 'غير مصرح لك.' });
      return;
    }

    const agents = await User.find({ workspaceId }).select('-password').sort({ createdAt: -1 });
    res.json({ status: 'success', data: agents });
  } catch (error) {
    next(error);
  }
};

/**
 * 6. حذف موظف من المكتب (متاح للمدير Admin فقط مع منع حذف نفسه)
 */
export const deleteAgent = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const workspaceId = req.user?.workspaceId;
    const currentUserId = req.user?.userId;
    const { id } = req.params;

    if (typeof workspaceId !== 'string' || typeof id !== 'string') {
      res.status(400).json({ status: 'error', message: 'بيانات الطلب غير صالحة.' });
      return;
    }

    if (id === currentUserId) {
      res.status(400).json({
        status: 'error',
        message: 'لا يمكنك حذف حساب المدير الخاص بك.',
      });
      return;
    }

    const deleted = await User.findOneAndDelete({ _id: id, workspaceId });
    if (!deleted) {
      res.status(404).json({
        status: 'error',
        message: 'الموظف غير موجود في مكتبك.',
      });
      return;
    }

    res.json({ status: 'success', message: 'تم حذف حساب الموظف بنجاح.' });
  } catch (error) {
    next(error);
  }
};


/**
 * 8. طلب رمز استعادة كلمة المرور عبر Gmail (OTP)
 */
export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body;
    if (!isCleanString(email)) {
      res.status(400).json({ status: 'error', message: 'يرجى إدخال البريد الإلكتروني.' });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    // لأسباب أمنية، نعيد نفس الرسالة حتى لو لم يكن البريد مسجلاً (منع كشف الحسابات)
    if (!user) {
      res.json({
        status: 'success',
        message: 'إذا كان البريد مسجلاً لدينا، فقد تم إرسال رمز التحقق إليه.',
      });
      return;
    }

    // توليد رمز من 6 أرقام وتشفيره قبل الحفظ
    const otp = String(crypto.randomInt(100000, 999999));
    user.resetOtpHash = crypto.createHash('sha256').update(otp).digest('hex');
    user.resetOtpExpires = new Date(Date.now() + 10 * 60 * 1000); // صالح 10 دقائق
    await user.save({ validateBeforeSave: false });

    await sendResetOtpEmail(user.email, otp);

    res.json({
      status: 'success',
      message: 'تم إرسال رمز التحقق المكون من 6 أرقام إلى بريدك الإلكتروني.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 9. التحقق من الرمز وتعيين كلمة المرور الجديدة
 */
export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!isCleanString(email) || !isCleanString(otp) || !isCleanString(newPassword)) {
      res.status(400).json({ status: 'error', message: 'يرجى ملء جميع الحقول المطلوبة.' });
      return;
    }

    if (!isStrongPassword(newPassword)) {
      res.status(400).json({
        status: 'error',
        message: 'كلمة المرور الجديدة يجب أن تكون 8 خانات حروف وأرقام على الأقل.',
      });
      return;
    }

    const otpHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      resetOtpHash: otpHash,
      resetOtpExpires: { $gt: new Date() },
    });

    if (!user) {
      res.status(400).json({
        status: 'error',
        message: 'رمز التحقق غير صحيح أو انتهت صلاحيته.',
      });
      return;
    }

    user.password = newPassword;
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    await user.save();

    res.json({
      status: 'success',
      message: 'تم تغيير كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.',
    });
  } catch (error) {
    next(error);
  }
};


/**
 * 10. طلب تجديد اشتراك وإرسال رقم محفظة فودافون كاش والرقم المرجعي
 */
export const requestRenewal = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, workspaceName, plan } = req.body;
    if (!isCleanString(email) || !isCleanString(workspaceName)) {
      res.status(400).json({ status: 'error', message: 'بيانات المكتب غير مكتملة.' });
      return;
    }

    const walletNumber = process.env.VODAFONE_CASH_NUMBER || 'يرجى التواصل مع الإدارة';
    const referenceId = `REQ-${crypto.randomInt(1000, 9999)}`;
    const isQuarterly = plan === 'quarterly';
    const planLabel = isQuarterly ? 'باقة 3 شهور (توفير 250 ج.م)' : 'الباقة الشهرية';
    const amount = isQuarterly ? 1100 : 450;

    await sendRenewalEmails({
      referenceId,
      workspaceName: workspaceName.trim(),
      clientEmail: email.toLowerCase().trim(),
      planLabel,
      amount,
      walletNumber,
    });

    res.json({
      status: 'success',
      data: {
        referenceId,
        walletNumber,
        planLabel,
        amount,
        adminEmail: process.env.BREVO_SENDER_EMAIL || 'the.united.company2030@gmail.com',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 11. إرسال رسالة دعم فني أو شكوى أو اقتراح
 */
export const sendSupportMessage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, category, message } = req.body;
    if (!isCleanString(name) || !isCleanString(email) || !isCleanString(message)) {
      res.status(400).json({ status: 'error', message: 'يرجى ملء الاسم والبريد ونص الرسالة.' });
      return;
    }

    const ticketId = `SUP-${crypto.randomInt(1000, 9999)}`;
    await sendSupportTicketEmail({
      ticketId,
      senderName: name.trim(),
      senderEmail: email.toLowerCase().trim(),
      category: isCleanString(category) ? category.trim() : 'استفسار عام',
      message: message.trim(),
    });

    res.json({
      status: 'success',
      ticketId,
      message: `✅ تم إرسال رسالتك بنجاح برقم متابعة (${ticketId})، وأرسلنا نسخة تأكيد إلى بريدك الإلكتروني.`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 12. فحص حالة اشتراك المكتب والأيام المتبقية في الفترة التجريبية من شاشة الدخول
 */
export const checkWorkspaceStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body;
    if (!isCleanString(email)) {
      res.json({ status: 'unknown' });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      res.json({ status: 'unknown' });
      return;
    }

    const workspace = await Workspace.findById(user.workspaceId);
    if (!workspace) {
      res.json({ status: 'unknown' });
      return;
    }

    const now = new Date();
    const expiresAt = new Date(workspace.expiresAt);
    const diffMs = expiresAt.getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));

    if (expiresAt < now) {
      res.json({
        status: 'expired',
        daysLeft: 0,
        workspaceName: workspace.name,
      });
      return;
    }

    res.json({
      status: workspace.plan === 'pro' ? 'pro' : 'trial',
      daysLeft,
      workspaceName: workspace.name,
    });
  } catch (error) {
    next(error);
  }
};
