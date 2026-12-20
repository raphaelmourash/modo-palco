const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const JSON_TYPE = sequelize.getDialect() === "postgres" ? DataTypes.JSONB : DataTypes.JSON;

const Song = sequelize.define(
  "Song",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    artist: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    defaultKey: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "C"
    },
    defaultCapo: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    bpm: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    source: {
      type: DataTypes.STRING(30),
      allowNull: true,
      defaultValue: "manual"
    },
    slides: {
      type: JSON_TYPE,
      allowNull: false,
      defaultValue: []
    }
  },
  {
    tableName: "songs",
    timestamps: true
  }
);

module.exports = Song;