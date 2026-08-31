// Governanca: toda execucao do motor produz um registro minimo, permitindo responder
// depois: quem executou, quando, com quais dados, qual versao do mecanismo e qual resultado.

export function registrarExecucao(store, resultado, { usuario = 'coordenador-geral', origem = 'gerar-alocacao' } = {}) {
  const numero = store.proximaSeqExecucao();
  const m = resultado.metricas;
  const registro = {
    numero,
    id: `EXEC-${String(numero).padStart(4, '0')}`,
    dataHora: resultado.timestamp || new Date().toISOString(),
    usuario,
    origem,
    algoritmo: resultado.algoritmo,
    equipesAnalisadas: resultado.equipesAnalisadas,
    salasAnalisadas: resultado.salasAnalisadas,
    equipesAlocadas: m.equipesAlocadas,
    equipesNaoAlocadas: m.equipesNaoAlocadas,
    restricoesVioladas: m.restricoesVioladas,
    ocupacaoPrevista: Math.round(m.ocupacaoMedia * 100) / 100,
    ocupacaoPredio: Math.round(m.ocupacaoPredio * 100) / 100,
    qualidadeGlobal: m.qualidadeGlobal,
    duracaoMs: resultado.duracaoMs,
    // hash simples dos dados de entrada para rastreabilidade
    assinaturaEntrada: assinatura(resultado),
  };
  store.update((s) => {
    s.execucoes.unshift(registro);
    if (s.execucoes.length > 200) s.execucoes.pop();
  });
  return registro;
}

export function registrarIntervencao(store, intervencao) {
  const registro = {
    id: `INT-${Date.now()}`,
    dataHora: new Date().toISOString(),
    ...intervencao,
  };
  store.update((s) => s.intervencoes.unshift(registro));
  return registro;
}

export function registrarErro(store, contexto, erro) {
  const registro = {
    id: `ERR-${Date.now()}`,
    dataHora: new Date().toISOString(),
    contexto,
    mensagem: erro?.message || String(erro),
  };
  store.update((s) => s.erros.unshift(registro));
  return registro;
}

function assinatura(resultado) {
  const txt = `${resultado.equipesAnalisadas}:${resultado.salasAnalisadas}:${resultado.atribuicoes.length}:${resultado.naoAlocadas.length}`;
  let h = 0;
  for (let i = 0; i < txt.length; i++) h = (Math.imul(31, h) + txt.charCodeAt(i)) | 0;
  return `sig_${(h >>> 0).toString(16)}`;
}
