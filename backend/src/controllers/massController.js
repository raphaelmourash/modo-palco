const { z } = require("zod");
const { Mass, MassSong, Song, sequelize } = require("../models");

const idSchema = z.coerce.number().int().positive();

const massSchema = z.object({
  title: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().or(z.literal("")),
  notes: z.string().max(2000).nullable().optional()
});

const itemSchema = z.object({
  songId: z.number().int().positive(),
  moment: z.string().trim().min(1).max(80),
  orderIndex: z.number().int().min(0).optional(),
  customKey: z.string().max(10).nullable().optional(),
  customCapo: z.number().int().min(0).max(12).nullable().optional(),
  slideDurations: z.array(z.number().min(1).max(600)).nullable().optional()
});

const reorderSchema = z.object({
  order: z.array(z.number().int().positive()).min(1)
});

const clean = (d) => ({
  ...d,
  date: d.date || null,
  notes: d.notes || null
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
    const masses = await Mass.findAll({
      order: [["date", "DESC"], ["id", "DESC"]],
      include: [{ model: MassSong, as: "items", attributes: ["id"] }]
    });
    return res.json(
      masses.map((m) => ({
        ...m.toJSON(),
        itemsCount: m.items.length,
        items: undefined
      }))
    );
  } catch (err) {
    return handleError(res, err);
  }
}

async function loadFull(id) {
  return Mass.findByPk(id, {
    include: [{ model: MassSong, as: "items", include: [{ model: Song, as: "song" }] }],
    order: [[{ model: MassSong, as: "items" }, "orderIndex", "ASC"]]
  });
}

async function getById(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const mass = await loadFull(id);
    if (!mass) return res.status(404).json({ error: "Roteiro não encontrado" });
    return res.json(mass);
  } catch (err) {
    return handleError(res, err);
  }
}

async function create(req, res) {
  try {
    const payload = clean(massSchema.parse(req.body));
    const mass = await Mass.create(payload);
    return res.status(201).json(mass);
  } catch (err) {
    return handleError(res, err);
  }
}

async function update(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const mass = await Mass.findByPk(id);
    if (!mass) return res.status(404).json({ error: "Roteiro não encontrado" });
    const payload = clean(massSchema.partial().parse(req.body));
    await mass.update(payload);
    return res.json(mass);
  } catch (err) {
    return handleError(res, err);
  }
}

async function remove(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const mass = await Mass.findByPk(id);
    if (!mass) return res.status(404).json({ error: "Roteiro não encontrado" });
    await sequelize.transaction(async (t) => {
      await MassSong.destroy({ where: { massId: mass.id }, transaction: t });
      await mass.destroy({ transaction: t });
    });
    return res.status(204).send();
  } catch (err) {
    return handleError(res, err);
  }
}

async function duplicate(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const src = await loadFull(id);
    if (!src) return res.status(404).json({ error: "Roteiro não encontrado" });
    const copy = await sequelize.transaction(async (t) => {
      const m = await Mass.create(
        { title: `${src.title} (cópia)`, date: null, notes: src.notes },
        { transaction: t }
      );
      if (src.items.length) {
        await MassSong.bulkCreate(
          src.items.map((i) => ({
            massId: m.id,
            songId: i.songId,
            moment: i.moment,
            orderIndex: i.orderIndex,
            customKey: i.customKey,
            customCapo: i.customCapo,
            slideDurations: i.slideDurations
          })),
          { transaction: t }
        );
      }
      return m;
    });
    return res.status(201).json(copy);
  } catch (err) {
    return handleError(res, err);
  }
}

async function addSong(req, res) {
  try {
    const id = idSchema.parse(req.params.id);
    const mass = await Mass.findByPk(id);
    if (!mass) return res.status(404).json({ error: "Roteiro não encontrado" });
    const data = itemSchema.parse(req.body);
    if (!(await Song.findByPk(data.songId))) {
      return res.status(404).json({ error: "Canto não encontrado" });
    }
    const last = await MassSong.max("orderIndex", { where: { massId: mass.id } });
    const item = await MassSong.create({
      massId: mass.id,
      ...data,
      orderIndex: data.orderIndex ?? (last == null ? 0 : last + 1),
      customKey: data.customKey || null,
      customCapo: data.customCapo ?? null,
      slideDurations: data.slideDurations || null
    });
    return res.status(201).json(item);
  } catch (err) {
    if (err?.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({ error: "Este canto já está neste roteiro" });
    }
    return handleError(res, err);
  }
}

async function updateItem(req, res) {
  try {
    const itemId = idSchema.parse(req.params.itemId);
    const item = await MassSong.findByPk(itemId);
    if (!item) return res.status(404).json({ error: "Item do roteiro não encontrado" });
    const data = itemSchema.omit({ songId: true }).partial().parse(req.body);
    await item.update(data);
    return res.json(item);
  } catch (err) {
    return handleError(res, err);
  }
}

// Mantido por compatibilidade com a versão anterior do front-end
async function updateSlideDurations(req, res) {
  req.body = { slideDurations: req.body.slideDurations };
  return updateItem(req, res);
}

async function removeItem(req, res) {
  try {
    const itemId = idSchema.parse(req.params.itemId);
    const item = await MassSong.findByPk(itemId);
    if (!item) return res.status(404).json({ error: "Item do roteiro não encontrado" });
    const massId = item.massId;
    await sequelize.transaction(async (t) => {
      await item.destroy({ transaction: t });
      const rest = await MassSong.findAll({
        where: { massId },
        order: [["orderIndex", "ASC"]],
        transaction: t
      });
      await Promise.all(rest.map((r, i) => r.update({ orderIndex: i }, { transaction: t })));
    });
    return res.status(204).send();
  } catch (err) {
    return handleError(res, err);
  }
}

async function reorder(req, res) {
  try {
    const massId = idSchema.parse(req.params.id);
    const { order } = reorderSchema.parse(req.body);
    const items = await MassSong.findAll({ where: { massId } });
    const ids = new Set(items.map((i) => i.id));
    if (order.length !== ids.size || !order.every((id) => ids.has(id))) {
      return res.status(400).json({ error: "Lista de itens não corresponde ao roteiro" });
    }
    await sequelize.transaction(async (t) => {
      await Promise.all(
        order.map((id, idx) =>
          MassSong.update({ orderIndex: idx }, { where: { id, massId }, transaction: t })
        )
      );
    });
    return res.json(await loadFull(massId));
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  duplicate,
  addSong,
  updateItem,
  updateSlideDurations,
  removeItem,
  reorder
};