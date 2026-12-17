import { Schema, model, type Document, type Types } from 'mongoose';
import type { DataMode, LanguageCode, ModuleId, ProsperityEstimateResult } from '../types';

export interface IRecommendation extends Document {
  farmerId: Types.ObjectId;
  module: ModuleId;
  recordType: 'idea_set' | 'business_plan' | 'cost_estimate';
  language: LanguageCode;
  title: string;
  summary: string;
  actionItems: string[];
  locationUsed?: string;
  budgetInr?: number;
  estimate?: ProsperityEstimateResult;
  mode: DataMode;
  source: string;
  disclaimer?: string;
  createdAt: Date;
  updatedAt: Date;
}

const recommendationSchema = new Schema<IRecommendation>(
  {
    farmerId: {
      type: Schema.Types.ObjectId,
      ref: 'FarmerProfile',
      required: true,
      index: true,
    },
    module: {
      type: String,
      enum: [
        'voice-krishi',
        'jal-advisor',
        'crop-doctor',
        'weather-mitra',
        'market-mitra',
        'scheme-mitra',
        'gram-udyam',
      ],
      required: true,
    },
    recordType: {
      type: String,
      enum: ['idea_set', 'business_plan', 'cost_estimate'],
      default: 'business_plan',
      required: true,
    },
    language: {
      type: String,
      enum: ['te', 'hi', 'ta', 'kn', 'en'],
      default: 'en',
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, required: true, trim: true, maxlength: 4000 },
    actionItems: { type: [String], default: [] },
    locationUsed: { type: String, trim: true, maxlength: 140 },
    budgetInr: { type: Number, min: 0 },
    estimate: { type: Schema.Types.Mixed },
    mode: { type: String, enum: ['live', 'demo'], required: true },
    source: { type: String, required: true, trim: true, maxlength: 160 },
    disclaimer: { type: String, trim: true, maxlength: 1000 },
  },
  {
    timestamps: true,
  }
);

recommendationSchema.index({ farmerId: 1, createdAt: -1 });
recommendationSchema.index({ farmerId: 1, module: 1, createdAt: -1 });

export const Recommendation = model<IRecommendation>('Recommendation', recommendationSchema);
