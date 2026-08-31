import { describe, it, expect } from 'vitest';
import { pct, num, corOcupacao, deltaTexto } from '../src/format.js';

describe('utilitarios de formatacao do painel', () => {
  it('pct formata fracao como porcentagem', () => {
    expect(pct(0.842, 0)).toBe('84%');
    expect(pct(null)).toBe('-');
  });

  it('num usa separador pt-BR', () => {
    expect(num(1420).replace(/ /g, ' ')).toMatch(/1[.,]420/);
  });

  it('corOcupacao classifica faixas', () => {
    expect(corOcupacao(0.9)).toBe('verde');
    expect(corOcupacao(0.7)).toBe('amarelo');
    expect(corOcupacao(0.3)).toBe('vermelho');
    expect(corOcupacao(0)).toBe('cinza');
  });

  it('deltaTexto indica melhora quando cai e melhorMenor=true', () => {
    expect(deltaTexto(1420, 580, true).melhorou).toBe(true);
    expect(deltaTexto(0.61, 0.84).melhorou).toBe(true);
  });
});
