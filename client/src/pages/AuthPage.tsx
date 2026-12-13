import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface RenewalReceipt {
  referenceId: string;
  walletNumber: string;
  planLabel: string;
  amount: number;
  adminEmail: string;
}

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'support'>('login');
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');

  const [workspaceName, setWorkspaceName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // حالة انتهاء التجربة وتجديد الاشتراك
  const [expiredInfo, setExpiredInfo] = useState<{ workspaceName: string; email: string } | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'quarterly'>('monthly');
  const [renewalReceipt, setRenewalReceipt] = useState<RenewalReceipt | null>(null);
  // حالة فحص الفترة التجريبية والأيام المتبقية
  const [accountStatus, setAccountStatus] = useState<'unknown' | 'trial' | 'pro' | 'expired'>('unknown');
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(null);

  const handleCheckEmailStatus = async (targetEmail: string) => {
    const cleanEmail = targetEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@') || mode !== 'login') {
      setAccountStatus('unknown');
      setTrialDaysLeft(null);
      return;
    }

    try {
      const res = await fetch(`${apiUrl}/api/auth/check-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setAccountStatus(data.status || 'unknown');
      setTrialDaysLeft(typeof data.daysLeft === 'number' ? data.daysLeft : null);
    } catch {
      // تجاهل أخطاء الشبكة الصامتة أثناء الكتابة
    }
  };


  // حالة نموذج الدعم الفني والشكاوى والاقتراحات
  const [supportName, setSupportName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportCategory, setSupportCategory] = useState('استفسار عام');
  const [supportMessage, setSupportMessage] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { loginSuccess, apiUrl } = useAuth();
  const navigate = useNavigate();

  const switchMode = (newMode: 'login' | 'register' | 'forgot' | 'support') => {
    setMode(newMode);
    setResetStep('request');
    setError('');
    setSuccessMsg('');
    setExpiredInfo(null);
    setRenewalReceipt(null);
    setAccountStatus('unknown');
    setTrialDaysLeft(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setExpiredInfo(null);
    setRenewalReceipt(null);
    setSubmitting(true);

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { workspaceName, adminName, email, password, industry: 'real_estate' }
          : { email, password };

      const res = await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'SUBSCRIPTION_EXPIRED') {
          setExpiredInfo({
            workspaceName: data.workspaceName || 'مكتبي العقاري',
            email,
          });
          return;
        }
        setError(data.message || 'حدث خطأ أثناء المصادقة.');
        return;
      }

      loginSuccess(data.token, data.user, data.workspace);
      navigate('/dashboard');
    } catch {
      setError('تعذر الاتصال بالخادم، يرجى المحاولة لاحقاً.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRenewalPlan = async () => {
    if (!expiredInfo) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch(`${apiUrl}/api/auth/request-renewal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: expiredInfo.email,
          workspaceName: expiredInfo.workspaceName,
          plan: selectedPlan,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'تعذر تسجيل طلب التجديد.');
        return;
      }

      setRenewalReceipt(data.data);
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await fetch(`${apiUrl}/api/auth/support`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: supportName,
          email: supportEmail,
          category: supportCategory,
          message: supportMessage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'تعذر إرسال الرسالة.');
        return;
      }

      setSuccessMsg(data.message);
      setSupportMessage('');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await fetch(`${apiUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'تعذر إرسال رمز التحقق.');
        return;
      }

      setSuccessMsg(data.message);
      setResetStep('verify');
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await fetch(`${apiUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.');
        return;
      }

      setSuccessMsg(data.message);
      setOtp('');
      setNewPassword('');
      setPassword('');
      window.setTimeout(() => switchMode('login'), 1800);
    } catch {
      setError('تعذر الاتصال بالخادم.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div dir="rtl" className="min-h-screen bg-slate-900 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-2xl font-bold mb-4">
          🏢
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white">عقاري AI</h1>
        <p className="mt-2 text-sm text-slate-400">
          نظام إدارة المخزون العقاري والبحث الذكي لفرق المبيعات
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-800/80 backdrop-blur border border-slate-700 py-7 px-5 shadow-2xl rounded-2xl sm:px-8">
          {(mode === 'login' || mode === 'register') && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/80 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition ${mode === 'login' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition ${mode === 'register' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                  }`}
              >
                تسجيل مكتب جديد
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm text-center">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm text-center">
              {successMsg}
            </div>
          )}

          {/* شاشة انتهاء الفترة التجريبية وخطوات الدفع */}
          {expiredInfo && !renewalReceipt && (
            <div className="mb-5 p-4 rounded-2xl bg-slate-900 border border-amber-500/40 text-slate-200 text-xs space-y-4">
              <div className="border-b border-slate-800 pb-2.5">
                <h3 className="font-bold text-amber-400 text-sm">
                  ⏳ انتهت الفترة التجريبية لـ ({expiredInfo.workspaceName})
                </h3>
                <p className="text-slate-400 mt-1 leading-relaxed">
                  <strong>الخطوة 1:</strong> اختر الباقة المناسبة لمكتبك لإصدار الرقم المرجعي وعرض رقم محفظة التحويل:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedPlan('monthly')}
                  className={`p-3 rounded-xl border text-right transition ${selectedPlan === 'monthly'
                    ? 'bg-emerald-500/10 border-emerald-500 text-white'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400'
                    }`}
                >
                  <div className="font-bold text-emerald-400">الباقة الشهرية</div>
                  <div className="text-base font-extrabold text-white mt-1">450 ج.م / شهر</div>
                  <div className="text-[11px] text-slate-400 mt-1">كافة الميزات + حتى 5 موظفين</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedPlan('quarterly')}
                  className={`p-3 rounded-xl border text-right transition ${selectedPlan === 'quarterly'
                    ? 'bg-emerald-500/10 border-emerald-500 text-white'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400'
                    }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400">باقة 3 شهور</span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold">وفر 250 ج</span>
                  </div>
                  <div className="text-base font-extrabold text-white mt-1">1,100 ج.م / 3 شهور</div>
                  <div className="text-[11px] text-slate-400 mt-1">كافة الميزات + أولوية الدعم</div>
                </button>
              </div>

              <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700 flex items-center justify-between">
                <span className="text-slate-300 font-semibold">وسيلة الدفع المتاحة حالياً:</span>
                <span className="bg-red-500/20 text-red-300 border border-red-500/30 px-2.5 py-1 rounded-lg font-bold">
                  📱 فودافون كاش
                </span>
                {/* InstaPay معطل مؤقتاً للتفعيل مستقبلاً */}
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmRenewalPlan}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition text-xs sm:text-sm"
              >
                {submitting ? 'جاري إصدار طلب التجديد...' : 'تأكيد الباقة وإظهار رقم التحويل ←'}
              </button>
            </div>
          )}

          {/* بطاقة تأكيد الطلب ورقم المحفظة وخطوات التفعيل */}
          {renewalReceipt && (
            <div className="mb-5 p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/50 text-slate-200 text-xs space-y-3">
              <div className="font-bold text-emerald-400 text-sm">
                ✅ تم تسجيل طلبك برقم مرجعي: <span className="underline">{renewalReceipt.referenceId}</span>
              </div>
              <p className="text-slate-300">
                أرسلنا نسخة من هذه التفاصيل إلى بريدك الإلكتروني. لإتمام التفعيل يرجى اتباع الخطوات التالية:
              </p>
              <div className="bg-slate-900 p-3 rounded-xl border border-slate-700 space-y-1.5">
                <div><strong>المبلغ المطلوب:</strong> {renewalReceipt.amount} جنيه مصري ({renewalReceipt.planLabel})</div>
                <div>
                  <strong>رقم محفظة فودافون كاش:</strong>{' '}
                  <span dir="ltr" className="text-amber-400 font-extrabold text-sm select-all">
                    {renewalReceipt.walletNumber}
                  </span>
                </div>
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed">
                <li>حوّل المبلغ إلى رقم محفظة فودافون كاش أعلاه.</li>
                <li>التقط صورة شاشة لإيصال نجاح التحويل أو رسالة التأكيد النصية.</li>
                <li>
                  أرسل صورة الإيصال إلى بريد الإدارة: <span dir="ltr" className="text-emerald-300">{renewalReceipt.adminEmail}</span>، واكتب الرقم المرجعي <strong>({renewalReceipt.referenceId})</strong> في <strong>خانة الموضوع (Subject)</strong> لتسريع التفعيل.
                </li>

                <li>سيتم تفعيل باقة مكتبك يدوياً خلال <strong>24 ساعة كحد أقصى</strong>.</li>
              </ol>
            </div>
          )}

          {/* نموذج الدخول والتسجيل */}
          {(mode === 'login' || mode === 'register') && !expiredInfo && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">اسم المكتب أو الشركة العقارية</label>
                    <input
                      type="text"
                      required
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="مثال: شركة النيل للتسويق العقاري"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">اسم مدير المكتب</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="الاسم الكامل"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (accountStatus !== 'unknown') {
                      setAccountStatus('unknown');
                      setTrialDaysLeft(null);
                    }
                  }}
                  onBlur={(e) => handleCheckEmailStatus(e.target.value)}
                  placeholder="name@agency.com"
                  className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-300">
                    كلمة المرور (8 خانات حروف وأرقام)
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  dir="ltr"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left"
                />
              </div>

              {/* شريط تناقص الأيام المتبقية في الفترة التجريبية */}
              {mode === 'login' && accountStatus === 'trial' && trialDaysLeft !== null && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs text-center font-semibold">
                  ⏳ متبقي في فترتك التجريبية المجانية:{' '}
                  <span className="text-white font-extrabold">
                    {trialDaysLeft} {trialDaysLeft <= 10 && trialDaysLeft >= 3 ? 'أيام' : 'يوم'}
                  </span>
                </div>
              )}

              {mode === 'login' && accountStatus === 'expired' && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs text-center font-semibold">
                  ⚠️ انتهت الفترة التجريبية — اضغط أدناه لعرض خطة التجديد
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition text-sm mt-2"
              >
                {submitting
                  ? 'جاري المعالجة...'
                  : mode === 'register'
                    ? 'إنشاء المكتب وبدء التجربة المجانية (14 يوماً)'
                    : accountStatus === 'expired' || accountStatus === 'pro'
                      ? 'الدخول إلى لوحة المبيعات'
                      : 'الدخول إلى الفترة التجريبية'}
              </button>

            </form>
          )}

          {/* نموذج استعادة كلمة المرور */}
          {mode === 'forgot' && (
            <form
              onSubmit={resetStep === 'request' ? handleRequestOtp : handleResetPassword}
              className="space-y-4"
            >
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-bold text-white">🔑 استعادة كلمة المرور</h2>
                <button type="button" onClick={() => switchMode('login')} className="text-xs text-slate-400 hover:text-white">
                  ← العودة للدخول
                </button>
              </div>

              {resetStep === 'request' ? (
                <>
                  <p className="text-sm text-slate-400">أدخل بريدك الإلكتروني وسنرسل إليك رمز تحقق من 6 أرقام.</p>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@agency.com"
                    className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl transition text-sm"
                  >
                    {submitting ? 'جاري الإرسال...' : 'إرسال رمز التحقق'}
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="رمز التحقق (6 أرقام)"
                    className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-center tracking-widest font-bold"
                  />
                  <input
                    type="password"
                    required
                    dir="ltr"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="كلمة المرور الجديدة"
                    className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl transition text-sm"
                  >
                    {submitting ? 'جاري التحديث...' : 'تعيين كلمة المرور الجديدة'}
                  </button>
                </>
              )}
            </form>
          )}

          {/* نموذج التواصل والشكاوى والاقتراحات */}
          {mode === 'support' && (
            <form onSubmit={handleSupportSubmit} className="space-y-4">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-lg font-bold text-white">📩 الدعم الفني والشكاوى والاقتراحات</h2>
                <button type="button" onClick={() => switchMode('login')} className="text-xs text-slate-400 hover:text-white">
                  ← العودة للدخول
                </button>
              </div>

              <input
                type="text"
                required
                value={supportName}
                onChange={(e) => setSupportName(e.target.value)}
                placeholder="الاسم أو اسم المكتب العقاري"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
              />
              <input
                type="email"
                required
                dir="ltr"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="بريدك الإلكتروني للرد عليك"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left"
              />
              <select
                value={supportCategory}
                onChange={(e) => setSupportCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
              >
                <option value="استفسار عام">استفسار عام</option>
                <option value="اقتراح تطوير ميزة جديدة">اقتراح تطوير ميزة جديدة</option>
                <option value="شكوى أو مشكلة فنية">شكوى أو مشكلة فنية</option>
                <option value="تأكيد دفع وتفعيل باقة">تأكيد دفع وتفعيل باقة</option>
              </select>
              <textarea
                required
                rows={4}
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder="اكتب تفاصيل رسالتك أو مقترحك هنا..."
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl transition text-sm"
              >
                {submitting ? 'جاري الإرسال...' : 'إرسال الرسالة للإدارة'}
              </button>
            </form>
          )}

          {/* زر فتح نموذج الدعم في أسفل البطاقة */}
          {mode !== 'support' && (
            <button
              type="button"
              onClick={() => switchMode('support')}
              className="mt-5 w-full text-xs text-slate-400 hover:text-emerald-400 font-semibold transition"
            >
              📩 تواصل معنا • الشكاوى والاقتراحات والدعم الفني
            </button>
          )}
        </div>
      </div>
    </div>
  );
};