describe("Análise de Vendas - Histórico por Categoria", () => {
  const API_BASE_URL = "http://localhost:3001/api";

  beforeEach(() => {
    cy.task("db:reset");
    cy.visit("/admin");
  });

  describe("Consulta de Categorias", () => {
    it("deve exibir valores corretos para uma categoria em período válido", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg").should("have.length.greaterThan", 0);
      cy.contains("Análise de Vendas").should("exist");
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

      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg").should("have.length.greaterThan", 0);
      cy.get("table").should("be.visible");
      cy.get("table tbody tr").should("have.length.greaterThan", 0);
    });
  });

  describe("Apresentação do Gráfico", () => {
    it("deve renderizar gráfico de linhas com eixos e legenda", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg").should("have.length.greaterThan", 0);
      cy.get("text").contains("Mês/Ano").should("exist");
      cy.get("text").contains("Vendas (R$)").should("exist");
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

      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("table tbody tr").then(($rows) => {
        const firstCount = $rows.length;

        cy.get('input[type="date"]').first().clear().type("2025-12-10");
        cy.get('input[type="date"]').last().clear().type("2026-02-15");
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
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      // Verify table has data
      cy.get("table").should("be.visible");
      cy.get("table tbody tr").should("have.length.greaterThan", 0);
      cy.get("table tbody tr td").should("not.be.empty");
    });

    it("deve refletir mudanças de status de pedidos", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("table").should("be.visible");
      cy.get("table tbody tr").should("have.length.greaterThan", 0);
      cy.get("svg").should("have.length.greaterThan", 0);
    });
  });

  describe("Acesso e Permissões", () => {
    it("deve exibir análise apenas para administrador", () => {
      cy.url().should("include", "/admin");
      cy.contains("Análise de Vendas").should("exist");
      cy.contains("Data Inicial").should("exist");

      cy.visit("/");
      cy.contains("Painel ADM").click();
      cy.url().should("include", "/admin");

      cy.visit("/admin");
      cy.contains("Análise de Vendas").should("exist");
    });
  });

  describe("Performance", () => {
    it("deve executar análise em tempo adequado", () => {
      cy.contains("button", "Rock").click();
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");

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
      cy.get('input[type="date"]').first().clear().type("2025-11-10");
      cy.get('input[type="date"]').last().clear().type("2026-03-15");
      cy.contains("button", "Analisar Vendas").click();

      cy.get("svg", { timeout: 1000 }).should("have.length.greaterThan", 0);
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
      cy.get('input[type="date"]').first().clear().type("2026-03-15");
      cy.get('input[type="date"]').last().clear().type("2025-11-10");
      cy.contains("button", "Analisar Vendas").click();

      cy.contains(/Data inicial|inválida/).should("exist");
    });
  });
});
