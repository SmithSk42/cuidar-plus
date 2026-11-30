# Cuidar+ — Cadastro profissional por convite

Atualização incremental baseada no CuidarPlus_Atualizado.zip. Não substitui o banco, os arquivos .env, package-lock.json ou node_modules. Nenhuma dependência nova.

## Instalação

1. Pare backend e frontend, faça backup dos arquivos e do banco. Se você editou algum dos arquivos listados no ZIP desde a última versão, mescle suas alterações em vez de sobrescrever sem conferir.
2. No MySQL Workbench, selecione o banco utilizado pelo backend (normalmente `cuidar_plus`) e execute `database/migracao_convites_profissionais.sql`. O script cria apenas uma tabela, não apaga registros. Em uma instalação nova, execute primeiro os scripts de estrutura e migração anteriores.
3. Extraia o ZIP na raiz do projeto `cuidar-plus`, mesclando as pastas `backend`, `frontend` e `database`. Preserve os arquivos `.env` locais.
4. No backend, confira `ORIGEM_PUBLICA_FRONTEND` no `.env` (por exemplo, `https://abolishable-shroudless-doug.ngrok-free.dev`). Rode `npm run verificar:banco`, `npm test` e `npm run dev`.
5. No frontend, rode `npm run build` e, se não houver erros, `npm run preview -- --host 0.0.0.0 --port 5173 --strictPort` (ou `npm run dev -- --host 0.0.0.0` para desenvolvimento). Mantenha apenas um túnel ngrok ativo para a porta 5173.

## Administração local

No terminal, dentro de `backend`:

- `npm run convite:profissional -- gerar "profissional@example.com"` — substitua pelo e-mail da convidada. O link real é exibido uma única vez. Validade de 48 horas. Envie privadamente; não publique no Git ou no grupo. A conta só poderá ser criada com o e-mail informado. O e-mail não é verificado por envio de mensagem; a posse do convite autoriza o cadastro.
- `npm run convite:profissional -- listar` — lista ID, e-mail, validade e situação, sem tokens.
- `npm run convite:profissional -- revogar 1` — revoga o convite pendente com o ID indicado. Se perdeu o link, revogue e gere outro.
- `npm run convite:profissional -- desativar-conta "profissional@example.com"` — impede o acesso profissional e preserva registros. Não revoga automaticamente os acessos domiciliares vinculados; gerencie-os separadamente.

A administração depende do acesso local ao backend e ao banco. Não há painel administrativo nem rota pública de emissão de convites. Não compartilhe o .env ou acesso ao banco. Se outros integrantes tiverem acesso administrativo ao banco, também poderão gerar convites; para exclusividade, restrinja essas credenciais e mantenha ambiente separado.

## Cadastro

A página `/cadastro-profissional` usa o mesmo estilo do login. O token é gerado com 32 bytes aleatórios, armazenado como hash SHA-256, enviado no fragmento da URL e validado via POST. O cadastro valida nome, e-mail, CREFITO e senha de 12 caracteres (até 72 bytes), usando bcrypt. A transação com bloqueio do convite impede uso repetido. O registro CREFITO não é consultado em um conselho profissional. Não foram criados termos de uso ou política de privacidade fictícios; antes de produção, providencie documentos reais e validação profissional.

O cadastro não limpa o banco nem altera os registros dos demais profissionais. Para avaliação, use banco separado e dados fictícios. O ngrok pode registrar corpos de requisições em sua ferramenta de inspeção; restrinja o acesso a ela e não compartilhe capturas de tokens ou senhas.

## Homologação

- Gere convite para e-mail de teste, abra em janela anônima e confirme que o e-mail não pode ser alterado.
- Cadastre com CREFITO fictício exclusivo e senha própria; confirme login normal e dashboard sem pacientes de outras contas.
- Abra novamente o convite: deve ser rejeitado. Teste também revogação e expiração, CREFITO/e-mail duplicado e acesso direto sem token.
- Confirme que um profissional recém-cadastrado não pode consultar pacientes de outra conta, inclusive por ID direto na API.

Validação realizada neste pacote: 56 testes Node aprovados (8 novos; testes de cadastro usam banco simulado), sintaxe JS e análise sintática dos dois JSX alterados. A compilação Vite, o MySQL real e a experiência no navegador não foram executados neste ambiente. Faça os testes de homologação antes de enviar o convite real.
