import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { PropertyItem } from './PropertyCard';
import { mapSmartExcelRows } from '../utils/smartExcelMapper';

interface ExcelImportProps {
  properties: PropertyItem[];
  onComplete: () => void;
}

// محلل أسطر CSV يدعم النصوص المحاطة بعلامات اقتباس وتحتوي على فواصل داخلية (مثل "5,950,000")
const parseCsvLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

export const ExcelImport: React.FC<ExcelImportProps> = ({ properties, onComplete }) => {
  const { token, apiUrl } = useAuth();
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [statusMsg, setStatusMsg] = useState('');

  // تحميل قالب Excel (.xlsx) نموذجي للاستيراد
  const handleDownloadTemplate = async () => {
    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Properties');

    sheet.columns = [
      { header: 'title', key: 'title', width: 28 },
      { header: 'propertyType', key: 'propertyType', width: 15 },
      { header: 'district', key: 'district', width: 18 },
      { header: 'area', key: 'area', width: 12 },
      { header: 'price', key: 'price', width: 15 },
      { header: 'publicDescription', key: 'publicDescription', width: 45 },
      { header: 'privateNotes', key: 'privateNotes', width: 40 },
    ];

    sheet.addRow({
      title: 'شقة 150م واجهة بحرية',
      propertyType: 'apartment',
      district: 'حي الأزهر',
      area: 150,
      price: 1850000,
      publicDescription: 'الدور الرابع، 3 غرف نوم، تشطيب سوبر لوكس، أسانسير يعمل',
      privateNotes: 'أقل سعر 1750000 كاش - المالك أ. محمود 01000000000',
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'aqari_template.xlsx';
    link.click();
    URL.revokeObjectURL(url);
  };

  // تصدير جميع وحدات المخزون الحالي إلى ملف Excel (.xlsx)
  const handleExportInventory = async () => {
    if (properties.length === 0) {
      setStatusMsg('⚠️ المخزون فارغ حالياً، لا توجد وحدات لتصديرها.');
      return;
    }

    const ExcelJS = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Inventory');

    sheet.columns = [
      { header: 'title', key: 'title', width: 28 },
      { header: 'propertyType', key: 'propertyType', width: 15 },
      { header: 'district', key: 'district', width: 18 },
      { header: 'area', key: 'area', width: 12 },
      { header: 'price', key: 'price', width: 15 },
      { header: 'status', key: 'status', width: 14 },
      { header: 'publicDescription', key: 'publicDescription', width: 45 },
      { header: 'privateNotes', key: 'privateNotes', width: 40 },
    ];

    properties.forEach((prop) => {
      sheet.addRow({
        title: prop.title,
        propertyType: prop.propertyType,
        district: prop.district,
        area: prop.area,
        price: prop.price,
        status: prop.status,
        publicDescription: prop.publicDescription,
        privateNotes: prop.privateNotes,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const today = new Date().toISOString().split('T').at(0) || 'export';
    link.download = `aqari_inventory_${today}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // قراءة أي ملف CSV أو XLSX ومطابقة أعمدته بذكاء
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    setImporting(true);
    setStatusMsg('جاري تحليل الملف ومطابقة الحقول تلقائياً...');

    try {
      const rawRows: Array<Record<string, unknown>> = [];

      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0);
        const headers = parseCsvLine(lines[0] || '');
        for (let i = 1; i < lines.length; i++) {
          const vals = parseCsvLine(lines[i]);
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            if (h) obj[h] = vals[idx] || '';
          });
          rawRows.push(obj);
        }
      } else {
        const ExcelJS = await import('exceljs');
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await file.arrayBuffer());
        const sheet = workbook.worksheets[0];
        const headers: string[] = [];

        sheet?.eachRow((row, rowNumber) => {
          if (rowNumber === 1) {
            row.eachCell((cell, colNumber) => {
              headers[colNumber] = String(cell.text || cell.value || '').trim();
            });
          } else {
            const obj: Record<string, unknown> = {};
            row.eachCell((cell, colNumber) => {
              const key = headers[colNumber];
              if (key) obj[key] = cell.text || cell.value;
            });
            rawRows.push(obj);
          }
        });
      }

      const normalizedRows = mapSmartExcelRows(rawRows);

      if (normalizedRows.length === 0) {
        setStatusMsg('❌ لم يتم العثور على وحدات صالحة داخل الملف.');
        setImporting(false);
        return;
      }

      setProgress({ current: 0, total: normalizedRows.length });
      let successCount = 0;

      for (let i = 0; i < normalizedRows.length; i++) {
        const item = normalizedRows[i];
        setProgress({ current: i + 1, total: normalizedRows.length });

        const res = await fetch(`${apiUrl}/api/properties`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: item.title,
            propertyType: item.propertyType,
            district: item.district,
            area: item.area || 100,
            price: item.price,
            status: item.status,
            publicDescription: item.publicDescription,
            privateNotes: item.privateNotes,
          }),
        });

        if (res.ok) successCount++;
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      setStatusMsg(`✅ تم التفريغ الذكي واستيراد ${successCount} من أصل ${normalizedRows.length} وحدة بنجاح!`);
      onComplete();
    } catch {
      setStatusMsg('❌ حدث خطأ أثناء قراءة الملف، يرجى التأكد من سلامته.');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-900">📊 إدارة المخزون عبر Excel</h3>
          <p className="text-xs text-slate-500">تفريغ ذكي تلقائي لأي ملف وحدات (عربي أو إنجليزي) وتصدير نسخة احتياطية</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportInventory}
            className="px-3 py-1.5 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl text-xs font-bold text-indigo-800 transition"
          >
            📤 تصدير المخزون ({properties.length})
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 transition"
          >
            ⬇️ تحميل قالب فارغ
          </button>
        </div>
      </div>

      <label className="block w-full cursor-pointer text-center py-3 px-4 border-2 border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl text-xs font-bold text-emerald-800 transition">
        <span>
          {importing
            ? `جاري استيراد الوحدة ${progress.current} من ${progress.total}...`
            : '📁 اضغط لاستيراد أي ملف وحدات (.xlsx أو .csv) — مطابقة ذكية تلقائية'}
        </span>
        <input
          type="file"
          accept=".xlsx,.csv"
          disabled={importing}
          onChange={handleFileUpload}
          className="hidden"
        />
      </label>

      {statusMsg && <p className="mt-2.5 text-xs font-bold text-center text-slate-800">{statusMsg}</p>}
    </div>
  );
};
