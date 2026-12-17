import { Schema, model, type Document } from 'mongoose';

export interface IWeatherCache extends Document {
  locationKey: string;
  district?: string;
  state?: string;
  latitude: number;
  longitude: number;
  provider: string;
  forecast: Record<string, unknown>;
  fetchedAt: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const weatherCacheSchema = new Schema<IWeatherCache>(
  {
    locationKey: { type: String, required: true, unique: true, trim: true, maxlength: 160 },
    district: { type: String, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    provider: { type: String, required: true, trim: true, maxlength: 80 },
    forecast: { type: Schema.Types.Mixed, required: true },
    fetchedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
  }
);

weatherCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const WeatherCache = model<IWeatherCache>('WeatherCache', weatherCacheSchema);
