const {inteiroEntre}=require('../utilitarios/validacao');
// Segundos são canônicos; minutos permanecem aceitos para clientes/dados anteriores.
function parametrosExercicio(i) {
  if(!i||typeof i!=='object')return null;
  const series=i.series??null,repeticoes=i.repeticoes??null,minutos=i.duracao_minutos??null;
  if(series!==null&&!inteiroEntre(series,1,50)||repeticoes!==null&&!inteiroEntre(repeticoes,1,1000)||minutos!==null&&!inteiroEntre(minutos,1,1440))return null;
  const segundos=i.duracao_segundos??(minutos===null?null:minutos*60);
  if(segundos!==null&&!inteiroEntre(segundos,1,86400)||minutos!==null&&segundos!==minutos*60||repeticoes===null&&segundos===null)return null;
  return {series,repeticoes,duracao_segundos:segundos,duracao_minutos:segundos!==null&&segundos%60===0?segundos/60:null};
}
module.exports={parametrosExercicio};
