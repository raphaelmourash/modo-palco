const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const JSON_TYPE = sequelize.getDialect() === "postgres" ? DataTypes.JSONB : DataTypes.JSON;

const MassSong = sequelize.define(
  "MassSong",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    massId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "masses",
        key: "id"
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE"
    },
    songId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "songs",
        key: "id"
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE"
    },
    moment: {
      type: DataTypes.STRING(80),
      allowNull: false
    },
    orderIndex: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    customKey: {
      type: DataTypes.STRING(10),
      allowNull: true
    },
    customCapo: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    slideDurations: {
      type: JSON_TYPE,
      allowNull: true
    }
  },
  {
    tableName: "mass_songs",
    timestamps: false,
    indexes: [{ fields: ["massId", "orderIndex"] }, { fields: ["songId"] }]
  }
);

module.exports = MassSong;