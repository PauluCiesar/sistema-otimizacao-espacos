// Utilitarios puros de formatacao (testados em tests/format.test.js).

export function pct(n, casas = 0) {
  if (n == null || Number.isNaN(n)) return '-';
  return `${(n * 100).toFixed(casas)}%`;
}

export function num(n) {
  if (n == null || Number.isNaN(n)) return '-';
  return new Intl.NumberFormat('pt-BR').format(n);
}

export function corOcupacao(ocupacao) {
  if (ocupacao >= 0.85) return 'verde';
  if (ocupacao >= 0.6) return 'amarelo';
  if (ocupacao > 0) return 'vermelho';
  return 'cinza';
}

export function deltaTexto(antes, depois, melhorMenor = false) {
  const d = depois - antes;
  const melhorou = melhorMenor ? d <= 0 : d >= 0;
  const sinal = d > 0 ? '+' : '';
  return { texto: `${sinal}${Math.round(d * 100) / 100}`, melhorou };
}
