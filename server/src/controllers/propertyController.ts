import type { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Property } from '../models/Property.ts';
import { Workspace } from '../models/Workspace.ts';
import { generateEmbedding, generateAnswer, extractStructuredJson } from '../services/aiService.ts';
import { getIO } from '../config/socket.ts';
import { MAX_PROPERTY_IMAGES, PROPERTY_TYPES } from '#shared/contracts.ts';


const DAILY_TRIAL_QUERY_LIMIT = 50;

const sanitizeImageUrls = (rawUrls: unknown): string[] => {
  if (!Array.isArray(rawUrls)) return [];

  return rawUrls
    .filter((url): url is string =>
      typeof url === 'string' && /^https:\/\/\S+$/.test(url.trim())
    )
    .map((url) => url.trim())
    .slice(0, MAX_PROPERTY_IMAGES);
};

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

    if (!title || !district || area === undefined || price === undefined || !publicDescription) {
      res.status(400).json({
        status: 'error',
        message: 'يرجى إدخال العنوان، الحي، المساحة، السعر، والوصف.',
      });
      return;
    }

    const numericArea = Number(area);
    const numericPrice = Number(price);
    if (!Number.isFinite(numericArea) || numericArea <= 0 || !Number.isFinite(numericPrice) || numericPrice < 0) {
      res.status(400).json({
        status: 'error',
        message: 'المساحة والسعر يجب أن يكونا قيمتين رقمية صحيحتين.',
      });
      return;
    }

    const searchableText = buildSearchableText({
      title,
      propertyType: propertyType || 'apartment',
      district,
      area: numericArea,
      price: numericPrice,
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
      area: numericArea,
      price: numericPrice,
      status: status || 'available',
      publicDescription,
      privateNotes: privateNotes || '',
      imageUrls: sanitizeImageUrls(imageUrls),
      embedding,
    });

    const propertyObj = property.toObject();
    delete (propertyObj as { embedding?: number[] }).embedding;

    getIO().to(workspaceId).emit('property:created', propertyObj);

    res.status(201).json({ status: 'success', data: propertyObj });
  } catch (error) {
    next(error);
  }
};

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

    const existing = await Property.findOne({ _id: id, workspaceId }).select('+embedding');
    if (!existing) {
      res.status(404).json({
        status: 'error',
        message: 'الوحدة غير موجودة أو لا تملك صلاحية تعديلها.',
      });
      return;
    }

    const updates = { ...req.body } as Record<string, unknown>;
    if (updates.imageUrls !== undefined) {
      updates.imageUrls = sanitizeImageUrls(updates.imageUrls);
    }

    Object.assign(existing, updates);

    if (
      updates.title !== undefined ||
      updates.district !== undefined ||
      updates.area !== undefined ||
      updates.price !== undefined ||
      updates.propertyType !== undefined ||
      updates.publicDescription !== undefined ||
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

    const queryVector = await generateEmbedding(question);

    const vectorFilter: Record<string, unknown> = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };

    if (onlyAvailable) {
      vectorFilter.status = 'available';
    }
    if (maxPrice !== undefined && Number(maxPrice) > 0) {
      vectorFilter.price = { $lte: Number(maxPrice) };
    }
    if (minArea !== undefined && Number(minArea) > 0) {
      vectorFilter.area = { $gte: Number(minArea) };
    }
    if (district && typeof district === 'string' && district.trim()) {
      vectorFilter.district = district.trim();
    }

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
          imageUrls: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);

    const relevantResults = results.filter((item) => item.score >= 0.65);
    const contextDocs = relevantResults.map(
      (p) =>
        `الوحدة: ${p.title} | الحي: ${p.district} | المساحة: ${p.area}م² | السعر: ${p.price} جنيه | الحالة: ${p.status}\nالمواصفات: ${p.publicDescription}\nالأسرار الداخلية للمكتب: ${p.privateNotes || 'لا يوجد'}`
    );

    const answer = await generateAnswer(question, contextDocs);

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
  "propertyType": "${PROPERTY_TYPES.join(' أو ')}",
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

    const parsedData = JSON.parse(jsonMatch[0]) as unknown;
    res.json({ status: 'success', data: parsedData });
  } catch (error) {
    next(error);
  }
};