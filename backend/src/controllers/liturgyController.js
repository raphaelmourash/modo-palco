const { z } = require("zod");
const { Mass, MassSong, Song } = require("../models");

const contextQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  massType: z.enum(["day", "vigil", "night"]).default("day"),
  locale: z.string().trim().min(2).default("pt-BR"),
  occasion: z.string().trim().nullable().optional()
});

const suggestionBodySchema = z.object({
  slotId: z.string().trim().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  massType: z.enum(["day", "vigil", "night"]).default("day"),
  seasonId: z.enum(["advent", "christmas", "lent", "easter", "ordinary"]).optional(),
  celebrationId: z.string().nullable().optional(),
  usedSongIds: z.array(z.number().int().positive()).optional(),
  limit: z.number().int().min(1).max(30).default(12)
});

const SLOT_DEFINITIONS = [
  { id: "entrada", section: "ritos-iniciais", order: 1, label: "Entrada", kind: "song", required: true },
  { id: "ato-penitencial", section: "ritos-iniciais", order: 2, label: "Ato Penitencial", kind: "ordinary", required: true },
  { id: "gloria", section: "ritos-iniciais", order: 3, label: "Glória", kind: "ordinary", required: true },
  { id: "salmo", section: "liturgia-palavra", order: 4, label: "Salmo Responsorial", kind: "proper", source: "psalm", required: true },
  { id: "aclamacao", section: "liturgia-palavra", order: 5, label: "Aclamação ao Evangelho", kind: "proper", source: "acclamation", required: true },
  { id: "oferendas", section: "liturgia-eucaristica", order: 6, label: "Oferendas", kind: "song", required: true },
  { id: "santo", section: "liturgia-eucaristica", order: 7, label: "Santo", kind: "ordinary", required: true },
  { id: "cordeiro", section: "liturgia-eucaristica", order: 8, label: "Cordeiro de Deus", kind: "ordinary", required: true },
  { id: "comunhao", section: "liturgia-eucaristica", order: 9, label: "Comunhão", kind: "song", required: true },
  { id: "final", section: "ritos-finais", order: 10, label: "Final", kind: "song", required: false }
];

const WEEKDAYS_PT = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado"
];

function inferSeasonFromDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = WEEKDAYS_PT[dt.getUTCDay()];

  if (m === 12 && d >= 25) {
    return {
      weekday,
      season: { id: "christmas", name: "Tempo do Natal", color: "branco", colorHex: "#FFFFFF" },
      celebration:
        m === 12 && d === 25
          ? {
              id: "natal-do-senhor",
              name: "Natal do Senhor",
              degree: "solenidade",
              precedence: 1,
              isHolyDay: true,
              isSunday: dt.getUTCDay() === 0
            }
          : null,
      flags: { gloria: true, credo: dt.getUTCDay() === 0 || d === 25, alleluia: true }
    };
  }

  if (m === 1 && d <= 10) {
    return {
      weekday,
      season: { id: "christmas", name: "Tempo do Natal", color: "branco", colorHex: "#FFFFFF" },
      celebration: null,
      flags: { gloria: true, credo: dt.getUTCDay() === 0, alleluia: true }
    };
  }

  if (m === 12 && d < 25) {
    return {
      weekday,
      season: { id: "advent", name: "Tempo do Advento", color: "roxo", colorHex: "#7E22CE" },
      celebration: null,
      flags: { gloria: false, credo: dt.getUTCDay() === 0, alleluia: true }
    };
  }

  return {
    weekday,
    season: { id: "ordinary", name: "Tempo Comum", color: "verde", colorHex: "#16A34A" },
    celebration: null,
    flags: { gloria: dt.getUTCDay() === 0, credo: dt.getUTCDay() === 0, alleluia: true }
  };
}

function normalizeMoment(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function scoreSongForSlot(song, slotId, seasonId, usedSongIds) {
  const moments = Array.isArray(song.moments) ? song.moments.map(normalizeMoment) : [];
  const seasons = Array.isArray(song.seasons) ? song.seasons.map(String) : [];
  const hasChordPro = Array.isArray(song.slides) && song.slides.some((s) => String(s).includes("["));

  let score = 40;
  const reasons = [];
  const excludedReasons = [];

  if (moments.includes(normalizeMoment(slotId))) {
    score += 30;
    reasons.push(`Compatível com ${slotId}`);
  } else {
    excludedReasons.push("Sem tag explícita para este momento");
  }

  if (seasons.includes(seasonId)) {
    score += 20;
    reasons.push(`Alinhada ao tempo litúrgico (${seasonId})`);
  } else if (seasons.length > 0) {
    score -= 10;
    excludedReasons.push("Tempo litúrgico diferente do dia");
  }

  if (hasChordPro) {
    score += 10;
    reasons.push("Possui cifra/marcação em slides");
  }

  if (usedSongIds.includes(song.id)) {
    score -= 35;
    excludedReasons.push("Já utilizada nesta celebração");
  }

  return {
    musicId: String(song.id),
    title: song.title,
    score: Math.max(0, Math.min(100, score)),
    hasChordPro,
    key: song.defaultKey || null,
    bpm: song.bpm || null,
    reasons,
    excludedReasons
  };
}

async function getContext(req, res) {
  try {
    const query = contextQuerySchema.parse(req.query);
    const inferred = inferSeasonFromDate(query.date);

    const mass = await Mass.findOne({
      where: { date: query.date },
      include: [{ model: MassSong, as: "items", include: [{ model: Song, as: "song" }] }],
      order: [[{ model: MassSong, as: "items" }, "orderIndex", "ASC"]]
    });

    const itemsByMoment = new Map();
    for (const item of mass?.items || []) {
      const key = normalizeMoment(item.moment);
      if (!itemsByMoment.has(key)) itemsByMoment.set(key, item);
    }

    const songs = await Song.findAll({ limit: 80, order: [["title", "ASC"]] });
    const usedSongIds = (mass?.items || []).map((i) => i.songId).filter(Boolean);

    const slots = SLOT_DEFINITIONS.map((def) => {
      const omitted = def.id === "gloria" && !inferred.flags.gloria;
      const omissionReason = omitted ? "Omitido conforme as flags litúrgicas do dia." : null;
      const matched = !omitted ? itemsByMoment.get(def.id) : null;

      const selection = matched
        ? {
            musicId: String(matched.songId),
            key: matched.customKey || matched.song?.defaultKey || null,
            capo: matched.customCapo ?? matched.song?.defaultCapo ?? 0,
            bpm: matched.song?.bpm ?? null,
            chordProId: null,
            notes: null
          }
        : null;

      const status = omitted ? "not_applicable" : selection ? "filled" : "empty";
      const suggestionsPreview =
        def.kind === "song" && !omitted
          ? songs
              .map((s) => scoreSongForSlot(s, def.id, inferred.season.id, usedSongIds))
              .sort((a, b) => b.score - a.score)
              .slice(0, 4)
          : [];

      return {
        id: def.id,
        section: def.section,
        order: def.order,
        label: def.label,
        kind: def.kind,
        source: def.source || null,
        chordProId: null,
        required: def.required,
        omitted,
        omissionReason,
        status,
        selection,
        suggestionsPreview
      };
    });

    const activeSlots = slots.filter((s) => s.status !== "not_applicable");
    const filledSlots = activeSlots.filter((s) => s.status === "filled").length;
    const completeness = activeSlots.length ? Number((filledSlots / activeSlots.length).toFixed(2)) : 0;

    const warnings = [
      {
        code: "READINGS_FALLBACK_MANUAL",
        severity: "warning",
        slotId: null,
        message: "Leituras não cadastradas para esta data. Você pode montar o roteiro manualmente."
      }
    ];

    for (const slot of slots) {
      if (slot.required && slot.status === "empty") {
        warnings.push({
          code: "REQUIRED_SLOT_EMPTY",
          severity: "warning",
          slotId: slot.id,
          message: `${slot.label} sem seleção definida.`
        });
      }
    }

    return res.json({
      schemaVersion: "1.0",
      generatedAt: new Date().toISOString(),
      query: {
        date: query.date,
        massType: query.massType,
        locale: query.locale,
        occasion: query.occasion || null
      },
      liturgy: {
        date: query.date,
        weekday: inferred.weekday,
        season: inferred.season,
        celebration: inferred.celebration,
        massType: query.massType,
        flags: inferred.flags
      },
      readings: {
        first: { reference: null, title: "Primeira leitura", required: true },
        psalm: { reference: null, response: null, required: true },
        second: { reference: null, title: "Segunda leitura", required: false },
        gospel: { reference: null, title: "Evangelho", required: true },
        acclamation: { reference: null, text: null, required: true }
      },
      slots,
      review: { completeness, warnings },
      meta: {
        source: mass ? "masses-fallback" : "calendar-fallback",
        confidence: mass ? "low" : "none",
        fallback: true,
        missing: inferred.celebration ? ["readings"] : ["readings", "celebration"]
      }
    });
  } catch (err) {
    if (err?.name === "ZodError") {
      return res.status(400).json({ error: "Parâmetros inválidos", details: err.issues });
    }
    console.error(err);
    return res.status(500).json({ error: "Erro ao montar contexto litúrgico" });
  }
}

async function suggestForSlot(req, res) {
  try {
    const body = suggestionBodySchema.parse(req.body);
    const inferred = inferSeasonFromDate(body.date);
    const seasonId = body.seasonId || inferred.season.id;
    const usedSongIds = body.usedSongIds || [];

    const songs = await Song.findAll({ order: [["title", "ASC"]] });
    const suggestions = songs
      .map((s) => scoreSongForSlot(s, body.slotId, seasonId, usedSongIds))
      .sort((a, b) => b.score - a.score)
      .slice(0, body.limit);

    return res.json({ slotId: body.slotId, suggestions });
  } catch (err) {
    if (err?.name === "ZodError") {
      return res.status(400).json({ error: "Payload inválido", details: err.issues });
    }
    console.error(err);
    return res.status(500).json({ error: "Erro ao gerar sugestões" });
  }
}

module.exports = { getContext, suggestForSlot };