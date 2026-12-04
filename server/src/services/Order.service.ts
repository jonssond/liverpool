import crypto from "crypto";
import { AppDataSource } from "../database/data-source.js";
import { OrderRepository } from "../repositories/Order.repository.js";
import { CouponRepository } from "../repositories/Coupon.repository.js";
import { CustomerRepository } from "../repositories/Customer.repository.js";
import { Order } from "../entities/Order.entity.js";
import { OrderPayment } from "../entities/OrderPayment.entity.js";
import { Coupon } from "../entities/Coupon.entity.js";
import { Customer } from "../entities/Customer.entity.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { logTransaction } from "../utils/auditLogger.js";
import type { EntityManager } from "typeorm";
import {
  ORDER_STATUSES,
  ORDER_STATUS_TRANSITIONS,
  type OrderStatus,
} from "../constants/order-status.js";
import { PaymentValidator } from "./PaymentValidator.js";

export interface CreateOrderDTO {
  customerId: string;
  items: Array<{
    vinylId: string;
    title?: string;
    artist?: string;
    category?: string;
    coverUrl?: string;
    price?: number;
    quantity: number;
  }>;
  deliveryAddress: any;
  saveAddressToProfile?: boolean;
  cards: Array<{
    id?: string;
    number: string;
    name: string;
    brand: string;
    cvv?: string;
    amount: number;
  }>;
  saveCardToProfile?: boolean;
  couponCodes?: string[];
}

export class OrderService {
  constructor(
    private readonly orderRepo: OrderRepository,
    private readonly couponRepo: CouponRepository,
    private readonly customerRepo: CustomerRepository
  ) {}

  async findAll(): Promise<Order[]> {
    return this.orderRepo.findAll();
  }

  async findByCustomerId(customerId: string): Promise<Order[]> {
    return this.orderRepo.findByCustomerId(customerId);
  }

  async findById(id: string): Promise<Order> {
    const order = await this.orderRepo.findById(id);
    if (!order) throw new Error("Pedido não encontrado.");
    return order;
  }

  calculateFreight(state: string, totalItemsCount: number): number {
    const uf = (state || "SP").toUpperCase().trim();
    let baseFreight = 30.0;
    if (uf === "SP") baseFreight = 15.0;
    else if (["RJ", "MG", "ES"].includes(uf)) baseFreight = 20.0;
    else if (["PR", "SC", "RS"].includes(uf)) baseFreight = 25.0;

    const extraItems = Math.max(0, totalItemsCount - 1);
    return baseFreight + extraItems * 2.5;
  }

  private validateCreateDTO(dto: CreateOrderDTO): void {
    if (!dto.customerId) throw new Error("Cliente não informado.");
    if (!dto.items || dto.items.length === 0) {
      throw new Error("O carrinho não pode estar vazio para finalizar a compra.");
    }
    if (!dto.deliveryAddress) {
      throw new Error("Endereço de entrega é obrigatório.");
    }
  }

  private async persistAddressIfRequested(
    manager: any,
    dto: CreateOrderDTO,
    customer: Customer,
    auditEvents: Array<Parameters<typeof logTransaction>[0]>
  ): Promise<void> {
    if (!dto.saveAddressToProfile || !dto.deliveryAddress) return;

    const addr = dto.deliveryAddress;
    const alreadyHas = customer.addresses?.some(
      (a) =>
        a.cep.replace(/\D/g, "") === String(addr.cep || "").replace(/\D/g, "") &&
        a.numero.trim() === String(addr.numero || "").trim()
    );

    if (!alreadyHas) {
      const customerOrm = manager.getRepository(Customer);
      customer.addresses.push({
        id: crypto.randomUUID(),
        type: "entrega",
        tipoResidencia: addr.tipoResidencia || "Apartamento",
        tipoLogradouro: addr.tipoLogradouro || "Rua",
        logradouro: addr.logradouro,
        numero: addr.numero,
        bairro: addr.bairro || "Centro",
        cep: addr.cep,
        cidade: addr.cidade,
        estado: addr.estado || "SP",
        pais: addr.pais || "Brasil",
      } as any);
      await customerOrm.save(customer);
      auditEvents.push({
        operation: "INSERT",
        entityName: "Address",
        responsibleUser: customer.email,
        newData: { customerId: customer.id, ...addr },
      });
    }
  }

  private async persistCardsIfRequested(
    manager: any,
    dto: CreateOrderDTO,
    customer: Customer,
    auditEvents: Array<Parameters<typeof logTransaction>[0]>
  ): Promise<void> {
    if (!dto.saveCardToProfile || !dto.cards || dto.cards.length === 0) return;

    const customerOrm = manager.getRepository(Customer);
    for (const c of dto.cards) {
      if (!c.id) {
        const clean = String(c.number || "").replace(/\D/g, "");
        const masked = `**** **** **** ${clean.slice(-4) || "1234"}`;
        customer.cards.push({
          id: crypto.randomUUID(),
          number: masked,
          name: String(c.name || customer.name).trim().toUpperCase(),
          brand: c.brand || "Visa",
          cvv: c.cvv || "999",
        } as any);
        await customerOrm.save(customer);
        auditEvents.push({
          operation: "INSERT",
          entityName: "CreditCard",
          responsibleUser: customer.email,
          newData: { customerId: customer.id, brand: c.brand, number: masked },
        });
      }
    }
  }

  private async applyCouponsAndCalculateDiscount(
    couponOrm: any,
    usedCoupons: Coupon[],
    orderCost: number,
    customerId: string,
    auditEvents: Array<Parameters<typeof logTransaction>[0]>
  ): Promise<{ necessaryCoupons: Coupon[]; discount: number; generatedExchangeCoupon: Coupon | undefined }> {
    let sumCoupons = 0;
    const necessaryCoupons: Coupon[] = [];

    for (const c of usedCoupons) {
      if (sumCoupons >= orderCost) {
        throw new Error(
          `RN0036: O cupom ${c.code} é desnecessário, pois os cupons anteriores já cobrem integralmente o valor da compra (R$ ${orderCost.toFixed(2)}).`
        );
      }
      sumCoupons += Number(c.value);
      necessaryCoupons.push(c);
    }

    let discount = 0;
    let generatedExchangeCoupon: Coupon | undefined = undefined;

    if (sumCoupons > orderCost) {
      discount = orderCost;
      const surplus = parseFloat((sumCoupons - orderCost).toFixed(2));
      const newCouponCode = `TROCA-${Date.now().toString().slice(-6)}-${crypto
        .randomUUID()
        .slice(0, 3)
        .toUpperCase()}`;
      const couponEntity = couponOrm.create({
        id: crypto.randomUUID(),
        code: newCouponCode,
        value: surplus,
        type: "troca",
        active: true,
        customerId,
      });
      generatedExchangeCoupon = await couponOrm.save(couponEntity);
      auditEvents.push({
        operation: "INSERT",
        entityName: "Coupon",
        entityId: generatedExchangeCoupon!.id,
        newData: {
          code: newCouponCode,
          value: surplus,
          type: "troca",
          customerId,
        },
      });
    } else {
      discount = parseFloat(sumCoupons.toFixed(2));
    }

    return { necessaryCoupons, discount, generatedExchangeCoupon };
  }

  private async loadAndValidateCoupons(
    couponOrm: any,
    couponCodes: string[],
    customerId: string
  ): Promise<Coupon[]> {
    const usedCoupons: Coupon[] = [];
    let promoCount = 0;

    for (const code of couponCodes) {
      const normalizedCode = code.trim().toUpperCase();
      const found = await couponOrm.findOne({
        where: { code: normalizedCode },
        lock: { mode: "pessimistic_write" },
      });

      if (!found || !found.active) throw new Error(`Cupom inválido ou inativo: ${code}`);
      if (found.customerId && found.customerId !== customerId) {
        throw new Error(`O cupom ${found.code} não pertence a este cliente.`);
      }

      if (found.type === "promocional") {
        promoCount++;
        if (promoCount > 1) {
          throw new Error("RN0033: Apenas um cupom promocional pode ser utilizado por compra.");
        }
      }

      usedCoupons.push(found);
    }

    return usedCoupons;
  }

  private async deactivateUsedCoupons(
    couponOrm: any,
    coupons: Coupon[],
    auditEvents: Array<Parameters<typeof logTransaction>[0]>
  ): Promise<void> {
    for (const c of coupons) {
      c.active = false;
      await couponOrm.save(c);
      auditEvents.push({
        operation: "UPDATE",
        entityName: "Coupon",
        entityId: c.id,
        newData: { code: c.code, active: false },
      });
    }
  }

  private async createAndSavePayments(
    paymentOrm: any,
    orderId: string,
    coupons: Coupon[],
    remainingToPay: number,
    cards: CreateOrderDTO["cards"]
  ): Promise<OrderPayment[]> {
    const paymentEntities: OrderPayment[] = [];

    for (const c of coupons) {
      paymentEntities.push(
        paymentOrm.create({
          id: crypto.randomUUID(),
          orderId,
          type: "CUPOM",
          couponCode: c.code,
          amount: parseFloat(Number(c.value).toFixed(2)),
        })
      );
    }

    if (remainingToPay > 0 && cards) {
      for (const card of cards) {
        const cleanDigits = String(card.number || "").replace(/\D/g, "");
        const last4 = cleanDigits.slice(-4) || null;
        paymentEntities.push(
          paymentOrm.create({
            id: crypto.randomUUID(),
            orderId,
            type: "CARTAO",
            cardId: card.id || null,
            last4,
            brand: card.brand || "Cartão",
            amount: parseFloat(Number(card.amount).toFixed(2)),
          })
        );
      }
    }

    return paymentEntities.length > 0 ? await paymentOrm.save(paymentEntities) : [];
  }

  private buildPaymentDetails(coupons: Coupon[], cardDescriptions: string[]): string {
    const parts: string[] = [];
    if (coupons.length > 0) {
      parts.push(`Cupons: ${coupons.map((c) => `${c.code} (R$ ${Number(c.value).toFixed(2)})`).join(", ")}`);
    }
    if (cardDescriptions.length > 0) {
      parts.push(`Cartões: ${cardDescriptions.join(" + ")}`);
    }
    return parts.join(" | ");
  }

  private async generateNextOrderNumber(manager: EntityManager): Promise<string> {
    const maxRow = await manager
      .createQueryBuilder()
      .select(`COALESCE(MAX(CAST(SUBSTRING(id FROM 5) AS INTEGER)), 0)`, "maxNum")
      .from(Order, "o")
      .where("o.id ~ '^PED-[0-9]+$'")
      .getRawOne();

    const nextNum = Number(maxRow?.maxNum || 0) + 1;
    return `PED-${String(nextNum).padStart(3, "0")}`;
  }

  private async reserveStockAndResolveItems(
    manager: any,
    items: CreateOrderDTO["items"],
    vinylOrm: any
  ): Promise<{ resolvedItems: any[]; subtotal: number; totalItemsCount: number }> {
    const resolvedItems: any[] = [];
    let subtotal = 0;
    let totalItemsCount = 0;

    for (const reqItem of items) {
      const qty = Number(reqItem.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error("A quantidade de cada item deve ser um número inteiro positivo.");
      }

      const vinyl = await vinylOrm.findOne({
        where: { id: reqItem.vinylId },
        lock: { mode: "pessimistic_write" },
      });

      if (!vinyl) throw new Error(`Produto não encontrado no catálogo: ${reqItem.vinylId}`);
      if (Number(vinyl.stock) < qty) {
        throw new Error(`Estoque insuficiente para "${vinyl.title}" (disponível: ${vinyl.stock})`);
      }

      vinyl.stock = Number(vinyl.stock) - qty;
      await vinylOrm.save(vinyl);

      const catalogPrice = parseFloat(Number(vinyl.price).toFixed(2));
      subtotal += catalogPrice * qty;
      totalItemsCount += qty;

      resolvedItems.push({
        vinylId: vinyl.id,
        title: vinyl.title,
        artist: vinyl.artist,
        category: vinyl.genre || "Diversos",
        coverUrl: vinyl.coverUrl,
        price: catalogPrice,
        quantity: qty,
      });
    }

    return { resolvedItems, subtotal: parseFloat(subtotal.toFixed(2)), totalItemsCount };
  }

  async create(dto: CreateOrderDTO): Promise<{ order: Order; generatedExchangeCoupon?: Coupon }> {
    this.validateCreateDTO(dto);

    const auditEvents: Array<Parameters<typeof logTransaction>[0]> = [];

    const txResult = await AppDataSource.transaction(async (manager) => {
      const customerOrm = manager.getRepository(Customer);
      const vinylOrm = manager.getRepository(Vinyl);
      const couponOrm = manager.getRepository(Coupon);
      const orderOrm = manager.getRepository(Order);
      const paymentOrm = manager.getRepository(OrderPayment);

      const customer = await customerOrm.findOne({
        where: { id: dto.customerId },
        relations: ["addresses", "cards"],
      });
      if (!customer) throw new Error("Cliente não encontrado.");

      await this.persistAddressIfRequested(manager, dto, customer, auditEvents);
      await this.persistCardsIfRequested(manager, dto, customer, auditEvents);

      const { resolvedItems, subtotal, totalItemsCount } = await this.reserveStockAndResolveItems(
        manager,
        dto.items,
        vinylOrm
      );

      const freight = parseFloat(
        this.calculateFreight(dto.deliveryAddress.estado, totalItemsCount).toFixed(2)
      );
      const orderCost = parseFloat((subtotal + freight).toFixed(2));

      const usedCoupons = await this.loadAndValidateCoupons(
        couponOrm,
        dto.couponCodes || [],
        customer.id
      );

      const { necessaryCoupons, discount, generatedExchangeCoupon } = await this.applyCouponsAndCalculateDiscount(
        couponOrm,
        usedCoupons,
        orderCost,
        customer.id,
        auditEvents
      );

      const remainingToPay = parseFloat((orderCost - discount).toFixed(2));

      const { cardDescriptions } = PaymentValidator.validateCardPayments(
        remainingToPay,
        dto.cards
      );

      await this.deactivateUsedCoupons(couponOrm, necessaryCoupons, auditEvents);

      const paymentDetails = this.buildPaymentDetails(necessaryCoupons, cardDescriptions);
      const orderId = await this.generateNextOrderNumber(manager);

      const orderEntity = orderOrm.create({
        id: orderId,
        customerId: customer.id,
        customerName: customer.name,
        items: resolvedItems,
        subtotal,
        freight,
        discount,
        total: orderCost,
        status: "EM PROCESSAMENTO",
        paymentDetails: paymentDetails || "Pago com cupons",
        deliveryAddress: dto.deliveryAddress,
      });

      const savedOrder = await orderOrm.save(orderEntity);

      savedOrder.payments = await this.createAndSavePayments(
        paymentOrm,
        savedOrder.id,
        necessaryCoupons,
        remainingToPay,
        dto.cards
      );

      auditEvents.push({
        operation: "INSERT",
        entityName: "Order",
        entityId: savedOrder.id,
        responsibleUser: customer.email,
        newData: {
          id: savedOrder.id,
          status: savedOrder.status,
          total: savedOrder.total,
          customerId: savedOrder.customerId,
          itemsCount: resolvedItems.length,
        },
      });

      return { order: savedOrder, generatedExchangeCoupon };
    });

    for (const evt of auditEvents) {
      await logTransaction(evt);
    }

    return txResult;
  }

  async updateStatus(id: string, newStatus: OrderStatus): Promise<Order> {
    if (!newStatus || !ORDER_STATUSES.includes(newStatus)) {
      throw new Error(
        `Status inválido: "${newStatus}". Status permitidos: ${ORDER_STATUSES.join(", ")}.`
      );
    }

    const order = await this.orderRepo.findById(id);
    if (!order) throw new Error("Pedido não encontrado.");

    const prev = order.status;
    const allowedNext = ORDER_STATUS_TRANSITIONS[prev] || [];
    if (!allowedNext.includes(newStatus)) {
      throw new Error(
        `Transição de status inválida: não é possível alterar de "${prev}" para "${newStatus}".`
      );
    }

    order.status = newStatus;
    const saved = await this.orderRepo.save(order);

    await logTransaction({
      operation: "UPDATE",
      entityName: "OrderStatus",
      entityId: order.id,
      previousData: { status: prev },
      newData: { status: newStatus },
    });

    return saved;
  }
}
