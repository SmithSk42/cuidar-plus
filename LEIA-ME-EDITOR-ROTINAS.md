# Cuidar+ — Editor de rotinas

Atualização incremental sobre CuidarPlus_Versionamento_Rotinas.zip. Extraia este ZIP na raiz `cuidar-plus` e substitua os arquivos. Não é necessário executar SQL, alterar o .env ou instalar dependências. Reinicie o backend e atualize o frontend; se utilizar o modo preview, execute `npm run build` no frontend antes de reiniciá-lo.

## O que mudou
- Modal compartilhado entre Dashboard e Acompanhamento Clínico, com catálogo e itens selecionados em colunas, cabeçalho e rodapé fixos. Em telas estreitas, as colunas são empilhadas.
- Exercícios e medicamentos possuem o mesmo padrão de busca, adição, remoção e configuração. A busca não altera os itens selecionados. A ordem dos exercícios é salva pelo backend existente. Medicamentos não têm reordenação manual porque a estrutura atual não possui campo de ordem para eles.
- Cadastro de itens no catálogo usa os endpoints existentes e salva imediatamente o item no catálogo, independentemente do salvamento posterior da rotina. O novo item é adicionado à rotina em edição.
- No Dashboard, o paciente precisa ser selecionado explicitamente. No acompanhamento individual, permanece vinculado ao paciente da tela. Só pacientes ativos são elegíveis.
- Medicamentos: transcrição de uma prescrição existente, horários e dias individuais, sem preenchimento automático de doses ou horários. A confirmação da prescrição é exigida também no POST do backend.
- Validação das duas abas antes de salvar. O payload mantém o contrato de versionamento, revisão, dias, horários e ordem. Convites e histórico clínico permanecem inalterados.
- O protótipo inclui tempo estimado, ajuste de descansos e menção a vídeos. Esses recursos não foram incluídos, pois não há suporte correspondente na API atual.

## Testes
Na raiz do projeto: `node --test frontend/testes/rotina-formulario.test.mjs backend/testes/confirmacao-prescricao.test.js`.

Foram executados 102 testes automatizados na base reconstruída com as atualizações anteriores, todos aprovados. O editor também foi exercitado no Chromium com React 18.2 e API simulada: busca, seleção, reordenação, troca de abas, validação, cadastro e remoção de itens, POST e PUT. Layout verificado de 320 a 1440 px. A aplicação usa React 19; a compilação completa com Vite e a integração com MySQL real não foram executadas neste ambiente.
