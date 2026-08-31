# Sistema Inteligente de Gestao e Otimizacao de Espacos Corporativos

Protótipo funcional (MVP) para o desafio de **Qualidade e Testes de Sistemas Baseados em IA — ISTQB CT-AI**.

Recebe informações sobre **salas, setores, equipes e restrições** e produz automaticamente uma
**proposta otimizada de distribuição** dos espaços de um prédio corporativo de 9 andares
(~7.000 funcionários), com **explicabilidade, observabilidade, governança, tratamento de exceções
e intervenção humana**.

> O objetivo do projeto não é "achar qualquer sala livre", e sim **encontrar a melhor combinação
> possível entre demanda e capacidade** — e, principalmente, permitir **responder se aquela
> recomendação é boa, confiável, rastreável e segura** para uma decisão corporativa.

---

## 1. Stack

| Camada    | Tecnologia |
|-----------|------------|
| Back-end  | Node.js + Express (API REST), motor de alocação em JS puro |
| Front-end | React + Vite |
| Testes    | Vitest + Supertest (motor, API e utilitários do painel) |
| CI/CD     | GitHub Actions (`npm ci` → `build` → `npm test`) |

Monorepo com **npm workspaces**: [`server/`](server) e [`client/`](client).

---

## 2. Como executar

Pré-requisitos: **Node 20.19+ ou 22+** (exigência do Vite 7).

```bash
npm install          # instala server + client
npm run dev          # sobe API (http://localhost:3001) e front (http://localhost:5173)
```

Somente a API:

```bash
npm start            # http://localhost:3001
```

Build de produção do front + testes (o que a CI roda):

```bash
npm run build
npm test
```

O estado fica em memória e é persistido em `server/data/state.json` (ignorado pelo git).
Use o botão **"Reiniciar cenário"** na interface ou `POST /api/reset` para voltar ao cenário inicial.

---

## 3. Roteiro de demonstração (10 etapas)

1. **Dashboard executivo** — ocupação total, por andar (mapa simplificado), capacidade, salas livres/ocupadas, restrições violadas.
2. O mapa dos **9 andares** aparece no próprio dashboard.
3. **Setores, equipes e restrições** — um Coordenador de Setor altera a quantidade de funcionários de uma equipe (campo editável na tabela).
4. Ainda nessa tela, cadastre **restrições** (capacidade mínima, andar permitido, acessibilidade, equipamento, proximidade, separação de setores, sala reservada).
5. **Gerar alocação** → botão **`GERAR ALOCAÇÃO OTIMIZADA`**.
6. O sistema mostra a **distribuição proposta** (equipe → sala, capacidade, andar, ocupação) + painel de **critérios de aceitação**.
7. **Explicabilidade** — selecione uma recomendação e veja capacidade, ocupação prevista, recursos atendidos, restrição de andar, alternativas avaliadas e a decomposição do score.
8. Volte ao **Dashboard** — os indicadores refletem a nova configuração. **Comparação antes/depois** mostra o ganho.
9. **Exceções** — equipes que não puderam ser resolvidas, com equipe afetada, restrição, causa e encaminhamento.
10. **Governança** (histórico de execuções + intervenções) e **Monitoramento do motor** (observabilidade); a CI roda em cada push.

---

## 4. O que significa uma "boa alocação" (função de otimização)

O motor combina **restrições duras** (viabilidade) e **restrições leves** (pontuação).

**Restrições duras** — se qualquer uma falha, a sala é inviável para a equipe:
capacidade ≥ pessoas (e ≥ capacidade mínima), sala disponível, sala reservada respeitada,
acessibilidade, recursos/equipamentos obrigatórios, andar permitido, separação de setores no andar.

**Pontuação (restrições leves)** — escolhe, entre as salas viáveis, a de melhor equilíbrio:

```
score = 0.55·ocupação − 0.20·subutilização + 0.12·andarPreferido
      + 0.06·tipoDeSala + 0.15·proximidade + 0.05·agrupamentoDoSetor
```

Isso **maximiza** ocupação, atendimento de restrições e proximidade entre equipes relacionadas
e **minimiza** assentos ociosos, salas subutilizadas, violações e movimentação entre andares.
Exemplo: uma equipe de 12 pessoas **não** ocupa uma sala de 80 se existe uma de 15.

### Algoritmo (`allocation-engine-v1`)

1. Consolida requisitos (atributos da equipe + restrições cadastradas).
2. Ordena equipes por **prioridade** (desc) e **tamanho** (desc).
3. Heurística gulosa: para cada equipe, filtra salas viáveis e escolhe a de maior score.
4. **Passo de reparo (busca local 1-swap):** tenta encaixar equipes que ficaram de fora movendo
   uma equipe já alocada para outra sala livre viável.
5. Equipes sem sala → **diagnóstico de exceção** (nunca uma alocação inválida para inflar indicador).

Não é ML — são heurísticas + programação por restrições + busca local. O importante é existir
uma **decisão automática justificável**.

---

## 5. Critérios de aceitação

Definidos em [`docs/CRITERIOS_DE_ACEITACAO.md`](docs/CRITERIOS_DE_ACEITACAO.md) e verificados
automaticamente (`GET /api/criterios` e em testes):

| # | Critério |
|---|----------|
| C1 | Nenhuma sala recebe mais pessoas que sua capacidade |
| C2 | Nenhuma restrição obrigatória é ignorada (0 violações) |
| C3 | 100% das recomendações possuem justificativa |
| C4 | Toda equipe não alocada tem causa e encaminhamento registrados |
| C5 | A otimização reduz a ociosidade frente à estratégia inicial |
| C6 | Recomendação gerada em menos de 5.000 ms |

---

## 6. Testes (incl. metamórficos)

```bash
npm test
```

Como não conhecemos a solução ótima de antemão, o motor é testado por **relações metamórficas**
(ver [`docs/TESTES.md`](docs/TESTES.md)):

- **MR1 – Capacidade:** nenhuma recomendação coloca mais pessoas que a capacidade da sala.
- **MR2 – Expansão de capacidade:** adicionar uma sala não reduz o número de equipes alocadas.
- **MR3 – Remoção de restrição:** remover uma restrição amplia o espaço de soluções viáveis.
- **MR4 – Equipes equivalentes:** renomear equipes não altera a qualidade global.
- **MR5 – Monotonicidade da prioridade:** aumentar a prioridade de uma equipe já alocada não a remove.
- **MR6 – Determinismo:** mesma entrada ⇒ mesma saída.

Total: **25 testes** (motor, critérios, API e painel).

---

## 7. Estrutura

```
server/
  src/
    engine/         motor: requisitos, constraints (duras), scoring (leves),
                    allocate (guloso + reparo), baseline, metrics, version
    app.js          API Express (factory testável)
    store.js        estado em memória + persistência JSON
    governance.js   registro de execuções / intervenções / erros
    observability.js "Monitoramento do Motor de Alocação"
    criterios.js    avaliação dos critérios de aceitação
    data/seed.js    cenário fictício determinístico (PRNG com semente)
  tests/            engine / metamorficos / criterios / api
client/
  src/
    pages/          Dashboard, Predio, Setores, Alocacao, Comparacao,
                    Explicabilidade, Excecoes, Governanca, Monitoramento
    api.js  ui.jsx  format.js
.github/workflows/ci.yml
docs/               ARQUITETURA · CRITERIOS_DE_ACEITACAO · TESTES · EVIDENCIAS
```

Mais detalhes de arquitetura e das respostas às 5 perguntas da banca em
[`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) e [`docs/EVIDENCIAS.md`](docs/EVIDENCIAS.md).

---

## 8. Uso de IA no desenvolvimento

O código foi construído com apoio de assistente de IA (geração de componentes, API, dados
fictícios, testes e pipeline). As decisões de arquitetura, a função de otimização, os critérios
de aceitação e as relações metamórficas foram definidos e revisados pela equipe — o uso de IA
**não elimina a responsabilidade sobre o código gerado**.
