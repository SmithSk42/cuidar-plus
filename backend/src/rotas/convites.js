const express=require('express');
const {randomBytes,createHash}=require('node:crypto');
const banco=require('../banco/conexao');
const {exigirAutenticacao}=require('../intermediarios/autenticacao');
const {idPositivo,texto,emailValido,requisicaoInvalida}=require('../utilitarios/validacao');
const {obterOrigemConvite}=require('../utilitarios/origem-convite');
const {cifrar,decifrar}=require('../utilitarios/seguranca-convite');
const rotasConvites=express.Router();
const hashToken=codigo=>createHash('sha256').update(codigo).digest('hex');
const base='/pacientes/:pacienteId';
async function autorizar(conn,req){const [p]=await conn.execute('SELECT id,status,nome,telefone,nome_familiar,telefone_familiar FROM pacientes WHERE id=? AND fisioterapeuta_id=?',[idPositivo(req.params.pacienteId)||0,req.usuario.id]);return p[0];}
function novoCodigo(){const codigo=randomBytes(32).toString('hex');return {codigo,hash:hashToken(codigo),cifra:cifrar(codigo)};}
rotasConvites.get(base+'/convites',exigirAutenticacao,async(req,res,next)=>{try{
  const paciente=await autorizar(banco,req);
  if(!paciente)return res.status(404).json({erro:'Paciente não encontrado.'});
  const origem=obterOrigemConvite(req);
  const [convites]=await banco.execute(`SELECT id,nome_convidado,email,papel,modo,criado_em,expira_em,usado_em,revogado_em,token_cifrado,
    CASE WHEN revogado_em IS NOT NULL THEN 'Revogado' WHEN usado_em IS NOT NULL THEN 'Utilizado' WHEN expira_em<=NOW() THEN 'Expirado' ELSE 'Pendente' END AS status
    FROM convites_cuidado WHERE paciente_id=? AND fisioterapeuta_id=? ORDER BY id DESC`,[req.params.pacienteId,req.usuario.id]);
  const [vinculos]=await banco.execute(`SELECT v.id,v.papel,v.status,v.criado_em,v.revogado_em,u.nome,u.email,u.modo FROM vinculos_cuidado v JOIN usuarios_domiciliares u ON u.id=v.usuario_id WHERE v.paciente_id=? ORDER BY v.id DESC`,[req.params.pacienteId]);
  const normalizarNome=nome=>String(nome||'').trim().normalize('NFC').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
  const telefoneConvidado=c=>{
    const nome=normalizarNome(c.nome_convidado);
    if(!nome)return null;
    if(c.papel==='Paciente'&&nome===normalizarNome(paciente.nome))return paciente.telefone;
    if(c.papel==='Cuidador'&&nome===normalizarNome(paciente.nome_familiar))return paciente.telefone_familiar;
    return null;
  };
  res.json({login:origem+'/cuidado',convites:convites.map(({token_cifrado,email,...c})=>{const codigo=c.status==='Pendente'&&token_cifrado?decifrar(token_cifrado):null;return {...c,telefone:c.status==='Pendente'?telefoneConvidado(c):null,email:c.modo==='Conta'?email:null,link:codigo?origem+'/cuidado#convite='+codigo:null};}),vinculos:vinculos.map(v=>({...v,email:v.modo==='Conta'?v.email:null}))});
}catch(e){next(e);}});
rotasConvites.post(base+'/convites',exigirAutenticacao,async(req,res,next)=>{
  const pacienteId=idPositivo(req.params.pacienteId),nome=texto(req.body?.nome,100),papel=req.body?.papel,autorizadoPor=texto(req.body?.autorizado_por,100);
  const modo=req.body?.modo==='Dispositivo'?'Dispositivo':'Conta';
  const email=modo==='Conta'?emailValido(req.body?.email):`dispositivo-${randomBytes(18).toString('hex')}@cuidar.invalid`;
  if(!pacienteId||!nome||!email||!['Paciente','Cuidador'].includes(papel)||!autorizadoPor||req.body?.confirmou_autorizacao!==true)return requisicaoInvalida(res,'Preencha o convidado e confirme a autorização de acesso.');
  let conn;try{const origem=obterOrigemConvite(req);conn=await banco.getConnection();await conn.beginTransaction();await conn.execute('SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=? FOR UPDATE',[pacienteId,req.usuario.id]);const p=await autorizar(conn,req);if(p?.status!=='Ativo'){await conn.rollback();return res.status(404).json({erro:'Paciente ativo não encontrado.'});}
    if(modo==='Conta'){const [duplicados]=await conn.execute("SELECT id FROM convites_cuidado WHERE paciente_id=? AND email=? AND papel=? AND usado_em IS NULL AND revogado_em IS NULL AND expira_em>NOW() LIMIT 1",[pacienteId,email,papel]);if(duplicados.length){await conn.rollback();return res.status(409).json({erro:'Já existe um convite pendente para este e-mail e papel.'});}}
    const t=novoCodigo();const [r]=await conn.execute(`INSERT INTO convites_cuidado(paciente_id,fisioterapeuta_id,nome_convidado,email,papel,token_hash,token_cifrado,autorizado_por,modo,expira_em) VALUES(?,?,?,?,?,?,?,?,?,DATE_ADD(NOW(),INTERVAL 48 HOUR))`,[pacienteId,req.usuario.id,nome,email,papel,t.hash,t.cifra,autorizadoPor,modo]);
    await conn.commit();res.status(201).json({id:r.insertId,link:origem+'/cuidado#convite='+t.codigo,expira_em_horas:48,mensagem:'Convite criado. Compartilhe somente com a pessoa autorizada.'});
  }catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}
});
rotasConvites.patch(base+'/convites/:id',exigirAutenticacao,async(req,res,next)=>{let conn;try{
  const id=idPositivo(req.params.id);if(!id||!['revogar','renovar'].includes(req.body?.acao))return requisicaoInvalida(res,'Ação inválida.');
  conn=await banco.getConnection();await conn.beginTransaction();const p=await autorizar(conn,req);
  const [rows]=await conn.execute('SELECT *, expira_em<=NOW() AS expirado FROM convites_cuidado WHERE id=? AND paciente_id=? AND fisioterapeuta_id=? FOR UPDATE',[id,req.params.pacienteId,req.usuario.id]);const c=rows[0];
  if(!p||!c||c.usado_em||c.revogado_em||c.expirado){await conn.rollback();return res.status(409).json({erro:'Convite indisponível. Gerencie o vínculo se já foi utilizado.'});}
  if(req.body.acao==='revogar'){await conn.execute('UPDATE convites_cuidado SET revogado_em=NOW(),token_cifrado=NULL WHERE id=?',[id]);}
  else{if(p.status!=='Ativo'){await conn.rollback();return res.status(409).json({erro:'Paciente inativo.'});}const t=novoCodigo();await conn.execute('UPDATE convites_cuidado SET token_hash=?,token_cifrado=?,revogado_em=NULL,expira_em=DATE_ADD(NOW(),INTERVAL 48 HOUR) WHERE id=?',[t.hash,t.cifra,id]);}
  await conn.commit();res.json({mensagem:'Convite atualizado.'});
}catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}});
rotasConvites.patch(base+'/vinculos/:id',exigirAutenticacao,async(req,res,next)=>{let conn;try{
 const id=idPositivo(req.params.id);if(!id||req.body?.acao!=='revogar')return requisicaoInvalida(res,'Ação inválida.');
 conn=await banco.getConnection();await conn.beginTransaction();if(!await autorizar(conn,req)){await conn.rollback();return res.status(404).json({erro:'Paciente não encontrado.'});}
 const [rows]=await conn.execute('SELECT v.usuario_id,u.modo,u.email FROM vinculos_cuidado v JOIN usuarios_domiciliares u ON u.id=v.usuario_id WHERE v.id=? AND v.paciente_id=? FOR UPDATE',[id,req.params.pacienteId]);
 if(!rows.length){await conn.rollback();return res.status(404).json({erro:'Vínculo não encontrado.'});}
 await conn.execute("UPDATE vinculos_cuidado SET status='Revogado',revogado_em=NOW() WHERE id=?",[id]);
 // Revogar convites pendentes correspondentes impede reativação acidental.
 await conn.execute('UPDATE convites_cuidado SET revogado_em=NOW(),token_cifrado=NULL WHERE paciente_id=? AND email=? AND usado_em IS NULL',[req.params.pacienteId,rows[0].email]);
 if(rows[0].modo==='Dispositivo')await conn.execute('UPDATE usuarios_domiciliares SET ativo=FALSE WHERE id=?',[rows[0].usuario_id]);
 await conn.commit();res.json({mensagem:'Acesso revogado.'});
}catch(e){if(conn)await conn.rollback();next(e);}finally{conn?.release();}});
module.exports={rotasConvites,hashToken};
