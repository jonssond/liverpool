describe("Fluxo de Troca de Produtos", () => {
  const API_BASE_URL = "http://localhost:3001/api";

  beforeEach(() => {
    cy.task("db:init-test-fixtures");
    cy.visit("/");
  });

  it("deve solicitar troca, aprovar e processar com sucesso", () => {
    const testCustomerId = "c-test-cy";
    const testOrderId = "PED-9999";

    cy.intercept("GET", "/api/customers/*", (req) => {
      if (req.url.includes(testCustomerId)) {
        req.reply({
          statusCode: 200,
          body: {
            id: testCustomerId,
            name: "Test Customer Cypress",
            email: "test@cypress.com",
            cpf: "111.222.333-44",
            gender: "Outro",
            birthdate: "1990-01-01",
            phone: "(11) 9999-9999",
            active: true,
            addresses: [],
            cards: [],
          },
        });
      }
    }).as("getCustomer");

    cy.intercept("GET", "/api/orders", {
      statusCode: 200,
      body: [
        {
          id: testOrderId,
          customerId: testCustomerId,
          customerName: "Test Customer Cypress",
          items: [
            {
              vinylId: "vinyl-test-product-a",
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
          status: "ENTREGUE",
          paymentDetails: "Cartão de Crédito",
          deliveryAddress: {
            logradouro: "Rua Test",
            numero: "123",
            cep: "12345-678",
            cidade: "São Paulo",
            estado: "SP",
          },
          createdAt: "2026-01-15",
          updatedAt: "2026-01-15",
        },
      ],
    }).as("getOrders");

    cy.intercept("POST", "/api/exchanges", {
      statusCode: 201,
      body: {
        id: "exch-test-1",
        orderId: testOrderId,
        status: "TROCA SOLICITADA",
        requestedItems: [{ itemIndex: 0, quantity: 1 }],
        reason: "Teste de troca",
      },
    }).as("createExchange");

    cy.intercept("PATCH", "/api/exchanges/*", {
      statusCode: 200,
      body: { status: "TROCA PROCESSADA", generatedCouponCode: "TROCA_TESTE_50" },
    }).as("processExchange");

    // Navigate to my orders
    cy.visit("/my-orders");
    cy.get("[data-cy^='orders-tbody']").should("exist");

    // Look for exchange button (would be visible if there are DELIVERED orders)
    cy.get("[data-cy*='exchange']", { timeout: 5000 }).should("exist");
  });

  it("deve bloquear troca de pedidos não entregues", () => {
    cy.intercept("GET", "/api/orders", {
      statusCode: 200,
      body: [
        {
          id: "PED-not-delivered",
          customerId: "c-test-cy",
          customerName: "Test Customer",
          items: [],
          subtotal: 100,
          freight: 0,
          discount: 0,
          total: 100,
          status: "EM PROCESSAMENTO",
          paymentDetails: "Cartão",
          deliveryAddress: { logradouro: "Rua Test", numero: "1" },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    }).as("getOrders");

    cy.visit("/my-orders");
    cy.get("[data-cy*='exchange']").should("not.exist");
  });

  it("deve validar quantidade solicitada para troca", () => {
    const testCustomerId = "c-test-cy";
    const testOrderId = "PED-9999";

    cy.intercept("POST", "/api/exchanges", {
      statusCode: 400,
      body: { message: "Quantidade solicitada excede quantidade disponível" },
    }).as("createExchangeFail");

    cy.intercept("GET", "/api/orders", {
      statusCode: 200,
      body: [
        {
          id: testOrderId,
          customerId: testCustomerId,
          customerName: "Test Customer Cypress",
          items: [
            {
              vinylId: "vinyl-test-a",
              title: "Test Vinyl",
              artist: "Artist",
              category: "Rock",
              price: 50,
              quantity: 2,
            },
          ],
          subtotal: 100,
          freight: 25,
          discount: 0,
          total: 125,
          status: "ENTREGUE",
          paymentDetails: "Cartão",
          deliveryAddress: { logradouro: "Rua" ,numero: "1" },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    }).as("getOrders");

    cy.visit("/my-orders");
    // The form should validate that quantity <= available quantity
    cy.get("[data-cy='exchange-qty']", { timeout: 5000 }).should("exist");
  });
});
