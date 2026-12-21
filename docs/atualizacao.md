# Atualização do HerShield

Copie o conteúdo de HerShield para a raiz do repositório local após salvar as mudanças que já fez. Preserve .git e .env. Compare alterações locais antes de substituir arquivos.

- frontend/src/index.css importa o novo responsivo.css. O menu inicial e os pontos de apoio usam duas colunas em telas grandes. As listas de sintomas e cuidados ficam em coluna única.
- frontend/src/pages/kits/EncontrarKit.tsx e frontend/src/pages/banheiros/EncontrarBanheiros.tsx identificam as listas de cartões.
- frontend/src/pages/saude/Sintoma.tsx e Sintomas.test.tsx usam as perguntas como títulos sem os três rótulos repetidos.
- frontend/src/painel/telas/Retirada.tsx separa o rótulo e o campo por 16 px na horizontal e 8 px na vertical.
- deploy contém as regras para hershield.duckdns.org e o empacotamento. A pasta api mantém os scripts originais de manutenção.

Na raiz, confira git status e git diff. Depois de revisar os arquivos novos, use git add, git diff --cached --stat, git commit e git push na branch desejada. Não adicione .env, dumps nem dados da hospedagem.
