import { Request, Response, NextFunction } from 'express';
import * as messagesService from './messages.service';
import {
  getConversationsSchema,
  getMessagesSchema,
  updateConversationSchema,
} from './messages.validation';

export async function getConversationsController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const input = getConversationsSchema.parse(req.query);
    const result = await messagesService.getConversations(clientId, req.user!.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMessagesController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const conversationId = String(req.params.id);
    const input = getMessagesSchema.parse(req.query);
    const result = await messagesService.getMessages(clientId, conversationId, req.user!.id, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateConversationController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const conversationId = String(req.params.id);
    const input = updateConversationSchema.parse(req.body);
    const result = await messagesService.updateConversation(
      clientId,
      conversationId,
      req.user!.id,
      input.status,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}
