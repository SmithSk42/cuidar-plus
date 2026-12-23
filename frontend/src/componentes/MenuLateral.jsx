import LogoCuidar from './LogoCuidar.jsx';
import {Link, NavLink} from 'react-router-dom';
import ConfirmacaoSaida from './ConfirmacaoSaida.jsx';
import Icone from './IconeDashboard.jsx';

const icones = {dashboard:'grid_view',acompanhamento:'clinical_notes',perfil:'person',alertas:'notifications_active',relatorios:'analytics',agenda:'calendar_today',configuracoes:'tune'};
const navegacao = [
  {id:'dashboard',nome:'Dashboard',to:'/dashboard'},
  {id:'acompanhamento',nome:'Acompanhamento',to:'/acompanhamento-clinico'},
  {id:'perfil',nome:'Meu perfil',to:'/perfil'},
  {id:'alertas',nome:'Alertas'},
  {id:'relatorios',nome:'Relatórios'},
  {id:'agenda',nome:'Agenda'},
  {id:'configuracoes',nome:'Configurações'}
];
function iniciais(nome='') {return nome.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()||'CP';}

export default function MenuLateral({aberto=false, aoFechar, usuario, aoSair, alertasUrgentes=0, visualizacao=false}) {
  const nome=usuario?.nome||'Fisioterapeuta';
  return <>
    <aside className={`cd-lateral ${aberto?'cd-lateral-aberta':''}`}>
      <div>
        <Link to="/dashboard" onClick={aoFechar} className="cd-logo no-underline" aria-label="Cuidar+ — voltar à dashboard">
          <LogoCuidar tamanho={36}/><span className="cd-logo-texto"><b>Cuidar<span>+</span></b><small>Clínico SaaS</small></span>
        </Link>
        <nav aria-label="Menu principal">
          {navegacao.map(item => item.to ?
            <NavLink key={item.id} to={item.to} onClick={aoFechar} className={({isActive})=>`cd-nav-item ${isActive?'ativo':''}`}>
              <Icone nome={icones[item.id]}/><span>{item.nome}</span>
            </NavLink>
          : <span key={item.id} title="Funcionalidade em desenvolvimento" aria-disabled="true" className="cd-nav-item opacity-50 cursor-not-allowed">
              <Icone nome={icones[item.id]}/><span>{item.nome}</span>{item.id==='alertas'&&alertasUrgentes>0?<em>{alertasUrgentes}</em>:null}
            </span>)}
        </nav>
      </div>
      <div className="cd-usuario">
        <div className="cd-avatar">{iniciais(nome)}</div>
        <div><b>{nome}</b><small>{visualizacao?'Pré-visualização':'Fisioterapeuta'}</small></div>
        {aoSair && <ConfirmacaoSaida aoSair={aoSair} className="cd-sair" tituloBotao="Sair do sistema"><Icone nome="logout"/></ConfirmacaoSaida>}
      </div>
    </aside>
    {aberto&&<button type="button" className="cd-sombra-mobile" aria-label="Fechar menu" onClick={aoFechar}/>}
  </>;
}
