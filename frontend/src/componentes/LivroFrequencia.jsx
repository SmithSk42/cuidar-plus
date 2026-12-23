import { mensagemComSuporte } from '../suporte/relato.js';
import {useEffect,useState} from 'react';
import {apiRequest} from '../servicos/api.js';
import './livro-frequencia.css';
const dataLocal=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function periodoInicial(){const fim=new Date(),inicio=new Date();inicio.setDate(inicio.getDate()-13);return {inicio:dataLocal(inicio),fim:dataLocal(fim)};}
const legenda={Realizado:'Realizado',Parcial:'Parcial / misto',Nao_Realizado:'Não realizado',Sem_registro:'Sem registro',Nao_programado:'Não programado'};
const categorias=[['realizados','Realizados'],['parciais','Parciais'],['nao_realizados','Não realizados'],['sem_registro','Sem registro']];
const dataBR=v=>v?.split('-').reverse().join('/')||'—';
export default function LivroFrequencia({pacienteId,token,familiar=false}){
  const [periodo,setPeriodo]=useState(periodoInicial),[consulta,setConsulta]=useState(periodoInicial);
  const [resultado,setResultado]=useState(null),[erroValidacao,setErroValidacao]=useState('');
  const [tentativa,setTentativa]=useState(0);
  const chave=JSON.stringify([pacienteId,token,familiar,consulta,tentativa]);
  const atual=resultado?.chave===chave?resultado:null;
  const dados=atual?.dados;
  const erro=erroValidacao||atual?.erro;
  const carregando=!atual;
  useEffect(()=>{
    let ativo=true;const ctrl=new AbortController();
    const parametros=new URLSearchParams({...consulta,...(familiar?{paciente_id:String(pacienteId)}:{})});
    const rota=familiar?'/api/cuidado/frequencia':`/api/acompanhamento-clinico/${pacienteId}/frequencia`;
    apiRequest(`${rota}?${parametros}`,{token,signal:ctrl.signal}).then(d=>{if(ativo)setResultado({chave,dados:d});}).catch(e=>{if(ativo)setResultado({chave,erro:mensagemComSuporte(e)});});
    return()=>{ativo=false;ctrl.abort();};
  },[pacienteId,token,familiar,consulta,chave]);
  function buscar(e){e.preventDefault();if(!periodo.inicio||!periodo.fim||periodo.inicio>periodo.fim||(Date.parse(periodo.fim)-Date.parse(periodo.inicio))/86400000>30||periodo.fim>dataLocal(new Date())){setErroValidacao('Escolha um período válido de até 31 dias, sem datas futuras.');return;}setErroValidacao('');setConsulta({...periodo});setTentativa(n=>n+1);}
  return <section className="lf-painel" aria-label="Livro de frequência">
    <h2>{familiar?'Frequência dos exercícios':'Livro de frequência'}</h2>
    <p>Registros de exercícios por dia e versão da rotina. Ausência de registro não significa que o exercício não foi realizado.</p>
    <form className="lf-filtros" onSubmit={buscar}>
      <label>De<input type="date" required value={periodo.inicio} max={periodo.fim||dataLocal(new Date())} onChange={e=>setPeriodo(p=>({...p,inicio:e.target.value}))}/></label>
      <label>Até<input type="date" required value={periodo.fim} min={periodo.inicio} max={dataLocal(new Date())} onChange={e=>setPeriodo(p=>({...p,fim:e.target.value}))}/></label>
      <button type="submit" disabled={carregando}>Consultar</button>
    </form>
    {carregando&&<p role="status">Carregando frequência…</p>}
    {erro&&<div role="alert" className="lf-erro">{erro} <button type="button" onClick={()=>{setErroValidacao('');setTentativa(n=>n+1);}}>Atualizar</button></div>}
    {dados&&<><p className="lf-periodo">{dataBR(dados.inicio)} a {dataBR(dados.fim)} · {dados.totais.previstos} exercício(s) contabilizado(s)</p>
      <div className="lf-totais">{categorias.map(([campo,nome])=><div key={campo} className={'lf-total '+campo}><strong>{dados.totais[campo]}</strong><small>{nome}</small></div>)}</div>
      <div className="lf-lista">{dados.dias.map(l=><article key={`${l.data}-${l.rotina_id??'nenhuma'}`} className="lf-dia">
        <div className="lf-dia-topo"><strong>{dataBR(l.data)}</strong><span className={'lf-estado '+l.situacao}>{legenda[l.situacao]}</span></div>
        {l.rotina_id!=null&&<><p>{l.titulo} · v{l.versao}</p><div className="lf-contagens">{categorias.map(([campo,nome])=><span key={campo}>{nome}: <b>{l[campo]}</b></span>)}</div>{l.nivel_dor!=null&&<small>Dor informada no check-in: <b>{l.nivel_dor}/10</b></small>}</>}
      </article>)}</div>
      <button className="lf-atualizar" type="button" onClick={()=>{setErroValidacao('');setTentativa(n=>n+1);}}>Atualizar registros</button>
    </>}
  </section>;
}
