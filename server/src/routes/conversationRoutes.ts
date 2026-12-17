import { Router } from 'express';
import {
  listConversations,
  postConversationMessage,
} from '../controllers/conversationController';
import { validateRequest } from '../middleware/validateRequest';
import { asyncHandler } from '../utils/asyncHandler';
import {
  conversationFarmerIdParamSchema,
  conversationListQuerySchema,
  createConversationMessageSchema,
} from '../validators/conversationValidators';

const conversationRoutes = Router();

conversationRoutes.get(
  '/conversations/:farmerId',
  validateRequest({
    params: conversationFarmerIdParamSchema,
    query: conversationListQuerySchema,
  }),
  asyncHandler(listConversations)
);

conversationRoutes.post(
  '/conversations/:farmerId',
  validateRequest({
    params: conversationFarmerIdParamSchema,
    body: createConversationMessageSchema,
  }),
  asyncHandler(postConversationMessage)
);

export default conversationRoutes;
