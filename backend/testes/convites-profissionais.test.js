const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarToken, hashToken, emailDoConvite, validarCadastro, consultarConvite, cadastrarComConvite } = require('../src/services/convites-profissionais');
const token = 'a'.repeat(64);
const dados = { nome:'Profissional Teste', crefito:'CREFITO-7/123456-F', email:'profissional@example.com', senha:'SenhaTeste123!', confirmacao:'SenhaTeste123!' };
function simular({ indisponivel=false, indisponivelNoLock=false, duplicado=false, expirou=false, emailConvite=dados.email, emailNoLock=emailConvite }={}) {
  const eventos=[];
  const convite={id:7,email:emailConvite};
  const conexao={
    async beginTransaction(){eventos.push('begin');}, async commit(){eventos.push('commit');}, async rollback(){eventos.push('rollback');}, release(){eventos.push('release');},
    async execute(sql,args){eventos.push({sql,args});
      if(sql.includes('FOR UPDATE'))return [indisponivelNoLock?[]:[{...convite,email:emailNoLock}]];
      if(sql.includes('INSERT INTO fisioterapeutas')){if(duplicado)throw Object.assign(Error('duplicate'),{code:'ER_DUP_ENTRY'});return [{insertId:12}];}
      if(sql.includes('UPDATE convites_profissionais'))return [{affectedRows:expirou?0:1}];
      throw Error('SQL inesperado');
    }
  };
  return {eventos,banco:{async execute(sql,args){eventos.push({sql,args});return [indisponivel?[]:[convite]];},async getConnection(){return conexao;}}, hash:async()=>{eventos.push('hash');return 'hash-simulado';}};
}
test('tokens aleatórios e hash SHA-256; formato inválido é rejeitado',()=>{const a=gerarToken(),b=gerarToken();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);assert.notEqual(hashToken(a),a);assert.equal(hashToken('abc'),null);});
test('cadastro exige CREFITO e valida senha, confirmação e tamanho em bytes',()=>{assert.deepEqual(validarCadastro(dados),{nome:dados.nome,email:dados.email,senha:dados.senha,crefito:dados.crefito});assert.equal(validarCadastro({...dados,confirmacao:'outra'}),null);assert.equal(validarCadastro({...dados,senha:'é'.repeat(40),confirmacao:'é'.repeat(40)}),null);for(const crefito of ['abc','',null,'7/0','7/123-T'])assert.equal(validarCadastro({...dados,crefito}),null);assert.equal(validarCadastro({...dados,crefito:' crefito 07 / 00123456-f '}).crefito,dados.crefito);});
test('consulta de convite inválido não acessa o banco',async()=>{const s=simular();assert.equal(await consultarConvite(s.banco,'abc'),null);assert.equal(s.eventos.length,0);});
test('convite válido cria conta e consome token na mesma transação',async()=>{const s=simular();assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,201);assert.ok(s.eventos.includes('commit'));assert.ok(s.eventos.some(e=>e.sql?.includes('FOR UPDATE')));assert.deepEqual(s.eventos.find(e=>e.sql?.includes('INSERT INTO fisioterapeutas')).args,[dados.nome,dados.crefito,dados.email,'hash-simulado']);});
test('convite indisponível ou e-mail diferente não calcula senha nem grava',async()=>{for(const [s,d] of [[simular({indisponivel:true}),dados],[simular(),{...dados,email:'outra@example.com'}]]){assert.equal((await cadastrarComConvite(s.banco,token,d,s.hash)).status,410);assert.ok(!s.eventos.includes('hash'));}});
test('convite consumido por outra transação não cria segunda conta',async()=>{const s=simular({indisponivelNoLock:true});assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,410);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.some(e=>e.sql?.includes('INSERT')));});
test('e-mail duplicado não consome convite',async()=>{const s=simular({duplicado:true});assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,409);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.some(e=>e.sql?.includes('UPDATE convites_profissionais')));});
test('expiração antes do consumo reverte a conta criada',async()=>{const s=simular({expirou:true});assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,410);assert.ok(s.eventos.includes('rollback'));assert.ok(!s.eventos.includes('commit'));});

test('geração aceita argumento ausente ou e-mail válido, mas rejeita e-mail inválido',()=>{
  assert.equal(emailDoConvite(undefined),null);
  assert.equal(emailDoConvite('  PROFISSIONAL@example.com '),dados.email);
  for(const valor of ['', '   ', 'invalido', null]) assert.throws(()=>emailDoConvite(valor),/E-mail inválido/);
});
test('convite sem e-mail permite cadastro com e-mail escolhido pela profissional',async()=>{
  const s=simular({emailConvite:null});
  assert.equal((await consultarConvite(s.banco,token)).email,null);
  const escolhido={...dados,email:'escolhido@example.com'};
  assert.equal((await cadastrarComConvite(s.banco,token,escolhido,s.hash)).status,201);
  assert.equal(s.eventos.find(e=>e.sql?.includes('INSERT INTO fisioterapeutas')).args[2],escolhido.email);
  assert.ok(s.eventos.includes('commit'));
});
test('convite sem e-mail ainda exige e-mail válido no cadastro',async()=>{
  for(const email of ['',null,'invalido']){
    const s=simular({emailConvite:null});
    assert.equal((await cadastrarComConvite(s.banco,token,{...dados,email},s.hash)).status,400);
    assert.equal(s.eventos.length,0);
  }
});
test('convite sem e-mail duplicado não é consumido',async()=>{
  const s=simular({emailConvite:null,duplicado:true});
  assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,409);
  assert.ok(s.eventos.includes('rollback'));
  assert.ok(!s.eventos.some(e=>e.sql?.includes('UPDATE convites_profissionais')));
});
test('convite livre consumido durante cadastro não cria outra conta',async()=>{
  const s=simular({emailConvite:null,indisponivelNoLock:true});
  assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,410);
  assert.ok(!s.eventos.some(e=>e.sql?.includes('INSERT')));
});
test('vínculo de e-mail é conferido novamente dentro da transação',async()=>{
  const s=simular({emailConvite:null,emailNoLock:'outra@example.com'});
  assert.equal((await cadastrarComConvite(s.banco,token,dados,s.hash)).status,410);
  assert.ok(s.eventos.includes('rollback'));
  assert.ok(!s.eventos.some(e=>e.sql?.includes('INSERT')));
});
