import crypto from "crypto";
import { AppDataSource } from "../database/data-source.js";
import {
  ExchangeRequest,
  ExchangeItem,
  ExchangeStatus,
  EXCHANGE_STATUSES,
} from "../entities/ExchangeRequest.entity.js";
import { Coupon } from "../entities/Coupon.entity.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { ExchangeRequestRepository } from "../repositories/ExchangeRequest.repository.js";
import { OrderRepository } from "../repositories/Order.repository.js";
import { CustomerRepository } from "../repositories/Customer.repository.js";
import { logTransaction } from "../utils/auditLogger.js";

export interface CreateExchangeDTO {
  orderId: string;
  customerId: string;
  reason: string;
  items: Array<{
    vinylId: string;
    quantity: number;
  }>;
}

export class ExchangeRequestService {
  constructor(
    private readonly exchangeRepo: ExchangeRequestRepository,
    private readonly orderRepo: OrderRepository,
    private readonly customerRepo: CustomerRepository
  ) {}

  async findAll(status?: string): Promise<ExchangeRequest[]> {
    if (status && status !== "Todos") {
      if (!EXCHANGE_STATUSES.includes(status as ExchangeStatus)) {
        throw new Error(`Status de troca inválido: ${status}`);
      }
      return this.exchangeRepo.findAll(status as ExchangeStatus);
    }
    return this.exchangeRepo.findAll();
  }

  async findByCustomerId(customerId: string): Promise<ExchangeRequest[]> {
    return this.exchangeRepo.findByCustomerId(customerId);
  }

  async create(dto: CreateExchangeDTO): Promise<ExchangeRequest> {
    if (!dto.orderId) throw new Error("Pedido não informado.");
    if (!dto.customerId) throw new Error("Cliente não informado.");
    if (!dto.reason || !dto.reason.trim()) {
      throw new Error("O motivo da troca é obrigatório.");
    }
    if (!dto.items || !Array.isArray(dto.items) || dto.items.length === 0) {
      throw new Error("Selecione pelo menos um item para solicitar a troca.");
    }

    const customer = await this.customerRepo.findById(dto.customerId);
    if (!customer) throw new Error("Cliente não encontrado.");

    const order = await this.orderRepo.findById(dto.orderId);
    if (!order) throw new Error("Pedido não encontrado.");

    if (order.customerId !== customer.id) {
      throw new Error("Este pedido não pertence ao cliente informado.");
    }

    if (order.status !== "ENTREGUE") {
      throw new Error(
        `Somente pedidos com status ENTREGUE podem solicitar troca (status atual: ${order.status}).`
      );
    }

    const existingExchanges = await this.exchangeRepo.findByOrderId(order.id);
    const activeExchanges = existingExchanges.filter(
      (ex) => ex.status !== "TROCA NEGADA"
    );

    const alreadyRequestedQty = new Map<string, number>();
    for (const ex of activeExchanges) {
      for (const item of ex.items) {
        alreadyRequestedQty.set(
          item.vinylId,
          (alreadyRequestedQty.get(item.vinylId) || 0) + Number(item.quantity)
        );
      }
    }

    const requestedMap = new Map<string, number>();
    for (const reqItem of dto.items) {
      const qty = Number(reqItem.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error("A quantidade solicitada deve ser um número inteiro positivo.");
      }
      requestedMap.set(
        reqItem.vinylId,
        (requestedMap.get(reqItem.vinylId) || 0) + qty
      );
    }

    const validatedItems: ExchangeItem[] = [];
    let totalValue = 0;

    for (const [vinylId, qty] of requestedMap.entries()) {
      const orderItem = order.items.find((it) => it.vinylId === vinylId);
      if (!orderItem) {
        throw new Error(`Item ${vinylId} não encontrado no pedido ${order.id}.`);
      }

      const prevQty = alreadyRequestedQty.get(vinylId) || 0;
      const availableQty = Number(orderItem.quantity) - prevQty;

      if (qty > availableQty) {
        throw new Error(
          `Quantidade solicitada para "${orderItem.title}" (${qty}) excede o disponível para troca (disponível: ${availableQty}).`
        );
      }

      const unitPrice = parseFloat(Number(orderItem.price).toFixed(2));
      validatedItems.push({
        vinylId: orderItem.vinylId,
        title: orderItem.title,
        quantity: qty,
        unitPrice,
      });
      totalValue += unitPrice * qty;
    }

    totalValue = parseFloat(totalValue.toFixed(2));

    const allExchanges = await this.exchangeRepo.findAll();
    const exchangeId = `TRC-${String(allExchanges.length + 1).padStart(3, "0")}-${crypto
      .randomUUID()
      .slice(0, 4)
      .toUpperCase()}`;

    const exchange = await this.exchangeRepo.create({
      id: exchangeId,
      orderId: order.id,
      customerId: customer.id,
      customerName: customer.name,
      status: "TROCA SOLICITADA",
      reason: dto.reason.trim(),
      items: validatedItems,
      totalValue,
      generatedCouponCode: null,
    });

    await logTransaction({
      operation: "INSERT",
      entityName: "ExchangeRequest",
      entityId: exchange.id,
      responsibleUser: customer.email,
      newData: {
        orderId: exchange.orderId,
        customerId: exchange.customerId,
        status: exchange.status,
        items: exchange.items,
        totalValue: exchange.totalValue,
      },
    });

    return exchange;
  }

  async approve(id: string): Promise<ExchangeRequest> {
    const exchange = await this.exchangeRepo.findById(id);
    if (!exchange) throw new Error("Solicitação de troca não encontrada.");

    if (exchange.status !== "TROCA SOLICITADA") {
      throw new Error(
        `Aprovação permitida apenas para solicitações com status TROCA SOLICITADA (status atual: ${exchange.status}).`
      );
    }

    const prevStatus = exchange.status;
    exchange.status = "TROCA ACEITA";
    const saved = await this.exchangeRepo.save(exchange);

    await logTransaction({
      operation: "UPDATE",
      entityName: "ExchangeRequest",
      entityId: saved.id,
      previousData: { status: prevStatus },
      newData: { status: saved.status },
    });

    return saved;
  }

  async deny(id: string): Promise<ExchangeRequest> {
    const exchange = await this.exchangeRepo.findById(id);
    if (!exchange) throw new Error("Solicitação de troca não encontrada.");

    if (exchange.status !== "TROCA SOLICITADA") {
      throw new Error(
        `Recusa permitida apenas para solicitações com status TROCA SOLICITADA (status atual: ${exchange.status}).`
      );
    }

    const prevStatus = exchange.status;
    exchange.status = "TROCA NEGADA";
    const saved = await this.exchangeRepo.save(exchange);

    await logTransaction({
      operation: "UPDATE",
      entityName: "ExchangeRequest",
      entityId: saved.id,
      previousData: { status: prevStatus },
      newData: { status: saved.status },
    });

    return saved;
  }

  async receive(id: string): Promise<{ exchange: ExchangeRequest; coupon: Coupon }> {
    const result = await AppDataSource.transaction(async (manager) => {
      const exchangeRepo = manager.getRepository(ExchangeRequest);
      const couponRepo = manager.getRepository(Coupon);
      const vinylRepo = manager.getRepository(Vinyl);

      const exchange = await exchangeRepo.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });

      if (!exchange) {
        throw new Error("Solicitação de troca não encontrada.");
      }

      if (exchange.status !== "TROCA ACEITA") {
        throw new Error(
          `Registro de recebimento permitido apenas para solicitações com status TROCA ACEITA (status atual: ${exchange.status}).`
        );
      }

      // Devolve estoque ao catálogo
      for (const item of exchange.items) {
        const vinyl = await vinylRepo.findOne({ where: { id: item.vinylId } });
        if (vinyl) {
          vinyl.stock = Number(vinyl.stock) + Number(item.quantity);
          await vinylRepo.save(vinyl);
        }
      }

      const couponValue = parseFloat(Number(exchange.totalValue).toFixed(2));
      const couponCode = `TROCA-${Date.now().toString().slice(-6)}-${crypto
        .randomUUID()
        .slice(0, 3)
        .toUpperCase()}`;

      const coupon = couponRepo.create({
        id: crypto.randomUUID(),
        code: couponCode,
        value: couponValue,
        type: "troca",
        active: true,
        customerId: exchange.customerId,
      });
      const savedCoupon = await couponRepo.save(coupon);

      exchange.status = "TROCA PROCESSADA";
      exchange.generatedCouponCode = savedCoupon.code;
      const savedExchange = await exchangeRepo.save(exchange);

      return { exchange: savedExchange, coupon: savedCoupon };
    });

    await logTransaction({
      operation: "UPDATE",
      entityName: "ExchangeRequest",
      entityId: result.exchange.id,
      previousData: { status: "TROCA ACEITA" },
      newData: {
        status: result.exchange.status,
        generatedCouponCode: result.coupon.code,
      },
    });

    await logTransaction({
      operation: "INSERT",
      entityName: "Coupon",
      entityId: result.coupon.id,
      newData: {
        code: result.coupon.code,
        value: result.coupon.value,
        type: "troca",
        customerId: result.coupon.customerId,
      },
    });

    return result;
  }
}
