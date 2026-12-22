# Cuidar+ | Correções de perfil e acompanhamento • 22/12/2026

Atualização sobre a cópia do projeto do PR #13, React e Vite com API Node.js, Express e MySQL 8.0.16 ou superior. Compatibilidade verificada em Node.js 24. O módulo de medicamentos foi mantido como no arquivo recebido.

## 1. Atualizar um projeto existente

1. Faça backup do projeto, dos arquivos de configuração e do banco. Pare o Vite e a API com Ctrl+C nos respectivos terminais.
2. Extraia o pacote em outra pasta. Para atualizar a cópia de trabalho, copie os arquivos da pasta interna `cuidar-plus` para a raiz do repositório. Preserve seu `.git`, os arquivos `.env` e eventuais mudanças locais. O pacote não inclui esses arquivos privados.
3. Atualize **backend e frontend juntos**. A tela usa uma revisão no cabeçalho `If-Match`. Clientes desatualizados devem recarregar a página.
4. Se o banco já corresponde ao SQL do projeto enviado, **não execute nenhum SQL**. A correção usa as tabelas existentes. Rode `npm run verificar:banco` na pasta backend. Se faltar estrutura, confira a versão do banco e as migrações históricas em uma cópia antes de alterar dados.
5. Se as dependências da versão enviada já estão instaladas, pode pular `npm ci`. Os arquivos de dependências permanecem iguais. Para nova extração, siga os passos abaixo.

**Atenção.** `database/cuida_mais.sql` exclui e recria o banco com dados fictícios. Nunca o use para atualizar uma base existente. Para uma instalação nova e vazia, utilize `database/instalacao_limpa.sql` no MySQL Workbench. Não aplique migrações históricas sobre uma instalação consolidada.

## 2. Backend no PowerShell

A partir da raiz do projeto, preserve as credenciais locais. Só copie o arquivo de exemplo se ainda não tiver configuração.

```powershell
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Confira no arquivo local as variáveis do banco, chaves JWT e convites, origens e SMTP. Em seguida execute no mesmo terminal.

```powershell
npm ci
npm run verificar:banco
npm test
npm start
```

Para um convite profissional, em outro terminal aberto na pasta backend, escolha um dos comandos.

```powershell
npm run convite:profissional -- gerar
npm run convite:profissional -- gerar profissional@example.org
```

Substitua o exemplo pelo endereço real do destinatário. Só compartilhe o link com a pessoa convidada. Se usar um túnel, ajuste `ORIGEM_PUBLICA_FRONTEND` para a origem atual no backend e reinicie a API. A variável opcional `VITE_ORIGEM_PUBLICA` no frontend controla a imagem de compartilhamento.

## 3. Frontend no PowerShell

Em outro terminal, a partir da raiz do projeto, execute os comandos abaixo.

```powershell
Set-Location frontend
npm ci
node --test
npm run lint
npm run build
npm run dev
```

Acesse http://localhost:5173/login para o painel profissional ou http://localhost:5173/cuidado para o portal domiciliar. O proxy do Vite encaminha /api para a porta 3000.

## 4. Regras aplicadas

- **Cadastro.** O formulário envia apenas campos alterados. Identificador, situação e contas vinculadas ficam fora da edição comum. A mudança de patologia exige justificativa. O histórico das diferenças fica em `auditoria_identificacoes` com recurso `pacientes`, separado das correções de autoria. A ação também é registrada em `auditoria_acessos`. Falha na auditoria desfaz a gravação.
- **Concorrência.** Se outra aba alterar os dados do paciente, recarregue a ficha e confira as diferenças. Conflitos são recusados. Quando a gravação funciona e falha a nova leitura, a interface informa o resultado e bloqueia novos salvamentos até recarregar.
- **Contato.** Telefone nacional com DDD ou código +55. E-mail de contato e contato de emergência não trocam credenciais. A observação do cadastro é visível ao paciente. Use anotações restritas para registros internos.
- **Acessos.** A fisioterapeuta consulta as contas individuais. No acompanhamento clínico, pode convidar, revogar o vínculo específico e iniciar a recuperação assistida. A equipe de cuidadores continua compartilhada por paciente. A edição direta de contas individuais pelo perfil profissional responde HTTP 403.
- **E-mail profissional.** Use a opção separada em Meu perfil. Informe senha atual e confirme o código de oito dígitos enviado ao novo endereço por SMTP. O código expira em dez minutos, admite cinco tentativas e fica em memória no processo da API. Após reiniciar a API ou trocar de instância, solicite novo código. Para múltiplas instâncias, use um armazenamento compartilhado. A confirmação invalida as sessões e as recuperações pendentes da conta. Entre novamente.
- **Exercícios.** A consulta clínica inclui a origem das versões. O editor e a API recusam versões duplicadas na mesma rotina. Prescrições e check-ins antigos não são reescritos. Se uma rotina antiga já contiver duas versões, revise os parâmetros e escolha qual manter antes de salvar.
- **CREFITO.** A máscara preserva entradas incompatíveis para correção. A validação é de formato e não comprova habilitação junto ao conselho.

## 5. Situação do paciente

Use a ação separada **Alterar situação**, com motivo e confirmação. Antes de reativar alguém, confira os vínculos no acompanhamento clínico. As regras abaixo devem ser validadas pela equipe antes de um piloto real.

| Ação | Efeito nas rotinas e nos acessos |
| --- | --- |
| Inativar | Suspende rotinas ativas em vigor ou futuras. Preserva suspensões anteriores. Bloqueia o portal para esse paciente e mantém os vínculos. Cancela convites pendentes e recuperações assistidas desse paciente. |
| Reativar após pausa | Libera novamente os vínculos preservados e mantém as rotinas suspensas até a retomada manual. |
| Dar alta | Encerra rotinas ativas e suspensas vigentes ou futuras. Revoga os vínculos e autorizações do paciente, cancela convites pendentes e desativa a equipe exclusiva. Não revoga o vínculo de outro paciente do mesmo familiar. |
| Reativar após alta | Mantém rotinas encerradas e acessos revogados. Exige nova configuração de rotinas e acessos. |

Histórico, registros anteriores e alertas pendentes são preservados. O livro de frequência usa as interrupções e conserva os check-ins realizados. Cadastros legados com alta ou inativação sem interrupção registrada são regularizados ao reativar, sem inventar datas retroativas.

## 6. Verificação

Com as dependências instaladas em ambas as pastas, execute a partir da raiz, usando Node.js 24.

```powershell
node integracao/perfil.mjs
```

O ensaio monta a interface em React no Node, passa por HTTP local, Express e JWT e testa gravação, conflito, auditoria e ciclo do paciente. Usa SQLite temporário em memória com adaptações para o dialeto do MySQL. Não acessa seu banco nem envia e-mails. Não simula os bloqueios concorrentes do InnoDB.

Os resultados estão em `testes-resultados/`. Para o roteiro opcional de navegador, com o Vite iniciado, use na pasta frontend um ambiente de testes com Playwright e Chromium instalados e execute `node testes-navegador/mvp.cjs`.

### Conferência antes de usar dados reais

- [ ] Validar a estrutura em MySQL 8 e repetir a edição em duas abas com dados fictícios.
- [ ] Conferir a mudança de e-mail e a recuperação de senha em caixas de teste, incluindo código inválido, expiração e novo login.
- [ ] Testar no celular os perfis de paciente, familiar e equipe e revisar o que aparece para cada pessoa.
- [ ] Verificar alta e pausa em datas diferentes, com vínculo adicional de um familiar e registro anterior de frequência.
- [ ] Conferir o editor de rotina com uma versão antiga de exercício. Revisar os horários já cadastrados sem alterar prescrições de teste inadvertidamente.
