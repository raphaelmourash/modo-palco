const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { sequelize } = require("./models");
const routes = require("./routes");

const app = express();
app.set("trust proxy", 1);

const origins = (process.env.CORS_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true, allowedHeaders: ["Content-Type", "x-api-key"] }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (req, res) => res.json({ ok: true, service: "modo-palco-api" }));
app.use("/api", routes);

app.use((err, req, res, next) => {
  if (err.name === "ZodError") {
    const msg = err.issues.map((i) => `${i.path.join(".") || "corpo"}: ${i.message}`).join("; ");
    return res.status(400).json({ error: "Dados inválidos", message: msg, details: err.issues });
  }
  console.error(err);
  res.status(500).json({ error: "Erro interno do servidor" });
});

const PORT = Number(process.env.PORT) || 3001;

async function start() {
  try {
    await sequelize.authenticate();
    // alter:true cria colunas novas (artist, source). Depois de estabilizar, use DB_ALTER=false e migrations.
    await sequelize.sync({ alter: sequelize.getDialect() === "postgres" && process.env.DB_ALTER !== "false" });
    app.listen(PORT, () => console.log(`Modo Palco API rodando em http://localhost:${PORT}`));
  } catch (err) {
    console.error("Falha ao iniciar o servidor:", err.message);
    process.exit(1);
  }
}

if (require.main === module) start();
module.exports = app;
