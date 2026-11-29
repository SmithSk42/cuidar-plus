const express=require('express');
const banco=require('../banco/conexao');
const {exigirAutenticacao}=require('../intermediarios/autenticacao');
const {idPositivo,texto,dataValida,inteiroEntre,requisicaoInvalida}=require('../utilitarios/validacao');
const rotasRotinas=express.Router();
rotasRotinas.use(exigirAutenticacao);
const diasPermitidos=['Seg','Ter','Qua','Qui','Sex','Sab','Dom'];
function validarDias(dias){return Array.isArray(dias)&&dias.length>=1&&dias.length<=7&&new Set(dias).size===dias.length&&dias.every(d=>diasPermitidos.includes(d));}
function normalizarDias(dias){return dias.length===7?null:dias.join(',');}
function horarioValido(h){return typeof h==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(h);}
rotasRotinas.get('/exercicios',async(_req,res,next)=>{try{const [itens]=await banco.execute('SELECT id,nome,descricao,categoria FROM exercicios ORDER BY nome');res.json({exercicios:itens});}catch(e){next(e);}});
rotasRotinas.post('/exercicios',async(req,res,next)=>{
  const nome=texto(req.body?.nome,100),descricao=texto(req.body?.descricao,255),categoria=req.body?.categoria;
  if(!nome||!descricao||!['Alongamento','Fortalecimento','Mobilidade','Respiratorio','Outros'].includes(categoria))return requisicaoInvalida(res,'Informe nome, descrição e categoria.');
  try{const [r]=await banco.execute('INSERT INTO exercicios(nome,descricao,categoria) VALUES(?,?,?)',[nome,descricao,categoria]);res.status(201).json({id:r.insertId,nome,mensagem:'Exercício adicionado.'});}
  catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({erro:'Exercício já cadastrado.'});next(e);}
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
  const [rotinas]=await banco.execute(`SELECT r.id,r.titulo,CASE WHEN r.substituida_por IS NOT NULL THEN 'Substituida' WHEN r.status='Ativa' AND r.data_fim<CURDATE() THEN 'Concluida' ELSE r.status END AS status,DATE_FORMAT(r.data_inicio,'%Y-%m-%d') AS data_inicio,DATE_FORMAT(r.data_fim,'%Y-%m-%d') AS data_fim,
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
  if(editar&&(!rotinaId||(req.body?.medicamentos?.length&&req.body?.confirmou_prescricao!==true)))return requisicaoInvalida(res,'Confirme a prescrição e a rotina.');
  const paciente=idPositivo(req.body?.paciente_id),titulo=texto(req.body?.titulo,100),inicio=req.body?.data_inicio,fim=req.body?.data_fim||null;
  const itens=req.body?.itens||[],medicamentos=req.body?.medicamentos||[];
  if(!paciente||!titulo||!dataValida(inicio)||(fim&&(!dataValida(fim)||fim<inicio))||!Array.isArray(itens)||!Array.isArray(medicamentos)||itens.length>30||medicamentos.length>20||(!itens.length&&!medicamentos.length))return requisicaoInvalida(res,'Informe paciente, título, datas válidas e ao menos uma atividade.');
  const idsEx=new Set(),idsMed=new Set();
  for(const i of itens){const id=idPositivo(i?.exercicio_id);if(!id||idsEx.has(id)||!inteiroEntre(i.series,1,50)||!inteiroEntre(i.repeticoes,1,1000)||(i.duracao_minutos!=null&&!inteiroEntre(i.duracao_minutos,1,1440))||!validarDias(i.dias_semana)|| (i.observacoes&&!texto(i.observacoes,150)))return requisicaoInvalida(res,'Exercícios duplicados ou programação inválida.');idsEx.add(id);}
  for(const m of medicamentos){const id=idPositivo(m?.medicamento_id),horarios=m?.horarios;
    if(!id||idsMed.has(id)||!texto(m.prescritor_nome,150)||(m.referencia_prescricao&&!texto(m.referencia_prescricao,200))||!texto(m.orientacao_prescrita,500)||!texto(m.dose_informada,100)||!texto(m.via_administracao,80)||!texto(m.frequencia_texto,120)||!validarDias(m.dias_semana)||!Array.isArray(horarios)||horarios.length<1||horarios.length>12||new Set(horarios).size!==horarios.length||!horarios.every(horarioValido)||(m.dias_por_horario!==undefined&&(!Array.isArray(m.dias_por_horario)||m.dias_por_horario.length!==horarios.length||!m.dias_por_horario.every(validarDias))))return requisicaoInvalida(res,'Confira os dados da prescrição existente e seus horários.');
    idsMed.add(id);
  }
  let conexao;
  try{
    conexao=await banco.getConnection();await conexao.beginTransaction();
    const [p]=await conexao.execute("SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=? AND status='Ativo' FOR UPDATE",[paciente,req.usuario.id]);
    if(!p.length){await conexao.rollback();return res.status(404).json({erro:'Paciente ativo não encontrado.'});}
    if(idsEx.size){const lista=[...idsEx];const [a]=await conexao.query(`SELECT id FROM exercicios WHERE id IN (${lista.map(()=>'?').join(',')})`,lista);if(a.length!==lista.length){await conexao.rollback();return requisicaoInvalida(res,'Exercício inexistente.');}}
    if(idsMed.size){const lista=[...idsMed];const [a]=await conexao.query(`SELECT id FROM medicamentos WHERE id IN (${lista.map(()=>'?').join(',')})`,lista);if(a.length!==lista.length){await conexao.rollback();return requisicaoInvalida(res,'Medicamento inexistente.');}}
    let inicioEfetivo=inicio;let antiga=null;
    if(editar){
      const [originais]=await conexao.execute(`SELECT id,status,DATE_FORMAT(data_inicio,'%Y-%m-%d') AS inicio,DATE_FORMAT(data_fim,'%Y-%m-%d') AS fim,dias_semana,substituida_por FROM rotinas WHERE id=? AND paciente_id=? AND fisioterapeuta_id=? FOR UPDATE`,[rotinaId,paciente,req.usuario.id]);antiga=originais[0];
      const [[datas]]=await conexao.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS hoje,DATE_FORMAT(DATE_ADD(CURDATE(),INTERVAL 1 DAY),'%Y-%m-%d') AS amanha");
      if(!antiga||antiga.status!=='Ativa'||antiga.substituida_por||(antiga.fim&&antiga.fim<datas.hoje)){await conexao.rollback();return res.status(409).json({erro:'Rotina encerrada ou não encontrada.'});}
      const [[reg]]=await conexao.execute(`SELECT (SELECT COUNT(*) FROM checkins WHERE rotina_id=? AND data_registro=CURDATE())+(SELECT COUNT(*) FROM registros_medicamentos g JOIN rotinas_medicamentos rm ON rm.medicamento_paciente_id=g.medicamento_paciente_id WHERE rm.rotina_id=? AND g.data_programada=CURDATE()) AS hoje`,[rotinaId,rotinaId]);
      const minimo=Number(reg.hoje)>0?datas.amanha:datas.hoje;
      inicioEfetivo=[inicio,minimo].sort().at(-1);
      if(fim&&fim<inicioEfetivo){await conexao.rollback();return requisicaoInvalida(res,'A data final deve incluir a nova data de início: '+inicioEfetivo);}
      // Mantém os itens e prescrições antigos intactos. Fecha apenas a vigência.
      if(antiga.inicio>=inicioEfetivo){await conexao.execute("UPDATE rotinas SET status='Cancelada' WHERE id=?",[rotinaId]);}
      else{await conexao.execute('UPDATE rotinas SET data_fim=LEAST(COALESCE(data_fim,DATE_SUB(?,INTERVAL 1 DAY)),DATE_SUB(?,INTERVAL 1 DAY)) WHERE id=?',[inicioEfetivo,inicioEfetivo,rotinaId]);}
    }
    const [r]=await conexao.execute('INSERT INTO rotinas(paciente_id,fisioterapeuta_id,titulo,data_inicio,data_fim,dias_semana) VALUES(?,?,?,?,?,?)',[paciente,req.usuario.id,titulo,inicioEfetivo,fim,antiga?.dias_semana||null]);
    if(editar)await conexao.execute('UPDATE rotinas SET substituida_por=? WHERE id=?',[r.insertId,rotinaId]);
    for(const i of itens)await conexao.execute('INSERT INTO rotinas_itens(rotina_id,exercicio_id,series,repeticoes,observacoes,dias_semana,duracao_minutos) VALUES(?,?,?,?,?,?,?)',[r.insertId,i.exercicio_id,i.series,i.repeticoes,i.observacoes?.trim()||null,normalizarDias(i.dias_semana),i.duracao_minutos??null]);
    for(const m of medicamentos){
      const [pr]=await conexao.execute(`INSERT INTO medicamentos_pacientes(paciente_id,medicamento_id,registrado_por_fisioterapeuta_id,prescritor_nome,referencia_prescricao,orientacao_prescrita,dose_informada,via_administracao,frequencia_texto,data_inicio,data_fim)
       VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[paciente,m.medicamento_id,req.usuario.id,m.prescritor_nome.trim(),m.referencia_prescricao?.trim()||null,m.orientacao_prescrita.trim(),m.dose_informada.trim(),m.via_administracao.trim(),m.frequencia_texto.trim(),inicioEfetivo,fim]);
      await conexao.execute('INSERT INTO rotinas_medicamentos(rotina_id,medicamento_paciente_id,paciente_id) VALUES(?,?,?)',[r.insertId,pr.insertId,paciente]);
      for(const [indice,horario] of m.horarios.entries())await conexao.execute('INSERT INTO horarios_medicamentos(medicamento_paciente_id,horario,dias_semana) VALUES(?,?,?)',[pr.insertId,`${horario}:00`,normalizarDias(m.dias_por_horario?.[indice]||m.dias_semana)]);
    }
    await conexao.commit();res.status(editar?200:201).json({id:r.insertId,data_inicio:inicioEfetivo,mensagem:editar?'Rotina atualizada. Nova programação a partir de '+inicioEfetivo+'.':'Rotina salva com exercícios e medicamentos.'});
  }catch(e){if(conexao)await conexao.rollback();next(e);}finally{conexao?.release();}
}
rotasRotinas.post('/',salvarRotina);
rotasRotinas.put('/:rotinaId',salvarRotina);

// Clientes antigos devem atualizar a interface para enviar a programação completa.
rotasRotinas.patch('/:rotinaId',(_req,res)=>res.status(409).json({erro:'Atualize o aplicativo para editar a rotina completa.'}));
module.exports={rotasRotinas};
