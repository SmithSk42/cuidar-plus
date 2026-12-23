export function formatarDuracao(segundos){
  if(!Number.isFinite(segundos)||segundos<=0)return '';
  const min=Math.floor(segundos/60),seg=segundos%60;
  return [min?min+' min':'',seg?seg+' s':''].filter(Boolean).join(' ');
}
export function formatarExercicio(i){
  const duracao=i.duracao_segundos??(i.duracao_minutos==null?null:Number(i.duracao_minutos)*60);
  return [
    i.series==null?null:`${i.series} ${Number(i.series)===1?'série':'séries'}`,
    i.repeticoes==null?null:`${i.repeticoes} ${Number(i.repeticoes)===1?'repetição':'repetições'}`,
    duracao==null?null:`Duração: ${formatarDuracao(Number(duracao))}`
  ].filter(Boolean).join(' · ')||'Consulte as orientações';
}
