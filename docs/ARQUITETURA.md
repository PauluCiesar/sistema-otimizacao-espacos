# Arquitetura

```
┌──────────────┐        REST/JSON        ┌───────────────────────────────┐
│  React SPA   │ ─────────────────────►  │  Express API (factory)        │
│  (client/)   │ ◄─────────────────────  │  createApp({ store })         │
└──────────────┘                         └──────────────┬────────────────┘
   Dashboard, Predio, Setores,                          │
   Alocacao, Comparacao,                                ▼
   Explicabilidade, Excecoes,               ┌───────────────────────────┐
   Governanca, Monitoramento                │  store (em memoria +      │
                                            │  persistencia state.json) │
                                            └─────────────┬─────────────┘
                                                          │  dados()
                                                          ▼
                     ┌──────────────────────────────────────────────────┐
                     │  engine/  (allocation-engine-v1)                  │
                     │  requisitos → constraints(duras) → scoring(leves) │
                     │  → allocate (guloso + reparo 1-swap) → metrics    │
                     │  baseline (primeiro-encaixe) p/ comparacao        │
                     └──────────────────────────────────────────────────┘
                                                          │
                        governance.js · observability.js · criterios.js
```

## Dois níveis de decisão

- **Coordenador Geral** — administra as salas (`/api/salas`), disponibiliza recursos, executa a
  otimização global (`/api/alocacao/gerar`), analisa conflitos/exceções e **aprova, rejeita ou
  altera manualmente** (`/api/alocacao/aceitar|rejeitar|reatribuir`).
- **Coordenadores de Setor** — informam equipes, tamanhos, horários, requisitos, preferências e
  restrições (`/api/equipes`, `/api/restricoes`).

## Modelo de dados (entradas mínimas)

- **Sala**: `id, nome, andar, capacidade, tipo, recursos[], acessivel, disponivel, reservadaSetor`
- **Setor**: `id, nome, coordenador, totalFuncionarios`
- **Equipe**: `id, nome, setorId, pessoas, horario, tipoSalaDesejado, recursosNecessarios[],
  acessibilidadeObrigatoria, andarPreferido, prioridade(1–5), proximaDe[]`
- **Restrição** (tipada): `capacidade_minima, andar_permitido, acessibilidade_obrigatoria,
  equipamento_obrigatorio, proximidade, separacao_setores, sala_reservada, prioridade`

## Principais endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/predio` | salas + setores + equipes + restrições + resumo |
| POST | `/api/alocacao/gerar` | executa o motor, grava execução (governança), avalia critérios |
| GET | `/api/alocacao/atual` | proposta vigente (aprovada ou não) |
| POST | `/api/alocacao/aceitar` `/rejeitar` `/reatribuir` | intervenção humana (registrada) |
| GET | `/api/alocacao/comparar` | baseline × otimizado + indicadores |
| GET | `/api/dashboard` | indicadores executivos + mapa por andar |
| GET | `/api/criterios` | critérios de aceitação da proposta vigente |
| GET | `/api/governanca` `/governanca/:id` | histórico de execuções e intervenções |
| GET | `/api/observabilidade` | Monitoramento do Motor de Alocação |
| POST | `/api/reset` | volta ao cenário-semente |

## Governança (registro mínimo por execução)

`EXEC-0001 · data/hora · usuário · algoritmo (allocation-engine-v1) · equipes analisadas ·
salas analisadas · equipes alocadas · não alocadas · restrições violadas · ocupação prevista ·
duração · assinatura da entrada`. Responde: **quem executou, quando, com quais dados, qual
versão do mecanismo, qual resultado.**

## Observabilidade

Tempo da última/média otimização, nº de execuções, ocupação média, conflitos, equipes não
alocadas, intervenções manuais (e quantas após recomendação), erros.

## Decisões de projeto

- **Sem ML.** Heurística + restrições + busca local: rápido, determinístico e **explicável**.
- **Motor puro e sem estado** — facilita testes metamórficos e reprodutibilidade.
- **`createApp({ store })`** injeta o store → cada teste roda isolado, sem tocar disco.
- **Exceção nunca vira alocação inválida** — o indicador de sucesso não é "maquiado".
- **PRNG com semente** no seed → cenário estável para a banca e para a CI.
