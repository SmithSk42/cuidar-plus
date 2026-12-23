import test from 'node:test';
import assert from 'node:assert/strict';
import { formatarCrefito, mascararCrefito, padraoCrefito } from '../src/utilitarios/crefito.js';

test('máscara adiciona prefixo, separadores e categoria de fisioterapeuta', () => {
  assert.equal(formatarCrefito('7'), 'CREFITO-7');
  assert.equal(formatarCrefito('7/'), 'CREFITO-7/');
  assert.equal(formatarCrefito('7/123456'), 'CREFITO-7/123456-F');
});

test('máscara normaliza a apresentação de registros colados', () => {
  assert.equal(formatarCrefito(' crefito 07 / 00123456-f '), 'CREFITO-07/00123456-F');
});

test('máscara mantém entradas incompatíveis visíveis e o formulário as rejeita', () => {
  const valido = new RegExp('^' + padraoCrefito + '$');
  for (const v of ['123/123456789012','12/123456789012','7/123-TO','7/12a3456','7/000','0/123']) {
    assert.equal(valido.test(formatarCrefito(v)), false);
  }
  assert.equal(formatarCrefito('7/123-TO'), '7/123-TO');
  assert.equal(formatarCrefito('7/1234567890'), '7/1234567890');
  assert.ok(valido.test(formatarCrefito('07/00123456')));
});

test('cursor permanece após o último caractere digitado antes do sufixo', () => {
  const entrada = '7/123456';
  const resultado = mascararCrefito(entrada, entrada.length);
  assert.deepEqual(resultado, {
    valor: 'CREFITO-7/123456-F',
    cursor: 'CREFITO-7/123456'.length
  });
});
