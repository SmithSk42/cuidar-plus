const {telefone,nomeCompleto}=require('../services/identificacoes');
module.exports=function(req,res,next){const b=req.body||{};if(!telefone(b.autor_telefone)||(!b.cuidador_id&&(!nomeCompleto(b.autor_nome)||telefone(b.confirmacao_telefone)!==telefone(b.autor_telefone))))return res.status(400).json({erro:'Identifique o responsável e confirme o telefone para novos cuidadores.'});next();};
