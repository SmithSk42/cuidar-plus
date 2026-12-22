/** Verifica estrutura SQL ANTES de iniciar a API. Não expõe segredos. */
const tabelasObrigatorias = [
  "fisioterapeutas", "recuperacoes_senha",
  "convites_profissionais",
  "pacientes",
  "exercicios",
  "rotinas",
  "rotinas_interrupcoes",
  "rotinas_itens",
  "usuarios_domiciliares",
  "vinculos_cuidado",
  "convites_cuidado",
  "checkins",
  "checkins_itens",
  "alertas",
  "agendamentos",
  "metas_funcionais",
  "evolucoes_metas",
  "anotacoes_restritas",
  "medicamentos",
  "medicamentos_pacientes",
  "horarios_medicamentos",
  "rotinas_medicamentos",
  "registros_medicamentos",
  "ocorrencias",
  "notificacoes",
  "tentativas_entrega",
  "auditoria_acessos",
  "relatos_domiciliares",
  "autorizacoes_acesso",
  "correcoes_checkins",
  "correcoes_medicamentos",
  "cuidadores_identificados",
  "auditoria_identificacoes"
];
const colunasObrigatorias = {
  cuidadores_identificados: ['id','paciente_id','nome','telefone','unificado_em'],
  auditoria_identificacoes: ['id','paciente_id','fisioterapeuta_id','recurso','recurso_id','motivo','anterior','novo'],
  recuperacoes_senha: ['paciente_id','profissional_id','perfil','usuario_id','token_hash','expira_em','usado_em','versao_sessao'],
  fisioterapeutas: ['versao_sessao','id','nome','crefito','email','senha_hash','ativo'],
  convites_profissionais: ['id','email','token_hash','criado_em','expira_em','usado_em','revogado_em','fisioterapeuta_id'],
  pacientes: ['id','fisioterapeuta_id','nome','data_nascimento','patologia_principal','status',
    'nome_preferido','medico_acompanhante','objetivo_geral','email','telefone','nome_familiar','telefone_familiar','observacoes_cadastro'],
  rotinas_interrupcoes: ['id','rotina_id','tipo','motivo','observacoes','inicio','retomada_em'],
  rotinas: ['id','paciente_id','fisioterapeuta_id','titulo','data_inicio','data_fim','status','dias_semana','substituida_por','rotina_origem_id','versao','revisao'],
  rotinas_itens: ['id','rotina_id','exercicio_id','series','repeticoes','dias_semana','duracao_minutos','duracao_segundos','ordem'],
  exercicios: ['id','nome','descricao','categoria','fisioterapeuta_id','exercicio_origem_id','ativo','nome_ativo','origem_ativa'],
  medicamentos: ['id','nome','apresentacao'],
  medicamentos_pacientes: ['id','paciente_id','medicamento_id','registrado_por_fisioterapeuta_id','prescritor_nome','referencia_prescricao','orientacao_prescrita','dose_informada','via_administracao','frequencia_texto','data_inicio','data_fim','status'],
  rotinas_medicamentos: ['rotina_id','medicamento_paciente_id','paciente_id'],
  horarios_medicamentos: ['id','medicamento_paciente_id','horario','dias_semana','ativo'],
  registros_medicamentos: ['id','horario_id','data_programada','situacao','usuario_domiciliar_id'],
  usuarios_domiciliares: ['id','email','senha_hash','ativo','modo'],
  vinculos_cuidado: ['revogado_em','usuario_id','paciente_id','status','papel','pode_registrar','pode_ver_medicamentos','pode_ver_evolucao'],
  autorizacoes_acesso: ['paciente_id','usuario_domiciliar_id','revogada_em'],
  auditoria_acessos: ['tipo_ator','ator_id','paciente_id','acao','recurso','recurso_id'],
  convites_cuidado: ['id','paciente_id','token_hash','usado_em','expira_em','token_cifrado','revogado_em','modo'],
  checkins: ['id','paciente_id','rotina_id','data_registro','nivel_dor','registrado_por_usuario_id'],
  ocorrencias: ['id','paciente_id','usuario_domiciliar_id','tipo','intensidade_dor','status','gerada_por_alerta','descricao_analise','analisado_em','descricao_encerramento','encerrado_em'],
  correcoes_checkins: ['id','checkin_id','usuario_domiciliar_id','motivo','dados_anteriores','dados_novos','criado_em'],
  correcoes_medicamentos: ['id','registro_medicamento_id','usuario_domiciliar_id','motivo','situacao_anterior','situacao_nova','criado_em'],
  checkins_itens: ['checkin_id','rotina_item_id','rotina_id','concluido','resultado','snapshot_nome','snapshot_series','snapshot_repeticoes','snapshot_duracao_minutos','snapshot_duracao_segundos','snapshot_reconstituido'],
  alertas: ['id','paciente_id','fisioterapeuta_id','nivel_urgencia','status','checkin_id','ocorrencia_id'],
  agendamentos: ['id','paciente_id','fisioterapeuta_id','data_hora_inicio'],
};

for(const t of ['checkins','registros_medicamentos','ocorrencias','correcoes_checkins','correcoes_medicamentos'])colunasObrigatorias[t].push('autor_nome','autor_telefone','cuidador_id');
colunasObrigatorias.usuarios_domiciliares.push('equipe_paciente_id','versao_sessao');
async function verificarEstrutura(banco) {
  const [linhas] = await banco.query(`SELECT TABLE_NAME, COLUMN_NAME
    FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()`);
  const esquema = new Map();
  for (const linha of linhas) {
    if (!esquema.has(linha.TABLE_NAME)) esquema.set(linha.TABLE_NAME,new Set());
    esquema.get(linha.TABLE_NAME).add(linha.COLUMN_NAME);
  }
  const ausentes = tabelasObrigatorias.filter(nome=>!esquema.has(nome));
  const colunasAusentes = [];
  for(const [tabela,colunas] of Object.entries(colunasObrigatorias)) {
    if(!esquema.has(tabela)) continue;
    for(const coluna of colunas) if(!esquema.get(tabela).has(coluna))
      colunasAusentes.push(`${tabela}.${coluna}`);
  }
  if (ausentes.length || colunasAusentes.length) {
    throw new Error(`Banco incompatível com a API. Tabelas ausentes: ${ausentes.join(', ')||'nenhuma'}. `+
      `Colunas ausentes: ${colunasAusentes.join(', ')||'nenhuma'}. `+
      `Se o banco ja existe, execute as migrações necessárias (incluindo database/migracao_analise_ocorrencias.sql e database/migracao_versionamento_rotinas.sql e database/migracao_ciclo_rotinas.sql e database/migracao_rede_cuidado.sql e database/migracao_identificacoes.sql e database/migracao_mvp_frequencia.sql) com backup.`);
  }
  const [v] = await banco.query(`SELECT TABLE_NAME FROM information_schema.VIEWS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('vw_dashboard_pacientes','vw_resumo_medicamentos')`);
  if(v.length !== 2) throw new Error('Views do Cuidar+ ausentes. Restaure as views a partir de instalacao_limpa.sql sem recriar o banco.');
  return {tabelas:tabelasObrigatorias.length,views:2};
}

module.exports={verificarEstrutura,tabelasObrigatorias,colunasObrigatorias};
