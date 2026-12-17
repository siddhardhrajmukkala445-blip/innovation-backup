import { Schema, model, type Document } from 'mongoose';

export interface IScheme extends Document {
  slugId: string;
  code: string;
  schemeName: string;
  category: string;
  level: 'central' | 'state';
  stateApplicability: string;
  stateTags: string[];
  description: string;
  eligibilityCriteria: string[];
  benefits: string[];
  requiredDocuments: string[];
  applicationProcess: string[];
  officialSourceUrl: string;
  lastVerifiedDate: string;
  lastVerifiedAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const schemeSchema = new Schema<IScheme>(
  {
    slugId: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    schemeName: { type: String, required: true, trim: true, maxlength: 220 },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    level: { type: String, enum: ['central', 'state'], required: true },
    stateApplicability: { type: String, required: true, trim: true, maxlength: 200 },
    stateTags: { type: [String], default: [] },
    description: { type: String, required: true, trim: true, maxlength: 2500 },
    eligibilityCriteria: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    requiredDocuments: { type: [String], default: [] },
    applicationProcess: { type: [String], default: [] },
    officialSourceUrl: { type: String, required: true, trim: true, maxlength: 500 },
    lastVerifiedDate: { type: String, required: true, trim: true, maxlength: 30 },
    lastVerifiedAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
  }
);

schemeSchema.index({ category: 1, level: 1, isActive: 1 });
schemeSchema.index({ stateTags: 1, level: 1, isActive: 1 });

export const Scheme = model<IScheme>('Scheme', schemeSchema);
