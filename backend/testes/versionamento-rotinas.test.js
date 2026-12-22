const test=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const fs=require('node:fs');
const path=require('node:path');
const ler=nome=>fs.readFileSync(path.resolve(__dirname,'../..',nome),'utf8');
function simular({revisao=3,autorizado=true,duplicado=false}={}){
 const rotas=new Map(),eventos=[];
 const conn={beginTransaction:async()=>eventos.push('begin'),commit:async()=>eventos.push('commit'),rollback:async()=>eventos.push('rollback'),release:()=>eventos.push('release'),execute:async(sql,args)=>{
  eventos.push({sql,args});
  if(sql.includes('SELECT r.paciente_id,r.revisao'))return [autorizado?[{paciente_id:5,revisao,status:'Ativo'}]:[]];
  if(sql.includes('SELECT ri.id,e.nome'))return [[{id:19,nome:'Exercício original',series:3,repeticoes:12,duracao_minutos:8}]];
  if(sql.includes('SELECT id FROM checkins'))return [duplicado?[{id:8}]:[]];
  if(sql.includes('FROM cuidadores_identificados'))return [[{id:3,nome:'Ana Souza',telefone:'5577999999999'}]];
  if(sql.includes('INSERT INTO checkins\n'))return [{insertId:21}];
  return [{affectedRows:1}];
 }};
 const router={post:(url,...handlers)=>rotas.set(url,handlers.at(-1)),get(){}};
 const original=Module._load;Module._load=function(nome,pai,main){if(nome==='express')return {Router:()=>router};if(nome==='bcryptjs')return {};if(nome==='../banco/conexao')return {getConnection:async()=>conn};if(nome==='../intermediarios/acesso-domiciliar')return {exigirAcessoDomiciliar(){}};if(nome==='../services/sessao-domiciliar')return {};return original.call(this,nome,pai,main);};
 const arquivo=require.resolve('../src/rotas/cuidado');delete require.cache[arquivo];try{require(arquivo);}finally{Module._load=original;}
 async function chamar(revisaoEnviada=3){let status=200,dados;await rotas.get('/checkins')({autorRelato:['Ana Souza','77999999999'],usuarioDomiciliar:{id:7},body:{cuidador_id:3,autor_telefone:'77999999999',rotina_id:10,revisao:revisaoEnviada,nivel_dor:2,itens:[{rotina_item_id:19,situacao:'Realizado',snapshot_nome:'Não confiar no cliente'}]}},{status(v){status=v;return this;},json(v){dados=v;}},e=>{throw e;});return {status,dados};}
 return {eventos,chamar};
}
test('check-in captura nome, séries, repetições e duração do banco, não do cliente',async()=>{const s=simular();assert.equal((await s.chamar()).status,201);const gravacao=s.eventos.find(e=>e.sql?.includes('INSERT INTO checkins_itens'));assert.deepEqual(gravacao.args,[21,19,10,true,'Realizado',null,'Exercício original',3,12,8,480]);assert.ok(s.eventos.includes('commit'));});
test('check-in de revisão anterior é recusado sem gravar',async()=>{const s=simular();assert.equal((await s.chamar(2)).status,409);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.some(e=>e.sql?.includes('INSERT INTO checkins')));});
test('rotina substituída ou sem vínculo não permite check-in',async()=>{const s=simular({autorizado:false});assert.equal((await s.chamar()).status,403);assert.ok(s.eventos.includes('rollback'));assert.match(s.eventos.find(e=>e.sql?.includes('SELECT r.paciente_id')).sql,/r.status='Ativa'/);});
test('check-in duplicado na mesma versão e dia é rejeitado',async()=>{const s=simular({duplicado:true});assert.equal((await s.chamar()).status,409);assert.ok(!s.eventos.some(e=>e.sql?.includes('INSERT INTO checkins')));});
test('histórico domiciliar e profissional consultam snapshots e não catálogo atual',()=>{for(const arquivo of ['backend/src/rotas/cuidado-mobile.js','backend/src/rotas/acompanhamento-clinico.js']){const codigo=ler(arquivo);assert.match(codigo,/snapshot_nome AS nome/);assert.match(codigo,/snapshot_series AS series/);assert.match(codigo,/snapshot_repeticoes AS repeticoes/);assert.match(codigo,/snapshot_duracao_minutos AS duracao_minutos/);}assert.doesNotMatch(ler('backend/src/rotas/cuidado-mobile.js'),/FROM checkins_itens ci JOIN rotinas_itens/);});
test('migração e SQL principal possuem origem, versão e snapshot imutável',()=>{for(const arquivo of ['database/migracao_versionamento_rotinas.sql','database/cuida_mais.sql']){const sql=ler(arquivo);for(const campo of ['rotina_origem_id','versao','revisao','Substituida','snapshot_nome','snapshot_series','snapshot_repeticoes','snapshot_duracao_minutos','snapshot_reconstituido','trg_checkins_itens_snapshot_imutavel'])assert.ok(sql.includes(campo),campo);}const mig=ler('database/migracao_versionamento_rotinas.sql');assert.doesNotMatch(mig,/DROP\s+(DATABASE|TABLE)\b/i);assert.match(mig,/snapshot_reconstituido=TRUE/);});
test('portal atualiza periodicamente, preserva seleção pela origem e isola rascunho por revisão',()=>{const ui=ler('frontend/src/paginas/PortalCuidador.jsx');assert.match(ui,/!correcao,15000/);assert.match(ui,/rotina_origem_id/);assert.match(ui,/revisao:rotina.revisao/);assert.match(ui,/chaveRascunho[^\n]+rotina\?\.revisao/);assert.match(ler('backend/src/rotas/cuidado.js'),/JOIN rotinas r ON r.paciente_id=p.id AND r.status='Ativa'/);});
