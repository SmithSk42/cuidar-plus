const test=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
test('POST e PUT recusam medicamentos sem confirmação antes de acessar o banco',async()=>{
 const rotas=new Map();const router={use(){},get(){},patch(){},post(url,fn){rotas.set('POST '+url,fn);},put(url,fn){rotas.set('PUT '+url,fn);}};
 const original=Module._load;Module._load=function(nome,pai,main){if(nome==='express')return {Router:()=>router};if(nome==='../banco/conexao')return {getConnection(){throw Error('Não deve acessar o banco');}};if(nome==='../intermediarios/autenticacao')return {exigirAutenticacao(){}};return original.call(this,nome,pai,main);};
 const arquivo=require.resolve('../src/rotas/rotinas');delete require.cache[arquivo];try{require(arquivo);}finally{Module._load=original;}
 for(const [metodo,params] of [['POST /',{}],['PUT /:rotinaId',{rotinaId:'1'}]]){let status,dados;await rotas.get(metodo)({params,body:{medicamentos:[{medicamento_id:1}],confirmou_prescricao:false}},{status(v){status=v;return this;},json(v){dados=v;}},e=>{throw e;});assert.equal(status,400);assert.match(dados.erro,/Confirme a prescrição/);}
});
