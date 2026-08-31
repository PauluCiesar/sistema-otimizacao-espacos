# Estratégia de testes

`npm test` → **25 testes** (Vitest + Supertest), executados também na CI a cada push.

| Arquivo | Foco | Testes |
|---------|------|--------|
| `server/tests/engine.test.js` | comportamento básico do motor | 9 |
| `server/tests/metamorficos.test.js` | relações metamórficas | 6 |
| `server/tests/criterios.test.js` | critérios de aceitação | 4 |
| `server/tests/api.test.js` | fluxo REST (gerar, governança, intervenção, comparação) | 6 |
| `client/tests/format.test.js` | utilitários do painel | 4 |

## Testando um sistema sem conhecer a solução ótima

Para dezenas de equipes, salas e restrições **não sabemos** qual é a configuração ótima.
Em vez de comparar com um "gabarito", verificamos **propriedades invariantes** e **relações
entre duas execuções relacionadas** (testes metamórficos).

### MR1 — Capacidade (propriedade invariante)
Apertando a capacidade de todas as salas para 30, nenhuma recomendação pode colocar 31 pessoas.
`∀ atribuição: pessoas ≤ capacidade`.

### MR2 — Expansão da capacidade
`entrada' = entrada + 1 sala` (nada mais muda) ⇒ `equipesAlocadas(saída') ≥ equipesAlocadas(saída)`.
Adicionar recurso nunca pode piorar a taxa de alocação.

### MR3 — Remoção de restrição
Removendo `andar_permitido` e `separacao_setores`:
- **(a) estrito:** para cada equipe, o conjunto de salas *viáveis* só cresce.
- **(b) tolerância:** o total alocado não cai mais que 1 equipe.

> Heurísticas gulosas **não garantem** monotonicidade global estrita: liberar uma equipe pode
> fazê-la "tomar" uma sala que outra usaria. Por isso a parte (b) admite folga de 1 e a parte (a)
> — que é uma propriedade real do espaço de soluções — é verificada de forma estrita.
> O passo de reparo (1-swap) reduz bastante esse efeito de ordem.

### MR4 — Equipes equivalentes
Renomear todas as equipes (`nome + " (unidade X)"`) é uma mudança irrelevante:
`|qualidadeGlobal' − qualidadeGlobal| < 0.02`.

### MR5 — Monotonicidade da prioridade
Subir para 5 a prioridade de uma equipe **que já estava alocada** não pode removê-la da solução.

### MR6 — Determinismo
Mesma entrada ⇒ mesma saída (necessário para reprodutibilidade e auditoria).

## Como isso sustenta "a nova versão não piorou a solução?"

A cada push a CI roda os 25 testes. Uma regressão que:
- estoure capacidade → **MR1 / C1** falham;
- ignore restrição → **C2** falha;
- pare de justificar → **C3** falha;
- reduza alocação ao adicionar sala → **MR2** falha;
- aumente ociosidade frente ao baseline → **C5** falha;
- fique lenta → **C6** falha.

Ou seja, a mudança **não chega ao cliente** sem passar por esse conjunto de verificações.
