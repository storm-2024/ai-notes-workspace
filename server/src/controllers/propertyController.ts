import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Property } from '../models/Property.ts';
import { Workspace } from '../models/Workspace.ts';
import { generateEmbedding, generateAnswer, extractStructuredJson } from '../services/aiService.ts';
import { getIO } from '../config/socket.ts';

const DAILY_TRIAL_QUERY_LIMIT = 50; // حد الاستعلامات الذكية اليومية لحماية الباقة المجانية

// دالة مساعدة لبناء النص الموحد الذي يُحوّل إلى متجه (Embedding)
const buildSearchableText = (data: {
    title: string;
    propertyType: string;
    district: string;
    area: number;
    price: number;
    publicDescription: string;
    privateNotes?: string;
}): string => {
    return [
        `العنوان: ${data.title}`,
        `النوع: ${data.propertyType}`,
        `المنطقة/الحي: ${data.district}`,
        `المساحة: ${data.area} متر مربع`,
        `السعر المعلن: ${data.price} جنيه`,
        `المواصفات: ${data.publicDescription}`,
        data.privateNotes ? `ملاحظات داخلية للمكتب: ${data.privateNotes}` : '',
    ]
        .filter(Boolean)
        .join('\n');
};

/**
 * 1. جلب جميع وحدات المكتب الحالي فقط
 */
export const getProperties = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const workspaceId = req.user?.workspaceId;
        
        if (!workspaceId) {
            res.status(401).json({ status: 'error', message: 'غير مصرح لك.' });
            return;
        }

        const properties = await Property.find({ workspaceId }).sort({ createdAt: -1 });
        res.json({ status: 'success', count: properties.length, data: properties });
    } catch (error) {
        next(error);
    }
};

/**
 * 2. إضافة وحدة عقارية جديدة + توليد المتجه + بث لحظي لغرفة المكتب فقط
 */
export const createProperty = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const workspaceId = req.user?.workspaceId;
        const userId = req.user?.userId;

        if (!workspaceId || !userId) {
            res.status(401).json({ status: 'error', message: 'غير مصرح لك.' });
            return;
        }

        const {
            title,
            propertyType,
            district,
            area,
            price,
            status,
            publicDescription,
            privateNotes,
            imageUrls,
        } = req.body;

        if (!title || !district || !area || price === undefined || !publicDescription) {
            res.status(400).json({
                status: 'error',
                message: 'يرجى إدخال العنوان، الحي، المساحة، السعر، والوصف.',
            });
            return;
        }

        const searchableText = buildSearchableText({
            title,
            propertyType: propertyType || 'apartment',
            district,
            area: Number(area),
            price: Number(price),
            publicDescription,
            privateNotes,
        });

        const embedding = await generateEmbedding(searchableText);

        const property = await Property.create({
            workspaceId,
            createdBy: userId,
            title,
            propertyType: propertyType || 'apartment',
            district,
            area: Number(area),
            price: Number(price),
            status: status || 'available',
            publicDescription,
            privateNotes: privateNotes || '',
            imageUrls: Array.isArray(imageUrls) ? imageUrls : [],
            embedding,
        });

        const propertyObj = property.toObject();
        delete (propertyObj as { embedding?: number[] }).embedding;

        // بث التحديث لغرفة المكتب الحالي فقط (Strict Room Isolation)
        getIO().to(workspaceId).emit('property:created', propertyObj);

        res.status(201).json({ status: 'success', data: propertyObj });
    } catch (error) {
        next(error);
    }
};

/**
 * 3. تحديث حالة أو بيانات وحدة عقارية (مع الحماية ضد IDOR)
 */
export const updateProperty = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const workspaceId = req.user?.workspaceId;
        const { id } = req.params;

        if (typeof workspaceId !== 'string' || typeof id !== 'string') {
            res.status(400).json({ status: 'error', message: 'معرّف الوحدة أو المكتب غير صالح.' });
            return;
        }

        const existing = await Property.findOne({ _id: id, workspaceId });
        if (!existing) {
            res.status(404).json({
                status: 'error',
                message: 'الوحدة غير موجودة أو لا تملك صلاحية تعديلها.',
            });
            return;
        }

        const updates = req.body;
        Object.assign(existing, updates);

        // إعادة حساب المتجه فقط إذا تغيرت النصوص أو السعر أو المساحة
        if (
            updates.title ||
            updates.district ||
            updates.area ||
            updates.price !== undefined ||
            updates.publicDescription ||
            updates.privateNotes !== undefined
        ) {
            const searchableText = buildSearchableText({
                title: existing.title,
                propertyType: existing.propertyType,
                district: existing.district,
                area: existing.area,
                price: existing.price,
                publicDescription: existing.publicDescription,
                privateNotes: existing.privateNotes,
            });
            existing.embedding = await generateEmbedding(searchableText);
        }

        await existing.save();

        const propertyObj = existing.toObject();
        delete (propertyObj as { embedding?: number[] }).embedding;

        getIO().to(String(workspaceId)).emit('property:updated', propertyObj);

        res.json({ status: 'success', data: propertyObj });
    } catch (error) {
        next(error);
    }
};

/**
 * 4. حذف وحدة عقارية (مع الحماية ضد IDOR)
 */
export const deleteProperty = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const workspaceId = req.user?.workspaceId;
        const { id } = req.params;

        if (typeof workspaceId !== 'string' || typeof id !== 'string') {
            res.status(400).json({ status: 'error', message: 'معرّف الوحدة أو المكتب غير صالح.' });
            return;
        }

        const deleted = await Property.findOneAndDelete({ _id: id, workspaceId });
        if (!deleted) {
            res.status(404).json({
                status: 'error',
                message: 'الوحدة غير موجودة أو لا تملك صلاحية حذفها.',
            });
            return;
        }

        getIO().to(String(workspaceId)).emit('property:deleted', id);

        res.json({ status: 'success', message: 'تم حذف الوحدة بنجاح.' });
    } catch (error) {
        next(error);
    }
};

/**
 * 5. المساعد الذكي والبحث الهجين (Hybrid Vector Search + Numeric Filters)
 */
export const askPropertyAssistant = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const workspaceId = req.user?.workspaceId;
        const { question, maxPrice, minArea, district, onlyAvailable = true } = req.body;

        if (!workspaceId || !question || typeof question !== 'string') {
            res.status(400).json({ status: 'error', message: 'يرجى كتابة سؤالك.' });
            return;
        }

        // التحقق من الحد اليومي لاستعلامات المكتب
        const workspace = await Workspace.findById(workspaceId);
        if (!workspace) {
            res.status(404).json({ status: 'error', message: 'المكتب غير موجود.' });
            return;
        }

        const today = new Date().toISOString().split('T').at(0) || '';
        if (workspace.lastQueryDate !== today) {
            workspace.dailyQueryCount = 0;
            workspace.lastQueryDate = today;
        }

        if (workspace.plan === 'trial' && workspace.dailyQueryCount >= DAILY_TRIAL_QUERY_LIMIT) {
            res.status(429).json({
                status: 'error',
                message: `تم استهلاك الحد اليومي للبحث الذكي (${DAILY_TRIAL_QUERY_LIMIT} سؤالاً) في الباقة التجريبية.`,
            });
            return;
        }

        // 1. تحويل السؤال لمتجه
        const queryVector = await generateEmbedding(question);

        // 2. بناء فلتر العزل والبحث الهجين في MongoDB Atlas
        const vectorFilter: Record<string, unknown> = {
            workspaceId: new mongoose.Types.ObjectId(workspaceId),
        };

        if (onlyAvailable) {
            vectorFilter.status = 'available';
        }
        if (maxPrice && Number(maxPrice) > 0) {
            vectorFilter.price = { $lte: Number(maxPrice) };
        }
        if (minArea && Number(minArea) > 0) {
            vectorFilter.area = { $gte: Number(minArea) };
        }
        if (district && typeof district === 'string' && district.trim()) {
            vectorFilter.district = district.trim();
        }

        // 3. تنفيذ البحث المتجه المعزول
        const results = await Property.aggregate([
            {
                $vectorSearch: {
                    index: 'property_vector_index',
                    path: 'embedding',
                    queryVector,
                    numCandidates: 50,
                    limit: 4,
                    filter: vectorFilter,
                },
            },
            {
                $project: {
                    title: 1,
                    propertyType: 1,
                    district: 1,
                    area: 1,
                    price: 1,
                    status: 1,
                    publicDescription: 1,
                    privateNotes: 1,
                    score: { $meta: 'vectorSearchScore' },
                },
            },
        ]);

        const relevantResults = results.filter((item) => item.score >= 0.65);

        const contextDocs = relevantResults.map(
            (p) =>
                `الوحدة: ${p.title} | الحي: ${p.district} | المساحة: ${p.area}م² | السعر: ${p.price} جنيه | الحالة: ${p.status}\nالمواصفات: ${p.publicDescription}\nالأسرار الداخلية للمكتب: ${p.privateNotes || 'لا يوجد'}`
        );

        // 4. صياغة الإجابة عبر Gemini / Groq
        const answer = await generateAnswer(question, contextDocs);

        // تحديث عداد الاستعلامات اليومي
        workspace.dailyQueryCount += 1;
        await workspace.save();

        res.json({
            status: 'success',
            answer,
            sources: relevantResults,
        });
    } catch (error) {
        next(error);
    }
};


/**
 * 6. تحليل وصف صوتي/نصي حر وتفريغه في حقول الوحدة العقارية تلقائياً
 */
export const parseVoiceProperty = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { transcript } = req.body;
    if (!transcript || typeof transcript !== 'string') {
      res.status(400).json({ status: 'error', message: 'يرجى إرسال النص المنطوق.' });
      return;
    }

    const prompt = `استخرج بيانات الوحدة العقارية من النص التالي وأعدها بصيغة JSON فقط بدون أي نص إضافي أو علامات markdown:
{
  "title": "عنوان مختصر وجذاب للوحدة",
  "propertyType": "apartment أو villa أو commercial أو land أو other",
  "district": "اسم الحي أو المنطقة",
  "area": رقم المساحة بالمتر المربع فقط,
  "price": رقم السعر المعلن بالجنيه فقط,
  "publicDescription": "المواصفات المعلنة للعميل",
  "privateNotes": "الأسرار الداخلية مثل أقل سعر نهائي أو رقم المالك أو العمولة إن وجدت"
}
النص المنطوق: "${transcript}"`;

    const rawResponse = await extractStructuredJson(prompt);
    const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(422).json({ status: 'error', message: 'تعذر استخراج البيانات، حاول التحدث بوضوح أكثر.' });
      return;
    }

    const parsedData = JSON.parse(jsonMatch[0]);
    res.json({ status: 'success', data: parsedData });
  } catch (error) {
    next(error);
  }
};

