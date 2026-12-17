import mongoose from 'mongoose';
import {
  DEMO_PERSISTENCE_DISCLAIMER,
  DEMO_PERSISTENCE_SOURCE,
  demoPersistenceAdapter,
} from '../adapters/demoPersistenceAdapter';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { Conversation, FarmerProfile, type IConversation } from '../models';
import type { ConversationDTO, DataMode } from '../types';
import type {
  ConversationListQuery,
  CreateConversationMessageInput,
} from '../validators/conversationValidators';

interface ServiceResult<T> {
  data: T;
  mode: DataMode;
  source: string;
  persisted: boolean;
  disclaimer?: string;
}

function isLiveDatabaseActive(): boolean {
  return getDatabaseStatus().connected && env.DEMO_MODE !== 'true';
}

function toConversationDTO(doc: IConversation): ConversationDTO {
  return {
    id: String(doc._id),
    farmerId: String(doc.farmerId),
    module: doc.module,
    language: doc.language,
    ...(doc.title ? { title: doc.title } : {}),
    messages: doc.messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
      language: msg.language,
      mode: msg.mode,
      ...(msg.source ? { source: msg.source } : {}),
      createdAt: msg.createdAt.toISOString(),
    })),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function getFarmerConversations(
  farmerId: string,
  query: ConversationListQuery
): Promise<ServiceResult<ConversationDTO[]>> {
  if (!isLiveDatabaseActive()) {
    const farmer = demoPersistenceAdapter.getFarmerById(farmerId);
    if (!farmer) {
      throw new AppError(
        `Demo farmer profile not found for ID: ${farmerId}`,
        404,
        'FARMER_NOT_FOUND'
      );
    }

    const conversations = demoPersistenceAdapter.getConversationsByFarmerId(farmerId, query);
    return {
      data: conversations,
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

  const filter: Record<string, unknown> = { farmerId };
  if (query.module) {
    filter.module = query.module;
  }

  const docs = await Conversation.find(filter)
    .sort({ updatedAt: -1 })
    .limit(query.limit);

  return {
    data: docs.map(toConversationDTO),
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}

export async function appendFarmerConversationMessage(
  farmerId: string,
  input: CreateConversationMessageInput
): Promise<ServiceResult<ConversationDTO>> {
  if (!isLiveDatabaseActive()) {
    const result = demoPersistenceAdapter.addConversationMessage(farmerId, input);
    if (!result.farmerExists || !result.conversation) {
      throw new AppError(
        `Demo farmer profile not found for ID: ${farmerId}`,
        404,
        'FARMER_NOT_FOUND'
      );
    }

    return {
      data: result.conversation,
      mode: 'demo',
      source: DEMO_PERSISTENCE_SOURCE,
      persisted: false,
      disclaimer: DEMO_PERSISTENCE_DISCLAIMER,
    };
  }

  if (!mongoose.isValidObjectId(farmerId)) {
    throw new AppError('Invalid farmer ID format.', 400, 'INVALID_FARMER_ID');
  }

  const farmer = await FarmerProfile.findById(farmerId);
  if (!farmer) {
    throw new AppError(`Farmer profile not found for ID: ${farmerId}`, 404, 'FARMER_NOT_FOUND');
  }

  const messageLanguage = input.language ?? farmer.preferredLanguage;
  const newMessage = {
    role: input.role,
    content: input.content,
    language: messageLanguage,
    mode: 'live' as const,
    source: input.source ?? 'RythuVani API',
    createdAt: new Date(),
  };

  let conversation: IConversation | null = null;
  if (input.conversationId) {
    if (!mongoose.isValidObjectId(input.conversationId)) {
      throw new AppError('Invalid conversation ID format.', 400, 'INVALID_CONVERSATION_ID');
    }
    conversation = await Conversation.findOneAndUpdate(
      { _id: input.conversationId, farmerId: farmer._id },
      { $push: { messages: newMessage } },
      { new: true, runValidators: true }
    );
    if (!conversation) {
      throw new AppError(
        `Conversation not found for ID: ${input.conversationId}`,
        404,
        'CONVERSATION_NOT_FOUND'
      );
    }
  } else {
    conversation = await Conversation.create({
      farmerId: farmer._id,
      module: input.module,
      language: messageLanguage,
      ...(input.title ? { title: input.title } : {}),
      messages: [newMessage],
    });
  }

  return {
    data: toConversationDTO(conversation),
    mode: 'live',
    source: 'MongoDB Atlas (Mongoose)',
    persisted: true,
  };
}
