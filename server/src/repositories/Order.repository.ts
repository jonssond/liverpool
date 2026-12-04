import { AppDataSource } from "../database/data-source.js";
import { Order } from "../entities/Order.entity.js";
import type { OrderStatus } from "../constants/order-status.js";

export class OrderRepository {
  private repository = AppDataSource.getRepository(Order);

  async findAll(): Promise<Order[]> {
    return this.repository.find({
      relations: ["payments"],
      order: { createdAt: "DESC" },
    });
  }

  async findByCustomerId(customerId: string): Promise<Order[]> {
    return this.repository.find({
      where: { customerId },
      relations: ["payments"],
      order: { createdAt: "DESC" },
    });
  }

  async findByCustomerAndStatus(
    customerId: string,
    status: OrderStatus
  ): Promise<Order[]> {
    return this.repository.find({
      where: { customerId, status },
      relations: ["payments"],
      order: { createdAt: "DESC" },
    });
  }

  async findById(id: string): Promise<Order | null> {
    return this.repository.findOne({
      where: { id },
      relations: ["payments"],
    });
  }

  async create(orderData: Partial<Order>): Promise<Order> {
    const order = this.repository.create(orderData);
    return this.repository.save(order);
  }

  async save(order: Order): Promise<Order> {
    return this.repository.save(order);
  }
}

export const orderRepository = new OrderRepository();
