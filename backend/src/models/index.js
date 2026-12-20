const sequelize = require("../config/database");
const Song = require("./Song");
const Mass = require("./Mass");
const MassSong = require("./MassSong");

Mass.belongsToMany(Song, {
  through: MassSong,
  foreignKey: "massId",
  otherKey: "songId",
  as: "songs"
});

Song.belongsToMany(Mass, {
  through: MassSong,
  foreignKey: "songId",
  otherKey: "massId",
  as: "masses"
});

Mass.hasMany(MassSong, {
  foreignKey: "massId",
  as: "items",
  onDelete: "CASCADE",
  hooks: true
});

MassSong.belongsTo(Mass, {
  foreignKey: "massId",
  as: "mass"
});

MassSong.belongsTo(Song, {
  foreignKey: "songId",
  as: "song"
});

module.exports = {
  sequelize,
  Song,
  Mass,
  MassSong
};