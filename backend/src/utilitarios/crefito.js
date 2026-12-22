// Validação sintática, não consulta ao conselho nem comprovação de habilitação.
function normalizarCrefito(valor) {
  if (typeof valor !== 'string' || valor.length > 60) return null;
  const m = /^(?:CREFITO[ -]*)?(\d{1,2})\s*[-/ ]\s*(\d{1,9})\s*-?\s*F?$/i.exec(valor.trim());
  if (!m || Number(m[1]) < 1 || Number(m[2]) < 1) return null;
  return `CREFITO-${Number(m[1])}/${Number(m[2])}-F`;
}
module.exports = { normalizarCrefito };
