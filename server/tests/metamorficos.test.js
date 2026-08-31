// Testes metamorficos: como nao conhecemos a solucao otima, verificamos RELACOES
// esperadas entre a saida de duas execucoes relacionadas (relacoes metamorficas).

import { describe, it, expect } from 'vitest';
import { gerarAlocacao, requisitosEfetivos } from '../src/engine/index.js';
import { verificarViabilidade } from '../src/engine/constraints.js';
import { gerarPredio } from '../src/data/seed.js';

const base = () => gerarPredio(42);
const clone = (o) => JSON.parse(JSON.stringify(o));

describe('testes metamorficos do motor de recomendacao', () => {
  // MR1 - Capacidade: propriedade invariante.
  it('MR1: nenhuma recomendacao valida coloca mais pessoas que a capacidade da sala', () => {
    const d = base();
    // aperta a capacidade de todas as salas para 30
    d.salas = d.salas.map((s) => ({ ...s, capacidade: 30 }));
    const r = gerarAlocacao(d);
    for (const a of r.atribuicoes) expect(a.pessoas).toBeLessThanOrEqual(30);
  });

  // MR2 - Expansao da capacidade: adicionar uma sala nao pode reduzir o numero de equipes alocadas.
  it('MR2: adicionar uma nova sala nao diminui a quantidade de equipes alocadas', () => {
    const d1 = base();
    const antes = gerarAlocacao(d1).metricas.equipesAlocadas;

    const d2 = clone(d1);
    d2.salas.push({
      id: 'S-EXTRA', nome: 'Sala Extra', andar: 5, tipo: 'colaborativo',
      capacidade: 200, recursos: ['projetor', 'monitores', 'lousa', 'computadores', 'videoconferencia', 'equipamentos_especiais', 'bancadas'],
      acessivel: true, disponivel: true, reservadaSetor: null,
    });
    const depois = gerarAlocacao(d2).metricas.equipesAlocadas;

    expect(depois).toBeGreaterThanOrEqual(antes);
  });

  // MR3 - Remocao de restricao: o espaco de solucoes so pode aumentar.
  // Heuristicas gulosas nao garantem monotonicidade GLOBAL estrita, entao:
  //  (a) verificamos estritamente que o conjunto de salas VIAVEIS por equipe cresce;
  //  (b) toleramos no maximo 1 equipe a menos no total alocado (efeito de ordem do guloso).
  it('MR3: remover uma restricao amplia o espaco de solucoes viaveis', () => {
    const d1 = base();
    const d2 = clone(d1);
    d2.restricoes = d2.restricoes.filter((r) => r.tipo !== 'andar_permitido' && r.tipo !== 'separacao_setores');

    // (a) monotonicidade estrita da viabilidade por equipe
    const setorPorId = new Map(d1.setores.map((s) => [s.id, s]));
    for (const e of d1.equipes) {
      const r1 = requisitosEfetivos(e, d1.restricoes, setorPorId);
      const r2 = requisitosEfetivos(e, d2.restricoes, setorPorId);
      const viaveis = (req) =>
        d1.salas.filter(
          (s) => verificarViabilidade(req, s, { ocupacaoAndar: new Map(), paresConflito: [], salaReservadaPara: new Map() }).viavel,
        ).length;
      expect(viaveis(r2)).toBeGreaterThanOrEqual(viaveis(r1));
    }

    // (b) total alocado nao piora de forma relevante
    const comRestricao = gerarAlocacao(d1).metricas.equipesAlocadas;
    const semRestricao = gerarAlocacao(d2).metricas.equipesAlocadas;
    expect(semRestricao).toBeGreaterThanOrEqual(comRestricao - 1);
  });

  // MR4 - Equipes equivalentes: renomear equipes (mudanca irrelevante) nao muda a qualidade global.
  it('MR4: renomear equipes nao altera significativamente a qualidade global da solucao', () => {
    const d1 = base();
    const q1 = gerarAlocacao(d1).metricas.qualidadeGlobal;

    const d2 = clone(d1);
    d2.equipes = d2.equipes.map((e) => ({ ...e, nome: `${e.nome} (unidade ${e.id})` }));
    const q2 = gerarAlocacao(d2).metricas.qualidadeGlobal;

    expect(Math.abs(q2 - q1)).toBeLessThan(0.02);
  });

  // MR5 - Monotonicidade da prioridade: subir a prioridade de uma equipe nao pode
  // fazer com que ela deixe de ser alocada (se antes ela era alocada).
  it('MR5: aumentar a prioridade de uma equipe ja alocada nao a remove da solucao', () => {
    const d1 = base();
    const r1 = gerarAlocacao(d1);
    const alocada = r1.atribuicoes.find((a) => a.prioridade < 5);
    expect(alocada).toBeDefined();

    const d2 = clone(d1);
    d2.equipes = d2.equipes.map((e) => (e.id === alocada.equipeId ? { ...e, prioridade: 5 } : e));
    const r2 = gerarAlocacao(d2);

    expect(r2.atribuicoes.some((a) => a.equipeId === alocada.equipeId)).toBe(true);
  });

  // MR6 - Determinismo: mesma entrada => mesma saida.
  it('MR6: a mesma entrada produz a mesma alocacao (determinismo)', () => {
    const a = gerarAlocacao(base()).atribuicoes.map((x) => `${x.equipeId}->${x.salaId}`);
    const b = gerarAlocacao(base()).atribuicoes.map((x) => `${x.equipeId}->${x.salaId}`);
    expect(a).toEqual(b);
  });
});
