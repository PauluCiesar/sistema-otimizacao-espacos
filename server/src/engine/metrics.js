// Calculo dos indicadores usados no dashboard, na tela de comparacao e nos criterios de aceitacao.

import { verificarViabilidade, setoresConflitantes } from './constraints.js';
import { requisitosEfetivos } from './requisitos.js';

/**
 * Reconta violacoes DURAS numa alocacao ja pronta (usada tanto para o motor
 * quanto para a estrategia inicial/baseline).
 */
export function contarViolacoes(atribuicoes, dados) {
  const { salas, setores, restricoes = [] } = dados;
  const setorPorId = new Map(setores.map((s) => [s.id, s]));
  const salaPorId = new Map(salas.map((s) => [s.id, s]));
  const paresConflito = setoresConflitantes(restricoes);
  const salaReservadaPara = new Map();
  for (const r of restricoes) if (r.tipo === 'sala_reservada') salaReservadaPara.set(r.salaId, r.setorId);

  const ocupacaoAndar = new Map();
  const detalhes = [];

  for (const a of atribuicoes) {
    const sala = salaPorId.get(a.salaId);
    if (!sala) {
      detalhes.push({ equipeId: a.equipeId, chave: 'sala_inexistente' });
      continue;
    }
    const eq = { id: a.equipeId, nome: a.equipeNome, setorId: a.setorId, pessoas: a.pessoas,
      recursosNecessarios: a.recursosNecessarios, acessibilidadeObrigatoria: a.acessibilidadeObrigatoria,
      andarPreferido: a.andarPreferido };
    const req = requisitosEfetivos(eq, restricoes, setorPorId);
    const { checks } = verificarViabilidade(req, sala, { ocupacaoAndar, paresConflito, salaReservadaPara });
    for (const c of checks) if (!c.ok) detalhes.push({ equipeId: a.equipeId, chave: c.chave, detalhe: c.detalhe });
    if (!ocupacaoAndar.has(sala.andar)) ocupacaoAndar.set(sala.andar, new Set());
    ocupacaoAndar.get(sala.andar).add(a.setorId);
  }

  // Salas usadas por mais de uma equipe = conflito de horario/ocupacao dupla.
  const usoSala = new Map();
  for (const a of atribuicoes) usoSala.set(a.salaId, (usoSala.get(a.salaId) || 0) + 1);
  for (const [salaId, n] of usoSala) if (n > 1) detalhes.push({ salaId, chave: 'sala_duplicada', detalhe: `${n} equipes na mesma sala` });

  return { total: detalhes.length, detalhes };
}

export function calcularMetricas({ atribuicoes, naoAlocadas, salas, equipes, setores, restricoes = [] }) {
  const disponiveis = salas.filter((s) => s.disponivel !== false);
  const capacidadeTotalPredio = disponiveis.reduce((t, s) => t + s.capacidade, 0);
  const totalFuncionarios = equipes.reduce((t, e) => t + e.pessoas, 0);

  const capacidadeUsada = atribuicoes.reduce((t, a) => t + a.capacidade, 0);
  const funcionariosAlocados = atribuicoes.reduce((t, a) => t + a.pessoas, 0);
  const funcionariosNaoAlocados = naoAlocadas.reduce((t, a) => t + a.pessoas, 0);

  const equipesAlocadas = atribuicoes.length;
  const equipesNaoAlocadas = naoAlocadas.length;
  const totalEquipes = equipesAlocadas + equipesNaoAlocadas;

  const ocupacaoMedia = capacidadeUsada > 0 ? funcionariosAlocados / capacidadeUsada : 0;
  const ocupacaoPredio = capacidadeTotalPredio > 0 ? funcionariosAlocados / capacidadeTotalPredio : 0;
  const assentosOciosos = capacidadeUsada - funcionariosAlocados;
  const salasSubutilizadas = atribuicoes.filter((a) => a.ocupacao < 0.5).length;
  const taxaAlocacao = totalEquipes > 0 ? equipesAlocadas / totalEquipes : 0;

  const viol = contarViolacoes(atribuicoes, { salas, setores, restricoes });

  // Ocupacao por andar (mapa simplificado dos 9 andares).
  const andares = [...new Set(salas.map((s) => s.andar))].sort((a, b) => a - b);
  const ocupacaoPorAndar = andares.map((andar) => {
    const salasAndar = disponiveis.filter((s) => s.andar === andar);
    const atrAndar = atribuicoes.filter((a) => a.andar === andar);
    const cap = salasAndar.reduce((t, s) => t + s.capacidade, 0);
    const pes = atrAndar.reduce((t, a) => t + a.pessoas, 0);
    return {
      andar,
      capacidade: cap,
      pessoas: pes,
      salasTotais: salasAndar.length,
      salasOcupadas: atrAndar.length,
      ocupacao: cap > 0 ? pes / cap : 0,
    };
  });

  // Movimentacao desnecessaria: andares distintos usados por cada setor alem do primeiro.
  const andaresPorSetor = new Map();
  for (const a of atribuicoes) {
    if (!andaresPorSetor.has(a.setorId)) andaresPorSetor.set(a.setorId, new Set());
    andaresPorSetor.get(a.setorId).add(a.andar);
  }
  let movimentacaoDesnecessaria = 0;
  for (const set of andaresPorSetor.values()) movimentacaoDesnecessaria += Math.max(0, set.size - 1);
  const setoresComEquipe = andaresPorSetor.size || 1;

  // Proximidade atendida.
  const salaEq = new Map(atribuicoes.map((a) => [a.equipeId, a]));
  const paresProx = [];
  for (const r of restricoes) if (r.tipo === 'proximidade') paresProx.push([r.equipeId, r.equipeIdAlvo]);
  for (const e of equipes) for (const alvo of e.proximaDe || []) paresProx.push([e.id, alvo]);
  let proxOk = 0;
  for (const [a, b] of paresProx) {
    const sa = salaEq.get(a);
    const sb = salaEq.get(b);
    if (sa && sb && Math.abs(sa.andar - sb.andar) <= 1) proxOk += 1;
  }
  const proximidadeAtendida = paresProx.length > 0 ? proxOk / paresProx.length : 1;

  const movNorm = movimentacaoDesnecessaria / setoresComEquipe;
  const penalViol = totalEquipes > 0 ? Math.min(1, viol.total / totalEquipes) : 0;
  const qualidadeGlobal =
    0.40 * taxaAlocacao +
    0.30 * ocupacaoMedia +
    0.20 * proximidadeAtendida +
    0.10 * (1 - Math.min(1, movNorm)) -
    0.5 * penalViol;

  return {
    capacidadeTotalPredio,
    totalFuncionarios,
    funcionariosAlocados,
    funcionariosNaoAlocados,
    equipesAlocadas,
    equipesNaoAlocadas,
    taxaAlocacao,
    salasDisponiveis: disponiveis.length,
    salasOcupadas: atribuicoes.length,
    salasLivres: disponiveis.length - atribuicoes.length,
    capacidadeUsada,
    ocupacaoMedia,
    ocupacaoPredio,
    assentosOciosos,
    salasSubutilizadas,
    restricoesVioladas: viol.total,
    violacoesDetalhe: viol.detalhes,
    movimentacaoDesnecessaria,
    proximidadeAtendida,
    qualidadeGlobal: Math.round(qualidadeGlobal * 10000) / 10000,
    ocupacaoPorAndar,
  };
}
