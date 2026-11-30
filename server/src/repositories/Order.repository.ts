import { AppDataSource } from "../database/data-source.js";
import { Order } from "../entities/Order.entity.js";

export class OrderRepository {
  private repository = AppDataSource.getRepository(Order);

  async findAll(): Promise<Order[]> {
    return this.repository.find({
      order: { createdAt: "DESC" },
    });
  }

  async findByCustomerId(customerId: string): Promise<Order[]> {
    return this.repository.find({
      where: { customerId },
      order: { createdAt: "DESC" },
    });
  }

  async findByCustomerAndStatus(
    customerId: string,
    status: "EM PROCESSAMENTO" | "APROVADA" | "REPROVADA" | "EM TRANSPORTE" | "ENTREGUE" | "CANCELADO"
  ): Promise<Order[]> {
    return this.repository.find({
      where: { customerId, status },
      order: { createdAt: "DESC" },
    });
  }

  async findById(id: string): Promise<Order | null> {
    return this.repository.findOne({
      where: { id },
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
