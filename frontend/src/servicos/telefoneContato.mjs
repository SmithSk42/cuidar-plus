export function telefoneContato(valor) {
  const digitos=String(valor??'').replace(/\D/g,'');
  if (/^55\d{10,11}$/.test(digitos)) return digitos;
  if (/^\d{10,11}$/.test(digitos)) return `55${digitos}`;
  return null;
}
