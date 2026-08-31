import { describe, it, expect } from 'vitest';
import { gerarAlocacao, alocacaoBaseline } from '../src/engine/index.js';
import { avaliarCriterios } from '../src/criterios.js';
import { gerarPredio } from '../src/data/seed.js';

describe('criterios de aceitacao', () => {
  const dados = gerarPredio(42);
  const resultado = gerarAlocacao(dados);
  const baseline = alocacaoBaseline(dados);
  const { aceitavel, criterios } = avaliarCriterios(resultado, baseline);

  it('a proposta do motor e considerada aceitavel', () => {
    expect(aceitavel).toBe(true);
  });

  it('C1 capacidade / C2 restricoes / C3 explicabilidade / C4 excecoes passam', () => {
    for (const id of ['C1', 'C2', 'C3', 'C4']) {
      expect(criterios.find((c) => c.id === id).ok, id).toBe(true);
    }
  });

  it('C5: a otimizacao reduz a ociosidade frente a estrategia inicial', () => {
    expect(criterios.find((c) => c.id === 'C5').ok).toBe(true);
    expect(resultado.metricas.ocupacaoMedia).toBeGreaterThanOrEqual(baseline.metricas.ocupacaoMedia);
  });

  it('o motor produz menos (ou igual) violacoes que a estrategia inicial', () => {
    expect(resultado.metricas.restricoesVioladas).toBeLessThanOrEqual(baseline.metricas.restricoesVioladas);
  });
});
