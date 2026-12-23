import { mensagemComSuporte } from '../suporte/relato.js';
import InicioFamiliar from '../componentes/InicioFamiliar.jsx';
import {formatarExercicio} from '../servicos/formatarExercicio.mjs';
import LogoCuidar from '../componentes/LogoCuidar.jsx';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {apiRequest} from '../servicos/api.js';
import './portal-cuidador.css';
import Ativacao from './Ativacao.jsx';
import LoginDomiciliar from './LoginDomiciliar.jsx';
import {useAtualizacaoVisivel} from '../servicos/useAtualizacaoVisivel.js';
import InicioCuidador from '../componentes/InicioCuidador.jsx';
import PerfilDomiciliar from './PerfilDomiciliar.jsx';
import Icone from '../componentes/IconeCuidador.jsx';
import {chaveRascunho} from '../servicos/resumoCuidador.mjs';
import { useSessaoDomiciliar } from '../contextos/useSessaoDomiciliar.js';

const SIT=['Realizado','Parcial','Nao_Realizado'];
const rotuloSituacao={Realizado:'Realizado',Parcial:'Parcialmente',Nao_Realizado:'Não realizado',Administrado:'Administrado',Nao_Administrado:'Não administrado',Adiado:'Adiado'};
const tiposOcorrencia=[{id:'Dor',icone:'ecg_heart',texto:'Dor ou desconforto'},{id:'Queda',icone:'personal_injury',texto:'Queda'},{id:'Exercicio',icone:'exercise',texto:'Dificuldade com exercício'},{id:'Medicamento',icone:'medication',texto:'Problema com medicamento'},{id:'Outro',icone:'more_horiz',texto:'Outro problema'}];
const CHAVE_NAVEGACAO="cuidar_portal_tela";
function lerNavegacao(){try{const v=JSON.parse(sessionStorage.getItem(CHAVE_NAVEGACAO));return v&&["inicio","exercicios","medicamentos","historico","ocorrencia","checkin","perfil"].includes(v.tela)?v:null;}catch{return null;}}
const obterConvite=()=>{const p=new URLSearchParams(window.location.search),h=new URLSearchParams(window.location.hash.slice(1));return h.get('convite')||p.get('codigo')||p.get('convite')||'';};
function dataCurta(valor){if(!valor)return '—';const d=/^\d{4}-\d{2}-\d{2}$/.test(String(valor))?new Date(`${valor}T12:00:00`):new Date(valor);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}).format(d);}
function hora(valor){return valor?String(valor).slice(0,5):'—';}
function LerOrientacao({texto}){if(!texto||typeof window==='undefined'||!('speechSynthesis' in window))return null;return <button className="pc-ouvir" type="button" onClick={()=>{const voz=window.speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('pt'));if(!voz){window.alert('A voz em português não está disponível neste aparelho.');return;}window.speechSynthesis.cancel();const fala=new SpeechSynthesisUtterance(texto);fala.voice=voz;fala.lang=voz.lang;fala.rate=.9;window.speechSynthesis.speak(fala);}}>Ouvir orientação</button>;}
function CampoDor({valor,aoAlterar}){return <fieldset className="pc-escala-dor"><legend>Nível de dor (0 a 10)</legend><div className="pc-escala-botoes">{Array.from({length:11},(_,n)=><button key={n} type="button" className={valor===n?'ativo':''} onClick={()=>aoAlterar(n)} aria-pressed={valor===n}>{n}</button>)}</div><div className="pc-extremos"><span>Sem dor</span><span>Dor muito intensa</span></div></fieldset>;}
function OpcoesExercicio({valor,aoAlterar,disabled}){return <div className="pc-tres-opcoes" role="group" aria-label="Resultado do exercício">{SIT.map(v=><button type="button" key={v} disabled={disabled} aria-pressed={valor===v} className={valor===v?'selecionado':''} onClick={()=>aoAlterar(v)}><Icone nome={v==='Realizado'?'check_circle':v==='Parcial'?'remove_circle':'cancel'}/>{rotuloSituacao[v]}</button>)}</div>;}
function ModalMobile({titulo,filhos,fechar}){return <div className="pc-modal-fundo" onMouseDown={e=>{if(e.target===e.currentTarget)fechar();}}><section className="pc-modal" role="dialog" aria-modal="true" aria-label={titulo}><header><h2>{titulo}</h2><button type="button" className="pc-icone-botao" onClick={fechar} aria-label="Fechar"><Icone nome="close"/></button></header>{filhos}</section></div>;}
function EstadoVazio({icone,titulo,descricao}){return <div className="pc-vazio"><Icone nome={icone}/><h3>{titulo}</h3><p>{descricao}</p></div>;}

export default function PortalCuidador(){
  const {sessao,estadoSessao,erroRestauracao,iniciarSessao,encerrarSessao,tentarNovamente}=useSessaoDomiciliar();
  const [convite,setConvite]=useState(obterConvite);
  const [estadoConvite,setEstadoConvite]=useState(null);
  const [email,setEmail]=useState(''),[senha,setSenha]=useState('');
  const [telaAcesso,setTelaAcesso]=useState(obterConvite()?'ativar':'entrar');
  const [tela,setTela]=useState(()=>lerNavegacao()?.tela||'inicio');
  const [pacientes,setPacientes]=useState([]),[pacienteId,setPacienteId]=useState(()=>lerNavegacao()?.pacienteId||null),[rotinas,setRotinas]=useState([]);
  const [historico,setHistorico]=useState(null),[carregandoHistorico,setCarregandoHistorico]=useState(false);
  const [rotinaId,setRotinaId]=useState(()=>lerNavegacao()?.rotinaId||null);
  const [marcacoes,setMarcacoes]=useState({});
  const [rascunhos,setRascunhos]=useState({});
  const [dataDia,setDataDia]=useState(null);
  const requisicaoHistorico=useRef(0);
  const [historicoPaciente,setHistoricoPaciente]=useState(null);
  const [tipoOcorrencia,setTipoOcorrencia]=useState('Dor'),[descricaoOcorrencia,setDescricaoOcorrencia]=useState(''),[dorOcorrencia,setDorOcorrencia]=useState(null);
  const [medModal,setMedModal]=useState(null),[correcao,setCorrecao]=useState(null);
  const [motivoCorrecao,setMotivoCorrecao]=useState(''),[formCorrecao,setFormCorrecao]=useState(null);
  const [falhaCarga,setFalhaCarga]=useState(false);
  const [carregando,setCarregando]=useState(false),[iniciando,setIniciando]=useState(Boolean(sessao?.token)),[erro,setErro]=useState(null),[mensagem,setMensagem]=useState('');

  useEffect(()=>{const ler=()=>{const codigo=obterConvite();setConvite(codigo);if(codigo){setTelaAcesso('ativar');setErro(null);}};window.addEventListener('hashchange',ler);return()=>window.removeEventListener('hashchange',ler);},[]);
  useEffect(()=>{if(!/^[a-f0-9]{64}$/i.test(convite))return;let ativo=true;apiRequest('/api/cuidado/convite-status',{method:'POST',body:{codigo_convite:convite}}).then(d=>{if(!ativo)return;setEstadoConvite({...d,codigo:convite});if(d.status==='Expirado'||d.status==='Revogado'){setErro({message:'Este convite não está mais válido. Peça à equipe um novo convite.'});}if(d.status==='Utilizado'){window.history.replaceState({},document.title,'/cuidado');setConvite('');setTelaAcesso('entrar');if(!sessao?.token&&d.modo==='Dispositivo')setErro({message:'Este convite já foi ativado. Se perdeu o acesso, peça à equipe um novo convite.'});}}).catch(e=>{if(ativo)setErro({message:mensagemComSuporte(e)});});return()=>{ativo=false;};},[convite,sessao?.token]);
  const carregar=useCallback(async(token,ativo=()=>true)=>{
    const [lista,dia]=await Promise.all([
      apiRequest('/api/cuidado/pacientes',{token}),apiRequest('/api/cuidado/meu-dia',{token})
    ]);
    if(!ativo())return;setFalhaCarga(false);setPacientes(lista.pacientes||[]);setRotinas(dia.rotinas||[]);setDataDia(dia.data||null);
    setPacienteId(anterior=>(lista.pacientes||[]).some(p=>Number(p.id)===Number(anterior))?anterior:(lista.pacientes?.[0]?.id??null));
  },[]);
  const carregarHistorico=useCallback(async(token,id)=>{
    const pedido=++requisicaoHistorico.current;
    if(!id){setHistorico(null);setHistoricoPaciente(null);return;}
    setCarregandoHistorico(true);
    try{const h=await apiRequest(`/api/cuidado/historico?paciente_id=${encodeURIComponent(id)}`,{token});if(pedido===requisicaoHistorico.current){setHistorico(h);setHistoricoPaciente(id);}}
    catch(e){if(pedido===requisicaoHistorico.current)throw e;}
    finally{if(pedido===requisicaoHistorico.current)setCarregandoHistorico(false);}
  },[]);
  useEffect(()=>{
    if(!sessao?.token){setFalhaCarga(false);setIniciando(false);setPacientes([]);setRotinas([]);setPacienteId(null);setHistorico(null);setHistoricoPaciente(null);setDescricaoOcorrencia('');setDorOcorrencia(null);setMedModal(null);setCorrecao(null);requisicaoHistorico.current++;return;}
    let ativo=true;
    (async()=>{try{await carregar(sessao.token,()=>ativo);}catch(e){if(ativo){setFalhaCarga(true);if(e.status===401){encerrarSessao();}setErro({message:mensagemComSuporte(e),codigo:e.codigo});}}finally{if(ativo)setIniciando(false);}})();
    return()=>{ativo=false;};
  },[sessao?.token,carregar,encerrarSessao]);
  useEffect(()=>{setHistorico(null);setHistoricoPaciente(null);setDescricaoOcorrencia('');setDorOcorrencia(null);setTipoOcorrencia('Dor');setMedModal(null);setCorrecao(null);setFormCorrecao(null);setIdentificacao(null);},[pacienteId]);
  const podeConsultarHistorico=Boolean(pacientes.find(p=>Number(p.id)===Number(pacienteId))?.pode_ver_evolucao);
  useEffect(()=>{
    if(!sessao?.token||!pacienteId||tela!=='historico'||!podeConsultarHistorico)return;
    let ativo=true;
    carregarHistorico(sessao.token,pacienteId).catch(e=>{if(ativo)setErro({message:mensagemComSuporte(e),codigo:e.codigo});});
    const pedido = requisicaoHistorico.current;
    return()=>{ativo=false; if(pedido === requisicaoHistorico.current) requisicaoHistorico.current = pedido+1;};
  },[sessao?.token,pacienteId,tela,carregarHistorico,podeConsultarHistorico]);

  useAtualizacaoVisivel(async ativo=>{try{await carregar(sessao.token,ativo);}catch(e){if(e.status===401&&ativo())encerrarSessao();}},Boolean(sessao?.token)&&estadoSessao==='conectado'&&!carregando&&!medModal&&!correcao,15000,[sessao?.token,tela]);
  useEffect(()=>{if(estadoSessao==='conectado'){try{sessionStorage.setItem(CHAVE_NAVEGACAO,JSON.stringify({tela,pacienteId,rotinaId}));}catch{/* armazenamento desabilitado */}}},[estadoSessao,tela,pacienteId,rotinaId]);
  const paciente=pacientes.find(p=>Number(p.id)===Number(pacienteId));
  const suasRotinas=useMemo(()=>rotinas.filter(r=>Number(r.paciente_id)===Number(pacienteId)),[rotinas,pacienteId]);
  const rotina=suasRotinas.find(r=>Number(r.rotina_id)===Number(rotinaId)||Number(r.rotina_origem_id)===Number(rotinaId))||suasRotinas[0];
  useEffect(()=>{if(rotina&&Number(rotinaId)!==Number(rotina.rotina_origem_id||rotina.rotina_id))setRotinaId(rotina.rotina_origem_id||rotina.rotina_id);},[rotina,rotinaId]);
  const meds=useMemo(()=>{const mapa=new Map();for(const r of suasRotinas)for(const m of r.medicamentos||[])mapa.set(m.horario_id,m);return [...mapa.values()].sort((a,b)=>hora(a.horario).localeCompare(hora(b.horario)));},[suasRotinas]);
  const podeRegistrar=paciente?.papel!=='Familiar'&&Boolean(paciente?.pode_registrar);
  const podeVerMedicamentos=Boolean(paciente?.pode_ver_medicamentos);
  const podeVerHistorico=Boolean(paciente?.pode_ver_evolucao);
  const checkinConcluido=Boolean(rotina?.checkin_id);
  const itensDaRotina=rotina?.itens||[];
  const chave=chaveRascunho(dataDia,pacienteId,rotina?.rotina_id)+':'+(rotina?.revisao||1);
  const marcacaoRotina=marcacoes[chave]||{};
  const dor=rascunhos[chave]?.dor??null;
  const observacoes=rascunhos[chave]?.observacoes??'';
  function setDor(valor){setRascunhos(p=>({...p,[chave]:{...p[chave],dor:valor}}));}
  function setObservacoes(valor){setRascunhos(p=>({...p,[chave]:{...p[chave],observacoes:valor}}));}
  useEffect(()=>{if(paciente&&((tela==='historico'&&!podeVerHistorico)||(tela==='medicamentos'&&!podeVerMedicamentos)||(['ocorrencia','checkin'].includes(tela)&&!podeRegistrar)))setTela('inicio');},[paciente,tela,podeVerHistorico,podeVerMedicamentos,podeRegistrar]);
  useEffect(()=>{setMarcacoes({});setRascunhos({});},[dataDia,sessao?.token]);
  function limparRascunhos(){setIdentificacao(null);setMarcacoes({});setRascunhos({});setDescricaoOcorrencia('');setDorOcorrencia(null);setTipoOcorrencia('Dor');setMedModal(null);setCorrecao(null);setFormCorrecao(null);setMotivoCorrecao('');requisicaoHistorico.current++;setHistorico(null);setHistoricoPaciente(null);setCarregandoHistorico(false);}
  function trocarPaciente(id){if(carregando)return;if(descricaoOcorrencia.trim()&&!window.confirm('Trocar de paciente e descartar o relato ainda não enviado?'))return;setDescricaoOcorrencia('');setDorOcorrencia(null);setTipoOcorrencia('Dor');setMedModal(null);setCorrecao(null);setFormCorrecao(null);requisicaoHistorico.current++;setHistorico(null);setHistoricoPaciente(null);setPacienteId(id);setRotinaId(null);abrirTela('inicio');}

  async function executar(tarefa,apos){setErro(null);setMensagem('');setCarregando(true);try{await tarefa();if(apos)setMensagem(apos);}catch(e){
    if(e.status===401 && sessao?.token){encerrarSessao();setTela('inicio');}
    setErro({message:mensagemComSuporte(e),codigo:e.codigo});
  }finally{setCarregando(false);}}
  function guardarSessao(d){limparRascunhos();setPacientes([]);setRotinas([]);setPacienteId(null);iniciarSessao(d);setSenha('');setIniciando(true);setTela('inicio');}
  function sair(){limparRascunhos();try{sessionStorage.removeItem(CHAVE_NAVEGACAO);}catch{/* armazenamento indisponível */}encerrarSessao();setIniciando(false);setFalhaCarga(false);setPacientes([]);setPacienteId(null);setRotinas([]);setHistorico(null);setEmail('');setSenha('');setTelaAcesso('entrar');setTela('inicio');setMensagem('');setErro(null);}
  async function entrar(e){e.preventDefault();await executar(async()=>guardarSessao(await apiRequest('/api/cuidado/login',{method:'POST',body:{email,senha}})));}
  async function ativar(e){e.preventDefault();await executar(async()=>{const r=await apiRequest('/api/cuidado/ativar',{method:'POST',body:{codigo_convite:convite,senha,dispositivo:(estadoConvite?.codigo===convite&&estadoConvite?.modo==='Dispositivo')}});guardarSessao(r);window.history.replaceState({},document.title,'/cuidado');setConvite('');setEstadoConvite(null);});}
  async function aceitar(e){e.preventDefault();await executar(async()=>{await apiRequest('/api/cuidado/aceitar-convite',{method:'POST',token:sessao.token,body:{codigo_convite:convite}});window.history.replaceState({},document.title,'/cuidado');setConvite('');setEstadoConvite(null);await carregar(sessao.token);},'Paciente vinculado com sucesso.');}
  function abrirTela(proxima){if((proxima==='historico'&&!podeVerHistorico)||(proxima==='medicamentos'&&!podeVerMedicamentos)||(['ocorrencia','checkin'].includes(proxima)&&!podeRegistrar))return;setErro(null);setMensagem('');setTela(proxima);window.scrollTo(0,0);}
  async function atualizar(){await carregar(sessao.token);}
  async function conferirDia(){const dia=await apiRequest('/api/cuidado/meu-dia',{token:sessao.token});if(dia.data!==dataDia){await atualizar();setMedModal(null);throw new Error('O dia mudou. Confira as atividades de hoje antes de registrar.');}return dia;}
  const [identificacao,setIdentificacao]=useState(null);
  function solicitarAutor(tarefa){setIdentificacao({tarefa,nome:'',telefone:'',confirmacao:'',opcoes:null,escolha:''});}
  async function confirmarAutor(e){e.preventDefault();const atual=identificacao;if(atual.opcoes===null){try{const r=await apiRequest('/api/cuidado/identificacoes/consultar',{token:sessao.token,method:'POST',body:{paciente_id:pacienteId,telefone:atual.telefone}});setIdentificacao(v=>v===atual?{...v,opcoes:r.cuidadores,escolha:r.cuidadores.length===1?String(r.cuidadores[0].id):r.cuidadores.length?'':'novo'}:v);}catch(e){setIdentificacao(v=>v===atual?{...v,erro:mensagemComSuporte(e)}:v);}return;}if(!atual.escolha)return;setIdentificacao(null);atual.tarefa({autor_nome:atual.nome,autor_telefone:atual.telefone,confirmacao_telefone:atual.confirmacao,cuidador_id:atual.escolha==='novo'?null:Number(atual.escolha)});}

  async function registrarMedicamento(autor){
    if(!medModal)return;
    const atual=medModal;
    await executar(async()=>{
      await conferirDia();
      await apiRequest('/api/cuidado/medicamentos/registrar',{method:'POST',token:sessao.token,body:{...autor,horario_id:atual.medicamento.horario_id,situacao:atual.situacao}});
      setMedModal(null);await atualizar();
    },'Medicamento registrado com sucesso.');
  }
  async function enviarCheckin(autor){
    if(!rotina||checkinConcluido)return;
    await executar(async()=>{
      if(dor===null)throw new Error('Selecione o nível de dor.');
      if(itensDaRotina.some(i=>!marcacaoRotina[i.rotina_item_id]))throw new Error('Marque todos os exercícios antes de enviar o check-in.');
      const diaAtual=await conferirDia();
      if(!diaAtual.rotinas?.some(r=>Number(r.rotina_id)===Number(rotina.rotina_id)&&Number(r.revisao)===Number(rotina.revisao))){await atualizar();throw new Error('A rotina foi atualizada. Confira a nova programação.');}
      await apiRequest('/api/cuidado/checkins',{method:'POST',token:sessao.token,body:{
        ...autor,rotina_id:rotina.rotina_id,revisao:rotina.revisao,nivel_dor:dor,observacoes_paciente:observacoes,
        itens:itensDaRotina.map(i=>({rotina_item_id:i.rotina_item_id,situacao:marcacaoRotina[i.rotina_item_id]}))
      }});
      await atualizar();setRascunhos(p=>{const copia={...p};delete copia[chave];return copia;});setMarcacoes(p=>{const copia={...p};delete copia[chave];return copia;});abrirTela('inicio');
    },'Check-in enviado com sucesso.');
  }
  async function relatarOcorrencia(autor){await executar(async()=>{
    await apiRequest('/api/cuidado/ocorrencias',{method:'POST',token:sessao.token,body:{
      ...autor,paciente_id:pacienteId,tipo:tipoOcorrencia,descricao:descricaoOcorrencia,
      intensidade_dor:tipoOcorrencia==='Dor'?dorOcorrencia:null
    }});
    setDescricaoOcorrencia('');setDorOcorrencia(null);setTipoOcorrencia('Dor');abrirTela('inicio');
  },'Relato registrado. A equipe poderá consultá-lo no painel. Em situações graves procure atendimento imediato.');}
  function abrirCorrecao(tipo,registro){
    setMotivoCorrecao('');setCorrecao({tipo,registro});
    setFormCorrecao(tipo==='checkin'?{nivel_dor:registro.nivel_dor,observacoes_paciente:registro.observacoes_paciente||'',itens:registro.itens.map(i=>({...i}))}:{situacao:registro.situacao,hora_administracao:registro.hora_real||hora(registro.horario_programado)});
  }
  async function salvarCorrecao(autor){if(!correcao)return;
    await executar(async()=>{
      const {tipo,registro}=correcao;
      if(tipo==='checkin')await apiRequest(`/api/cuidado/checkins/${registro.id}`,{method:'PATCH',token:sessao.token,body:{...autor,...formCorrecao,motivo_correcao:motivoCorrecao}});
      else await apiRequest(`/api/cuidado/medicamentos/registros/${registro.id}`,{method:'PATCH',token:sessao.token,body:{...autor,...formCorrecao,motivo_correcao:motivoCorrecao}});
      setCorrecao(null);setFormCorrecao(null);
      await Promise.all([carregarHistorico(sessao.token,pacienteId),atualizar()]);
    },'Registro corrigido. A informação anterior foi preservada.');
  }

  const historicoItens=useMemo(()=>{
    if(!historico||!podeVerHistorico||Number(historicoPaciente)!==Number(pacienteId))return[];
    return [
      ...(historico.checkins||[]).map(r=>({tipo:'checkin',registro:r,timestamp:`${r.data}T23:00:00`,titulo:`Check-in · ${r.rotina} (v${r.versao||1})`,descricao:`Dor ${r.nivel_dor}/10 · ${r.itens?.length||0} atividades`})),
      ...(historico.medicamentos||[]).map(r=>({tipo:'medicamento',registro:r,timestamp:`${r.data}T${hora(r.horario_programado)}:00`,titulo:r.nome,descricao:`${rotuloSituacao[r.situacao]||r.situacao} · ${hora(r.horario_programado)}`})),
      ...(historico.ocorrencias||[]).map(r=>({tipo:'ocorrencia',registro:r,timestamp:String(r.ocorrido_em||r.criado_em),titulo:`Relato · ${tiposOcorrencia.find(t=>t.id===r.tipo)?.texto||r.tipo}`,descricao:r.descricao}))
    ].sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp));
  },[historico,historicoPaciente,pacienteId,podeVerHistorico]);

  if(estadoSessao==='verificando'||estadoSessao==='erro')return <div className="pc-app pc-login" data-tela={telaAcesso} data-papel="Visitante"><header className="pc-topo"><div className="pc-marca"><LogoCuidar tamanho={36}/><strong>Cuidar<span>+</span></strong></div></header><main className="pc-miolo"><section className="pc-card pc-login-card"><h1>Restaurando seu acesso</h1>{estadoSessao==='erro'?<><div role="alert" className="pc-erro">{erroRestauracao}</div><button className="pc-botao-principal" onClick={tentarNovamente}>Tentar novamente</button><button className="pc-botao-secundario" onClick={sair}>Entrar com outra conta</button></>:<p role="status">Verificando sua sessão...</p>}</section></main></div>;

  if(!sessao?.usuario)return <div className="pc-app pc-login" data-tela={telaAcesso} data-papel="Visitante"><header className="pc-topo"><Link to="/cuidado" className="pc-marca"><LogoCuidar tamanho={36}/><strong>Cuidar<span>+</span></strong></Link></header><main className="pc-miolo"><section className="pc-card pc-login-card"><span className="pc-eyebrow">PACIENTES E CUIDADORES</span><h1>{telaAcesso==='ativar'?'Ative seu acesso':'Que bom ter você aqui!'}</h1><p>Entre para acompanhar as atividades e registrar os cuidados do dia.</p>{convite&&estadoConvite?.papel&&<p>Tipo de acesso: {estadoConvite.papel}</p>}{telaAcesso==='ativar'
    ? (estadoConvite?.codigo===convite&&estadoConvite?.modo==='Dispositivo')&&estadoConvite.status==='Pendente'?<form className="pc-form" onSubmit={ativar}><p>Use seu celular pessoal. Você poderá voltar a este portal sem digitar senha.</p><button className="pc-botao-principal" disabled={carregando}>Autorizar este celular</button>{erro&&<p className="pc-erro" role="alert">{erro.message}</p>}<button className="pc-link" type="button" onClick={()=>setTelaAcesso('entrar')}>Já tenho acesso</button></form>:<Ativacao codigo={convite} aoAlterarCodigo={setConvite} senha={senha} aoAlterarSenha={setSenha}
        aoEnviar={ativar} carregando={carregando} erro={erro} aoIrParaLogin={()=>{if(erro?.codigo==='CONVITE_UTILIZADO'){setConvite('');window.history.replaceState({},document.title,'/cuidado');}setErro(null);setSenha('');setTelaAcesso('entrar');}} />
    : <LoginDomiciliar email={email} aoAlterarEmail={setEmail} senha={senha} aoAlterarSenha={setSenha}
        aoEnviar={entrar} carregando={carregando} erro={erro} aoIrParaAtivacao={()=>{setErro(null);setTelaAcesso('ativar');}} />}
    <Link to="/recuperar-senha?perfil=domiciliar" className="pc-link">Esqueci minha senha</Link><p className="pc-nota">Se perdeu o acesso simplificado, peça um novo convite à equipe.</p><p className="pc-nota">O acesso é autorizado pela equipe de fisioterapia. Cuidadores utilizam a conta compartilhada do paciente.</p><Link to="/dashboard" className="pc-link">Sou fisioterapeuta</Link></section></main></div>;

  return <div className="pc-app pc-portal-autenticado" data-tela={tela} data-papel={paciente?.papel || "Domiciliar"}><header className="pc-topo"><button type="button" onClick={()=>abrirTela('inicio')} className="pc-marca" aria-label="Voltar ao início"><LogoCuidar tamanho={36}/><strong>Cuidar<span>+</span></strong></button><div className="pc-topo-acoes"><button type="button" className={`pc-icone-botao ${tela==='perfil'?'selecionado':''}`} aria-label="Abrir meu perfil" title="Meu perfil" onClick={()=>abrirTela('perfil')}><Icone nome="person"/></button>{podeRegistrar&&tela!=='perfil'&&<button type="button" className="pc-relato-atalho" disabled={!podeRegistrar} onClick={()=>abrirTela('ocorrencia')}><Icone nome="report"/> Relatar</button>}<button className="pc-icone-botao" aria-label="Sair do portal" disabled={carregando} type="button" onClick={()=>{if(window.confirm(sessao.usuario?.modo==='Dispositivo'?'Sair deste celular? Você precisará de um novo convite para entrar novamente.':'Deseja sair do Cuidar+?'))sair();}}><Icone nome="logout"/></button></div></header>
    <main className="pc-miolo">
      {iniciando&&<div className="pc-estado" role="status">Carregando informações…</div>}
      {erro&&<div className="pc-erro" role="alert"><Icone nome="error"/>{erro.message}</div>}
      {mensagem&&<div className="pc-sucesso" role="status"><Icone nome="check_circle"/>{mensagem}</div>}
      {!iniciando&&<>
        {convite && <section className="pc-card pc-convite-pendente">
          <h2>Você recebeu um novo convite</h2>
          <p>Seu acesso já está ativo. Aceite este convite para acompanhar o paciente com a mesma conta.</p>
          <form className="pc-form" onSubmit={aceitar}>
            {estadoConvite?.codigo===convite&&estadoConvite?.modo==='Conta'&&estadoConvite?.status==='Pendente'&&<button className="pc-botao-principal" disabled={carregando}>Aceitar convite</button>}{(estadoConvite?.codigo===convite&&estadoConvite?.modo==='Dispositivo')&&<button type="button" className="pc-botao-principal" onClick={()=>{sair();setTelaAcesso('ativar');}}>Ativar neste celular (trocar acesso)</button>}
            <button type="button" className="pc-link" onClick={sair}>Entrar com outra conta</button>
            <button type="button" className="pc-link" onClick={()=>{window.history.replaceState({},document.title,'/cuidado');setConvite('');setEstadoConvite(null);}}>Agora não</button>
          </form>
        </section>}
        {pacientes.length>1&&<label className="pc-seletor pc-seletor-paciente">Paciente acompanhado<select disabled={carregando||Boolean(medModal)||Boolean(correcao)||Boolean(identificacao)} value={pacienteId??''} onChange={e=>trocarPaciente(Number(e.target.value))}>{pacientes.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
        {tela!=='perfil'&&!paciente&&falhaCarga?<section className="pc-card"><EstadoVazio icone="error_outline" titulo="Não foi possível carregar seus cuidados" descricao="Confira a conexão e tente novamente."/><button type="button" className="pc-botao-principal" disabled={carregando} onClick={()=>executar(atualizar)}>Tentar novamente</button></section>:tela!=='perfil'&&!paciente?<section className="pc-card"><EstadoVazio icone="person_off" titulo="Nenhum paciente vinculado" descricao="Peça um convite à equipe para acompanhar um paciente."/><details className="pc-aceitar-convite"><summary>Tenho outro convite</summary><form onSubmit={aceitar} className="pc-form"><label>Código do convite<input value={convite} required onChange={e=>setConvite(e.target.value.trim())}/></label><button disabled={carregando} className="pc-botao-principal">Vincular paciente</button></form></details></section>:
        <>
          {tela==='perfil'&&<PerfilDomiciliar token={sessao.token} aoVoltar={()=>abrirTela('inicio')}/>}
          {tela==='inicio'&&<div className="pc-pagina">
            {paciente.papel==='Familiar'?<InicioFamiliar paciente={paciente} rotinas={suasRotinas} token={sessao.token} abrirTela={abrirTela} atualizar={()=>executar(atualizar)} carregando={carregando}/>:<InicioCuidador usuario={sessao.usuario} paciente={paciente} rotinas={suasRotinas} medicamentos={meds} data={dataDia} abrirTela={abrirTela} atualizar={()=>executar(atualizar)} carregando={carregando} modoDispositivo={sessao.usuario?.modo==='Dispositivo'}/>}
            <details className="pc-aceitar-convite"><summary>Vincular outro paciente por convite</summary><form onSubmit={aceitar} className="pc-form"><label>Código recebido<input value={convite} required onChange={e=>setConvite(e.target.value.trim())}/></label><button disabled={carregando} className="pc-botao-principal">Aceitar convite</button></form></details>
          </div>}
          {tela!=='inicio'&&tela!=='perfil'&&<div className="pc-pagina"><button className="pc-voltar" type="button" onClick={()=>abrirTela('inicio')}><Icone nome="arrow_back"/> Voltar ao início</button>
          {tela==='medicamentos'&&podeVerMedicamentos&&<><div className="pc-titulo-tela"><span className="pc-icone-titulo"><Icone nome="medication"/></span><h1>Medicamentos de hoje</h1><p>{podeRegistrar?'Confira a dose e o horário prescritos. Registre apenas o que realmente aconteceu.':'Confira as informações e os registros disponibilizados pela equipe.'}</p></div>
            {meds.length===0?<EstadoVazio icone="medication_liquid" titulo="Nenhum medicamento hoje" descricao="Não há horários disponíveis nas rotinas de hoje ou você não tem acesso aos medicamentos."/>:meds.map(m=><section key={m.horario_id} className="pc-card pc-cartao-registro"><div className="pc-linha"><span className="pc-horario"><Icone nome="schedule"/> {hora(m.horario)}</span><span className={`pc-status ${m.registro_situacao?'ok':''}`}>{m.registro_situacao?rotuloSituacao[m.registro_situacao]:'Pendente'}</span></div><h2>{m.nome}</h2><p><strong>Dose:</strong> {m.dose_informada} · {m.via_administracao}</p>{m.orientacao_prescrita&&<p className="pc-orientacao"><Icone nome="info"/>{m.orientacao_prescrita}</p>}{m.autor_nome&&<small>Responsável informado: {m.autor_nome}</small>}{podeRegistrar&&(!m.registro_situacao?<div className="pc-botoes-medicamento"><button className="pc-botao-principal" disabled={carregando||!podeRegistrar} type="button" onClick={()=>setMedModal({medicamento:m,situacao:'Administrado'})}><Icone nome="check"/> Confirmar administração</button><button type="button" className="pc-botao-secundario" disabled={carregando||!podeRegistrar} onClick={()=>setMedModal({medicamento:m,situacao:'Nao_Administrado'})}>Não administrado</button><button type="button" className="pc-link" disabled={carregando||!podeRegistrar} onClick={()=>setMedModal({medicamento:m,situacao:'Adiado'})}>Adiado</button></div>:<button type="button" className="pc-link" disabled={!podeVerHistorico||!podeRegistrar||Number(m.registrado_por)!==Number(sessao.usuario.id)} onClick={async()=>{abrirTela('historico');}}>Corrigir no histórico</button>)}</section>)}
            <p className="pc-lembrete"><Icone nome="shield"/> Nunca altere a prescrição por conta própria.</p></>}
          {tela==='exercicios'&&<><div className="pc-titulo-tela"><span className="pc-icone-titulo"><Icone nome="fitness_center"/></span><h1>Exercícios de hoje</h1><p>Consulte as orientações e os registros dos exercícios.</p></div>
            {suasRotinas.length>1&&<label className="pc-seletor">Rotina<select disabled={carregando} value={rotina?.rotina_id||''} onChange={e=>setRotinaId(Number(e.target.value))}>{suasRotinas.map(r=><option key={r.rotina_id} value={r.rotina_id}>{r.titulo}</option>)}</select></label>}
            {itensDaRotina.length===0?<EstadoVazio icone="self_improvement" titulo="Sem exercícios hoje" descricao="Nenhum exercício foi programado para hoje."/>:itensDaRotina.map((i,numero)=><section key={i.rotina_item_id} className="pc-card pc-exercicio"><div className="pc-numero">Exercício {numero+1} de {itensDaRotina.length}</div><h2>{i.nome}</h2>{i.descricao&&<p>{i.descricao}</p>}<div className="pc-instrucao"><Icone nome="repeat"/><span>{formatarExercicio(i)}</span></div>{i.observacoes&&<p className="pc-orientacao"><Icone nome="info"/>{i.observacoes}</p>}<LerOrientacao texto={[i.nome, i.descricao, formatarExercicio(i),i.observacoes].filter(Boolean).join(". ")}/>{!podeRegistrar?<div className="pc-status">{!podeVerHistorico?'Consulta de orientação':i.resultado_registrado?rotuloSituacao[i.resultado_registrado]:'Sem registro'}{rotina?.autor_nome?` · ${rotina.autor_nome}`:''}</div>:!checkinConcluido?<><strong className="pc-pergunta">Como foi esse exercício?</strong><OpcoesExercicio disabled={!podeRegistrar||carregando} valor={marcacaoRotina[i.rotina_item_id]} aoAlterar={v=>setMarcacoes(p=>({...p,[chave]:{...p[chave],[i.rotina_item_id]:v}}))}/></>:<div className="pc-status ok">Check-in de hoje já enviado</div>}</section>)}
            {podeRegistrar&&!checkinConcluido&&itensDaRotina.length>0&&<><p className="pc-lembrete">As marcações serão salvas ao enviar o check-in.</p><button type="button" className="pc-botao-principal" onClick={()=>abrirTela('checkin')}>Continuar para o check-in <Icone nome="arrow_forward"/></button></>}</>}
          {tela==='checkin'&&podeRegistrar&&<><div className="pc-titulo-tela"><span className="pc-icone-titulo"><Icone nome="fact_check"/></span><h1>Como o paciente está hoje?</h1><p>Preencha o check-in diário para informar a equipe.</p></div>
            {suasRotinas.length>1&&<label className="pc-seletor">Rotina<select disabled={carregando} value={rotina?.rotina_id||''} onChange={e=>setRotinaId(Number(e.target.value))}>{suasRotinas.map(r=><option key={r.rotina_id} value={r.rotina_id}>{r.titulo}</option>)}</select></label>}
            {checkinConcluido?<section className="pc-card pc-checkin-feito"><Icone nome="check_circle"/><h2>Check-in de hoje concluído!</h2><p>O registro desta rotina já foi enviado.{podeVerHistorico?' Você poderá consultar o histórico, se necessário.':''}</p>{podeVerHistorico&&<button className="pc-botao-secundario" type="button" onClick={()=>abrirTela('historico')}>Ver registro no histórico</button>}</section>:itensDaRotina.length===0?<EstadoVazio icone="task_alt" titulo="Sem check-in de exercícios" descricao="Não há exercícios programados para hoje nesta rotina."/>:<section className="pc-card pc-form-checkin"><div className="pc-info-checkin"><strong>Exercícios marcados: {itensDaRotina.filter(i=>marcacaoRotina[i.rotina_item_id]).length} de {itensDaRotina.length}</strong><button type="button" className="pc-link" onClick={()=>abrirTela('exercicios')}>Marcar exercícios</button></div><CampoDor valor={dor} aoAlterar={setDor}/><label>Quer contar algo sobre o dia? (opcional)<textarea rows={4} maxLength={255} value={observacoes} onChange={e=>setObservacoes(e.target.value)} placeholder="Escreva como o paciente está se sentindo..."/></label><button type="button" className="pc-botao-principal" disabled={carregando||!podeRegistrar||dor===null||itensDaRotina.some(i=>!marcacaoRotina[i.rotina_item_id])} onClick={()=>solicitarAutor(enviarCheckin)}><Icone nome="send"/> Enviar check-in</button><p className="pc-lembrete">Um check-in por rotina e por dia.{podeVerHistorico?' Se precisar, consulte o histórico.':''}</p></section>}</>}
          {tela==='ocorrencia'&&podeRegistrar&&<><div className="pc-titulo-tela"><span className="pc-icone-titulo alerta"><Icone nome="report"/></span><h1>Relatar um problema</h1><p>Conte o que aconteceu com {paciente.nome}. Você pode registrar um relato a qualquer momento.</p></div><div className="pc-aviso-seguranca"><Icone nome="emergency"/><span>Em situações graves, procure atendimento de emergência. Este aplicativo não substitui atendimento imediato.</span></div><form className="pc-card pc-form" onSubmit={e=>{e.preventDefault();solicitarAutor(relatarOcorrencia);}}><fieldset className="pc-tipos"><legend>O que aconteceu?</legend>{tiposOcorrencia.map(t=><label key={t.id} className={tipoOcorrencia===t.id?'selecionado':''}><input type="radio" name="tipo" value={t.id} checked={tipoOcorrencia===t.id} onChange={()=>{setTipoOcorrencia(t.id);setDorOcorrencia(null);}}/><Icone nome={t.icone}/><span>{t.texto}</span></label>)}</fieldset>{tipoOcorrencia==='Dor'&&<CampoDor valor={dorOcorrencia} aoAlterar={setDorOcorrencia}/>}<label>Descreva o que aconteceu<textarea rows={5} required minLength={8} maxLength={1000} value={descricaoOcorrencia} onChange={e=>setDescricaoOcorrencia(e.target.value)} placeholder="Escreva aqui o que aconteceu..."/></label><p className="pc-lembrete">A data, o horário e o responsável serão registrados automaticamente.</p><button disabled={carregando||!podeRegistrar||descricaoOcorrencia.trim().length<8} className="pc-botao-principal"><Icone nome="send"/> Enviar relato</button></form></>}
          {tela==='historico'&&podeVerHistorico&&<><div className="pc-titulo-tela"><span className="pc-icone-titulo"><Icone nome="history"/></span><h1>Registros anteriores</h1><p>Consulte o que já foi enviado. As correções autorizadas preservam o histórico.</p></div>{carregandoHistorico?<div className="pc-estado" role="status">Carregando histórico…</div>:Number(historicoPaciente)!==Number(pacienteId)?<section className="pc-card"><p>O histórico ainda não foi carregado.</p><button type="button" className="pc-botao-secundario" onClick={()=>executar(()=>carregarHistorico(sessao.token,pacienteId))}>Tentar novamente</button></section>:historicoItens.length===0?<EstadoVazio icone="event_note" titulo="Sem registros anteriores" descricao="Seus check-ins, medicamentos e relatos aparecerão aqui."/>:historicoItens.map((item,indice)=><section key={`${item.tipo}-${item.registro.id}-${indice}`} className="pc-card pc-historico-item"><div className="pc-linha"><span className="pc-badge-data">{dataCurta(item.registro.data||item.registro.ocorrido_em)}</span><span className="pc-status">{item.tipo==='ocorrencia'?(item.registro.status==='Novo'?'Recebido':item.registro.status==='Em_Analise'?'Em análise':'Encerrado'):item.registro.correcoes>0?'Corrigido':'Registrado'}</span></div><div className="pc-historico-titulo"><Icone nome={item.tipo==='checkin'?'fact_check':item.tipo==='medicamento'?'medication':'report'}/><h2>{item.titulo}</h2></div><p>{item.descricao}</p><small>Responsável informado: {item.registro.autor_nome||'Não identificado (registro anterior)'}{item.registro.autor_telefone?` · ${item.registro.autor_telefone}`:''}</small>{item.tipo==='checkin'&&<><p className="pc-observacao-antiga">{item.registro.observacoes_paciente||'Sem observações.'}</p><ul className="pc-mini-lista">{item.registro.itens?.map(i=><li key={i.rotina_item_id}>{i.nome} · {formatarExercicio(i)}: <strong>{rotuloSituacao[i.situacao]}</strong>{i.snapshot_reconstituido&&<small> (prescrição recuperada na migração)</small>}</li>)}</ul></>}{item.tipo==='medicamento'&&<small>Dose informada: {item.registro.dose_informada}</small>}{item.tipo!=='ocorrencia'&&Number(item.registro.autor_id)===Number(sessao.usuario.id)&&podeRegistrar&&<button className="pc-link" onClick={()=>abrirCorrecao(item.tipo,item.registro)}>Corrigir informação <Icone nome="edit"/></button>}</section>)}</>}
          </div>}
        </>}
      </>}
    </main>
    <nav className="pc-nav" aria-label="Navegação do acompanhamento">{[{id:'inicio',icone:'home',texto:'Início'},{id:'medicamentos',icone:'medication',texto:'Remédios'},{id:'exercicios',icone:'fitness_center',texto:'Exercícios'},{id:'historico',icone:'history',texto:'Histórico'},{id:'perfil',icone:'person',texto:'Meu perfil'}].filter(item=>item.id!=='medicamentos'||podeVerMedicamentos).filter(item=>item.id!=='historico'||podeVerHistorico).map(item=><button type="button" key={item.id} disabled={carregando||(!paciente&&item.id!=='perfil')} aria-current={tela===item.id?'page':undefined} className={tela===item.id?'selecionado':''} onClick={()=>abrirTela(item.id)}><Icone nome={item.icone}/><span>{item.texto}</span></button>)}</nav>
    {identificacao&&<ModalMobile titulo="Identificar responsável pelo relato" fechar={()=>setIdentificacao(null)} filhos={<form className="pc-form" onSubmit={confirmarAutor}><p>Identificação autodeclarada. Informe o telefone de quem está enviando.</p><label>Telefone com DDD<input required type="tel" value={identificacao.telefone} onChange={e=>setIdentificacao(v=>({...v,telefone:e.target.value,opcoes:null,escolha:'',erro:''}))}/></label>{identificacao.erro&&<p role="alert">{identificacao.erro}</p>}{identificacao.opcoes!==null&&<><label>Responsável<select required value={identificacao.escolha} onChange={e=>setIdentificacao(v=>({...v,escolha:e.target.value}))}><option value="">Selecione</option>{identificacao.opcoes.map(c=><option key={c.id} value={c.id}>{c.nome}</option>)}<option value="novo">Outro cuidador</option></select></label>{identificacao.escolha==='novo'&&<><label>Nome completo<input required maxLength={100} value={identificacao.nome} onChange={e=>setIdentificacao(v=>({...v,nome:e.target.value}))}/></label><label>Confirme o telefone<input required type="tel" value={identificacao.confirmacao} onChange={e=>setIdentificacao(v=>({...v,confirmacao:e.target.value}))}/></label></>}</>}<button className="pc-botao-principal" disabled={carregando}>{identificacao.opcoes===null?'Consultar telefone':'Enviar registro'}</button></form>}/>}

    {!identificacao&&medModal&&<ModalMobile titulo="Confirmar medicamento" fechar={()=>setMedModal(null)} filhos={<div className="pc-modal-corpo"><div className="pc-modal-icone"><Icone nome="medication"/></div><p>Deseja registrar <strong>{rotuloSituacao[medModal.situacao]?.toLowerCase()}</strong> para este horário?</p><div className="pc-resumo-med"><strong>{medModal.medicamento.nome}</strong><span>{medModal.medicamento.dose_informada} · {hora(medModal.medicamento.horario)}</span></div><p className="pc-lembrete">Confirme apenas o que realmente aconteceu.</p><button className="pc-botao-principal" type="button" disabled={carregando} onClick={()=>solicitarAutor(registrarMedicamento)}>Confirmar registro</button><button className="pc-botao-secundario" type="button" onClick={()=>setMedModal(null)}>Cancelar</button></div>}/>}
    {!identificacao&&correcao&&formCorrecao&&<ModalMobile titulo={correcao.tipo==='checkin'?'Corrigir check-in':'Corrigir medicamento'} fechar={()=>setCorrecao(null)} filhos={<form className="pc-form pc-form-correcao" onSubmit={e=>{e.preventDefault();solicitarAutor(salvarCorrecao);}}><p>O registro anterior ficará preservado com data, horário e motivo da correção.</p>{correcao.tipo==='checkin'?<><CampoDor valor={formCorrecao.nivel_dor} aoAlterar={v=>setFormCorrecao(p=>({...p,nivel_dor:v}))}/>{formCorrecao.itens.map(i=><div className="pc-corrigir-exercicio" key={i.rotina_item_id}><strong>{i.nome}</strong><OpcoesExercicio valor={i.situacao} aoAlterar={v=>setFormCorrecao(p=>({...p,itens:p.itens.map(j=>j.rotina_item_id===i.rotina_item_id?{...j,situacao:v}:j)}))}/></div>)}<label>Observações<textarea maxLength={255} rows={2} value={formCorrecao.observacoes_paciente} onChange={e=>setFormCorrecao(p=>({...p,observacoes_paciente:e.target.value}))}/></label></>:<><label>Situação<select value={formCorrecao.situacao} onChange={e=>setFormCorrecao(p=>({...p,situacao:e.target.value}))}>{['Administrado','Nao_Administrado','Adiado'].map(v=><option key={v} value={v}>{rotuloSituacao[v]}</option>)}</select></label>{formCorrecao.situacao==='Administrado'&&<label>Horário em que foi administrado (no dia programado)<input required type="time" value={formCorrecao.hora_administracao} onChange={e=>setFormCorrecao(p=>({...p,hora_administracao:e.target.value}))}/></label>}</>}<label>Por que está corrigindo? (obrigatório)<textarea required minLength={8} maxLength={250} rows={3} value={motivoCorrecao} onChange={e=>setMotivoCorrecao(e.target.value)} placeholder="Ex.: marquei a opção errada por engano"/></label><button className="pc-botao-principal" disabled={carregando||motivoCorrecao.trim().length<8}>Salvar correção</button><button className="pc-botao-secundario" type="button" onClick={()=>setCorrecao(null)}>Cancelar</button></form>}/>}
  </div>;
}
