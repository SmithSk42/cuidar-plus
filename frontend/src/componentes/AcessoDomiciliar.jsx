import { mensagemComSuporte } from '../suporte/relato.js';
import {useCallback,useEffect,useRef,useState} from 'react';
import {apiRequest} from '../servicos/api.js';
import './acesso-domiciliar.css';
import Modal from './Modal.jsx';
import {useAtualizacaoVisivel} from '../servicos/useAtualizacaoVisivel.js';
const inicial=()=>({nome:'',email:'',papel:'Cuidador',modo:'Conta',senha:'',autorizado_por:'',confirmou_autorizacao:false});
export default function AcessoDomiciliar(props){
 return <AcessosDoPaciente key={props.pacienteId} {...props}/>;
}
function AcessosDoPaciente({pacienteId,token,situacao:situacaoInicial}){
 const [dados,setDados]=useState(null),[form,setForm]=useState(inicial),[aberto,setAberto]=useState(false),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState(''),[aviso,setAviso]=useState('');
 const [redefinir,setRedefinir]=useState(null),[senhaProf,setSenhaProf]=useState(''),[confirmacao,setConfirmacao]=useState(null),[erroRecuperacao,setErroRecuperacao]=useState('');
 const envioRecuperacao=useRef(false);
 const [historico,setHistorico]=useState(false),[busca,setBusca]=useState(''),[situacao,setSituacao]=useState('Todos'),[data,setData]=useState(''),[pagina,setPagina]=useState(1);
 const bloqueado = (dados?.situacaoPaciente || situacaoInicial || 'Ativo') !== 'Ativo';
 const pendentes=(dados?.convites||[]).filter(c=>c.status==='Pendente');
 const ativos=(dados?.vinculos||[]).filter(v=>v.status==='Ativo');
 const registros=[...(dados?.convites||[]).filter(c=>c.status!=='Pendente').map(c=>({...c,tipo:'Convite',nome:c.nome_convidado,data:c.revogado_em||c.usado_em||c.expira_em})),...(dados?.vinculos||[]).filter(v=>v.status!=='Ativo').map(v=>({...v,tipo:'Acesso',data:v.revogado_em||v.criado_em}))].sort((a,b)=>String(b.data).localeCompare(String(a.data)));
 const filtrados=registros.filter(r=>r.nome.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))&&(situacao==='Todos'||r.status===situacao)&&(!data||String(r.data).slice(0,10)===data));
 const totalPaginas=Math.max(1,Math.ceil(filtrados.length/5)),paginaAtual=Math.min(pagina,totalPaginas);
 const formatarData=v=>v?new Date(v).toLocaleString('pt-BR'):'—';
 const base=`/api/pacientes/${pacienteId}`;
 const carregar=useCallback(async()=>apiRequest(`${base}/convites`,{token}),[base,token]);
 useEffect(()=>{let ativo=true;carregar().then(d=>{if(ativo)setDados(d);}).catch(e=>{if(ativo)setErro(mensagemComSuporte(e));});return()=>{ativo=false;};},[carregar]);
 useAtualizacaoVisivel(async ativo=>{const d=await carregar();if(ativo())setDados(d);},!aberto&&!ocupado,60000,[pacienteId,token]);
 const campo=(k,v)=>setForm(f=>({...f,[k]:v}));
 async function executar(fn){setOcupado(true);setErro('');setAviso('');try{await fn();setDados(await carregar());}catch(e){setErro(mensagemComSuporte(e));}finally{setOcupado(false);}}
 function fecharRecuperacao(){setRedefinir(null);setSenhaProf('');setErroRecuperacao('');}
 function abrirRecuperacao(v){if(ocupado||envioRecuperacao.current)return;setRedefinir(v.id);setSenhaProf('');setErroRecuperacao('');setAviso('');}
 async function autorizarRecuperacao(e,v){
  e.preventDefault();
  if(ocupado||envioRecuperacao.current)return;
  envioRecuperacao.current=true;setOcupado(true);setErroRecuperacao('');setAviso('');setErro('');
  try{
   const r=await apiRequest(`/api/recuperacao/assistida/${pacienteId}/${v.id}`,{token,method:'POST',body:{senha_profissional:senhaProf}});
   if(!r?.link&&!r?.mensagem)throw new Error('Não foi possível confirmar a recuperação.');
   fecharRecuperacao();
   setConfirmacao({email:v.email,link:r.link||'',copiado:false});
  }catch(e){setErroRecuperacao(mensagemComSuporte(e));}
  finally{envioRecuperacao.current=false;setOcupado(false);}
 }
 async function copiarRecuperacao(){
  try{await navigator.clipboard.writeText(confirmacao.link);setConfirmacao(p=>p?{...p,copiado:true}:p);}
  catch{setConfirmacao(p=>p?{...p,copiado:false,falhaCopia:true}:p);}
 }
 async function copiar(link){try{await navigator.clipboard.writeText(link);setAviso('Link copiado. Compartilhe em privado.');}catch{setAviso('Selecione e copie o endereço exibido.');}}
 function compartilharWhatsApp(convite){
  const nome=String(convite.nome_convidado||'').trim().split(/\s+/)[0];
  const mensagem=[nome?`Olá, ${nome}! Tudo bem?`:'Olá! Tudo bem?', 'Você recebeu um convite para acessar o *Cuidar+*, nossa plataforma de acompanhamento domiciliar.', 'Por meio dela, você poderá consultar exercícios, acompanhar medicamentos prescritos e registrar os cuidados diários.', `*Acesse pelo link abaixo:*\n${convite.link}`, 'O convite é individual, de uso único e válido por 48 horas. Após a ativação, as rotinas serão atualizadas automaticamente.', 'Por segurança, não compartilhe este convite com outras pessoas.', '*Cuidar+ | Cuidado além da clínica*'].join('\n\n');
  const digitos=String(convite.telefone||'').replace(/\D/g,'');
  const numero=/^[1-9]{2}[2-9]\d{7,8}$/.test(digitos)?`55${digitos}`:/^55[1-9]{2}[2-9]\d{7,8}$/.test(digitos)?digitos:'';
  if(numero&&!window.confirm(`Abrir WhatsApp de ${convite.nome_convidado} no número +${numero}?`))return;
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`,'_blank','noopener,noreferrer');
 }
 function gerar(e){e.preventDefault();executar(async()=>{await apiRequest(`${base}/${form.papel==='Cuidador'?'equipe':'convites'}`,{method:'POST',token,body:form});setForm(inicial());setAberto(false);setAviso(form.papel==='Cuidador'?'Conta da equipe configurada. Envie e-mail e senha em privado.':'Convite gerado. Envie à pessoa autorizada.');});}
 function acao(tipo,id,acao){if(!window.confirm(acao==='revogar'?'Confirma a revogação?':'Renovar este convite e invalidar o link anterior?'))return;executar(async()=>{await apiRequest(`${base}/${tipo}/${id}`,{method:'PATCH',token,body:{acao}});setAviso(acao==='revogar'?'Acesso revogado.':'Novo link gerado. O antigo não funciona mais.');});}
 return <section className="acesso-domiciliar" aria-label="Acesso domiciliar"><header><div><h2>Acesso domiciliar</h2><p>{bloqueado ? 'O acesso domiciliar está bloqueado. Confira os vínculos antes de reativar o cadastro.' : 'As rotinas ativas são atualizadas automaticamente, sem novo convite.'}</p></div><button type="button" disabled={bloqueado} onClick={()=>setAberto(x=>!x)} className="acdom-primario">{aberto?'Fechar formulário':'Configurar acesso'}</button></header>
  {erro&&<p className="acdom-erro" role="alert">{erro}</p>}{aviso&&<p className="acdom-aviso" role="status">{aviso}</p>}
  {!bloqueado&&aberto&&<form onSubmit={gerar} className="acdom-form">{form.papel!=='Cuidador'&&<label>Nome da pessoa<input required maxLength={100} value={form.nome} onChange={e=>campo('nome',e.target.value)}/></label>}<label>Quem vai acessar?<select value={form.papel} onChange={e=>setForm(f=>({...f,papel:e.target.value,modo:'Conta'}))}><option value="Cuidador">Equipe de cuidadores</option><option>Familiar</option><option>Paciente</option></select></label>{form.papel==='Paciente'&&<label>Tipo de acesso<select value={form.modo} onChange={e=>campo('modo',e.target.value)}><option value="Dispositivo">Neste celular (sem senha)</option><option value="Conta">Conta com e-mail e senha</option></select></label>}{form.modo==='Conta'&&<label>E-mail<input required type="email" maxLength={150} value={form.email} onChange={e=>campo('email',e.target.value)}/></label>}{form.papel==='Cuidador'&&<label>Senha da equipe (mínimo 12 caracteres)<input required type="password" minLength={12} value={form.senha} onChange={e=>campo('senha',e.target.value)}/></label>}<label>Quem autorizou?<input required maxLength={100} value={form.autorizado_por} onChange={e=>campo('autorizado_por',e.target.value)}/></label><p>{form.papel==='Cuidador'?'Uma conta por paciente. Configurar novamente redefine a senha, encerra sessões anteriores e revoga antigos vínculos de cuidadores.':'Convite individual válido por 48 horas. Familiares podem vincular outros pacientes à mesma conta.'}</p><label className="acdom-check"><input required type="checkbox" checked={form.confirmou_autorizacao} onChange={e=>campo('confirmou_autorizacao',e.target.checked)}/> Confirmo a autorização do paciente ou responsável.</label><button className="acdom-primario" disabled={ocupado} type="submit">{form.papel==='Cuidador'?'Salvar acesso da equipe':'Gerar link seguro'}</button></form>}
  {!dados?<p>Carregando acessos… <button type="button" onClick={()=>executar(async()=>{})} disabled={ocupado}>Tentar novamente</button></p>:<>
   <div className="acdom-resumo"><div><span>Acessos ativos</span><strong>{bloqueado ? 0 : ativos.length}</strong></div><div><span>Convites pendentes</span><strong>{pendentes.length}</strong></div></div>
   <div className="acdom-grupo"><h3>{bloqueado ? 'Vínculos preservados' : 'Acessos autorizados'} ({ativos.length})</h3>{!ativos.length&&<p>Nenhum acesso ativo.</p>}{ativos.map(v=><article key={v.id} className="acdom-item"><div className="acdom-linha"><div><strong>{v.nome} · {v.papel}</strong><p>{v.modo==='Dispositivo'?'Dispositivo autorizado':v.email||'Conta'}</p></div><span className={bloqueado ? 'acdom-status' : 'acdom-status ativo'}>{bloqueado ? 'Bloqueado' : 'Ativo'}</span></div>{!bloqueado&&v.modo!=='Dispositivo'&&redefinir!==v.id&&<button type="button" disabled={ocupado} onClick={()=>abrirRecuperacao(v)}>Recuperar senha</button>}{!bloqueado&&redefinir===v.id&&<form className="acdom-form" onSubmit={e=>autorizarRecuperacao(e,v)} aria-busy={ocupado}><label>Confirme sua senha profissional<input type="password" required disabled={ocupado} autoComplete="current-password" value={senhaProf} onChange={e=>setSenhaProf(e.target.value)}/></label>{erroRecuperacao&&<p role="alert" className="acdom-erro">{erroRecuperacao}</p>}<button type="submit" className="acdom-primario" disabled={ocupado}>{ocupado?'Aguarde…':'Autorizar recuperação'}</button><button type="button" disabled={ocupado} onClick={fecharRecuperacao}>Cancelar</button></form>}<button className="acdom-perigo" type="button" disabled={ocupado} onClick={()=>acao('vinculos',v.id,'revogar')}>Revogar acesso</button></article>)}</div>
   <div className="acdom-grupo"><h3>Convites pendentes ({pendentes.length})</h3>{!pendentes.length&&<p>Nenhum convite pendente.</p>}{pendentes.map(c=><article key={c.id} className="acdom-item"><div className="acdom-linha"><div><strong>{c.nome_convidado} · {c.papel}</strong><p>{c.modo==='Dispositivo'?'Neste celular':'Conta'}</p></div><span className="acdom-status pendente">Pendente</span></div><p>Válido até {formatarData(c.expira_em)}</p>{bloqueado ? <p>Convite indisponível enquanto o cadastro está bloqueado.</p> : c.link?<><div className="acdom-acoes acdom-compartilhar"><button type="button" onClick={()=>copiar(c.link)}>Copiar convite</button><button type="button" className="acdom-whatsapp" onClick={()=>compartilharWhatsApp(c)}>{c.telefone?'Enviar pelo WhatsApp':'WhatsApp (selecionar contato)'}</button></div><details><summary>Visualizar link</summary><input aria-label="Link do convite" readOnly value={c.link} onFocus={e=>e.target.select()}/></details></>:<p>Link indisponível. Renove o convite.</p>}<div className="acdom-acoes"><button disabled={bloqueado||ocupado} type="button" onClick={()=>acao('convites',c.id,'renovar')}>Renovar</button><button className="acdom-perigo" disabled={ocupado} type="button" onClick={()=>acao('convites',c.id,'revogar')}>Revogar</button></div></article>)}</div>
   <div className="acdom-grupo"><button type="button" className="acdom-historico" aria-expanded={historico} onClick={()=>setHistorico(v=>!v)}><div>Histórico de acessos e convites ({registros.length})<p>Utilizados, expirados e revogados</p></div><span>{historico?'▴':'▾'}</span></button>{historico&&<><div className="acdom-filtros"><label>Buscar nome<input value={busca} onChange={e=>{setBusca(e.target.value);setPagina(1);}}/></label><label>Situação<select value={situacao} onChange={e=>{setSituacao(e.target.value);setPagina(1);}}>{['Todos','Utilizado','Revogado','Expirado'].map(x=><option key={x}>{x}</option>)}</select></label><label>Data<input type="date" value={data} onChange={e=>{setData(e.target.value);setPagina(1);}}/></label></div>{!filtrados.length&&<p>Nenhum registro encontrado.</p>}{filtrados.slice((paginaAtual-1)*5,paginaAtual*5).map(r=><article className="acdom-item" key={`${r.tipo}-${r.id}`}><div className="acdom-linha"><strong>{r.nome} · {r.papel}</strong><span className="acdom-status">{r.status}</span></div><p>{r.tipo} · {formatarData(r.data)}</p></article>)}<div className="acdom-linha"><button type="button" disabled={paginaAtual===1} onClick={()=>setPagina(paginaAtual-1)}>Anterior</button><span>{paginaAtual} de {totalPaginas}</span><button type="button" disabled={paginaAtual===totalPaginas} onClick={()=>setPagina(paginaAtual+1)}>Próxima</button></div></>}</div>
   <details className="acdom-grupo"><summary>Endereço do portal domiciliar</summary><label>Endereço do portal<input readOnly value={dados.login} onFocus={e=>e.target.select()}/></label><button type="button" onClick={()=>copiar(dados.login)}>Copiar endereço do portal</button><p>Para trocar de celular, revogue o acesso anterior e gere um novo convite.</p></details></>}
  <Modal aberto={Boolean(confirmacao)} aoFechar={()=>setConfirmacao(null)} titulo={confirmacao?.link?'Link de recuperação gerado':'E-mail enviado'} largura="max-w-md">
   {confirmacao&&<div className="flex flex-col gap-4">
    <div className="flex items-start gap-3">
     <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-800">✓</span>
     <div className="min-w-0 space-y-2 text-sm text-slate-700">
      <p className="font-semibold text-slate-900">{confirmacao.link?'Recuperação autorizada com sucesso.':'O link de recuperação foi enviado com sucesso.'}</p>
      {confirmacao.link?<p>Compartilhe o link em privado com a equipe de cuidadores.</p>:<p>{confirmacao.email&&<>Enviado para <strong className="break-all">{confirmacao.email}</strong>. </>}Peça à pessoa para conferir a caixa de entrada e o spam.</p>}
      <p>O link é válido por 30 minutos e pode ser utilizado uma única vez.</p>
     </div>
    </div>
    {confirmacao.link&&<><label className="grid gap-1 text-sm font-semibold">Link de recuperação<input className="min-w-0 w-full rounded-lg border border-slate-300 p-2 text-sm font-normal" readOnly value={confirmacao.link} onFocus={e=>e.target.select()}/></label><button type="button" className="rounded-lg border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-800" onClick={copiarRecuperacao}>{confirmacao.copiado?'Link copiado!':'Copiar link'}</button>{confirmacao.falhaCopia&&!confirmacao.copiado&&<p role="status" className="text-sm text-slate-600">Selecione e copie o endereço exibido.</p>}</>}
    <button type="button" className="rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800" onClick={()=>setConfirmacao(null)}>Entendi</button>
   </div>}
  </Modal>
 </section>;
}
