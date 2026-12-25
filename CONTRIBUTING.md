# Fluxo de trabalho

A `main` guarda sempre uma versão que funciona. Nada entra nela direto: toda mudança passa por branch, pull request, revisão e autorização.

1. **Issue, quando ajudar.** Bug a investigar, ideia para depois ou trabalho em várias etapas. Mudança pequena vai direto para a branch.
2. **Uma branch por assunto**, criada a partir da `main` atualizada:

   | Prefixo | Uso | Exemplo |
   | --- | --- | --- |
   | `feat/` | recurso novo | `feat/inimigo-mergulhador` |
   | `fix/` | correção | `fix/agua-da-logo` |
   | `perf/` | desempenho | `perf/reflexo-das-torres` |
   | `docs/` | documentação e processo | `docs/fluxo-de-versionamento` |

3. **Pull request** para a `main`, com o que mudou, como foi testado e `Closes #N` se houver issue.
4. **Revisão do código** do PR inteiro. Os problemas encontrados são corrigidos na mesma branch antes do merge.
5. **Merge só com autorização de quem mantém o projeto**, dada para aquele PR. Autorização para salvar, enviar ou abrir um PR não vale como autorização de merge.
6. **Squash merge**: um commit na `main` por PR. Depois, a branch é apagada.

## Versões

O número fica em `package.json`: `0.MINOR.PATCH`. Recurso novo aumenta `MINOR`; só correções aumentam `PATCH`. A versão muda em um PR próprio, e o commit resultante na `main` recebe a tag `vX.Y.Z`.

## Trava local

`npm install` ativa `.githooks/pre-push`, que recusa envio direto para a `main`. O merge é feito pelo pull request no GitHub.
