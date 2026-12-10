import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export const ExcelImport: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { token, apiUrl } = useAuth();
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [statusMsg, setStatusMsg] = useState('');

  // تحميل قالب Excel نموذجي للمدير (مع استيراد ديناميكي للمكتبة)
  const handleDownloadTemplate = async () => {
    const XLSX = await import('xlsx');
    const sampleRows = [
      {
        title: 'شقة 150م واجهة بحرية',
        propertyType: 'apartment',
        district: 'حي الأزهر',
        area: 150,
        price: 1850000,
        publicDescription: 'الدور الرابع، 3 غرف نوم، تشطيب سوبر لوكس، أسانسير يعمل',
        privateNotes: 'أقل سعر 1,750,000 كاش - المالك أ. محمود 01000000000',
      },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Properties');
    XLSX.writeFile(workbook, 'aqari_template.xlsx');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    setImporting(true);
    setStatusMsg('جاري تحميل أداة Excel وقراءة الملف...');

    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer);
      const firstSheetName = workbook.SheetNames.at(0);

      if (!firstSheetName) {
        setStatusMsg('❌ الملف لا يحتوي على أي صفحات بيانات.');
        setImporting(false);
        return;
      }

      const firstSheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

      if (rows.length === 0) {
        setStatusMsg('❌ الملف فارغ.');
        setImporting(false);
        return;
      }

      setProgress({ current: 0, total: rows.length });
      let successCount = 0;

      for (let i = 0; i < rows.length; i++) {
        const row = rows.at(i);
        if (!row) continue;

        setProgress({ current: i + 1, total: rows.length });

        const res = await fetch(`${apiUrl}/api/properties`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: String(row.title || 'وحدة عقارية'),
            propertyType: String(row.propertyType || 'apartment'),
            district: String(row.district || 'غير محدد'),
            area: Number(row.area) || 100,
            price: Number(row.price) || 0,
            publicDescription: String(row.publicDescription || ''),
            privateNotes: String(row.privateNotes || ''),
          }),
        });

        if (res.ok) successCount++;
        // مهلة 1.5 ثانية بين كل وحدة لحماية حدود Gemini المجانية
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      setStatusMsg(`✅ تم استيراد وفهرسة ${successCount} من أصل ${rows.length} وحدة بنجاح!`);
      onComplete();
    } catch {
      setStatusMsg('❌ حدث خطأ أثناء قراءة الملف، تأكد من مطابقته للقالب.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900">📊 استيراد مخزون كامل من ملف Excel</h3>
          <p className="text-xs text-slate-500">ارفع عشرات الوحدات دفعة واحدة وسيتم فهرستها تلقائياً</p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700"
        >
          ⬇️ تحميل قالب Excel جاهز
        </button>
      </div>

      <label className="block w-full cursor-pointer text-center py-3 px-4 border-2 border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl text-xs font-bold text-emerald-800 transition">
        <span>
          {importing
            ? `جاري استيراد الوحدة ${progress.current} من ${progress.total}...`
            : '📁 اضغط لاختيار ملف Excel (.xlsx / .csv)'}
        </span>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          disabled={importing}
          onChange={handleFileUpload}
          className="hidden"
        />
      </label>

      {statusMsg && <p className="mt-2.5 text-xs font-bold text-center text-slate-800">{statusMsg}</p>}
    </div>
  );
};
