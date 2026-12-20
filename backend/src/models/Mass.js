const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Mass = sequelize.define(
  "Mass",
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
    date: {
      type: DataTypes.DATEONLY,
      allowNull: true
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  },
  {
    tableName: "masses",
    timestamps: true,
    indexes: [{ fields: ["date"] }]
  }
);

module.exports = Mass;