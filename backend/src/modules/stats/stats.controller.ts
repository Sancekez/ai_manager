import { Request, Response, NextFunction } from 'express';
import * as statsService from './stats.service';

export async function getStatsController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.clientId);
    const period = req.query.period === '30d' ? '30d' : '7d';
    const result = await statsService.getStats(clientId, req.user!.id, period);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
