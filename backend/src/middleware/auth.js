const crypto = require("crypto");

function safeEqual(a = "", b = "") {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function extractRequestKey(req) {
  const directKey = req.get("x-api-key");
  if (typeof directKey === "string" && directKey.trim()) {
    return directKey.trim();
  }

  const authHeader = req.get("authorization");
  if (typeof authHeader === "string" && authHeader.trim()) {
    const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return "";
}

// Se WRITE_KEY estiver definida, toda escrita (POST/PUT/PATCH/DELETE) exige o header x-api-key
// (ou Authorization: Bearer <chave>). Sem WRITE_KEY (desenvolvimento), tudo é liberado.
function requireWriteKey(req, res, next) {
  const expectedKey = String(process.env.WRITE_KEY || "").trim();
  if (!expectedKey || req.method === "GET" || req.method === "OPTIONS" || req.method === "HEAD") {
    return next();
  }

  const providedKey = extractRequestKey(req);
  if (providedKey && safeEqual(providedKey, expectedKey)) {
    return next();
  }

  return res.status(401).json({ error: "Chave de edição ausente ou inválida" });
}

// Para rotas que mesmo com GET não devem ser públicas (ex.: proxy de importação).
function requireKeyAlways(req, res, next) {
  const expectedKey = String(process.env.WRITE_KEY || "").trim();
  if (!expectedKey) {
    return next();
  }

  const providedKey = extractRequestKey(req);
  if (providedKey && safeEqual(providedKey, expectedKey)) {
    return next();
  }

  return res.status(401).json({ error: "Chave de edição ausente ou inválida" });
}

module.exports = { requireWriteKey, requireKeyAlways };