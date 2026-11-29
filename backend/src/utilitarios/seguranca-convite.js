const {createHash,createCipheriv,createDecipheriv,randomBytes}=require('node:crypto');
const chave=()=>createHash('sha256').update('cuidar-convite-v1:'+ (process.env.SEGREDO_CONVITES || process.env.SEGREDO_JWT)).digest();
function cifrar(codigo){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',chave(),iv);return [iv,c.update(codigo,'utf8'),c.final(),c.getAuthTag()].map(x=>x.toString('hex')).join('.');}
function decifrar(valor){try{const [iv,a,b,tag]=valor.split('.').map(x=>Buffer.from(x,'hex'));const c=createDecipheriv('aes-256-gcm',chave(),iv);c.setAuthTag(tag);return Buffer.concat([c.update(a),c.update(b),c.final()]).toString('utf8');}catch{return null;}}
module.exports={cifrar,decifrar};
