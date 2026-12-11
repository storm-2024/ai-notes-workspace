import nodemailer from 'nodemailer';

export const sendResetOtpEmail = async (toEmail: string, otpCode: string): Promise<void> => {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error('إعدادات البريد الإلكتروني (GMAIL_USER / GMAIL_APP_PASSWORD) غير مكتملة.');
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"عقاري AI | الدعم الفني" <${user}>`,
    to: toEmail,
    subject: 'رمز استعادة كلمة المرور - منصة عقاري AI',
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0f172a;">استعادة كلمة المرور</h2>
        <p style="color: #475569; font-size: 14px;">لقد تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في <strong>عقاري AI</strong>.</p>
        <div style="background: #f1f5f9; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #059669;">${otpCode}</span>
        </div>
        <p style="color: #64748b; font-size: 12px;">هذا الرمز صالح لمدة <strong>10 دقائق فقط</strong>. إذا لم تطلب تغيير كلمة المرور، يرجى تجاهل هذه الرسالة.</p>
      </div>
    `,
  });
};
