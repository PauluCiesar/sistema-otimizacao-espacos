# Critérios de aceitação

Uma recomendação só é considerada **aceitável** quando **todos os critérios obrigatórios** passam.
A verificação é automática: `GET /api/criterios` e os testes em `server/tests/criterios.test.js`.
Implementação em [`server/src/criterios.js`](../server/src/criterios.js).

| # | Critério | Como é medido | Limite |
|---|----------|---------------|--------|
| **C1** | Nenhuma sala recebe mais pessoas que sua capacidade | `pessoas > capacidade` em qualquer atribuição | 0 ocorrências |
| **C2** | Nenhuma restrição obrigatória (dura) é ignorada | `metricas.restricoesVioladas` recontado sobre a alocação final | 0 violações |
| **C3** | 100% das recomendações possuem justificativa | toda atribuição tem `explicacao.resumo` | 100% |
| **C4** | Toda equipe não alocada tem motivo e encaminhamento registrados | todo item de `naoAlocadas` tem `causa` e `encaminhamento` | 100% |
| **C5** | A otimização reduz a ociosidade frente à estratégia inicial | `ocupacaoMedia` ≥ baseline **ou** `assentosOciosos` ≤ baseline | — |
| **C6** | Recomendação gerada dentro do limite de tempo | `duracaoMs` | < 5.000 ms |

## Regras adicionais de validação (aplicadas na intervenção humana)

- Uma reatribuição manual que **estoure a capacidade** da sala é **recusada** (HTTP 422) — reforço de C1.
- Uma reatribuição para uma **sala já ocupada** por outra equipe é recusada (HTTP 409).
- Toda intervenção (aprovação, rejeição, reatribuição) é **registrada** na auditoria.

## Resultado atual do cenário-semente (`seed = 42`)

```
C1  OK  ok
C2  OK  0 violacao(oes)
C3  OK  39/39 com justificativa
C4  OK  2 equipe(s) nao alocada(s), todas justificadas
C5  OK  ocupacao 70% -> 87%, assentos ociosos 490 -> 159
C6  OK  ~30 ms
=> aceitavel: true
```
