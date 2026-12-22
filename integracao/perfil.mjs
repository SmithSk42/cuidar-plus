// Teste local extra (Node 24). Usa Express, JWT e React do projeto, sem banco ou e-mail reais.
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { apiRequest } from '../frontend/src/servicos/api.js';
import { opcoesPaciente } from '../frontend/src/utilitarios/perfilPaciente.js';

const br=createRequire(new URL('../backend/package.json',import.meta.url));
const fr=createRequire(new URL('../frontend/package.json',import.meta.url));
const { createServer }=await import(pathToFileURL(fr.resolve('vite')));
const {buscarVinculosAtivos}=br('./src/services/sessao-domiciliar');
const {resumirFrequencia,consulta}=br('./src/services/frequencia');
const b = new DatabaseSync(':memory:');
b.function('DATE_FORMAT',(data,fmt)=>data);
b.function('NOW',()=> '2026-12-17 18:00:00');
b.function('CURDATE',()=> '2026-12-17');
b.function('WEEKDAY',v=>(new Date(v+'T12:00:00Z').getUTCDay()+6)%7);
b.function('ELT',{varargs:true},(i,...v)=>v[i-1]);
b.function('FIND_IN_SET',(s,set)=>String(set).split(',').includes(s)?1:0);
b.exec(`
CREATE TABLE pacientes(id INTEGER PRIMARY KEY, fisioterapeuta_id INT,nome TEXT,status TEXT DEFAULT 'Ativo',data_nascimento TEXT,nome_preferido TEXT,medico_acompanhante TEXT,objetivo_geral TEXT,email TEXT,telefone TEXT,patologia_principal TEXT,nome_familiar TEXT,telefone_familiar TEXT,observacoes_cadastro TEXT, UNIQUE(fisioterapeuta_id,email));
CREATE TABLE fisioterapeutas(id INT,nome TEXT,email TEXT,crefito TEXT,ativo INT,versao_sessao INT);
CREATE TABLE usuarios_domiciliares(id INT,nome TEXT,email TEXT,modo TEXT,ativo INT,versao_sessao INT,equipe_paciente_id INT);
CREATE TABLE vinculos_cuidado(id INT,paciente_id INT,usuario_id INT,papel TEXT,status TEXT,pode_registrar INT,pode_ver_medicamentos INT,pode_ver_evolucao INT,revogado_em TEXT);
CREATE TABLE autorizacoes_acesso(paciente_id INT,revogada_em TEXT);
CREATE TABLE auditoria_acessos(tipo_ator TEXT,ator_id INT,paciente_id INT,acao TEXT,recurso TEXT,recurso_id TEXT);
CREATE TABLE auditoria_identificacoes(paciente_id INT,fisioterapeuta_id INT,recurso TEXT,recurso_id INT,motivo TEXT,anterior TEXT,novo TEXT);
CREATE TABLE recuperacoes_senha(paciente_id INT,usado_em TEXT);
CREATE TABLE convites_cuidado(paciente_id INT,revogado_em TEXT,usado_em TEXT,token_cifrado TEXT,expira_em TEXT);
CREATE TABLE rotinas(id INT,paciente_id INT,titulo TEXT,versao INT,status TEXT,data_inicio TEXT,data_fim TEXT,dias_semana TEXT,fisioterapeuta_id INT,revisao INT,substituida_por INT);
CREATE TABLE rotinas_itens(id INT,rotina_id INT,dias_semana TEXT);
CREATE TABLE rotinas_interrupcoes(rotina_id INT,inicio TEXT DEFAULT '2026-12-17 18:00:00',retomada_em TEXT,tipo TEXT,motivo TEXT,observacoes TEXT);
CREATE TABLE checkins(id INT,rotina_id INT,data_registro TEXT,nivel_dor INT);
CREATE TABLE checkins_itens(checkin_id INT,rotina_item_id INT,resultado TEXT,concluido INT);
INSERT INTO fisioterapeutas VALUES(9,'Profissional A','a@example.org','CREFITO-7/123-F',1,0),(10,'Profissional B','b@example.org','CREFITO-7/456-F',1,0);
INSERT INTO pacientes(id,fisioterapeuta_id,nome,data_nascimento,patologia_principal,email) VALUES
(1,9,'Pessoa A','2000-01-01','Teste','p@example.org'),(2,10,'Pessoa B','2001-02-03','Teste','p2@example.org');
INSERT INTO usuarios_domiciliares VALUES(7,'Familiar','familia@example.org','Conta',1,0,NULL),(8,'Equipe','equipe@example.org','Conta',1,0,1),(11,'Paciente','paciente@example.org','Conta',1,0,NULL);
INSERT INTO vinculos_cuidado VALUES(1,1,7,'Familiar','Ativo',0,0,1,NULL),(2,2,7,'Familiar','Ativo',0,0,1,NULL),(3,1,8,'Cuidador','Ativo',1,0,1,NULL),(4,1,11,'Paciente','Ativo',1,0,1,NULL);
INSERT INTO autorizacoes_acesso VALUES (1,NULL),(2,NULL);
INSERT INTO convites_cuidado VALUES(1,NULL,NULL,'teste','2026-12-19'),(2,NULL,NULL,'teste','2026-12-19');
INSERT INTO recuperacoes_senha VALUES(1,NULL),(2,NULL);
INSERT INTO rotinas VALUES(11,1,'Atividade',1,'Ativa','2026-12-15',NULL,NULL,9,1,NULL),
(12,1,'Pausada',1,'Suspensa','2026-12-15',NULL,NULL,9,1,NULL),
(13,2,'Outro paciente',1,'Ativa','2026-12-15',NULL,NULL,10,1,NULL);
INSERT INTO rotinas_interrupcoes(rotina_id,tipo,motivo,inicio) VALUES(12,'Suspensao','Anterior','2026-12-16');
INSERT INTO rotinas_itens VALUES(15,11,NULL),(16,12,NULL);
INSERT INTO checkins VALUES(6,11,'2026-12-15',0);
INSERT INTO checkins_itens VALUES(6,15,'Realizado',1);`);
const banco={
  async execute(sql, args=[]) {
    const s=b.prepare(sql.replace(/ FOR UPDATE/ig,''));
    if(sql.trim().startsWith('SELECT')) return [s.all(...args).map(row=>({...row}))];
    try {const r=s.run(...args);return [{affectedRows:r.changes,insertId:r.lastInsertRowid}];}
    catch(e){if(e.message.includes('UNIQUE constraint'))e.code='ER_DUP_ENTRY';throw e;}
  },
  async getConnection(){return this;},async beginTransaction(){b.exec('BEGIN');},async commit(){b.exec('COMMIT');},async rollback(){b.exec('ROLLBACK');},release(){}
};
br.cache[br.resolve('./src/banco/conexao')]={exports:banco,loaded:true};
process.env.SEGREDO_JWT=randomBytes(32).toString('hex');
const token=br('jsonwebtoken').sign({id:9,perfil:'fisioterapeuta',versao_sessao:0},process.env.SEGREDO_JWT,{expiresIn:'5m'});
const express=br('express'), app=express();
app.use(express.json());
app.use('/api/perfil',br('./src/rotas/perfil').rotasPerfil);
app.use('/api/pacientes',br('./src/rotas/pacientes').rotasPacientes);
app.use((err,req,res,next)=>{if(!err.message.includes('auditoria indisponivel'))console.error(err);res.status(500).json({erro:'Falha simulada'});});
const servidor=app.listen(0,'127.0.0.1');
await once(servidor,'listening');
const http=globalThis.fetch;
const raiz='http://127.0.0.1:'+servidor.address().port;
globalThis.fetch=(path,opcoes)=>http(new URL(path,raiz),opcoes);
const rota='/api/perfil/pacientes/1';
const consultar=async()=> (await apiRequest('/api/perfil/fisioterapeuta',{token})).pacientes.find(p=>p.id===1);
const enviar=(p,body,url=rota)=>apiRequest(url,{token,...opcoesPaciente(p,body)});
const status=(p,v)=>enviar(p,{status:v,motivo:'Teste do ciclo',confirmado:true},rota+'/situacao');
const valor=sql=>Object.values(b.prepare(sql).get())[0];
const vinculos=async()=>(await buscarVinculosAtivos(banco,7)).map(x=>x.paciente_id);
const rejeita=(promessa,codigo)=>assert.rejects(promessa,e=>e.status===codigo);
let vite;
try {
  vite=await createServer({root:fileURLToPath(new URL('../frontend',import.meta.url)),configFile:false,server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true},oxc:{jsx:{runtime:'automatic'}}});
  const React=fr('react'), {renderToStaticMarkup}=fr('react-dom/server');
  const {FormularioPaciente}=await vite.ssrLoadModule('/src/paginas/PerfilFisioterapeuta.jsx');
  const p=await consultar();
  assert.equal(p.contasDomiciliares.length,1);
  let corpo;
  // O estado é atualizado pelo próprio onChange e o próximo render invoca o submit do formulário.
  function Ensaio(){
    const elemento=FormularioPaciente({paciente:p,aoSalvar:d=>{corpo=d;}});
    const form=elemento.props.children[0];
    const campo=form.props.children[0].props.children[0];
    if(campo.props.value===p.nome) campo.props.onChange('Nome corrigido');
    else form.props.onSubmit({preventDefault(){}});
    return elemento;
  }
  assert.match(renderToStaticMarkup(React.createElement(Ensaio)),/Nome corrigido/);
  assert.deepEqual(corpo,{nome:'Nome corrigido'});
  await enviar(p,corpo);
  const novo=await consultar();
  assert.equal(novo.nome,corpo.nome);
  assert.equal(novo.data_nascimento,p.data_nascimento);
  assert.equal(valor('SELECT count(*) FROM auditoria_identificacoes'),1);
  assert.equal(JSON.parse(valor('SELECT anterior FROM auditoria_identificacoes')).nome,p.nome);
  console.log('OK | React, serialização, HTTP, JWT, gravação, nova leitura e auditoria');
  await rejeita(enviar(p,{nome:'Segunda aba'}),409);
  await rejeita(enviar(novo,{...novo}),400);
  await rejeita(enviar(novo,corpo,'/api/perfil/pacientes/2'),404);
  await rejeita(enviar(novo,{email:'teste@example.org'},'/api/perfil/familiares/7'),403);
  await rejeita(enviar(novo,corpo,rota+'/contas/11'),403);
  assert.equal(valor('SELECT email FROM usuarios_domiciliares WHERE id=7'),'familia@example.org');
  const cadastrar=body=>apiRequest('/api/pacientes',{method:'POST',token,body:{nome:'Paciente Teste',data_nascimento:'1999-12-31',patologia_principal:'Teste',...body}});
  await rejeita(cadastrar({telefone:'7'}),400);
  await cadastrar({email:'unico@example.org',telefone:'+55 (77) 91234-5678'});
  await rejeita(enviar(novo,{email:'unico@example.org'}),409);
  assert.equal((await consultar()).email,'p@example.org');
  console.log('OK | Segunda aba, escopo profissional, contas isoladas, cadastro e conflito de e-mail');
  b.exec("CREATE TRIGGER erro BEFORE INSERT ON auditoria_identificacoes BEGIN SELECT RAISE(ABORT,'auditoria indisponivel'); END");
  await rejeita(status(novo,'Alta'),500);
  assert.equal((await consultar()).status,'Ativo');
  assert.equal(valor('SELECT status FROM rotinas WHERE id=11'),'Ativa');
  assert.equal(valor('SELECT count(*) FROM rotinas_interrupcoes'),1);
  assert.deepEqual(await vinculos(),[1,2]);
  b.exec('DROP TRIGGER erro');
  console.log('OK | Falha de auditoria reverte a transação inteira');
  await status(novo,'Inativo');
  assert.deepEqual(await vinculos(),[2]);
  assert.equal(valor('SELECT status FROM rotinas WHERE id=11'),'Suspensa');
  assert.equal(valor('SELECT count(*) FROM rotinas_interrupcoes WHERE rotina_id=12'),1);
  assert.equal(valor('SELECT motivo FROM rotinas_interrupcoes WHERE rotina_id=12'),'Anterior');
  assert.equal(valor('SELECT token_cifrado FROM convites_cuidado WHERE paciente_id=1'),null);
  assert.ok(valor('SELECT usado_em FROM recuperacoes_senha WHERE paciente_id=1'));
  const freq=consulta.replaceAll('CAST(? AS DATE)','DATE(?)').replace('DATE_ADD(dia,INTERVAL 1 DAY)',"DATE(dia,'+1 day')");
  const dias=resumirFrequencia(b.prepare(freq).all('2026-12-15','2026-12-17',1,'2026-12-15','2026-12-17')).dias;
  assert.equal(dias.find(d=>d.data==='2026-12-17').situacao,'Nao_programado');
  assert.ok(dias.some(d=>d.data==='2026-12-15' && d.realizados===1));
  await status(await consultar(),'Ativo');
  assert.deepEqual(await vinculos(),[1,2]);
  assert.equal(valor('SELECT status FROM rotinas WHERE id=11'),'Suspensa');
  console.log('OK | Pausa, frequência, suspensão anterior e retorno sem religar rotinas');
  await status(await consultar(),'Alta');
  assert.deepEqual(await vinculos(),[2]);
  assert.equal(valor('SELECT ativo FROM usuarios_domiciliares WHERE id=8'),0);
  assert.equal(valor('SELECT ativo FROM usuarios_domiciliares WHERE id=7'),1);
  assert.equal(valor('SELECT ativo FROM usuarios_domiciliares WHERE id=11'),1);
  assert.equal(valor("SELECT count(*) FROM rotinas WHERE status='Encerrada'"),2);
  assert.equal(valor('SELECT status FROM rotinas WHERE id=13'),'Ativa');
  assert.equal(valor('SELECT revogada_em FROM autorizacoes_acesso WHERE paciente_id=2'),null);
  assert.equal(valor('SELECT token_cifrado FROM convites_cuidado WHERE paciente_id=2'),'teste');
  await status(await consultar(),'Ativo');
  assert.deepEqual(await vinculos(),[2]);
  assert.equal(valor('SELECT count(*) FROM checkins'),1);
  console.log('OK | Alta, retorno, preservação do histórico e do vínculo com outro paciente');
} finally {
  globalThis.fetch=http;
  await vite?.close();
  servidor.close();
  b.close();
}
