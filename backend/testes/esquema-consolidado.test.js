const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {tabelasObrigatorias,colunasObrigatorias}=require('../src/banco/verificar-estrutura');
const ler=n=>fs.readFileSync(path.join(__dirname,'../../database',n),'utf8');
function tabelas(sql){return new Map([...sql.matchAll(/CREATE TABLE (\w+) \(([\s\S]*?)\n\) ENGINE=InnoDB/g)].map(m=>[m[1],m[2]]));}
for(const arquivo of ['cuida_mais.sql','instalacao_limpa.sql'])test(`${arquivo}: estrutura exigida pela API`,()=>{
 const sql=ler(arquivo), ts=tabelas(sql);
 for(const t of tabelasObrigatorias)assert.ok(ts.has(t),t);
 for(const [t,cols] of Object.entries(colunasObrigatorias))for(const c of cols)assert.ok(new RegExp(`\\b${c}\\s+(?:INT|BIGINT|VARCHAR|TEXT|DATE|DATETIME|TIME|ENUM|BOOLEAN|TINYINT|JSON|CHAR|SMALLINT|DECIMAL|TIMESTAMP|VARBINARY|SET|BINARY)\\b`,'i').test(ts.get(t))||new RegExp(`ALTER TABLE ${t}\\s+ADD COLUMN ${c}\\b`,'i').test(sql),`${t}.${c}`);
 for(const t of ['checkins','registros_medicamentos','ocorrencias','correcoes_checkins','correcoes_medicamentos'])assert.match(ts.get(t),/FOREIGN KEY \(cuidador_id(?:,paciente_id)?\) REFERENCES cuidadores_identificados/);
});
test('instalação limpa não contém dados fictícios nem migração de autoria',()=>{const sql=ler('instalacao_limpa.sql');assert.doesNotMatch(sql,/^\s*(DROP DATABASE|INSERT INTO|UPDATE\s+\w+\s+r\s+JOIN)/mi);});
test('instalação limpa e demonstração possuem as mesmas definições de tabelas',()=>{assert.deepEqual(tabelas(ler('instalacao_limpa.sql')),tabelas(ler('cuida_mais.sql')));});
