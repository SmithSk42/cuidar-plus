'use strict';
const { dataValida } = require('./validacao');

function nascimentoValido(data, agora = new Date()) {
  const hoje = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(agora);
  return dataValida(data) && data >= '1000-01-01' && data <= hoje;
}

// Contatos brasileiros com DDD. Campos em branco são opcionais.
function normalizarContato(v) {
  if (typeof v !== 'string' || v.length > 24) return null;
  const valor = v.trim();
  if (!/^(?:\+?55[ .-]?)?(?:\([1-9]\d\)|[1-9]\d)[ .-]?\d{4,5}[ .-]?\d{4}$/.test(valor)) return null;
  const digitos = valor.replace(/\D/g, '');
  return digitos.length > 11 ? digitos.slice(2) : digitos;
}
module.exports = { nascimentoValido, normalizarContato };
