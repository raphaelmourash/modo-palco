import fs from "node:fs";
import path from "node:path";

const cache = new Map();

function lerLiturgiaLocal(date) {
  try {
    const filePath = path.resolve(process.cwd(), "src", "data", "liturgia-local.json");
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return raw?.[date] || null;
  } catch {
    return null;
  }
}

function stripHtml(html = "") {
  return String(html)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li|tr|h[1-6]|center)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function montarEstrofesSalmo(blocoSalmo) {
  const corpo = String(blocoSalmo || "")
    .replace(/^Salmo responsorial[^\r\n]*\r?\n?/i, "")
    .replace(/^R\.[^\r\n]*\r?\n?/gim, "")
    .replace(/^Ou:[^\r\n]*\r?\n?/gim, "")
    .trim();

  if (!corpo) return [];

  return corpo
    .split(/\r?\n\s*\r?\n/)
    .map((bloco) =>
      bloco
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !/^\d+[a-z]?$/i.test(l) && l !== "R.")
    )
    .filter((linhas) => linhas.length > 0);
}

function extrairSalmoEAclamacaoDeTexto(primeiraLeitura, salmoAtual, aclamacaoAtual) {
  if (!primeiraLeitura?.texto) {
    return { primeiraLeitura, salmo: salmoAtual, aclamacao: aclamacaoAtual };
  }

  let texto = String(primeiraLeitura.texto);
  let salmo = salmoAtual;
  let aclamacao = aclamacaoAtual;

  const salmoMatch = texto.match(/Salmo responsorial[\s\S]*?(?=\t*Evangelho\s*-|Aclama[cç][aã]o ao Evangelho|$)/i);
  if (salmoMatch) {
    const blocoSalmo = salmoMatch[0].trim();
    const refraoMatch = blocoSalmo.match(/R\.\s+(?!\d+[a-z]?\))([^\n\r]+)/i);
    if (!salmo) {
      salmo = {
        titulo: blocoSalmo.split(/\r?\n/)[0].replace(/\s+/g, " ").trim(),
        refrao: refraoMatch ? refraoMatch[1].trim() : "",
        estrofes: montarEstrofesSalmo(blocoSalmo),
        texto: blocoSalmo,
      };
    }
    texto = texto.replace(salmoMatch[0], "");
  }

  const aclMatch = texto.match(/Aclama[cç][aã]o ao Evangelho[\s\S]*$/i);
  if (aclMatch) {
    const blocoAcl = aclMatch[0].trim();
    const versMatch = blocoAcl.match(/V\.\s*([\s\S]+)/i);
    const refMatch = blocoAcl.match(/R\.\s*([^\n\r]+)/i);
    if (!aclamacao) {
      aclamacao = {
        titulo: blocoAcl.split(/\r?\n/)[0].replace(/\s+/g, " ").trim(),
        refrao: refMatch ? refMatch[1].trim() : "",
        versiculo: versMatch ? versMatch[1].replace(/\s+/g, " ").trim() : blocoAcl,
        texto: blocoAcl,
      };
    }
    texto = texto.replace(aclMatch[0], "");
  }

  texto = texto
    .replace(/\t*Evangelho\s*-\s*[^\n\r]+/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    primeiraLeitura: { ...primeiraLeitura, texto },
    salmo,
    aclamacao,
  };
}

function parsearLiturgiaHtml(date, html) {
  if (!html || typeof html !== "string") return null;

  const partes = html.split(/<center\b[^>]*>([\s\S]*?)<\/center>/i);
  if (partes.length < 3) return null;

  const secoes = [];
  for (let i = 1; i + 1 < partes.length; i += 2) {
    const tituloSecao = stripHtml(partes[i]).replace(/\s+/g, " ").trim();
    const proximoCentro = partes[i + 1].split(/<font\b[^>]*color=["']?red["']?[^>]*>\s*<center/i)[0];
    const textoLimpo = stripHtml(proximoCentro);
    if (tituloSecao || textoLimpo) {
      secoes.push({ titulo: tituloSecao, texto: textoLimpo });
    }
  }

  let primeiraLeitura = null;
  let segundaLeitura = null;
  let salmo = null;
  let aclamacao = null;
  let evangelho = null;

  for (const s of secoes) {
    const t = s.titulo.toLowerCase();
    if (!primeiraLeitura && (t.includes("1ª leitura") || t.includes("primeira leitura"))) {
      primeiraLeitura = { titulo: s.titulo, texto: s.texto };
    } else if (!segundaLeitura && (t.includes("2ª leitura") || t.includes("segunda leitura"))) {
      segundaLeitura = { titulo: s.titulo, texto: s.texto };
    } else if (!salmo && t.includes("salmo")) {
      const linhas = s.texto.split("\n").map((l) => l.trim()).filter(Boolean);
      const refrao = linhas.find((l) => l.startsWith("—") || l.startsWith("-") || l.length < 110) || linhas[0] || "";
      salmo = {
        titulo: s.titulo,
        referencia: s.titulo,
        refrao: refrao.replace(/^[—-]\s*/, "").trim(),
        estrofes: montarEstrofesSalmo(s.texto),
        texto: s.texto,
      };
    } else if (!aclamacao && t.includes("aclama")) {
      const linhas = s.texto.split("\n").map((l) => l.trim()).filter(Boolean);
      aclamacao = {
        titulo: s.titulo,
        referencia: s.titulo,
        versiculo: linhas.slice(1).join(" ") || linhas[0] || "",
        refrao: linhas[0] || "",
        texto: s.texto,
      };
    } else if (!evangelho && t.includes("evangelho")) {
      evangelho = { titulo: s.titulo, texto: s.texto };
    }
  }

  if (!primeiraLeitura && !salmo && !evangelho) return null;

  const tituloMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const celebracao = tituloMatch ? stripHtml(tituloMatch[1]).trim() : null;
  const extraido = extrairSalmoEAclamacaoDeTexto(primeiraLeitura, salmo, aclamacao);

  return {
    celebracao,
    semana: "",
    tempo: "",
    ano: "",
    data_extenso: date,
    missas: [
      {
        titulo: celebracao || "Missa do Dia",
        primeiraLeitura: extraido.primeiraLeitura,
        salmo: extraido.salmo,
        segundaLeitura,
        aclamacao: extraido.aclamacao,
        evangelho,
      },
    ],
  };
}

function extrairLeiturasDeArray(lista) {
  if (!Array.isArray(lista)) return {};
  const resultado = {
    primeiraLeitura: null,
    salmo: null,
    segundaLeitura: null,
    aclamacao: null,
    evangelho: null,
  };

  for (const item of lista) {
    if (!item || typeof item !== "object") continue;
    const rotulo = String(item.titulo || item.tipo || item.nome || item.leitura || "").toLowerCase();
    if (rotulo.includes("1") || rotulo.includes("primeira")) {
      resultado.primeiraLeitura = item;
    } else if (rotulo.includes("salmo")) {
      resultado.salmo = item;
    } else if (rotulo.includes("2") || rotulo.includes("segunda")) {
      resultado.segundaLeitura = item;
    } else if (rotulo.includes("aclama") || (rotulo.includes("evangelho") && item.versiculo)) {
      resultado.aclamacao = item;
    } else if (rotulo.includes("evangelho")) {
      resultado.evangelho = item;
    }
  }

  return resultado;
}

function normalizarSalmo(salmoRaw) {
  if (!salmoRaw) return null;
  if (typeof salmoRaw === "string") {
    return {
      refrao: salmoRaw,
      texto: salmoRaw,
      referencia: "",
      referenciaCompleta: "",
      estrofes: montarEstrofesSalmo(salmoRaw),
    };
  }
  const texto = salmoRaw.texto || salmoRaw.salmo || salmoRaw.conteudo || "";
  const estrofes = Array.isArray(salmoRaw.estrofes) && salmoRaw.estrofes.length
    ? salmoRaw.estrofes
    : montarEstrofesSalmo(texto);

  return {
    titulo: salmoRaw.titulo || "",
    referencia: salmoRaw.referencia || salmoRaw.titulo || "",
    referenciaCompleta: salmoRaw.referenciaCompleta || salmoRaw.referencia || salmoRaw.titulo || "",
    refrao: salmoRaw.refrao || salmoRaw.resposta || salmoRaw.titulo || "",
    refraoAlternativo: salmoRaw.refraoAlternativo || "",
    estrofes,
    texto,
  };
}

function normalizarAclamacao(aclRaw) {
  if (!aclRaw) return null;
  if (typeof aclRaw === "string") {
    return { versiculo: aclRaw, refrao: "", referencia: "" };
  }
  return {
    titulo: aclRaw.titulo || "",
    referencia: aclRaw.referencia || aclRaw.titulo || "",
    versiculo: aclRaw.versiculo || aclRaw.texto || aclRaw.conteudo || "",
    refrao: aclRaw.refrao || "",
  };
}

function normalizarLiturgia(date, raw) {
  if (!raw || typeof raw !== "object") return null;

  const base = Array.isArray(raw.missas) && raw.missas.length > 0
    ? { ...raw, ...raw.missas[0] }
    : (raw.data && typeof raw.data === "object" && !Array.isArray(raw.data) ? { ...raw, ...raw.data } : raw);

  const doArray = extrairLeiturasDeArray(base.leituras || base.contents || base.itens);

  const primeiraLeitura =
    base.primeiraLeitura ||
    base.primeira_leitura ||
    base.leituras?.primeiraLeitura ||
    doArray.primeiraLeitura ||
    null;

  const segundaLeitura =
    base.segundaLeitura ||
    base.segunda_leitura ||
    base.leituras?.segundaLeitura ||
    doArray.segundaLeitura ||
    null;

  const evangelho =
    base.evangelho ||
    base.leituras?.evangelho ||
    doArray.evangelho ||
    null;

  const salmo = normalizarSalmo(
    base.salmo ||
    base.salmoResponsorial ||
    base.salmo_responsorial ||
    base.leituras?.salmo ||
    doArray.salmo ||
    null
  );

  const aclamacao = normalizarAclamacao(
    base.aclamacao ||
    base.aclamacaoEvangelho ||
    base.aclamacao_evangelho ||
    base.leituras?.aclamacao ||
    doArray.aclamacao ||
    null
  );

  const missas = Array.isArray(raw.missas) && raw.missas.length > 0
    ? raw.missas.map((m) => ({
        ...m,
        primeiraLeitura: m.primeiraLeitura || primeiraLeitura,
        salmo: normalizarSalmo(m.salmo) || salmo,
        segundaLeitura: m.segundaLeitura || segundaLeitura,
        aclamacao: normalizarAclamacao(m.aclamacao) || aclamacao,
        evangelho: m.evangelho || evangelho,
      }))
    : [{
        titulo: base.missa || base.titulo || base.celebracao || "Missa do Dia",
        primeiraLeitura,
        salmo,
        segundaLeitura,
        aclamacao,
        evangelho,
      }];

  return {
    celebracao: base.celebracao || base.liturgia || base.titulo || null,
    semana: base.semana || "",
    tempo: base.tempo || base.tempoLiturgico || base.cor || base.corLiturgica || "",
    ano: base.ano || base.anoLiturgico || "",
    data_extenso: base.data_extenso || base.dataExtenso || (typeof raw.data === "string" ? raw.data : date),
    missas,
  };
}

export async function getLiturgia(date, fetchImpl = fetch) {
  if (!date) return null;
  if (cache.has(date)) return cache.get(date);

  const prefix = (
    process.env.LITURGIA_CNBB_BASE_URL ||
    "https://api-liturgia.edicoescnbb.com.br/contents/in/date"
  ).replace(/\/$/, "");
  const url = `${prefix}/${date}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetchImpl(url, {
      signal: controller.signal,
      headers: { Accept: "application/json, text/html, text/plain, */*" },
    });
    clearTimeout(timer);

    if (res?.ok) {
      const text = await res.text();
      const trimmed = text.trim();
      let normalizada = null;

      if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        normalizada = normalizarLiturgia(date, JSON.parse(trimmed));
      } else {
        normalizada = parsearLiturgiaHtml(date, trimmed);
      }

      if (normalizada?.missas?.length) {
        cache.set(date, normalizada);
        return normalizada;
      }
    }
  } catch {
    clearTimeout(timer);
  }

  const localRaw = lerLiturgiaLocal(date);
  const localNorm = normalizarLiturgia(date, localRaw);
  if (localNorm) {
    cache.set(date, localNorm);
    return localNorm;
  }

  return null;
}