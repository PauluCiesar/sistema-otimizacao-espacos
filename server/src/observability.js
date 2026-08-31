// Observabilidade: "Monitoramento do Motor de Alocacao".
// Indicadores agregados de saude do mecanismo de recomendacao em producao.

export function snapshotObservabilidade(store) {
  const s = store.get();
  const execs = s.execucoes;
  const ultima = execs[0] || null;

  const nExec = execs.length;
  const media = (sel) => (nExec ? execs.reduce((t, e) => t + sel(e), 0) / nExec : 0);

  const intervencoesPosRecomendacao = s.intervencoes.filter((i) => i.tipo === 'reatribuicao-manual' || i.tipo === 'rejeicao').length;

  return {
    tempoUltimaOtimizacaoMs: ultima?.duracaoMs ?? null,
    tempoMedioOtimizacaoMs: Math.round(media((e) => e.duracaoMs || 0) * 100) / 100,
    numeroDeExecucoes: nExec,
    ocupacaoMediaPredio: Math.round(media((e) => e.ocupacaoPredio || 0) * 100) / 100,
    ocupacaoMediaSalas: Math.round(media((e) => e.ocupacaoPrevista || 0) * 100) / 100,
    conflitosUltimaExecucao: ultima?.restricoesVioladas ?? null,
    equipesNaoAlocadasUltimaExecucao: ultima?.equipesNaoAlocadas ?? null,
    taxaAlocacaoUltimaExecucao: ultima
      ? Math.round((ultima.equipesAlocadas / Math.max(1, ultima.equipesAlocadas + ultima.equipesNaoAlocadas)) * 100) / 100
      : null,
    intervencoesManuais: s.intervencoes.length,
    intervencoesPosRecomendacao,
    erros: s.erros.length,
    ultimosErros: s.erros.slice(0, 5),
    atualizadoEm: new Date().toISOString(),
  };
}
