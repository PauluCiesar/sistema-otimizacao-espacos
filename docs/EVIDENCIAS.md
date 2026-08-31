# Evidências e respostas à banca

Cada entregável exigido pelo desafio e onde encontrá-lo.

| Entregável | Onde |
|------------|------|
| Repositório + README + instruções | este repositório / [`README.md`](../README.md) |
| Protótipo funcional (front + back integrados) | `npm run dev` |
| Motor de recomendação | [`server/src/engine/`](../server/src/engine) — `allocation-engine-v1` |
| Dashboard com indicadores de ocupação | tela **Dashboard executivo** · `GET /api/dashboard` |
| Evidência de explicabilidade | tela **Explicabilidade** · `atribuicao.explicacao` |
| Evidência de observabilidade | tela **Monitoramento do motor** · `GET /api/observabilidade` |
| Evidência de governança | tela **Governança** · `GET /api/governanca` |
| Testes automatizados (≥3 sobre o motor) | `server/tests/` — 6 testes metamórficos + 9 de comportamento |
| Pipeline CI/CD | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) |

## Como capturar as evidências (para o relatório)

```bash
npm start &                                   # sobe a API
curl -s -XPOST localhost:3001/api/alocacao/gerar -d '{}' -H 'content-type: application/json' > exec1.json
curl -s localhost:3001/api/criterios        > criterios.json
curl -s localhost:3001/api/governanca       > governanca.json
curl -s localhost:3001/api/observabilidade  > observabilidade.json
curl -s localhost:3001/api/alocacao/comparar> comparacao.json
npm test                                       # print dos 25 testes verdes
```

Ou simplesmente **screenshots** das telas Dashboard, Comparação, Explicabilidade, Exceções,
Governança e Monitoramento após clicar em `GERAR ALOCAÇÃO OTIMIZADA`.

---

## As 5 perguntas da demonstração

### 1. Como o sistema distribuiu os funcionários pelos espaços?
Heurística gulosa ordenando equipes por **prioridade** e **tamanho**; para cada equipe filtra as
salas **viáveis** (restrições duras) e escolhe a de **maior score** (ocupação alta, poucos assentos
ociosos, andar preferido, proximidade, agrupamento do setor). Um **passo de reparo (1-swap)**
reencaixa equipes que ficaram de fora. Resultado no cenário-semente: **39/41 equipes alocadas,
ocupação média 87%, 0 violações**.

### 2. Por que determinada sala foi recomendada para determinada equipe?
A tela **Explicabilidade** mostra, por recomendação: capacidade da sala × pessoas, ocupação
prevista, recursos atendidos (sim/não), restrição de andar atendida (sim/não), acessibilidade,
**nº de alternativas avaliadas**, a **decomposição do score** e um resumo em texto. Exemplo real:

> *"Sala 208 recomendada para Comercial Alpha. Capacidade 54 para 49 pessoas (ocupação 91%).
> Recursos necessários atendidos: sim. Restrição de andar atendida: sim. Apresentou o melhor
> equilíbrio entre capacidade, localização e restrições dentre 2 alternativas viáveis."*

### 3. O que acontece quando não existe solução possível?
O sistema **não esconde** e **não faz alocação inválida**. Gera um **ALERTA** com equipe afetada,
restrição não atendida, causa e encaminhamento. Exemplos do cenário-semente:
- *Operações Logística Nacional (150 pessoas)* → `capacidade`: a maior sala comporta 138 →
  encaminhamento: dividir a equipe / liberar sala especial / auditório em horário alternado.
- *Jurídico Sessões (55, andares 1–2, exige palco)* → `capacidade`: nenhuma sala compatível nos
  andares permitidos.

### 4. Como sabemos que uma nova versão não piorou a solução?
**Testes + critérios de aceitação + CI.** 25 testes automatizados, incluindo 6 relações
metamórficas (capacidade, expansão de capacidade, remoção de restrição, equipes equivalentes,
monotonicidade da prioridade, determinismo). A cada push, a CI roda `build` + `test`; se uma
regressão estoura capacidade, ignora restrição, para de justificar, piora a ociosidade ou fica
lenta, **um teste/critério falha e a mudança não é liberada**. Ver [`TESTES.md`](TESTES.md).

### 5. Se o sistema apresentar uma recomendação, por que confiar nela?
Não é "porque usamos IA". A confiança vem de:
- **Testes** (25, incl. metamórficos) rodando na **CI**;
- **Critérios de aceitação** objetivos e verificados automaticamente (C1–C6);
- **Explicabilidade** — toda recomendação tem justificativa e alternativas;
- **Observabilidade** — dá para ver se o motor continua saudável em produção;
- **Governança** — toda execução e intervenção fica registrada e auditável;
- **Intervenção humana** — a decisão final é do Coordenador Geral (aceitar / rejeitar / alterar /
  reotimizar), e a alteração manual também é validada (não deixa estourar capacidade).
