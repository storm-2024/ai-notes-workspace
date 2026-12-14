export interface NormalizedPropertyRow {
  title: string;
  propertyType: 'apartment' | 'villa' | 'commercial' | 'land';
  district: string;
  area: number;
  price: number;
  status: 'available' | 'reserved' | 'sold';
  publicDescription: string;
  privateNotes: string;
}

// تحويل الأرقام الهندية (٠١٢٣٤٥٦٧٨٩) إلى إنجليزية (0123456789)
const toEnglishDigits = (str: string): string => {
  return str.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};

const cleanText = (val: unknown): string => {
  if (val === null || val === undefined) return '';
  return toEnglishDigits(String(val))
    .replace(/^["'\s]+|["'\s]+$/g, '')
    .replace(/"""/g, '')
    .trim();
};

// تحليل ذكي للأرقام والأسعار (يدعم الفواصل وصيغ "مليون" و "ألف")
const parseSmartPriceOrArea = (val: unknown, isPrice = false): number => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const text = cleanText(val).toLowerCase();
  if (!text) return 0;

  let multiplier = 1;
  if (isPrice) {
    if (text.includes('مليون') || text.includes('million') || /\bm\b/.test(text)) {
      multiplier = 1_000_000;
    } else if (text.includes('ألف') || text.includes('الف') || text.includes('thousand') || /\bk\b/.test(text)) {
      multiplier = 1_000;
    }
  }

  // استخراج أول رقم عشري صالح بعد إزالة الفواصل والنصوص
  const normalizedNumStr = text.replace(/,/g, '').match(/(\d+(\.\d+)?)/)?.[0] || '0';
  const num = parseFloat(normalizedNumStr);
  return Number.isFinite(num) ? Math.round(num * multiplier) : 0;
};

const normalizePropertyType = (val: string): 'apartment' | 'villa' | 'commercial' | 'land' => {
  const v = val.toLowerCase();
  if (v.includes('villa') || v.includes('فيل') || v.includes('توين') || v.includes('تاون') || v.includes('شاليه')) {
    return 'villa';
  }
  if (
    v.includes('commercial') ||
    v.includes('محل') ||
    v.includes('مكتب') ||
    v.includes('تجار') ||
    v.includes('إدار') ||
    v.includes('ادار') ||
    v.includes('عياد') ||
    v.includes('مقر')
  ) {
    return 'commercial';
  }
  if (v.includes('land') || v.includes('أرض') || v.includes('ارض') || v.includes('مبان')) {
    return 'land';
  }
  return 'apartment';
};

const normalizeStatus = (val: string): 'available' | 'reserved' | 'sold' => {
  const v = val.toLowerCase();
  if (v.includes('reserved') || v.includes('محجوز') || v.includes('حجز') || v.includes('عربون')) {
    return 'reserved';
  }
  if (v.includes('sold') || v.includes('مباع') || v.includes('تم البيع') || v.includes('مؤجر')) {
    return 'sold';
  }
  return 'available';
};

const findColumnValue = (row: Record<string, unknown>, keywords: string[]): string => {
  const keys = Object.keys(row);
  // 1. مطابقة تامة أولاً
  for (const kw of keywords) {
    const exact = keys.find((k) => cleanText(k).toLowerCase() === kw.toLowerCase());
    if (exact && cleanText(row[exact])) return cleanText(row[exact]);
  }
  // 2. مطابقة جزئية ذكية
  for (const kw of keywords) {
    const partial = keys.find((k) => cleanText(k).toLowerCase().includes(kw.toLowerCase()));
    if (partial && cleanText(row[partial])) return cleanText(row[partial]);
  }
  return '';
};

export const mapSmartExcelRows = (rawRows: Record<string, unknown>[]): NormalizedPropertyRow[] => {
  return rawRows
    .map((row) => {
      const title =
        findColumnValue(row, ['title', 'عنوان الوحدة', 'العنوان', 'اسم الوحدة', 'الوحدة', 'الوصف المختصر']) ||
        'وحدة عقارية';

      const rawType = findColumnValue(row, ['propertytype', 'type', 'النوع', 'نوع العقار', 'التصنيف']);
      const propertyType = normalizePropertyType(rawType || title);

      const district =
        findColumnValue(row, ['district', 'location', 'area_name', 'المنطقة', 'الحي', 'المكان', 'الموقع']) ||
        'غير محدد';

      const area = parseSmartPriceOrArea(
        findColumnValue(row, ['area', 'sqm', 'size', 'المساحة', 'المساحه', 'المتر', 'م²']),
        false
      );

      const price = parseSmartPriceOrArea(
        findColumnValue(row, ['price', 'amount', 'السعر المعلن', 'السعر', 'القيمة', 'المطلوب']),
        true
      );

      const rawStatus = findColumnValue(row, ['status', 'الحالة', 'الحاله', 'وضع الوحدة']);
      const status = normalizeStatus(rawStatus);

      const purpose = findColumnValue(row, ['purpose', 'الغرض', 'نوع العملية', 'بيع/إيجار']);
      const desc = findColumnValue(row, [
        'publicdescription',
        'description',
        'التفاصيل',
        'المواصفات',
        'الوصف',
      ]);

      const publicDescription = [purpose ? `الغرض: ${purpose}` : '', desc || title]
        .filter(Boolean)
        .join(' - ');

      // تجميع كافة الأعمدة السرية والحساسة في خانة أسرار المكتب
      const directPrivate = findColumnValue(row, ['privatenotes', 'notes', 'أسرار', 'ملاحظات خاصة']);
      const ownerPhone = findColumnValue(row, ['phone', 'mobile', 'owner', 'رقم المالك', 'المالك', 'تليفون', 'هاتف']);
      const finalPrice = findColumnValue(row, ['final', 'min_price', 'أقل سعر', 'اقل سعر', 'نهائي', 'العمولة']);

      const privateParts = [
        directPrivate,
        ownerPhone ? `المالك/الهاتف: ${ownerPhone}` : '',
        finalPrice ? `ملاحظات السعر: ${finalPrice}` : '',
      ].filter(Boolean);

      const privateNotes = Array.from(new Set(privateParts)).join(' | ');

      return {
        title,
        propertyType,
        district,
        area,
        price,
        status,
        publicDescription,
        privateNotes,
      };
    })
    .filter((item) => item.price > 0 || item.area > 0 || item.district !== 'غير محدد');
};
