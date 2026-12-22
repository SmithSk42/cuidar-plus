const {resolverAutor}=require('../services/identificacoes');
const autorRelato=require('../intermediarios/autor-relato');
const express = require('express');
const bcrypt = require('bcryptjs'); // Implementacao bcrypt ja usada pelo projeto.
const { createHash, randomBytes } = require('node:crypto');
const banco = require('../banco/conexao');
const { exigirAcessoDomiciliar } = require('../intermediarios/acesso-domiciliar');
const { buscarVinculosAtivos, prepararSessaoDomiciliar } = require('../services/sessao-domiciliar');
const { idPositivo, emailValido, inteiroEntre, requisicaoInvalida } = require('../utilitarios/validacao');

const {registrarAlertaDor}=require('../services/alertas-dor');
const rotasCuidado = express.Router();
const tentativasLogin = new Map();
const tokenHash = (valor) => createHash('sha256').update(valor).digest('hex');

function codigoValido(valor) {
  return typeof valor === 'string' && /^[a-f0-9]{64}$/.test(valor.trim().toLowerCase());
}

function falhaConvite(resposta, status, codigo, mensagem) {
  return resposta.status(status).json({ codigo, erro: mensagem });
}

rotasCuidado.post('/convite-status',async(req,res,next)=>{const codigo=req.body?.codigo_convite;if(!codigoValido(codigo))return requisicaoInvalida(res,'Código inválido.');try{const [rows]=await banco.execute(`SELECT modo,papel,CASE WHEN revogado_em IS NOT NULL THEN 'Revogado' WHEN usado_em IS NOT NULL THEN 'Utilizado' WHEN expira_em<=NOW() THEN 'Expirado' ELSE 'Pendente' END AS status FROM convites_cuidado WHERE token_hash=?`,[tokenHash(codigo.trim().toLowerCase())]);if(!rows.length)return res.status(404).json({erro:'Convite não encontrado.'});res.json(rows[0]);}catch(e){next(e);}});
// Montado em /api/cuidado; o caminho externo e POST /api/cuidado/ativar.
rotasCuidado.post('/ativar', async (req, res, next) => {
  // Mantem compatibilidade com convites antigos (?convite=) e aceita codigo_convite.
  const codigo = req.body?.codigo_convite ?? req.body?.convite;
  const dispositivo = req.body?.dispositivo === true;
  const senha = dispositivo ? randomBytes(32).toString('hex') : req.body?.senha;
  if (!codigoValido(codigo) || typeof senha !== 'string' || senha.length < 10 || Buffer.byteLength(senha,'utf8') > 72) {
    return requisicaoInvalida(res, 'Informe um codigo hexadecimal valido e uma senha de pelo menos 10 caracteres e no máximo 72 bytes.');
  }

  let conexao;
  try {
    // So calcula bcrypt apos confirmar um convite valido: evita gastar CPU em codigos aleatorios.
    conexao = await banco.getConnection();
    await conexao.beginTransaction();

    // O FOR UPDATE impede duas ativacoes concorrentes do mesmo convite.
    const [convites] = await conexao.execute(`
      SELECT id, paciente_id, nome_convidado, email, papel, autorizado_por, fisioterapeuta_id, usado_em, revogado_em, modo,
             (expira_em <= NOW()) AS expirado
        FROM convites_cuidado
       WHERE token_hash = ? LIMIT 1 FOR UPDATE
    `, [tokenHash(codigo.trim().toLowerCase())]);
    const convite = convites[0];
    if (!convite) {
      await conexao.rollback();
      return falhaConvite(res, 400, 'CONVITE_INVALIDO', 'Convite nao encontrado. Verifique o codigo recebido.');
    }
    if (convite.revogado_em) {
      await conexao.rollback();return falhaConvite(res,410,'CONVITE_REVOGADO','Este convite foi revogado. Peça outro à equipe.');
    }
    if ((convite.modo==='Dispositivo') !== dispositivo) {
      await conexao.rollback();return falhaConvite(res,400,'MODO_CONVITE','Selecione o tipo de acesso indicado pela equipe.');
    }
    const [pacientesAtivos]=await conexao.execute("SELECT id FROM pacientes WHERE id=? AND status='Ativo'",[convite.paciente_id]);
    if(!pacientesAtivos.length){await conexao.rollback();return falhaConvite(res,410,'CONVITE_INATIVO','Paciente indisponível.');}
    if (convite.usado_em) {
      await conexao.rollback();
      return falhaConvite(res, 409, 'CONVITE_UTILIZADO', 'Este convite ja foi utilizado. Entre com seu e-mail e senha.');
    }
    if (convite.expirado) {
      await conexao.rollback();
      return falhaConvite(res, 410, 'CONVITE_EXPIRADO', 'O convite expirou. Solicite um novo a equipe de fisioterapia.');
    }

    const [existentes] = await conexao.execute(
      'SELECT id,senha_hash,ativo,modo,equipe_paciente_id,versao_sessao,nome,email FROM usuarios_domiciliares WHERE email = ? LIMIT 1 FOR UPDATE', [convite.email]
    );
    if (existentes.length) {
      const u=existentes[0];
      const [papeis]=await conexao.execute('SELECT DISTINCT papel FROM vinculos_cuidado WHERE usuario_id=?',[u.id]);
      if(dispositivo||!u.ativo||u.modo!=='Conta'||u.equipe_paciente_id||convite.papel==='Cuidador'||papeis.some(v=>v.papel!==convite.papel)||!await bcrypt.compare(senha,u.senha_hash)){
        await conexao.rollback();return falhaConvite(res,403,'CONTA_EXISTENTE','Use a senha da conta individual vinculada ao convite.');
      }
      await conexao.execute(`INSERT INTO vinculos_cuidado(usuario_id,paciente_id,papel,status,pode_registrar) VALUES(?,?,?,'Ativo',?) ON DUPLICATE KEY UPDATE status='Ativo',revogado_em=NULL,pode_registrar=VALUES(pode_registrar)`,[u.id,convite.paciente_id,convite.papel,convite.papel!=='Familiar']);
      if(convite.autorizado_por)await conexao.execute('INSERT INTO autorizacoes_acesso(paciente_id,usuario_domiciliar_id,registrado_por_fisioterapeuta_id,concedente_nome,fundamento) VALUES(?,?,?,?,?)',[convite.paciente_id,u.id,convite.fisioterapeuta_id,convite.autorizado_por,'Convite autorizado']);
      await conexao.execute('UPDATE convites_cuidado SET usado_em=NOW(),token_cifrado=NULL WHERE id=?',[convite.id]);
      const vinculos=await buscarVinculosAtivos(conexao,u.id);await conexao.commit();return res.json(prepararSessaoDomiciliar(u,vinculos));
    }

    if(convite.papel==='Cuidador'){await conexao.rollback();return res.status(409).json({erro:'Solicite as credenciais da equipe ao fisioterapeuta.'});}
    if(!dispositivo&&senha.length<12){await conexao.rollback();return requisicaoInvalida(res,'Crie uma senha com pelo menos 12 caracteres.');}
    const senhaHash = await bcrypt.hash(senha, 12);
    const [criado] = await conexao.execute(
      'INSERT INTO usuarios_domiciliares (nome, email, senha_hash, modo) VALUES (?, ?, ?, ?)',
      [convite.nome_convidado, convite.email, senhaHash, convite.modo]
    );
    await conexao.execute(`
      INSERT INTO vinculos_cuidado (usuario_id, paciente_id, papel, status,pode_registrar)
      VALUES (?, ?, ?, 'Ativo',?)
    `, [criado.insertId, convite.paciente_id, convite.papel,convite.papel!=='Familiar']);
    if(convite.autorizado_por)await conexao.execute("INSERT INTO autorizacoes_acesso(paciente_id,usuario_domiciliar_id,registrado_por_fisioterapeuta_id,concedente_nome,fundamento) VALUES(?,?,?,?,?)",[convite.paciente_id,criado.insertId,convite.fisioterapeuta_id,convite.autorizado_por,'Convite autorizado']);
    await conexao.execute('UPDATE convites_cuidado SET usado_em = NOW(), token_cifrado=NULL WHERE id = ?', [convite.id]);
    const usuario = { id: criado.insertId, nome: convite.nome_convidado, email: convite.email, modo:convite.modo };
    const vinculos = await buscarVinculosAtivos(conexao, usuario.id);
    await conexao.commit();

    res.status(201).json(prepararSessaoDomiciliar(usuario, vinculos));
  } catch (erro) {
    if (conexao) await conexao.rollback().catch(() => {});
    if (erro.code === 'ER_DUP_ENTRY') {
      return falhaConvite(res, 409, 'CONTA_EXISTENTE',
        'A conta ou o vinculo ja existe. Entre com seu e-mail e senha.');
    }
    next(erro);
  } finally {
    conexao?.release();
  }
});

rotasCuidado.post('/login', async (req, res, next) => {
  const email = emailValido(req.body?.email);
  const senha = req.body?.senha;
  if (!email || typeof senha !== 'string' || !senha || Buffer.byteLength(senha, 'utf8') > 72) {
    return requisicaoInvalida(res, 'Informe e-mail e senha validos.');
  }

  const chave = `${req.ip}:${email}`;
  const agora = Date.now();
  for (const [k, v] of tentativasLogin) if (v.ate <= agora) tentativasLogin.delete(k);
  const controle = tentativasLogin.get(chave);
  if (controle && controle.ate > agora && controle.contagem >= 8) {
    return res.status(429).json({ erro: 'Muitas tentativas. Tente novamente em 15 minutos.' });
  }

  tentativasLogin.set(chave, { contagem: (controle?.contagem || 0) + 1, ate: controle?.ate || agora + 15 * 60_000 });
  try {
    const [linhas] = await banco.execute(
      'SELECT id, nome, email, senha_hash, ativo, modo, versao_sessao FROM usuarios_domiciliares WHERE email = ? LIMIT 1',
      [email]
    );
    const usuario = linhas[0];
    // Comparacao mesmo quando o e-mail nao existe dificulta enumeracao de contas.
    const hashFalso = '$2b$12$C6UzMDM.H6dfI/f/IKcEeOeG0C.BmT9T8xHlYfXLaZ5IrI0jOs5P6';
    const senhaCorreta = await bcrypt.compare(senha, usuario?.senha_hash || hashFalso);
    if (!usuario?.ativo || usuario.modo==='Dispositivo' || !senhaCorreta) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }
    tentativasLogin.delete(chave);
    const vinculos = await buscarVinculosAtivos(banco, usuario.id);
    res.json(prepararSessaoDomiciliar(usuario, vinculos));
  } catch (erro) {
    next(erro);
  }
});

// Valida o JWT e busca a conta/vinculos atuais ao reabrir o navegador ou PWA.
rotasCuidado.get('/sessao', exigirAcessoDomiciliar, async (req, res, next) => {
  try {
    const vinculos = await buscarVinculosAtivos(banco, req.usuarioDomiciliar.id);
    res.json({
      usuario: { id:req.usuarioDomiciliar.id,nome:req.usuarioDomiciliar.nome,email:req.usuarioDomiciliar.modo==='Dispositivo'?null:req.usuarioDomiciliar.email,modo:req.usuarioDomiciliar.modo,perfil:'domiciliar' },
      vinculos
    });
  } catch (erro) {
    next(erro);
  }
});

rotasCuidado.post('/aceitar-convite',exigirAcessoDomiciliar,async(req,res,next)=>{
  const codigo=req.body?.codigo_convite ?? req.body?.convite;
  if(!codigoValido(codigo))return requisicaoInvalida(res);
  let conn;
  try{
    conn=await banco.getConnection();await conn.beginTransaction();
    const [rows]=await conn.execute(`SELECT id,paciente_id,papel,email,autorizado_por,fisioterapeuta_id FROM convites_cuidado
      WHERE token_hash=? AND usado_em IS NULL AND revogado_em IS NULL AND modo='Conta' AND expira_em>NOW() LIMIT 1 FOR UPDATE`,[tokenHash(codigo.trim().toLowerCase())]);
    const convite=rows[0];
    if(req.usuarioDomiciliar.equipe_paciente_id||!convite||convite.papel==='Cuidador'||convite.email.toLowerCase()!==req.usuarioDomiciliar.email.toLowerCase()){
      await conn.rollback();return res.status(403).json({erro:'Este convite não pertence à sua conta ou expirou.'});
    }
    const [ativos]=await conn.execute("SELECT id FROM pacientes WHERE id=? AND status='Ativo'",[convite.paciente_id]);
    if(!ativos.length){await conn.rollback();return res.status(403).json({erro:'Paciente indisponível.'});}
    const [papeis]=await conn.execute('SELECT DISTINCT papel FROM vinculos_cuidado WHERE usuario_id=?',[req.usuarioDomiciliar.id]);
    if(papeis.some(v=>v.papel!==convite.papel)){await conn.rollback();return res.status(403).json({erro:'Use uma conta separada para este perfil.'});}
    await conn.execute(`INSERT INTO vinculos_cuidado(usuario_id,paciente_id,papel,status,pode_registrar)
      VALUES(?,?,?,'Ativo',?) ON DUPLICATE KEY UPDATE status='Ativo',papel=VALUES(papel),pode_registrar=VALUES(pode_registrar),revogado_em=NULL`,
      [req.usuarioDomiciliar.id,convite.paciente_id,convite.papel,convite.papel!=='Familiar']);
    if(convite.autorizado_por)await conn.execute("INSERT INTO autorizacoes_acesso(paciente_id,usuario_domiciliar_id,registrado_por_fisioterapeuta_id,concedente_nome,fundamento) VALUES(?,?,?,?,?)",[convite.paciente_id,req.usuarioDomiciliar.id,convite.fisioterapeuta_id,convite.autorizado_por,'Convite autorizado']);
    await conn.execute('UPDATE convites_cuidado SET usado_em=NOW(),token_cifrado=NULL WHERE id=?',[convite.id]);
    await conn.commit();res.json({mensagem:'Paciente vinculado à sua conta.'});
  }catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}
});

rotasCuidado.get('/meu-dia',exigirAcessoDomiciliar,async(req,res,next)=>{
  try{
    const [[{data_atual}]] = await banco.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS data_atual");
    const [rotinas]=await banco.execute(`SELECT p.id AS paciente_id,p.nome AS paciente,r.id AS rotina_id,r.titulo,r.versao,r.rotina_origem_id,r.revisao,
      CASE WHEN v.pode_ver_evolucao OR (v.pode_registrar AND v.papel<>'Familiar') THEN c.id END AS checkin_id,
      CASE WHEN v.pode_ver_evolucao OR (v.pode_registrar AND v.papel<>'Familiar') THEN c.autor_nome END AS autor_nome,
      CASE WHEN v.pode_ver_evolucao OR (v.pode_registrar AND v.papel<>'Familiar') THEN c.nivel_dor END AS nivel_dor,
      CASE WHEN v.pode_ver_evolucao OR (v.pode_registrar AND v.papel<>'Familiar') THEN c.observacoes_paciente END AS observacoes_paciente,
      (v.pode_registrar AND v.papel<>'Familiar') AS pode_registrar,v.pode_ver_medicamentos,v.pode_ver_evolucao
      FROM vinculos_cuidado v
      JOIN pacientes p ON p.id=v.paciente_id AND p.status='Ativo'
      JOIN rotinas r ON r.paciente_id=p.id AND r.status='Ativa'
        AND r.data_inicio<=CURDATE() AND (r.data_fim IS NULL OR r.data_fim>=CURDATE())
      AND (r.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),r.dias_semana)>0)
      LEFT JOIN checkins c ON c.paciente_id=p.id AND c.rotina_id=r.id AND c.data_registro=CURDATE()
      WHERE v.usuario_id=? AND v.status='Ativo' ORDER BY p.nome,r.titulo`,[req.usuarioDomiciliar.id]);
    if(!rotinas.length)return res.json({rotinas:[],data:data_atual});
    const ids=rotinas.map(r=>r.rotina_id);
    const [itens]=await banco.query(`SELECT ri.id AS rotina_item_id,ri.rotina_id,e.nome,e.descricao,
      ri.series,ri.repeticoes,ri.observacoes,ri.duracao_minutos,ri.duracao_segundos,CASE WHEN ci.rotina_item_id IS NOT NULL THEN COALESCE(ci.resultado,IF(ci.concluido,'Realizado','Nao_Realizado')) END AS resultado_registrado
      FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id
      LEFT JOIN checkins c ON c.rotina_id=ri.rotina_id AND c.data_registro=CURDATE()
      LEFT JOIN checkins_itens ci ON ci.checkin_id=c.id AND ci.rotina_item_id=ri.id
      WHERE ri.rotina_id IN (${ids.map(()=>'?').join(',')}) AND (ri.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),ri.dias_semana)>0) ORDER BY ri.ordem,ri.id`,ids);
    const mapa=new Map();for(const rotina of rotinas)mapa.set(rotina.rotina_id,{...rotina,itens:[],medicamentos:[]});
    for(const item of itens){const r=mapa.get(item.rotina_id);if(r)r.itens.push({...item,resultado_registrado:r.pode_registrar||r.pode_ver_evolucao?item.resultado_registrado:null});}
    const [remedios]=await banco.query(`SELECT rm.rotina_id, hm.id AS horario_id, hm.horario, mp.id AS medicamento_paciente_id,
      m.nome, m.apresentacao, mp.dose_informada,mp.via_administracao,mp.orientacao_prescrita,
      reg.id AS registro_id, reg.usuario_domiciliar_id AS registrado_por,
      reg.autor_nome,reg.situacao AS registro_situacao FROM rotinas_medicamentos rm
      JOIN medicamentos_pacientes mp ON mp.id=rm.medicamento_paciente_id AND mp.status='Ativo'
        AND mp.data_inicio<=CURDATE() AND (mp.data_fim IS NULL OR mp.data_fim>=CURDATE())
      JOIN medicamentos m ON m.id=mp.medicamento_id
      JOIN horarios_medicamentos hm ON hm.medicamento_paciente_id=mp.id AND hm.ativo=TRUE
      LEFT JOIN registros_medicamentos reg ON reg.horario_id=hm.id AND reg.data_programada=CURDATE()
      JOIN pacientes p ON p.id=mp.paciente_id AND p.status='Ativo'
    JOIN vinculos_cuidado v ON v.paciente_id=mp.paciente_id AND v.usuario_id=?
        AND v.status='Ativo' AND v.pode_ver_medicamentos=TRUE
      WHERE rm.rotina_id IN (${ids.map(()=>'?').join(',')})
      AND (hm.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),hm.dias_semana)>0)
      ORDER BY hm.horario`,[req.usuarioDomiciliar.id,...ids]);
    for(const med of remedios)mapa.get(med.rotina_id)?.medicamentos.push(med);
    res.json({rotinas:[...mapa.values()],data:data_atual});
  }catch(e){next(e);}
});

rotasCuidado.post('/checkins',exigirAcessoDomiciliar,autorRelato,async(req,res,next)=>{
  const rotinaId=idPositivo(req.body?.rotina_id),dor=req.body?.nivel_dor;
  const observacoes=req.body?.observacoes_paciente==null?'':req.body.observacoes_paciente;
  const marcacoes=req.body?.itens;
  if(!rotinaId||!inteiroEntre(dor,0,10)||typeof observacoes!=='string'||observacoes.length>255||!Array.isArray(marcacoes)||marcacoes.length>30)
    return requisicaoInvalida(res,'Informe rotina, nível de dor (0 a 10) e exercícios.');
  const marcados=new Map();
  for(const item of marcacoes){const id=idPositivo(item?.rotina_item_id);
    const situacao=['Realizado','Parcial','Nao_Realizado'].includes(item?.situacao)?item.situacao:
      (typeof item?.concluido==='boolean'?(item.concluido?'Realizado':'Nao_Realizado'):null);
    if(!id||!situacao||marcados.has(id))return requisicaoInvalida(res,'Lista de exercícios inválida.');
    marcados.set(id,situacao);
  }
  let conn;
  try{
    conn=await banco.getConnection();await conn.beginTransaction();
    const [p]=await conn.execute(`SELECT r.paciente_id,r.revisao,p.status FROM rotinas r
      JOIN pacientes p ON p.id=r.paciente_id
      JOIN vinculos_cuidado v ON v.paciente_id=p.id AND v.usuario_id=? AND v.status='Ativo' AND v.pode_registrar=TRUE AND v.papel<>'Familiar'
      WHERE r.id=? AND r.status='Ativa' AND r.data_inicio<=CURDATE()
      AND (r.data_fim IS NULL OR r.data_fim>=CURDATE())
      AND (r.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),r.dias_semana)>0) FOR UPDATE`,[req.usuarioDomiciliar.id,rotinaId]);
    if(!p.length||p[0].status!=='Ativo'){
      await conn.rollback();return res.status(403).json({erro:'Rotina não disponível para seu acompanhamento.'});
    }
    if(!inteiroEntre(req.body?.revisao,1,2147483647)||Number(req.body.revisao)!==Number(p[0].revisao)){
      await conn.rollback();return res.status(409).json({erro:'A rotina foi atualizada. Confira a nova programação antes de registrar.'});
    }
    const [itens]=await conn.execute("SELECT ri.id,e.nome,ri.series,ri.repeticoes,ri.duracao_minutos,ri.duracao_segundos FROM rotinas_itens ri JOIN exercicios e ON e.id=ri.exercicio_id WHERE ri.rotina_id=? AND (ri.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),ri.dias_semana)>0) ORDER BY ri.ordem,ri.id FOR UPDATE",[rotinaId]);
    if(!itens.length){await conn.rollback();return requisicaoInvalida(res,'Nenhum exercício programado nesta rotina hoje.');}
    if(itens.length!==marcados.size||itens.some(item=>!marcados.has(Number(item.id)))){
      await conn.rollback();return requisicaoInvalida(res,'Confirme todos os exercícios desta rotina.');
    }
    const [existente]=await conn.execute('SELECT id FROM checkins WHERE paciente_id=? AND rotina_id=? AND data_registro=CURDATE() LIMIT 1',[p[0].paciente_id,rotinaId]);
    if(existente.length){await conn.rollback();return res.status(409).json({erro:'Esta rotina já teve check-in hoje.'});}
    const autor = await resolverAutor(conn,req,p[0].paciente_id);
    const [gravado]=await conn.execute(`INSERT INTO checkins
      (cuidador_id,autor_nome,autor_telefone,paciente_id,rotina_id,registrado_por_usuario_id,origem_registro,data_registro,nivel_dor,observacoes_paciente)
      VALUES(?,?,?,?,?,?,'Aplicativo',CURDATE(),?,?)`,
      [...autor,p[0].paciente_id,rotinaId,req.usuarioDomiciliar.id,dor,observacoes.trim()||null]);
    for(const item of itens){
      await conn.execute(`INSERT INTO checkins_itens(checkin_id,rotina_item_id,rotina_id,concluido,resultado,motivo_nao_realizacao,snapshot_nome,snapshot_series,snapshot_repeticoes,snapshot_duracao_minutos,snapshot_duracao_segundos)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[gravado.insertId,item.id,rotinaId,marcados.get(Number(item.id))==='Realizado',marcados.get(Number(item.id)),
        marcados.get(Number(item.id))==='Parcial'?'Parcialmente realizado':null,item.nome,item.series,item.repeticoes,item.duracao_minutos,item.duracao_segundos??(item.duracao_minutos==null?null:item.duracao_minutos*60)]);
    }
    await registrarAlertaDor(conn,{checkinId:gravado.insertId,pacienteId:p[0].paciente_id,dor});
    await conn.commit();res.status(201).json({id:gravado.insertId,mensagem:'Check-in registrado. Seu fisioterapeuta poderá consultá-lo.'});
  }catch(e){if(conn)await conn.rollback();if(e.code==='ER_DUP_ENTRY')return res.status(409).json({erro:'Esta rotina já foi registrada hoje.'});if(e.status===400)return res.status(400).json({erro:e.message});next(e);}
  finally{conn?.release();}
});
rotasCuidado.post('/medicamentos/registrar',exigirAcessoDomiciliar,autorRelato,async(req,res,next)=>{
  const horarioId=idPositivo(req.body?.horario_id),situacao=req.body?.situacao;
  if(!horarioId||!['Administrado','Nao_Administrado','Adiado'].includes(situacao))return requisicaoInvalida(res,'Informe um horário e uma situação válida.');
  let conexao;
  try{
    conexao=await banco.getConnection();await conexao.beginTransaction();
    const [registros]=await conexao.execute(`SELECT hm.id AS horario_id,mp.id AS medicamento_paciente_id,mp.paciente_id
    FROM horarios_medicamentos hm JOIN medicamentos_pacientes mp ON mp.id=hm.medicamento_paciente_id
    JOIN pacientes p ON p.id=mp.paciente_id AND p.status='Ativo'
    JOIN vinculos_cuidado v ON v.paciente_id=mp.paciente_id AND v.usuario_id=? AND v.status='Ativo' AND v.pode_registrar=TRUE AND v.papel<>'Familiar' AND v.pode_ver_medicamentos=TRUE
    JOIN rotinas_medicamentos rm ON rm.medicamento_paciente_id=mp.id
    JOIN rotinas r ON r.id=rm.rotina_id AND r.status='Ativa' AND r.data_inicio<=CURDATE() AND (r.data_fim IS NULL OR r.data_fim>=CURDATE())
      AND (r.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),r.dias_semana)>0)
    WHERE hm.id=? AND hm.ativo=TRUE AND mp.status='Ativo' AND mp.data_inicio<=CURDATE()
    AND (mp.data_fim IS NULL OR mp.data_fim>=CURDATE())
    AND (hm.dias_semana IS NULL OR FIND_IN_SET(ELT(WEEKDAY(CURDATE())+1,'Seg','Ter','Qua','Qui','Sex','Sab','Dom'),hm.dias_semana)>0)
    LIMIT 1 FOR UPDATE`,[req.usuarioDomiciliar.id,horarioId]);
    const item=registros[0];if(!item){await conexao.rollback();return res.status(403).json({erro:'Horário não disponível para esta conta.'});}
    const [existentes]=await conexao.execute('SELECT id FROM registros_medicamentos WHERE horario_id=? AND data_programada=CURDATE() FOR UPDATE',[horarioId]);
    if(existentes.length){await conexao.rollback();return res.status(409).json({erro:'Este horário já foi registrado hoje.'});}
    const autor = await resolverAutor(conexao,req,item.paciente_id);
    await conexao.execute(`INSERT INTO registros_medicamentos(cuidador_id,autor_nome,autor_telefone,horario_id,medicamento_paciente_id,paciente_id,data_programada,horario_programado,situacao,data_hora_real,usuario_domiciliar_id,origem_registro)
      SELECT ?,?,?,hm.id,mp.id,mp.paciente_id,CURDATE(),hm.horario,?,CASE WHEN ?='Administrado' THEN NOW() ELSE NULL END,?,'Aplicativo'
      FROM horarios_medicamentos hm JOIN medicamentos_pacientes mp ON mp.id=hm.medicamento_paciente_id WHERE hm.id=?`,[...autor,situacao,situacao,req.usuarioDomiciliar.id,horarioId]);
    await conexao.commit();res.status(201).json({mensagem:'Situação informada. O registro não substitui a prescrição.'});
  }catch(e){if(conexao)await conexao.rollback();if(e.code==='ER_DUP_ENTRY')return res.status(409).json({erro:'Horário já registrado hoje.'});if(e.status===400)return res.status(400).json({erro:e.message});next(e);}finally{conexao?.release();}
});
module.exports={rotasCuidado};
