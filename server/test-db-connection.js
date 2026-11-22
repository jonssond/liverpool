import pg from "pg";

const client = new pg.Client({
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: "postgres",
  database: "liverpool",
});

console.log("🔄 Testando conexão ao PostgreSQL...");
console.log("Host:", client.host);
console.log("User:", client.user);
console.log("Database:", client.database);

client
  .connect()
  .then(() => {
    console.log("✅ Conexão bem-sucedida!");
    return client.query("SELECT 1");
  })
  .then((result) => {
    console.log("✅ Query executada:", result.rows);
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ Erro:", err.message);
    console.error("Código:", err.code);
    process.exit(1);
  });
