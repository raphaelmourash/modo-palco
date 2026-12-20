const { Sequelize } = require("sequelize");
require("dotenv").config();

const rawUrl = process.env.DATABASE_URL;
const sslDisabled = process.env.DATABASE_SSL === "false";

function normalizePostgresUrl(connectionString) {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode");
    const hasLibpqCompat = parsed.searchParams.has("uselibpqcompat");

    if (
      !sslDisabled &&
      !hasLibpqCompat &&
      sslMode &&
      ["prefer", "require", "verify-ca"].includes(sslMode)
    ) {
      parsed.searchParams.set("sslmode", "verify-full");
    }

    return parsed.toString();
  } catch {
    return connectionString;
  }
}

const isPostgres = Boolean(rawUrl);
const connectionUrl = isPostgres ? normalizePostgresUrl(rawUrl) : null;

// Producao: Postgres (SSL ligado por padrao; DATABASE_SSL=false desliga para banco local).
// Desenvolvimento sem DATABASE_URL: SQLite em arquivo.
const sequelize = isPostgres
  ? new Sequelize(connectionUrl, {
      dialect: "postgres",
      logging: false,
      dialectOptions: sslDisabled
        ? {}
        : {
            ssl: {
              require: true,
              rejectUnauthorized: false,
            },
          },
    })
  : new Sequelize({
      dialect: "sqlite",
      storage: process.env.SQLITE_PATH || "./dev.sqlite",
      logging: false,
    });

module.exports = sequelize;