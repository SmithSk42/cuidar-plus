const editaveis = [
  'nome','data_nascimento','nome_preferido','medico_acompanhante','objetivo_geral',
  'email','telefone','patologia_principal','nome_familiar','telefone_familiar','observacoes_cadastro'
];

export function camposPaciente(paciente) {
  return Object.fromEntries(editaveis.map(k => [k, paciente[k] ?? '']));
}

export function alteracoesPaciente(paciente, formulario) {
  const mudancas = {};
  for (const chave of editaveis) {
    if (!Object.hasOwn(formulario, chave)) continue;
    const atualizado = String(formulario[chave] ?? '').trim();
    if (atualizado !== String(paciente[chave] ?? '').trim()) mudancas[chave] = atualizado || null;
  }
  return mudancas;
}

export function opcoesPaciente(paciente, dados) {
  return { method: 'PATCH', headers: { 'If-Match': '"' + paciente.revisao + '"' }, body: dados };
}
