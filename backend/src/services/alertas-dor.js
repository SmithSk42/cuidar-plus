function nivelAlertaDor(dor){return Number.isInteger(dor)&&dor>=8?'Urgente':Number.isInteger(dor)&&dor>=7?'Atencao':null;}
async function registrarAlertaDor(conn,{checkinId,pacienteId,dor,dorAnterior=null}){
 const nivel=nivelAlertaDor(dor);if(!nivel)return;
 // A correção que aumenta o nível gera revisão; não apaga um alerta anterior.
 if(dorAnterior!==null&&nivelAlertaDor(dorAnterior)===nivel&&dor<=dorAnterior)return;
 const [existentes]=await conn.execute("SELECT id FROM alertas WHERE checkin_id=? AND status='Pendente' ORDER BY id DESC LIMIT 1 FOR UPDATE",[checkinId]);
 const descricao=`Dor registrada no check-in: ${dor}/10. Revisão profissional necessária.`;
 if(existentes.length){await conn.execute("UPDATE alertas SET nivel_urgencia=IF(nivel_urgencia='Urgente','Urgente',?),descricao=? WHERE id=?",[nivel,descricao,existentes[0].id]);return;}
 await conn.execute(`INSERT INTO alertas(paciente_id,fisioterapeuta_id,nivel_urgencia,descricao,checkin_id) SELECT id,fisioterapeuta_id,?,?,? FROM pacientes WHERE id=?`,[nivel,descricao,checkinId,pacienteId]);
}
module.exports={nivelAlertaDor,registrarAlertaDor};
