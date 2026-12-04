import "reflect-metadata";
import "dotenv/config";
import express from "express";
import cors from "cors";
import { initializeDatabase } from "./database/data-source.js";
import { customerRouter } from "./routes/customer.routes.js";
import { orderRouter } from "./routes/order.routes.js";
import { analyticsRouter } from "./routes/analytics.routes.js";
import chatRouter from "./routes/chat.routes.js";
import { exchangeRouter } from "./routes/exchange.routes.js";
import { vinylRepository } from "./repositories/Vinyl.repository.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Backend funcionando!" });
});

app.use("/api/customers", customerRouter);
app.use("/api/orders", orderRouter);
app.use("/api/exchanges", exchangeRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/chat", chatRouter);

app.get("/api/vinyls", async (req, res) => {
  try {
    const vinyls = await vinylRepository.findAll();
    res.json(vinyls.map(v => ({
      ...v,
      price: typeof v.price === 'string' ? parseFloat(v.price) : v.price,
      year: typeof v.year === 'string' ? parseInt(v.year) : v.year,
      stock: typeof v.stock === 'string' ? parseInt(v.stock) : v.stock,
    })));
  } catch (error) {
    console.error("[Vinyls] Erro:", error);
    res.status(500).json({ error: "Erro ao listar vinis" });
  }
});

app.get("/api/vinyls/:id", async (req, res) => {
  try {
    const vinyl = await vinylRepository.findById(req.params.id);
    if (!vinyl) {
      return res.status(404).json({ error: "Vinil não encontrado" });
    }
    res.json({
      ...vinyl,
      price: typeof vinyl.price === 'string' ? parseFloat(vinyl.price) : vinyl.price,
      year: typeof vinyl.year === 'string' ? parseInt(vinyl.year) : vinyl.year,
      stock: typeof vinyl.stock === 'string' ? parseInt(vinyl.stock) : vinyl.stock,
    });
  } catch (error) {
    console.error("[Vinyls] Erro:", error);
    res.status(500).json({ error: "Erro ao buscar vinil" });
  }
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Erro interno no servidor." });
});

async function startServer() {
  try {
    console.log("🔄 Iniciando conexão com banco de dados...");
    await initializeDatabase();
    app.listen(PORT, () => {
      console.log(`✅ Server rodando em http://localhost:${PORT}`);
    });
  } catch (error: any) {
    console.error("❌ Erro fatal ao iniciar servidor:");
    console.error(error.message || error);
    console.error(error.stack || "");
    process.exit(1);
  }
}

startServer();