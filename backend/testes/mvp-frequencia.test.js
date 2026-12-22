const test=require('node:test');
const assert=require('node:assert/strict');
const {parametrosExercicio}=require('../src/services/parametros-exercicio');
const {dadosExercicio,editarExercicio}=require('../src/services/catalogo-exercicios');
const {periodoValido,resumirFrequencia,obterFrequencia,consulta}=require('../src/services/frequencia');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const ler=n=>fs.readFileSync(path.join(__dirname,'../..',n),'utf8');

test('parâmetros em tempo, repetições e modo combinado, com conversão legada',()=>{
 assert.deepEqual(parametrosExercicio({duracao_segundos:30}),{series:null,repeticoes:null,duracao_segundos:30,duracao_minutos:null});
 assert.deepEqual(parametrosExercicio({series:2,repeticoes:8}),{series:2,repeticoes:8,duracao_segundos:null,duracao_minutos:null});
 assert.deepEqual(parametrosExercicio({series:2,repeticoes:8,duracao_minutos:2}),{series:2,repeticoes:8,duracao_segundos:120,duracao_minutos:2});
 for(const i of [{},{series:2},{repeticoes:0},{duracao_segundos:0},{duracao_segundos:86401},{duracao_segundos:30.5},{duracao_segundos:'30'},{duracao_minutos:1,duracao_segundos:30},{series:-1,duracao_segundos:30}])assert.equal(parametrosExercicio(i),null,JSON.stringify(i));
});
const novo={nome:'Exercício ajustado',descricao:'Descrição revisada',categoria:'Mobilidade'};
function dbCatalogo({antigo={id:9,nome:'Exercício original',fisioterapeuta_id:4,ativo:1},duplicado=false,personalizado=false}={}){
 const eventos=[];const conn={beginTransaction:async()=>eventos.push('begin'),rollback:async()=>eventos.push('rollback'),commit:async()=>eventos.push('commit'),release:()=>eventos.push('release'),execute:async(sql,args)=>{
  eventos.push({sql,args});if(sql.includes('SELECT id,nome'))return [antigo?[antigo]:[]];
  if(sql.includes('SELECT id FROM exercicios'))return [personalizado?[{id:10}]:[]];
  if(sql.includes('INSERT')){if(duplicado)throw Object.assign(new Error(),{code:'ER_DUP_ENTRY'});return [{insertId:18}];}
  return [{affectedRows:1}];
 }};
 return {eventos,banco:{getConnection:async()=>conn}};
}
test('edição privada cria nova versão sem alterar os dados da versão antiga',async()=>{
 const s=dbCatalogo();const r=await editarExercicio(s.banco,4,9,novo);
 assert.equal(r.status,200);assert.equal(r.exercicio.id,18);assert.equal(r.exercicio.exercicio_origem_id,9);
 assert.deepEqual(s.eventos.find(e=>e.sql?.startsWith('UPDATE')).args,[9]);
 assert.match(s.eventos.find(e=>e.sql?.startsWith('UPDATE')).sql,/SET ativo=FALSE/);
 assert.deepEqual(s.eventos.find(e=>e.sql?.startsWith('INSERT')).args,[novo.nome,novo.descricao,novo.categoria,4,9]);
 assert.ok(s.eventos.includes('commit'));
});
test('exercício global é personalizado sem desativar o original',async()=>{
 const s=dbCatalogo({antigo:{id:9,fisioterapeuta_id:null,ativo:1}});assert.equal((await editarExercicio(s.banco,4,9,novo)).status,200);
 assert.ok(!s.eventos.some(e=>e.sql?.startsWith('UPDATE')));
 assert.ok(s.eventos.some(e=>e.sql?.includes('fisioterapeuta_id=?')&&e.args.includes(4)));
});
test('versão de outro profissional, versão inativa e personalização concorrente são recusadas',async()=>{
 for(const [s,status] of [[dbCatalogo({antigo:null}),404],[dbCatalogo({antigo:{id:9,fisioterapeuta_id:4,ativo:0}}),409],[dbCatalogo({antigo:{id:9,fisioterapeuta_id:null,ativo:1},personalizado:true}),409]]){
  assert.equal((await editarExercicio(s.banco,4,9,novo)).status,status);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.some(e=>e.sql?.startsWith('INSERT')));
 }
});
test('nome duplicado reverte desativação do exercício em edição',async()=>{
 const s=dbCatalogo({duplicado:true});assert.equal((await editarExercicio(s.banco,4,9,novo)).status,409);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.includes('commit'));
 assert.equal(dadosExercicio({...novo,descricao:''}),null);
});
test('período limitado a 31 dias, datas válidas, sem consulta futura',async()=>{
 assert.equal(periodoValido('2026-12-01','2026-12-31'),true);assert.equal(periodoValido('2026-11-30','2026-12-31'),false);
 assert.equal(periodoValido('2026-02-30','2026-03-01'),false);
 let executou=false;const db={query:async()=>[[{hoje:'2026-12-17'}]],execute:async()=>{executou=true;return [[]];}};
 assert.equal(await obterFrequencia(db,2,'2026-12-01','2026-12-18'),null);assert.equal(executou,false);
});
test('frequência distingue sem registro, exercício não realizado, parcial e não programado',()=>{
 const linhas=[
  {previstos:'2',realizados:'2',parciais:0,nao_realizados:0,sem_registro:0},
  {previstos:1,realizados:0,parciais:0,nao_realizados:1,sem_registro:0},
  {previstos:1,realizados:0,parciais:0,nao_realizados:0,sem_registro:1},
  {previstos:2,realizados:1,parciais:1,nao_realizados:0,sem_registro:0},
  {previstos:0,realizados:0,parciais:0,nao_realizados:0,sem_registro:0}
 ];
 const r=resumirFrequencia(linhas);
 assert.deepEqual(r.dias.map(x=>x.situacao),['Realizado','Nao_Realizado','Sem_registro','Parcial','Nao_programado']);
 assert.deepEqual(r.totais,{previstos:6,realizados:3,parciais:1,nao_realizados:1,sem_registro:1});
});
// Executa os JOINs e agregações da consulta em um banco relacional de teste.
// Somente as funções de data específicas de MySQL são adaptadas para SQLite.
// Não substitui a homologação em MySQL.
let DatabaseSync;try{({DatabaseSync}=require('node:sqlite'));}catch{}
test('livro de frequência: dias semanais, interrupção, registros reais, versões e isolamento de paciente (SQLite)',{skip:!DatabaseSync},()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.function('DATE_FORMAT',(v,formato)=>v);
 db.function('WEEKDAY',v=>(new Date(v+'T12:00:00Z').getUTCDay()+6)%7);
 db.function('ELT',{varargs:true},(i,...v)=>v[i-1]);
 db.function('FIND_IN_SET',(s,set)=>String(set).split(',').includes(s)?1:0);
 db.exec(`CREATE TABLE rotinas(id INT,paciente_id INT,titulo TEXT,versao INT,status TEXT,data_inicio TEXT,data_fim TEXT,dias_semana TEXT);
 CREATE TABLE rotinas_itens(id INT,rotina_id INT,dias_semana TEXT);
 CREATE TABLE rotinas_interrupcoes(rotina_id INT,inicio TEXT,retomada_em TEXT);
 CREATE TABLE checkins(id INT,rotina_id INT,data_registro TEXT,nivel_dor INT);
 CREATE TABLE checkins_itens(checkin_id INT,rotina_item_id INT,resultado TEXT,concluido INT);
 INSERT INTO rotinas VALUES(1,1,'Versão antiga',1,'Substituida','2026-12-14','2026-12-15',NULL),(2,1,'Versão nova',2,'Ativa','2026-12-16',NULL,NULL),(3,99,'Outro paciente',1,'Ativa','2026-12-14',NULL,NULL),(4,1,'Só medicamentos',1,'Ativa','2026-12-14',NULL,NULL);
 INSERT INTO rotinas_itens VALUES(11,1,'Seg,Ter'),(12,1,'Seg'),(21,2,'Qua,Qui,Sex'),(31,3,NULL);
 INSERT INTO rotinas_interrupcoes VALUES(2,'2026-12-17 08:00:00','2026-12-18 08:00:00');
 INSERT INTO checkins VALUES(1,1,'2026-12-14',0),(2,2,'2026-12-16',6),(3,3,'2026-12-15',10);
 INSERT INTO checkins_itens VALUES(1,11,'Realizado',1),(1,12,'Nao_Realizado',0),(2,21,'Parcial',0),(3,31,'Realizado',1);`);
 const sql=consulta.replaceAll('CAST(? AS DATE)','DATE(?)').replace('DATE_ADD(dia,INTERVAL 1 DAY)',"DATE(dia,'+1 day')");
 const r=resumirFrequencia(db.prepare(sql).all('2026-12-14','2026-12-19',1,'2026-12-14','2026-12-19'));
 assert.deepEqual(r.dias.map(x=>[x.data,x.situacao,x.nivel_dor]),[
 ['2026-12-19','Nao_programado',null],['2026-12-18','Sem_registro',null],['2026-12-17','Nao_programado',null],['2026-12-16','Parcial',6],['2026-12-15','Sem_registro',null],['2026-12-14','Parcial',0]]);
 assert.deepEqual(r.totais,{previstos:5,realizados:1,parciais:1,nao_realizados:1,sem_registro:2});
 }finally{db.close();}
});
function rotaMock(arquivo,db,url){
 const rotas=new Map(),router={use(){},get:(r,...f)=>rotas.set(r,f.at(-1)),post(){},patch(){},put(){}};
 const original=Module._load;Module._load=function(n,p,m){if(n==='express')return {Router:()=>router};if(n==='../banco/conexao')return db;if(n==='../intermediarios/autenticacao')return {exigirAutenticacao(){}};if(n==='../intermediarios/acesso-domiciliar')return {exigirAcessoDomiciliar(){}};return original.call(this,n,p,m);};
 const a=require.resolve(arquivo);delete require.cache[a];try{require(a);}finally{Module._load=original;}
 return async req=>{let status=200,dados;await rotas.get(url)(req,{status(s){status=s;return this;},json(d){dados=d;}},e=>{throw e;});return {status,dados};};
}
test('frequência profissional não consulta paciente de outro fisioterapeuta',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return [[]];},query:async()=>assert.fail('Consulta não autorizada')};
 const chamar=rotaMock('../src/rotas/acompanhamento-clinico',db,'/:pacienteId/frequencia');
 assert.equal((await chamar({params:{pacienteId:9},usuario:{id:4},query:{inicio:'2026-12-01',fim:'2026-12-17'}})).status,404);
 assert.match(chamadas[0].sql,/fisioterapeuta_id=\?/);assert.deepEqual(chamadas[0].args,[9,4]);
});
test('frequência domiciliar exige vínculo ativo e permissão, sem exigir registro',async()=>{
 for(const acesso of [[],[{pode_ver_evolucao:0}], [{pode_ver_evolucao:1,pode_registrar:0}]]){
  let consulta=false;
  const db={query:async()=>[[{hoje:'2026-12-17'}]],execute:async(sql,args)=>{if(sql.includes('FROM vinculos_cuidado')){assert.deepEqual(args,[4,9]);assert.match(sql,/v.status='Ativo'/);return [acesso];}consulta=true;return [[{data:'2026-12-17',previstos:0}]];}};
  const chamar=rotaMock('../src/rotas/cuidado-mobile',db,'/frequencia');
  const r=await chamar({usuarioDomiciliar:{id:4},query:{paciente_id:9,inicio:'2026-12-17',fim:'2026-12-17'}});
  assert.equal(r.status,acesso[0]?.pode_ver_evolucao?200:403);assert.equal(consulta,Boolean(acesso[0]?.pode_ver_evolucao));
 }
});
test('migração conserva dados e bloqueia alterações de versões e snapshots',()=>{
 const sql=ler('database/migracao_mvp_frequencia.sql');assert.doesNotMatch(sql,/DROP\s+(DATABASE|TABLE)\b/i);assert.match(sql,/SET duracao_segundos=duracao_minutos\*60/);assert.match(sql,/SET snapshot_duracao_segundos=snapshot_duracao_minutos\*60/);
 for(const f of ['database/cuida_mais.sql','database/instalacao_limpa.sql','database/migracao_mvp_frequencia.sql']){const s=ler(f);assert.match(s,/trg_exercicio_versao_imutavel/);assert.match(s,/NEW.snapshot_duracao_segundos <=> OLD.snapshot_duracao_segundos/);}
});
