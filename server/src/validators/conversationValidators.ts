import { z } from 'zod';
import { languageCodeSchema, moduleIdSchema } from './farmerValidators';

export const conversationFarmerIdParamSchema = z
  .object({
    farmerId: z.string().trim().min(1, 'Farmer ID is required.').max(100),
  })
  .strict();

export const createConversationMessageSchema = z
  .object({
    conversationId: z.string().trim().min(1).max(100).optional(),
    module: moduleIdSchema.default('voice-krishi'),
    language: languageCodeSchema.optional(),
    title: z.string().trim().max(160).optional(),
    role: z.enum(['farmer', 'assistant', 'system']).default('farmer'),
    content: z.string().trim().min(1, 'Message content is required.').max(4000),
    source: z.string().trim().max(120).optional(),
  })
  .strict();

export const conversationListQuerySchema = z
  .object({
    module: moduleIdSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export type CreateConversationMessageInput = z.infer<typeof createConversationMessageSchema>;
export type ConversationListQuery = z.infer<typeof conversationListQuerySchema>;
