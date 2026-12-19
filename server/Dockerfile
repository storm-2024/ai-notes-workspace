# استخدام نسخة Node.js 25 الخفيفة والمخصصة للإنتاج
FROM node:25-alpine

WORKDIR /app

# نسخ ملفات الحزم أولاً للاستفادة من التخزين المؤقت (Docker Layer Caching)
COPY server/package*.json ./

# نسخ العقود المشتركة إلى المسار الذي تعتمد عليه dependency بنمط file:
COPY shared/package.json /shared/package.json
COPY shared/contracts.ts /shared/contracts.ts

# تثبيت حزم الإنتاج فقط لتقليل حجم الحاوية
RUN npm install --omit=dev

# نسخ باقي ملفات الكود المصدري
COPY server/. .

EXPOSE 5000

# تشغيل الخادم مباشرة باستخدام Node 25
CMD ["node", "src/index.ts"]
