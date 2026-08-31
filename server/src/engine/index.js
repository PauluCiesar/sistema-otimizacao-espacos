// Motor de alocacao - ponto de entrada.
// Reune requisitos efetivos, viabilidade (restricoes duras), pontuacao (restricoes leves),
// diagnostico de excecoes e calculo de metricas.

export { VERSAO_MOTOR } from './version.js';
export { gerarAlocacao } from './allocate.js';
export { alocacaoBaseline } from './baseline.js';
export { calcularMetricas } from './metrics.js';
export { requisitosEfetivos } from './requisitos.js';
