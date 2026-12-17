import type { Request, Response } from 'express';
import {
  appendFarmerConversationMessage,
  getFarmerConversations,
} from '../services/conversationService';
import { sendSuccess } from '../utils/apiResponse';
import type {
  ConversationListQuery,
  CreateConversationMessageInput,
} from '../validators/conversationValidators';

export async function listConversations(req: Request, res: Response): Promise<Response> {
  const farmerId = String(req.params.farmerId);
  const query = req.query as unknown as ConversationListQuery;
  const result = await getFarmerConversations(farmerId, query);

  return sendSuccess({
    res,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    disclaimer: result.disclaimer,
  });
}

export async function postConversationMessage(req: Request, res: Response): Promise<Response> {
  const farmerId = String(req.params.farmerId);
  const input = req.body as CreateConversationMessageInput;
  const result = await appendFarmerConversationMessage(farmerId, input);

  return sendSuccess({
    res,
    statusCode: 201,
    data: result.data,
    mode: result.mode,
    source: result.source,
    persisted: result.persisted,
    message: result.persisted
      ? 'Conversation message saved to database.'
      : 'Conversation message stored in temporary Demo Mode memory (not permanently persisted).',
    disclaimer: result.disclaimer,
  });
}
