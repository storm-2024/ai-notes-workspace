الدستور المعماري وخريطة تطوير المشروع (ARCHITECTURE.md)


1. هوية المشروع والرؤية التجارية

• الاسم التجاري والكودي: عقاري AI (Aqari AI) / PropTech AI SaaS.
• الهدف: منصة سحابية متعددة المستأجرين (Multi-Tenant SaaS) لإدارة المخزون العقاري والأسرار البيعية لفرق المبيعات بالبحث الدلالي الهجين (Hybrid RAG)، الإدخال الصوتي، والتحديث اللحظي (WebSockets).
• الروابط الرسمية:
	• الواجهة الأمامية (Vercel): https://aqari-pro.vercel.app
	• بريد الإدارة والدعم: the.united.company2030@gmail.com

2. المكدس التقني المعتمد (Production Tech Stack)

• الواجهة الأمامية (Client): React 19 + TypeScript + Vite + Tailwind CSS (دعم كامل للعربية RTL وتصميم Mobile-First).
• الخادم الخلفي (Server): Node.js 25 + Express 5 + TypeScript (PORT=5000, trust proxy = 1) — منشور على Railway (مشروع charismatic-caring، مجلد الجذر /server).
• قاعدة البيانات والبحث الدلالي: MongoDB Atlas (باقة M0 المجانية) مع فهرس البحث المتجه property_vector_index (768 بُعداً).
• الاتصال اللحظي: Socket.io (مؤمّن بالمصادقة ومقسّم إلى غرف معزولة حسب workspaceId).
• التخزين السحابي للصور: Cloudinary (Cloud Name: sat6mztj | Upload Preset: aqari_unsigned | Folder: aqari_properties).
• الحاويات: Docker & Docker Compose (Multi-stage builds).

3. هيكل المستودع والعقود المشتركة (Repository Structure & Shared Contracts)

text
/
├── .github/
│   ├── copilot-instructions.md   # قواعد توجيه الذكاء الاصطناعي داخل المحرر
│   └── workflows/
│       └── ci-check.yml          # الفحص السحابي التلقائي عند الرفع (GitHub Actions)
├── .git/hooks/
│   └── pre-commit                # الحارس المحلي قبل أي حفظ في Git
├── scripts/
│   └── verify-integrity.mjs      # محرك الفحص المعماري الشامل لكافة ملفات المشروع
├── shared/
│   ├── contracts.ts              # المصدر الوحيد للحقيقة (Single Source of Truth)
│   └── package.json              # تعريف ES Modules للمجلد المشترك
├── client/                       # تطبيق الواجهة الأمامية (React + Vite)
│   ├── src/
│   │   ├── components/           # PropertyCard, ExcelImport, TeamManagement
│   │   ├── context/              # AuthContext
│   │   ├── pages/                # DashboardPage
│   │   ├── services/             # imageStorageService
│   │   └── utils/                # smartExcelMapper
│   ├── tsconfig.app.json
│   └── vite.config.ts
├── server/                       # خادم التطبيقات (Node.js + Express)
│   ├── src/
│   │   ├── config/               # إعدادات قاعدة البيانات و Socket.io
│   │   ├── controllers/          # propertyController
│   │   ├── middlewares/          # authMiddleware
│   │   ├── models/               # Workspace, User, Property, Note
│   │   ├── routes/               # authRoutes, propertyRoutes, noteRoutes
│   │   └── services/             # aiService
│   ├── package.json
│   └── tsconfig.json
├── ARCHITECTURE.md               # الدستور المعماري المرجعي
└── AGENTS.md                     # تعليمات الوكلاء البرمجيين
يُرجى استخدام الرمز البرمجي بحذر.

آلية ربط العقود المشتركة (shared/contracts.ts)

• الثوابت والأنواع الموحدة: PROPERTY_TYPES, PropertyType, PROPERTY_STATUSES, PropertyStatus, USER_ROLES, UserRole, MAX_PROPERTY_IMAGES = 6, EMBEDDING_DIMENSIONS = 768, PropertyContract.
• مسارات الاستيراد (Path Aliases):
	• في الواجهة الأمامية (client): يُستورد عبر @shared/contracts (مُعرّف في client/tsconfig.app.json و client/vite.config.ts).
	• في الخادم الخلفي (server): يُستورد عبر #shared/contracts.ts (مُعرّف في server/package.json تحت "imports" وفي server/tsconfig.json).

4. نماذج قاعدة البيانات والمسارات البرمجية (Models & API Endpoints)


نماذج البيانات الرئيسية (server/src/models/)

• Workspace (Workspace.ts): name, industry (real_estate | ecommerce | legal | general), plan (trial | pro), expiresAt, dailyQueryCount, lastQueryDate.
• User (User.ts): name, email, password (مشفرة بـ bcryptjs), role (UserRole), workspaceId, resetOtpHash, resetOtpExpires.
• Property (Property.ts): workspaceId, createdBy, title, propertyType (PropertyType), district, area, price, status (PropertyStatus), publicDescription, privateNotes, imageUrls, embedding (768 بُعداً — مخفي بـ select: false).
• Note (Note.ts): title, content, embedding.

مسارات الواجهة البرمجية (server/src/routes/)

• الصحة العامة: GET /api/health
• المصادقة وإدارة الفريق (/api/auth): POST /register, POST /login, GET /me, GET /agents, POST /agents, DELETE /agents/:id, POST /forgot-password, POST /reset-password, POST /request-renewal, POST /support, POST /check-status.
• إدارة العقارات والبحث الذكي (/api/properties — تتطلب المصادقة): GET /, POST /, PUT /:id, DELETE /:id, POST /ask, POST /parse-voice.
• الملاحظات (/api/notes): GET /, POST /, POST /ask.

5. استراتيجية الذكاء الاصطناعي والبحث الهجين (AI & Hybrid RAG)

• التضمين (Embeddings): نموذج gemini-embedding-001 بأبعاد EMBEDDING_DIMENSIONS (768).
• توليد الإجابات والبارسر الصوتي (Zero-Downtime Fallback):
	1. المحاولة الأولى: Google Gemini (gemini-flash-latest) بمهلة سريعة.
	2. البديل السحابي الفوري: Groq API بالترتيب (qwen/qwen3.8-27b -> openai/gpt-oss-20b -> allam-2-7b) مع تنظيف وسوم <think>...</think> وضبط temperature: 0.2.
• البحث الهجين: دمج الفلترة الرقمية الدقيقة (السعر، المساحة، الحي، الحالة: متاح فقط) داخل property_vector_index مع البحث الدلالي، مع حد يومي 50 استعلاماً للباقة التجريبية.

6. الضوابط الوقائية ومنظومة الحماية الآلية (Architectural Invariants & Guards)

1. عدم تعديل أي ملف قبل قراءة نسخته الفعلية: يُرسل محتوى الملف المستهدف أولاً ليتم دمج التعديلات موضعياً دون حذف أي منطق قائم (embedding، Socket.io، أو imageUrls).
2. العزل الصارم للبيانات (Multi-Tenancy): كل سجل يرتبط إلزامياً بـ workspaceId لمنع تداخل بيانات المكاتب.
3. حماية المساحة المجانية (512MB DB / 25 Credits Cloudinary):
	• يُمنع تخزين الملفات الثنائية داخل MongoDB؛ يُكتفى بمصفوفة imageUrls: string[] بحد أقصى MAX_PROPERTY_IMAGES (6 صور للوحدة).
	• تُضغط الصور تلقائياً في متصفح العميل (client/src/services/imageStorageService.ts) إلى صيغة WebP (أقصى عرض 1280px بجودة 0.8) قبل الرفع إلى Cloudinary.
4. معالجة Excel الذكية ومنع التكرار:
	• تحليل الملفات يتم في المتصفح (ExcelImport.tsx + smartExcelMapper.ts) لدعم أي ملف .xlsx أو .csv عشوائي (عربي/إنجليزي)، تحويل الأرقام الهندية (١٢٣) وصيغ (مليون / ألف)، دمج الأعمدة السرية في privateNotes، ومنع تكرار الوحدات المرفوعة مسبقاً.
5. سلامة روابط واتساب:
	• نافذة تخصيص الصور والنص قبل الإرسال (showWhatsAppModal في PropertyCard.tsx) تُزيل أسرار المكتب تلقائياً وتستخدم نصاً نظيفاً بترميز UTF-8 بدون رموز إيموجي لتجنب أخطاء ترميز الروابط.
6. منظومة الحراسة الآلية ثلاثية الطبقات:
	• حارس التوجيه (.github/copilot-instructions.md): يلزم المساعد الذكي باحترام قواعد العزل والعقود المشتركة.
	• الحارس المحلي (.git/hooks/pre-commit): يشغّل node scripts/verify-integrity.mjs ويفحص أنواع TypeScript (tsc --noEmit) في الواجهة والخادم قبل قبول أي git commit.
	• الحارس السحابي (.github/workflows/ci-check.yml): يعيد التحقق من بناء الواجهة وفحص أنواع الخادم وتشغيل سكربت النزاهة على GitHub عند كل رفع أو طلب دمج.

7. سجل التحديثات والإنجازات (Changelog)

• [الإطلاق الأساسي — ديسمبر 2026]: بناء النواة (MERN + Hybrid RAG + WebSockets + Auth JWT + خطط التجريب والاشتراك + الإملاء الصوتي للوحدات + إشعارات البريد عبر Google Apps Script).
• [تحديث 15 ديسمبر 2026]: ترقية الاستيراد إلى التفريغ الذكي التلقائي (smartExcelMapper.ts) لدعم الأعمدة العربية والإنجليزية، الأرقام الهندية، اختصارات الأسعار، ومنع تكرار الوحدات.
• [تحديث 18 ديسمبر 2026]: إضافة التخزين السحابي المضغوط للصور (Cloudinary + ضغط WebP بالمتصفح) في المخزون ونتائج البحث، نافذة التكبير (Lightbox)، التعديل الكامل للوحدات (PUT /api/properties/:id)، ونافذة تخصيص الصور والنص قبل المشاركة عبر واتساب.
• [تحديث 19 ديسمبر 2026]: إنشاء وتفعيل طبقة العقود المشتركة (shared/contracts.ts) وتوحيد الأنواع والثوابت بين الواجهة والخادم، وتفعيل منظومة الحماية المعمارية ثلاثية الطبقات (verify-integrity.mjs + Git pre-commit hook + GitHub Actions CI + copilot-instructions.md).