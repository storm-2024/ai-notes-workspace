import React, { useState } from 'react';

export interface PropertyItem {
  _id: string;
  title: string;
  propertyType: 'apartment' | 'villa' | 'commercial' | 'land' | 'other';
  district: string;
  area: number;
  price: number;
  status: 'available' | 'reserved' | 'sold';
  publicDescription: string;
  privateNotes: string;
  imageUrls?: string[];
  score?: number;
  createdAt: string;
}

interface PropertyCardProps {
  prop: PropertyItem;
  workspaceName: string;
  isAdmin: boolean;
  showScore?: boolean;
  onStatusChange: (id: string, status: 'available' | 'reserved' | 'sold') => void;
  onEdit?: (prop: PropertyItem) => void;
  onDelete: (id: string) => void;
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: 'شقة',
  villa: 'فيلا',
  commercial: 'تجاري / إداري',
  land: 'أرض',
  other: 'أخرى',
};

const STATUS_BADGES: Record<string, { label: string; classes: string }> = {
  available: { label: 'متاح', classes: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  reserved: { label: 'محجوز', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
  sold: { label: 'تم البيع', classes: 'bg-rose-100 text-rose-800 border-rose-200' },
};

export const PropertyCard: React.FC<PropertyCardProps> = ({
  prop,
  workspaceName,
  isAdmin,
  showScore = false,
  onStatusChange,
  onEdit,
  onDelete,
}) => {
  const badge = STATUS_BADGES[prop.status] ?? STATUS_BADGES.available;
  const images = Array.isArray(prop.imageUrls) ? prop.imageUrls : [];
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);

  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [selectedImageIndices, setSelectedImageIndices] = useState<number[]>([]);
  const [customMessage, setCustomMessage] = useState('');

  const buildWhatsAppMessage = (chosenIndices: number[]) => {
    const typeName = PROPERTY_TYPE_LABELS[prop.propertyType] || 'عقار';
    const parts = [
      `*عرض عقاري مميز من ${workspaceName || 'مكتبنا'}*`,
      `*${prop.title}* (${typeName})`,
      `- *المنطقة:* ${prop.district}`,
      `- *المساحة:* ${prop.area} م²`,
      `- *السعر المطلوب:* ${prop.price.toLocaleString('ar-EG')} جنيه`,
      `- *التفاصيل:* ${prop.publicDescription}`,
    ];

    const chosenUrls = chosenIndices
      .map((index) => images[index])
      .filter((url): url is string => Boolean(url));

    if (chosenUrls.length > 0) {
      parts.push('\n*صور العقار:*');
      chosenUrls.forEach((url, index) => {
        parts.push(`• صورة ${index + 1}: ${url}`);
      });
    }

    parts.push('\nللمعاينة والاستفسار يسعدنا تواصلكم معنا.');
    return parts.join('\n');
  };

  const openWhatsAppWindow = (messageText: string) => {
    const cleanText = messageText.replace(/\uFFFD/g, '').trim();
    const encoded = encodeURIComponent(cleanText);
    window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const handleWhatsAppButtonClick = () => {
    if (images.length === 0) {
      openWhatsAppWindow(buildWhatsAppMessage([]));
      return;
    }

    const allIndices = images.map((_, index) => index);
    setSelectedImageIndices(allIndices);
    setCustomMessage(buildWhatsAppMessage(allIndices));
    setShowWhatsAppModal(true);
  };

  const toggleImageSelection = (index: number) => {
    setSelectedImageIndices((previous) => {
      const next = previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index].sort((a, b) => a - b);
      setCustomMessage(buildWhatsAppMessage(next));
      return next;
    });
  };

  const handleSelectAllOrNoneImages = (selectAll: boolean) => {
    const next = selectAll ? images.map((_, index) => index) : [];
    setSelectedImageIndices(next);
    setCustomMessage(buildWhatsAppMessage(next));
  };

  return (
    <>
      <article className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                {PROPERTY_TYPE_LABELS[prop.propertyType] || 'عقار'}
              </span>
              {showScore && prop.score !== undefined && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                  تطابق {Math.round(prop.score * 100)}%
                </span>
              )}
              {images.length > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                  📸 {images.length} {images.length === 1 ? 'صورة' : 'صور'}
                </span>
              )}
            </div>
            <h3 className="font-bold text-slate-900 text-base mt-1.5">{prop.title}</h3>
          </div>

          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${badge.classes}`}>
            {badge.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-xl text-center border border-slate-100">
          <div>
            <span className="block text-[11px] text-slate-500">المنطقة</span>
            <span className="font-bold text-xs text-slate-800">{prop.district}</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-500">المساحة</span>
            <span className="font-bold text-xs text-slate-800">{prop.area} م²</span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-500">السعر المعلن</span>
            <span className="font-bold text-xs text-emerald-700">
              {prop.price.toLocaleString('ar-EG')} ج
            </span>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {prop.publicDescription}
        </p>

        {images.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {images.map((imageUrl, index) => (
              <button
                key={`${prop._id}-img-${index}`}
                type="button"
                onClick={() => setActiveImageIndex(index)}
                className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-500 shrink-0 group focus:outline-none"
                title="اضغط لتكبير الصورة"
              >
                <img
                  src={imageUrl}
                  alt={`${prop.title} - صورة ${index + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                />
                <span className="absolute bottom-0.5 right-0.5 bg-black/60 text-white text-[10px] px-1 rounded">
                  {index + 1}
                </span>
              </button>
            ))}
          </div>
        )}

        {prop.privateNotes && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <span className="font-bold block mb-0.5">🔒 أسرار المكتب (لا تُرسل للعميل):</span>
            <span>{prop.privateNotes}</span>
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleWhatsAppButtonClick}
            className="flex-1 min-w-[125px] py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition shadow-sm"
          >
            <span>📲</span>
            <span>إرسال واتساب للعميل</span>
          </button>

          <select
            value={prop.status}
            onChange={(event) =>
              onStatusChange(prop._id, event.target.value as 'available' | 'reserved' | 'sold')
            }
            aria-label="تغيير حالة الوحدة"
            className="py-2 px-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="available">🟢 متاح</option>
            <option value="reserved">🟡 محجوز</option>
            <option value="sold">🔴 مباع</option>
          </select>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(prop)}
              title="تعديل بيانات وصور الوحدة"
              className="py-2 px-2.5 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition text-xs font-bold"
            >
              ✏️ تعديل
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onDelete(prop._id)}
              title="حذف الوحدة"
              className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition text-xs"
            >
              🗑️
            </button>
          )}
        </div>
      </article>

      {showWhatsAppModal && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowWhatsAppModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                📲 تخصيص رسالة واتساب والصور
              </h3>
              <button
                type="button"
                onClick={() => setShowWhatsAppModal(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                ✕ إغلاق
              </button>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-slate-700">
                  اختر الصور المرفقة ({selectedImageIndices.length} من {images.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectAllOrNoneImages(true)}
                    className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold"
                  >
                    تحديد الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectAllOrNoneImages(false)}
                    className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                  >
                    بدون صور
                  </button>
                </div>
              </div>

              {images.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {images.map((imageUrl, index) => {
                    const isSelected = selectedImageIndices.includes(index);
                    return (
                      <button
                        key={`wa-pick-${index}`}
                        type="button"
                        onClick={() => toggleImageSelection(index)}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 transition ${isSelected
                            ? 'border-emerald-600 ring-2 ring-emerald-200'
                            : 'border-slate-200 opacity-50 hover:opacity-80'
                          }`}
                      >
                        <img
                          src={imageUrl}
                          alt={`اختيار ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute top-1 right-1 w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/90 text-slate-500 border border-slate-300'
                            }`}
                        >
                          {isSelected ? '✓' : index + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                معاينة وتعديل نص الرسالة (يُحفظ دون أسرار المكتب):
              </label>
              <textarea
                value={customMessage}
                onChange={(event) => setCustomMessage(event.target.value)}
                rows={7}
                className="w-full rounded-xl border border-slate-300 p-3 text-xs sm:text-sm leading-relaxed focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  openWhatsAppWindow(customMessage);
                  setShowWhatsAppModal(false);
                }}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow transition"
              >
                🚀 فتح واتساب والإرسال الآن
              </button>
              <button
                type="button"
                onClick={() => setShowWhatsAppModal(false)}
                className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {activeImageIndex !== null && images[activeImageIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-4"
          onClick={() => setActiveImageIndex(null)}
        >
          <div
            className="relative max-w-3xl w-full flex flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white text-xs sm:text-sm px-1">
              <span className="font-bold truncate max-w-[70%]">{prop.title}</span>
              <div className="flex items-center gap-3">
                <span>
                  {activeImageIndex + 1} / {images.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveImageIndex(null)}
                  className="px-3 py-1 bg-white/15 hover:bg-white/25 rounded-lg font-bold"
                >
                  ✕ إغلاق
                </button>
              </div>
            </div>

            <img
              src={images[activeImageIndex]}
              alt={prop.title}
              className="max-h-[75vh] w-auto rounded-2xl object-contain shadow-2xl border border-white/10"
            />

            {images.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((previous) =>
                      previous !== null
                        ? (previous - 1 + images.length) % images.length
                        : 0
                    )
                  }
                  className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold"
                >
                  ◀ السابقة
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveImageIndex((previous) =>
                      previous !== null ? (previous + 1) % images.length : 0
                    )
                  }
                  className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold"
                >
                  التالية ▶
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};