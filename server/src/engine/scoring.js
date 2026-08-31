// Restricoes LEVES: funcao de pontuacao que escolhe, entre as salas viaveis,
// a de melhor equilibrio entre ocupacao, localizacao e agrupamento.
// Score alto = melhor. Todas as parcelas ficam aproximadamente em [0, 1].

export const PESOS = {
  ocupacao: 0.55, // recompensa preencher a sala
  subutilizacao: 0.20, // penaliza assentos ociosos (quanto menor a ocupacao, maior a punicao)
  andarPreferido: 0.12,
  tipoSala: 0.06,
  proximidade: 0.15,
  agrupamentoSetor: 0.05,
};

/**
 * @returns {{score:number, parcelas:object}}
 */
export function pontuar(req, sala, ctx) {
  const { salaDaEquipe } = ctx;
  const ocupacao = sala.capacidade > 0 ? req.pessoas / sala.capacidade : 0;

  const pOcupacao = ocupacao; // 0..1
  const pSubutil = 1 - ocupacao; // penalidade

  const pAndarPref = req.andarPreferido != null && req.andarPreferido === sala.andar ? 1 : 0;
  const pTipo = req.tipoSalaDesejado && req.tipoSalaDesejado === sala.tipo ? 1 : 0;

  // Proximidade: equipes relacionadas ja alocadas.
  let pProx = 0;
  let relacionadas = 0;
  for (const alvoId of req.proximaDe) {
    const salaAlvo = salaDaEquipe.get(alvoId);
    if (!salaAlvo) continue;
    relacionadas += 1;
    const dist = Math.abs(salaAlvo.andar - sala.andar);
    if (dist === 0) pProx += 1;
    else if (dist === 1) pProx += 0.6;
    else if (dist === 2) pProx += 0.3;
  }
  if (relacionadas > 0) pProx = pProx / relacionadas;

  // Agrupamento do setor: manter equipes do mesmo setor no mesmo andar / andar vizinho.
  let pGrupo = 0;
  let doSetor = 0;
  let melhorDist = Infinity;
  for (const [eqId, s] of salaDaEquipe) {
    if (eqId === req.equipeId) continue;
    if (ctx.setorDaEquipe?.get(eqId) === req.setorId) {
      doSetor += 1;
      melhorDist = Math.min(melhorDist, Math.abs(s.andar - sala.andar));
    }
  }
  if (doSetor > 0) pGrupo = melhorDist === 0 ? 1 : melhorDist === 1 ? 0.5 : 0.1;

  const score =
    PESOS.ocupacao * pOcupacao -
    PESOS.subutilizacao * pSubutil +
    PESOS.andarPreferido * pAndarPref +
    PESOS.tipoSala * pTipo +
    PESOS.proximidade * pProx +
    PESOS.agrupamentoSetor * pGrupo;

  return {
    score: Math.round(score * 10000) / 10000,
    ocupacao,
    parcelas: {
      ocupacao: r(PESOS.ocupacao * pOcupacao),
      subutilizacao: r(-PESOS.subutilizacao * pSubutil),
      andarPreferido: r(PESOS.andarPreferido * pAndarPref),
      tipoSala: r(PESOS.tipoSala * pTipo),
      proximidade: r(PESOS.proximidade * pProx),
      agrupamentoSetor: r(PESOS.agrupamentoSetor * pGrupo),
    },
  };
}

const r = (n) => Math.round(n * 10000) / 10000;
