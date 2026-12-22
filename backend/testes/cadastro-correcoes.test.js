const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizarContato, nascimentoValido } = require('../src/utilitarios/cadastro-paciente');
const { normalizarCrefito } = require('../src/utilitarios/crefito');
const { criarTrocaEmail } = require('../src/services/email-profissional');
const bcrypt = require('bcryptjs');

test('cadastro e perfil aceitam DDD e DDI 55, rejeitam entradas incompletas ou com letras', () => {
  for (const numero of ['+55 (77) 91234-5678', '77912345678', '55 77 912345678']) assert.equal(normalizarContato(numero), '77912345678');
  assert.equal(normalizarContato('77 3212-9876'), '7732129876');
  for(const valor of [null, '7','abc', '77abc91234-5678','00912345678','+1 77912345678',1234]) assert.equal(normalizarContato(valor),null);
});

test('data de nascimento respeita o dia local na virada UTC e o calendário',()=>{
  const instante = new Date('2026-12-23T01:00:00Z');
  assert.ok(nascimentoValido('2026-12-22',instante));
  for(const v of ['2026-12-23','2026-02-29','0000-01-01',null]) assert.equal(nascimentoValido(v,instante),false);
});

test('registro profissional com zeros iniciais é normalizado sem alterar número ou categoria',()=>{
  assert.equal(normalizarCrefito('07/00123456'),'CREFITO-7/123456-F');
  for(const entrada of ['7/123-TO','7/1234567890','7/0','7/123a45']) assert.equal(normalizarCrefito(entrada),null);
});

function ambiente({ falha=false, concorrente=false }={}) {
  const eventos=[];
  const senha='SenhaFicticia!'
  const conta={email:'anterior@example.org',senha_hash:bcrypt.hashSync(senha,4),versao_sessao:3};
  const usuario={id:8,email:conta.email};
  let codigo, tempo=0;
  const banco={
    async execute(sql,args) {
      eventos.push({sql,args});
      if (sql.startsWith('SELECT email,senha_hash')) return [[conta]];
      if (sql.startsWith('SELECT id FROM fisioterapeutas')) return [[]];
      return [{affectedRows:concorrente ? 0 : 1}];
    },
    async getConnection(){return this;},
    async beginTransaction(){eventos.push('begin');},
    async commit(){eventos.push('commit');},
    async rollback(){eventos.push('rollback');},
    release(){}
  };
  const rota=criarTrocaEmail(banco,async(email,valor)=>{codigo=valor; if(falha)throw Error('SMTP');},()=>tempo);
  async function chamar(dados){
    let status=200, corpo;
    await rota({usuario,body:{email:'novo@example.org',...dados}},{
      status(s){status=s;return this;},json(d){corpo=d;}
    },erro=>{throw erro;});
    assert.ok(!codigo || !JSON.stringify(corpo).includes(codigo));
    return status;
  }
  return { eventos,chamar,senha,codigo:()=>codigo,expirar:()=>{tempo+=600001;} };
}

test('troca de e-mail confirma senha, vincula código ao endereço e invalida sessões e links',async()=>{
  const a=ambiente();
  assert.equal(await a.chamar({senha:'errada'}),403);
  assert.equal(a.codigo(),undefined);
  assert.equal(await a.chamar({senha:a.senha}),200);
  assert.match(a.codigo(),/^\d{8}$/);
  assert.equal(await a.chamar({codigo:a.codigo(),email:'outro@example.org'}),400);
  assert.ok(!a.eventos.includes('begin'));
  assert.equal(await a.chamar({codigo:a.codigo()}),200);
  assert.ok(a.eventos.includes('commit'));
  assert.ok(a.eventos.some(e=>e.sql?.includes('versao_sessao=versao_sessao+1')));
  assert.ok(a.eventos.some(e=>e.sql?.startsWith('UPDATE recuperacoes_senha')));
  assert.ok(a.eventos.some(e=>e.sql?.includes('auditoria_acessos')));
  assert.equal(await a.chamar({codigo:a.codigo()}),400);
});
test('expiração, limite de tentativas e falha de envio preservam a conta',async()=>{
  for (const cenario of ['falha','expiração','tentativas']) {
    const a=ambiente({falha:cenario==='falha'});
    assert.equal(await a.chamar({senha:a.senha}),cenario==='falha'?502:200);
    if (cenario==='expiração') a.expirar();
    if (cenario==='tentativas') for(let i=0;i<5;i++)assert.equal(await a.chamar({codigo:'00000000'}),400);
    assert.equal(await a.chamar({codigo:a.codigo()}),400);
    assert.ok(!a.eventos.includes('begin'));
  }
});
test('sessão trocada durante a confirmação provoca rollback',async()=>{
  const a=ambiente({concorrente:true});
  await a.chamar({senha:a.senha});
  assert.equal(await a.chamar({codigo:a.codigo()}),409);
  assert.ok(a.eventos.includes('rollback'));
  assert.ok(!a.eventos.includes('commit'));
});
