import { Request, Response, NextFunction } from 'express';
import * as clientsService from './clients.service';
import { createClientSchema, updateClientSchema } from './clients.validation';

export async function getClientsController(req: Request, res: Response, next: NextFunction) {
  try {
    const clients = await clientsService.getClients(req.user!.id);
    res.json(clients);
  } catch (err) {
    next(err);
  }
}

export async function getClientController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.id);
    const client = await clientsService.getClient(clientId, req.user!.id);
    res.json(client);
  } catch (err) {
    next(err);
  }
}

export async function createClientController(req: Request, res: Response, next: NextFunction) {
  try {
    const input = createClientSchema.parse(req.body);
    const client = await clientsService.createClient(req.user!.id, input);
    res.status(201).json(client);
  } catch (err) {
    next(err);
  }
}

export async function updateClientController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.id);
    const input = updateClientSchema.parse(req.body);
    const client = await clientsService.updateClient(clientId, req.user!.id, input);
    res.json(client);
  } catch (err) {
    next(err);
  }
}

export async function deleteClientController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.id);
    await clientsService.deleteClient(clientId, req.user!.id);
    res.json({ status: 'ok', message: 'Клиент удалён' });
  } catch (err) {
    next(err);
  }
}

export async function toggleBotController(req: Request, res: Response, next: NextFunction) {
  try {
    const clientId = String(req.params.id);
    const result = await clientsService.toggleBot(clientId, req.user!.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
