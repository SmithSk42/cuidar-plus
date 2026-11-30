# Cuidar+ — Convite profissional com e-mail opcional

Atualização incremental para quem já instalou CuidarPlus_Cadastro_Profissional.zip. Nenhuma dependência nova. O CSS da tela de cadastro não é substituído.

## Instalação

1. Pare o backend e faça backup dos arquivos e do banco.
2. No MySQL Workbench, selecione o banco usado pelo backend e execute `database/migracao_convites_email_opcional.sql`. O ALTER permite NULL somente no e-mail do convite; o e-mail da conta continua obrigatório. Não exclui registros. Se a tabela ainda não existir, execute primeiro `database/migracao_convites_profissionais.sql` (incluída, atualizada também para instalações novas).
3. Extraia o ZIP na raiz de `cuidar-plus`, mesclando as pastas. Se tiver alterado localmente algum arquivo incluído, confira as diferenças antes de sobrescrever.
4. No backend, execute `npm test` e `npm run dev`. Atualize a página no navegador (o Vite pode atualizar automaticamente; se estiver usando preview, faça novo build e reinicie o preview).

## Comandos (na pasta backend)

- `npm run convite:profissional -- gerar` — sem e-mail predefinido; o formulário permite digitar um e-mail válido.
- `npm run convite:profissional -- gerar "email@exemplo.com"` — e-mail vinculado e bloqueado no formulário. O backend também exige que o e-mail coincida.
- `npm run convite:profissional -- listar` — lista os convites e distingue os sem e-mail predefinido.
- `npm run convite:profissional -- revogar ID` — revoga convite pendente.

Convites anteriores continuam vinculados ao e-mail original e sujeitos à expiração e revogação. Para testar a modalidade livre, gere um novo convite. Ambos os tipos têm validade de 48 horas e uso único, com consumo transacional somente após cadastro bem-sucedido. A posse do link autoriza o cadastro; não há verificação de e-mail por mensagem. Envie o link em particular e revogue os convites de teste expostos em capturas de tela.

## Validação

62 testes Node aprovados (6 novos), com banco simulado nos testes de convite. Sintaxe dos três JS e do JSX alterado validada. A execução da migração no MySQL e o build Vite não foram testados neste ambiente. Teste os dois tipos de convite no navegador antes de compartilhar o link definitivo.
