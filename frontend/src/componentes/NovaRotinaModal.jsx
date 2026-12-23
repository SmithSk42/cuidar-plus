import { mensagemComSuporte } from '../suporte/relato.js';
import {useEffect,useMemo,useRef,useState} from 'react';
import {apiRequest} from '../servicos/api.js';
import Modal from './Modal.jsx';
import {DIAS,CATEGORIAS,CAMPOS_MED,estadoInicial,exercicioInicial,medicamentoInicial,carregarEdicao,validarRotina,montarPayload,exercicioAdicionado,atualizarVersaoNoRascunho} from './rotinaFormulario.mjs';
import './nova-rotina.css';

const icones={
  rotina:'M9 4H5v17h14V9M9 3h6v4H9zM17 2v8M13 6h8M8 12h5M8 16h8',
  exercicio:'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  medicamento:'M8 3h8v4H8zM7 7h10l2 3v11H5V10zM9 14h6M12 11v6',
  busca:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM16 16l5 5',
  mais:'M12 5v14M5 12h14',check:'m5 12 4 4L19 6',fechar:'m6 6 12 12M18 6 6 18',
  cima:'m6 15 6-6 6 6',baixo:'m6 9 6 6 6-6',lixo:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  nota:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h8',
  tempo:'M12 22a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8v5l3 2M9 2h6',
  info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 11v6M12 7v.1',
};
function Icone({nome}){return <svg className="nr-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icones[nome]}/></svg>;}
const rotuloCategoria=c=>CATEGORIAS.find(([v])=>v===c)?.[1]||c||'Exercício';
const nomeItem=(lista,id)=>lista.find(x=>Number(x.id)===Number(id));
const iniciais=nome=>(nome||'').trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toUpperCase();
const textoBusca=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const plural=(n,s,p)=>`${n} ${n===1?s:p}`;

function Dias({valor,aoAlterar}){
  const todos=valor.length===7;
  return <fieldset className="nr-dias"><legend>Dias da semana</legend><div className="nr-dias-resumo">{todos?'Frequência diária':`${valor.length}x por semana (${valor.map(d=>d==='Sab'?'Sáb':d).join(' / ')})`}</div><div className="nr-dias-botoes">
    <button type="button" className={`nr-todos ${todos?'nr-dia-todos-ativo':''}`} aria-pressed={todos} onClick={()=>aoAlterar([...DIAS])}>Todos os dias</button><span className="nr-separador"/>
    {DIAS.map(d=><button key={d} type="button" className={`nr-dia ${valor.includes(d)?'nr-dia-ativo':''}`} aria-pressed={valor.includes(d)} title={valor.length===1&&valor.includes(d)?'Ao menos um dia deve permanecer selecionado':undefined} onClick={()=>{const novo=valor.includes(d)?valor.filter(x=>x!==d):DIAS.filter(x=>valor.includes(x)||x===d);if(novo.length)aoAlterar(novo);}}>{d==='Sab'?'Sáb':d}</button>)}
  </div></fieldset>;
}
function Campo({rotulo,children,classe=''}){return <label className={`nr-campo ${classe}`}><span>{rotulo}</span>{children}</label>;}
function CardTopo({indice,nome,subtitulo,aoRemover,aoMover,ultimo,tipo}){return <div className="nr-card-topo"><div className="nr-card-identidade"><span className="nr-numero">{indice+1}</span><div className="nr-card-titulo"><h4>{nome}</h4>{subtitulo&&<span className="nr-etiqueta">{subtitulo}</span>}</div></div><div className="nr-card-acoes">{aoMover&&<><button type="button" className="nr-icone-botao" aria-label={`Mover ${nome} para cima`} title="Mover para cima" disabled={indice===0} onClick={()=>aoMover(-1)}><Icone nome="cima"/></button><button type="button" className="nr-icone-botao" aria-label={`Mover ${nome} para baixo`} title="Mover para baixo" disabled={ultimo} onClick={()=>aoMover(1)}><Icone nome="baixo"/></button><span className="nr-separador"/></>}<button type="button" className="nr-icone-botao nr-remover" aria-label={`Remover ${nome}`} title={`Remover ${tipo}`} onClick={aoRemover}><Icone nome="lixo"/></button></div></div>;}

export default function NovaRotinaModal(props) {
  if (!props.aberto) return null;
  const chave = [props.pacienteInicial,props.rotinaEdicao?.id,props.rotinaEdicao?.revisao].join('-');
  return <EditorRotina key={chave} {...props}/>;
}
function EditorRotina({aberto,aoFechar,token,pacienteInicial=null,onSalvo,rotinaEdicao=null,embutido=false}){
  const [pacientes,setPacientes]=useState([]),[exercicios,setExercicios]=useState([]),[medicamentos,setMedicamentos]=useState([]);
  const [pacienteId,setPacienteId]=useState(''),[form,setForm]=useState(()=>carregarEdicao(rotinaEdicao)),[secao,setSecao]=useState('exercicios');
  const [busca,setBusca]=useState(''),[erro,setErro]=useState(''),[problema,setProblema]=useState(null),[carregando,setCarregando]=useState(true),[falhaCarga,setFalhaCarga]=useState(false),[tentativa,setTentativa]=useState(0);
  const [salvando,setSalvando]=useState(false),[confirmou,setConfirmou]=useState(false),[novo,setNovo]=useState(null),[cadastrando,setCadastrando]=useState(false),[erroCatalogo,setErroCatalogo]=useState('');
  const painelItens=useRef(null),focoErro=useRef(null),painelCatalogo=useRef(null);
  const travado=salvando||cadastrando;
  const emExercicios=secao==='exercicios',tipo=emExercicios?'exercício':'medicamento',lista=emExercicios?exercicios.filter(x=>x.ativo!==0&&x.ativo!==false):medicamentos,selecionados=emExercicios?form.itens:form.medicamentos,limite=emExercicios?30:20;
  const chaveId=emExercicios?'exercicio_id':'medicamento_id';
  const catalogoComHistorico=[...exercicios,...(rotinaEdicao?.exercicios||[]).map(e=>({...e,id:e.exercicio_id}))];
  const filtrados=useMemo(()=>lista.filter(x=>textoBusca([x.nome,x.categoria,x.apresentacao,x.descricao].join(' ')).includes(textoBusca(busca.trim()))),[lista,busca]);
  const paciente=pacientes.find(p=>String(p.id)===pacienteId);
  const pacienteFixo=pacienteInicial!=null&&pacienteInicial!==''||Boolean(rotinaEdicao);
  useEffect(()=>{
    if(!aberto)return;
    let ativo=true;
    Promise.all([apiRequest('/api/pacientes',{token}),apiRequest('/api/rotinas/exercicios',{token}),apiRequest('/api/rotinas/medicamentos',{token})]).then(([p,e,m])=>{
      if(!ativo)return;
      const ativos=(p.pacientes||[]).filter(x=>x.status==='Ativo');
      setPacientes(ativos);setExercicios(e.exercicios||[]);setMedicamentos(m.medicamentos||[]);
      if(pacienteInicial!=null&&pacienteInicial!==''){
        const alvo=ativos.find(x=>Number(x.id)===Number(pacienteInicial));
        if(alvo)setPacienteId(String(alvo.id));else setErro('O paciente selecionado não está disponível para novas prescrições.');
      }
    }).catch(e=>{if(ativo){setErro(mensagemComSuporte(e));setFalhaCarga(true);}}).finally(()=>{if(ativo)setCarregando(false);});
    return()=>{ativo=false;};
  },[aberto,token,pacienteInicial,rotinaEdicao,tentativa]);
  useEffect(()=>{if(!problema?.id)return;const el=painelItens.current?.querySelector(`[data-item-id="${problema.id}"]`);if(el){el.scrollIntoView({block:'nearest'});el.querySelector(problema.campo?`[data-campo="${problema.campo}"]`:'input,button,textarea')?.focus({preventScroll:true});}},[problema,secao]);
  function mudarAba(s){if(s===secao)return;setSecao(s);setBusca('');setNovo(null);setErroCatalogo('');}
  function limparErro(){setErro('');setProblema(null);}
  function campo(c,v){limparErro();setForm(p=>({...p,[c]:v}));}
  function adicionar(id,s=secao){limparErro();const ex=s==='exercicios',c=ex?'itens':'medicamentos',k=ex?'exercicio_id':'medicamento_id';id=Number(id);setForm(p=>(ex?exercicioAdicionado(p[c],id,catalogoComHistorico):p[c].some(i=>i[k]===id))||p[c].length>=(ex?30:20)?p:{...p,[c]:[...p[c],ex?exercicioInicial(id):medicamentoInicial(id)]});if(!ex)setConfirmou(false);}
  function remover(id,s=secao){limparErro();const ex=s==='exercicios',c=ex?'itens':'medicamentos',k=ex?'exercicio_id':'medicamento_id';setForm(p=>({...p,[c]:p[c].filter(i=>i[k]!==id)}));if(!ex)setConfirmou(false);}
  function mover(id,delta){limparErro();setForm(p=>{const i=p.itens.findIndex(x=>x.exercicio_id===id),j=i+delta;if(i<0||j<0||j>=p.itens.length)return p;const itens=[...p.itens];[itens[i],itens[j]]=[itens[j],itens[i]];return {...p,itens};});}
  function atualizar(s,id,c,v){limparErro();const ex=s==='exercicios',lista=ex?'itens':'medicamentos',k=ex?'exercicio_id':'medicamento_id';setForm(p=>({...p,[lista]:p[lista].map(i=>i[k]===id?{...i,[c]:v}:i)}));if(!ex)setConfirmou(false);}
  function alterarHorarios(id,fn){limparErro();setForm(p=>({...p,medicamentos:p.medicamentos.map(m=>{if(m.medicamento_id!==id)return m;const nova=fn(m.horarios.map((horario,i)=>({horario,dias:m.dias_por_horario?.[i]||m.dias_semana})));return {...m,horarios:nova.map(h=>h.horario),dias_por_horario:nova.map(h=>h.dias)};})}));setConfirmou(false);}
  function iniciarCadastro(){if(painelCatalogo.current)painelCatalogo.current.scrollTop=0;setNovo({nome:'',descricao:'',categoria:'',apresentacao:''});setErroCatalogo('');}
  function iniciarEdicao(item){if(painelCatalogo.current)painelCatalogo.current.scrollTop=0;setNovo({...item,edicao:true,apresentacao:''});setErroCatalogo('');}
  async function cadastrar(){
    if(!novo||travado)return;setErroCatalogo('');
    if(!novo.edicao&&selecionados.length>=limite){setErroCatalogo('Limite de itens da rotina atingido. Remova um item antes de cadastrar e adicionar.');return;}
    const nome=novo.nome.trim(),descricao=novo.descricao.trim(),apresentacao=novo.apresentacao.trim();
    if(!nome||emExercicios&&(!descricao||!novo.categoria)){setErroCatalogo(emExercicios?'Informe nome, descrição e categoria.':'Informe o nome do medicamento.');return;}
    setCadastrando(true);
    try{const body=emExercicios?{nome,descricao,categoria:novo.categoria}:{nome,apresentacao:apresentacao||null};const resposta=await apiRequest(`/api/rotinas/${secao}${novo.edicao?'/'+novo.id:''}`,{token,method:novo.edicao?'PUT':'POST',body});const item={...body,...resposta,id:Number(resposta.id)};
      (emExercicios?setExercicios:setMedicamentos)(p=>[...p.map(x=>novo.edicao&&Number(x.id)===Number(novo.id)?{...x,ativo:0}:x),item].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')));if(novo.edicao&&emExercicios){
        setForm(p=>({...p,itens:atualizarVersaoNoRascunho(p.itens,novo,item,catalogoComHistorico,rotinaEdicao?.exercicios||[])}));
        limparErro();
      }else if(!novo.edicao)adicionar(item.id,secao);
      setNovo(null);setBusca('');
    }catch(e){setErroCatalogo(mensagemComSuporte(e));}finally{setCadastrando(false);}
  }
  async function salvar(evento){
    evento.preventDefault();if(travado||carregando||falhaCarga)return;setErro('');setProblema(null);
    const falha=validarRotina(form,pacienteId,confirmou,catalogoComHistorico);
    if(falha){setErro(falha.mensagem);if(falha.secao)mudarAba(falha.secao);setProblema(falha);if(!falha.id)requestAnimationFrame(()=>focoErro.current?.focus());return;}
    setSalvando(true);
    try{const resposta=await apiRequest(rotinaEdicao?`/api/rotinas/${rotinaEdicao.id}`:'/api/rotinas',{method:rotinaEdicao?'PUT':'POST',token,body:montarPayload(form,pacienteId,confirmou,rotinaEdicao)});onSalvo?.(Number(pacienteId),resposta.id);if(embutido){setForm(estadoInicial());setConfirmou(false);setNovo(null);setBusca('');setSecao('exercicios');}else aoFechar();}
    catch(e){setErro(mensagemComSuporte(e));requestAnimationFrame(()=>focoErro.current?.focus());}finally{setSalvando(false);}
  }
  const resumo=`${plural(form.itens.length,'exercício','exercícios')} · ${plural(form.medicamentos.length,'medicamento','medicamentos')}`;
  const versao=rotinaEdicao?Number(rotinaEdicao.versao||1)+((rotinaEdicao.exige_nova_versao||rotinaEdicao.tem_checkins)?1:0):1;
  const conteudo = <form className="nr-form" noValidate onSubmit={salvar}>
      <fieldset className="nr-form-campos" disabled={travado||carregando||falhaCarga}>
        <div className="nr-contexto">
          <div className="nr-metadados">
            <Campo rotulo="Paciente" classe="nr-paciente"><div className="nr-paciente-linha">{paciente&&<span className="nr-avatar" aria-hidden="true">{iniciais(paciente.nome)}</span>}<select aria-label="Paciente" value={pacienteId} disabled={pacienteFixo} required onChange={e=>{limparErro();setPacienteId(e.target.value);setConfirmou(false);}}><option value="">{pacientes.length?'Selecionar paciente':'Nenhum paciente disponível'}</option>{pacientes.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></div></Campo>
            <Campo rotulo="Título da rotina"><input required maxLength={100} value={form.titulo} onChange={e=>campo('titulo',e.target.value)} placeholder="Nome da rotina"/></Campo>
            <Campo rotulo="Início"><input type="date" lang="pt-BR" required value={form.data_inicio} onChange={e=>campo('data_inicio',e.target.value)}/></Campo>
            <Campo rotulo="Fim (opcional)"><input type="date" lang="pt-BR" min={form.data_inicio} value={form.data_fim} onChange={e=>campo('data_fim',e.target.value)}/></Campo>
          </div>
          {rotinaEdicao&&<p className="nr-versao-nota">{(rotinaEdicao.exige_nova_versao||rotinaEdicao.tem_checkins)?'Uma nova versão será criada; a programação anterior e os registros serão preservados.':'As alterações serão salvas na mesma versão antes do início, se não houver check-ins.'}</p>}
          <div className="nr-abas" aria-label="Tipo de item da rotina">{[['exercicios','Exercícios','exercicio',form.itens.length],['medicamentos','Medicamentos','medicamento',form.medicamentos.length]].map(([s,t,i,n])=><button key={s} type="button" aria-pressed={secao===s} className={secao===s?'nr-aba-ativa':''} onClick={()=>mudarAba(s)}><Icone nome={i}/>{t}<span>{n}</span></button>)}</div>
        </div>
        {carregando?<div className="nr-estado" role="status">Carregando catálogo e pacientes...</div>:falhaCarga?<div className="nr-estado">Não foi possível carregar os dados.</div>:<div className="nr-colunas">
          <aside className="nr-catalogo" aria-label={`Catálogo de ${secao}`}>
            <div className="nr-catalogo-topo"><div className="nr-secao-topo"><div><h3>Catálogo</h3><small>({lista.length} disponíveis)</small></div><button type="button" className="nr-link" disabled={selecionados.length>=limite} onClick={iniciarCadastro}><Icone nome="mais"/> {emExercicios?'Novo exercício':'Novo medicamento'}</button></div>
              <label className="nr-busca"><Icone nome="busca"/><input aria-label={`Buscar ${tipo} no catálogo`} placeholder={`Buscar ${tipo} no catálogo...`} value={busca} onChange={e=>setBusca(e.target.value)}/></label>
            </div>
            <div className="nr-catalogo-lista" ref={painelCatalogo}>
              {novo&&<section className="nr-novo" aria-label={`Cadastrar ${tipo}`} onKeyDown={e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();cadastrar();}}}><h4>{novo.edicao?'Editar exercício':emExercicios?'Novo exercício':'Novo medicamento'}</h4><Campo rotulo="Nome"><input maxLength={emExercicios?100:150} value={novo.nome} onChange={e=>setNovo(p=>({...p,nome:e.target.value}))}/></Campo>{emExercicios?<><Campo rotulo="Categoria"><select aria-label="Categoria" value={novo.categoria} onChange={e=>setNovo(p=>({...p,categoria:e.target.value}))}><option value="">Selecione</option>{CATEGORIAS.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></Campo><Campo rotulo="Descrição"><textarea rows={2} maxLength={255} value={novo.descricao} onChange={e=>setNovo(p=>({...p,descricao:e.target.value}))}/></Campo></>:<Campo rotulo="Apresentação (opcional)"><input maxLength={120} value={novo.apresentacao} onChange={e=>setNovo(p=>({...p,apresentacao:e.target.value}))}/></Campo>}{erroCatalogo&&<p role="alert" className="nr-erro-local">{erroCatalogo}</p>}<div className="nr-novo-acoes"><button type="button" className="nr-secundario" onClick={()=>setNovo(null)}>Cancelar</button><button type="button" className="nr-primario" onClick={cadastrar}>{cadastrando?'Salvando...':novo.edicao?'Salvar nova versão':'Cadastrar e adicionar'}</button></div><small>{novo.edicao?'A alteração fica no seu catálogo. Itens novos desta rotina são atualizados sem perder a programação. Itens já prescritos mantêm a versão anterior.':'O cadastro é salvo no catálogo ao confirmar, mesmo que a rotina seja cancelada.'}</small></section>}
              {!filtrados.length&&<p className="nr-vazio-lista">{busca?'Nenhum item encontrado para a busca.':'Catálogo vazio. Cadastre um item para começar.'}</p>}
              {filtrados.map(item=>{const adicionado=emExercicios?exercicioAdicionado(selecionados,item.id,catalogoComHistorico):selecionados.some(i=>i[chaveId]===Number(item.id));return <div className={`nr-catalogo-item ${adicionado?'nr-catalogo-adicionado':''}`} key={item.id}><span className="nr-item-icone"><Icone nome={emExercicios?'exercicio':'medicamento'}/></span><div className="nr-item-texto"><strong title={item.nome}>{item.nome}</strong><small>{emExercicios?rotuloCategoria(item.categoria):item.apresentacao||'Sem apresentação'}</small></div>{emExercicios&&<button type="button" className="nr-link" onClick={()=>iniciarEdicao(item)} aria-label={`Editar ${item.nome}`}>{item.fisioterapeuta_id==null?'Personalizar':'Editar'}</button>}{adicionado?<span className="nr-adicionado"><Icone nome="check"/> Adicionado</span>:<button type="button" className="nr-adicionar" disabled={selecionados.length>=limite} aria-label={`Adicionar ${item.nome}`} onClick={()=>adicionar(item.id)}><Icone nome="mais"/> Adicionar</button>}</div>;})}
            </div>
            <div className="nr-dica"><Icone nome="info"/><p>{emExercicios?'Busque no catálogo, adicione os exercícios e configure a programação no painel ao lado.':'Registre somente medicamentos e horários de uma prescrição existente. O sistema não define doses.'}</p></div>
          </aside>
          <section className="nr-itens" aria-label={`Itens da rotina: ${secao}`} ref={painelItens}>
            <div className="nr-secao-topo nr-itens-topo"><div><h3>Itens da Rotina ({selecionados.length})</h3>{selecionados.length>0&&<span className="nr-ponto"/>}</div><small>{emExercicios?'Configure carga, frequência e orientações':'Configure a prescrição, horários e orientações'}</small></div>
            {!selecionados.length&&<div className="nr-vazio"><span><Icone nome={emExercicios?'exercicio':'medicamento'}/></span><h4>Nenhum {tipo} adicionado</h4><p>Selecione os itens no catálogo para configurar a rotina.</p></div>}
            {emExercicios?form.itens.map((i,k)=>{const item=nomeItem(exercicios,i.exercicio_id)||nomeItem(rotinaEdicao?.exercicios?.map(e=>({...e,id:e.exercicio_id}))||[],i.exercicio_id);const nome=item?.nome||`Exercício ${i.exercicio_id}`;return <article key={i.exercicio_id} data-item-id={i.exercicio_id} className={`nr-card ${problema?.secao===secao&&problema.id===i.exercicio_id?'nr-card-erro':''}`}><CardTopo indice={k} nome={nome} subtitulo={rotuloCategoria(item?.categoria)+(item?.ativo===0||!nomeItem(lista,i.exercicio_id)?' · versão anterior':'')} tipo="exercício" aoRemover={()=>remover(i.exercicio_id)} aoMover={d=>mover(i.exercicio_id,d)} ultimo={k===form.itens.length-1}/><div className="nr-parametros">{[['series','Séries',50],['repeticoes','Repetições',1000],['duracao_segundos','Duração (seg)',86400]].map(([c,r,max])=><Campo key={c} rotulo={r}><input data-campo={c} type="number" min={1} max={max} step={1} placeholder="Opcional" value={i[c]??''} onChange={e=>atualizar('exercicios',i.exercicio_id,c,e.target.value===''?null:Number(e.target.value))}/></Campo>)}</div><small className="nr-parametros-nota">Informe repetições, duração em segundos (60 = 1 min) ou ambos. Séries são opcionais. Indique nas observações se o tempo se refere a cada série.</small><Dias valor={i.dias_semana} aoAlterar={d=>atualizar('exercicios',i.exercicio_id,'dias_semana',d)}/><Campo rotulo="Observações para o paciente/cuidador" classe="nr-observacao"><div><Icone nome="nota"/><textarea data-campo="observacoes" rows={2} maxLength={150} value={i.observacoes} placeholder="Orientações complementares (opcional)" onChange={e=>atualizar('exercicios',i.exercicio_id,'observacoes',e.target.value)}/></div></Campo></article>;}) : form.medicamentos.map((m,k)=>{const item=nomeItem(medicamentos,m.medicamento_id)||nomeItem(rotinaEdicao?.medicamentos?.map(x=>({...x,id:x.medicamento_id}))||[],m.medicamento_id);const nome=item?.nome||`Medicamento ${m.medicamento_id}`;return <article key={m.medicamento_id} data-item-id={m.medicamento_id} className={`nr-card ${problema?.secao===secao&&problema.id===m.medicamento_id?'nr-card-erro':''}`}><CardTopo indice={k} nome={nome} subtitulo={item?.apresentacao} tipo="medicamento" aoRemover={()=>remover(m.medicamento_id)}/><div className="nr-parametros nr-med-parametros">{CAMPOS_MED.filter(([c])=>['dose_informada','via_administracao','frequencia_texto'].includes(c)).map(([c,r,max,ob])=><Campo key={c} rotulo={r}><input data-campo={c} required={ob} maxLength={max} value={m[c]} placeholder="Conforme prescrição" onChange={e=>atualizar('medicamentos',m.medicamento_id,c,e.target.value)}/></Campo>)}</div><div className="nr-prescritor">{CAMPOS_MED.slice(0,2).map(([c,r,max,ob])=><Campo key={c} rotulo={r}><input data-campo={c} required={ob} maxLength={max} value={m[c]} onChange={e=>atualizar('medicamentos',m.medicamento_id,c,e.target.value)}/></Campo>)}</div><div className="nr-horarios"><div className="nr-horarios-topo"><h5><Icone nome="tempo"/> Horários e dias programados ({m.horarios.length})</h5><button type="button" className="nr-link" disabled={m.horarios.length>=12} onClick={()=>alterarHorarios(m.medicamento_id,l=>[...l,{horario:'',dias:[...DIAS]}])}><Icone nome="mais"/> Adicionar horário</button></div>{m.horarios.map((h,j)=><div className="nr-horario" key={j}><div className="nr-horario-linha"><Campo rotulo={`Horário ${j+1}`}><input type="time" lang="pt-BR" required value={h} onChange={e=>alterarHorarios(m.medicamento_id,l=>l.map((x,i)=>i===j?{...x,horario:e.target.value}:x))}/></Campo><button type="button" className="nr-icone-botao nr-remover" title="Remover horário" aria-label={`Remover horário ${j+1} de ${nome}`} disabled={m.horarios.length===1} onClick={()=>alterarHorarios(m.medicamento_id,l=>l.filter((_,i)=>i!==j))}><Icone nome="lixo"/></button></div><Dias valor={m.dias_por_horario?.[j]||m.dias_semana} aoAlterar={d=>alterarHorarios(m.medicamento_id,l=>l.map((x,i)=>i===j?{...x,dias:d}:x))}/></div>)}</div><Campo rotulo="Orientações da prescrição" classe="nr-observacao"><div><Icone nome="nota"/><textarea data-campo="orientacao_prescrita" rows={2} required maxLength={500} value={m.orientacao_prescrita} placeholder="Transcreva as orientações prescritas" onChange={e=>atualizar('medicamentos',m.medicamento_id,'orientacao_prescrita',e.target.value)}/></div></Campo></article>;})}
            {!emExercicios&&form.medicamentos.length>0&&<label className="nr-confirmacao"><input type="checkbox" checked={confirmou} onChange={e=>{limparErro();setConfirmou(e.target.checked);}}/> <span>Confirmo que os medicamentos reproduzem uma prescrição válida.</span></label>}
          </section>
        </div>}
      </fieldset>
      <footer className="nr-rodape">{erro&&<div ref={focoErro} tabIndex={-1} className="nr-erro" role="alert"><Icone nome="info"/>{erro}{falhaCarga&&<button type="button" className="nr-link" onClick={()=>{setErro("");setCarregando(true);setFalhaCarga(false);setTentativa(n=>n+1);}}>Tentar novamente</button>}</div>}<div className="nr-rodape-linha"><div className="nr-resumo"><span className={`nr-resumo-icone ${selecionados.length||form.itens.length||form.medicamentos.length?'nr-resumo-preenchido':''}`}><Icone nome={form.itens.length||form.medicamentos.length?'check':'rotina'}/></span><div><strong>{resumo}</strong><small>{form.medicamentos.length&&!confirmou?'Confirmação da prescrição pendente':'Revise os dados antes de salvar'}</small></div></div><div className="nr-rodape-acoes"><button type="button" className="nr-secundario" disabled={travado} onClick={embutido?()=>{setForm(estadoInicial());setConfirmou(false);setNovo(null);setBusca('');limparErro();}:aoFechar}>{embutido?'Limpar rotina':'Cancelar'}</button><button type="submit" className="nr-primario" disabled={travado||carregando||falhaCarga||!pacienteId||(!form.itens.length&&!form.medicamentos.length)}><Icone nome="check"/>{salvando?'Salvando...':rotinaEdicao?'Salvar alterações':'Salvar rotina completa'}</button></div></div></footer>
    </form>;
  if(embutido)return <section className="nr-modal nr-embutido" aria-label="Nova rotina"><header className="nr-topo"><div className="nr-topo-identidade"><span className="nr-topo-icone"><Icone nome="rotina"/></span><div><h2>Nova Rotina</h2><p>Monte o plano de exercícios e acompanhamento terapêutico do paciente.</p></div></div></header>{conteudo}</section>;
  return <Modal aberto={aberto} aoFechar={aoFechar} bloqueado={travado} titulo={rotinaEdicao?'Editar Rotina':'Nova Rotina'} largura="max-w-none" classeFundo="nr-fundo" classePainel="nr-modal" classeCorpo="nr-corpo" cabecalho={({identificador})=><header className="nr-topo"><div className="nr-topo-identidade"><span className="nr-topo-icone"><Icone nome="rotina"/></span><div><div className="nr-titulo-linha"><h2 id={identificador}>{rotinaEdicao?'Editar Rotina':'Nova Rotina'}</h2><span className="nr-etiqueta">Versão {versao}{rotinaEdicao?.tem_checkins?' (prevista)':''}</span></div><p>Monte o plano de exercícios e acompanhamento terapêutico do paciente.</p></div></div><button type="button" className="nr-icone-botao nr-fechar" aria-label="Fechar modal" disabled={travado} onClick={aoFechar}><Icone nome="fechar"/></button></header>}>{conteudo}</Modal>;
}
