import { Schema, model, type Document, type Types } from 'mongoose';
import type { DataMode, LanguageCode } from '../types';

export interface ICropReport extends Document {
  farmerId: Types.ObjectId;
  crop: string;
  cropStage?: string;
  language?: LanguageCode;
  symptoms: string[];
  notes?: string;
  imageAnalyzed?: boolean;
  imageMimeType?: string;
  possibleConditions?: string[];
  confidenceLevel?: 'low' | 'moderate' | 'unavailable';
  uncertaintyNote?: string;
  preventiveMeasures?: string[];
  expertReferral?: string;
  triageSummary: string;
  safetyNotice: string;
  mode: DataMode;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const cropReportSchema = new Schema<ICropReport>(
  {
    farmerId: {
      type: Schema.Types.ObjectId,
      ref: 'FarmerProfile',
      required: true,
      index: true,
    },
    crop: { type: String, required: true, trim: true, maxlength: 100 },
    cropStage: { type: String, trim: true, maxlength: 80 },
    language: { type: String, enum: ['te', 'hi', 'ta', 'kn', 'en'], default: 'en' },
    symptoms: { type: [String], default: [] },
    notes: { type: String, trim: true, maxlength: 2000 },
    imageAnalyzed: { type: Boolean, default: false },
    imageMimeType: { type: String, trim: true, maxlength: 60 },
    possibleConditions: { type: [String], default: [] },
    confidenceLevel: {
      type: String,
      enum: ['low', 'moderate', 'unavailable'],
      default: 'unavailable',
    },
    uncertaintyNote: { type: String, trim: true, maxlength: 1500 },
    preventiveMeasures: { type: [String], default: [] },
    expertReferral: { type: String, trim: true, maxlength: 1000 },
    triageSummary: { type: String, required: true, trim: true, maxlength: 4000 },
    safetyNotice: { type: String, required: true, trim: true, maxlength: 1000 },
    mode: { type: String, enum: ['live', 'demo'], required: true },
    source: { type: String, required: true, trim: true, maxlength: 120 },
  },
  {
    timestamps: true,
  }
);

cropReportSchema.index({ farmerId: 1, createdAt: -1 });

export const CropReport = model<ICropReport>('CropReport', cropReportSchema);
