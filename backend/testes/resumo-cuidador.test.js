const test=require('node:test');
const assert=require('node:assert/strict');
const modulo=import('../../frontend/src/servicos/resumoCuidador.mjs');
test('conta registros por horário e exercícios enviados, não adesão',async()=>{
 const {resumirCuidados}=await modulo;
 const r=resumirCuidados([{itens:[{},{}],checkin_id:1},{itens:[{}]},{itens:[]}],[{registro_situacao:'Nao_Administrado'},{horario:'10:00'}]);
 assert.equal(r.total,5);assert.equal(r.registrados,3);assert.equal(r.percentual,60);assert.equal(r.checkins,2);assert.equal(r.checkinsPendentes,1);assert.equal(r.medicamentosPendentes,1);
});
test('não conta rotinas sem exercícios como check-in pendente',async()=>{
 const {resumirCuidados}=await modulo;const r=resumirCuidados([{itens:[]}],[]);assert.equal(r.checkinsPendentes,0);assert.equal(r.percentual,0);assert.equal(r.total,0);
});
test('sem permissão não exibe dados de medicamentos no resumo',async()=>{
 const {resumirCuidados}=await modulo;const r=resumirCuidados([],[{nome:'Teste',horario:'08:00'}],false);assert.equal(r.medicamentos,0);assert.equal(r.proximoMedicamento,null);
});
test('rascunhos de check-in são separados por paciente, rotina e dia',async()=>{
 const {chaveRascunho}=await modulo;const a=chaveRascunho('2026-11-30',1,2);assert.notEqual(a,chaveRascunho('2026-11-30',2,2));assert.notEqual(a,chaveRascunho('2026-11-30',1,3));assert.notEqual(a,chaveRascunho('2026-12-01',1,2));
});
