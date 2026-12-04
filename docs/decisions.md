# Decisões de Arquitetura e Regras de Negócio — Liverpool Discos

Este documento registra as decisões tomadas para resolver ambiguidades de negócio e garantir aderência ao roteiro de avaliação da disciplina LES.

---

## Item 1 — Fluxo de Troca / Devolução

1. **Nomes dos Status de Troca:**
   - `docs/requirements.md` descreve os status em inglês (`EXCHANGE REQUESTED`, `EXCHANGED`, `EXCHANGE DENIED`), enquanto a interface do usuário já utilizava os termos em português.
   - **Decisão:** Adotar os nomes oficiais em português na entidade `ExchangeRequest` e na UI:
     - `TROCA SOLICITADA`
     - `TROCA ACEITA`
     - `TROCA NEGADA`
     - `TROCA PROCESSADA`
2. **Fluxo Simplificado e Obrigatório:**
   - Removidos os estados intermediários obrigatórios `ITEM ENVIADO` e `ITEM RECEBIDO`.
   - Caminho obrigatório: `TROCA SOLICITADA` → (Admin aprova) → `TROCA ACEITA` → (Admin registra recebimento) → `TROCA PROCESSADA` (gera cupom de troca proporcional e devolve estoque ao catálogo em transação atômica).
   - Alternativa de recusa: `TROCA SOLICITADA` → (Admin nega) → `TROCA NEGADA`.
3. **Valor do Cupom de Troca:**
   - O cupom gerado ao registrar o recebimento possui `type: "troca"`, vinculado ao `customerId` do cliente, com valor exato igual à soma de `unitPrice × quantity` dos itens devolvidos (excluindo frete e não utilizando o total integral do pedido).
