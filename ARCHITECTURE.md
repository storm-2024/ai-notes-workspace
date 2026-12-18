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

3. استراتيجية الذكاء الاصطناعي والبحث الهجين (AI & Hybrid RAG)

• التضمين (Embeddings): نموذج gemini-embedding-001 بأبعاد 768 (مخفي افتراضياً بـ select: false في Property.ts).
• توليد الإجابات والبارسر الصوتي (Zero-Downtime Fallback):
	1. المحاولة الأولى: Google Gemini (gemini-flash-latest) بمهلة سريعة.
	2. البديل السحابي الفوري: Groq API بالترتيب (qwen/qwen3.8-27b -> openai/gpt-oss-20b -> allam-2-7b) مع تنظيف وسوم <think>...</think> وضبط temperature: 0.2.
• البحث الهجين: دمج الفلترة الرقمية الدقيقة (السعر، المساحة، الحي، الحالة: متاح فقط) داخل property_vector_index مع البحث الدلالي، مع حد يومي 50 استعلاماً للباقة التجريبية.

4. الضوابط الوقائية وقواعد عدم الهدم (Architectural Invariants)

1. عدم تعديل أي ملف قبل قراءة نسخته الفعلية: يُرسل محتوى الملف المستهدف أولاً ليتم دمج التعديلات موضعياً دون حذف أي منطق قائم (embedding، Socket.io، أو imageUrls).
2. العزل الصارم للبيانات (Multi-Tenancy): كل سجل يرتبط إلزامياً بـ workspaceId لمنع تداخل بيانات المكاتب.
3. حماية المساحة المجانية (512MB DB / 25 Credits Cloudinary):
	• يُمنع تخزين الملفات الثنائية داخل MongoDB؛ يُكتفى بمصفوفة imageUrls: string[] (حد أقصى 6 صور للوحدة).
	• تُضغط الصور تلقائياً في متصفح العميل (client/src/services/imageStorageService.ts) إلى صيغة WebP (أقصى عرض 1280px بجودة 0.8) قبل الرفع إلى Cloudinary.
4. معالجة Excel الذكية ومنع التكرار:
	• تحليل الملفات يتم في المتصفح (ExcelImport.tsx + smartExcelMapper.ts) لدعم أي ملف .xlsx أو .csv عشوائي (عربي/إنجليزي)، تحويل الأرقام الهندية (١٢٣) وصيغ (مليون / ألف)، دمج الأعمدة السرية في privateNotes، ومنع تكرار الوحدات المرفوعة مسبقاً.
5. سلامة روابط واتساب:
	• نافذة تخصيص الصور والنص قبل الإرسال (showWhatsAppModal في PropertyCard.tsx) تُزيل أسرار المكتب تلقائياً وتستخدم نصاً نظيفاً بترميز UTF-8 بدون رموز إيموجي لتجنب أخطاء ترميز الروابط.

5. سجل التحديثات والإنجازات (Changelog)

• [الإطلاق الأساسي — ديسمبر 2026]: بناء النواة (MERN + Hybrid RAG + WebSockets + Auth JWT + خطط التجريب والاشتراك + الإملاء الصوتي للوحدات + إشعارات البريد عبر Google Apps Script).
• [تحديث 15 ديسمبر 2026]: ترقية الاستيراد إلى التفريغ الذكي التلقائي (smartExcelMapper.ts) لدعم الأعمدة العربية والإنجليزية، الأرقام الهندية، اختصارات الأسعار، ومنع تكرار الوحدات.
• [تحديث 18 ديسمبر 2026]: إضافة التخزين السحابي المضغوط للصور (Cloudinary + ضغط WebP بالمتصفح) في المخزون ونتائج البحث، نافذة التكبير (Lightbox)، التعديل الكامل للوحدات (PUT /api/properties/:id)، ونافذة تخصيص الصور والنص قبل المشاركة عبر واتساب.