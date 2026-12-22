import test from 'node:test';
import assert from 'node:assert/strict';
import { formatarCrefito, mascararCrefito } from '../src/utilitarios/crefito.js';

test('máscara adiciona prefixo, separadores e categoria de fisioterapeuta', () => {
  assert.equal(formatarCrefito('7'), 'CREFITO-7');
  assert.equal(formatarCrefito('7/'), 'CREFITO-7/');
  assert.equal(formatarCrefito('7/123456'), 'CREFITO-7/123456-F');
});

test('máscara normaliza a apresentação de registros colados', () => {
  assert.equal(formatarCrefito(' crefito 07 / 00123456-f '), 'CREFITO-07/00123456-F');
});

test('máscara limita região e número ao tamanho aceito pela API', () => {
  assert.equal(formatarCrefito('123/123456789012'), 'CREFITO-12');
  assert.equal(formatarCrefito('12/123456789012'), 'CREFITO-12/123456789-F');
});

test('cursor permanece após o último caractere digitado antes do sufixo', () => {
  const entrada = '7/123456';
  const resultado = mascararCrefito(entrada, entrada.length);
  assert.deepEqual(resultado, {
    valor: 'CREFITO-7/123456-F',
    cursor: 'CREFITO-7/123456'.length
  });
});
