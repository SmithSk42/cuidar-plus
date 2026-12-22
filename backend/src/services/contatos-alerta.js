async function obterContatosAlerta(banco, alertaId, profissionalId) {
  const [[alerta]] = await banco.execute(`SELECT p.id AS paciente_id,p.nome,p.nome_familiar,p.telefone_familiar,
    c.cuidador_id AS checkin_cuidador_id,c.autor_nome AS checkin_nome,c.autor_telefone AS checkin_telefone,
    o.cuidador_id AS ocorrencia_cuidador_id,o.autor_nome AS ocorrencia_nome,o.autor_telefone AS ocorrencia_telefone
    FROM alertas a JOIN pacientes p ON p.id=a.paciente_id
    LEFT JOIN checkins c ON c.id=a.checkin_id AND c.paciente_id=p.id
    LEFT JOIN ocorrencias o ON o.id=a.ocorrencia_id AND o.paciente_id=p.id
    WHERE a.id=? AND p.fisioterapeuta_id=? AND a.fisioterapeuta_id=p.fisioterapeuta_id`, [alertaId, profissionalId]);
  if (!alerta) return null;
  const [cuidadores] = await banco.execute(`SELECT id,nome,telefone FROM cuidadores_identificados
    WHERE paciente_id=? AND unificado_em IS NULL ORDER BY nome,id`, [alerta.paciente_id]);
  const fonte = alerta.ocorrencia_cuidador_id || alerta.ocorrencia_nome || alerta.ocorrencia_telefone ? 'ocorrencia' : 'checkin';
  const id = alerta[`${fonte}_cuidador_id`];
  const nome = alerta[`${fonte}_nome`], telefone = alerta[`${fonte}_telefone`];
  const autor = cuidadores.find(c => String(c.id) === String(id)) || (nome || telefone ? {id,nome,telefone} : null);
  return { paciente: alerta.nome, autor, familiar: alerta.nome_familiar || alerta.telefone_familiar ? {nome:alerta.nome_familiar,telefone:alerta.telefone_familiar} : null,
    cuidadores: cuidadores.filter(c => !autor?.id || String(c.id) !== String(autor.id)) };
}
module.exports = { obterContatosAlerta };
