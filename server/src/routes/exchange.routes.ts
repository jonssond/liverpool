import { Router } from "express";
import { AppDataSource } from "../database/data-source.js";
import { ExchangeRequest } from "../entities/ExchangeRequest.entity.js";
import { Customer } from "../entities/Customer.entity.js";
import { ExchangeRequestRepository } from "../repositories/ExchangeRequest.repository.js";
import { OrderRepository } from "../repositories/Order.repository.js";
import { CustomerRepository } from "../repositories/Customer.repository.js";
import { ExchangeRequestService } from "../services/ExchangeRequest.service.js";
import { ExchangeRequestController } from "../controllers/ExchangeRequest.controller.js";
import { isAdmin } from "../middlewares/isAdmin.js";

const exchangeRouter = Router();

function getExchangeController(): ExchangeRequestController {
  const exchangeRepo = new ExchangeRequestRepository(
    AppDataSource.getRepository(ExchangeRequest)
  );
  const orderRepo = new OrderRepository();
  const customerRepo = new CustomerRepository(AppDataSource.getRepository(Customer));
  const exchangeService = new ExchangeRequestService(
    exchangeRepo,
    orderRepo,
    customerRepo
  );
  return new ExchangeRequestController(exchangeService);
}

exchangeRouter.get("/", isAdmin, (req, res) =>
  getExchangeController().findAll(req, res)
);
exchangeRouter.get("/customer/:customerId", (req, res) =>
  getExchangeController().findByCustomerId(req, res)
);
exchangeRouter.post("/", (req, res) =>
  getExchangeController().create(req, res)
);
exchangeRouter.patch("/:id/approve", isAdmin, (req, res) =>
  getExchangeController().approve(req, res)
);
exchangeRouter.patch("/:id/deny", isAdmin, (req, res) =>
  getExchangeController().deny(req, res)
);
exchangeRouter.patch("/:id/receive", isAdmin, (req, res) =>
  getExchangeController().receive(req, res)
);

export { exchangeRouter };
