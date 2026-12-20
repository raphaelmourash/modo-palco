export const MOMENTS = [
  "ENTRADA", "ATO PENITENCIAL", "GLÓRIA", "SALMO RESPONSORIAL", "ACLAMAÇÃO AO EVANGELHO",
  "OFERTÓRIO", "SANTO", "CORDEIRO DE DEUS", "COMUNHÃO", "PÓS-COMUNHÃO", "FINAL"
];
export const fmtDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
