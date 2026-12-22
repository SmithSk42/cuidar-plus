const test=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const fs=require('node:fs');
const path=require('node:path');
const raiz=path.resolve(__dirname,'../..');
function simular({status='Novo',proprietario=true,falhaAlerta=false}={}){
  const rotas=new Map(),eventos=[];
  const conn={
    beginTransaction:async()=>eventos.push('begin'),commit:async()=>eventos.push('commit'),rollback:async()=>eventos.push('rollback'),release:()=>eventos.push('release'),
    execute:async(sql,args)=>{eventos.push({sql,args});if(sql.includes('SELECT o.id,o.status'))return [proprietario?[{id:12,status}]:[]];if(falhaAlerta&&sql.includes('UPDATE alertas'))throw Error('Falha simulada');return [{affectedRows:1}];}
  };
  const router={use(){},get(){},patch:(url,fn)=>rotas.set(url,fn)};
  const anterior=Module._load;Module._load=function(nome,pai,main){if(nome==='express')return {Router:()=>router};if(nome==='../banco/conexao')return {getConnection:async()=>conn};if(nome==='../intermediarios/autenticacao')return {exigirAutenticacao(){}};return anterior.call(this,nome,pai,main);};
  const arq=require.resolve('../src/rotas/acompanhamento-clinico');delete require.cache[arq];try{require(arq);}finally{Module._load=anterior;}
  async function chamar(body){let codigo=200,dados,erro;await rotas.get('/:pacienteId/ocorrencias/:ocorrenciaId')({params:{pacienteId:'4',ocorrenciaId:'12'},usuario:{id:7},body},{status(v){codigo=v;return this;},json(v){dados=v;}},e=>{erro=e;});return {codigo,dados,erro};}
  return {rotas,eventos,chamar};
}
test('análise exige texto não vazio e limita o tamanho',async()=>{
 for(const descricao of [undefined,'  ','x'.repeat(1001),123]){const s=simular();assert.equal((await s.chamar({status:'Em_Analise',descricao})).codigo,400);assert.equal(s.eventos.length,0);}
});
test('análise salva descrição sem resolver alerta ou substituir relato original',async()=>{
 const s=simular();assert.equal((await s.chamar({status:'Em_Analise',descricao:'  Contato realizado.  '})).codigo,200);
 const grava=s.eventos.find(e=>e.sql?.includes('UPDATE ocorrencias'));assert.match(grava.sql,/descricao_analise=\?/);assert.deepEqual(grava.args,['Contato realizado.',12]);assert.ok(!s.eventos.some(e=>e.sql?.includes('UPDATE alertas')));assert.ok(s.eventos.includes('commit'));
});
test('encerramento resolve somente alertas vinculados ao mesmo paciente e profissional',async()=>{
 const s=simular({status:'Em_Analise'});assert.equal((await s.chamar({status:'Encerrado',descricao:'Orientações registradas.'})).codigo,200);
 const grava=s.eventos.find(e=>e.sql?.includes('UPDATE ocorrencias'));assert.match(grava.sql,/descricao_encerramento=\?/);assert.deepEqual(grava.args,['Orientações registradas.',12]);
 const alerta=s.eventos.find(e=>e.sql?.includes('UPDATE alertas'));assert.match(alerta.sql,/status='Resolvido'/);assert.deepEqual(alerta.args,[12,4,7]);assert.ok(s.eventos.includes('commit'));
});
test('encerramento sem observação é permitido e não apaga análise',async()=>{
 const s=simular({status:'Em_Analise'});assert.equal((await s.chamar({status:'Encerrado'})).codigo,200);assert.deepEqual(s.eventos.find(e=>e.sql?.includes('UPDATE ocorrencias')).args,[null,12]);
});
test('não permite pular análise, reabrir ou repetir transição',async()=>{
 for(const [status,novo] of [['Novo','Encerrado'],['Em_Analise','Em_Analise'],['Encerrado','Em_Analise'],['Encerrado','Encerrado']]){const s=simular({status});assert.equal((await s.chamar({status:novo,descricao:'Teste'})).codigo,409);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.some(e=>e.sql?.startsWith('UPDATE')));}
});
test('ocorrência de outro profissional não pode ser alterada',async()=>{
 const s=simular({proprietario:false});assert.equal((await s.chamar({status:'Em_Analise',descricao:'Teste'})).codigo,404);assert.deepEqual(s.eventos.find(e=>e.sql?.includes('SELECT o.id')).args,[7,12,4]);assert.ok(!s.eventos.some(e=>e.sql?.startsWith('UPDATE')));
});
test('falha ao resolver alerta reverte encerramento',async()=>{
 const s=simular({status:'Em_Analise',falhaAlerta:true});assert.match((await s.chamar({status:'Encerrado'})).erro.message,/Falha simulada/);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.includes('commit'));
});
test('não há rota de resolução direta de alerta',()=>{assert.ok(!simular().rotas.has('/:pacienteId/alertas/:alertaId'));});
test('portal domiciliar não recebe notas profissionais ou ocorrências internas automáticas',()=>{
 const api=fs.readFileSync(path.join(raiz,'backend/src/rotas/cuidado-mobile.js'),'utf8');assert.match(api,/FROM ocorrencias WHERE paciente_id=\? AND gerada_por_alerta=FALSE/);assert.doesNotMatch(api,/descricao_analise|descricao_encerramento/);
});
test('migração preserva dados e converte apenas alertas pendentes sem vínculo',()=>{
 const sql=fs.readFileSync(path.join(raiz,'database/migracao_analise_ocorrencias.sql'),'utf8');assert.doesNotMatch(sql,/^\s*(DROP\s+(TABLE|DATABASE)|DELETE\s+FROM|TRUNCATE)/mi);assert.match(sql,/a.status='Pendente' AND a.ocorrencia_id IS NULL/);assert.match(sql,/UPDATE alertas SET ocorrencia_id=v_ocorrencia WHERE id=v_alerta AND ocorrencia_id IS NULL/);
});
