import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '@shared/contracts';

interface AgentItem {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export const TeamManagement: React.FC = () => {
  const { token, user, apiUrl } = useAuth();
  const [agents, setAgents] = useState<AgentItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchAgents = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${apiUrl}/api/auth/agents`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.status === 'success') {
        setAgents(data.data);
      }
    } catch {
      console.error('Failed to load agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgents();
  }, [token, apiUrl]);

  const handleAddAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setSubmitting(true);
    setMessage(null);

    try {
      const res = await fetch(`${apiUrl}/api/auth/agents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'error', text: data.message || 'تعذر إضافة الموظف.' });
        return;
      }

      setName('');
      setEmail('');
      setPassword('');
      setMessage({ type: 'success', text: '✅ تم إنشاء حساب موظف المبيعات بنجاح!' });
      fetchAgents();
    } catch {
      setMessage({ type: 'error', text: 'خطأ في الاتصال بالخادم.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAgent = async (agentId: string, agentName: string) => {
    if (!token || !window.confirm(`هل تريد حذف حساب الموظف "${agentName}" نهائياً؟`)) return;

    try {
      const res = await fetch(`${apiUrl}/api/auth/agents/${agentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setAgents((prev) => prev.filter((a) => a._id !== agentId));
      } else {
        alert(data.message || 'تعذر حذف الموظف.');
      }
    } catch {
      alert('خطأ في الاتصال بالخادم.');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* نموذج إضافة موظف جديد */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg mb-1">
          👥 إضافة موظف مبيعات جديد
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          سيتمكن الموظف من البحث في مخزون المكتب وإضافة وحدات جديدة دون صلاحية حذف الوحدات أو إدارة الفريق
        </p>

        {message && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs font-bold text-center ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleAddAgent} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم الموظف"
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm"
          />
          <input
            type="email"
            required
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="agent@agency.com"
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-left"
          />
          <input
            type="password"
            required
            dir="ltr"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="كلمة المرور (8 خانات)"
            className="px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-left"
          />

          <button
            type="submit"
            disabled={submitting}
            className="sm:col-span-3 py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl text-sm transition shadow-sm"
          >
            {submitting ? 'جاري الإنشاء...' : '➕ إنشاء حساب الموظف'}
          </button>
        </form>
      </div>

      {/* قائمة فريق العمل الحالي */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-4">
          فريق عمل المكتب ({agents.length})
        </h3>

        {loading ? (
          <p className="text-xs text-slate-500 text-center py-6">جاري تحميل الفريق...</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {agents.map((member) => (
              <div
                key={member._id}
                className="py-3 flex items-center justify-between gap-3 flex-wrap"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{member.name}</span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        member.role === 'admin'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {member.role === 'admin' ? 'مدير المكتب' : 'موظف مبيعات'}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 block mt-0.5" dir="ltr">
                    {member.email}
                  </span>
                </div>

                {member._id !== user?.id && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAgent(member._id, member.name)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-xl transition"
                  >
                    حذف الحساب
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
