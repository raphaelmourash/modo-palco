const { Router } = require("express");
const { z } = require("zod");
const { Song, Mass, MassSong } = require("../models");
const {
  mapearMusicaParaSugestao,
  mapearItemRepertorioParaRevisao,
} = require("../services/adaptador.js");

const router = Router();

const dataQuerySchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD"),
  caderno: z.string().trim().min(1).optional(),
});

const revisarBodySchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD").optional(),
  liturgia: z.any().optional(),
});

async function carregarServicosLiturgia() {
  const [sugestoesMod, revisorMod, missaMod] = await Promise.all([
    import("../services/sugestoes-liturgicas.js"),
    import("../services/revisor.js"),
    import("../services/missa_2.js"),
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
  try {
    const { getLiturgia } = await import("../services/cnbb.js");
    const lit = await getLiturgia(data);
    if (lit && Array.isArray(lit.missas) && lit.missas.length > 0) {
      return {
        celebracao: lit.celebracao || mass?.title || "Celebração do Dia",
        semana: lit.semana || "",
        tempo: lit.tempo || "",
        ano: lit.ano || "",
        data_extenso: lit.data_extenso || data,
        missas: lit.missas,
      };
    }
  } catch (err) {
    console.warn("[liturgia] falha ao consultar cnbb.js:", err);
  }

  return {
    celebracao: mass?.title || "Celebração do Dia",
    semana: "",
    tempo: "",
    ano: "",
    data_extenso: data,
    missas: [],
  };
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
      liturgia: liturgiaDia || null,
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
    const parsed = revisarBodySchema.parse(req.body);
    const mass = await Mass.findByPk(req.params.id, {
      include: [{ model: MassSong, as: "items", include: [{ model: Song, as: "song" }] }],
    });

    if (!mass) {
      return res.status(404).json({ error: "Celebração não encontrada" });
    }

    const liturgia =
      parsed.liturgia || (await obterLiturgiaPorData(parsed.data || mass.date));
    const { revisarRepertorio } = await carregarServicosLiturgia();

    const itensBrutos = mass.items || mass.MassSongs || mass.massSongs || [];
    const itens = itensBrutos.map(mapearItemRepertorioParaRevisao);
    const avisos = revisarRepertorio(liturgia, itens, { recentes: [] });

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