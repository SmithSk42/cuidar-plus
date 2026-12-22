import test from 'node:test';
import assert from 'node:assert/strict';
import { camposPaciente, alteracoesPaciente, opcoesPaciente } from '../src/utilitarios/perfilPaciente.js';
import { telefoneContato } from '../src/servicos/telefoneContato.mjs';

const paciente = { id: 17, nome:'Teste Um', email:'teste@example.org', nome_preferido:null, status:'Ativo', revisao:'r1', contasDomiciliares:[{id:22}] };

test('cadastro nunca envia relacionamentos, situação, revisão ou identificador no corpo',()=>{
  const f = camposPaciente(paciente);
  assert.equal(f.nome_preferido, '');
  assert.ok(!Object.hasOwn(f,'id'));
  const delta = alteracoesPaciente(paciente,{...paciente,...f,nome:'  Teste Dois ', status:'Alta',id:10});
  assert.deepEqual(delta,{nome:'Teste Dois'});
  assert.deepEqual(opcoesPaciente(paciente,delta),{method:'PATCH',headers:{'If-Match':'"r1"'},body:delta});
});
test('distingue limpeza de campo opcional de dados intactos',()=>{
  assert.deepEqual(alteracoesPaciente(paciente,camposPaciente(paciente)),{});
  assert.deepEqual(alteracoesPaciente(paciente,{email:'  '}),{email:null});
});
test('telefone com DDD inválido ou letras não gera link',()=>{
  for(const valor of ['abc77999999999','7','00912345678']) assert.equal(telefoneContato(valor),null);
});
