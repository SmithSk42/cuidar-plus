import InstalarAplicativo from './InstalarAplicativo.jsx';
import Icone from './IconeCuidador.jsx';
import { resumirCuidados } from '../servicos/resumoCuidador.mjs';

function Acao({icone, cor, titulo, descricao, estado, aoClicar, disabled=false}) {
  return <button className={`pc-acao-card pc-acao-nova ${cor==='alerta'?'pc-acao-alerta':''}`} type="button" onClick={aoClicar} disabled={disabled}>
    <span className={`pc-acao-icone ${cor}`}><Icone nome={icone}/></span>
    <span><strong>{titulo}</strong><small>{descricao}</small>{estado&&<em>{estado}</em>}</span>
    <Icone nome="chevron_right"/>
  </button>;
}

export default function InicioCuidador({usuario, paciente, rotinas, medicamentos, data, abrirTela, atualizar, carregando, modoDispositivo}) {
  const podeVerMedicamentos=Boolean(paciente.pode_ver_medicamentos);
  const podeVerHistorico=Boolean(paciente.pode_ver_evolucao);
  const podeRegistrar=Boolean(paciente.pode_registrar);
  const resumo=resumirCuidados(rotinas,medicamentos,podeVerMedicamentos);
  const proprioPaciente=paciente.papel==='Paciente';
  const nome=usuario?.nome?.trim().split(/\s+/)[0]||'bem-vindo';
  const dataLegivel=new Intl.DateTimeFormat('pt-BR',{weekday:'long',day:'numeric',month:'long'}).format(data?new Date(`${data}T12:00:00`):new Date());
  return <div className="pc-pagina pc-inicio-novo">
    <section className="pc-card pc-saudacao pc-saudacao-nova">
      <div className="pc-saudacao-linha"><span className="pc-eyebrow">{dataLegivel}</span><span className="pc-papel">{proprioPaciente?'Meu cuidado':paciente.papel==='Familiar'?'Portal do familiar':'Portal do cuidador'}</span></div>
      <h1>Olá, {nome}!</h1><p>Veja o que está programado para hoje.</p>
      <div className="pc-paciente-atual"><span className="pc-paciente-avatar" aria-hidden="true"><Icone nome="person"/></span><div><small>{proprioPaciente?'Seu acompanhamento':'Paciente acompanhado'}</small><strong>{paciente.nome}</strong></div></div>
      {!podeRegistrar&&<p className="pc-permissao">Seu acesso é somente para consulta. A equipe pode ajustar suas permissões.</p>}
    </section>
    <section className="pc-card pc-progresso pc-progresso-novo">
      <div className="pc-progresso-cab"><span><Icone nome="monitoring"/> Registros de hoje</span><strong>{resumo.registrados} de {resumo.total}</strong></div>
      {resumo.total>0?<><div className="pc-progresso-trilha" role="progressbar" aria-valuenow={resumo.registrados} aria-valuemin={0} aria-valuemax={resumo.total} aria-label="Registros de hoje"><div style={{width:`${resumo.percentual}%`}}/></div><p>{resumo.registrados===resumo.total?'Todos os registros de hoje foram enviados.':`${resumo.total-resumo.registrados} atividade(s) ainda sem registro.`}</p><small>O progresso conta os registros enviados, não a realização dos tratamentos.</small></>:<p>Nenhuma atividade programada para hoje.</p>}
      {resumo.proximoMedicamento&&<div className="pc-proximo"><Icone nome="schedule"/><div><small>Primeiro horário sem registro</small><strong>{String(resumo.proximoMedicamento.horario).slice(0,5)} · {resumo.proximoMedicamento.nome}</strong></div></div>}
    </section>
    <div className="pc-acoes-cab"><h2>Cuidados do dia</h2><button type="button" className="pc-atualizar" onClick={atualizar} disabled={carregando}><Icone nome="refresh"/> {carregando?'Atualizando…':'Atualizar'}</button></div>
    <div className="pc-acoes-principais pc-acoes-novas">
      {podeVerMedicamentos&&<Acao icone="medication" cor="azul" titulo="Medicamentos" descricao="Horários e doses prescritas" estado={resumo.medicamentos?`${resumo.medicamentosPendentes} horário(s) sem registro`:'Sem horários hoje'} aoClicar={()=>abrirTela('medicamentos')}/>}
      <Acao icone="fitness_center" cor="celeste" titulo="Exercícios" descricao="Orientações da fisioterapeuta" estado={resumo.exercicios?`${resumo.exercicios} exercício(s) hoje`:'Sem exercícios hoje'} aoClicar={()=>abrirTela('exercicios')}/>
      {podeRegistrar&&<Acao icone="fact_check" cor="verde" titulo="Check-in diário" descricao="Informe como foi o dia" estado={resumo.checkins?`${resumo.checkinsPendentes} rotina(s) sem check-in`:'Sem check-in programado'} aoClicar={()=>abrirTela('checkin')}/>}
      {podeVerHistorico&&<Acao icone="history" cor="neutro" titulo="Histórico" descricao="Consulte registros anteriores" aoClicar={()=>abrirTela('historico')}/>}
      {podeRegistrar&&<Acao icone="report" cor="alerta" titulo="Relatar um problema" descricao="Comunique uma ocorrência à equipe" aoClicar={()=>abrirTela('ocorrencia')}/>}
    </div>
    <p className="pc-aviso-seguranca"><Icone nome="info"/><span>Os relatos ficam disponíveis para a equipe consultar. Em situações graves, procure atendimento de emergência.</span></p>
    <InstalarAplicativo/>
    {modoDispositivo&&<p className="pc-nota-dispositivo"><Icone nome="verified_user"/> Este dispositivo está autorizado. Você pode fechar o aplicativo e voltar sem sair da conta.</p>}
  </div>;
}
