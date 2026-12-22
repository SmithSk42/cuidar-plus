// Limite por processo, sem confiar em cabeçalhos enviados pelo cliente.
function criarLimite({ maximo, janela = 900000, capacidade = 10000, relogio = Date.now }) {
  const entradas = new Map();
  return (req, res, next) => {
    const agora = relogio();
    for (const [chave, item] of entradas) if (item.ate <= agora) entradas.delete(chave);
    const chave = req.ip || 'desconhecido';
    let item = entradas.get(chave);
    if (!item && entradas.size < capacidade) {
      item = { total: 0, ate: agora + janela }; entradas.set(chave, item);
    }
    if (!item || item.total >= maximo) {
      res.setHeader('Retry-After', String(Math.ceil((item ? item.ate - agora : janela) / 1000)));
      return res.status(429).json({ erro: 'Muitas solicitações. Aguarde alguns minutos.' });
    }
    item.total++; // Reserva antes de qualquer operação assíncrona.
    next();
  };
}
module.exports = { criarLimite };
