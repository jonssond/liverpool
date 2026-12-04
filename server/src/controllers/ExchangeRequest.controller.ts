import { Request, Response } from "express";
import { ExchangeRequestService } from "../services/ExchangeRequest.service.js";

export class ExchangeRequestController {
  constructor(private readonly exchangeService: ExchangeRequestService) {}

  async findAll(req: Request, res: Response): Promise<void> {
    try {
      const status = req.query.status ? String(req.query.status) : undefined;
      const exchanges = await this.exchangeService.findAll(status);
      res.status(200).json(exchanges);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Erro ao buscar solicitações de troca." });
    }
  }

  async findByCustomerId(req: Request, res: Response): Promise<void> {
    try {
      const customerId = String(req.params.customerId);
      const exchanges = await this.exchangeService.findByCustomerId(customerId);
      res.status(200).json(exchanges);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Erro ao buscar trocas do cliente." });
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const exchange = await this.exchangeService.create(req.body);
      res.status(201).json(exchange);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Erro ao solicitar troca." });
    }
  }

  async approve(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await this.exchangeService.approve(id);
      res.status(200).json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Erro ao aprovar troca." });
    }
  }

  async deny(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const updated = await this.exchangeService.deny(id);
      res.status(200).json(updated);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Erro ao negar troca." });
    }
  }

  async receive(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);
      const result = await this.exchangeService.receive(id);
      res.status(200).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Erro ao registrar recebimento da troca." });
    }
  }
}
