import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

export const EXCHANGE_STATUSES = [
  "TROCA SOLICITADA",
  "TROCA ACEITA",
  "TROCA NEGADA",
  "TROCA PROCESSADA",
] as const;

export type ExchangeStatus = (typeof EXCHANGE_STATUSES)[number];

export interface ExchangeItem {
  vinylId: string;
  title: string;
  quantity: number;
  unitPrice: number;
}

@Entity("exchange_requests")
export class ExchangeRequest {
  @PrimaryColumn({ type: "varchar", length: 100 })
  id: string;

  @Column({ type: "varchar", length: 100 })
  orderId: string;

  @Column({ type: "varchar", length: 100 })
  customerId: string;

  @Column({ type: "varchar", length: 150 })
  customerName: string;

  @Column({ type: "varchar", length: 50, default: "TROCA SOLICITADA" })
  status: ExchangeStatus;

  @Column({ type: "text" })
  reason: string;

  @Column({ type: "jsonb" })
  items: ExchangeItem[];

  @Column({ type: "decimal", precision: 10, scale: 2 })
  totalValue: number;

  @Column({ type: "varchar", length: 100, nullable: true })
  generatedCouponCode?: string | null;

  @CreateDateColumn({ type: "timestamp" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updatedAt: Date;
}
