export function telefoneContato(valor) {
  if (typeof valor !== 'string' || valor.length > 24 || !/^(?:\+?55[ .-]?)?(?:\([1-9]\d\)|[1-9]\d)[ .-]?\d{4,5}[ .-]?\d{4}$/.test(valor.trim())) return null;
  const digitos=String(valor??'').replace(/\D/g,'');
  if (/^55\d{10,11}$/.test(digitos)) return digitos;
  if (/^\d{10,11}$/.test(digitos)) return `55${digitos}`;
  return null;
}
