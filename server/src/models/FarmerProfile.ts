import { Schema, model, type Document } from 'mongoose';
import type { LanguageCode } from '../types';

export interface ICoordinates {
  latitude: number;
  longitude: number;
}

export interface IFarmerProfile extends Document {
  displayName: string;
  preferredLanguage: LanguageCode;
  village: string;
  district: string;
  state: string;
  coordinates?: ICoordinates;
  landAreaAcres: number;
  crop: string;
  cropStage?: string;
  soilType: string;
  irrigationMethod: string;
  createdAt: Date;
  updatedAt: Date;
}

const coordinatesSchema = new Schema<ICoordinates>(
  {
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false }
);

const farmerProfileSchema = new Schema<IFarmerProfile>(
  {
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    preferredLanguage: {
      type: String,
      enum: ['te', 'hi', 'ta', 'kn', 'en'],
      default: 'en',
      required: true,
    },
    village: { type: String, required: true, trim: true, maxlength: 100 },
    district: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    coordinates: { type: coordinatesSchema, required: false },
    landAreaAcres: { type: Number, required: true, min: 0.01, max: 1000 },
    crop: { type: String, required: true, trim: true, maxlength: 100 },
    cropStage: { type: String, trim: true, maxlength: 80 },
    soilType: { type: String, required: true, trim: true, maxlength: 80 },
    irrigationMethod: { type: String, required: true, trim: true, maxlength: 80 },
  },
  {
    timestamps: true,
  }
);

farmerProfileSchema.index({ state: 1, district: 1 });

export const FarmerProfile = model<IFarmerProfile>('FarmerProfile', farmerProfileSchema);
