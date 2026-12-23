import { mensagemComSuporte } from '../suporte/relato.js';
import LivroFrequencia from '../componentes/LivroFrequencia.jsx';
import PainelDor from '../componentes/PainelDor.jsx';
import {formatarExercicio} from '../servicos/formatarExercicio.mjs';
import GestaoIdentificacoes from "../componentes/GestaoIdentificacoes.jsx";
import LogoCuidar from '../componentes/LogoCuidar.jsx';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../servicos/api.js';
import {Link, useSearchParams} from 'react-router-dom';
import ConfirmacaoSaida from '../componentes/ConfirmacaoSaida.jsx';
import NovaRotinaModal from '../componentes/NovaRotinaModal.jsx';
import AcessoDomiciliar from '../componentes/AcessoDomiciliar.jsx';
import {useAtualizacaoVisivel} from '../servicos/useAtualizacaoVisivel.js';
import './acompanhamento-clinico.css';

const nomesDias = { Seg: 'Seg', Ter: 'Ter', Qua: 'Qua', Qui: 'Qui', Sex: 'Sex', Sab: 'Sáb', Dom: 'Dom' };
function Icone({ nome, className = '' }) {
  if(nome==='assignment'||nome==='call')return <svg className={`acli-icone-svg ${className}`} aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{nome==='assignment'?<><rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1" fill="white"/><path d="M9 11h6M9 15h6"/></>:<path d="M7 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2-2-5Z"/>}</svg>;
  return <span className={`material-symbols-outlined ${className}`} aria-hidden="true">{nome}</span>;
}
function iniciais(nome = '') {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || 'CP';
}
function dataBrasileira(valor, comHora = false) {
  if (!valor) return 'Não informado';
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(valor)) ? new Date(`${valor}T12:00:00`) : new Date(valor);
  if (Number.isNaN(data.getTime())) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR', comHora ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }).format(data);
}
function diasLegiveis(valor) {
  if (!valor) return 'Todos os dias';
  return String(valor).split(',').map(dia => nomesDias[dia.trim()] || dia.trim()).join(', ');
}
function telefoneWhatsApp(telefone) {
  const digitos = String(telefone || '').replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  if (digitos.length >= 12 && digitos.length <= 13) return digitos;
  return null;
}

function CartaoVazio({ icone, titulo, descricao }) {
  return <div className="acli-vazio"><Icone nome={icone}/><strong>{titulo}</strong><span>{descricao}</span></div>;
}

function ListaRotinaPrescrita({ rotina }) {
  const [aba, setAba] = useState(() => rotina.exercicios.length || !rotina.medicamentos.length ? 'exercicios' : 'medicamentos');
  const [paginas, setPaginas] = useState({ exercicios: 1, medicamentos: 1 });
  const [abertos, setAbertos] = useState({});
  const itens = rotina[aba];
  const total = Math.max(1, Math.ceil(itens.length / 5));
  const pagina = Math.min(paginas[aba], total);
  const inicio = (pagina - 1) * 5;
  const mudarPagina = valor => setPaginas(anterior => ({ ...anterior, [aba]: valor }));
  return <div className="acli-lista-rotina">
    <div className="acli-rotina-abas" role="group" aria-label="Itens da rotina">
      {[['exercicios','fitness_center','Exercícios'],['medicamentos','medication','Medicamentos']].map(([id,icone,nome]) => <button key={id} type="button" aria-pressed={aba===id} onClick={()=>setAba(id)}><Icone nome={icone}/>{nome}<span>{rotina[id].length}</span></button>)}
    </div>
    {!itens.length ? <CartaoVazio icone={aba==='exercicios'?'fitness_center':'medication'} titulo={aba==='exercicios'?'Sem exercícios nesta rotina':'Nenhum medicamento nesta rotina'} descricao={aba==='exercicios'?'Uma rotina pode conter apenas medicamentos.':'Os medicamentos aparecerão aqui quando forem vinculados à rotina.'}/> : <>
      <div className="acli-rotina-itens">
        {itens.slice(inicio,inicio+5).map((item,i)=>{
          const ex = aba==='exercicios';
          const chave = `${aba}-${ex?item.item_id:item.id}`;
          const aberto = Boolean(abertos[chave]);
          return <article className="acli-rotina-item" key={chave}>
            <button type="button" className="acli-rotina-item-toggle" aria-expanded={aberto} aria-controls={`detalhe-${chave}`} onClick={()=>setAbertos(anterior=>({...anterior,[chave]:!aberto}))}>
              <span className="acli-contador-ex">{inicio+i+1}</span>
              <span className="acli-rotina-item-texto"><strong>{item.nome}</strong><small>{ex?<>{formatarExercicio(item)} · {diasLegiveis(item.dias_semana)}</>:<>{item.dose_informada} · {item.via_administracao} · {item.frequencia_texto}</>}</small></span>
              {!ex&&<span className={`acli-badge ${item.status==='Ativo'?'verde':'neutro'}`}>{item.status}</span>}
              <Icone nome={aberto?'expand_less':'expand_more'}/>
            </button>
            <div id={`detalhe-${chave}`} className="acli-rotina-item-detalhe" hidden={!aberto}>
              {ex?<>{item.descricao&&<p>{item.descricao}</p>}{item.observacoes&&<p className="acli-orientacao"><b>Observação:</b> {item.observacoes}</p>}{!item.descricao&&!item.observacoes&&<p>Sem orientações adicionais.</p>}</>:<>
                {item.apresentacao&&<p><b>Apresentação:</b> {item.apresentacao}</p>}
                <p className="acli-orientacao"><b>Orientação registrada:</b> {item.orientacao_prescrita}</p>
                <p><b>Prescritor registrado:</b> {item.prescritor_nome}{item.referencia_prescricao?` · Referência: ${item.referencia_prescricao}`:''}</p>
                <div className="acli-horarios">{item.horarios.length?item.horarios.map(h=><span key={h.id}><Icone nome="schedule"/>{h.horario} · {diasLegiveis(h.dias_semana)}</span>):<span>Sem horário ativo</span>}</div>
              </>}
            </div>
          </article>;
        })}
      </div>
      <div className="acli-rotina-paginacao"><span aria-live="polite">Exibindo {inicio+1}–{Math.min(inicio+5,itens.length)} de {itens.length}</span>{total>1&&<div><button type="button" aria-label="Página anterior" disabled={pagina===1} onClick={()=>mudarPagina(pagina-1)}><Icone nome="chevron_left"/></button><span>Página {pagina} de {total}</span><button type="button" aria-label="Próxima página" disabled={pagina===total} onClick={()=>mudarPagina(pagina+1)}><Icone nome="chevron_right"/></button></div>}</div>
    </>}
  </div>;
}

export default function AcompanhamentoClinico({ sessao, aoSair }) {
  const token = sessao.token;
  const [parametros, definirParametros] = useSearchParams();
  const [pacientes, setPacientes] = useState([]);
  const [pacientesProntos, setPacientesProntos] = useState(false);
  const [pacienteId, setPacienteId] = useState(() => {
    const id = Number(parametros.get('paciente_id'));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  });
  const [dados, setDados] = useState(null);
  const [rotinaId, setRotinaId] = useState(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [edicaoOcorrencia, setEdicaoOcorrencia] = useState(null);
  const [erroOcorrencia, setErroOcorrencia] = useState('');
  const [processandoOcorrencia, setProcessandoOcorrencia] = useState(null);
  const [mostrarContato, setMostrarContato] = useState(false);
  const [ciclo,setCiclo]=useState(null);
  const [salvandoCiclo,setSalvandoCiclo]=useState(false);
  const [erroCiclo,setErroCiclo]=useState('');
  const [rotinaEdicao,setRotinaEdicao]=useState(null);
  const [isNovaRotinaModalOpen, setIsNovaRotinaModalOpen] = useState(false);

  useEffect(() => {
    let ativo = true;
    apiRequest('/api/pacientes', { token }).then(resposta => {
      if (!ativo) return;
      const encontrados = resposta.pacientes || [];
      setPacientes(encontrados);
      setPacientesProntos(true);
      if (!encontrados.length) setCarregando(false);
      setPacienteId(anterior => encontrados.some(p => Number(p.id) === Number(anterior))
        ? anterior : (encontrados[0]?.id ?? null));
    }).catch(e => { if (ativo) { setErro(mensagemComSuporte(e)); setCarregando(false); } });
    return () => { ativo = false; };
  }, [token]);

  const aplicarDados = useCallback((resposta, rotinaPreferida = null) => {
    setDados(resposta);
    setRotinaId(anterior => resposta.rotinas.some(r => Number(r.id) === Number(rotinaPreferida || anterior))
      ? Number(rotinaPreferida || anterior) : (resposta.rotinas.find(r => r.status === 'Ativa')?.id || resposta.rotinas[0]?.id || null));
  }, []);

  const consultar = useCallback(id => apiRequest(`/api/acompanhamento-clinico/${id}`, { token }), [token]);
  async function recarregar(id, autorizado = () => true, rotinaPreferida = null) {
    const resposta = await consultar(id);
    if (autorizado()) aplicarDados(resposta, rotinaPreferida);
  }

  useEffect(() => {
    if (!pacientesProntos) return;
    if (!pacienteId) return;
    let ativo = true;
    consultar(pacienteId).then(resposta => { if (ativo) aplicarDados(resposta); })
      .catch(e => { if (ativo) setErro(mensagemComSuporte(e)); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [pacienteId, pacientesProntos, consultar, aplicarDados]);

  useAtualizacaoVisivel(async(ativo)=>{if(pacienteId&&!isNovaRotinaModalOpen&&!edicaoOcorrencia&&!processandoOcorrencia&&!ciclo&&!salvandoCiclo)await recarregar(pacienteId,ativo);},Boolean(pacienteId)&&pacientesProntos,45000,[pacienteId,token,isNovaRotinaModalOpen,edicaoOcorrencia?.id,processandoOcorrencia,ciclo?.id,salvandoCiclo]);

  function selecionarPaciente(valor) {
    const id = Number(valor) || null;
    if (id === pacienteId) return;
    setCarregando(Boolean(id)); setDados(null); setErro(''); setAviso('');
    setPacienteId(id);
    setMostrarContato(false);
    setEdicaoOcorrencia(null);
    setErroOcorrencia('');
    setRotinaEdicao(null);
    const proximos = new URLSearchParams(parametros);
    if (id) proximos.set('paciente_id', String(id));
    else proximos.delete('paciente_id');
    definirParametros(proximos, {replace:true});
  }

  function abrirEdicaoOcorrencia(ocorrencia,status){
    setErroOcorrencia('');
    setEdicaoOcorrencia({id:ocorrencia.id,status,descricao:''});
  }

  async function atualizarOcorrencia(evento,ocorrencia){
    evento.preventDefault();
    if(!edicaoOcorrencia||edicaoOcorrencia.id!==ocorrencia.id||processandoOcorrencia)return;
    const {status,descricao}=edicaoOcorrencia;
    const nota=descricao.trim();
    if(status==='Em_Analise'&&!nota){setErroOcorrencia('Descreva a análise antes de salvar.');return;}
    setErro('');setAviso('');setErroOcorrencia('');setProcessandoOcorrencia(ocorrencia.id);
    try{
      await apiRequest(`/api/acompanhamento-clinico/${pacienteId}/ocorrencias/${ocorrencia.id}`,{
        method:'PATCH',token,body:{status,descricao:nota}
      });
      // A gravação foi confirmada. Não mantém a ação disponível caso a atualização falhe.
      const agora=new Date().toISOString();
      setDados(anterior=>anterior&&({...anterior,
        ocorrencias:anterior.ocorrencias.map(o=>o.id===ocorrencia.id?{...o,status,...(status==='Em_Analise'?{descricao_analise:nota,analisado_em:agora}:{descricao_encerramento:nota||null,encerrado_em:agora})}:o),
        alertas:status==='Encerrado'?anterior.alertas.filter(a=>Number(a.ocorrencia_id)!==Number(ocorrencia.id)):anterior.alertas
      }));
      setEdicaoOcorrencia(null);
      setAviso(status==='Em_Analise'?'Análise registrada. O alerta continua pendente.':'Ocorrência encerrada. O alerta vinculado saiu das notificações.');
      try{await recarregar(pacienteId);}catch(e){setErro(mensagemComSuporte(e,'Andamento salvo, mas não foi possível atualizar os dados. Tente atualizar a página.'));}
    }catch(e){setErroOcorrencia(mensagemComSuporte(e));}finally{setProcessandoOcorrencia(null);}
  }

  function abrirCiclo(r,acao){setErroCiclo('');setCiclo({id:r.id,revisao:Number(r.revisao),titulo:r.titulo,acao,motivo:'',observacoes:''});}
  async function salvarCiclo(e){
    e.preventDefault();if(!ciclo||salvandoCiclo)return;
    setSalvandoCiclo(true);setErroCiclo('');
    try{
      const resposta=await apiRequest(`/api/rotinas/${ciclo.id}/status`,{token,method:'PATCH',body:ciclo});
      setDados(d=>d&&({...d,rotinas:d.rotinas.map(r=>r.id===ciclo.id?{...r,...resposta,motivo_interrupcao:ciclo.motivo,observacoes_interrupcao:ciclo.observacoes}:r)}));
      setCiclo(null);setAviso('Situação da rotina atualizada. Histórico preservado.');
      try{await recarregar(pacienteId,()=>true,ciclo.id);}catch(e){setErro(mensagemComSuporte(e,'Alteração salva. Atualize a página para conferir os dados.'));}
    }catch(e){setErroCiclo(mensagemComSuporte(e));}finally{setSalvandoCiclo(false);}
  }
  const paciente = dados?.paciente;
  const rotina = useMemo(() => dados?.rotinas?.find(r => Number(r.id) === Number(rotinaId)) || null, [dados, rotinaId]);
  const confirmacoesPorDia = useMemo(() => new Map((dados?.registros_medicamentos || []).map(r => [r.data, r])), [dados]);
  const alertasPendentes = (dados?.alertas || []).filter(a => a.status === 'Pendente');
  const contatos = paciente?.telefone_familiar?.replace(/\D/g, '') || '';
  const whatsapp = telefoneWhatsApp(paciente?.telefone_familiar);
  const semInformacao = !carregando && !dados;

  return <div className="acli-app" data-papel="profissional">
    <header className="acli-topo">
      <Link to="/dashboard" className="acli-logo" aria-label="Cuidar+ - Dashboard"><LogoCuidar tamanho={36}/>Cuidar<span>+</span></Link>
      <div className="acli-topo-direita"><span className="acli-descricao">Acompanhamento clínico domiciliar</span><span className="acli-avatar-prof">{iniciais(sessao.usuario?.nome)}</span><div className="acli-profissional"><b>{sessao.usuario?.nome}</b><small>Fisioterapeuta</small></div><ConfirmacaoSaida aoSair={aoSair} className="acli-sair">Sair</ConfirmacaoSaida></div>
    </header>

    <main className="acli-conteudo">
      <nav className="acli-links" aria-label="Navegação do profissional"><Link to="/dashboard">Dashboard</Link><Icone nome="chevron_right"/><strong>Acompanhamento individual</strong></nav>

      <section className="acli-seletor-card" aria-label="Seleção de paciente">
        <div><div className="acli-etiqueta">PAINEL DO FISIOTERAPEUTA</div><h1>Acompanhamento do paciente</h1><p>Consulte as rotinas, os registros domiciliares e as ocorrências de cada paciente.</p></div>
        <label className="acli-campo-selecao">Selecionar paciente
          <select aria-label="Selecionar paciente" value={pacienteId ?? ''} onChange={e => selecionarPaciente(e.target.value)} disabled={!pacientes.length||isNovaRotinaModalOpen||Boolean(edicaoOcorrencia)||Boolean(processandoOcorrencia)||Boolean(ciclo)||salvandoCiclo}>
            {!pacientes.length && <option value="">Nenhum paciente cadastrado</option>}
            {pacientes.map(p => <option key={p.id} value={p.id}>{p.nome} — {p.status}</option>)}
          </select>
        </label>
      </section>

      {erro && <div className="acli-aviso-erro" role="alert">{erro}</div>}
      {aviso && <div className="acli-aviso-sucesso" role="status">{aviso}</div>}
      {carregando && <div className="acli-carregando" role="status">Carregando acompanhamento...</div>}
      {semInformacao && <CartaoVazio icone="person_search" titulo="Sem informações para exibir" descricao={pacientes.length ? 'Selecione um paciente ou tente recarregar a página.' : 'Cadastre seu primeiro paciente no painel de gerenciamento.'}/>}

      {paciente && <>
        <section className="acli-paciente-cabecalho">
          <div className="acli-paciente-identidade"><div className="acli-avatar-paciente">{iniciais(paciente.nome)}</div><div className="acli-paciente-detalhes">
            <div className="acli-nome-linha"><h2>{paciente.nome}</h2><span className={`acli-badge ${paciente.status === 'Ativo' ? 'verde' : 'neutro'}`}>{paciente.status}</span><small>Paciente #{paciente.id}</small></div>
            {paciente.nome_preferido && <p className="acli-preferido">Nome preferido: {paciente.nome_preferido}</p>}
            <p><Icone nome="stethoscope"/> <b>Patologia:</b> {paciente.patologia_principal}</p>
            {(paciente.objetivo_geral || dados.metas?.length > 0) && <p className="acli-meta"><Icone nome="target"/> <b>Meta:</b> {dados.metas.find(m => m.status === 'Em_Andamento')?.descricao || paciente.objetivo_geral || dados.metas[0]?.descricao}</p>}
          </div></div>
          <div className="acli-contato-area"><button type="button" className="acli-botao-claro" onClick={() => setMostrarContato(true)}><Icone nome="call"/> Contato familiar</button></div>
        </section>

        <section className="acli-grade-principal">
          <div className="acli-coluna-principal">
            <AcessoDomiciliar situacao={paciente.status} key={pacienteId + paciente.status} pacienteId={pacienteId} token={token}/>
            <GestaoIdentificacoes key={`ident-${pacienteId}`} pacienteId={pacienteId} token={token} aoSalvar={()=>recarregar(pacienteId)}/>
            <section className="acli-bloco">
              <div className="acli-bloco-cabecalho"><div><h2><Icone nome="assignment"/> Rotina prescrita</h2><p>Exercícios e medicamentos informados para acompanhamento domiciliar.</p></div><div className="flex flex-wrap gap-2"><button type="button" className="acli-botao-secundario" disabled={paciente.status!=='Ativo'} onClick={()=>{setRotinaEdicao(null);setIsNovaRotinaModalOpen(true);}}><Icone nome="add_circle"/> Nova Rotina</button>{paciente.status==='Ativo' && rotina?.status==='Ativa' && <button type="button" className="acli-botao-secundario" onClick={()=>{setRotinaEdicao(rotina);setIsNovaRotinaModalOpen(true);}}><Icone nome="edit"/> Editar Rotina</button>}{paciente.status==='Ativo' && rotina?.status==='Ativa'&&<button className="acli-botao-secundario" onClick={()=>abrirCiclo(rotina,'suspender')}>Suspender</button>}{paciente.status==='Ativo' && rotina?.status==='Suspensa'&&<button className="acli-botao-secundario" onClick={()=>abrirCiclo(rotina,'retomar')}>Retomar</button>}{['Ativa','Suspensa'].includes(rotina?.status)&&<button className="acli-botao-secundario accli-encerrar" onClick={()=>abrirCiclo(rotina,'encerrar')}>Encerrar rotina</button>}</div></div>
              {dados.rotinas.length ? <>
                <label className="acli-seletor-rotina">Rotina a visualizar
                  <select value={rotinaId ?? ''} onChange={e => {setRotinaId(Number(e.target.value));}}>
                    {dados.rotinas.map(r => <option value={r.id} key={r.id}>{r.titulo} — v{r.versao||1} — {r.status}</option>)}
                  </select>
                </label>
                {rotina && <>
                  <div className="acli-rotina-resumo"><div><h3>{rotina.titulo} · v{rotina.versao||1}</h3><span>Início: {dataBrasileira(rotina.data_inicio)}{rotina.data_fim ? ` · Fim: ${dataBrasileira(rotina.data_fim)}` : ' · Sem data final'}</span></div><span className={`acli-badge ${rotina.status === 'Ativa' ? 'verde' : 'neutro'}`}>{rotina.status}</span></div>
                  
                  {['Suspensa','Encerrada'].includes(rotina.status)&&<p className="acli-relato"><b>Motivo:</b> {rotina.motivo_interrupcao}{rotina.observacoes_interrupcao&&` · ${rotina.observacoes_interrupcao}`}</p>}
                  <ListaRotinaPrescrita key={`${pacienteId}-${rotina.id}`} rotina={rotina}/>

                </>}
              </> : <CartaoVazio icone="event_note" titulo="Nenhuma rotina cadastrada" descricao="Crie uma rotina no painel para iniciar o acompanhamento."/>}
              <div className="acli-nota">As informações de medicamentos reproduzem orientações registradas de uma prescrição existente. O Cuidar+ não prescreve ou altera tratamentos.</div>
            </section>
            <section className="acli-bloco"><LivroFrequencia key={pacienteId} pacienteId={pacienteId} token={token}/></section>
          </div>

          <aside className="acli-coluna-lateral">
            <section className="acli-bloco"><PainelDor checkins={dados.checkins}/></section>
            <section className="acli-bloco accli-alertas"><div className="acli-bloco-cabecalho"><div><h2><Icone nome="notifications_active"/> Alertas do paciente</h2><p>Ocorrências que exigem análise profissional. Registre o andamento em Ocorrências domiciliares.</p></div>{alertasPendentes.length > 0 && <span className="acli-badge laranja">{alertasPendentes.length} pendente(s)</span>}</div>
              {alertasPendentes.length ? alertasPendentes.map(a => <article key={a.id} className={`acli-alerta ${a.nivel_urgencia === 'Urgente' ? 'urgente' : ''}`}><div className="acli-alerta-topo"><span className="acli-badge laranja">{a.nivel_urgencia==='Atencao'?'Atenção':a.nivel_urgencia}</span><time>{dataBrasileira(a.criado_em, true)}</time></div><p>{a.descricao}</p>{a.ocorrencia_id&&<a className="acli-link-ocorrencia" href={`#ocorrencia-${a.ocorrencia_id}`}>Ver ocorrência <Icone nome="arrow_downward"/></a>}</article>) : <CartaoVazio icone="verified" titulo="Nenhum alerta pendente" descricao="Os alertas são gerados a partir dos eventos registrados. Este painel não é um serviço de emergência."/>}
            </section>
            <section className="acli-bloco">
              <div className="acli-bloco-cabecalho"><div><h2><Icone nome="assignment_late"/> Ocorrências domiciliares</h2><p>Relatos domiciliares e registros automáticos de alertas. Registre a análise e o encerramento do acompanhamento.</p></div>
                {(dados.ocorrencias||[]).filter(o=>o.status==='Novo').length>0&&<span className="acli-badge laranja">{dados.ocorrencias.filter(o=>o.status==='Novo').length} novo(s)</span>}
              </div>
              {(dados.ocorrencias||[]).length?dados.ocorrencias.map(o=><article className={`acli-alerta ${o.status==='Encerrado'?'acli-ocorrencia-encerrada':''}`} key={o.id} id={`ocorrencia-${o.id}`}>
                <div className="acli-alerta-topo"><span className={`acli-badge ${o.status==='Encerrado'?'verde':o.status==='Em_Analise'?'azul':'laranja'}`}>{o.status==='Em_Analise'?'Em análise':o.status==='Encerrado'?'Resolvido':'Novo'}</span><time>{dataBrasileira(o.ocorrido_em,true)}</time></div>
                <strong>{({Dor:'Dor ou desconforto',Queda:'Queda',Exercicio:'Dificuldade no exercício',Medicamento:'Problema com medicamento',Outro:'Outro problema'})[o.tipo]||o.tipo}</strong>
                <p>{o.descricao}</p>
                {o.intensidade_dor!==null&&<p><b>Dor informada:</b> {o.intensidade_dor}/10</p>}
                <small>Registrado por: {o.gerada_por_alerta?'Sistema (alerta automático)':(o.registrado_por||'Profissional')+(o.autor_telefone?' · '+o.autor_telefone:'')}</small>
                {o.descricao_analise&&<div className="acli-nota-ocorrencia"><strong>Análise profissional</strong><p>{o.descricao_analise}</p><time>{dataBrasileira(o.analisado_em,true)}</time></div>}
                {o.status==='Encerrado'&&<div className="acli-nota-ocorrencia"><strong>Encerramento do acompanhamento</strong>{o.descricao_encerramento&&<p>{o.descricao_encerramento}</p>}{o.encerrado_em&&<time>{dataBrasileira(o.encerrado_em,true)}</time>}<small>Não implica resolução clínica.</small></div>}
                {edicaoOcorrencia?.id===o.id?<form className="acli-form-ocorrencia" onSubmit={e=>atualizarOcorrencia(e,o)}>
                  <label htmlFor={`nota-ocorrencia-${o.id}`}>{edicaoOcorrencia.status==='Em_Analise'?'Descrição da análise':'Observação de encerramento (opcional)'}</label>
                  <textarea id={`nota-ocorrencia-${o.id}`} rows={4} maxLength={1000} required={edicaoOcorrencia.status==='Em_Analise'} value={edicaoOcorrencia.descricao} onChange={e=>setEdicaoOcorrencia(anterior=>({...anterior,descricao:e.target.value}))} disabled={Boolean(processandoOcorrencia)} placeholder={edicaoOcorrencia.status==='Em_Analise'?'Descreva sua avaliação ou as providências tomadas...':'Registre o motivo ou as providências finais...'}/>
                  <small>{edicaoOcorrencia.descricao.length}/1000 caracteres · Visível apenas no painel profissional.</small>
                  {edicaoOcorrencia.status==='Encerrado'&&<small>O alerta vinculado sairá das notificações. Isso não confirma resolução clínica.</small>}
                  {erroOcorrencia&&<p role="alert" className="acli-aviso-erro">{erroOcorrencia}</p>}
                  <div className="acli-form-ocorrencia-acoes"><button type="button" disabled={Boolean(processandoOcorrencia)} onClick={()=>{setEdicaoOcorrencia(null);setErroOcorrencia('');}}>Cancelar</button><button type="submit" className="acli-confirmar-ocorrencia" disabled={Boolean(processandoOcorrencia)}>{processandoOcorrencia?'Salvando...':edicaoOcorrencia.status==='Em_Analise'?'Salvar análise':'Confirmar encerramento'}</button></div>
                </form>:<div className="acli-acoes-ocorrencia">
                  {o.status==='Novo'&&<button type="button" disabled={Boolean(edicaoOcorrencia)||Boolean(processandoOcorrencia)||Boolean(ciclo)||salvandoCiclo} onClick={()=>abrirEdicaoOcorrencia(o,'Em_Analise')}><Icone nome="visibility"/> Marcar em análise</button>}
                  {o.status==='Em_Analise'&&<button type="button" disabled={Boolean(edicaoOcorrencia)||Boolean(processandoOcorrencia)||Boolean(ciclo)||salvandoCiclo} onClick={()=>abrirEdicaoOcorrencia(o,'Encerrado')}><Icone nome="check_circle"/> Marcar como resolvido</button>}
                </div>}
              </article>):<CartaoVazio icone="verified" titulo="Sem ocorrências relatadas" descricao="Os relatos enviados pelo portal mobile aparecerão aqui."/>}
            </section>
            {((dados.correcoes_checkins||[]).length+(dados.correcoes_medicamentos||[]).length)>0&&<section className="acli-bloco">
              <div className="acli-bloco-cabecalho"><div><h2><Icone nome="history_edu"/> Histórico de correções</h2><p>Alterações registradas pelo cuidador, mantendo o motivo e o responsável.</p></div></div>
              <details className="acli-historico-alertas"><summary>Ver {(dados.correcoes_checkins||[]).length+(dados.correcoes_medicamentos||[]).length} correção(ões)</summary>
                {(dados.correcoes_checkins||[]).map(c=><p key={`c-${c.id}`}><b>Check-in #{c.checkin_id} · {dataBrasileira(c.criado_em,true)}</b><span> Dor: {c.dor_anterior} → {c.dor_atual}. Motivo: {c.motivo}.</span><small> Responsável: {c.responsavel}{c.autor_telefone?` · ${c.autor_telefone}`:""}</small></p>)}
                {(dados.correcoes_medicamentos||[]).map(c=><p key={`m-${c.id}`}><b>{c.medicamento} · {dataBrasileira(c.criado_em,true)}</b><span> {c.situacao_anterior} → {c.situacao_nova}. Motivo: {c.motivo}.</span><small> Responsável: {c.responsavel}{c.autor_telefone?` · ${c.autor_telefone}`:""}</small></p>)}
              </details>
            </section>}
            <section className="acli-bloco"><div className="acli-bloco-cabecalho"><div><h2><Icone nome="calendar_month"/> Linha do tempo</h2><p>Histórico de check-ins e confirmações registradas.</p></div></div>
              <details><summary>Responsáveis pelos registros de medicamentos</summary>{(dados.autores_medicamentos||[]).map(m=><p key={m.id}>{m.nome} · {m.situacao} · {m.autor_nome||"Não identificado"} {m.autor_telefone||""} · {dataBrasileira(m.criado_em,true)}</p>)}</details>{dados.checkins.length ? <div className="acli-timeline">{dados.checkins.map(c => {const medicamento = confirmacoesPorDia.get(c.data_registro);return <article key={c.id} className="acli-timeline-item"><div className="acli-timeline-data"><b>{dataBrasileira(c.data_registro)}</b><span className={`acli-badge ${'neutro'}`}>Dor informada: {c.nivel_dor}/10</span></div><small>{c.rotina_titulo} · v{c.versao||1} · {c.origem_registro}</small><div className="acli-metrica-linha"><div><Icone nome="check_circle"/><span>Exercícios</span><b>{c.itens_concluidos} de {c.itens_registrados} registrados</b></div>{medicamento && <div><Icone nome="medication"/><span>Medicamentos</span><b>{medicamento.administrados} administração(ões) confirmada(s) em {medicamento.confirmacoes} registro(s)</b></div>}</div>{c.itens?.length>0&&<details><summary>Exercícios prescritos no registro</summary><ul>{c.itens.map(i=><li key={i.rotina_item_id}>{i.nome} · {formatarExercicio(i)} · {i.resultado||(i.concluido?"Realizado":"Nao_Realizado")}{Boolean(i.snapshot_reconstituido)&&" (prescrição recuperada na migração)"}</li>)}</ul></details>}{c.observacoes_paciente && <p className="acli-relato"><b>Relato:</b> {c.observacoes_paciente}</p>}<span className="acli-autor">Registrado por: {c.registrado_por || 'Não informado'}{c.autor_telefone?' · '+c.autor_telefone:''}</span></article>;})}</div> : <CartaoVazio icone="calendar_today" titulo="Nenhum check-in registrado" descricao="O histórico será preenchido pelos registros reais do paciente ou cuidador."/>}
              {dados.registros_medicamentos.length > 0 && <details className="acli-historico-alertas"><summary>Confirmações de medicamentos por dia</summary>{dados.registros_medicamentos.map(m => <p key={m.data}><b>{dataBrasileira(m.data)}:</b> {m.administrados} administrado(s), {m.nao_administrados} não administrado(s), {m.adiados} adiado(s). <small>{m.confirmacoes} registro(s), não necessariamente todas as doses previstas.</small></p>)}</details>}
            </section>
          </aside>
        </section>
      </>}
    </main>

    {mostrarContato && paciente && <div className="acli-modal-fundo" role="presentation" onMouseDown={e => { if (e.currentTarget === e.target) setMostrarContato(false); }}><section className="acli-modal" role="dialog" aria-modal="true" aria-labelledby="titulo-contato"><div className="acli-modal-topo"><h2 id="titulo-contato">Contato familiar</h2><button type="button" onClick={() => setMostrarContato(false)} aria-label="Fechar"><Icone nome="close"/></button></div><p>Paciente: <b>{paciente.nome}</b></p><div className="acli-contato-dados"><span>Familiar informado</span><b>{paciente.nome_familiar || 'Não cadastrado'}</b><span>Telefone</span><b>{paciente.telefone_familiar || 'Não cadastrado'}</b></div>{contatos.length >= 10 && <a href={`tel:${contatos}`} className="acli-botao-verde"><Icone nome="phone"/> Ligar</a>}{whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="acli-botao-claro"><Icone nome="chat"/> Abrir WhatsApp</a>}<p className="acli-modal-nota">O contato abre o aplicativo do seu dispositivo. Nenhum dado clínico é enviado automaticamente.</p></section></div>}
    {ciclo&&<div className="acli-modal-fundo"><section className="acli-modal" role="dialog" aria-modal="true" aria-labelledby="ciclo-titulo"><form className="accli-ciclo" onSubmit={salvarCiclo}><h2 id="ciclo-titulo">{{suspender:'Suspender',retomar:'Retomar',encerrar:'Encerrar'}[ciclo.acao]} rotina?</h2><strong>{ciclo.titulo}</strong><p>{ciclo.acao==='retomar'?'As atividades voltarão ao portal conforme a vigência da rotina.':'Novas atividades desta rotina serão bloqueadas. O histórico e o acesso domiciliar serão preservados.'}</p><p>Esta ação não altera a prescrição médica de medicamentos.</p>{ciclo.acao!=='retomar'&&<><label>Motivo<select required value={ciclo.motivo} onChange={e=>setCiclo({...ciclo,motivo:e.target.value})}><option value="">Selecione</option>{['Alta fisioterapêutica','Tratamento concluído','Interrupção do tratamento','Necessidade de reavaliação','Outro motivo'].map(m=><option key={m}>{m}</option>)}</select></label><label>Observações<textarea maxLength={1000} required={ciclo.motivo==='Outro motivo'} value={ciclo.observacoes} onChange={e=>setCiclo({...ciclo,observacoes:e.target.value})}/></label></>}{erroCiclo&&<p role="alert">{erroCiclo}</p>}<div className="flex gap-2 justify-end"><button type="button" className="acli-botao-secundario" disabled={salvandoCiclo} onClick={()=>setCiclo(null)}>Cancelar</button><button type="submit" className="acli-botao-verde" disabled={salvandoCiclo}>{salvandoCiclo?'Salvando…':'Confirmar'}</button></div></form></section></div>}
    <NovaRotinaModal aberto={isNovaRotinaModalOpen} token={token} pacienteInicial={pacienteId} rotinaEdicao={rotinaEdicao}
      aoFechar={()=>setIsNovaRotinaModalOpen(false)}
      onSalvo={async(id,novoId)=>{
        if(Number(id)===Number(pacienteId)){
          try{await recarregar(id,()=>true,novoId);setAviso('Rotina salva. Confira a vigência da nova programação.');}
          catch(e){setErro(mensagemComSuporte(e));}
        }
      }}/>
  </div>;
}
