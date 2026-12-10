import React from 'react';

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
  score?: number;
  createdAt: string;
}

interface PropertyCardProps {
  prop: PropertyItem;
  workspaceName: string;
  isAdmin: boolean;
  showScore?: boolean;
  onStatusChange: (id: string, status: 'available' | 'reserved' | 'sold') => void;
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
  onDelete,
}) => {
  const badge = STATUS_BADGES[prop.status] ?? STATUS_BADGES.available;

  const handleWhatsAppShare = () => {
    const typeName = PROPERTY_TYPE_LABELS[prop.propertyType] || 'عقار';
    const message = [
      `🏢 *عرض عقاري مميز من ${workspaceName || 'مكتبنا'}*`,
      `📌 *${prop.title}* (${typeName})`,
      `📍 *المنطقة:* ${prop.district}`,
      `📐 *المساحة:* ${prop.area} م²`,
      `💰 *السعر المطلوب:* ${prop.price.toLocaleString('ar-EG')} جنيه`,
      `📝 *التفاصيل:* ${prop.publicDescription}`,
      `\nللمعاينة والاستفسار يسعدنا تواصلكم معنا 🤝`,
    ].join('\n');

    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/?text=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-3">
      {/* رأس البطاقة */}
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
          </div>
          <h3 className="font-bold text-slate-900 text-base mt-1.5">{prop.title}</h3>
        </div>

        <span className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${badge.classes}`}>
          {badge.label}
        </span>
      </div>

      {/* المؤشرات الرقمية */}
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

      {/* الوصف المعلن */}
      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
        {prop.publicDescription}
      </p>

      {/* صندوق الأسرار الداخلية للمكتب فقط */}
      {prop.privateNotes && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <span className="font-bold block mb-0.5">🔒 أسرار المكتب (لا تُرسل للعميل):</span>
          <span>{prop.privateNotes}</span>
        </div>
      )}

      {/* أزرار التحكم السريعة للموبايل */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="flex-1 min-w-[130px] py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition shadow-sm"
        >
          <span>📲</span>
          <span>إرسال واتساب للعميل</span>
        </button>

        <select
          value={prop.status}
          onChange={(e) =>
            onStatusChange(prop._id, e.target.value as 'available' | 'reserved' | 'sold')
          }
          aria-label="تغيير حالة الوحدة"
          className="py-2 px-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
        >
          <option value="available">🟢 متاح</option>
          <option value="reserved">🟡 محجوز</option>
          <option value="sold">🔴 مباع</option>
        </select>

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
    </div>
  );
};
