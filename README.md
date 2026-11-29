# Cuidar+ — atualização integrada

React/Vite + Node.js/Express + MySQL 8.0. Painel do fisioterapeuta e portal domiciliar.

**Leia [LEIA-ME-ATUALIZACAO.md](LEIA-ME-ATUALIZACAO.md) antes de substituir os arquivos.**

- Banco existente: `database/migracao_atualizacao.sql` (não recria o banco).
- Banco novo de desenvolvimento: `database/cuidar_plus_completo.sql` seguido da migração. O SQL base apaga um banco de mesmo nome; nunca o execute sobre dados que queira conservar.
- Backend: `backend/server.js`.
- Frontend: `frontend/src`, API por proxy de mesma origem.
- Testes: `RESULTADO-TESTES.txt`.
- Nenhum `.env` real acompanha esta entrega; use os modelos `.env.example`.
