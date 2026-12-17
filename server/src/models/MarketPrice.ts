import { Schema, model, type Document } from 'mongoose';

export interface IMarketPrice extends Document {
  commodity: string;
  canonicalCommodity?: string;
  variety?: string;
  grade?: string;
  state: string;
  district: string;
  market: string;
  minPrice: number | null;
  maxPrice: number | null;
  modalPrice: number | null;
  unit: string;
  arrivalDate: Date;
  dedupeKey?: string;
  source: string;
  fetchedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const marketPriceSchema = new Schema<IMarketPrice>(
  {
    commodity: { type: String, required: true, trim: true, maxlength: 100, index: true },
    canonicalCommodity: { type: String, trim: true, maxlength: 100, index: true },
    variety: { type: String, trim: true, maxlength: 100 },
    grade: { type: String, trim: true, maxlength: 60 },
    state: { type: String, required: true, trim: true, maxlength: 100, index: true },
    district: { type: String, required: true, trim: true, maxlength: 100 },
    market: { type: String, required: true, trim: true, maxlength: 120 },
    minPrice: { type: Number, default: null, min: 0 },
    maxPrice: { type: Number, default: null, min: 0 },
    modalPrice: { type: Number, default: null, min: 0 },
    unit: { type: String, default: 'INR/Quintal', trim: true, maxlength: 40 },
    arrivalDate: { type: Date, required: true },
    dedupeKey: { type: String, trim: true, maxlength: 400, unique: true, sparse: true },
    source: { type: String, required: true, trim: true, maxlength: 120 },
    fetchedAt: { type: Date, required: true },
  },
  {
    timestamps: true,
  }
);

marketPriceSchema.index({ commodity: 1, state: 1, arrivalDate: -1 });
marketPriceSchema.index({ canonicalCommodity: 1, state: 1, district: 1, arrivalDate: 1 });

export const MarketPrice = model<IMarketPrice>('MarketPrice', marketPriceSchema);
