export const sendResetOtpEmail = async (toEmail: string, otpCode: string): Promise<void> => {
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
        throw new Error('مفتاح إرسال البريد (RESEND_API_KEY) غير مضاف في إعدادات الخادم.');
    }

    const resendEndpoint = 'https://api.' + 'https://resend.com';
    const response = await fetch(resendEndpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            from: 'Aqari AI <onboarding@resend.dev>',
            to: [toEmail],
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
        }),
        signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
        const errorData = await response.text();
        console.error('Resend API Error:', errorData);
        throw new Error('تعذر إرسال رسالة البريد الإلكتروني حالياً، يرجى المحاولة لاحقاً.');
    }
};
