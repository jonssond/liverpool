import crypto from "crypto";
import { AppDataSource } from "./data-source.js";
import { Order } from "../entities/Order.entity.js";
import { OrderPayment } from "../entities/OrderPayment.entity.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { Customer } from "../entities/Customer.entity.js";
import type { OrderStatus } from "../constants/order-status.js";

interface SeedOrderSpec {
  date: string;
  genre: string;
  quantity: number;
  status: OrderStatus;
  customerIndex: number;
}

const DETERMINISTIC_SPECS: SeedOrderSpec[] = [
  // Novembro 2025 (a partir de 10/11/2025)
  { date: "2025-11-10T11:00:00Z", genre: "Rock", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-11-14T15:30:00Z", genre: "Jazz", quantity: 1, status: "ENTREGUE", customerIndex: 1 },
  { date: "2025-11-18T10:15:00Z", genre: "Pop", quantity: 3, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-11-22T18:45:00Z", genre: "Electronic", quantity: 1, status: "ENTREGUE", customerIndex: 1 },
  { date: "2025-11-26T14:00:00Z", genre: "Classical", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-11-29T16:20:00Z", genre: "Rock", quantity: 1, status: "CANCELADO", customerIndex: 1 },

  // Dezembro 2025
  { date: "2025-12-03T10:00:00Z", genre: "Rock", quantity: 3, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-12-08T14:20:00Z", genre: "Jazz", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2025-12-12T17:10:00Z", genre: "Pop", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-12-17T12:30:00Z", genre: "Electronic", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2025-12-22T19:00:00Z", genre: "Classical", quantity: 1, status: "ENTREGUE", customerIndex: 0 },
  { date: "2025-12-28T09:40:00Z", genre: "Jazz", quantity: 2, status: "REPROVADA", customerIndex: 1 },

  // Janeiro 2026
  { date: "2026-01-05T11:30:00Z", genre: "Rock", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-01-09T13:15:00Z", genre: "Jazz", quantity: 3, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-01-14T16:45:00Z", genre: "Pop", quantity: 1, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-01-19T10:20:00Z", genre: "Electronic", quantity: 3, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-01-24T15:50:00Z", genre: "Classical", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-01-29T18:00:00Z", genre: "Pop", quantity: 2, status: "EM PROCESSAMENTO", customerIndex: 0 },

  // Fevereiro 2026
  { date: "2026-02-03T10:10:00Z", genre: "Rock", quantity: 4, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-02-08T12:00:00Z", genre: "Jazz", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-02-13T14:40:00Z", genre: "Pop", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-02-18T17:30:00Z", genre: "Electronic", quantity: 1, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-02-22T11:25:00Z", genre: "Classical", quantity: 3, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-02-26T16:00:00Z", genre: "Electronic", quantity: 2, status: "EM TRANSPORTE", customerIndex: 1 },

  // Março 2026 (até 15/03/2026)
  { date: "2026-03-02T09:30:00Z", genre: "Rock", quantity: 3, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-03-05T13:45:00Z", genre: "Jazz", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-03-08T15:15:00Z", genre: "Pop", quantity: 3, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-03-11T18:20:00Z", genre: "Electronic", quantity: 2, status: "ENTREGUE", customerIndex: 0 },
  { date: "2026-03-13T11:10:00Z", genre: "Classical", quantity: 2, status: "ENTREGUE", customerIndex: 1 },
  { date: "2026-03-15T14:00:00Z", genre: "Rock", quantity: 1, status: "ENTREGUE", customerIndex: 0 },
];

export async function seedDeterministicOrders(): Promise<void> {
  const orderRepo = AppDataSource.getRepository(Order);
  const paymentRepo = AppDataSource.getRepository(OrderPayment);
  const vinylRepo = AppDataSource.getRepository(Vinyl);
  const customerRepo = AppDataSource.getRepository(Customer);

  const existingCount = await orderRepo.count();
  if (existingCount > 0) {
    console.log("✓ Pedidos já existem, pulando seed determinístico.");
    return;
  }

  const vinyls = await vinylRepo.find({ order: { title: "ASC" } });
  const customers = await customerRepo.find({
    relations: ["addresses", "cards"],
    order: { id: "ASC" },
  });

  if (vinyls.length === 0 || customers.length === 0) {
    console.warn("⚠️ Vinis ou clientes ausentes; não foi possível gerar pedidos de análise.");
    return;
  }

  const vinylsByGenre = new Map<string, Vinyl[]>();
  for (const v of vinyls) {
    const list = vinylsByGenre.get(v.genre) || [];
    list.push(v);
    vinylsByGenre.set(v.genre, list);
  }

  const genreCounters = new Map<string, number>();

  for (let i = 0; i < DETERMINISTIC_SPECS.length; i++) {
    const spec = DETERMINISTIC_SPECS[i];
    const genreList = vinylsByGenre.get(spec.genre) || vinyls;
    const idx = genreCounters.get(spec.genre) || 0;
    genreCounters.set(spec.genre, idx + 1);

    const vinyl = genreList[idx % genreList.length];
    const customer = customers[spec.customerIndex % customers.length];
    const deliveryAddr =
      customer.addresses?.find((a) => a.type === "entrega") ||
      customer.addresses?.[0] || {
        logradouro: "Avenida Paulista",
        numero: "1000",
        cep: "01310-100",
        cidade: "São Paulo",
        estado: "SP",
      };

    const unitPrice = parseFloat(Number(vinyl.price).toFixed(2));
    const subtotal = parseFloat((unitPrice * spec.quantity).toFixed(2));
    const freight = 15.0;
    const total = parseFloat((subtotal + freight).toFixed(2));
    const orderDate = new Date(spec.date);
    const orderId = `SEED-${String(i + 1).padStart(3, "0")}`;

    const card = customer.cards?.[0];
    const cardBrand = card?.brand || "Visa";
    const cardLast4 = card?.number?.slice(-4) || "4321";

    const order = orderRepo.create({
      id: orderId,
      customerId: customer.id,
      customerName: customer.name,
      items: [
        {
          vinylId: vinyl.id,
          title: vinyl.title,
          artist: vinyl.artist,
          category: vinyl.genre,
          coverUrl: vinyl.coverUrl,
          price: unitPrice,
          quantity: spec.quantity,
        },
      ],
      subtotal,
      freight,
      discount: 0,
      total,
      status: spec.status,
      paymentDetails: `Cartões: ${cardBrand} (R$ ${total.toFixed(2)})`,
      deliveryAddress: deliveryAddr,
      createdAt: orderDate,
      updatedAt: orderDate,
    });

    await orderRepo.save(order);

    const payment = paymentRepo.create({
      id: crypto.randomUUID(),
      orderId,
      type: "CARTAO",
      cardId: card?.id || null,
      last4: cardLast4,
      brand: cardBrand,
      amount: total,
      createdAt: orderDate,
    });

    await paymentRepo.save(payment);
  }

  console.log(`✓ ${DETERMINISTIC_SPECS.length} pedidos determinísticos seedados (10/11/2025 a 15/03/2026).`);
}
