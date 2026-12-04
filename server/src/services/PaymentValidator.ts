export const MIN_CARD_AMOUNT = 10;

export interface CardPaymentInput {
  id?: string;
  number: string;
  name: string;
  brand: string;
  cvv?: string;
  amount: number;
}

export interface CardValidationResult {
  totalCardsPaid: number;
  cardDescriptions: string[];
}

export class PaymentValidator {
  static validateCardPayments(
    remainingToPay: number,
    cards: CardPaymentInput[] | undefined
  ): CardValidationResult {
    const normalizedRemaining = parseFloat(Number(remainingToPay).toFixed(2));
    let totalCardsPaid = 0;
    const cardDescriptions: string[] = [];

    if (normalizedRemaining > 0) {
      if (!cards || cards.length === 0) {
        throw new Error(
          `Resta R$ ${normalizedRemaining.toFixed(2)} a pagar. Selecione ou informe um cartão de crédito.`
        );
      }

      // Única exceção permitida: após abater os cupons, o saldo restante total é < R$ 10,00 e pago por um único cartão.
      const isSingleCardInevitableRemainder =
        normalizedRemaining < MIN_CARD_AMOUNT && cards.length === 1;

      cards.forEach((card, index) => {
        const amt = parseFloat(Number(card.amount).toFixed(2));
        if (Number.isNaN(amt) || amt <= 0) {
          throw new Error(`O valor informado no cartão ${index + 1} deve ser positivo.`);
        }

        if (!isSingleCardInevitableRemainder && amt < MIN_CARD_AMOUNT) {
          throw new Error(
            `RN0034: O valor mínimo por cartão de crédito é R$ 10,00 (cartão ${index + 1} informado: R$ ${amt.toFixed(2).replace(".", ",")}).`
          );
        }

        totalCardsPaid += amt;
        cardDescriptions.push(`${card.brand || "Cartão"} (R$ ${amt.toFixed(2)})`);
      });

      totalCardsPaid = parseFloat(totalCardsPaid.toFixed(2));
      if (Math.abs(totalCardsPaid - normalizedRemaining) > 0.05) {
        throw new Error(
          `O total nos cartões (R$ ${totalCardsPaid.toFixed(2)}) não confere com o restante a pagar (R$ ${normalizedRemaining.toFixed(2)}).`
        );
      }
    } else if (cards && cards.some((c) => Number(c.amount) > 0)) {
      throw new Error(
        "A compra já foi quitada integralmente por cupons. Remova os pagamentos com cartão."
      );
    }

    return { totalCardsPaid, cardDescriptions };
  }
}
