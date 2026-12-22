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
test('check-in de dor intensa cria ocorrência interna e alerta vinculado ao registro e paciente',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return sql.includes('INSERT INTO ocorrencias')?[{insertId:42}]:[[]];}};
 await registrarAlertaDor(db,{checkinId:11,pacienteId:4,dor:10});assert.equal(chamadas.length,3);assert.match(chamadas[1].sql,/INSERT INTO ocorrencias/);assert.match(chamadas[2].sql,/INSERT INTO alertas/);assert.deepEqual(chamadas[2].args,['Urgente','Dor registrada no check-in: 10/10. Revisão profissional necessária.',11,42,4]);
});
test('correção de dor aumenta prioridade sem duplicar alerta ou ocorrência pendente',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return [[{id:19,ocorrencia_id:42}]];}};
 await registrarAlertaDor(db,{checkinId:11,pacienteId:4,dor:10,dorAnterior:7});assert.equal(chamadas.length,2);assert.match(chamadas[1].sql,/UPDATE alertas/);assert.equal(chamadas[1].args[0],'Urgente');
});
test('correção vincula alerta legado sem criar outro alerta',async()=>{
 const chamadas=[];const db={execute:async(sql,args)=>{chamadas.push({sql,args});return sql.includes('INSERT INTO ocorrencias')?[{insertId:42}]:[[{id:19,ocorrencia_id:null}]];}};
 await registrarAlertaDor(db,{checkinId:11,pacienteId:4,dor:10,dorAnterior:7});assert.equal(chamadas.length,3);assert.match(chamadas[2].sql,/UPDATE alertas/);assert.deepEqual(chamadas[2].args.slice(-2),[42,19]);
});
function simularRotina({duplicado=false,inicio='2026-11-29',registros=0,proprietario=true,substituida=false,versao=1,origem=7,revisao=1,revisaoEnviada=1,medicamentos=[],prescricoes=[],falhar=false,omitirMedicamentos=false}={}){
 const rotas=new Map(),eventos=[];
 const conn={beginTransaction:async()=>eventos.push('begin'),commit:async()=>eventos.push('commit'),rollback:async()=>eventos.push('rollback'),release:()=>eventos.push('release'),query:async(sql,args)=>{eventos.push({sql,args});if(sql.includes('CURDATE()'))return [[{hoje:'2026-11-29'}]];if(duplicado && sql.includes('exercicio_origem_id'))return [[{id:3,exercicio_origem_id:1},{id:4,exercicio_origem_id:1}]];return [[{id:3}]];},execute:async(sql,args)=>{
   eventos.push({sql,args});if(sql.includes('FROM pacientes WHERE'))return [proprietario?[{id:2}]:[]];
   if(sql.includes('FROM rotinas WHERE'))return [[{id:7,status:'Ativa',inicio,fim:null,versao,rotina_origem_id:origem,revisao,substituida_por:substituida?8:null}]];
   if(sql.includes('FROM checkins WHERE'))return [[{total:registros,ultimo:registros?'2026-11-26':null}]];
   if(sql.includes('FROM rotinas_medicamentos rm JOIN'))return [prescricoes];
   if(sql.includes('FROM registros_medicamentos WHERE'))return [[{total:0}]];
   if(sql.includes('INSERT INTO rotinas('))return [{insertId:9}];
   if(sql.includes('INSERT INTO medicamentos_pacientes'))return [{insertId:20}];
   if(falhar&&sql.includes('INSERT INTO rotinas_itens'))throw Error('Falha simulada');
   return [{affectedRows:1}];}};
 const router={use(){},get(){},post:(url,fn)=>rotas.set(url,fn),patch(){},put:(url,fn)=>rotas.set(url,fn)};
 const anterior=Module._load;Module._load=function(nome,pai,main){if(nome==='express')return {Router:()=>router};if(nome==='../banco/conexao')return {getConnection:async()=>conn};if(nome==='../intermediarios/autenticacao')return {exigirAutenticacao(){}};return anterior.call(this,nome,pai,main);};const arq=require.resolve('../src/rotas/rotinas');delete require.cache[arq];try{require(arq);}finally{Module._load=anterior;}
 async function chamar(nova=false){let status=200,dados;await rotas.get(nova?'/':'/:rotinaId')({params:nova?{}:{rotinaId:'7'},usuario:{id:1},body:{paciente_id:2,titulo:'Rotina alterada',data_inicio:'2026-11-29',revisao:revisaoEnviada,itens:[{exercicio_id:3,series:3,repeticoes:15,dias_semana:['Seg'],duracao_minutos:10},...(duplicado?[{exercicio_id:4,repeticoes:8,dias_semana:['Seg']}]:[])],...(omitirMedicamentos?{}:{medicamentos}),confirmou_prescricao:true}}, {status(v){status=v;return this;},json(v){dados=v;}},e=>{throw e;});return {status,dados};}
 return {eventos,chamar};
}
test('edição antes de dias transcorridos e sem check-ins mantém ID e versão',async()=>{
 const sim=simularRotina();const r=await sim.chamar();assert.equal(r.status,200);assert.equal(r.dados.id,7);assert.equal(r.dados.versao,1);assert.equal(r.dados.revisao,2);assert.equal(r.dados.nova_versao,false);assert.ok(sim.eventos.some(e=>e.sql?.includes('UPDATE rotinas SET titulo=')));assert.ok(sim.eventos.some(e=>e.sql?.includes('DELETE FROM rotinas_itens')));assert.ok(!sim.eventos.some(e=>e.sql?.includes('INSERT INTO rotinas(')));assert.ok(sim.eventos.includes('commit'));
});
test('qualquer check-in anterior cria nova versão com origem v1 e preserva itens',async()=>{
 const sim=simularRotina({registros:1,versao:2,origem:4});const r=await sim.chamar();assert.equal(r.status,200);assert.equal(r.dados.id,9);assert.equal(r.dados.versao,3);assert.equal(r.dados.data_inicio,'2026-11-29');assert.equal(r.dados.nova_versao,true);assert.ok(sim.eventos.includes('commit'));assert.ok(sim.eventos.some(e=>e.sql?.includes("status='Substituida',substituida_por=?")));assert.ok(!sim.eventos.some(e=>e.sql?.includes('DELETE')));assert.deepEqual(sim.eventos.find(e=>e.sql?.includes('INSERT INTO rotinas(')).args.slice(-2),[4,3]);assert.deepEqual(sim.eventos.find(e=>e.sql?.includes('INSERT INTO rotinas_itens')).args.slice(-2),[10,600]);
});
test('criação inicial vincula a origem ao próprio ID',async()=>{const sim=simularRotina();const r=await sim.chamar(true);assert.equal(r.status,201);assert.equal(r.dados.versao,1);assert.deepEqual(sim.eventos.find(e=>e.sql?.includes('SET rotina_origem_id=')).args,[9,9]);});
test('edição de rotina de outro profissional é rejeitada sem gravar',async()=>{
 const sim=simularRotina({proprietario:false});const r=await sim.chamar();assert.equal(r.status,404);assert.ok(sim.eventos.includes('rollback'));assert.ok(!sim.eventos.some(e=>e.sql?.includes('INSERT')));
});
test('rotina já substituída não pode gerar outra versão concorrente',async()=>{
 const sim=simularRotina({substituida:true});const r=await sim.chamar();assert.equal(r.status,409);assert.ok(sim.eventos.includes('rollback'));
});
test('edição desatualizada é rejeitada',async()=>{const sim=simularRotina({revisao:2});const r=await sim.chamar();assert.equal(r.status,409);assert.ok(sim.eventos.includes('rollback'));});
test('falha ao inserir itens desfaz a substituição inteira',async()=>{const sim=simularRotina({registros:1,falhar:true});await assert.rejects(sim.chamar(),/Falha simulada/);assert.ok(sim.eventos.includes('rollback'));assert.ok(!sim.eventos.includes('commit'));});
const med={medicamento_id:3,prescritor_nome:'Dr Teste',referencia_prescricao:'',orientacao_prescrita:'Conforme receita',dose_informada:'1 unidade',via_administracao:'Oral',frequencia_texto:'Diária',horarios:['08:00'],dias_semana:['Seg','Ter','Qua','Qui','Sex','Sab','Dom']};
const prescricao={...med,id:15,horario:'08:00:00',dias_semana:null,status:'Ativo'};
test('nova versão reutiliza prescrição e horários quando não foram alterados',async()=>{const sim=simularRotina({registros:1,medicamentos:[med],prescricoes:[prescricao]});const r=await sim.chamar();assert.equal(r.status,200);assert.deepEqual(sim.eventos.find(e=>e.sql?.includes('INSERT INTO rotinas_medicamentos')).args,[9,15,2]);assert.ok(!sim.eventos.some(e=>e.sql?.includes('INSERT INTO medicamentos_pacientes')||e.sql?.includes('INSERT INTO horarios_medicamentos')));});
test('edição sem medicamentos no payload copia vínculos anteriores na nova versão',async()=>{const sim=simularRotina({registros:1,omitirMedicamentos:true,prescricoes:[prescricao]});await sim.chamar();assert.deepEqual(sim.eventos.find(e=>e.sql?.includes('INSERT INTO rotinas_medicamentos')).args,[9,7]);});
test('mudança explícita de prescrição cria novo registro sem modificar o antigo',async()=>{const sim=simularRotina({registros:1,medicamentos:[{...med,dose_informada:'2 unidades'}],prescricoes:[prescricao]});await sim.chamar();assert.ok(sim.eventos.some(e=>e.sql?.includes('INSERT INTO medicamentos_pacientes')));assert.ok(!sim.eventos.some(e=>e.sql?.includes('UPDATE medicamentos_pacientes')));});

test('rotina iniciada em dia anterior sem check-in preserva programação pregressa',async()=>{const sim=simularRotina({inicio:'2026-11-20'});const r=await sim.chamar();assert.equal(r.dados.nova_versao,true);assert.ok(sim.eventos.some(e=>e.sql?.includes('COALESCE(?,data_inicio)')));assert.ok(!sim.eventos.some(e=>e.sql?.includes('DELETE FROM rotinas_itens')));});

test('POST e PUT rejeitam duas versões da mesma origem e desfazem a transação',async()=>{
  for(const nova of [true,false]){
    const sim=simularRotina({duplicado:true});
    const r=await sim.chamar(nova);
    assert.equal(r.status,400);
    assert.match(r.dados.erro,/versão do mesmo exercício/);
    assert.ok(sim.eventos.includes('rollback'));
    assert.ok(!sim.eventos.some(e=>e.sql?.includes('INSERT INTO rotinas')));
  }
});
