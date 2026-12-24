import React from 'react';
import RecuperarSenha from './paginas/RecuperarSenha.jsx';
import {createRoot} from 'react-dom/client';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import CadastroProfissional from './paginas/CadastroProfissional.jsx';
import PortalAutenticacao from './PortalAutenticacao.jsx';
import PortalCuidador from './paginas/PortalCuidador.jsx';
import Dashboard from './paginas/Dashboard.jsx';
import { CHAVE_TOKEN_DOMICILIAR } from './contextos/contexto-domiciliar.js';
import { ProvedorSessaoDomiciliar } from './contextos/SessaoDomiciliar.jsx';
import './index.css';
import CentralSuporte from './suporte/CentralSuporte.jsx';

// A rota inicial escolhe o portal; a autorização continua a cargo da API.
function destinoInicial(){
  try {
    const profissional=JSON.parse(sessionStorage.getItem('cuidar-fisioterapeuta-session'));
    if(profissional?.token && profissional.usuario?.perfil==='fisioterapeuta') return '/dashboard';
  } catch { /* sessão indisponível */ }
  try {
    if(localStorage.getItem(CHAVE_TOKEN_DOMICILIAR)) return '/cuidado';
  } catch { /* armazenamento indisponível */ }
  return '/dashboard';
}

export function InicioAplicativo(){return <Navigate to={destinoInicial()} replace/>;}

export function Aplicacao(){return <BrowserRouter><CentralSuporte><Routes>
  <Route path="/" element={<InicioAplicativo/>}/>
  <Route path="/cadastro-profissional" element={<CadastroProfissional/>}/>
  <Route path="/recuperar-senha" element={<RecuperarSenha/>}/>
  <Route path="/login" element={<PortalAutenticacao/>}/>
  <Route path="/dashboard" element={<PortalAutenticacao/>}/>
  <Route path="/acompanhamento" element={<PortalAutenticacao/>}/>
  <Route path="/acompanhamento-clinico" element={<PortalAutenticacao/>}/>
  <Route path="/perfil" element={<PortalAutenticacao/>}/>
  <Route path="/visualizacao-dashboard" element={<Dashboard visualizacao/>}/>
  <Route path="/cuidado" element={<ProvedorSessaoDomiciliar><PortalCuidador/></ProvedorSessaoDomiciliar>}/>
  <Route path="/cuidado/ativar" element={<ProvedorSessaoDomiciliar><PortalCuidador/></ProvedorSessaoDomiciliar>}/>
  <Route path="/familiar" element={<ProvedorSessaoDomiciliar><PortalCuidador/></ProvedorSessaoDomiciliar>}/>
  <Route path="/paciente" element={<ProvedorSessaoDomiciliar><PortalCuidador/></ProvedorSessaoDomiciliar>}/>
  <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
</Routes></CentralSuporte></BrowserRouter>;}

createRoot(document.getElementById('root')).render(<React.StrictMode><Aplicacao/></React.StrictMode>);
if('serviceWorker' in navigator && import.meta.env.PROD){
  window.addEventListener('load',()=>navigator.serviceWorker.register('/servico-worker.js').catch(()=>{}));
}
