import crypto from 'crypto';
import fs from 'fs/promises';
import mongoose from 'mongoose';
import {
  DEMO_PERSISTENCE_DISCLAIMER,
  DEMO_PERSISTENCE_SOURCE,
  demoPersistenceAdapter,
} from '../adapters/demoPersistenceAdapter';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { CropReport, FarmerProfile, type ICropReport } from '../models';
import type {
  CropAnalysisResult,
  CropReportDTO,
  CropReportHistoryData,
  DataMode,
  LanguageCode,
} from '../types';
import { resolveUploadedImageMimeType } from '../utils/imageFormat';
import type { CropAnalyzeBody, CropReportsQuery } from '../validators/moduleValidators';
import { analyzeCropWithGemini, isGeminiLiveEnabled } from './geminiService';

function isLiveDatabaseActive(): boolean {
  return getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
}

function parseSymptoms(raw: CropAnalyzeBody['symptoms']): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((s) => s.trim()).filter(Boolean);
  }
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((s) => String(s).trim()).filter(Boolean);
      }
    } catch {
      // Fallback to comma split
    }
  }
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function toCropReportDTO(doc: ICropReport): CropReportDTO {
  const possibleConditions =
    doc.possibleConditions && doc.possibleConditions.length > 0
      ? doc.possibleConditions
      : doc.triageSummary
          .split(' | ')
          .map((item) => item.trim())
          .filter(Boolean);

  return {
    id: String(doc._id),
    farmerId: String(doc.farmerId),
    crop: doc.crop,
    ...(doc.cropStage ? { cropStage: doc.cropStage } : {}),
    ...(doc.language ? { language: doc.language } : {}),
    symptoms: doc.symptoms ?? [],
    ...(doc.notes ? { notes: doc.notes } : {}),
    imageAnalyzed: doc.imageAnalyzed ?? Boolean(doc.imageMimeType),
    ...(doc.imageMimeType ? { imageMimeType: doc.imageMimeType } : {}),
    possibleConditions,
    confidenceLevel: doc.confidenceLevel ?? 'unavailable',
    ...(doc.uncertaintyNote ? { uncertaintyNote: doc.uncertaintyNote } : {}),
    preventiveMeasures: doc.preventiveMeasures ?? [],
    ...(doc.expertReferral ? { expertReferral: doc.expertReferral } : {}),
    triageSummary: doc.triageSummary,
    safetyNotice: doc.safetyNotice,
    mode: doc.mode,
    source: doc.source,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    ...(doc.mode === 'demo' ? { isDemoData: true } : {}),
  };
}

const DEMO_SAFETY_DISCLAIMER =
  'DEMO MODE NOTICE: Live Gemini Vision is not configured (GEMINI_API_KEY missing or DEMO_MODE enabled). No AI diagnosis was performed and no chemical dosage is prescribed. Always consult your local Krishi Vigyan Kendra (KVK).';

export async function analyzeCropHealth(params: {
  body: CropAnalyzeBody;
  file?: Express.Multer.File;
}): Promise<{
  data: CropAnalysisResult;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer: string;
}> {
  const { body, file } = params;
  const symptoms = parseSymptoms(body.symptoms);

  let imageBuffer: Buffer | undefined;
  let imageMimeType: string | undefined;

  try {
    if (!file && symptoms.length === 0 && !body.notes?.trim()) {
      throw new AppError(
        'Please upload/capture a crop image or select at least one observed symptom.',
        400,
        'CROP_INPUT_REQUIRED'
      );
    }

    if (file) {
      imageBuffer = await fs.readFile(file.path);
      imageMimeType = resolveUploadedImageMimeType({
        buffer: imageBuffer,
        mimetype: file.mimetype,
        originalname: file.originalname,
      });
    }

    let result: CropAnalysisResult;
    let mode: DataMode;
    let source: string;

    if (isGeminiLiveEnabled()) {
      const aiDiagnosis = await analyzeCropWithGemini({
        crop: body.crop,
        cropStage: body.cropStage,
        symptoms,
        notes: body.notes,
        language: body.language as LanguageCode,
        imageBuffer,
        imageMimeType,
      });

      mode = 'live';
      source = `Google Gemini Multimodal (${env.GEMINI_MODEL})`;
      result = {
        id: `crop-${crypto.randomUUID().slice(0, 8)}`,
        language: body.language,
        crop: body.crop,
        ...(body.cropStage ? { cropStage: body.cropStage } : {}),
        imageAnalyzed: Boolean(imageBuffer),
        ...(imageMimeType ? { imageMimeType } : {}),
        ...aiDiagnosis,
        createdAt: new Date().toISOString(),
      };
    } else {
      mode = 'demo';
      source = 'Demo Mode Notice (Gemini Vision Not Configured)';
      result = {
        id: `crop-demo-${crypto.randomUUID().slice(0, 8)}`,
        language: body.language,
        crop: body.crop,
        ...(body.cropStage ? { cropStage: body.cropStage } : {}),
        imageAnalyzed: Boolean(imageBuffer),
        ...(imageMimeType ? { imageMimeType } : {}),
        possibleConditions: [
          `[DEMO MODE] ${
            imageBuffer ? 'Photo and symptoms received' : 'Symptoms received'
          } for ${body.crop}. Live Gemini Vision analysis requires GEMINI_API_KEY on the server.`,
        ],
        visibleSymptoms:
          symptoms.length > 0
            ? symptoms
            : ['Photo validated safely in temporary upload storage (no live AI vision run).'],
        confidenceLevel: 'unavailable',
        uncertaintyNote:
          'Confidence is unavailable in Demo Mode because no live AI vision call was executed. Never rely on automated tools as a guaranteed diagnosis.',
        preventiveMeasures: [
          'Isolate and carefully inspect affected plant parts (underside of leaves, stem base, and soil drainage).',
          'Remove severely damaged or rotting leaves manually and dispose of them away from the field.',
          'Avoid overhead irrigation during humid evenings to limit fungal spread.',
        ],
        expertReferral:
          'Take this photo or a fresh plant sample to your nearest Krishi Vigyan Kendra (KVK) or Mandal Agriculture Officer for verified diagnosis.',
        safetyDisclaimer: DEMO_SAFETY_DISCLAIMER,
        isDemoData: true,
        createdAt: new Date().toISOString(),
      };
    }

    let persisted = false;
    if (isLiveDatabaseActive()) {
      if (body.farmerId && mongoose.isValidObjectId(body.farmerId)) {
        const farmerExists = await FarmerProfile.exists({ _id: body.farmerId });
        if (farmerExists) {
          const saved = await CropReport.create({
            farmerId: body.farmerId,
            crop: result.crop,
            ...(result.cropStage ? { cropStage: result.cropStage } : {}),
            language: result.language,
            symptoms: result.visibleSymptoms,
            ...(body.notes ? { notes: body.notes } : {}),
            imageAnalyzed: result.imageAnalyzed,
            ...(result.imageMimeType ? { imageMimeType: result.imageMimeType } : {}),
            possibleConditions: result.possibleConditions,
            confidenceLevel: result.confidenceLevel,
            uncertaintyNote: result.uncertaintyNote,
            preventiveMeasures: result.preventiveMeasures,
            expertReferral: result.expertReferral,
            triageSummary: result.possibleConditions.join(' | '),
            safetyNotice: result.safetyDisclaimer,
            mode,
            source,
          });
          result = {
            ...result,
            id: String(saved._id),
            createdAt: saved.createdAt.toISOString(),
          };
          persisted = true;
        }
      }
    } else if (body.farmerId) {
      const demoSaved = demoPersistenceAdapter.addCropReport(body.farmerId, {
        crop: result.crop,
        ...(result.cropStage ? { cropStage: result.cropStage } : {}),
        language: result.language,
        symptoms: result.visibleSymptoms,
        ...(body.notes ? { notes: body.notes } : {}),
        imageAnalyzed: result.imageAnalyzed,
        ...(result.imageMimeType ? { imageMimeType: result.imageMimeType } : {}),
        possibleConditions: result.possibleConditions,
        confidenceLevel: result.confidenceLevel,
        uncertaintyNote: result.uncertaintyNote,
        preventiveMeasures: result.preventiveMeasures,
        expertReferral: result.expertReferral,
        triageSummary: result.possibleConditions.join(' | '),
        safetyNotice: result.safetyDisclaimer,
        mode,
        source,
      });
      if (demoSaved) {
        result = {
          ...result,
          id: demoSaved.id,
          createdAt: demoSaved.createdAt,
        };
      }
    }

    return {
      data: result,
      mode,
      source,
      persisted,
      disclaimer: result.safetyDisclaimer,
    };
  } finally {
    // Unconditionally delete temporary uploaded image file after processing or validation failure
    if (file?.path) {
      await fs.unlink(file.path).catch(() => undefined);
    }
  }
}

export async function getFarmerCropReports(
  farmerId: string,
  query: CropReportsQuery
): Promise<{
  data: CropReportHistoryData;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}> {
  const { page, limit } = query;

  if (!isLiveDatabaseActive()) {
    const farmer = demoPersistenceAdapter.getFarmerById(farmerId);
    if (!farmer) {
      throw new AppError(
        `Demo farmer profile not found for ID: ${farmerId}`,
        404,
        'FARMER_NOT_FOUND'
      );
    }

    const { reports, total } = demoPersistenceAdapter.getCropReportsByFarmerId(
      farmerId,
      page,
      limit
    );
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      data: {
        farmerId,
        reports,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page * limit < total,
        },
      },
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  if (!mongoose.isValidObjectId(farmerId)) {
    throw new AppError('Invalid farmer ID format.', 400, 'INVALID_FARMER_ID');
  }

  const farmerExists = await FarmerProfile.exists({ _id: farmerId });
  if (!farmerExists) {
    throw new AppError(`Farmer profile not found for ID: ${farmerId}`, 404, 'FARMER_NOT_FOUND');
  }

  const skip = (page - 1) * limit;
  const [docs, total] = await Promise.all([
    CropReport.find({ farmerId }).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    CropReport.countDocuments({ farmerId }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    data: {
      farmerId,
      reports: docs.map(toCropReportDTO),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page * limit < total,
      },
    },
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}
