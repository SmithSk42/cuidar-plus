const test = require('node:test');
const assert = require('node:assert/strict');
const { criarLimite } = require('../src/intermediarios/limite-publico');
test('limite reserva antes do processamento e expira', () => {
 let agora=0; const limite=criarLimite({maximo:2,janela:1000,relogio:()=>agora});
 function chamar(ip){let status=200; limite({ip},{setHeader(){},status(n){status=n;return this;},json(){}},()=>{});return status;}
 assert.equal(chamar('a'),200);assert.equal(chamar('a'),200);assert.equal(chamar('a'),429);assert.equal(chamar('b'),200);agora=1000;assert.equal(chamar('a'),200);
});
