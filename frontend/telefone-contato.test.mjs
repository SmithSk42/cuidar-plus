import test from 'node:test';import assert from 'node:assert/strict';import {telefoneContato} from './src/servicos/telefoneContato.mjs';
test('telefone nacional recebe DDI 55',()=>assert.equal(telefoneContato('(77) 99999-9999'),'5577999999999'));
test('telefone com DDI não duplica',()=>assert.equal(telefoneContato('+55 77 99999-9999'),'5577999999999'));
test('telefone ausente ou inválido não gera link',()=>{assert.equal(telefoneContato(null),null);assert.equal(telefoneContato('123'),null);});
