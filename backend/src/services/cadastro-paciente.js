'use strict';
const { createHash } = require('node:crypto');

// A lista é idêntica na leitura do perfil e na leitura bloqueada para escrita.
// Não inclui check-ins, contas de terceiros nem outras propriedades de exibição.
const colunasCadastro = `id,nome,DATE_FORMAT(data_nascimento,'%Y-%m-%d') AS data_nascimento,
  nome_preferido,medico_acompanhante,objetivo_geral,email,telefone,patologia_principal,
  nome_familiar,telefone_familiar,status,observacoes_cadastro`;

function revisaoCadastro(paciente) {
  return createHash('sha256').update(JSON.stringify(paciente)).digest('hex');
}

async function registrarAlteracoes(conn, profissional, paciente, alteracoes, motivo) {
  const anterior = Object.fromEntries(Object.keys(alteracoes).map(k => [k, paciente[k]]));
  await conn.execute(
    `INSERT INTO auditoria_identificacoes
     (paciente_id,fisioterapeuta_id,recurso,recurso_id,motivo,anterior,novo)
     VALUES(?,?,'pacientes',?,?,?,?)`,
    [paciente.id, profissional, paciente.id, motivo, JSON.stringify(anterior), JSON.stringify(alteracoes)]
  );
  await conn.execute(
    `INSERT INTO auditoria_acessos (tipo_ator,ator_id,paciente_id,acao,recurso,recurso_id)
     VALUES('Fisioterapeuta',?,?,'Atualizou perfil','pacientes',?)`,
    [profissional, paciente.id, String(paciente.id)]
  );
}

// Executada somente após confirmar a transição e bloquear o paciente.
// Uma reativação não retoma rotinas. O profissional escolhe quais retomar.
async function aplicarSituacao(conn, profissional, id, destino, motivo) {
  if (destino === 'Ativo') return;
  const alta = destino === 'Alta';
  const [rotinas] = await conn.execute(
    `SELECT id,status FROM rotinas WHERE paciente_id=? AND fisioterapeuta_id=?
      AND status IN ('Ativa','Suspensa') AND substituida_por IS NULL
      AND (data_fim IS NULL OR data_fim>=CURDATE()) ORDER BY id FOR UPDATE`, [id, profissional]);
  for (const r of rotinas) {
    if (!alta && r.status === 'Suspensa') continue;
    await conn.execute(
      'INSERT INTO rotinas_interrupcoes(rotina_id,tipo,motivo,observacoes) VALUES(?,?,?,?)',
      [r.id, alta ? 'Encerramento' : 'Suspensao', alta ? 'Alta fisioterapêutica' : 'Inativação do paciente', motivo]
    );
    await conn.execute('UPDATE rotinas SET status=?,revisao=revisao+1 WHERE id=? AND paciente_id=?',
      [alta ? 'Encerrada' : 'Suspensa', r.id, id]);
  }
  await conn.execute(`UPDATE convites_cuidado SET revogado_em=NOW(),token_cifrado=NULL
    WHERE paciente_id=? AND revogado_em IS NULL AND usado_em IS NULL AND expira_em>NOW()`, [id]);
  await conn.execute('UPDATE recuperacoes_senha SET usado_em=NOW() WHERE paciente_id=? AND usado_em IS NULL', [id]);
  if (!alta) return;
  // Somente dispositivos e a equipe exclusiva do paciente perdem a sessão.
  // Não desativar uma conta individual que também tenha outros vínculos.
  await conn.execute(`UPDATE usuarios_domiciliares SET ativo=FALSE,versao_sessao=versao_sessao+1
    WHERE ativo=TRUE AND (equipe_paciente_id=? OR (modo='Dispositivo' AND id IN
      (SELECT usuario_id FROM vinculos_cuidado WHERE paciente_id=? AND status='Ativo')
      AND id NOT IN (SELECT usuario_id FROM vinculos_cuidado WHERE paciente_id<>? AND status='Ativo')))`, [id, id, id]);
  await conn.execute("UPDATE vinculos_cuidado SET status='Revogado',revogado_em=NOW() WHERE paciente_id=? AND status='Ativo'", [id]);
  await conn.execute('UPDATE autorizacoes_acesso SET revogada_em=NOW() WHERE paciente_id=? AND revogada_em IS NULL', [id]);
}

module.exports = { colunasCadastro, revisaoCadastro, registrarAlteracoes, aplicarSituacao };
