const test=require('node:test');
const assert=require('node:assert/strict');
const {cifrar,decifrar}=require('../src/utilitarios/seguranca-convite');
const {nivelAlertaDor,registrarAlertaDor}=require('../src/services/alertas-dor');
const Module=require('node:module');

test('convite cifrado pode ser recuperado, mas não fica legível e adulteração falha',()=>{
 const anterior=process.env.SEGREDO_CONVITES;try{
 process.env.SEGREDO_CONVITES='a'.repeat(64);const token='b'.repeat(64);const cifra=cifrar(token);assert.notEqual(cifra,token);assert.equal(decifrar(cifra),token);assert.notEqual(cifrar(token),cifra);assert.equal(decifrar(cifra.slice(0,-2)+(cifra.endsWith('aa')?'bb':'aa')),null);
 process.env.SEGREDO_CONVITES='c'.repeat(64);assert.equal(decifrar(cifra),null);
 }finally{if(anterior===undefined)delete process.env.SEGREDO_CONVITES;else process.env.SEGREDO_CONVITES=anterior;}
});
test('triagem de dor distingue níveis e não cria alerta de dor baixa',()=>{
 for(let n=0;n<7;n++)assert.equal(nivelAlertaDor(n),null);
 assert.equal(nivelAlertaDor(7),'Atencao');for(let n=8;n<=10;n++)assert.equal(nivelAlertaDor(n),'Urgente');
});
test('check-in de dor intensa cria alerta vinculado ao registro e paciente',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return [[]];}};
 await registrarAlertaDor(db,{checkinId:11,pacienteId:4,dor:10});assert.equal(chamadas.length,2);assert.match(chamadas[1].sql,/INSERT INTO alertas/);assert.deepEqual(chamadas[1].args,['Urgente','Dor registrada no check-in: 10/10. Revisão profissional necessária.',11,4]);
});
test('correção de dor aumenta prioridade sem duplicar alerta pendente',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return [[{id:19}]];}};
 await registrarAlertaDor(db,{checkinId:11,pacienteId:4,dor:10,dorAnterior:7});assert.match(chamadas[1].sql,/UPDATE alertas/);assert.equal(chamadas[1].args[0],'Urgente');
});
function simularRotina({registros=0,proprietario=true,substituida=false}={}){
 const rotas=new Map(),eventos=[];
 const conn={beginTransaction:async()=>eventos.push('begin'),commit:async()=>eventos.push('commit'),rollback:async()=>eventos.push('rollback'),release:()=>eventos.push('release'),query:async(sql,args)=>{eventos.push({sql,args});if(sql.includes('CURDATE()'))return [[{hoje:'2026-11-29',amanha:'2026-11-30'}]];return [[{id:3}]];},execute:async(sql,args)=>{eventos.push({sql,args});if(sql.includes('FROM pacientes WHERE'))return [proprietario?[{id:2}]:[]];if(sql.includes('FROM rotinas WHERE'))return [[{id:7,status:'Ativa',inicio:'2026-11-20',fim:null,substituida_por:substituida?8:null}]];if(sql.includes('AS hoje'))return [[{hoje:registros}]];if(sql.includes('INSERT INTO rotinas('))return [{insertId:9}];return [{affectedRows:1}];}};
 const router={use(){},get(){},post(){},patch(){},put:(url,fn)=>rotas.set(url,fn)};
 const anterior=Module._load;Module._load=function(nome,pai,main){if(nome==='express')return {Router:()=>router};if(nome==='../banco/conexao')return {getConnection:async()=>conn};if(nome==='../intermediarios/autenticacao')return {exigirAutenticacao(){}};return anterior.call(this,nome,pai,main);};const arq=require.resolve('../src/rotas/rotinas');delete require.cache[arq];try{require(arq);}finally{Module._load=anterior;}
 async function chamar(){let status=200,dados;await rotas.get('/:rotinaId')({params:{rotinaId:'7'},usuario:{id:1},body:{paciente_id:2,titulo:'Rotina alterada',data_inicio:'2026-11-29',itens:[{exercicio_id:3,series:3,repeticoes:15,dias_semana:['Seg'],duracao_minutos:10}],medicamentos:[]}}, {status(v){status=v;return this;},json(v){dados=v;}},e=>{throw e;});return {status,dados};}
 return {eventos,chamar};
}
test('edição com registro hoje entra em vigor amanhã e conserva itens anteriores',async()=>{
 const sim=simularRotina({registros:1});const r=await sim.chamar();assert.equal(r.status,200);assert.equal(r.dados.data_inicio,'2026-11-30');assert.ok(sim.eventos.includes('commit'));assert.ok(sim.eventos.some(e=>e.sql?.includes('UPDATE rotinas SET substituida_por')));assert.ok(!sim.eventos.some(e=>e.sql?.includes('DELETE')));assert.equal(sim.eventos.find(e=>e.sql?.includes('INSERT INTO rotinas_itens')).args.at(-1),10);
});
test('edição de rotina de outro profissional é rejeitada sem gravar',async()=>{
 const sim=simularRotina({proprietario:false});const r=await sim.chamar();assert.equal(r.status,404);assert.ok(sim.eventos.includes('rollback'));assert.ok(!sim.eventos.some(e=>e.sql?.includes('INSERT')));
});
test('rotina já substituída não pode gerar outra versão concorrente',async()=>{
 const sim=simularRotina({substituida:true});const r=await sim.chamar();assert.equal(r.status,409);assert.ok(sim.eventos.includes('rollback'));
});
