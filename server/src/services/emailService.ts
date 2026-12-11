export const sendResetOtpEmail = async (toEmail: string, otpCode: string): Promise<void> => {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;

    if (!apiKey || !senderEmail) {
        throw new Error('إعدادات البريد الإلكتروني (BREVO_API_KEY / BREVO_SENDER_EMAIL) غير مكتملة.');
    }

    const brevoUrl = ['https://api.' + 'brevo.com', 'v3', 'smtp', 'email'].join('/');


    const response = await fetch(brevoUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'api-key': apiKey,
            Accept: 'application/json',
        },
        body: JSON.stringify({
            sender: {
                name: 'عقاري AI | الدعم الفني',
                email: senderEmail,
            },
            to: [{ email: toEmail }],
            subject: 'رمز استعادة كلمة المرور - منصة عقاري AI',
            htmlContent: `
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
        console.error('Brevo API Error:', errorData);
        throw new Error('تعذر إرسال رسالة البريد الإلكتروني حالياً.');
    }
};
