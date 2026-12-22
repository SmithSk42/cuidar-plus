const PREFIXO = 'CREFITO-';

export function formatarCrefito(valor) {
  if (typeof valor !== 'string') return '';
  const semPrefixo = valor.trim().toUpperCase().replace(/^CREFITO\s*[-:]?\s*/, '');
  const semSufixo = semPrefixo.replace(/\s*-\s*F\s*$/, '');
  const partes = /^(\d{1,2})\s*[/ -]\s*(.*)$/.exec(semSufixo);

  if (partes) {
    const regiao = partes[1];
    const numero = partes[2].replace(/\D/g, '').slice(0, 9);
    return `${PREFIXO}${regiao}/${numero}${numero ? '-F' : ''}`;
  }

  const regiao = semSufixo.replace(/\D/g, '').slice(0, 2);
  return regiao ? `${PREFIXO}${regiao}` : '';
}

export function mascararCrefito(valor, posicaoCursor) {
  const entrada = String(valor ?? '');
  const formatado = formatarCrefito(entrada);
  const caracteresEditaveis = entrada.slice(0, posicaoCursor ?? entrada.length).match(/[0-9/]/g) || [];
  let encontrados = 0;
  let cursor = formatado.startsWith(PREFIXO) ? PREFIXO.length : 0;

  for (let indice = 0; indice < formatado.length; indice += 1) {
    if (/[0-9/]/.test(formatado[indice])) {
      encontrados += 1;
      cursor = indice + 1;
      if (encontrados >= caracteresEditaveis.length) break;
    }
  }

  return { valor: formatado, cursor };
}
