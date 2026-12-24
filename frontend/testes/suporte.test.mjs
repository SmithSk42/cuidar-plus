import test from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from '../src/servicos/api.js';
import { categorias, contextoSeguro, dispositivo, diagnostico, linkSuporte, mensagemSuporte, validarDescricao } from '../src/suporte/dados.mjs';
import { metadados } from '../versao.mjs';

const exemplo = {
  categoria: categorias[4], descricao: 'Ao salvar aparece uma tela vazia.',
  contexto: contextoSeguro('/perfil', {papel: 'profissional'}),
  aparelho: dispositivo('Windows Chrome/123 Edg/123'), versao: '0.2.0', momento: '12:00', tecnicos: true,
};

test('WhatsApp usa DDD, preserva acentos, quebras e caracteres reservados sem injetar parâmetros', () => {
  const texto='Olá! Ação + #2 & teste=1\nRetorno?';
  for(const telefone of ['11900001234','+55 (11) 90000-1234','5511900001234']){
    const link=new URL(linkSuporte(telefone,texto));
    assert.equal(link.origin,'https://wa.me');
    assert.equal(link.pathname,'/5511900001234');
    assert.deepEqual([...link.searchParams],[['text',texto]]);
    assert.equal(link.hash,'');
  }
});
test('WhatsApp não monta link sem destino válido ou sem conteúdo',()=>{
  for(const valor of [undefined,'',' ', '779', '00000000000','https://site.invalid','(00) 90000-1234','11900001234?x=1']){
    assert.equal(linkSuporte(valor,'Teste'),null);
  }
  assert.equal(linkSuporte('11900001234','  '),null);
});
test('formulário limita a descrição e bloqueia colagens frequentes de dados sensíveis',()=>{
  for(const entrada of ['','   ','x'.repeat(601),'https://teste.invalid/ativar','teste@example.org','(77) 90000-0000','123.456.789-10','senha: exemplo','token=abc','e'.repeat(64)]){
    assert.ok(validarDescricao(entrada));
  }
  assert.equal(validarDescricao('Não consigo recuperar a senha.'),'');
  assert.equal(validarDescricao('Texto '.repeat(100)),'');
});
test('apenas rótulos conhecidos podem identificar a tela e o perfil',()=>{
  assert.deepEqual(contextoSeguro('/dashboard',{papel:'visitante'}),{perfil:'Visitante',tela:'Acesso profissional'});
  assert.equal(contextoSeguro('/perfil',{papel:'profissional'}).perfil,'Fisioterapeuta');
  for (const papel of ['Cuidador','Familiar','Paciente']) {
    assert.deepEqual(contextoSeguro('/cuidado',{papel,tela:'historico'}),{perfil:papel,tela:'Histórico'});
  }
  assert.doesNotMatch(JSON.stringify(contextoSeguro('/cuidado',{papel:'Nome privado',tela:'Nome privado'})),/privado/);
  assert.equal(contextoSeguro('/convite/privado?token=segredo').tela,'Cuidar+');
});
test('dispositivo reconhece Edge, Chrome Android e Safari de iPad sem expor o agente bruto',()=>{
  assert.deepEqual(exemplo.aparelho,{navegador:'Edge',sistema:'Windows',tipo:'Computador'});
  assert.deepEqual(dispositivo('Android 12 Chrome/111 Mobile Safari'),{navegador:'Chrome',sistema:'Android',tipo:'Celular'});
  assert.deepEqual(dispositivo('Macintosh Safari',5),{navegador:'Safari',sistema:'iPadOS',tipo:'Tablet'});
});
test('falha contém operação e status, sem URL, id de paciente ou resposta da API',()=>{
  const falha=diagnostico('/api/acompanhamento-clinico/79123/ocorrencias/120?token=segredo','PATCH',
    new Response('segredo',{status:502,headers:{'X-Request-ID':'dado-privado'}}));
  const texto=mensagemSuporte({...exemplo,falha});
  assert.match(texto,/Ocorrências \(PATCH\)/);
  assert.match(texto,/HTTP 502/);
  assert.doesNotMatch(texto,/segredo|79123|privado|\/api\//);
});
test('só referências técnicas no formato UUID entram na mensagem',()=>{
  const id='361c6443-7ed3-4387-bc08-1037f66ff134';
  const falha=diagnostico('/api/login','POST',new Response('',{status:500,headers:{'X-Request-ID':id}}));
  assert.equal(falha.referencia,id);
  assert.ok(mensagemSuporte({...exemplo,falha}).includes(id));
});
test('desmarcar dados técnicos remove todo o contexto automático',()=>{
  const texto=mensagemSuporte({...exemplo,tecnicos:false,falha:diagnostico('/api/login','POST')});
  assert.equal(texto,'Cuidar+ | Suporte técnico\nCategoria: Erro no sistema\n\n'+exemplo.descricao);
});
test('a API preserva o erro original e isola o diagnóstico por requisição simultânea',async t=>{
  t.mock.method(globalThis,'fetch',async path=>{
    if(path.startsWith('/api/pacientes'))throw new Error('segredo');
    return Response.json({erro:'mensagem privada',codigo:'CODIGO_INTERNO'},{status:409});
  });
  const [a,b]=await Promise.allSettled([apiRequest('/api/pacientes/7?token=secreto'),apiRequest('/api/rotinas',{method:'POST',body:{nome:'privado'},token:'secreto'})]);
  assert.equal(a.reason.diagnostico.resultado,'Falha de conexão');
  assert.equal(b.reason.status,409);
  assert.equal(b.reason.codigo,'CODIGO_INTERNO');
  assert.equal(b.reason.diagnostico.operacao,'Rotinas (POST)');
  assert.doesNotMatch(JSON.stringify([a.reason.diagnostico,b.reason.diagnostico]),/privad|CODIGO_INTERNO|secreto|segredo/);
});
test('resposta inválida da API preserva HTTP sem anexar conteúdo bruto',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('segredo',{status:503}));
  await assert.rejects(apiRequest('/api/dashboard'),e=>e.diagnostico.resultado==='HTTP 503'&&!JSON.stringify(e).includes('segredo'));
});
test('metadados distinguem desenvolvimento, produção e homologação e limitam revisão Git',()=>{
  const env={VITE_REVISAO:'1234abcde'};
  assert.equal(metadados(env,'development','serve').ambiente,'Desenvolvimento');
  const prod=metadados(env,'production','build');
  assert.equal(prod.ambiente,'Produção');
  assert.equal(prod.revisao,'1234abcd');
  assert.equal(prod.compilado,true);
  assert.ok(Date.parse(prod.data));
  assert.equal(metadados({...env,VITE_AMBIENTE:'homologacao'},'production','build').ambiente,'Homologação');
  assert.equal(metadados({VITE_REVISAO:'nao-e-hash'},'production','build').revisao,'');
});
