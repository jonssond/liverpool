import "reflect-metadata";
import { DataSource } from "typeorm";
import { Customer } from "../entities/Customer.entity.js";
import { Address } from "../entities/Address.entity.js";
import { CreditCard } from "../entities/CreditCard.entity.js";
import { Order } from "../entities/Order.entity.js";
import { Coupon } from "../entities/Coupon.entity.js";
import { AuditLog } from "../entities/AuditLog.entity.js";
import { Vinyl } from "../entities/Vinyl.entity.js";
import { ChatMessage } from "../entities/ChatMessage.entity.js";
import { CustomerPreference } from "../entities/CustomerPreference.entity.js";
import { seedVinyls } from "./seed-vinyls.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  username: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
  database: process.env.DB_NAME || "liverpool",
  synchronize: true,
  logging: false,
  entities: [Customer, Address, CreditCard, Order, Coupon, AuditLog, Vinyl, ChatMessage, CustomerPreference],
  migrations: [],
  subscribers: [],
});

export async function initializeDatabase() {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
    console.log("Banco de dados PostgreSQL conectado com sucesso!");
    await seedInitialData();
  }
}

async function seedInitialData() {
  const customerRepo = AppDataSource.getRepository(Customer);
  const count = await customerRepo.count();
  if (count === 0) {
    console.log("Seeding initial customers...");
    const customer1 = customerRepo.create({
      id: "c1",
      name: "Diogo Jonsson",
      email: "diogo@discos.com",
      cpf: "123.456.789-09",
      gender: "Masculino",
      birthdate: "1998-05-15",
      phone: "Celular (11) 98765-4321",
      active: true,
      addresses: [
        {
          id: "a1",
          type: "entrega",
          tipoResidencia: "Apartamento",
          tipoLogradouro: "Avenida",
          logradouro: "Paulista",
          numero: "1000",
          bairro: "Bela Vista",
          cep: "01310-100",
          cidade: "São Paulo",
          estado: "SP",
          pais: "Brasil",
        },
        {
          id: "a2",
          type: "cobranca",
          tipoResidencia: "Casa",
          tipoLogradouro: "Rua",
          logradouro: "Augusta",
          numero: "250",
          bairro: "Consolação",
          cep: "01305-000",
          cidade: "São Paulo",
          estado: "SP",
          pais: "Brasil",
        },
      ],
      cards: [
        {
          id: "card1",
          number: "**** **** **** 4321",
          name: "DIOGO JONSSON",
          brand: "Visa",
          cvv: "123",
        },
        {
          id: "card2",
          number: "**** **** **** 8765",
          name: "DIOGO JONSSON",
          brand: "Mastercard",
          cvv: "456",
        },
      ],
    });

    const customer2 = customerRepo.create({
      id: "c2",
      name: "John Doe",
      email: "john.doe@discos.com",
      cpf: "987.654.321-00",
      gender: "Masculino",
      birthdate: "1995-10-22",
      phone: "Celular (21) 99888-7766",
      active: true,
      addresses: [
        {
          id: "a3",
          type: "entrega",
          tipoResidencia: "Apartamento",
          tipoLogradouro: "Rua",
          logradouro: "Copacabana",
          numero: "450",
          bairro: "Copacabana",
          cep: "22020-001",
          cidade: "Rio de Janeiro",
          estado: "RJ",
          pais: "Brasil",
        },
        {
          id: "a4",
          type: "cobranca",
          tipoResidencia: "Apartamento",
          tipoLogradouro: "Rua",
          logradouro: "Copacabana",
          numero: "450",
          bairro: "Copacabana",
          cep: "22020-001",
          cidade: "Rio de Janeiro",
          estado: "RJ",
          pais: "Brasil",
        },
      ],
      cards: [
        {
          id: "card3",
          number: "**** **** **** 9911",
          name: "JOHN DOE",
          brand: "Elo",
          cvv: "789",
        },
      ],
    });

    await customerRepo.save([customer1, customer2]);
    console.log("Initial customers seeded successfully.");
  }

  const couponRepo = AppDataSource.getRepository(Coupon);
  const couponCount = await couponRepo.count();
  if (couponCount === 0) {
    console.log("Seeding initial coupons...");
    const coupons = [
      couponRepo.create({
        id: "cp1",
        code: "LIVERPOOL10",
        value: 10.0,
        type: "promocional",
        active: true,
      }),
      couponRepo.create({
        id: "cp2",
        code: "VINYL20",
        value: 20.0,
        type: "promocional",
        active: true,
      }),
    ];
    await couponRepo.save(coupons);
    console.log("Initial coupons seeded successfully.");
  }

  // Seed vinyls do catálogo
  await seedVinyls();

  // Seed analytics data (jan-nov sales history)
  await seedAnalyticsOrders();
}

async function seedAnalyticsOrders() {
  const orderRepo = AppDataSource.getRepository(Order);
  const count = await orderRepo.count();

  if (count > 0) {
    console.log("✓ Orders already exist, skipping analytics seed");
    return;
  }

  console.log("Seeding analytics orders (jan-nov)...");

  const categories = ["Rock", "Jazz", "Pop", "Electronic", "Classical"];
  const baseDate = new Date("2026-01-09");
  const orders: Partial<Order>[] = [];

  // Fictional customers (NOT c1 or c2 - those are reserved for actual users)
  const fictionCustomers = [
    { id: "external-1", name: "Maria Silva" },
    { id: "external-2", name: "Carlos Santos" },
    { id: "external-3", name: "Ana Costa" },
    { id: "external-4", name: "Pedro Oliveira" },
    { id: "external-5", name: "Julia Ferreira" },
  ];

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

        // Pick a random fictional customer (never c1 or c2)
        const randomCustomer = fictionCustomers[Math.floor(Math.random() * fictionCustomers.length)];

        const statuses = ["ENTREGUE", "EM PROCESSAMENTO", "CANCELADO"];
        const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];

        const deliveryDate = new Date(orderDate);
        deliveryDate.setDate(deliveryDate.getDate() + Math.floor(Math.random() * 15) + 5);

        orders.push({
          id: `analytics-${monthOffset}-${catIndex}-${dayOffset}`,
          customerId: randomCustomer.id,
          customerName: randomCustomer.name,
          items: [
            {
              vinylId: `vinyl-${category}`,
              title: `${category} Vinil`,
              artist: `Artista ${category}`,
              category: category,
              price,
              quantity,
            },
          ],
          subtotal,
          freight,
          discount,
          total,
          status: randomStatus as any,
          paymentDetails: "Cartão de Crédito",
          deliveryAddress: {
            logradouro: "Rua Teste",
            numero: `${Math.floor(Math.random() * 1000)}`,
            cep: `${Math.floor(Math.random() * 99999).toString().padStart(5, '0')}-${Math.floor(Math.random() * 999).toString().padStart(3, '0')}`,
            cidade: "São Paulo",
            estado: "SP",
          },
          createdAt: orderDate,
          updatedAt: deliveryDate,
        });
      }
    }
  }

  await orderRepo.save(orders);
  console.log(`✓ ${orders.length} analytics orders seeded (jan-nov)`);
}

