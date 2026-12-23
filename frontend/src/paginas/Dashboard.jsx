import { mensagemComSuporte } from '../suporte/relato.js';
import { useEffect, useMemo, useState } from 'react';
import { useAtualizacaoVisivel } from '../servicos/useAtualizacaoVisivel.js';
import { obterDashboard } from '../servicos/dashboard.js';
import { useNavigate } from 'react-router-dom';
import MenuLateral from '../componentes/MenuLateral.jsx';
import NovaRotinaModal from '../componentes/NovaRotinaModal.jsx';
import ContatosAlertaModal from '../componentes/ContatosAlertaModal.jsx';
import Icone from '../componentes/IconeDashboard.jsx';
import './dashboard.css';

const vazio = { pacientesAtivos:0, checkinsRealizados:0, checkinsEsperados:0, alertasUrgentes:0, mediaAdesao:null, variacaoPacientes:0, pacientes:[], alertas:[], totalPacientes:0, nomeProfissional:'' };
const periodos = [['hoje','Hoje'], ['7dias','Últimos 7 dias'], ['mes','Este Mês']];
const atalhos = [
  ['person_add','Cadastrar Paciente','Novo prontuário clínico'],
  ['fitness_center','Prescrever Rotina','Exercícios domiciliares'],
  ['campaign','Mensagem em Massa','Lembretes por WhatsApp'],
  ['description','Gerar Relatório','Exportar PDF e métricas'],
];
function iniciais(nome = '') { return nome.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase() || 'CP'; }
function hora(data, ausente = 'Sem check-in') {
  if (!data) return ausente;
  const d = new Date(data);
  if (Number.isNaN(d.getTime())) return ausente;
  const hoje = new Date();
  const dias = Math.round((Date.UTC(hoje.getFullYear(),hoje.getMonth(),hoje.getDate())-Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()))/86400000);
  const horario = d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  if (dias === 0) return `Hoje, ${horario}`;
  if (dias === 1) return `Ontem, ${horario}`;
  if (dias > 1 && dias <= 7) return `Há ${dias} dias`;
  return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(d);
}
function porcentagem(valor) { return valor === null || valor === undefined || !Number.isFinite(Number(valor)) ? '—' : `${Number(valor).toLocaleString('pt-BR',{maximumFractionDigits:1})}%`; }
function normalizar(valor) { return String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR'); }
function Metrica({titulo,valor,icone,subtitulo,urgente=false,barra=null,tom='',iconeSubtitulo=null}) {
  return <article className={`cd-metrica ${tom} ${urgente?'cd-urgente':''}`}>
    <div className="cd-metrica-top"><span className="cd-rotulo">{titulo}</span><div className="cd-icone-metrica"><Icone nome={icone}/></div></div>
    <strong className="cd-valor-metrica">{valor}</strong>
    {barra!==null ? <div className="cd-barra-area"><div className="cd-barra-legenda"><span>Check-ins previstos</span><b>{barra}% realizados</b></div><div className="cd-barra"><span style={{width:`${barra}%`}}/></div></div> :
      <small className="cd-metrica-subtitulo" title={subtitulo}>{iconeSubtitulo&&<Icone nome={iconeSubtitulo}/>} {urgente&&<span className="cd-ponto vermelho"/>}{subtitulo}</small>}
  </article>;
}
function Adesao({valor}) {
  const temValor = valor !== null && valor !== undefined && Number.isFinite(Number(valor));
  const percentual = temValor ? Math.max(0,Math.min(100,Number(valor))) : 0;
  const tom = !temValor ? 'sem-valor' : percentual<50?'baixa':percentual<80?'media':'alta';
  return <div className={`cd-adesao ${tom}`}><div className="cd-adesao-trilho" aria-hidden="true"><span style={{width:`${percentual}%`}}/></div><b>{porcentagem(valor)}</b></div>;
}
export default function Dashboard({sessao=null, aoSair=null, visualizacao=false}) {
  const navigate = useNavigate();
  const [isNovaRotinaModalOpen,setIsNovaRotinaModalOpen] = useState(false);
  const [atualizacao,setAtualizacao] = useState(0);
  const [ultimaAtualizacao,setUltimaAtualizacao] = useState(null);
  const [periodo,setPeriodo] = useState('hoje');
  const [dados,setDados] = useState(vazio);
  const [erro,setErro] = useState('');
  const [carregando,setCarregando] = useState(!visualizacao && Boolean(sessao?.token));
  const [busca,setBusca] = useState('');
  const [pagina,setPagina] = useState(1);
  const [alertaContato,setAlertaContato] = useState(null);
  const [menuAberto,setMenuAberto] = useState(false);
  useEffect(()=>{
    if(visualizacao || !sessao?.token) return;
    let valido=true;
    obterDashboard(sessao.token,periodo).then(res=>{if(valido){setDados({...vazio,...res});setUltimaAtualizacao(new Date());}}).catch(e=>{if(valido)setErro(mensagemComSuporte(e));}).finally(()=>{if(valido)setCarregando(false);});
    return ()=>{valido=false;};
  },[periodo,sessao?.token,visualizacao,atualizacao]);
  useAtualizacaoVisivel(async ativo=>{try{const d=await obterDashboard(sessao.token,periodo);if(ativo()){setDados({...vazio,...d});setErro('');setUltimaAtualizacao(new Date());}}catch{if(ativo())setErro('Atualização indisponível. Os dados anteriores podem estar desatualizados.');}},!visualizacao&&Boolean(sessao?.token),30000,[sessao?.token,periodo,atualizacao]);
  function atualizarPainel(id = periodo) {
    if (visualizacao || !sessao?.token) return;
    setErro(''); setCarregando(true); setPeriodo(id); setAtualizacao(n=>n+1);
  }
  const pacientes = useMemo(()=>dados.pacientes.filter(p=>normalizar(`${p.nome} ${p.patologia_principal??''} ${p.paciente_id} prontuário #${p.paciente_id}`).includes(normalizar(busca.trim()))),[dados.pacientes,busca]);
  const itensPagina=4;
  const paginas=Math.max(1,Math.ceil(pacientes.length/itensPagina));
  const paginaAtual=Math.min(pagina,paginas);
  const listagem=pacientes.slice((paginaAtual-1)*itensPagina,paginaAtual*itensPagina);
  const razao=dados.checkinsEsperados>0?Math.max(0,Math.min(100,Math.round(dados.checkinsRealizados/dados.checkinsEsperados*100))):0;
  const temUrgentes=Number(dados.alertasUrgentes)>0;
  function acao(nome) {
    if(['Nova Rotina','Prescrever Rotina'].includes(nome)){setIsNovaRotinaModalOpen(true);return;}
    if(['Novo Paciente','Cadastrar Paciente'].includes(nome)){navigate('/acompanhamento?acao=Novo%20Paciente');return;}
    window.alert(`${nome}: esta funcionalidade ainda não integra o primeiro MVP.`);
  }
  function abrirPaciente(id) { if(!visualizacao)navigate(`/acompanhamento-clinico?paciente_id=${id}`); }
  function abrirAlertas() { document.getElementById('cd-alertas-urgentes')?.scrollIntoView({block:'start',behavior:'auto'}); }
  return <div className="cd-app" data-papel={visualizacao ? 'visitante-demo' : 'profissional'}>
    <MenuLateral aberto={menuAberto} aoFechar={()=>setMenuAberto(false)} usuario={sessao?.usuario||{nome:dados.nomeProfissional||'Fisioterapeuta'}} aoSair={aoSair} alertasUrgentes={dados.alertasUrgentes} visualizacao={visualizacao}/>
    <div className="cd-conteudo">
      <header className="cd-cabecalho">
        <button type="button" className="cd-menu-mobile" aria-label="Abrir menu" aria-expanded={menuAberto} onClick={()=>setMenuAberto(!menuAberto)}><Icone nome="menu"/></button>
        <div className="cd-busca"><Icone nome="search"/><input value={busca} onChange={e=>{setBusca(e.target.value);setPagina(1);}} placeholder="Buscar por nome, patologia ou prontuário..." aria-label="Buscar pacientes"/></div>
        <div className="cd-cabecalho-acoes">
          <button type="button" className="cd-botao-secundario" onClick={()=>acao('Nova Rotina')} aria-label="Nova Rotina"><Icone nome="assignment_add"/><span>Nova Rotina</span></button>
          <button type="button" className="cd-botao-primario" onClick={()=>acao('Novo Paciente')} aria-label="Novo Paciente"><Icone nome="person_add"/><span>Novo Paciente</span></button>
          <span className="cd-separador" aria-hidden="true"/>
          <button type="button" className="cd-notificacoes" aria-label={`Ver alertas urgentes: ${dados.alertasUrgentes} pendentes`} title="Ver alertas urgentes" onClick={abrirAlertas}><Icone nome="notifications"/>{temUrgentes&&<span/>}</button>
          <button type="button" className="cd-perfil" aria-label="Abrir meu perfil" title="Meu perfil" disabled={visualizacao} onClick={()=>navigate('/perfil')}><Icone nome="person"/></button>
        </div>
      </header>
      <main className="cd-principal">
        <section className="cd-apresentacao">
          <div><div className="cd-contexto"><span className="cd-ponto"/> ACOMPANHAMENTO FISIOTERAPÊUTICO</div><h1>Visão Geral da Clínica</h1><p>Acompanhamento de pacientes ativos, adesão domiciliar e prioridades clínicas.</p></div>
          <div className="cd-filtros"><div className="cd-periodos" role="group" aria-label="Período">{periodos.map(([id,nome])=><button type="button" key={id} className={periodo===id?'selecionado':''} aria-pressed={periodo===id} onClick={()=>visualizacao ? setPeriodo(id) : atualizarPainel(id)}>{nome}</button>)}</div>
          {!visualizacao&&<div className="cd-atualizacao"><span>{ultimaAtualizacao?`Atualizado às ${ultimaAtualizacao.toLocaleTimeString('pt-BR')}`:'Aguardando atualização'}</span><button type="button" onClick={()=>atualizarPainel()} disabled={carregando}><Icone nome="sync"/> Atualizar dados</button></div>}</div>
        </section>
        {visualizacao&&<div className="cd-aviso">Pré-visualização do layout — sem dados simulados. Os indicadores serão carregados do MySQL após a autenticação e inicialização do backend.</div>}
        {erro&&<div className="cd-erro" role="alert">Não foi possível carregar os dados: {erro}</div>}
        <section className="cd-metricas" aria-label="Indicadores">
          <Metrica titulo="Pacientes Ativos" valor={dados.pacientesAtivos} icone="group" tom="cd-crescimento" iconeSubtitulo="trending_up" subtitulo={`${dados.variacaoPacientes>=0?'+':''}${dados.variacaoPacientes} neste mês`}/>
          <Metrica titulo={periodo==='hoje'?'Check-ins Hoje':'Check-ins no Período'} valor={`${dados.checkinsRealizados}/${dados.checkinsEsperados}`} icone="check_circle" tom="cd-checkins" barra={razao}/>
          <Metrica titulo="Alertas Urgentes" valor={dados.alertasUrgentes} icone="warning" urgente={temUrgentes} tom="cd-indicador-alertas" subtitulo={temUrgentes?`${dados.alertasUrgentes} ${Number(dados.alertasUrgentes)===1?'alerta urgente pendente':'alertas urgentes pendentes'}`:'Nenhum alerta urgente pendente'}/>
          <Metrica titulo="Média de Adesão" valor={porcentagem(dados.mediaAdesao)} icone="query_stats" tom="cd-indicador-adesao" subtitulo="Concluídos em relação aos exercícios previstos no período"/>
        </section>
        <section className="cd-centro">
          <div className="cd-alertas" id="cd-alertas-urgentes">
            <div className="cd-titulo-bloco"><h2><span className={`cd-ponto ${temUrgentes?'vermelho':''}`}/> Alertas Urgentes</h2>{temUrgentes&&<span className="cd-contador">{dados.alertasUrgentes} {Number(dados.alertasUrgentes)===1?'pendente':'pendentes'}</span>}</div>
            <div className="cd-lista-alertas">{dados.alertas.length?dados.alertas.map(a=><article className="cd-alerta" key={a.id}>
              <div className="cd-alerta-cabecalho"><span className="cd-selo-urgente">Urgente</span><time>{hora(a.criado_em,'Sem data')}</time></div>
              <h3>{a.nome}</h3><p className="cd-alerta-patologia">{a.patologia_principal}</p><p className="cd-alerta-descricao">{a.descricao}</p>
              <div className="cd-alerta-acoes"><button type="button" onClick={()=>setAlertaContato(a)}>Verificar contato <Icone nome="arrow_forward"/></button><button type="button" onClick={()=>abrirPaciente(a.paciente_id)}>Abrir Acompanhamento<Icone nome="arrow_forward"/></button></div>
            </article>):<div className="cd-sem-dados"><Icone nome="verified"/><b>Nenhum alerta urgente</b><span>Os alertas clínicos pendentes aparecerão aqui.</span></div>}</div>
          </div>
          <div className="cd-pacientes">
            <div className="cd-titulo-bloco"><h2>Lista de Pacientes <span className="cd-etiqueta">{pacientes.length} recentes</span></h2><button type="button" className="cd-link" onClick={()=>navigate('/acompanhamento-clinico')}>Ver todos <Icone nome="arrow_forward"/></button></div>
            <div className="cd-tabela-cartao"><div className="cd-tabela-rolagem"><table><thead><tr><th>Paciente</th><th>Patologia</th><th>Adesão</th><th className="direita">Último Check-in</th></tr></thead><tbody>
              {listagem.map(p=><tr key={p.paciente_id} onClick={()=>abrirPaciente(p.paciente_id)} className={visualizacao?'':'cd-linha-paciente'}><td><div className="cd-pessoa"><span className={`cd-iniciais ${p.percentual_adesao!=null&&Number(p.percentual_adesao)<50?'baixa':p.percentual_adesao!=null&&Number(p.percentual_adesao)<80?'media':''}`}>{iniciais(p.nome)}</span><div><button type="button" className="cd-nome-paciente" onClick={e=>{e.stopPropagation();abrirPaciente(p.paciente_id);}} disabled={visualizacao}>{p.nome}</button><small>Prontuário #{p.paciente_id}</small></div></div></td><td>{p.patologia_principal}</td><td><Adesao valor={p.percentual_adesao}/></td><td className="direita cd-data">{hora(p.data_ultimo_checkin)}</td></tr>)}
            </tbody></table>{!listagem.length&&<div className="cd-tabela-vazia">{busca?'Nenhum paciente encontrado para esta busca.':'Nenhum paciente cadastrado.'}</div>}</div>
            <div className="cd-paginacao"><span>Exibindo {listagem.length} de {pacientes.length} pacientes</span><div><button type="button" aria-label="Página anterior" disabled={paginaAtual<=1} onClick={()=>setPagina(paginaAtual-1)}><Icone nome="chevron_left"/></button><b>{paginaAtual} / {paginas}</b><button type="button" aria-label="Próxima página" disabled={paginaAtual>=paginas} onClick={()=>setPagina(paginaAtual+1)}><Icone nome="chevron_right"/></button></div></div></div>
          </div>
        </section>
        <section className="cd-atalhos"><div className="cd-titulo-bloco"><h2><span className="cd-atalhos-titulo-icone"><Icone nome="bolt"/></span> Ações Rápidas</h2><span>Atalhos para atendimento diário</span></div><div className="cd-grade-atalhos">{atalhos.map(([icone,titulo,sub])=><button type="button" key={titulo} onClick={()=>acao(titulo)} className="cd-atalho"><span className="cd-atalho-icone"><Icone nome={icone}/></span><span><b>{titulo}</b><small>{sub}</small></span></button>)}</div></section>
        {carregando&&<div className="cd-carregando" role="status">Carregando indicadores...</div>}
      </main>
    </div>
    {alertaContato&&<ContatosAlertaModal alerta={alertaContato} token={sessao?.token} aoFechar={()=>setAlertaContato(null)}/>}
    <NovaRotinaModal aberto={isNovaRotinaModalOpen} token={sessao?.token} aoFechar={()=>setIsNovaRotinaModalOpen(false)} onSalvo={()=>atualizarPainel()}/>
  </div>;
}
