const sendBrevoEmail = async (payload: {
  to: Array<{ email: string; name?: string }>;
  replyTo?: { email: string; name?: string };
  subject: string;
  htmlContent: string;
}): Promise<void> => {
  const webhookUrl = process.env.GOOGLE_MAIL_WEBHOOK_URL;

  if (!webhookUrl) {
    throw new Error('رابط خدمة البريد (GOOGLE_MAIL_WEBHOOK_URL) غير مضاف في إعدادات الخادم.');
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: 'Aqari_Mail_Secret_2026',
      to: payload.to[0]?.email,
      replyTo: payload.replyTo?.email,
      subject: payload.subject,
      htmlContent: payload.htmlContent,
    }),
    signal: AbortSignal.timeout(10000),
  });

  const result = await response.json();
  if (!response.ok || result.status !== 'success') {
    console.error('Google Mail Webhook Error:', result);
    throw new Error('تعذر إرسال رسالة البريد الإلكتروني حالياً.');
  }
};


export const sendResetOtpEmail = async (toEmail: string, otpCode: string): Promise<void> => {
  await sendBrevoEmail({
    to: [{ email: toEmail }],
    subject: 'رمز استعادة كلمة المرور - منصة عقاري AI',
    htmlContent: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0f172a;">استعادة كلمة المرور</h2>
        <p style="color: #475569; font-size: 14px;">رمز التحقق الخاص بحسابك في <strong>عقاري AI</strong>:</p>
        <div style="background: #f1f5f9; padding: 16px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <span style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #059669;">${otpCode}</span>
        </div>
        <p style="color: #64748b; font-size: 12px;">صالح لمدة <strong>10 دقائق فقط</strong>.</p>
      </div>
    `,
  });
};

export const sendRenewalEmails = async (params: {
  referenceId: string;
  workspaceName: string;
  clientEmail: string;
  planLabel: string;
  amount: number;
  walletNumber: string;
}): Promise<void> => {
  const adminEmail = process.env.BREVO_SENDER_EMAIL || 'the.united.company2030@gmail.com';

  // 1. إشعار للإدارة بتفاصيل العميل والرقم المرجعي
  await sendBrevoEmail({
    to: [{ email: adminEmail, name: 'إدارة عقاري AI' }],
    replyTo: { email: params.clientEmail, name: params.workspaceName },
    subject: `🔔 طلب تجديد اشتراك [${params.referenceId}] - ${params.workspaceName}`,
    htmlContent: `
      <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #cbd5e1; border-radius: 12px;">
        <h2 style="color: #0f172a;">طلب تجديد باقة جديد</h2>
        <ul style="font-size: 14px; color: #334155; line-height: 1.8;">
          <li><strong>الرقم المرجعي للطلب:</strong> ${params.referenceId}</li>
          <li><strong>اسم المكتب العقاري:</strong> ${params.workspaceName}</li>
          <li><strong>بريد العميل:</strong> ${params.clientEmail}</li>
          <li><strong>الباقة المختارة:</strong> ${params.planLabel}</li>
          <li><strong>المبلغ المطلوب:</strong> ${params.amount} ج.م (فودافون كاش)</li>
        </ul>
        <p style="font-size: 13px; color: #64748b;">بانتظار إرسال العميل لصورة إيصال التحويل لتفعيل الحساب يدوياً خلال 24 ساعة.</p>
      </div>
    `,
  });

  // 2. رسالة تأكيد للعميل تحتوي على رقم المحفظة وخطوات التفعيل
  await sendBrevoEmail({
    to: [{ email: params.clientEmail, name: params.workspaceName }],
    replyTo: { email: adminEmail, name: 'دعم عقاري AI' },
    subject: `✅ تفاصيل طلب تجديد الاشتراك [${params.referenceId}] - عقاري AI`,
    htmlContent: `
      <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #059669;">تم تسجيل طلب تجديد الاشتراك بنجاح</h2>
        <p style="font-size: 14px; color: #334155;">مرحباً <strong>${params.workspaceName}</strong>، إليك بيانات الدفع وخطوات تفعيل حسابك:</p>
        <div style="background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; margin: 16px 0; font-size: 14px;">
          <p style="margin: 6px 0;"><strong>الرقم المرجعي للطلب:</strong> <span style="color: #059669; font-weight: bold;">${params.referenceId}</span></p>
          <p style="margin: 6px 0;"><strong>الباقة المختارة:</strong> ${params.planLabel}</p>
          <p style="margin: 6px 0;"><strong>المبلغ المطلوب تحويله:</strong> ${params.amount} جنيه مصري</p>
          <p style="margin: 6px 0;"><strong>رقم محفظة فودافون كاش:</strong> <span style="font-size: 18px; font-weight: bold; color: #dc2626;" dir="ltr">${params.walletNumber}</span></p>
        </div>
        <h3 style="font-size: 14px; color: #0f172a;">خطوات التفعيل:</h3>
        <ol style="font-size: 13px; color: #475569; line-height: 1.8;">
          <li>حوّل مبلغ <strong>${params.amount} ج.م</strong> إلى محفظة فودافون كاش الموضحة أعلاه.</li>
          <li>التقط صورة شاشة (Screenshot) لإيصال نجاح التحويل أو رسالة التأكيد النصية.</li>
          <li>أرسل صورة الإيصال عبر البريد إلى: <strong>${adminEmail}</strong>، واكتب الرقم المرجعي <strong>(${params.referenceId})</strong> في <strong>خانة الموضوع (Subject)</strong> وفي نص الرسالة لتسريع التفعيل.</li>
          <li>سيتم مراجعة التحويل وتفعيل اشتراك مكتبك بالكامل خلال <strong>24 ساعة كحد أقصى</strong>.</li>
        </ol>
      </div>
    `,
  });
};

export const sendSupportTicketEmail = async (params: {
  ticketId: string;
  senderName: string;
  senderEmail: string;
  category: string;
  message: string;
}): Promise<void> => {
  const adminEmail = process.env.BREVO_SENDER_EMAIL || 'the.united.company2030@gmail.com';

  // 1. إرسال الرسالة لبريد الإدارة
  await sendBrevoEmail({
    to: [{ email: adminEmail, name: 'الدعم الفني - عقاري AI' }],
    replyTo: { email: params.senderEmail, name: params.senderName },
    subject: `📩 [${params.category}] تذكرة دعم (${params.ticketId}) من ${params.senderName}`,
    htmlContent: `
      <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #cbd5e1; border-radius: 12px;">
        <h2 style="color: #0f172a;">رسالة تواصل جديدة (${params.category})</h2>
        <p><strong>رقم التذكرة:</strong> ${params.ticketId}</p>
        <p><strong>الاسم / المكتب:</strong> ${params.senderName}</p>
        <p><strong>البريد الإلكتروني:</strong> ${params.senderEmail}</p>
        <div style="background: #f8fafc; padding: 14px; border-radius: 8px; margin-top: 12px; white-space: pre-wrap;">${params.message}</div>
      </div>
    `,
  });

  // 2. إرسال تأكيد استلام للعميل
  await sendBrevoEmail({
    to: [{ email: params.senderEmail, name: params.senderName }],
    subject: `✅ تم استلام رسالتك بنجاح [${params.ticketId}] - عقاري AI`,
    htmlContent: `
      <div dir="rtl" style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h3 style="color: #059669;">شكراً لتواصلك مع فريق عقاري AI</h3>
        <p style="font-size: 14px; color: #334155;">مرحباً <strong>${params.senderName}</strong>، تم استلام رسالتك بنجاح تحت رقم المتابعة <strong>${params.ticketId}</strong>، وسيقوم فريقنا بالرد عليك في أقرب وقت.</p>
      </div>
    `,
  });
};
