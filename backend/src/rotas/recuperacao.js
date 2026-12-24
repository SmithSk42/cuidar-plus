const express=require('express');
const bcrypt=require('bcryptjs');
const {randomBytes,createHash}=require('node:crypto');
const banco=require('../banco/conexao');
const {exigirAutenticacao}=require('../intermediarios/autenticacao');
const {criarLimite}=require('../intermediarios/limite-publico');
const {emailValido}=require('../utilitarios/validacao');
const router=express.Router();
const limite=criarLimite({maximo:8});
const hash=t=>createHash('sha256').update(t).digest('hex');
const tabela=p=>p==='profissional'?'fisioterapeutas':'usuarios_domiciliares';
const perfilValido=p=>['profissional','domiciliar'].includes(p);
const senhaValida=s=>typeof s==='string'&&s.length>=12&&Buffer.byteLength(s)<=72;
const origem=()=>{const u=new URL(process.env.ORIGEM_PUBLICA_FRONTEND||process.env.ORIGEM_FRONTEND?.split(',')[0]||'http://localhost:5173');if(!['https:','http:'].includes(u.protocol)|| (process.env.NODE_ENV==='production'&&u.protocol!=='https:'))throw Error('Origem inválida');return u.origin;};
async function emitir(p,id,ator=null,paciente=null,email=null){const token=randomBytes(32).toString('hex');const base=origem();const c=await banco.getConnection();try{await c.beginTransaction();const [[u]]=await c.execute(`SELECT id,email,ativo,versao_sessao FROM ${tabela(p)} WHERE id=? FOR UPDATE`,[id]);if(!u?.ativo||(email&&u.email!==email))throw Error('Conta indisponível');await c.execute('UPDATE recuperacoes_senha SET usado_em=NOW() WHERE perfil=? AND usuario_id=? AND usado_em IS NULL',[p,id]);await c.execute('INSERT INTO recuperacoes_senha(perfil,usuario_id,token_hash,expira_em,versao_sessao,profissional_id,paciente_id) VALUES(?,?,?,DATE_ADD(NOW(),INTERVAL 30 MINUTE),?,?,?)',[p,id,hash(token),u.versao_sessao,ator,paciente]);await c.commit();return `${base}/recuperar-senha#token=${token}`;}catch(e){await c.rollback();throw e;}finally{c.release();}}
async function enviar(email,link){const nodemailer=require('nodemailer');const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',requireTLS:true,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});await transport.sendMail({from:process.env.SMTP_FROM,to:email,subject:'Redefinição de senha — Cuidar+',text:`Redefina sua senha: ${link}\nVálido por 30 minutos, uso único. Se não solicitou, ignore.`,html:`<h1 style="color:#00665e">Cuidar+</h1><h2>Redefina sua senha</h2><p><a href="${link}">Redefinir minha senha</a></p><p>Válido por 30 minutos. Se não solicitou, ignore.</p>`});}
function registrarFalhaEnvio(erro){
 const codigo=typeof erro?.code==='string'&&/^[A-Z0-9_]{1,40}$/.test(erro.code)?erro.code:'DESCONHECIDO';
 const codigoSmtp=Number.isInteger(erro?.responseCode)&&erro.responseCode>=100&&erro.responseCode<=599?erro.responseCode:undefined;
 console.error('Falha no envio de recuperação.',{codigo,codigoSmtp});
}
router.post('/solicitar',limite,async(req,res,next)=>{
 const {perfil}=req.body||{},email=emailValido(req.body?.email);
 if(!perfilValido(perfil)||!email)return res.status(400).json({erro:'Dados inválidos.'});
 try{
  const [[u]]=await banco.execute(`SELECT id,email FROM ${tabela(perfil)} WHERE email=? AND ativo=TRUE ${perfil==='domiciliar'?"AND modo='Conta' AND equipe_paciente_id IS NULL":''}`,[email]);
  if(u){
   try{await enviar(u.email,await emitir(perfil,u.id,null,null,u.email));}
   catch(erro){registrarFalhaEnvio(erro);}
  }
  res.json({mensagem:'Se a conta estiver habilitada, você receberá um link de recuperação.'});
 }catch(e){next(e);}
});
router.post('/redefinir',limite,async(req,res,next)=>{const {token,senha}=req.body||{};if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!senhaValida(senha))return res.status(400).json({erro:'Token ou senha inválidos. Use pelo menos 12 caracteres e até 72 bytes.'});let c;try{c=await banco.getConnection();await c.beginTransaction();// Mesma ordem de bloqueio de emitir(): conta primeiro, depois token.
const [[referencia]]=await c.execute('SELECT perfil,usuario_id FROM recuperacoes_senha WHERE token_hash=? AND usado_em IS NULL AND expira_em>NOW()',[hash(token)]);
if(!referencia){await c.rollback();return res.status(400).json({erro:'Link inválido ou expirado.'});}
const [[u]]=await c.execute(`SELECT ativo,versao_sessao FROM ${tabela(referencia.perfil)} WHERE id=? FOR UPDATE`,[referencia.usuario_id]);
const [[r]]=await c.execute('SELECT * FROM recuperacoes_senha WHERE token_hash=? AND usado_em IS NULL AND expira_em>NOW() FOR UPDATE',[hash(token)]);
if(!r||r.perfil!==referencia.perfil||r.usuario_id!==referencia.usuario_id){await c.rollback();return res.status(400).json({erro:'Link inválido ou expirado.'});}if(r.profissional_id){const [[v]]=await c.execute("SELECT v.id FROM vinculos_cuidado v JOIN pacientes p ON p.id=v.paciente_id WHERE v.usuario_id=? AND v.paciente_id=? AND p.fisioterapeuta_id=? AND v.status='Ativo' AND p.status='Ativo'",[r.usuario_id,r.paciente_id,r.profissional_id]);if(!v){await c.rollback();return res.status(400).json({erro:'Link inválido ou expirado.'});}}if(!u?.ativo||u.versao_sessao!==r.versao_sessao){await c.rollback();return res.status(400).json({erro:'Link inválido ou expirado.'});}await c.execute(`UPDATE ${tabela(r.perfil)} SET senha_hash=?,versao_sessao=versao_sessao+1 WHERE id=?`,[await bcrypt.hash(senha,12),r.usuario_id]);await c.execute('UPDATE recuperacoes_senha SET usado_em=NOW() WHERE perfil=? AND usuario_id=? AND usado_em IS NULL',[r.perfil,r.usuario_id]);await c.execute('INSERT INTO auditoria_acessos(tipo_ator,ator_id,paciente_id,acao,recurso,recurso_id) VALUES(?,?,?,?,?,?)',[r.perfil==='profissional'?'Fisioterapeuta':'Domiciliar',r.usuario_id,r.paciente_id,'Redefinir senha','Conta',String(r.usuario_id)]);await c.commit();res.json({mensagem:'Senha redefinida. Entre novamente.'});}catch(e){if(c)await c.rollback();next(e);}finally{c?.release();}});
router.post('/assistida/:paciente/:vinculo',exigirAutenticacao,limite,async(req,res,next)=>{try{const senha=req.body?.senha_profissional;if(typeof senha!=='string'||Buffer.byteLength(senha)>72)return res.status(400).json({erro:'Confirme sua senha.'});const [[f]]=await banco.execute('SELECT senha_hash FROM fisioterapeutas WHERE id=?',[req.usuario.id]);if(!f||!await bcrypt.compare(senha,f.senha_hash))return res.status(403).json({erro:'Senha profissional incorreta.'});const [[u]]=await banco.execute(`SELECT u.id,u.email,u.equipe_paciente_id,v.papel FROM vinculos_cuidado v JOIN pacientes p ON p.id=v.paciente_id JOIN usuarios_domiciliares u ON u.id=v.usuario_id WHERE v.id=? AND p.id=? AND p.fisioterapeuta_id=? AND v.status='Ativo' AND p.status='Ativo' AND u.ativo=TRUE AND u.modo='Conta'`,[req.params.vinculo,req.params.paciente,req.usuario.id]);if(!u)return res.status(404).json({erro:'Acesso indisponível.'});const equipe=u.papel==='Cuidador'&&Number(u.equipe_paciente_id)===Number(req.params.paciente);const link=await emitir('domiciliar',u.id,req.usuario.id,req.params.paciente,u.email);await banco.execute('INSERT INTO auditoria_acessos(tipo_ator,ator_id,paciente_id,acao,recurso,recurso_id) VALUES(?,?,?,?,?,?)',['Fisioterapeuta',req.usuario.id,req.params.paciente,'Autorizar recuperação','Conta',String(u.id)]);if(equipe)return res.json({link});await enviar(u.email,link);res.json({mensagem:'Link enviado ao e-mail cadastrado.'});}catch(e){next(e);}});
module.exports=router;
