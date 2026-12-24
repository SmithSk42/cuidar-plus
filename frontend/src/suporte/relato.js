import { createContext, createElement, useContext } from 'react';

export const ContextoSuporte = createContext(null);

function RelatarErro({ falha }) {
  const abrir = useContext(ContextoSuporte);
  if (!abrir) return null;
  return createElement('button', {
    type: 'button', className: 'sup-relatar', 'aria-haspopup': 'dialog',
    onClick: () => abrir('suporte', falha),
  }, 'Relatar erro');
}

// O botão mantém apenas o diagnóstico da respectiva requisição, inclusive
// quando há várias chamadas concorrentes. Validações locais continuam em texto.
export function mensagemComSuporte(erro, mensagem = erro.message) {
  if (!erro.diagnostico) return mensagem;
  return createElement('span', null, mensagem, ' ', createElement(RelatarErro, { falha: erro.diagnostico }));
}
