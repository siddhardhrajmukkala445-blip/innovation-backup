import { Schema, model, type Document, type Types } from 'mongoose';
import type { DataMode, LanguageCode, ModuleId } from '../types';

export interface IConversationMessage {
  role: 'farmer' | 'assistant' | 'system';
  content: string;
  language: LanguageCode;
  mode: DataMode;
  source?: string;
  createdAt: Date;
}

export interface IConversation extends Document {
  farmerId: Types.ObjectId;
  module: ModuleId;
  language: LanguageCode;
  title?: string;
  messages: IConversationMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const conversationMessageSchema = new Schema<IConversationMessage>(
  {
    role: {
      type: String,
      enum: ['farmer', 'assistant', 'system'],
      required: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
    language: {
      type: String,
      enum: ['te', 'hi', 'ta', 'kn', 'en'],
      required: true,
    },
    mode: {
      type: String,
      enum: ['live', 'demo'],
      default: 'demo',
      required: true,
    },
    source: { type: String, trim: true, maxlength: 120 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationSchema = new Schema<IConversation>(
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
      default: 'voice-krishi',
      required: true,
    },
    language: {
      type: String,
      enum: ['te', 'hi', 'ta', 'kn', 'en'],
      default: 'en',
      required: true,
    },
    title: { type: String, trim: true, maxlength: 160 },
    messages: { type: [conversationMessageSchema], default: [] },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index({ farmerId: 1, updatedAt: -1 });

export const Conversation = model<IConversation>('Conversation', conversationSchema);
