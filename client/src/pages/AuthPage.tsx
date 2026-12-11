import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');

  const [workspaceName, setWorkspaceName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { loginSuccess, apiUrl } = useAuth();
  const navigate = useNavigate();

  const switchMode = (newMode: 'login' | 'register' | 'forgot') => {
    setMode(newMode);
    setResetStep('request');
    setError('');
    setSuccessMsg('');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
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
      window.setTimeout(() => {
        switchMode('login');
      }, 1800);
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
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/80 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition ${
                  mode === 'login' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2.5 text-sm font-semibold rounded-lg transition ${
                  mode === 'register' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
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

          {mode !== 'forgot' && (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      اسم المكتب أو الشركة العقارية
                    </label>
                    <input
                      type="text"
                      required
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="مثال: شركة النيل للتسويق العقاري"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      اسم مدير المكتب
                    </label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="الاسم الكامل"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:border-emerald-500"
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
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@agency.com"
                  className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left focus:outline-none focus:border-emerald-500"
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
                  className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition text-sm mt-2"
              >
                {submitting
                  ? 'جاري المعالجة...'
                  : mode === 'register'
                  ? 'إنشاء المكتب وبدء التجربة المجانية (14 يوماً)'
                  : 'دخول إلى لوحة المبيعات'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                <h2 className="text-sm font-bold text-white">🔑 استعادة كلمة المرور</h2>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  ← العودة للدخول
                </button>
              </div>

              {resetStep === 'request' ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    أدخل بريدك الإلكتروني المسجل وسنرسل إليك رمز تحقق مكوناً من 6 أرقام صالحاً لمدة 10 دقائق.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      البريد الإلكتروني
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@agency.com"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm"
                  >
                    {submitting ? 'جاري الإرسال...' : 'إرسال رمز التحقق'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      رمز التحقق المرسل لبريدك (6 أرقام)
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-center tracking-widest font-bold text-base focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      كلمة المرور الجديدة (8 خانات حروف وأرقام)
                    </label>
                    <input
                      type="password"
                      required
                      dir="ltr"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-3 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm text-left focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm"
                  >
                    {submitting ? 'جاري التحديث...' : 'تعيين كلمة المرور الجديدة'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}