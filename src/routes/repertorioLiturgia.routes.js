const { Router } = require("express");
const { Op } = require("sequelize");
const { z } = require("zod");
const { Song, Mass, MassSong } = require("../models");
const {
  mapearMusicaParaSugestao,
  mapearItemRepertorioParaRevisao,
} = require("../services/liturgia/adaptador.js");

const router = Router();

const dataQuerySchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD"),
  caderno: z.string().trim().min(1).optional(),
});

const revisarBodySchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD").optional(),
  liturgia: z.any().optional(),
  diasRecentes: z.number().int().min(1).max(90).optional().default(21),
});

async function carregarServicosLiturgia() {
  const [sugestoesMod, revisorMod, missaMod] = await Promise.all([
    import("../services/liturgia/sugestoes-liturgicas.js"),
    import("../services/liturgia/revisor.js"),
    import("../services/liturgia/missa_2.js"),
  ]);
  return {
    sugerirParaODia: sugestoesMod.sugerirParaODia,
    revisarRepertorio: revisorMod.revisarRepertorio,
    salmoChordPro: missaMod.salmoChordPro,
    aclamacaoChordPro: missaMod.aclamacaoChordPro,
  };
}

async function obterLiturgiaPorData(data) {
  const mass = await Mass.findOne({ where: { date: data } });
  return {
    celebracao: mass?.title || "Celebração do Dia",
    semana: "",
    tempo: "",
    ano: "",
    data_extenso: data,
    missas: [],
  };
}

async function buscarHistoricoRecente({ massId, diasRecentes = 21, dataReferencia = null }) {
  const baseDate = dataReferencia ? new Date(`${dataReferencia}T00:00:00`) : new Date();
  if (Number.isNaN(baseDate.getTime())) return [];

  const limiteDate = new Date(baseDate);
  limiteDate.setDate(limiteDate.getDate() - diasRecentes);

  const formatoData = (d) => d.toISOString().slice(0, 10);
  const inicioStr = formatoData(limiteDate);
  const fimStr = formatoData(baseDate);

  const recentes = await MassSong.findAll({
    where: {
      massId: { [Op.ne]: massId },
    },
    include: [
      {
        model: Mass,
        where: {
          date: {
            [Op.between]: [inicioStr, fimStr],
          },
        },
        required: true,
      },
    ],
  });

  return recentes.map((ms) => {
    const m = ms.Mass || ms.mass || {};
    return {
      songId: ms.songId,
      data: m.date || fimStr,
      nome: m.title || "Celebração anterior",
    };
  });
}

router.get("/masses/:id/sugestoes-liturgicas", async (req, res, next) => {
  try {
    const { data, caderno } = dataQuerySchema.parse(req.query);
    const [{ sugerirParaODia, salmoChordPro, aclamacaoChordPro }, songsDb, liturgiaDia] =
      await Promise.all([
        carregarServicosLiturgia(),
        Song.findAll(),
        obterLiturgiaPorData(data),
      ]);

    const missa = liturgiaDia?.missas?.[0] || {};
    const musicas = songsDb.map(mapearMusicaParaSugestao);
    const sugestoes = sugerirParaODia(musicas, liturgiaDia, {
      caderno: caderno || null,
      textos: {
        salmo: missa?.salmo?.refrao || "",
        aclamacao: missa?.aclamacao?.versiculo || "",
      },
    });

    return res.json({
      massId: req.params.id,
      data,
      celebracao: liturgiaDia?.celebracao || null,
      sugestoes,
      chordpro: {
        salmo: missa?.salmo ? salmoChordPro(missa.salmo, liturgiaDia) : null,
        aclamacao: missa?.aclamacao ? aclamacaoChordPro(missa.aclamacao, liturgiaDia) : null,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/masses/:id/revisar-liturgia", async (req, res, next) => {
  try {
    const parsed = revisarBodySchema.parse(req.body || {});
    const mass = await Mass.findByPk(req.params.id, {
      include: [{ model: MassSong, include: [Song] }],
    });

    if (!mass) {
      return res.status(404).json({ error: "Celebração não encontrada" });
    }

    const dataRef = parsed.data || mass.date;
    const liturgia = parsed.liturgia || (await obterLiturgiaPorData(dataRef));
    const [{ revisarRepertorio }, recentes] = await Promise.all([
      carregarServicosLiturgia(),
      buscarHistoricoRecente({
        massId: mass.id,
        diasRecentes: parsed.diasRecentes,
        dataReferencia: dataRef,
      }),
    ]);

    const itensBrutos = mass.MassSongs || mass.massSongs || mass.MassSong || [];
    const itens = itensBrutos.map(mapearItemRepertorioParaRevisao);
    const avisos = revisarRepertorio(liturgia, itens, { recentes });

    return res.json({
      massId: mass.id,
      totalItens: itens.length,
      avisos,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;