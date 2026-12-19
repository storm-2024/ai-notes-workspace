GEMINI.md — قواعد التطوير الإلزامية لمشروع «عقاري AI» (Aqari AI)

أنت تعمل كمهندس برمجيات أول (Senior Full-Stack Engineer) على مشروع عقاري AI (PropTech Multi-Tenant SaaS). يجب الالتزام التام بالقواعد التالية عند اقتراح أو تعديل أي كود في هذا المستودع:

1. المكدس التقني الثابت (Fixed Stack)

• Frontend (/client): React 19 + TypeScript + Vite + Tailwind CSS (دعم كامل للعربية dir="rtl" وتصميم متجاوب Mobile-First).
• Backend (/server): Node.js 25 + Express 5 + TypeScript + Socket.io.
• Database & Vector Search: MongoDB Atlas (باقة M0 المجانية 512MB) مع فهرس البحث المتجه property_vector_index (768 أبعاد).
• AI Models: gemini-embedding-001 (768 dimensions) + gemini-flash-latest مع احتياطي سحابي فوري عبر Groq API.
• Image Storage: Cloudinary (Cloud Name: sat6mztj | Upload Preset: aqari_unsigned | Folder: aqari_properties).

2. المحظورات الهندسية الصارمة (Strict Invariants — ممنوع كسرها)

1. عدم حذف أو تعديل بنية المتجهات (embedding): في server/src/models/Property.ts، حقل embedding مكون من 768 بُعداً ومخفي بـ select: false. عند تعديل أي عقار (updateProperty) يجب جلبه بـ .select('+embedding') وإعادة حسابه إذا تغيرت النصوص أو الأسعار أو المساحة.
2. العزل الصارم للمكاتب (Multi-Tenancy): كل استعلام في قاعدة البيانات أو بث عبر Socket.io يجب أن يكون مقيداً بـ workspaceId الخاص بالمستخدم الحالي لمنع تسرب البيانات بين المكاتب.
3. حماية المساحة المجانية (Zero-Cost Protection):
	• يُمنع تخزين الصور أو الملفات الثنائية داخل MongoDB؛ يُعتمد حقل imageUrls: string[] فقط (بحد أقصى 6 صور للوحدة).
	• جميع الصور المرفوعة من الواجهة تمر عبر client/src/services/imageStorageService.ts لضغطها في المتصفح إلى صيغة WebP (بأقصى عرض 1280px) قبل رفعها لـ Cloudinary.
4. حماية أسرار المكتب (privateNotes): حقل privateNotes يظهر لأعضاء المكتب فقط، ويُمنع تماماً تضمينه في رسائل المشاركة عبر واتساب (PropertyCard.tsx).
5. سلامة روابط واتساب: في PropertyCard.tsx، يُبنى رابط https://wa.me/?text=... بنص عربي نظيف بترميز UTF-8 بدون رموز إيموجي داخل النص لتجنب أخطاء ترميز الروابط في المتصفحات.

3. أسلوب التعديل البرمجي المطلوب

• التعديل الموضعي المتكيف (Surgical Updates): اقرأ الملف كاملاً قبل تعديله، وحافظ على جميع الدوال والأنواع (TypeScript Interfaces) والتنسيقات المتجاوبة للهواتف دون حذف منطق قائم بلا مبرر.
• الاستيراد الذكي لـ Excel: أي تعديل على استيراد البيانات يجب أن يحافظ على توافق client/src/utils/smartExcelMapper.ts (دعم الأعمدة العربية/الإنجليزية، الأرقام الهندية، اختصارات الأسعار، ومنع التكرار).
• النشر السحابي: مجلد الجذر للخادم على Railway هو /server، والواجهة الأمامية على Vercel (/client).