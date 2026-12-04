import { Repository } from "typeorm";
import { ExchangeRequest, ExchangeStatus } from "../entities/ExchangeRequest.entity.js";

export class ExchangeRequestRepository {
  constructor(private readonly ormRepo: Repository<ExchangeRequest>) {}

  async findAll(status?: ExchangeStatus): Promise<ExchangeRequest[]> {
    if (status) {
      return this.ormRepo.find({
        where: { status },
        order: { createdAt: "DESC" },
      });
    }
    return this.ormRepo.find({
      order: { createdAt: "DESC" },
    });
  }

  async findByCustomerId(customerId: string): Promise<ExchangeRequest[]> {
    return this.ormRepo.find({
      where: { customerId },
      order: { createdAt: "DESC" },
    });
  }

  async findByOrderId(orderId: string): Promise<ExchangeRequest[]> {
    return this.ormRepo.find({
      where: { orderId },
      order: { createdAt: "ASC" },
    });
  }

  async findById(id: string): Promise<ExchangeRequest | null> {
    return this.ormRepo.findOne({ where: { id } });
  }

  async create(data: Partial<ExchangeRequest>): Promise<ExchangeRequest> {
    const entity = this.ormRepo.create(data);
    return this.ormRepo.save(entity);
  }

  async save(exchange: ExchangeRequest): Promise<ExchangeRequest> {
    return this.ormRepo.save(exchange);
  }
}
