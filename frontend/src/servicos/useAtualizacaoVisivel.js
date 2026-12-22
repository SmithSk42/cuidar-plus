import {useEffect,useRef} from 'react';
export function useAtualizacaoVisivel(tarefa,habilitado=true,intervalo=45000,dependencias=[]){
 const ref=useRef(tarefa);useEffect(()=>{ref.current=tarefa;},[tarefa]);
 useEffect(()=>{if(!habilitado)return;let ativo=true,ocupado=false,ultima=0;
 const atualizar=async()=>{if(!ativo||ocupado||document.visibilityState!=='visible'||!navigator.onLine||Date.now()-ultima<2000)return;ocupado=true;ultima=Date.now();try{await ref.current(()=>ativo);}catch{/* A atualização silenciosa não interrompe formulários. */}finally{ocupado=false;}};
 const timer=setInterval(atualizar,intervalo);document.addEventListener('visibilitychange',atualizar);window.addEventListener('focus',atualizar);window.addEventListener('online',atualizar);
 return()=>{ativo=false;clearInterval(timer);document.removeEventListener('visibilitychange',atualizar);window.removeEventListener('focus',atualizar);window.removeEventListener('online',atualizar);};
 // As dependências representam a identidade da consulta, não o estado dos formulários.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[habilitado,intervalo,...dependencias]);
}
