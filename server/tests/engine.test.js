import { describe, it, expect } from 'vitest';
import { gerarAlocacao } from '../src/engine/index.js';
import { gerarPredio } from '../src/data/seed.js';

const dados = () => gerarPredio(42);

describe('motor de alocacao - comportamento basico', () => {
  it('nao coloca nenhuma equipe numa sala menor que ela', () => {
    const r = gerarAlocacao(dados());
    for (const a of r.atribuicoes) {
      expect(a.pessoas).toBeLessThanOrEqual(a.capacidade);
    }
  });

  it('nao usa a mesma sala para duas equipes', () => {
    const r = gerarAlocacao(dados());
    const salas = r.atribuicoes.map((a) => a.salaId);
    expect(new Set(salas).size).toBe(salas.length);
  });

  it('produz zero violacoes de restricoes duras', () => {
    const r = gerarAlocacao(dados());
    expect(r.metricas.restricoesVioladas).toBe(0);
  });

  it('gera justificativa para 100% das recomendacoes', () => {
    const r = gerarAlocacao(dados());
    expect(r.atribuicoes.every((a) => a.explicacao && a.explicacao.resumo)).toBe(true);
  });

  it('registra causa e encaminhamento para toda equipe nao alocada', () => {
    const r = gerarAlocacao(dados());
    for (const n of r.naoAlocadas) {
      expect(n.causa).toBeTruthy();
      expect(n.encaminhamento).toBeTruthy();
    }
  });

  it('detecta a equipe maior que qualquer sala do predio como excecao', () => {
    const r = gerarAlocacao(dados());
    const mega = r.naoAlocadas.find((n) => n.equipeId === 'ope-mega');
    expect(mega).toBeDefined();
    expect(mega.restricaoNaoAtendida).toBe('capacidade');
  });

  it('respeita a restricao de andar permitido (fin-1 nos andares 3 ou 4)', () => {
    const r = gerarAlocacao(dados());
    const fin = r.atribuicoes.find((a) => a.equipeId === 'fin-1');
    if (fin) expect([3, 4]).toContain(fin.andar);
  });

  it('respeita a acessibilidade obrigatoria (rh-1)', () => {
    const d = dados();
    const r = gerarAlocacao(d);
    const rh = r.atribuicoes.find((a) => a.equipeId === 'rh-1');
    if (rh) {
      const sala = d.salas.find((s) => s.id === rh.salaId);
      expect(sala.acessivel).toBe(true);
    }
  });

  it('gera a recomendacao dentro do limite de tempo (5s)', () => {
    const r = gerarAlocacao(dados());
    expect(r.duracaoMs).toBeLessThan(5000);
  });
});
