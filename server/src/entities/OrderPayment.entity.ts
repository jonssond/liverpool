import {
  Entity,
  PrimaryColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from "typeorm";
import { Order } from "./Order.entity.js";

export type OrderPaymentType = "CARTAO" | "CUPOM";

@Entity("order_payments")
export class OrderPayment {
  @PrimaryColumn({ type: "varchar", length: 100 })
  id: string;

  @Column({ type: "varchar", length: 100 })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.payments, { onDelete: "CASCADE" })
  @JoinColumn({ name: "orderId" })
  order?: Order;

  @Column({ type: "varchar", length: 20 })
  type: OrderPaymentType;

  @Column({ type: "varchar", length: 100, nullable: true })
  cardId?: string | null;

  @Column({ type: "varchar", length: 4, nullable: true })
  last4?: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  brand?: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  couponCode?: string | null;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  amount: number;

  @CreateDateColumn({ type: "timestamp" })
  createdAt: Date;
}
