function nivelAlertaDor(dor){return Number.isInteger(dor)&&dor>=8?'Urgente':Number.isInteger(dor)&&dor>=7?'Atencao':null;}
async function registrarAlertaDor(conn,{checkinId,pacienteId,dor,dorAnterior=null}){
 const nivel=nivelAlertaDor(dor);if(!nivel)return;
 // A correção que aumenta o nível gera revisão; não apaga um alerta anterior.
 if(dorAnterior!==null&&nivelAlertaDor(dorAnterior)===nivel&&dor<=dorAnterior)return;
 const [existentes]=await conn.execute("SELECT id,ocorrencia_id FROM alertas WHERE checkin_id=? AND status='Pendente' ORDER BY id DESC LIMIT 1 FOR UPDATE",[checkinId]);
 const descricao=`Dor registrada no check-in: ${dor}/10. Revisão profissional necessária.`;
 if(existentes.length&&existentes[0].ocorrencia_id){
   // Preserva o relato original e as anotações da análise; o alerta reflete a nova dor.
   await conn.execute("UPDATE alertas SET nivel_urgencia=IF(nivel_urgencia='Urgente','Urgente',?),descricao=? WHERE id=?",[nivel,descricao,existentes[0].id]);
   return;
 }
 // Registro automático interno: não se apresenta como um relato escrito pelo cuidador.
 const [ocorrencia]=await conn.execute(`INSERT INTO ocorrencias(paciente_id,fisioterapeuta_id,tipo,descricao,intensidade_dor,ocorrido_em,origem_registro,gerada_por_alerta)
   SELECT id,fisioterapeuta_id,'Dor',?,?,NOW(),'Profissional',TRUE FROM pacientes WHERE id=?`,[descricao,dor,pacienteId]);
 if(!ocorrencia.insertId)throw new Error('Não foi possível vincular a ocorrência do check-in.');
 if(existentes.length){
   await conn.execute("UPDATE alertas SET nivel_urgencia=IF(nivel_urgencia='Urgente','Urgente',?),descricao=?,ocorrencia_id=? WHERE id=?",[nivel,descricao,ocorrencia.insertId,existentes[0].id]);
 }else{
   await conn.execute(`INSERT INTO alertas(paciente_id,fisioterapeuta_id,nivel_urgencia,descricao,checkin_id,ocorrencia_id) SELECT id,fisioterapeuta_id,?,?,?,? FROM pacientes WHERE id=?`,[nivel,descricao,checkinId,ocorrencia.insertId,pacienteId]);
 }
}
module.exports={nivelAlertaDor,registrarAlertaDor};
