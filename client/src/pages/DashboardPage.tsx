import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { PropertyCard, type PropertyItem } from '../components/PropertyCard';
import { TeamManagement } from '../components/TeamManagement';
import { ExcelImport } from '../components/ExcelImport';

interface SpeechRecognitionResultLike {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export const DashboardPage: React.FC = () => {
  const { token, user, workspace, logout, apiUrl } = useAuth();

  const [isConnected, setIsConnected] = useState(false);
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [loadingProps, setLoadingProps] = useState(true);
  const [activeTab, setActiveTab] = useState<'search' | 'inventory' | 'add' | 'team'>('search');

  // حالة البحث الهجين والصوتي
  const [question, setQuestion] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [searching, setSearching] = useState(false);
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiSources, setAiSources] = useState<PropertyItem[]>([]);
  const [searchError, setSearchError] = useState('');

  // حالة إضافة وحدة جديدة (يدوياً أو بالإملاء الصوتي)
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState<
    'apartment' | 'villa' | 'commercial' | 'land' | 'other'
  >('apartment');
  const [district, setDistrict] = useState('');
  const [area, setArea] = useState('');
  const [price, setPrice] = useState('');
  const [publicDescription, setPublicDescription] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [savingProp, setSavingProp] = useState(false);
  const [isDictatingProp, setIsDictatingProp] = useState(false);
  const [parsingVoiceProp, setParsingVoiceProp] = useState(false);
  const [formMessage, setFormMessage] = useState('');

  useEffect(() => {
    const fetchProperties = async () => {
      if (!token) {
        setLoadingProps(false);
        return;
      }

      try {
        const res = await fetch(`${apiUrl}/api/properties`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401 || res.status === 403) {
          logout();
          return;
        }

        const data = await res.json();
        if (res.ok && data.status === 'success') {
          setProperties(data.data);
        }
      } catch {
        console.error('Failed to fetch properties');
      } finally {
        setLoadingProps(false);
      }
    };

    fetchProperties();
  }, [token, apiUrl, logout]);

  useEffect(() => {
    if (!token) return;

    const socket = io(apiUrl, { auth: { token } });
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('property:created', (newProp: PropertyItem) => {
      setProperties((prev) =>
        prev.some((property) => property._id === newProp._id)
          ? prev
          : [newProp, ...prev]
      );
    });
    socket.on('property:updated', (updatedProp: PropertyItem) => {
      setProperties((prev) =>
        prev.map((property) =>
          property._id === updatedProp._id ? updatedProp : property
        )
      );
      setAiSources((prev) =>
        prev.map((property) =>
          property._id === updatedProp._id
            ? { ...updatedProp, score: property.score }
            : property
        )
      );
    });
    socket.on('property:deleted', (deletedId: string) => {
      setProperties((prev) =>
        prev.filter((property) => property._id !== deletedId)
      );
      setAiSources((prev) =>
        prev.filter((property) => property._id !== deletedId)
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [token, apiUrl]);

  // البحث الصوتي في المخزون
  const handleVoiceSearch = () => {
    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionAPI =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setSearchError('متصفحك الحالي لا يدعم الإدخال الصوتي، يرجى الكتابة يدوياً.');
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'ar-EG';
    recognition.interimResults = false;
    recognition.onstart = () => {
      setIsListening(true);
      setSearchError('');
    };
    recognition.onresult = (event) => {
      const firstResult = event.results?.[0]?.[0];
      if (firstResult?.transcript) setQuestion(firstResult.transcript);
    };
    recognition.onerror = () => {
      setIsListening(false);
      setSearchError('تعذر التقاط الصوت، تأكد من السماح للمتصفح باستخدام الميكروفون.');
    };
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  // الإملاء الصوتي الذكي لتعبئة حقول الوحدة تلقائياً
  const handleVoiceDictateProperty = () => {
    const speechWindow = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionAPI =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setFormMessage('❌ متصفحك الحالي لا يدعم الإدخال الصوتي.');
      return;
    }

    const recognition = new SpeechRecognitionAPI();
    recognition.lang = 'ar-EG';
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsDictatingProp(true);
      setFormMessage('🎙️ تحدث الآن بمواصفات الوحدة (النوع، الحي، المساحة، السعر، التفاصيل)...');
    };

    recognition.onresult = async (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (!transcript || !token) return;

      setParsingVoiceProp(true);
      setFormMessage('🤖 جاري تحليل كلامك وتوزيع البيانات في الحقول...');

      try {
        const res = await fetch(`${apiUrl}/api/properties/parse-voice`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ transcript }),
        });

        const result = await res.json();
        if (res.ok && result.status === 'success') {
          const parsed = result.data;
          if (parsed.title) setTitle(String(parsed.title));
          if (parsed.propertyType) setPropertyType(parsed.propertyType);
          if (parsed.district) setDistrict(String(parsed.district));
          if (parsed.area) setArea(String(parsed.area));
          if (parsed.price) setPrice(String(parsed.price));
          if (parsed.publicDescription) setPublicDescription(String(parsed.publicDescription));
          if (parsed.privateNotes) setPrivateNotes(String(parsed.privateNotes));
          setFormMessage('✅ تم تفريغ البيانات بنجاح! راجعها ثم اضغط حفظ الوحدة.');
        } else {
          setFormMessage(`❌ ${result.message || 'تعذر تحليل الصوت.'}`);
        }
      } catch {
        setFormMessage('❌ خطأ في الاتصال بالخادم أثناء تحليل الصوت.');
      } finally {
        setParsingVoiceProp(false);
      }
    };

    recognition.onerror = () => {
      setIsDictatingProp(false);
      setFormMessage('❌ تعذر التقاط الصوت، تأكد من صلاحية الميكروفون.');
    };

    recognition.onend = () => {
      setIsDictatingProp(false);
    };

    recognition.start();
  };
  const handleAskAI = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!question.trim() || !token) return;

    setSearching(true);
    setSearchError('');
    setAiAnswer('');
    setAiSources([]);

    try {
      const res = await fetch(`${apiUrl}/api/properties/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          district: filterDistrict.trim() || undefined,
          onlyAvailable,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.message || 'حدث خطأ أثناء البحث.');
        return;
      }

      setAiAnswer(data.answer);
      setAiSources(data.sources || []);
    } catch {
      setSearchError('تعذر الاتصال بالخادم، تحقق من اتصال الإنترنت.');
    } finally {
      setSearching(false);
    }
  };

  const handleCreateProperty = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;

    setSavingProp(true);
    setFormMessage('');

    try {
      const res = await fetch(`${apiUrl}/api/properties`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          propertyType,
          district,
          area: Number(area),
          price: Number(price),
          publicDescription,
          privateNotes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormMessage(`❌ ${data.message || 'فشل حفظ الوحدة'}`);
        return;
      }

      setTitle('');
      setPropertyType('apartment');
      setDistrict('');
      setArea('');
      setPrice('');
      setPublicDescription('');
      setPrivateNotes('');
      setFormMessage('✅ تم حفظ الوحدة وفهرستها بالذكاء الاصطناعي بنجاح!');
      window.setTimeout(() => {
        setFormMessage('');
        setActiveTab('inventory');
      }, 1200);
    } catch {
      setFormMessage('❌ خطأ في الاتصال بالخادم.');
    } finally {
      setSavingProp(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    newStatus: 'available' | 'reserved' | 'sold'
  ) => {
    if (!token) return;

    try {
      await fetch(`${apiUrl}/api/properties/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch {
      alert('تعذر تحديث حالة الوحدة.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!token || !window.confirm('هل أنت متأكد من حذف هذه الوحدة نهائياً؟')) return;

    try {
      await fetch(`${apiUrl}/api/properties/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      alert('تعذر حذف الوحدة.');
    }
  };

  const isAdmin = user?.role === 'admin';
  const tabClass = (tab: typeof activeTab) =>
    `py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition ${
      activeTab === tab
        ? 'bg-slate-900 text-white shadow'
        : 'text-slate-600 hover:bg-slate-100'
    }`;

  return (
    <div dir="rtl" className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white sticky top-0 z-20 shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🏢</span>
            <div>
              <h1 className="font-bold text-sm sm:text-base leading-tight">
                {workspace?.name || 'عقاري AI'}
              </h1>
              <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-0.5">
                <span>
                  {user?.name} ({isAdmin ? 'مدير' : 'مبيعات'})
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                    }`}
                  />
                  {isConnected ? 'متصل لحظياً' : 'غير متصل'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
          >
            خروج
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">
        <div
          className={`grid ${
            isAdmin ? 'grid-cols-4' : 'grid-cols-3'
          } gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm mb-5`}
        >
          <button type="button" onClick={() => setActiveTab('search')} className={tabClass('search')}>
            🤖 المساعد الذكي
          </button>
          <button type="button" onClick={() => setActiveTab('inventory')} className={tabClass('inventory')}>
            📋 المخزون ({properties.length})
          </button>
          <button type="button" onClick={() => setActiveTab('add')} className={tabClass('add')}>
            ➕ إضافة وحدة
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                activeTab === 'team'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              👥 الفريق
            </button>
          )}
        </div>

        {activeTab === 'search' && (
          <section className="space-y-4">
            <form onSubmit={handleAskAI} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <label className="block">
                <span className="block text-sm font-bold text-slate-800 mb-2">اسأل عن العقارات</span>
                <div className="flex gap-2">
                  <input
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="مثال: شقة في حي الأزهر في حدود 2 مليون..."
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-slate-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleVoiceSearch}
                    className={`shrink-0 rounded-xl px-3 text-lg ${
                      isListening ? 'bg-rose-100 text-rose-700 animate-pulse' : 'bg-slate-100 text-slate-700'
                    }`}
                    aria-label="بحث صوتي"
                  >
                    🎙️
                  </button>
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(event) => setMaxPrice(event.target.value)}
                  placeholder="الحد الأقصى للسعر"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={filterDistrict}
                  onChange={(event) => setFilterDistrict(event.target.value)}
                  placeholder="المنطقة"
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(event) => setOnlyAvailable(event.target.checked)}
                  />
                  المتاح فقط
                </label>
              </div>

              {searchError && <p className="text-sm text-rose-600">{searchError}</p>}
              <button
                type="submit"
                disabled={searching || !question.trim()}
                className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {searching ? 'جارٍ البحث...' : 'بحث بالذكاء الاصطناعي'}
              </button>
            </form>

            {aiAnswer && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-2 text-sm font-bold">النتيجة</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{aiAnswer}</p>
              </div>
            )}

            {aiSources.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {aiSources.map((property) => (
                  <PropertyCard
                    key={property._id}
                    prop={property}
                    workspaceName={workspace?.name || 'مكتب عقاري'}
                    isAdmin={isAdmin}
                    showScore
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'inventory' && (
          <section>
            {loadingProps ? (
              <p className="text-center text-sm text-slate-500 py-10">جارٍ تحميل الوحدات...</p>
            ) : properties.length === 0 ? (
              <p className="text-center text-sm text-slate-500 py-10">لا توجد وحدات عقارية مضافة.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {properties.map((property) => (
                  <PropertyCard
                    key={property._id}
                    prop={property}
                    workspaceName={workspace?.name || 'مكتب عقاري'}
                    isAdmin={isAdmin}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'add' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            {isAdmin && (
              <ExcelImport onComplete={() => setActiveTab('inventory')} />
            )}
            <h2 className="text-base font-bold mb-4">إضافة وحدة عقارية</h2>
            <form onSubmit={handleCreateProperty} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleVoiceDictateProperty}
                disabled={isDictatingProp || parsingVoiceProp}
                className={`sm:col-span-2 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  isDictatingProp
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                🎙️{' '}
                {isDictatingProp
                  ? 'جاري الاستماع...'
                  : parsingVoiceProp
                    ? 'جاري التفريغ...'
                    : 'إملاء بيانات الوحدة بالصوت'}
              </button>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                placeholder="اسم الوحدة"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <select
                value={propertyType}
                onChange={(event) => setPropertyType(event.target.value as typeof propertyType)}
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="apartment">شقة</option>
                <option value="villa">فيلا</option>
                <option value="commercial">تجاري / إداري</option>
                <option value="land">أرض</option>
                <option value="other">أخرى</option>
              </select>
              <input
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                required
                placeholder="المنطقة"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <input
                type="number"
                value={area}
                onChange={(event) => setArea(event.target.value)}
                required
                min="0"
                placeholder="المساحة بالمتر"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <input
                type="number"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
                min="0"
                placeholder="السعر"
                className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <textarea
                value={publicDescription}
                onChange={(event) => setPublicDescription(event.target.value)}
                required
                placeholder="الوصف المعلن"
                className="sm:col-span-2 min-h-24 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              <textarea
                value={privateNotes}
                onChange={(event) => setPrivateNotes(event.target.value)}
                placeholder="ملاحظات داخلية خاصة بالمكتب"
                className="sm:col-span-2 min-h-20 rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
              {formMessage && <p className="sm:col-span-2 text-sm">{formMessage}</p>}
              <button
                type="submit"
                disabled={savingProp}
                className="sm:col-span-2 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {savingProp ? 'جارٍ الحفظ...' : 'حفظ الوحدة'}
              </button>
            </form>
          </section>
        )}

        {activeTab === 'team' && isAdmin && <TeamManagement />}
      </main>
    </div>
  );
};
