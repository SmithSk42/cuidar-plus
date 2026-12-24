import { mensagemComSuporte } from '../suporte/relato.js';
import {telefoneContato} from '../servicos/telefoneContato.mjs';
import LogoCuidar from '../componentes/LogoCuidar.jsx';
import {useCallback,useEffect,useState} from 'react';
import {apiRequest} from '../servicos/api.js';
import {Link} from 'react-router-dom';
import ConfirmacaoSaida from '../componentes/ConfirmacaoSaida.jsx';
import AcessoDomiciliar from '../componentes/AcessoDomiciliar.jsx';
import './acompanhamento.css';
import NovaRotinaModal from '../componentes/NovaRotinaModal.jsx';
const novo={nome:'',data_nascimento:'',patologia_principal:'',email:'',telefone:'',nome_familiar:'',telefone_familiar:''};
function Icone({nome}){return <span className="material-symbols-outlined" aria-hidden="true">{nome}</span>;}
export default function Acompanhamento({sessao,aoSair}){
  const token=sessao.token;
  const [pacientes,setPacientes]=useState([]);
  const [escolhido,setEscolhido]=useState(null),[historico,setHistorico]=useState([]),[rotinas,setRotinas]=useState([]);
  const [novoPaciente,setNovoPaciente]=useState({...novo});
  const [erro,setErro]=useState(''),[mensagem,setMensagem]=useState(''),[carregando,setCarregando]=useState(false);
  const [aba,setAba]=useState(()=>new URLSearchParams(window.location.search).get('acao')?.includes('Rotina')?'rotina':'paciente');
  const enviar=async (caminho,opcoes={})=>apiRequest(caminho,{...opcoes,token});
  const receberLista=useCallback(p=>{
    setPacientes(p.pacientes||[]);
    setEscolhido(anterior=>{const indicado=Number(new URLSearchParams(window.location.search).get('paciente_id'));return anterior&&p.pacientes.some(x=>x.id===anterior)?anterior:(p.pacientes.find(x=>x.id===indicado)?.id||p.pacientes[0]?.id||null);});
  },[]);
  useEffect(()=>{
    let ativo=true;
    apiRequest('/api/pacientes',{token}).then(p=>{if(ativo)receberLista(p);}).catch(e=>{if(ativo)setErro(mensagemComSuporte(e));});
    return ()=>{ativo=false;};
  },[token,receberLista]);
  function escolher(id) {
    if(id===escolhido) return;
    setHistorico([]); setRotinas([]); setEscolhido(id);
  }
  useEffect(()=>{
    if(!escolhido)return;
    let ativo=true;
    Promise.all([apiRequest(`/api/pacientes/${escolhido}/acompanhamento`,{token}),apiRequest(`/api/rotinas?paciente_id=${escolhido}`,{token})])
      .then(([a,b])=>{if(ativo){setHistorico(a.checkins||[]);setRotinas(b.rotinas||[]);}})
      .catch(e=>{if(ativo)setErro(mensagemComSuporte(e));});return()=>{ativo=false;};
  },[escolhido,token]);
  async function executar(acao){setErro('');setMensagem('');setCarregando(true);try{await acao();}catch(e){setErro(mensagemComSuporte(e));}finally{setCarregando(false);}}
  async function cadastrarPaciente(e){e.preventDefault();await executar(async()=>{
    for (const k of ['telefone','telefone_familiar']) {
      if (novoPaciente[k].trim() && !telefoneContato(novoPaciente[k])) throw new Error('Confira o telefone ' + (k === 'telefone' ? 'do paciente' : 'de emergência') + ', incluindo o DDD.');
    }
    const r=await enviar('/api/pacientes',{method:'POST',body:Object.fromEntries(Object.entries(novoPaciente).map(([k,v])=>[k,v||null]))});
    setNovoPaciente({...novo});receberLista(await enviar('/api/pacientes'));escolher(r.id);setMensagem('Paciente cadastrado! Agora crie uma rotina.');setAba('rotina');
  });}
  const paciente=pacientes.find(p=>p.id===escolhido);
  const atualizarCampo=(set,valor,chave)=>set(a=>({...a,[chave]:valor}));
  async function rotinaSalva(id){setMensagem('Rotina criada. O acesso domiciliar pode ser gerenciado a qualquer momento.');try{const r=await enviar(`/api/rotinas?paciente_id=${id}`);setRotinas(r.rotinas||[]);}catch(e){setErro(mensagemComSuporte(e));}}
  return <main className="ac-app" data-papel="profissional">
    <header className="ac-topo"><Link to="/dashboard" className="ac-marca" style={{textDecoration:"none"}}><LogoCuidar tamanho={36}/><b>Cuidar<span>+</span></b></Link><h1 className="ac-titulo-topo">Acompanhamento dos pacientes</h1><nav><Link to="/dashboard">Dashboard</Link><ConfirmacaoSaida aoSair={aoSair}>Sair</ConfirmacaoSaida></nav></header>
    <div className="ac-miolo">
    {erro&&<div role="alert" className="ac-erro">{erro}</div>}{mensagem&&<div role="status" className="ac-sucesso">{mensagem}</div>}
    <div className="ac-layout"><section className="ac-cartao ac-pacientes"><h2>Seus pacientes <span>{pacientes.length}</span></h2>
      <label>Selecionar paciente<select value={escolhido||''} onChange={e=>{escolher(Number(e.target.value)||null);}}><option value="">Selecione...</option>{pacientes.map(p=><option value={p.id} key={p.id}>{p.nome} — {p.status}</option>)}</select></label>
      {paciente?<><p><b>{paciente.nome}</b></p><p>{paciente.patologia_principal}</p><p className="ac-miudo">Status: {paciente.status}</p><Link to={`/acompanhamento-clinico?paciente_id=${paciente.id}`} className="ac-botao-sec" style={{display:'inline-flex',margin:'8px 0 4px'}}>Ver acompanhamento completo</Link></>:<p className="ac-miudo">Nenhum paciente ainda. Cadastre o primeiro.</p>}
      <h3>Rotinas</h3>{rotinas.length?rotinas.map(r=><div className="ac-linha ac-rotina-resumo" key={r.id}>
        <b>{r.titulo}</b>
        <small>{r.status} · {r.total_exercicios} exercício(s) · {r.total_medicamentos ?? r.medicamentos?.length ?? 0} medicamento(s)</small>
        {Array.isArray(r.medicamentos)&&r.medicamentos.length>0&&<div className="ac-rotina-lista-medicamentos" aria-label={`Medicamentos da rotina ${r.titulo}`}>
          {r.medicamentos.map(m=><div className="ac-rotina-medicamento" key={m.medicamento_paciente_id}>
            <span className="ac-rotina-medicamento-titulo"><Icone nome="medication"/>{m.nome}</span>
            {m.apresentacao&&<small>{m.apresentacao}</small>}
            <small><b>Dose informada:</b> {m.dose_informada} · {m.via_administracao}</small>
            {m.horarios?.length>0&&<small><b>Horários:</b> {m.horarios.map(h=>`${h.horario} (${h.dias_semana?String(h.dias_semana).replaceAll(',', ', '):'todos os dias'})`).join(' · ')}</small>}
            <small><b>Situação:</b> {m.status}</small>
          </div>)}
        </div>}
      </div>):<p className="ac-miudo">Nenhuma rotina criada.</p>}
      <h3>Check-ins recentes</h3>{historico.length?historico.map(c=><div className="ac-linha" key={c.id}><b>{c.data_registro} · dor {c.nivel_dor}/10</b><small>{c.itens_concluidos}/{c.total_itens} exercícios · {c.registrado_por||'Registro anterior'} · {c.origem_registro}</small>{c.observacoes_paciente&&<small>{c.observacoes_paciente}</small>}</div>):<p className="ac-miudo">Nenhum check-in registrado.</p>}
    </section><section className="ac-cartao ac-editor">
      <div className="ac-abas" role="group" aria-label="Escolha a operação">
        {[['paciente','Novo paciente'],['rotina','Nova rotina'],['convite','Convite de acesso']].map(([id,label])=><button key={id} className={aba===id?'ativo':''} aria-pressed={aba===id} onClick={()=>{setAba(id);setErro('');}} type="button">{label}</button>)}
      </div>
      {aba==='paciente'&&<form onSubmit={cadastrarPaciente} className="ac-form ac-painel"><header className="ac-painel-topo"><span className="ac-painel-icone"><Icone nome="person_add"/></span><div><h2>Cadastrar paciente</h2><p>Preencha os dados para iniciar o acompanhamento domiciliar.</p></div></header><div className="ac-campos">
        {[['nome','Nome completo','text'],['data_nascimento','Nascimento','date'],['patologia_principal','Patologia principal','text'],['email','E-mail (opcional)','email'],['telefone','Telefone (opcional)','tel'],['nome_familiar','Nome familiar (opcional)','text'],['telefone_familiar','Telefone familiar (opcional)','tel']].map(([chave,label,tipo])=><label key={chave}>{label}<input type={tipo} value={novoPaciente[chave]} required={['nome','data_nascimento','patologia_principal'].includes(chave)} onChange={e=>atualizarCampo(setNovoPaciente,e.target.value,chave)}/></label>)}
      </div>
      {Boolean(novoPaciente.nome_familiar.trim()) !== Boolean(novoPaciente.telefone_familiar.trim()) &&
        <p className="ac-miudo">Contato de emergência incompleto. Confira o nome e o telefone com DDD.</p>}
      <footer className="ac-painel-rodape"><button type="submit" disabled={carregando} className="ac-botao">Salvar paciente</button></footer></form>}
      {aba==='rotina'&&(paciente?.status==='Ativo'?<NovaRotinaModal key={escolhido} aberto embutido token={token} pacienteInicial={escolhido} onSalvo={rotinaSalva}/>:<p>Selecione um paciente ativo.</p>)}
      {aba==='convite'&&(escolhido?<AcessoDomiciliar situacao={paciente?.status} key={escolhido} pacienteId={escolhido} token={token}/>:<p>Selecione um paciente.</p>)}
    </section></div></div>
  </main>;
}
