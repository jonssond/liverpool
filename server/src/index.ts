import "dotenv/config";
import express from "express";
import cors from "cors";
import { initializeDatabase } from "./database/data-source.js";
import { customerRouter } from "./routes/customer.routes.js";
import { orderRouter } from "./routes/order.routes.js";
import { analyticsRouter } from "./routes/analytics.routes.js";
import chatRouter from "./routes/chat.routes.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Backend funcionando!" });
});

app.use("/api/customers", customerRouter);
app.use("/api/orders", orderRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/vinyls", chatRouter); // Reutiliza a rota de vinyls do chat.routes.ts

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Erro interno no servidor." });
});

async function startServer() {
  try {
    await initializeDatabase();
    app.listen(PORT, () => {
      console.log(`Server rodando em http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Erro ao iniciar servidor:", error);
    process.exit(1);
  }
}

startServer();