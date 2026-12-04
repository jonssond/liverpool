export const ORDER_STATUSES = [
  "EM PROCESSAMENTO",
  "APROVADA",
  "REPROVADA",
  "EM TRANSPORTE",
  "ENTREGUE",
  "CANCELADO",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  "EM PROCESSAMENTO": ["APROVADA", "REPROVADA", "CANCELADO"],
  APROVADA: ["EM TRANSPORTE", "CANCELADO"],
  REPROVADA: [],
  "EM TRANSPORTE": ["ENTREGUE"],
  ENTREGUE: [],
  CANCELADO: [],
};

export const ANALYTICS_ELIGIBLE_STATUSES: readonly OrderStatus[] = [
  "APROVADA",
  "EM TRANSPORTE",
  "ENTREGUE",
];
