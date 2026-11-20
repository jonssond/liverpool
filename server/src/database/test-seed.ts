import { AppDataSource } from "./data-source.js";
import { Order } from "../entities/Order.entity.js";

export async function seedTestOrdersForAnalytics() {
  const orderRepo = AppDataSource.getRepository(Order);

  await orderRepo.createQueryBuilder().delete().execute();

  const categories = ["Rock", "Jazz", "Pop", "Electronic", "Classical"];
  const baseDate = new Date("2026-01-09");
  const orders: Partial<Order>[] = [];

  const categoryBasePrice: Record<string, number> = {
    Rock: 89,
    Jazz: 95,
    Pop: 79,
    Electronic: 85,
    Classical: 110,
  };

  for (let monthOffset = 0; monthOffset < 11; monthOffset++) {
    const monthDate = new Date(baseDate);
    monthDate.setMonth(monthDate.getMonth() + monthOffset);
    const daysInMonth = 28;

    for (let catIndex = 0; catIndex < categories.length; catIndex++) {
      const category = categories[catIndex];
      const basePrice = categoryBasePrice[category];

      for (let dayOffset = 0; dayOffset < daysInMonth; dayOffset++) {
        const dayOfMonth = dayOffset + 1;
        const shouldCreateOrder = Math.random() > 0.4;

        if (!shouldCreateOrder) continue;

        const orderDate = new Date(monthDate);
        orderDate.setDate(dayOfMonth);
        orderDate.setHours(Math.floor(Math.random() * 24));
        orderDate.setMinutes(Math.floor(Math.random() * 60));

        const quantityMultiplier = Math.random() > 0.7 ? 2 : 1;
        const priceVariation = (Math.random() - 0.5) * 30;
        const price = Math.round(basePrice + priceVariation);
        const quantity = quantityMultiplier + (Math.random() > 0.8 ? 1 : 0);
        const subtotal = price * quantity;
        const freight = Math.random() > 0.5 ? 20 : 15;
        const discount = Math.random() > 0.8 ? Math.round(subtotal * 0.1) : 0;
        const total = subtotal + freight - discount;
        const isCustomer1 = Math.random() > 0.4;

        orders.push({
          id: `order-${monthOffset}-${catIndex}-${dayOffset}-${Math.random().toString(36).substr(2, 5)}`,
          customerId: isCustomer1 ? "c1" : "c2",
          customerName: isCustomer1 ? "Diogo Jonsson" : "John Doe",
          items: [
            {
              vinylId: `vinyl-${category}-${dayOffset}`,
              title: `${category} Vinil ${dayOffset % 10 + 1}`,
              artist: `Artista ${category}`,
              category: category,
              price: price,
              quantity: quantity,
            },
          ],
          subtotal: subtotal,
          freight: freight,
          discount: discount,
          total: total,
          status: "ENTREGUE" as const,
          paymentDetails: isCustomer1 ? "Cartão de Crédito" : "Cartão de Débito",
          deliveryAddress: {
            logradouro: isCustomer1 ? "Av. Paulista" : "Rua Copacabana",
            numero: isCustomer1 ? "1000" : "450",
            cep: isCustomer1 ? "01310-100" : "22020-001",
            cidade: isCustomer1 ? "São Paulo" : "Rio de Janeiro",
            estado: isCustomer1 ? "SP" : "RJ",
          },
          createdAt: orderDate,
          updatedAt: orderDate,
        });
      }

      for (let i = 0; i < 2; i++) {
        const processingDate = new Date(monthDate);
        processingDate.setDate(Math.min(10 + i * 8, 28));
        processingDate.setHours(Math.floor(Math.random() * 24));

        orders.push({
          id: `order-${monthOffset}-${catIndex}-processing-${i}`,
          customerId: "c2",
          customerName: "John Doe",
          items: [
            {
              vinylId: `vinyl-${category}-proc-${i}`,
              title: `${category} Vinil Processing ${i + 1}`,
              artist: `Artista ${category}`,
              category: category,
              price: Math.round(categoryBasePrice[category] * 1.05),
              quantity: 1,
            },
          ],
          subtotal: Math.round(categoryBasePrice[category] * 1.05),
          freight: 20,
          discount: 0,
          total: Math.round(categoryBasePrice[category] * 1.05) + 20,
          status: "EM PROCESSAMENTO" as const,
          paymentDetails: "Cartão de Crédito",
          deliveryAddress: {
            logradouro: "Rua Copacabana",
            numero: "450",
            cep: "22020-001",
            cidade: "Rio de Janeiro",
            estado: "RJ",
          },
          createdAt: processingDate,
          updatedAt: processingDate,
        });
      }

      const canceledDate = new Date(monthDate);
      canceledDate.setDate(Math.min(20, 28));
      canceledDate.setHours(Math.floor(Math.random() * 24));

      orders.push({
        id: `order-${monthOffset}-${catIndex}-canceled`,
        customerId: "c1",
        customerName: "Diogo Jonsson",
        items: [
          {
            vinylId: `vinyl-${category}-canceled`,
            title: `${category} Vinil Canceled`,
            artist: `Artista ${category}`,
            category: category,
            price: Math.round(categoryBasePrice[category] * 0.95),
            quantity: 1,
          },
        ],
        subtotal: Math.round(categoryBasePrice[category] * 0.95),
        freight: 20,
        discount: 0,
        total: Math.round(categoryBasePrice[category] * 0.95) + 20,
        status: "CANCELADO" as const,
        paymentDetails: "Cartão de Débito",
        deliveryAddress: {
          logradouro: "Av. Paulista",
          numero: "1000",
          cep: "01310-100",
          cidade: "São Paulo",
          estado: "SP",
        },
        createdAt: canceledDate,
        updatedAt: canceledDate,
      });
    }
  }

  const savedOrders = await orderRepo.save(orders);
  return savedOrders;
}
