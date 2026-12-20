const { Sequelize } = require("sequelize");
require("dotenv").config();

const url = process.env.DATABASE_URL;

// Produção: Postgres (SSL ligado por padrão; DATABASE_SSL=false desliga, útil para banco local).
// Desenvolvimento sem DATABASE_URL: SQLite em arquivo, sem precisar instalar nada.
const sequelize = url
  ? new Sequelize(url, {
      dialect: "postgres",
      logging: false,
      dialectOptions:
        process.env.DATABASE_SSL === "false"
          ? {}
          : { ssl: { require: true, rejectUnauthorized: false } }
    })
  : new Sequelize({
      dialect: "sqlite",
      storage: process.env.SQLITE_PATH || "./dev.sqlite",
      logging: false
    });

module.exports = sequelize;
