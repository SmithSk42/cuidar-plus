import { mensagemComSuporte } from '../suporte/relato.js';
import {useEffect,useRef,useState} from 'react';
import {obterContatosAlerta} from '../servicos/dashboard.js';
import Icone from './IconeDashboard.jsx';
import {telefoneContato} from '../servicos/telefoneContato.mjs';
function Contato({contato,rotulo}) {
  const numero=telefoneContato(contato.telefone);
  return <article className="cd-contato-item">
    <span className="cd-contato-avatar"><Icone nome="person"/></span>
    <div className="cd-contato-info"><strong>{contato.nome||'Nome não informado'}</strong><small>{rotulo}</small><span>{contato.telefone||'Telefone não informado'}</span></div>
    {numero&&<div className="cd-contato-acoes"><a href={`tel:+${numero}`}>Ligar</a><a href={`https://wa.me/${numero}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></div>}
  </article>;
}
export default function ContatosAlertaModal({alerta,token,aoFechar}) {
  const dialogo=useRef(null);
  const [dados,setDados]=useState(null),[erro,setErro]=useState(''),[tentativa,setTentativa]=useState(0);
  useEffect(()=>{const d=dialogo.current;d.showModal();return ()=>{if(d.open)d.close();};},[]);
  useEffect(()=>{let ativo=true;obterContatosAlerta(token,alerta.id).then(d=>{if(ativo)setDados(d);}).catch(e=>{if(ativo)setErro(mensagemComSuporte(e));});return ()=>{ativo=false;};},[token,alerta.id,tentativa]);
  return <dialog ref={dialogo} className="cd-contato-modal" aria-labelledby="cd-contato-titulo" onCancel={e=>{e.preventDefault();aoFechar();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)aoFechar();}}}>
    <header><div><h2 id="cd-contato-titulo">Contatos de cuidado</h2><p>{dados?.paciente||alerta.nome}</p></div><button type="button" aria-label="Fechar contatos" onClick={aoFechar}>×</button></header>
    {erro?<div role="alert" className="cd-contato-vazio">{erro} <button type="button" onClick={()=>{setErro('');setTentativa(t=>t+1);}}>Tentar novamente</button></div>:!dados?<p role="status" className="cd-contato-vazio">Carregando contatos...</p>:<div className="cd-contato-corpo">
      {dados.autor?<Contato contato={dados.autor} rotulo="Cuidador responsável pelo relato"/>:<p className="cd-contato-vazio">Nenhum cuidador identificado neste relato.</p>}
      {dados.familiar&&<Contato contato={dados.familiar} rotulo="Contato familiar de emergência"/>}
      {dados.cuidadores.length>0&&<details><summary>Demais cuidadores ({dados.cuidadores.length})</summary>{dados.cuidadores.map(c=><Contato key={c.id} contato={c} rotulo="Cuidador identificado"/>)}</details>}
      {!dados.autor&&!dados.familiar&&!dados.cuidadores.length&&<p className="cd-contato-vazio">Nenhum contato cadastrado para este paciente.</p>}
    </div>}
  </dialog>;
}
