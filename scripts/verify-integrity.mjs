import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
let errors = 0;
let warnings = 0;

const reportError = (msg) => {
  console.error(`❌ ${msg}`);
  errors++;
};

const reportWarn = (msg) => {
  console.warn(`⚠️  ${msg}`);
  warnings++;
};

// 1. فحص وجود الملفات الأساسية وحقولها الجوهرية في عموم المشروع
const CORE_FILES_RULES = [
  // الخادم الخلفي (/server)
  {
    file: 'server/src/models/Property.ts',
    tokens: ['workspaceId', 'createdBy', 'title', 'propertyType', 'district', 'area', 'price', 'status', 'publicDescription', 'privateNotes', 'imageUrls', 'embedding', '768'],
    label: 'نموذج العقار (Property Model)',
  },
  {
    file: 'server/src/models/User.ts',
    tokens: ['workspaceId', 'email', 'password', 'role'],
    label: 'نموذج المستخدم (User Model)',
  },
  {
    file: 'server/src/models/Workspace.ts',
    tokens: ['name', 'plan', 'expiresAt', 'dailyQueryCount'],
    label: 'نموذج المكتب والاشتراك (Workspace Model)',
  },
  {
    file: 'server/src/controllers/propertyController.ts',
    tokens: ['workspaceId', "select('+embedding')", 'imageUrls', 'sanitizeImageUrls', '$vectorSearch', 'property:created', 'property:updated', 'property:deleted'],
    label: 'وحدة تحكم العقارات والبحث الهجين',
  },
  {
    file: 'server/src/routes/propertyRoutes.ts',
    tokens: ['getProperties', 'createProperty', 'updateProperty', 'deleteProperty', 'askPropertyAssistant', 'parseVoiceProperty'],
    label: 'مسارات العقارات (Property Routes)',
  },
  // الواجهة الأمامية (/client)
  {
    file: 'client/src/pages/DashboardPage.tsx',
    tokens: ['imageUrls', 'editingPropertyId', 'uploadPropertyImage', 'handleSaveProperty', 'handleAskAI', 'ExcelImport', 'TeamManagement'],
    label: 'لوحة التحكم الرئيسية (DashboardPage)',
  },
  {
    file: 'client/src/components/PropertyCard.tsx',
    tokens: ['https://wa.me', 'imageUrls', 'privateNotes', 'showWhatsAppModal', 'onEdit', 'onStatusChange'],
    label: 'بطاقة العقار ومشاركة واتساب (PropertyCard)',
  },
  {
    file: 'client/src/services/imageStorageService.ts',
    tokens: ['sat6mztj', 'aqari_unsigned', 'image/webp', '/v1_1/'],
    label: 'خدمة ضغط ورفع الصور (Cloudinary)',
  },
  {
    file: 'client/src/components/ExcelImport.tsx',
    tokens: ['mapSmartExcelRows', 'buildPropertyFingerprint', '/api/properties'],
    label: 'مكون استيراد Excel الذكي',
  },
  {
    file: 'client/src/utils/smartExcelMapper.ts',
    tokens: ['toEnglishDigits', 'parseSmartPriceOrArea', 'privateNotes', 'publicDescription'],
    label: 'محرك مطابقة أعمدة Excel',
  },
  {
    file: 'client/src/components/TeamManagement.tsx',
    tokens: ['useAuth', 'role'],
    label: 'إدارة فريق المبيعات',
  },
  {
    file: 'shared/contracts.ts',
    tokens: ['PROPERTY_TYPES', 'PROPERTY_STATUSES', 'USER_ROLES', 'MAX_PROPERTY_IMAGES', 'EMBEDDING_DIMENSIONS', 'PropertyContract'],
    label: 'عقود البيانات المشتركة (Shared Contracts)',
  },
];

// 2. مسح آلي شامل لكل ملفات الكود (.ts / .tsx / .js / .mjs) في المشروع
const walkSourceFiles = (dir, acc = []) => {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'dist', 'build', '.vercel'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, acc);
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
};

console.log('🛡️  بدء الفحص الشامل لجميع ملفات وحقول مشروع «عقاري AI»...\n');

// تنفيذ فحص القواعد الجوهرية
for (const rule of CORE_FILES_RULES) {
  const fullPath = path.join(root, rule.file);
  if (!fs.existsSync(fullPath)) {
    reportError(`الملف الأساسي مفقود: ${rule.file} (${rule.label})`);
    continue;
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const token of rule.tokens) {
    if (!content.includes(token)) {
      reportError(`انتهاك معماري في [${rule.label}] (${rule.file}): الحقل أو الدالة مفقودة -> "${token}"`);
    }
  }
}

// تنفيذ المسح الآلي لكل ملفات المشروع لاكتشاف الأخطاء الخفية وتسريب المفاتيح
const allFiles = [
  ...walkSourceFiles(path.join(root, 'server/src')),
  ...walkSourceFiles(path.join(root, 'client/src')),
];

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{25,}/, // مفاتيح Gemini مكشوفة
  /gsk_[0-9A-Za-z]{25,}/,     // مفاتيح Groq مكشوفة
  /mongodb\+srv:\/\/[^'"`\s]+:[^'"`\s]+@/, // رابط MongoDB بكلمة مرور
];

for (const filePath of allFiles) {
  const rel = path.relative(root, filePath);
  const content = fs.readFileSync(filePath, 'utf8');

  // فحص تعارضات Git غير المحلولة أو محارف الترميز التالفة
  if (content.includes('<<<<<<<') || content.includes('>>>>>>>')) {
    reportError(`تعارض دمج Git غير محلول في الملف: ${rel}`);
  }
  if (content.includes('\uFFFD')) {
    reportError(`محرف ترميز تالف (\\uFFFD) في الملف: ${rel}`);
  }

  // فحص تسريب المفاتيح السرية في الكود
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(content)) {
      reportError(`تحذير أمني خطير: مفتاح سري مكشوف داخل الكود في ${rel}`);
    }
  }

  // تحذير إذا تم استدعاء نموذج Property في الخادم بدون ذكر workspaceId
  if (rel.startsWith('server') && content.includes('Property.find') && !content.includes('workspaceId')) {
    reportWarn(`تحقق من عزل المكاتب (workspaceId) عند استخدام Property.find في: ${rel}`);
  }

  // منع استيراد العقود المشتركة بمسار نسبي طويل وإجبار استخدام المسار المختصر
  if (/['"](\.\.\/)+shared\/contracts/.test(content)) {
    reportError(`انتهاك مسار الاستيراد في ${rel}: استخدم '@shared/contracts' أو '#shared/contracts' بدلاً من المسار النسبي الطويل.`);
  }
}

// فحص سلامة ربط المسار المشترك في إعدادات TypeScript
const tsConfigs = ['client/tsconfig.app.json', 'server/tsconfig.json'];
for (const cfg of tsConfigs) {
  const cfgPath = path.join(root, cfg);
  if (!fs.existsSync(cfgPath) || !fs.readFileSync(cfgPath, 'utf8').includes('@shared/*')) {
    reportError(`ربط المسار المشترك (@shared/*) مفقود في ملف الإعدادات: ${cfg}`);
  }
}

// 3. فحص حماية .gitignore
const gitignorePath = path.join(root, '.gitignore');
if (!fs.existsSync(gitignorePath) || !fs.readFileSync(gitignorePath, 'utf8').includes('.env')) {
  reportError('ملف .gitignore مفقود أو لا يستبعد ملفات .env السرية!');
}

console.log(`\n📊 نتيجة الفحص الشامل: تم فحص ${allFiles.length} ملف برمجي | أخطاء: ${errors} | تنبيهات: ${warnings}`);

if (errors > 0) {
  console.error('🚫 فشل الفحص الشامل! يرجى إصلاح الأخطاء أعلاه قبل الرفع.');
  process.exit(1);
} else {
  console.log('✅ جميع ملفات وحقول مشروع «عقاري AI» سليمة ومطابقة للدستور المعماري 100%!');
}
