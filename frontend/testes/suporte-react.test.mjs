// Exercita os componentes reais com React no Node. Nunca abre o WhatsApp.
import { test, before, after } from 'node:test';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement as h, Children } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

let vite, Central, Formulario, mensagemComSuporte;
const dados = {
  falha: { operacao: 'Painel (GET)', resultado: 'HTTP 503' },
  contexto: { tela: 'Painel profissional', perfil: 'Fisioterapeuta' },
  aparelho: { tipo: 'Celular', navegador: 'Firefox', sistema: 'Android' },
  momento: '13:00',
};
before(async () => {
  vite = await createServer({
    root:fileURLToPath(new URL('..',import.meta.url)),
    server:{middlewareMode:true,hmr:false,watch:null},
    optimizeDeps:{noDiscovery:true},
  });
  ({default:Central,FormularioSuporte:Formulario}=await vite.ssrLoadModule('/src/suporte/CentralSuporte.jsx'));
  ({mensagemComSuporte}=await vite.ssrLoadModule('/src/suporte/relato.js'));
});
after(async()=>{await vite?.close();});

function encontrar(el,tipo) {
  if (!el || !el.props) return;
  if (el.type===tipo) return el;
  return Children.toArray(el.props.children).map(filho=>encontrar(filho,tipo)).find(Boolean);
}

function testarPrevia({destino,semDetalhes=false,voltar=false,texto='Falha ao abrir o painel.'}={}) {
  let etapa=0;
  function Ensaio() {
    const campo=Formulario({dados,destino});
    if (etapa===0) {
      etapa++;
      encontrar(campo,'textarea').props.onChange({target:{value:texto}});
      if(semDetalhes)encontrar(campo,'input').props.onChange({target:{checked:false}});
    } else if (etapa===1) {
      etapa++;
      campo.props.onSubmit({preventDefault(){}});
    } else if (etapa===2 && voltar) {
      etapa++;
      encontrar(campo,'button').props.onClick();
    }
    return campo;
  }
  return renderToStaticMarkup(h(Ensaio));
}

test('as rotas recebem rodapé e suporte. O link externo só existe após a revisão',()=>{
  for(const caminho of ['/login','/recuperar-senha','/cadastro-profissional','/dashboard','/perfil','/acompanhamento','/acompanhamento-clinico','/visualizacao-dashboard','/cuidado','/cuidado/ativar','/familiar','/paciente']){
    const html=renderToStaticMarkup(h(MemoryRouter,{initialEntries:[caminho]},h(Central,null,h('main',null,'Página'))));
    assert.match(html,/Abrir suporte técnico/);
    assert.match(html,/Campus Vitória da Conquista/);
    assert.match(html,/Privacidade/);
    assert.match(html,/Sobre/);
    assert.doesNotMatch(html,/wa\.me/);
  }
});
test('botão de falha da API aparece junto ao alerta e preserva a mensagem local',()=>{
  const erro=Object.assign(new Error('Falha de teste'),{diagnostico:dados.falha});
  const html=renderToStaticMarkup(h(MemoryRouter,null,h(Central,null,mensagemComSuporte(erro))));
  assert.match(html,/Falha de teste/);
  assert.match(html,/Relatar erro/);
  assert.equal(mensagemComSuporte(new Error('Validação local')),'Validação local');
});
test('a prévia mostra a categoria, o texto e o destino exato, sem abrir a conversa',()=>{
  const html=testarPrevia({destino:'(11) 90000-1234'});
  const link = new URL(html.match(/href="([^"]+)"/)[1]);
  assert.equal(link.pathname,'/5511900001234');
  assert.equal(link.host,'wa.me');
  assert.match(link.searchParams.get('text'),/Categoria: Erro no sistema/);
  assert.match(link.searchParams.get('text'),/HTTP 503/);
  assert.match(html,/\+55 \(11\) 90000-1234/);
  assert.match(html,/noopener noreferrer/);
  assert.doesNotMatch(html,/Chamado aberto/);
});
test('prévia sem diagnóstico omite perfil, aparelho e falha',()=>{
  const html=testarPrevia({destino:'11900001234',semDetalhes:true});
  assert.doesNotMatch(html,/503|Fisioterapeuta|Android|Firefox/);
});
test('editar o rascunho preserva o texto e remove o link até a próxima revisão',()=>{
  const html=testarPrevia({destino:'11900001234',voltar:true});
  assert.match(html,/Falha ao abrir o painel/);
  assert.match(html,/Revisar mensagem/);
  assert.doesNotMatch(html,/wa\.me/);
});
test('sem número válido a equipe recebe apenas a opção de copiar',()=>{
  const html=testarPrevia({destino:''});
  assert.match(html,/Copiar mensagem/);
  assert.doesNotMatch(html,/wa\.me/);
});
test('um link de convite no campo livre impede o compartilhamento',()=>{
  const html=testarPrevia({destino:'11900001234',texto:'https://exemplo.invalid/ativacao'});
  assert.match(html,/Remova links/);
  assert.doesNotMatch(html,/wa\.me/);
});
