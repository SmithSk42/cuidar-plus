const {texto} = require('../utilitarios/validacao');
function dadosExercicio(body) {
  const nome=texto(body?.nome,100),descricao=texto(body?.descricao,255),categoria=body?.categoria;
  return nome&&descricao&&['Alongamento','Fortalecimento','Mobilidade','Respiratorio','Outros'].includes(categoria)?{nome,descricao,categoria}:null;
}
async function editarExercicio(banco, profissional, id, dados) {
  const conn=await banco.getConnection();
  try {
    await conn.beginTransaction();
    const [[antigo]]=await conn.execute('SELECT id,nome,descricao,categoria,fisioterapeuta_id,exercicio_origem_id,ativo FROM exercicios WHERE id=? AND (fisioterapeuta_id IS NULL OR fisioterapeuta_id=?) FOR UPDATE',[id,profissional]);
    if(!antigo){await conn.rollback();return {status:404,erro:'Exercício não encontrado.'};}
    if(!antigo.ativo){await conn.rollback();return {status:409,erro:'O exercício já foi alterado. Reabra o catálogo.'};}
    const origem=antigo.exercicio_origem_id||antigo.id;
    if(antigo.fisioterapeuta_id==null){
      const [personalizados]=await conn.execute('SELECT id FROM exercicios WHERE fisioterapeuta_id=? AND exercicio_origem_id=? AND ativo=TRUE FOR UPDATE',[profissional,origem]);
      if(personalizados.length){await conn.rollback();return {status:409,erro:'Já existe uma versão personalizada. Reabra o catálogo.'};}
    }else{
      await conn.execute('UPDATE exercicios SET ativo=FALSE WHERE id=?',[id]);
    }
    const [novo]=await conn.execute('INSERT INTO exercicios(nome,descricao,categoria,fisioterapeuta_id,exercicio_origem_id) VALUES(?,?,?,?,?)',[dados.nome,dados.descricao,dados.categoria,profissional,origem]);
    await conn.commit();
    return {status:200,exercicio:{id:novo.insertId,...dados,fisioterapeuta_id:profissional,exercicio_origem_id:origem,ativo:1}};
  } catch(e) {
    await conn.rollback();
    if(e.code==='ER_DUP_ENTRY')return {status:409,erro:'Já existe um exercício ativo com este nome ou origem.'};
    throw e;
  } finally { conn.release(); }
}
module.exports={dadosExercicio,editarExercicio};
