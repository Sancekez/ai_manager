import { Request, Response, NextFunction } from 'express';
import * as faqService from './faq.service';
import { createFaqSchema, updateFaqSchema } from './faq.validation';

export async function getFaqsController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const faqs = await faqService.getFaqs(clientId, req.user!.id);
    res.json(faqs);
  } catch (err) {
    next(err);
  }
}

export async function createFaqController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const input = createFaqSchema.parse(req.body);
    const faq = await faqService.createFaq(clientId, req.user!.id, input);
    res.status(201).json(faq);
  } catch (err) {
    next(err);
  }
}

export async function updateFaqController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const faqId = String(req.params.id);
    const input = updateFaqSchema.parse(req.body);
    const faq = await faqService.updateFaq(clientId, faqId, req.user!.id, input);
    res.json(faq);
  } catch (err) {
    next(err);
  }
}

export async function deleteFaqController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const faqId = String(req.params.id);
    await faqService.deleteFaq(clientId, faqId, req.user!.id);
    res.json({ status: 'ok', message: 'FAQ удалена' });
  } catch (err) {
    next(err);
  }
}

export async function toggleFaqController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const faqId = String(req.params.id);
    const result = await faqService.toggleFaq(clientId, faqId, req.user!.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
