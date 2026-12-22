const test=require('node:test');
const assert=require('node:assert/strict');
const Module=require('node:module');
const bcrypt=require('bcryptjs'),jwt=require('jsonwebtoken');
function carregar(arquivo,db,router){
 const original=Module._load;
 Module._load=function(n,p,m){if(n==='../banco/conexao')return db;if(n==='express'&&router)return {Router:()=>router};return original.call(this,n,p,m);};
 try{delete require.cache[require.resolve(arquivo)];return require(arquivo);}finally{Module._load=original;}
}
async function chamar(handler,req){
 let status=200,dados,proximo=false;
 await handler(req,{status(c){status=c;return this;},json(d){dados=d;}},e=>{if(e)throw e;proximo=true;});
 return {status,dados,proximo};
}
test('login profissional real com bcrypt e JWT incluindo CREFITO, nega senha incorreta e token de perfil errado',async()=>{
 const secret=process.env.SEGREDO_JWT;process.env.SEGREDO_JWT='segredo-somente-para-teste-sem-valor-real-123456789';
 try{
 const senha='SenhaFicticia123!',conta={id:7,nome:'Teste',email:'prof@example.com',crefito:'CREFITO-7/123456-F',senha_hash:await bcrypt.hash(senha,4),ativo:1,versao_sessao:2};
 const db={execute:async(sql,args)=>[args[0]===conta.email||args[0]===conta.id?[conta]:[]]};
 const {exigirAutenticacao}=carregar('../src/intermediarios/autenticacao',db);
 const rotas=new Map(),router={post:(u,...f)=>rotas.set(u,f.at(-1)),get(){}};
 carregar('../src/rotas/autenticacao',db,router);
 const login=rotas.get('/login');
 const r=await chamar(login,{body:{email:' PROF@example.com ',senha},ip:'teste'});assert.equal(r.status,200);assert.equal(r.dados.usuario.crefito,conta.crefito);assert.ok(!('senha_hash' in r.dados.usuario));
 const payload=jwt.verify(r.dados.token,process.env.SEGREDO_JWT,{algorithms:['HS256']});assert.equal(payload.perfil,'fisioterapeuta');assert.equal(payload.versao_sessao,2);
 assert.equal((await chamar(login,{body:{email:conta.email,senha:'incorreta'},ip:'teste'})).status,401);
 const req={headers:{authorization:'Bearer '+r.dados.token}};
 assert.equal((await chamar(exigirAutenticacao,req)).proximo,true);assert.equal(req.usuario.crefito,conta.crefito);
 conta.versao_sessao=3;assert.equal((await chamar(exigirAutenticacao,req)).status,401);
 const outro=jwt.sign({id:7,perfil:'domiciliar',versao_sessao:3},process.env.SEGREDO_JWT,{algorithm:'HS256'});
 assert.equal((await chamar(exigirAutenticacao,{headers:{authorization:'Bearer '+outro}})).status,401);
 }finally{if(secret===undefined)delete process.env.SEGREDO_JWT;else process.env.SEGREDO_JWT=secret;}
});
test('redefinição de senha bloqueia conta antes de token, usa bcrypt e revoga sessões, sem SMTP',async()=>{
 const rotas=new Map(),router={post:(u,...f)=>rotas.set(u,f.at(-1))},eventos=[];
 const token='a'.repeat(64),r={perfil:'domiciliar',usuario_id:7,versao_sessao:2,profissional_id:null,paciente_id:null};
 let hashGravado;
 const c={beginTransaction:async()=>eventos.push('begin'),commit:async()=>eventos.push('commit'),rollback:async()=>eventos.push('rollback'),release:()=>eventos.push('release'),execute:async(sql,args)=>{
  eventos.push(sql);if(sql.includes('FROM recuperacoes_senha'))return [[r]];
  if(sql.includes('FROM usuarios_domiciliares'))return [[{ativo:1,versao_sessao:2}]];
  if(sql.includes('SET senha_hash='))hashGravado=args[0];return [{affectedRows:1}];
 }};
 carregar('../src/rotas/recuperacao',{getConnection:async()=>c},router);
 const senha='SenhaNovaFicticia123!';
 const resposta=await chamar(rotas.get('/redefinir'),{body:{token,senha}});
 assert.equal(resposta.status,200);assert.ok(await bcrypt.compare(senha,hashGravado));
 assert.ok(eventos.findIndex(e=>e.includes('FROM usuarios_domiciliares'))<eventos.findIndex(e=>e.includes('FROM recuperacoes_senha')&&e.includes('FOR UPDATE')));
 assert.ok(eventos.some(e=>e.includes('versao_sessao=versao_sessao+1')));assert.ok(eventos.some(e=>e.includes('INSERT INTO auditoria_acessos')));assert.ok(eventos.includes('commit'));
});
