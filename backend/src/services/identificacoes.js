const telefone = v => {const n=typeof v==='string'?v.replace(/\D/g,''):'';return /^[0-9]{10,11}$/.test(n)?'55'+n:/^55\d{10,11}$/.test(n)?n:null;};
const nomeCompleto = v => typeof v==='string' && v.trim().length<=100 && v.trim().split(/\s+/).length>=2 ? v.trim().replace(/\s+/g,' '):null;
const invalido = mensagem => Object.assign(new Error(mensagem),{status:400});
async function resolverAutor(conn,req,paciente){
 const b=req.body, tel=telefone(b.autor_telefone);
 if(!tel)throw invalido('Telefone inválido.');
 // Serializa criação e manutenção por paciente.
 await conn.execute('SELECT id FROM pacientes WHERE id=? FOR UPDATE',[paciente]);
 if(b.cuidador_id){
  if(!/^[1-9]\d*$/.test(String(b.cuidador_id)))throw invalido('Identificação inválida.');
  const [[c]]=await conn.execute('SELECT id,nome,telefone FROM cuidadores_identificados WHERE id=? AND paciente_id=? AND telefone=? AND unificado_em IS NULL',[b.cuidador_id,paciente,tel]);
  if(!c)throw invalido('Identificação alterada. Consulte o telefone novamente.');
  return [c.id,c.nome,c.telefone];
 }
 const nome=nomeCompleto(b.autor_nome);
 if(!nome||telefone(b.confirmacao_telefone)!==tel)throw invalido('Informe nome completo e confirme o telefone.');
 const [[c]]=await conn.execute('SELECT id,nome,telefone FROM cuidadores_identificados WHERE paciente_id=? AND telefone=? AND nome=? AND unificado_em IS NULL ORDER BY id LIMIT 1',[paciente,tel,nome]);
 if(c)return [c.id,c.nome,c.telefone];
 const [r]=await conn.execute('INSERT INTO cuidadores_identificados(paciente_id,nome,telefone) VALUES(?,?,?)',[paciente,nome,tel]);
 return [r.insertId,nome,tel];
}
module.exports={telefone,nomeCompleto,resolverAutor};
