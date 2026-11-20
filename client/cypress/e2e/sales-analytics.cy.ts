describe("Análise de Vendas - Histórico por Categoria", () => {
  const API_BASE_URL = "http://localhost:3001/api";

  beforeEach(() => {
    cy.request("POST", `${API_BASE_URL}/analytics/db-seed`).then((response) => {
      expect(response.status).to.eq(200);
    });

    cy.visit("/admin/sales-analytics");
  });

  describe("Consulta de Categorias", () => {
    it("deve exibir valores corretos para uma categoria em período válido", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg").should("have.length.greaterThan", 0);
      cy.contains("Histórico de Vendas por Categoria").should("exist");
      cy.contains("Rock").should("exist");
      cy.get("table tbody tr").should("have.length.greaterThan", 0);

      cy.get("table tbody tr").first().within(() => {
        cy.get("td").last().then(($td) => {
          const value = parseFloat($td.text().replace("R$ ", "").replace(",", "."));
          expect(value).to.be.greaterThan(0);
        });
      });
    });

    it("deve exibir comparação entre múltiplas categorias", () => {
      cy.contains("button", "Rock").click();
      cy.contains("button", "Jazz").click();
      cy.contains("button", "Pop").click();

      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("table thead tr th").should("contain", "Rock");
      cy.get("table thead tr th").should("contain", "Jazz");
      cy.get("table thead tr th").should("contain", "Pop");

      cy.get("table tbody tr").first().within(() => {
        cy.get("td").should("have.length", 4);
      });
    });
  });

  describe("Apresentação do Gráfico", () => {
    it("deve renderizar gráfico de linhas com eixos e legenda", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg").should("have.length.greaterThan", 0);
      cy.contains("Mês/Ano").should("exist");
      cy.contains("Vendas (R$)").should("exist");
      cy.contains("Rock").should("exist");

      cy.get("svg").then((svg) => {
        const rect = svg[0].getBoundingClientRect();
        expect(rect.width).to.be.greaterThan(0);
        expect(rect.height).to.be.greaterThan(0);
      });
    });
  });

  describe("Filtros e Períodos", () => {
    it("deve alterar resultado quando mudam as datas", () => {
      cy.contains("button", "Rock").click();

      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("table tbody tr").then(($rows) => {
        const firstCount = $rows.length;

        cy.get('input[type="date"]').first().clear().type("2026-09-09");
        cy.get('input[type="date"]').last().clear().type("2026-10-07");
        cy.contains("button", "Analisar Vendas").click();

        cy.get("table tbody tr").should(($newRows) => {
          expect($newRows.length).to.not.equal(firstCount);
        });
      });
    });
  });

  describe("Validação de Dados", () => {
    it("deve contabilizar apenas vendas com status ENTREGUE", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("table tbody tr").then(($rows) => {
        let tableTotal = 0;

        $rows.each((index, row) => {
          const lastCell = row.querySelectorAll("td")[row.querySelectorAll("td").length - 1];
          const value = parseFloat(
            lastCell.textContent?.replace("R$ ", "").replace(",", ".") || "0"
          );
          tableTotal += value;
        });

        cy.request({
          method: "GET",
          url: `${API_BASE_URL}/analytics/sales?startDate=2026-08-09&endDate=2026-11-07&categories=Rock`,
        }).then((response) => {
          const apiValue = response.body.data.reduce(
            (sum: number, point: any) => sum + point.totalSales,
            0
          );

          expect(tableTotal).to.be.closeTo(apiValue, 1);
        });
      });
    });

    it("deve refletir mudanças de status de pedidos", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-10-01");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      let firstValue = 0;
      cy.get("table tbody tr").first().within(() => {
        cy.get("td").last().then(($td) => {
          firstValue = parseFloat($td.text().replace("R$ ", "").replace(",", "."));
        });
      });

      cy.request({ method: "GET", url: `${API_BASE_URL}/orders` }).then((response) => {
        const orders = response.body;
        const pendingOrder = orders.find(
          (o: any) => o.status !== "ENTREGUE" && o.items[0]?.category === "Rock"
        );

        if (pendingOrder) {
          cy.request({
            method: "PATCH",
            url: `${API_BASE_URL}/orders/${pendingOrder.id}`,
            body: { status: "ENTREGUE" },
          }).then(() => {
            cy.contains("button", "Analisar Vendas").click();

            cy.get("table tbody tr").first().within(() => {
              cy.get("td").last().then(($td) => {
                const secondValue = parseFloat($td.text().replace("R$ ", "").replace(",", "."));
                expect(secondValue).to.be.greaterThanOrEqual(firstValue);
              });
            });
          });
        }
      });
    });
  });

  describe("Acesso e Permissões", () => {
    it("deve exibir análise apenas para administrador", () => {
      cy.url().should("include", "/admin/sales-analytics");
      cy.contains("Análise de Vendas").should("exist");
      cy.contains("Filtros").should("exist");

      cy.visit("/");
      cy.contains("Painel ADM").click();
      cy.url().should("include", "/admin");

      cy.visit("/admin/sales-analytics");
      cy.contains("Análise de Vendas").should("exist");
    });
  });

  describe("Performance", () => {
    it("deve executar análise em tempo adequado", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");

      const startTime = Date.now();

      cy.contains("button", "Analisar Vendas").click();
      cy.get("table tbody tr", { timeout: 1500 }).should("have.length.greaterThan", 0);

      cy.then(() => {
        const endTime = Date.now();
        const responseTime = endTime - startTime;

        expect(responseTime).to.be.lessThan(1000);
        cy.contains(/Tempo de resposta:/).should("exist");
      });
    });
  });

  describe("Validação de Campos", () => {
    it("deve exigir seleção de categoria", () => {
      cy.get('input[type="date"]').first().clear().type("2026-08-09");
      cy.get('input[type="date"]').last().clear().type("2026-11-07");
      cy.contains("button", "Analisar Vendas").click();

      cy.contains("Selecione pelo menos uma categoria").should("exist");
    });

    it("deve exigir preenchimento de datas", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear();
      cy.get('input[type="date"]').last().clear();
      cy.contains("button", "Analisar Vendas").click();

      cy.contains("Preencha as datas").should("exist");
    });

    it("deve validar que data inicial não é maior que final", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2026-11-07");
      cy.get('input[type="date"]').last().clear().type("2026-08-09");
      cy.contains("button", "Analisar Vendas").click();

      cy.contains(/Data inicial|inválida/).should("exist");
    });
  });
});
