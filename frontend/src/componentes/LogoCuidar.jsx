/** Símbolo oficial do Cuidar+. A mesma arte é usada no favicon e no PWA. */
export default function LogoCuidar({ tamanho = 36, descricao = '' }) {
  return <img src="/favicon.svg?v=2" alt={descricao} width={tamanho} height={tamanho}
    style={{ display: 'block', flexShrink: 0, width: tamanho, height: tamanho, objectFit: 'contain' }} />;
}
