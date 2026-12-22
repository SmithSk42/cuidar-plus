const PREFIXO = 'CREFITO-';
// Aceita zeros à esquerda na digitação. A API remove somente os zeros de apresentação.
export const padraoCrefito = 'CREFITO-(?:0?[1-9]|[1-9][0-9])/(?!0+-F)[0-9]{1,9}-F';

export function formatarCrefito(valor) {
  if (typeof valor !== 'string') return '';
  const entrada = valor.trim().toUpperCase();
  const parte = entrada.replace(/^CREFITO[ -]*/, '');
  if (!parte) return '';
  if (/^\d{1,2}$/.test(parte)) return PREFIXO + parte;
  const m = /^(\d{1,2})\s*[/ -]\s*(\d{0,9})(?:\s*-?\s*F)?$/.exec(parte);
  // Nunca descartar letras, trocar categoria ou truncar o número colado.
  if (!m || (!m[2] && parte.endsWith('F'))) return valor;
  return PREFIXO + m[1] + '/' + m[2] + (m[2] ? '-F' : '');
}

export function mascararCrefito(valor, posicaoCursor) {
  const entrada = String(valor ?? '');
  const formatado = formatarCrefito(entrada);
  const ate = posicaoCursor ?? entrada.length;
  if (entrada === formatado) return { valor: formatado, cursor: ate };
  const alvos = entrada.slice(0,ate).match(/[0-9/]/g)?.length ?? 0;
  let cursor = formatado.startsWith(PREFIXO) ? PREFIXO.length : 0;
  let vistos = 0;
  while (cursor < formatado.length && vistos < alvos) {
    if (/[0-9/]/.test(formatado[cursor])) vistos++;
    cursor++;
  }
  return { valor: formatado, cursor };
}
