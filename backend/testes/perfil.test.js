const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { revisaoCadastro } = require('../src/services/cadastro-paciente');
const original = { id: 17, nome: 'Paciente de Teste', status: 'Ativo' };
const headers = { 'if-match': '"' + revisaoCadastro(original) + '"' };

function prepararRotasPerfil(opcoes = {}) {
  const eventos = [];
  const rotas = { get: new Map(), patch: new Map() };
  const express = {
    Router: () => ({
      get: (caminho, ...handlers) => rotas.get.set(caminho, handlers),
      patch: (caminho, ...handlers) => rotas.patch.set(caminho, handlers)
    })
  };
  const conexao = {
    async execute(sql, valores = []) {
      eventos.push({ sql: sql.replace(/\s+/g, ' ').trim(), valores });
      if (sql.includes("IF(modo='Dispositivo',NULL,email)")) {
        return [[{ id: 44, nome: 'Familiar de Teste', email: 'familiar@example.com', modo: 'Conta' }]];
      }
      if (sql.includes('SELECT id,nome,email,crefito FROM fisioterapeutas')) {
        return [[{ id: 9, nome: 'Fisioterapeuta', email: 'fisio@example.com', crefito: 'CREFITO-7/123-F' }]];
      }
      if (sql.includes('SELECT id,nome,DATE_FORMAT(data_nascimento')) {
        if (sql.includes('FOR UPDATE') && opcoes.pacienteExiste === false) return [[]];
        return [[{ ...original }]];
      }
      if (sql.includes('SELECT u.id AS usuario_id,u.nome,u.email,v.paciente_id')) {
        return [[
          { usuario_id: 45, nome: 'Conta Um', email: 'um@example.com', paciente_id: 17 },
          { usuario_id: 46, nome: 'Conta Dois', email: 'dois@example.com', paciente_id: 17 }
        ]];
      }
      if (sql.includes('SELECT u.id,u.nome,u.email,p.id AS paciente_id,p.nome AS paciente')) {
        return [[{ id: 31, nome: 'Familiar', email: 'familiar@example.com', paciente_id: 17, paciente: 'Paciente de Teste' }]];
      }
      if (sql.includes('SELECT u.id AS usuario_id,p.id AS paciente_id')) {
        return [opcoes.contaPacienteExiste === false
          ? []
          : [{ usuario_id: 45, paciente_id: 17 }]];
      }
      if (sql.includes('SELECT p.id AS paciente_id,p.nome AS paciente,v.papel')) {
        return [[{ paciente_id: 17, paciente: 'Paciente de Teste', papel: 'Familiar' }]];
      }
      if (sql.includes('SELECT id FROM pacientes WHERE id=? AND fisioterapeuta_id=? FOR UPDATE')) {
        return [opcoes.pacienteExiste === false ? [] : [{ id: valores[0] }]];
      }
      if (sql.includes('SELECT p.id AS paciente_id')) {
        return [opcoes.familiarExiste === false ? [] : [{ paciente_id: 17 }]];
      }
      if (sql.includes('UPDATE')) return [{ affectedRows: 1 }];
      return [[]];
    },
    async beginTransaction() { eventos.push({ transacao: 'inicio' }); },
    async commit() { eventos.push({ transacao: 'commit' }); },
    async rollback() { eventos.push({ transacao: 'rollback' }); },
    release() { eventos.push({ transacao: 'liberada' }); }
  };
  const banco = {
    execute: conexao.execute.bind(conexao),
    getConnection: async () => conexao
  };
  const middlewareProfissional = () => {};
  const middlewareDomiciliar = () => {};
  const caminhoArquivo = require.resolve('../src/rotas/perfil');
  const carregarOriginal = Module._load;
  Module._load = function (nome, pai, principal) {
    if (pai?.filename === caminhoArquivo && nome === 'express') return express;
    if (pai?.filename === caminhoArquivo && nome === '../banco/conexao') return banco;
    if (pai?.filename === caminhoArquivo && nome === '../intermediarios/autenticacao') {
      return { exigirAutenticacao: middlewareProfissional };
    }
    if (pai?.filename === caminhoArquivo && nome === '../intermediarios/acesso-domiciliar') {
      return { exigirAcessoDomiciliar: middlewareDomiciliar };
    }
    return carregarOriginal.call(this, nome, pai, principal);
  };
  delete require.cache[caminhoArquivo];
  try {
    require('../src/rotas/perfil');
  } finally {
    Module._load = carregarOriginal;
  }

  async function chamar(metodo, caminho, req = {}) {
    const handlers = rotas[metodo].get(caminho);
    assert.ok(handlers, `Rota não registrada: ${metodo.toUpperCase()} ${caminho}`);
    let resultado;
    const res = {
      status(codigo) { resultado = { status: codigo }; return this; },
      json(dados) { resultado = { status: resultado?.status || 200, dados }; return this; }
    };
    await handlers.at(-1)(req, res, erro => { if (erro) throw erro; });
    return resultado;
  }
  return { eventos, rotas, chamar, middlewareProfissional, middlewareDomiciliar };
}

test('alteração de paciente é limitada ao fisioterapeuta autenticado e auditada', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('patch', '/pacientes/:id', {
    params: { id: '17' }, headers,
    usuario: { id: 9 },
    body: { nome: 'Paciente Atualizado' }
  });

  assert.equal(resposta.status, 200);
  const buscaPaciente = sim.eventos.find(evento => evento.sql?.includes('FROM pacientes WHERE id=? AND fisioterapeuta_id=? FOR UPDATE'));
  assert.deepEqual(buscaPaciente.valores, [17, 9]);
  const atualizacao = sim.eventos.find(evento => evento.sql?.startsWith('UPDATE pacientes'));
  assert.deepEqual(atualizacao.valores, ['Paciente Atualizado', 17, 9]);
  assert.ok(sim.eventos.some(evento => evento.sql?.includes('INSERT INTO auditoria_acessos')));
  assert.ok(sim.eventos.some(evento => evento.transacao === 'commit'));
});

test('alteração do perfil profissional valida dados e registra auditoria na mesma transação', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('patch', '/fisioterapeuta', {
    usuario: { id: 9 },
    body: { nome: 'Fisioterapeuta Atualizado' }
  });

  assert.equal(resposta.status, 200);
  const atualizacao = sim.eventos.find(evento => evento.sql?.startsWith('UPDATE fisioterapeutas'));
  assert.deepEqual(atualizacao.valores, ['Fisioterapeuta Atualizado', 9]);
  assert.ok(sim.eventos.some(evento => evento.sql?.includes('INSERT INTO auditoria_acessos')));
  assert.ok(sim.eventos.some(evento => evento.transacao === 'commit'));
});

test('perfil profissional enumera todas as contas de paciente e familiares vinculados', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('get', '/fisioterapeuta', { usuario: { id: 9 } });

  assert.equal(resposta.status, 200);
  assert.deepEqual(resposta.dados.pacientes[0].contasDomiciliares, [
    { id: 45, nome: 'Conta Um', email: 'um@example.com' },
    { id: 46, nome: 'Conta Dois', email: 'dois@example.com' }
  ]);
  assert.deepEqual(resposta.dados.familiares[0], {
    id: 31,
    nome: 'Familiar',
    email: 'familiar@example.com',
    pacientes: [{ id: 17, nome: 'Paciente de Teste' }]
  });
});

test('fisioterapeuta não altera paciente de outro profissional', async () => {
  const sim = prepararRotasPerfil({ pacienteExiste: false });
  const resposta = await sim.chamar('patch', '/pacientes/:id', {
    params: { id: '17' }, headers,
    usuario: { id: 9 },
    body: { nome: 'Tentativa' }
  });

  assert.equal(resposta.status, 404);
  assert.ok(!sim.eventos.some(evento => evento.sql?.startsWith('UPDATE pacientes')));
  assert.ok(sim.eventos.some(evento => evento.transacao === 'rollback'));
});

for (const rota of ['/familiares/:id', '/pacientes/:id/contas/:contaId']) {
  test('vínculo não autoriza editar login global em ' + rota, async () => {
    const sim = prepararRotasPerfil();
    assert.equal(sim.rotas.patch.get(rota)[0], sim.middlewareProfissional);
    const r = await sim.chamar('patch',rota,{params:{id:'17',contaId:'45'},usuario:{id:9},body:{email:'conta@example.org'}});
    assert.equal(r.status,403);
    assert.equal(sim.eventos.length,0);
  });
}

test('familiares e pacientes autenticados só podem consultar o próprio perfil', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('patch', '/domiciliar', {});

  assert.equal(resposta.status, 403);
  assert.match(resposta.dados.erro, /somente para consulta/i);
  assert.equal(sim.rotas.get.get('/domiciliar')[0], sim.middlewareDomiciliar);
  assert.equal(sim.rotas.patch.get('/domiciliar')[0], sim.middlewareDomiciliar);
});

test('perfil domiciliar retorna somente a conta e os vínculos do usuário autenticado', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('get', '/domiciliar', { usuarioDomiciliar: { id: 44 } });

  assert.equal(resposta.status, 200);
  assert.deepEqual(resposta.dados.usuario, {
    id: 44,
    nome: 'Familiar de Teste',
    email: 'familiar@example.com',
    modo: 'Conta',
    perfil: 'domiciliar'
  });
  assert.deepEqual(resposta.dados.vinculos, [
    { paciente_id: 17, paciente: 'Paciente de Teste', papel: 'Familiar' }
  ]);
  assert.deepEqual(resposta.dados.cadastrosPaciente, []);
  assert.ok(sim.eventos.every(evento => !evento.sql?.includes('senha_hash')));
});

test('payload não pode escolher campos de autorização ou campos não editáveis', async () => {
  const sim = prepararRotasPerfil();
  const resposta = await sim.chamar('patch', '/pacientes/:id', {
    params: { id: '17' }, headers,
    usuario: { id: 9 },
    body: { fisioterapeuta_id: 10, nome: 'Paciente' }
  });

  assert.equal(resposta.status, 400);
  assert.equal(sim.eventos.length, 0);
});

test('edição concorrente, revisão ausente e objeto de leitura não geram UPDATE', async () => {
  for (const [cabecalho,body,status] of [
    [{},{nome:'Outro nome'},428],
    [{'if-match':'"outra"'},{nome:'Outro nome'},409],
    [headers,{...original,contasDomiciliares:[]},400],
    [headers,{status:'Alta'},400],
    [headers,{telefone:'abc'},400],
    [headers,{telefone_familiar:'7'},400],
    [headers,{patologia_principal:'Nova patologia'},400],
    [headers,{data_nascimento:'2099-01-01'},400],
    [headers,{nome:original.nome},200]
  ]) {
    const sim=prepararRotasPerfil();
    const r=await sim.chamar('patch','/pacientes/:id',{params:{id:'17'},usuario:{id:9},headers:cabecalho,body});
    assert.equal(r.status,status);
    assert.ok(!sim.eventos.some(e=>e.sql?.startsWith('UPDATE ')));
  }
});

test('auditoria do cadastro registra apenas os dados alterados',async()=>{
  const sim=prepararRotasPerfil();
  const r=await sim.chamar('patch','/pacientes/:id',{params:{id:'17'},usuario:{id:9},headers,body:{nome:'Nome corrigido'}});
  assert.equal(r.status,200);
  const evento=sim.eventos.find(e=>e.sql?.includes('INSERT INTO auditoria_identificacoes'));
  assert.deepEqual(JSON.parse(evento.valores.at(-2)),{nome:original.nome});
  assert.deepEqual(JSON.parse(evento.valores.at(-1)),{nome:'Nome corrigido'});
});

test('status exige confirmação e motivo, e a edição genérica não altera o login',async()=>{
  const sim=prepararRotasPerfil();
  for(const body of [{status:'Alta'},{status:'Alta',confirmado:true,motivo:'curto'},{status:'Alta',motivo:'fim do atendimento'}]){
    const r=await sim.chamar('patch','/pacientes/:id/situacao',{params:{id:'17'},usuario:{id:9},headers,body});
    assert.equal(r.status,400);
  }
  const r=await sim.chamar('patch','/fisioterapeuta',{usuario:{id:9},body:{email:'outro@example.org'}});
  assert.equal(r.status,400);
  assert.equal(sim.eventos.length,0);
});
