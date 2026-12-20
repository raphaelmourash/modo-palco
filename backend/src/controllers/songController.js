const { Op, fn, col, where } = require("sequelize");
const { z } = require("zod");
const { MassSong, Song, sequelize } = require("../models");

const idSchema = z.coerce.number().int().positive();

const songSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).nullable().optional(),
  defaultKey: z.string().trim().min(1).max(10).default("C"),
  defaultCapo: z.number().int().min(0).max(12).default(0),
  bpm: z.number().int().positive().max(400).nullable().optional(),
  source: z.string().max(30).nullable().optional(),
  slides: z.array(z.string()).min(1).max(80)
});

function handleError(res, err) {
  if (err?.name === "ZodError") {
    return res.status(400).json({ error: "Dados inválidos", details: err.issues });
  }
  console.error(err);
  return res.status(500).json({ error: "Erro interno do servidor" });
}

async function list(req, res) {
  try {
    const q = String(req.query.q || "").trim().toLowerCase();
    const filter = q
      ? {
          [Op.or]: [
            where(fn("lower", col("title")), { [Op.like]: `%${q}%` }),
            where(fn("lower", col("artist")), { [Op.like]: `%${q}%` })
          ]
        }
      : undefined;
    const songs = await Song.findAll({ where: filter, order: [["title", "ASC"]] });
    return res.json(songs);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getById(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const song = await Song.findByPk(id);
    if (!song) return res.status(404).json({ error: "Canto não encontrado" });
    return res.json(song);
  } catch (err) {
    return handleError(res, err);
  }
}

async function create(req, res) {
  try {
    const payload = songSchema.parse(req.body);
    const song = await Song.create(payload);
    return res.status(201).json(song);
  } catch (err) {
    return handleError(res, err);
  }
}

async function update(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const song = await Song.findByPk(id);
    if (!song) return res.status(404).json({ error: "Canto não encontrado" });
    const payload = songSchema.partial().parse(req.body);
    await song.update(payload);
    return res.json(song);
  } catch (err) {
    return handleError(res, err);
  }
}

async function remove(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const song = await Song.findByPk(id);
    if (!song) return res.status(404).json({ error: "Canto não encontrado" });
    const used = await MassSong.count({ where: { songId: song.id } });
    if (used > 0 && req.query.force !== "true") {
      return res.status(409).json({
        error: `Este canto está em ${used} roteiro(s).`,
        usedIn: used
      });
    }
    await sequelize.transaction(async (t) => {
      await MassSong.destroy({ where: { songId: song.id }, transaction: t });
      await song.destroy({ transaction: t });
    });
    return res.status(204).send();
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { list, getById, create, update, remove };