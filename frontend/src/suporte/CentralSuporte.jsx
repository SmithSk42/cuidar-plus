import { Component, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ContextoSuporte } from './relato.js';
import { categorias, contextoSeguro, dispositivo, limite, linkSuporte, mensagemSuporte, validarDescricao } from './dados.mjs';
import './suporte.css';

const build = import.meta.env.CUIDAR_BUILD;
const numero = import.meta.env.CUIDAR_SUPORTE;
const data = new Date(build.data);
const dataVersao = data.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ' (Brasília)';
const titulos = { suporte: 'Suporte técnico', sobre: 'Sobre o Cuidar+', privacidade: 'Privacidade no suporte' };

function Fone() {
  return <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 14v-3a9 9 0 0 1 18 0v5a5 5 0 0 1-5 5h-4"/>
    <rect x="3" y="11" width="4.5" height="7" rx="2"/><rect x="16.5" y="11" width="4.5" height="7" rx="2"/>
  </svg>;
}

function Informacoes({ pagina, abrir }) {
  return <div className="sup-corpo">
    {pagina === 'sobre' ? <>
      <h3>Acompanhamento fisioterapêutico domiciliar</h3>
      <p>O Cuidar+ aproxima a equipe de fisioterapia, os pacientes, os cuidadores e as famílias.</p>
      <p>IFBA · Campus Vitória da Conquista<br/>Sistemas de Informação · ACEX II</p>
      <dl className="sup-dados">
        <dt>Versão</dt><dd>{build.versao}</dd>
        <dt>Ambiente</dt><dd>{build.ambiente}</dd>
        <dt>Revisão Git</dt><dd>{build.revisao || 'Indisponível'}</dd>
        <dt>{build.compilado ? 'Compilação' : 'Início do Vite'}</dt><dd>{dataVersao}</dd>
      </dl>
      <button className="sup-link" onClick={() => abrir('privacidade')}>Privacidade no suporte</button>
    </> : <>
      <h3>Compartilhe apenas o necessário</h3>
      <p>Descreva o problema técnico sem identificar pessoas. Não envie prontuários, relatos clínicos, documentos, senhas, códigos ou links de acesso.</p>
      <p>Você pode retirar os dados técnicos e conferir o texto completo antes de continuar. A descrição fica neste formulário até você fechá-lo. O Cuidar+ não cria um histórico de chamados.</p>
      <p>Ao abrir o WhatsApp, o texto segue no link e pode ficar no histórico do navegador. O destinatário recebe a mensagem e vê seu número quando você confirma o envio no WhatsApp.</p>
      <p>Se escolher copiar, o texto vai para a área de transferência do aparelho.</p>
    </>}
    <button className="sup-primario" onClick={() => abrir('suporte')}><Fone/> Falar com o suporte</button>
  </div>;
}

export function FormularioSuporte({ dados, destino = numero }) {
  const [categoria, selecionar] = useState(dados.falha ? 'Erro no sistema' : categorias[0]);
  const [descricao, escrever] = useState('');
  const [tecnicos, incluir] = useState(true);
  const [erro, avisar] = useState('');
  const [previa, revisar] = useState(false);
  const [copia, confirmar] = useState('');
  const texto = useRef(null);
  const campo = useRef(null);
  const titulo = useRef(null);
  useLayoutEffect(() => {
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.closest('dialog')?.scrollTo(0, 0);
  }, [previa]);

  const mensagem = mensagemSuporte({ ...dados, versao: build.versao, categoria, descricao, tecnicos });
  const link = previa ? linkSuporte(destino, mensagem) : null;
  const telefone = link && new URL(link).pathname.slice(1)
    .replace(/^55(\d{2})(\d{4,5})(\d{4})$/, '+55 ($1) $2-$3');
  function conferir(evento) {
    evento.preventDefault();
    const alerta = validarDescricao(descricao);
    avisar(alerta);
    if (alerta) { campo.current?.focus(); return; }
    confirmar('');
    revisar(true);
  }
  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem);
      confirmar('Mensagem copiada. Cole na conversa com a equipe de suporte.');
    } catch {
      texto.current?.focus();
      texto.current?.select();
      confirmar('Selecione e copie a mensagem acima pelo menu do aparelho ou com Ctrl+C.');
    }
  }

  if (previa) return <div className="sup-corpo">
    <h3 tabIndex={-1} ref={titulo}>Confira sua mensagem</h3>
    <p>Revise o texto e remova qualquer dado pessoal antes de compartilhar.</p>
    <textarea className="sup-previa" ref={texto} readOnly value={mensagem} aria-label="Mensagem completa"/>
    {link ? <>
      <p>O WhatsApp abrirá a conversa com <strong>{telefone}</strong>. Confira o destinatário e confirme o envio no aplicativo.</p>
      <a className="sup-primario" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" href={link}>
        Continuar pelo WhatsApp <span aria-hidden="true">↗</span>
      </a>
    </> : <p className="sup-aviso" role="status">O WhatsApp da equipe ainda não está configurado. Copie a mensagem para compartilhar pelo canal de suporte da equipe.</p>}
    <div className="sup-acoes">
      <button type="button" className="sup-secundario" onClick={() => revisar(false)}>Editar</button>
      <button type="button" className="sup-secundario" onClick={copiar}>Copiar mensagem</button>
    </div>
    <p role="status">{copia}</p>
  </div>;

  return <form className="sup-corpo" onSubmit={conferir} noValidate>
    <div><h3 tabIndex={-1} ref={titulo}>Como podemos ajudar?</h3>
      <p>Use este canal para dúvidas sobre o sistema. Para orientações clínicas, fale com a equipe de saúde.</p></div>
    <label>Categoria
      <select value={categoria} onChange={e => selecionar(e.target.value)}>
        {categorias.map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
    <div>
      <label htmlFor="sup-descricao">Descreva o que aconteceu</label>
      <textarea id="sup-descricao" rows={4} ref={campo} maxLength={limite} required autoComplete="off"
        aria-invalid={Boolean(erro)} aria-describedby="sup-ajuda sup-erro"
        placeholder="O que você tentou fazer e o que apareceu na tela?"
        value={descricao} onChange={e => { escrever(e.target.value); avisar(''); }}/>
      <div className="sup-contador">{descricao.length} / {limite}</div>
      <div id="sup-erro" role="alert">{erro}</div>
    </div>
    <p id="sup-ajuda" className="sup-aviso"><strong>Proteja sua privacidade.</strong> Não inclua nomes de pacientes, informações clínicas, documentos, senhas ou códigos.</p>
    <div className="sup-info">
      <label className="sup-check"><input type="checkbox" checked={tecnicos} onChange={e => incluir(e.target.checked)}/>Incluir dados técnicos</label>
      {tecnicos && <p>{dados.contexto.tela} · {dados.contexto.perfil}<br/>
        {dados.aparelho.tipo} · {dados.aparelho.sistema} · {dados.aparelho.navegador} · v{build.versao}
        {dados.falha && <><br/>{dados.falha.operacao} · {dados.falha.resultado}</>}</p>}
    </div>
    <button type="submit" className="sup-primario">Revisar mensagem <span aria-hidden="true">→</span></button>
  </form>;
}

function Painel({ estado, fechar, abrir }) {
  const dialogo = useRef(null);
  useLayoutEffect(() => {
    const elemento = dialogo.current;
    const anterior = document.body.style.overflow;
    elemento.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      elemento.close();
      document.body.style.overflow = anterior;
    };
  }, []);
  return <dialog className="sup-painel" aria-labelledby="sup-titulo" ref={dialogo}
    onKeyDown={e => e.stopPropagation()} onCancel={e => { e.preventDefault(); fechar(); }}
    onClick={e => { if (e.target === dialogo.current && e.clientX < e.currentTarget.getBoundingClientRect().left) fechar(); }}>
    <div className="sup-cabecalho">
      <div className="sup-simbolo"><Fone/></div>
      <div><small>Cuidar+</small><h2 id="sup-titulo">{titulos[estado.pagina]}</h2></div>
      <button type="button" aria-label="Fechar painel" onClick={fechar}>×</button>
    </div>
    {estado.pagina === 'suporte' ? <FormularioSuporte dados={estado}/> : <Informacoes pagina={estado.pagina} abrir={abrir}/>}
  </dialog>;
}

class ProtegerTelas extends Component {
  state = { falhou: false };
  static getDerivedStateFromError() { return { falhou: true }; }
  render() {
    if (!this.state.falhou) return this.props.children;
    return <main className="sup-falha" role="alert">
      <h1>Não foi possível mostrar esta página</h1>
      <p>Recarregue a página ou relate a falha à equipe de suporte técnico.</p>
      <button className="sup-primario" onClick={() => window.location.reload()}>Recarregar página</button>
      <button className="sup-secundario" onClick={() => this.props.abrir('suporte', {
        operacao: 'Exibir tela', resultado: 'Falha na interface',
      })}>Relatar erro</button>
    </main>;
  }
}

export default function CentralSuporte({ children }) {
  const [estado, definir] = useState(null);
  const { pathname, key } = useLocation();
  const abrir = useCallback((pagina, falha) => {
    const tela = document.querySelector('#root [data-papel]');
    definir({
      pagina, falha, chave: key, contexto: contextoSeguro(pathname, tela?.dataset),
      aparelho: dispositivo(navigator.userAgent, navigator.maxTouchPoints),
      momento: new Date().toLocaleString('pt-BR'),
    });
  }, [pathname, key]);
  // Limpa o rascunho se a aplicação redirecionar enquanto o painel está aberto.
  if (estado && estado.chave !== key) definir(null);
  const suporte = () => abrir('suporte');
  return <ContextoSuporte.Provider value={abrir}>
    <ProtegerTelas abrir={abrir}>{children}</ProtegerTelas>
    <button type="button" className="sup-aba" onClick={suporte} aria-label="Abrir suporte técnico" aria-haspopup="dialog">
      <Fone/><span>Suporte</span>
    </button>
    <footer className="sup-rodape">
      <span>© {data.getFullYear()} Cuidar+ · IFBA <span className="sup-campus">Campus Vitória da Conquista</span></span>
      <span>v{build.versao}{build.ambiente !== 'Produção' && <> · {build.ambiente} · {build.revisao || 'Sem revisão Git'} · {dataVersao}</>}</span>
      <nav aria-label="Ajuda e informações">
        <button onClick={suporte}>Suporte técnico</button>
        <button onClick={() => abrir('privacidade')}>Privacidade</button>
        <button onClick={() => abrir('sobre')}>Sobre</button>
      </nav>
    </footer>
    {estado && <Painel estado={estado} fechar={() => definir(null)} abrir={abrir}/>}
  </ContextoSuporte.Provider>;
}
