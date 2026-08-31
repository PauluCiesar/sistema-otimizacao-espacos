// Criterios de aceitacao objetivos: uma recomendacao so e considerada aceitavel
// se TODOS os criterios obrigatorios passarem. Ver docs/CRITERIOS_DE_ACEITACAO.md.

export const LIMITE_TEMPO_MS = 5000;

export function avaliarCriterios(resultado, baseline) {
  const m = resultado.metricas;
  const criterios = [];
  const add = (id, nome, ok, detalhe, obrigatorio = true) => criterios.push({ id, nome, ok, detalhe, obrigatorio });

  // C1 - capacidade
  const acimaCap = resultado.atribuicoes.filter((a) => a.pessoas > a.capacidade);
  add('C1', 'Nenhuma sala recebe mais pessoas que sua capacidade', acimaCap.length === 0,
    acimaCap.length ? `${acimaCap.length} sala(s) acima da capacidade` : 'ok');

  // C2 - restricoes obrigatorias
  add('C2', 'Nenhuma restricao obrigatoria e ignorada', m.restricoesVioladas === 0,
    `${m.restricoesVioladas} violacao(oes)`);

  // C3 - explicabilidade
  const semJustificativa = resultado.atribuicoes.filter((a) => !a.explicacao || !a.explicacao.resumo);
  add('C3', '100% das recomendacoes possuem justificativa', semJustificativa.length === 0,
    semJustificativa.length ? `${semJustificativa.length} sem justificativa` : `${resultado.atribuicoes.length}/${resultado.atribuicoes.length} com justificativa`);

  // C4 - motivo das nao alocadas
  const semMotivo = resultado.naoAlocadas.filter((n) => !n.causa || !n.encaminhamento);
  add('C4', 'Toda equipe nao alocada tem motivo e encaminhamento registrados', semMotivo.length === 0,
    semMotivo.length ? `${semMotivo.length} sem motivo` : `${resultado.naoAlocadas.length} equipe(s) nao alocada(s), todas justificadas`);

  // C5 - reducao de ociosidade em relacao a estrategia inicial
  let okC5 = true;
  let detC5 = 'sem baseline para comparar';
  if (baseline) {
    const antes = baseline.metricas;
    okC5 = m.ocupacaoMedia >= antes.ocupacaoMedia || m.assentosOciosos <= antes.assentosOciosos;
    detC5 = `ocupacao ${pct(antes.ocupacaoMedia)} -> ${pct(m.ocupacaoMedia)}, assentos ociosos ${antes.assentosOciosos} -> ${m.assentosOciosos}`;
  }
  add('C5', 'A otimizacao reduz a ociosidade em relacao a estrategia inicial', okC5, detC5);

  // C6 - tempo
  add('C6', `Recomendacao gerada em menos de ${LIMITE_TEMPO_MS} ms`, (resultado.duracaoMs ?? 0) < LIMITE_TEMPO_MS,
    `${resultado.duracaoMs} ms`);

  const obrigatoriosOk = criterios.filter((c) => c.obrigatorio).every((c) => c.ok);
  return { aceitavel: obrigatoriosOk, criterios };
}

const pct = (n) => `${Math.round(n * 100)}%`;
