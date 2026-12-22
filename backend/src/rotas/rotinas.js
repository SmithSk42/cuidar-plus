const express=require('express');
const banco=require('../banco/conexao');
const {exigirAutenticacao}=require('../intermediarios/autenticacao');
const {idPositivo,texto,dataValida,inteiroEntre,requisicaoInvalida}=require('../utilitarios/validacao');
const {dadosExercicio,editarExercicio}=require('../services/catalogo-exercicios');
const {parametrosExercicio}=require('../services/parametros-exercicio');
const rotasRotinas=express.Router();
rotasRotinas.use(exigirAutenticacao);
const diasPermitidos=['Seg','Ter','Qua','Qui','Sex','Sab','Dom'];
function validarDias(dias){return Array.isArray(dias)&&dias.length>=1&&dias.length<=7&&new Set(dias).size===dias.length&&dias.every(d=>diasPermitidos.includes(d));}
function normalizarDias(dias){return dias.length===7?null:dias.join(',');}
function prescricaoIgual(anterior,novo){
  const campos=['prescritor_nome','referencia_prescricao','orientacao_prescrita','dose_informada','via_administracao','frequencia_texto'];
  const dias=v=>v==null?diasPermitidos.join(','):diasPermitidos.filter(d=>(Array.isArray(v)?v:String(v).split(',')).includes(d)).join(',');
  const horariosAntigos=anterior.horarios.map(h=>`${h.horario}:${dias(h.dias_semana)}`).sort();
  const horariosNovos=novo.horarios.map((h,i)=>`${h}:${dias(novo.dias_por_horario?.[i]||novo.dias_semana)}`).sort();
  return campos.every(c=>String(anterior[c]||'').trim()===String(novo[c]||'').trim())&&JSON.stringify(horariosAntigos)===JSON.stringify(horariosNovos);
}
function horarioValido(h){return typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);}
rotasRotinas.get('/exercicios',async(req,res,next)=>{try{
  const [itens]=await banco.execute(`SELECT e.id,e.nome,e.descricao,e.categoria,e.fisioterapeuta_id,e.exercicio_origem_id,e.ativo FROM exercicios e
    WHERE e.ativo=TRUE AND (e.fisioterapeuta_id=? OR (e.fisioterapeuta_id IS NULL AND NOT EXISTS (
      SELECT 1 FROM exercicios x WHERE x.fisioterapeuta_id=? AND x.exercicio_origem_id=e.id AND x.ativo=TRUE))) ORDER BY e.nome`,[req.usuario.id,req.usuario.id]);
  res.json({exercicios:itens});}catch(e){next(e);}});
rotasRotinas.post('/exercicios',async(req,res,next)=>{
  const dados=dadosExercicio(req.body);
  if(!dados)return requisicaoInvalida(res,'Informe nome, descrição e categoria.');
  try{const [r]=await banco.execute('INSERT INTO exercicios(nome,descricao,categoria,fisioterapeuta_id) VALUES(?,?,?,?)',[dados.nome,dados.descricao,dados.categoria,req.usuario.id]);res.status(201).json({id:r.insertId,...dados,fisioterapeuta_id:req.usuario.id,ativo:1,mensagem:'Exercício adicionado.'});}
  catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({erro:'Exercício já cadastrado.'});next(e);}
});
rotasRotinas.put('/exercicios/:exercicioId',async(req,res,next)=>{
  const id=idPositivo(req.params.exercicioId),dados=dadosExercicio(req.body);
  if(!id||!dados)return requisicaoInvalida(res,'Informe exercício, nome, descrição e categoria válidos.');
  try{const r=await editarExercicio(banco,req.usuario.id,id,dados);res.status(r.status).json(r.erro?{erro:r.erro}:r.exercicio);}catch(e){next(e);}
});
rotasRotinas.get('/medicamentos',async(_req,res,next)=>{try{const [itens]=await banco.execute('SELECT id,nome,apresentacao FROM medicamentos ORDER BY nome');res.json({medicamentos:itens});}catch(e){next(e);}});
rotasRotinas.post('/medicamentos',async(req,res,next)=>{
  const nome=texto(req.body?.nome,150),apresentacao=req.body?.apresentacao?texto(req.body.apresentacao,120):null;
  if(!nome||(req.body?.apresentacao&&!apresentacao))return requisicaoInvalida(res,'Nome ou apresentação inválidos.');
  try{const [r]=await banco.execute('INSERT INTO medicamentos(nome,apresentacao) VALUES(?,?)',[nome,apresentacao]);res.status(201).json({id:r.insertId,nome});}
  catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({erro:'Medicamento já cadastrado.'});next(e);}
});
rotasRotinas.get('/',async(req,res,next)=>{
  const paciente=idPositivo(req.query.paciente_id);if(!paciente)return requisicaoInvalida(res,'Informe paciente_id.');
  try{const [p]=await banco.execute('SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=?',[paciente,req.usuario.id]);if(!p.length)return res.status(404).json({erro:'Paciente não encontrado.'});
  const [rotinas]=await banco.execute(`SELECT r.id,r.titulo,r.versao,r.rotina_origem_id,r.revisao,CASE WHEN r.substituida_por IS NOT NULL THEN 'Substituida' WHEN r.status='Ativa' AND r.data_fim<CURDATE() THEN 'Concluida' ELSE r.status END AS status,DATE_FORMAT(r.data_inicio,'%Y-%m-%d') AS data_inicio,DATE_FORMAT(r.data_fim,'%Y-%m-%d') AS data_fim,
  (SELECT COUNT(*) FROM rotinas_itens ri WHERE ri.rotina_id=r.id) AS total_exercicios,
  (SELECT COUNT(*) FROM rotinas_medicamentos rm WHERE rm.rotina_id=r.id) AS total_medicamentos FROM rotinas r WHERE r.paciente_id=? AND r.fisioterapeuta_id=? ORDER BY r.data_inicio DESC`,[paciente,req.usuario.id]);
  // Reúne os medicamentos e horários associados a cada rotina do profissional.
  // A filtragem por paciente e fisioterapeuta é obrigatória para proteger os dados clínicos.
  const [programacoes]=await banco.execute(`
    SELECT rm.rotina_id,
           mp.id AS medicamento_paciente_id,
           m.nome,
           m.apresentacao,
           mp.dose_informada,
           mp.via_administracao,
           mp.frequencia_texto,
           mp.orientacao_prescrita,
           mp.status AS status_medicamento,
           hm.horario,
           hm.dias_semana
      FROM rotinas_medicamentos rm
      JOIN rotinas r ON r.id=rm.rotina_id
      JOIN medicamentos_pacientes mp
        ON mp.id=rm.medicamento_paciente_id AND mp.paciente_id=r.paciente_id
      JOIN medicamentos m ON m.id=mp.medicamento_id
      LEFT JOIN horarios_medicamentos hm
        ON hm.medicamento_paciente_id=mp.id AND hm.ativo=TRUE
     WHERE r.paciente_id=? AND r.fisioterapeuta_id=?
     ORDER BY rm.rotina_id DESC,m.nome,hm.horario`,[paciente,req.usuario.id]);
  const rotinasPorId=new Map(rotinas.map(r=>[Number(r.id),{...r,medicamentos:[]}]));
  const medicamentosPorPrescricao=new Map();
  for(const item of programacoes){
    const rotina=rotinasPorId.get(Number(item.rotina_id));
    if(!rotina)continue;
    const chave=`${item.rotina_id}:${item.medicamento_paciente_id}`;
    let medicamento=medicamentosPorPrescricao.get(chave);
    if(!medicamento){
      medicamento={
        medicamento_paciente_id:item.medicamento_paciente_id,
        nome:item.nome,
        apresentacao:item.apresentacao,
        dose_informada:item.dose_informada,
        via_administracao:item.via_administracao,
        frequencia_texto:item.frequencia_texto,
        orientacao_prescrita:item.orientacao_prescrita,
        status:item.status_medicamento,
        horarios:[]
      };
      rotina.medicamentos.push(medicamento);
      medicamentosPorPrescricao.set(chave,medicamento);
    }
    if(item.horario!==null){
      medicamento.horarios.push({
        horario:String(item.horario).slice(0,5),
        dias_semana:item.dias_semana
      });
    }
  }
  res.json({rotinas:[...rotinasPorId.values()]});}catch(e){next(e);}
});
async function salvarRotina(req,res,next){
  const editar=req.params.rotinaId!==undefined;const rotinaId=editar?idPositivo(req.params.rotinaId):null;
  if((editar&&!rotinaId)||(Array.isArray(req.body?.medicamentos)&&req.body.medicamentos.length&&req.body?.confirmou_prescricao!==true))return requisicaoInvalida(res,'Confirme a prescrição e a rotina.');
  const paciente=idPositivo(req.body?.paciente_id),titulo=texto(req.body?.titulo,100),inicio=req.body?.data_inicio,fim=req.body?.data_fim||null;
  const itens=req.body?.itens||[],medicamentos=req.body?.medicamentos||[];
  const preservarMedicamentos=editar&&req.body?.medicamentos===undefined;
  if(!paciente||!titulo||!dataValida(inicio)||(fim&&(!dataValida(fim)||fim<inicio))||!Array.isArray(itens)||!Array.isArray(medicamentos)||itens.length>30||medicamentos.length>20||(!itens.length&&!medicamentos.length&&!preservarMedicamentos))return requisicaoInvalida(res,'Informe paciente, título, datas válidas e ao menos uma atividade.');
  const idsEx=new Set(),idsMed=new Set(),parametros=new Map();
  for(const i of itens){const id=idPositivo(i?.exercicio_id);const param=parametrosExercicio(i);if(!id||idsEx.has(id)||!param||!validarDias(i.dias_semana)|| (i.observacoes&&!texto(i.observacoes,150)))return requisicaoInvalida(res,'Exercícios duplicados ou programação inválida.');idsEx.add(id);parametros.set(id,param);}
  for(const m of medicamentos){const id=idPositivo(m?.medicamento_id),horarios=m?.horarios;
    if(!id||idsMed.has(id)||!texto(m.prescritor_nome,150)||(m.referencia_prescricao&&!texto(m.referencia_prescricao,200))||!texto(m.orientacao_prescrita,500)||!texto(m.dose_informada,100)||!texto(m.via_administracao,80)||!texto(m.frequencia_texto,120)||!validarDias(m.dias_semana)||!Array.isArray(horarios)||horarios.length<1||horarios.length>12||new Set(horarios).size!==horarios.length||!horarios.every(horarioValido)||(m.dias_por_horario!==undefined&&(!Array.isArray(m.dias_por_horario)||m.dias_por_horario.length!==horarios.length||!m.dias_por_horario.every(validarDias))))return requisicaoInvalida(res,'Confira os dados da prescrição existente e seus horários.');
    idsMed.add(id);
  }
  let conexao;
  try{
    conexao=await banco.getConnection();await conexao.beginTransaction();
    const [p]=await conexao.execute("SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=? AND status='Ativo' FOR UPDATE",[paciente,req.usuario.id]);
    if(!p.length){await conexao.rollback();return res.status(404).json({erro:'Paciente ativo não encontrado.'});}
    if(idsEx.size){const lista=[...idsEx];const [a]=await conexao.query(`SELECT id,exercicio_origem_id FROM exercicios WHERE id IN (${lista.map(()=>'?').join(',')}) AND (fisioterapeuta_id IS NULL OR fisioterapeuta_id=?)`,[...lista,req.usuario.id]);if(a.length!==lista.length){await conexao.rollback();return requisicaoInvalida(res,'Exercício inexistente ou não autorizado.');}
      const origens = new Set(a.map(ex => Number(ex.exercicio_origem_id ?? ex.id)));
      if (origens.size !== lista.length) {
        await conexao.rollback();
        return requisicaoInvalida(res,'A rotina já contém outra versão do mesmo exercício.');
      }
    }
    if(idsMed.size){const lista=[...idsMed];const [a]=await conexao.query(`SELECT id FROM medicamentos WHERE id IN (${lista.map(()=>'?').join(',')})`,lista);if(a.length!==lista.length){await conexao.rollback();return requisicaoInvalida(res,'Medicamento inexistente.');}}
    let inicioEfetivo=inicio, antiga=null, novaVersao=false, destino, versao=1, revisao=1;
    let prescricoesAntigas=[];
    if(editar){
      const [originais]=await conexao.execute(`SELECT id,status,versao,rotina_origem_id,revisao,DATE_FORMAT(data_inicio,'%Y-%m-%d') AS inicio,DATE_FORMAT(data_fim,'%Y-%m-%d') AS fim,dias_semana,substituida_por FROM rotinas WHERE id=? AND paciente_id=? AND fisioterapeuta_id=? FOR UPDATE`,[rotinaId,paciente,req.usuario.id]);antiga=originais[0];
      const [[datas]]=await conexao.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS hoje");
      if(!antiga||antiga.status!=='Ativa'||antiga.substituida_por||(antiga.fim&&antiga.fim<datas.hoje)){await conexao.rollback();return res.status(409).json({erro:'Rotina encerrada ou não encontrada.'});}
      if(req.body?.revisao!==undefined&&Number(req.body.revisao)!==Number(antiga.revisao)){await conexao.rollback();return res.status(409).json({erro:'A rotina foi alterada. Reabra a edição para consultar a programação atual.'});}
      // O bloqueio da rotina e do paciente serializa edição e check-in.
      const [[reg]]=await conexao.execute("SELECT COUNT(*) AS total,DATE_FORMAT(MAX(data_registro),'%Y-%m-%d') AS ultimo FROM checkins WHERE rotina_id=?",[rotinaId]);
      novaVersao=Number(reg.total)>0 || antiga.inicio<datas.hoje;
      if(novaVersao){
        inicioEfetivo=[inicio,datas.hoje].sort().at(-1);
        if(fim&&fim<inicioEfetivo){await conexao.rollback();return requisicaoInvalida(res,'A data final deve incluir a nova data de início: '+inicioEfetivo);}
        versao=Number(antiga.versao)+1;
      }else{versao=Number(antiga.versao);revisao=Number(antiga.revisao)+1;}
      const [linhas]=await conexao.execute(`SELECT mp.id,mp.medicamento_id,mp.prescritor_nome,mp.referencia_prescricao,mp.orientacao_prescrita,mp.dose_informada,mp.via_administracao,mp.frequencia_texto,mp.status,hm.horario,hm.dias_semana
        FROM rotinas_medicamentos rm JOIN medicamentos_pacientes mp ON mp.id=rm.medicamento_paciente_id AND mp.paciente_id=rm.paciente_id
        LEFT JOIN horarios_medicamentos hm ON hm.medicamento_paciente_id=mp.id AND hm.ativo=TRUE
        WHERE rm.rotina_id=? ORDER BY mp.id,hm.horario`,[rotinaId]);
      const mapa=new Map();for(const linha of linhas){if(!mapa.has(linha.id))mapa.set(linha.id,{...linha,horarios:[]});if(linha.horario!=null)mapa.get(linha.id).horarios.push({horario:String(linha.horario).slice(0,5),dias_semana:linha.dias_semana});}
      prescricoesAntigas=[...mapa.values()];
      if(preservarMedicamentos&&!itens.length&&!prescricoesAntigas.length){await conexao.rollback();return requisicaoInvalida(res,'Informe ao menos uma atividade.');}
      if(novaVersao){
        const [r]=await conexao.execute('INSERT INTO rotinas(paciente_id,fisioterapeuta_id,titulo,data_inicio,data_fim,dias_semana,rotina_origem_id,versao) VALUES(?,?,?,?,?,?,?,?)',[paciente,req.usuario.id,titulo,inicioEfetivo,fim,antiga.dias_semana||null,antiga.rotina_origem_id||rotinaId,versao]);destino=r.insertId;
        // Mantém a vigência histórica até o último check-in, inclusive se registrado hoje.
        await conexao.execute(`UPDATE rotinas SET status='Substituida',substituida_por=?,data_fim=GREATEST(data_inicio,COALESCE(?,data_inicio),LEAST(COALESCE(data_fim,DATE_SUB(?,INTERVAL 1 DAY)),DATE_SUB(?,INTERVAL 1 DAY))) WHERE id=?`,[destino,reg.ultimo,datas.hoje,datas.hoje,rotinaId]);
      }else{
        destino=rotinaId;
        await conexao.execute('UPDATE rotinas SET titulo=?,data_inicio=?,data_fim=?,revisao=? WHERE id=?',[titulo,inicioEfetivo,fim,revisao,destino]);
        // Sem check-ins, mantém os IDs dos exercícios existentes e remove só os excluídos.
        if(idsEx.size)await conexao.query(`DELETE FROM rotinas_itens WHERE rotina_id=? AND exercicio_id NOT IN (${[...idsEx].map(()=>'?').join(',')})`,[destino,...idsEx]);
        else await conexao.execute('DELETE FROM rotinas_itens WHERE rotina_id=?',[destino]);
      }
    }else{
      const [r]=await conexao.execute('INSERT INTO rotinas(paciente_id,fisioterapeuta_id,titulo,data_inicio,data_fim) VALUES(?,?,?,?,?)',[paciente,req.usuario.id,titulo,inicioEfetivo,fim]);destino=r.insertId;
      await conexao.execute('UPDATE rotinas SET rotina_origem_id=? WHERE id=?',[destino,destino]);
    }
    for(const [ordem,i] of itens.entries())await conexao.execute(`INSERT INTO rotinas_itens(rotina_id,exercicio_id,series,repeticoes,observacoes,dias_semana,ordem,duracao_minutos,duracao_segundos) VALUES(?,?,?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE series=VALUES(series),repeticoes=VALUES(repeticoes),observacoes=VALUES(observacoes),dias_semana=VALUES(dias_semana),ordem=VALUES(ordem),duracao_minutos=VALUES(duracao_minutos),duracao_segundos=VALUES(duracao_segundos)`,[destino,i.exercicio_id,parametros.get(Number(i.exercicio_id)).series,parametros.get(Number(i.exercicio_id)).repeticoes,i.observacoes?.trim()||null,normalizarDias(i.dias_semana),ordem+1,parametros.get(Number(i.exercicio_id)).duracao_minutos,parametros.get(Number(i.exercicio_id)).duracao_segundos]);
    const vincular=async id=>conexao.execute('INSERT INTO rotinas_medicamentos(rotina_id,medicamento_paciente_id,paciente_id) VALUES(?,?,?)',[destino,id,paciente]);
    if(preservarMedicamentos){
      if(novaVersao)await conexao.execute('INSERT INTO rotinas_medicamentos(rotina_id,medicamento_paciente_id,paciente_id) SELECT ?,medicamento_paciente_id,paciente_id FROM rotinas_medicamentos WHERE rotina_id=?',[destino,rotinaId]);
    }else{
      // Reutiliza a mesma prescrição e os mesmos horários quando não houve mudança.
      // Uma alteração explícita cria outra prescrição, sem alterar registros anteriores.
      const manter=new Set();
      for(const m of medicamentos){
        const anterior=prescricoesAntigas.find(a=>Number(a.medicamento_id)===Number(m.medicamento_id));
        if(anterior&&prescricaoIgual(anterior,m)){
          manter.add(anterior.id);if(novaVersao)await vincular(anterior.id);continue;
        }
        if(anterior){
          const [[uso]]=await conexao.execute('SELECT COUNT(*) AS total FROM registros_medicamentos WHERE medicamento_paciente_id=? AND data_programada>=CURDATE()',[anterior.id]);
          if(Number(uso.total)>0){await conexao.rollback();return res.status(409).json({erro:'Já existe registro de hoje para este medicamento. Não altere sua programação no mesmo dia; revise a prescrição com a equipe.'});}
        }
        const [pr]=await conexao.execute(`INSERT INTO medicamentos_pacientes(paciente_id,medicamento_id,registrado_por_fisioterapeuta_id,prescritor_nome,referencia_prescricao,orientacao_prescrita,dose_informada,via_administracao,frequencia_texto,data_inicio,data_fim)
          VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[paciente,m.medicamento_id,req.usuario.id,m.prescritor_nome.trim(),m.referencia_prescricao?.trim()||null,m.orientacao_prescrita.trim(),m.dose_informada.trim(),m.via_administracao.trim(),m.frequencia_texto.trim(),inicioEfetivo,fim]);
        await vincular(pr.insertId);
        for(const [indice,horario] of m.horarios.entries())await conexao.execute('INSERT INTO horarios_medicamentos(medicamento_paciente_id,horario,dias_semana) VALUES(?,?,?)',[pr.insertId,`${horario}:00`,normalizarDias(m.dias_por_horario?.[indice]||m.dias_semana)]);
      }
      if(editar&&!novaVersao)for(const anterior of prescricoesAntigas)if(!manter.has(anterior.id))await conexao.execute('DELETE FROM rotinas_medicamentos WHERE rotina_id=? AND medicamento_paciente_id=?',[destino,anterior.id]);
    }
    await conexao.commit();res.status(editar?200:201).json({id:destino,versao,revisao,nova_versao:novaVersao,data_inicio:inicioEfetivo,mensagem:editar?(novaVersao?'Nova versão '+versao+' criada. Histórico preservado.':'Rotina atualizada sem criar nova versão.'):'Rotina salva com exercícios e medicamentos.'});
  }catch(e){if(conexao)await conexao.rollback();next(e);}finally{conexao?.release();}
}
rotasRotinas.post('/',salvarRotina);
rotasRotinas.put('/:rotinaId',salvarRotina);

rotasRotinas.patch('/:rotinaId/status', async(req,res,next)=>{
 const id=idPositivo(req.params.rotinaId), {acao,motivo,observacoes='',revisao}=req.body||{};
 const motivos=['Alta fisioterapêutica','Tratamento concluído','Interrupção do tratamento','Necessidade de reavaliação','Outro motivo'];
 if(!id||!['suspender','retomar','encerrar'].includes(acao)||!Number.isSafeInteger(revisao)||typeof observacoes!=='string'||observacoes.trim().length>1000||(acao!=='retomar'&&(!motivos.includes(motivo)||(motivo==='Outro motivo'&&!observacoes.trim()))))return requisicaoInvalida(res,'Informe ação, revisão e motivo válidos.');
 let conn;
 try{
  conn=await banco.getConnection();await conn.beginTransaction();
  const [rows]=await conn.execute(`SELECT r.id,r.status,r.revisao,r.substituida_por,(r.data_fim<CURDATE()) AS vencida,p.status AS paciente_status FROM rotinas r JOIN pacientes p ON p.id=r.paciente_id WHERE r.id=? AND r.fisioterapeuta_id=? FOR UPDATE`,[id,req.usuario.id]);
  const r=rows[0];
  if(!r){await conn.rollback();return res.status(404).json({erro:'Rotina não encontrada.'});}
  const permitida=acao==='suspender'?r.status==='Ativa':acao==='retomar'?r.status==='Suspensa':['Ativa','Suspensa'].includes(r.status);
  if(!permitida||r.substituida_por||Number(r.revisao)!==revisao||(acao!=='encerrar'&&(r.vencida||r.paciente_status!=='Ativo'))){await conn.rollback();return res.status(409).json({erro:'A rotina mudou ou não permite esta ação. Atualize a página.'});}
  const status={suspender:'Suspensa',retomar:'Ativa',encerrar:'Encerrada'}[acao];
  if(acao==='retomar')await conn.execute("UPDATE rotinas_interrupcoes SET retomada_em=NOW() WHERE rotina_id=? AND tipo='Suspensao' AND retomada_em IS NULL",[id]);
  else await conn.execute('INSERT INTO rotinas_interrupcoes(rotina_id,tipo,motivo,observacoes) VALUES(?,?,?,?)',[id,acao==='suspender'?'Suspensao':'Encerramento',motivo,observacoes.trim()||null]);
  await conn.execute('UPDATE rotinas SET status=?,revisao=revisao+1 WHERE id=?',[status,id]);
  await conn.commit();res.json({id,status,revisao:revisao+1});
 }catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}
});

// Clientes antigos devem atualizar a interface para enviar a programação completa.
rotasRotinas.patch('/:rotinaId',(_req,res)=>res.status(409).json({erro:'Atualize o aplicativo para editar a rotina completa.'}));
module.exports={rotasRotinas};
