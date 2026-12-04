import { AppDataSource } from "./data-source.js";
import { Coupon } from "../entities/Coupon.entity.js";
import { Order } from "../entities/Order.entity.js";
import { OrderPayment } from "../entities/OrderPayment.entity.js";
import { Customer } from "../entities/Customer.entity.js";
import { v4 as uuidv4 } from "uuid";

export async function setupTestFixtures() {
  if (process.env.NODE_ENV !== "test" && !process.env.ALLOW_TEST_FIXTURES) {
    throw new Error("Test fixtures are only allowed in test environment");
  }

  const couponRepo = AppDataSource.getRepository(Coupon);
  const orderRepo = AppDataSource.getRepository(Order);
  const paymentRepo = AppDataSource.getRepository(OrderPayment);
  const customerRepo = AppDataSource.getRepository(Customer);

  const testCustomerId = "c-test-cy";

  await AppDataSource.transaction(async (manager) => {
    // 1. Ensure test customer exists
    const testCustomer = await manager.getRepository(Customer).findOne({
      where: { id: testCustomerId },
    });

    if (!testCustomer) {
      const newCustomer = manager.getRepository(Customer).create({
        id: testCustomerId,
        name: "Test Customer Cypress",
        email: "test@cypress.com",
        cpf: "111.222.333-44",
        gender: "Outro",
        birthdate: "1990-01-01",
        phone: "(11) 9999-9999",
        active: true,
      });
      await manager.getRepository(Customer).save(newCustomer);
    }

    // 2. Create exchange coupons for test customer
    const exchangeCouponCodes = [
      { code: "TROCA_TESTE_50", value: 50 },
      { code: "TROCA_TESTE_40", value: 40 },
      { code: "TROCA_TESTE_35", value: 35 },
      { code: "TROCA_TESTE_20", value: 20 },
      { code: "TROCA_TESTE_300", value: 300 },
    ];

    for (const couponDef of exchangeCouponCodes) {
      const existing = await manager
        .getRepository(Coupon)
        .findOne({ where: { code: couponDef.code } });

      if (!existing) {
        const coupon = manager.getRepository(Coupon).create({
          id: uuidv4(),
          code: couponDef.code,
          value: couponDef.value,
          type: "troca",
          active: true,
          customerId: testCustomerId,
        });
        await manager.getRepository(Coupon).save(coupon);
      }
    }

    // 3. Create a DELIVERED order with product A (vinyl) in quantity 4
    const orderId = `PED-9999`;
    const existingOrder = await manager.getRepository(Order).findOne({
      where: { id: orderId },
    });

    if (!existingOrder) {
      // Use a real vinyl from the database (we'll use a placeholder)
      const vinylId = "vinyl-test-product-a";

      const order = manager.getRepository(Order).create({
        id: orderId,
        customerId: testCustomerId,
        customerName: "Test Customer Cypress",
        items: [
          {
            vinylId: vinylId,
            title: "Test Vinyl - Product A",
            artist: "Test Artist",
            category: "Rock",
            price: 50,
            quantity: 4,
          },
        ],
        subtotal: 200,
        freight: 25,
        discount: 0,
        total: 225,
        status: "ENTREGUE" as const,
        paymentDetails: "Cartão de Crédito",
        deliveryAddress: {
          logradouro: "Rua Test",
          numero: "123",
          cep: "12345-678",
          cidade: "São Paulo",
          estado: "SP",
        },
        createdAt: new Date("2026-01-15"),
        updatedAt: new Date("2026-01-15"),
      });

      await manager.getRepository(Order).save(order);

      // Create payment record
      const payment = manager.getRepository(OrderPayment).create({
        id: uuidv4(),
        orderId: orderId,
        type: "CARTAO",
        cardId: "card-test",
        last4: "4321",
        brand: "Visa",
        amount: 225,
      });
      await manager.getRepository(OrderPayment).save(payment);
    }
  });

  return { customerId: testCustomerId, orderId: "PED-9999" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  AppDataSource.initialize()
    .then(async () => {
      await setupTestFixtures();
      console.log("Test fixtures initialized");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Error initializing test fixtures:", error);
      process.exit(1);
    });
}
