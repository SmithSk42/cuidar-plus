import LivroFrequencia from './LivroFrequencia.jsx';
import Icone from './IconeCuidador.jsx';
import InstalarAplicativo from './InstalarAplicativo.jsx';
export default function InicioFamiliar({paciente,rotinas,token,abrirTela,atualizar,carregando}){
  return <div className="pc-pagina pc-inicio-novo">
    <section className="pc-card pc-saudacao pc-saudacao-nova">
      <span className="pc-papel">Portal do familiar · Somente consulta</span>
      <h1>Acompanhamento de {paciente.nome}</h1>
      <p>Consulte as atividades programadas e os registros liberados pela equipe. Este acesso não permite enviar ou corrigir relatos.</p>
      <button className="pc-atualizar" type="button" onClick={atualizar} disabled={carregando}><Icone nome="refresh"/> Atualizar atividades</button>
    </section>
    <section className="pc-card"><h2>Atividades de hoje</h2>
      <p>{rotinas.reduce((n,r)=>n+(r.itens?.length||0),0)} exercício(s) programado(s).</p>
      <button className="pc-botao-secundario" type="button" onClick={()=>abrirTela('exercicios')}>Consultar exercícios</button>
      {Boolean(paciente.pode_ver_medicamentos)&&<button className="pc-botao-secundario" type="button" onClick={()=>abrirTela('medicamentos')}>Consultar medicamentos</button>}
    </section>
    {paciente.pode_ver_evolucao?<>
      <section className="pc-card"><LivroFrequencia key={paciente.id} pacienteId={paciente.id} token={token} familiar/></section>
      <section className="pc-card"><h2>Histórico de acompanhamento</h2><p>Consulte os relatos, check-ins e registros autorizados.</p><button type="button" className="pc-botao-secundario" onClick={()=>abrirTela('historico')}>Consultar histórico</button></section>
    </>:<section className="pc-card"><p>O histórico de evolução ainda não está liberado para este vínculo.</p></section>}
    <InstalarAplicativo/>
  </div>;
}
