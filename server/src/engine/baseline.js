import { calcularMetricas } from './metrics.js';

/**
 * Estrategia inicial (situacao "antes"): distribuicao manual simplificada.
 * Primeiro-encaixe na ordem de cadastro das equipes: pega a primeira sala livre
 * com capacidade fisica suficiente, IGNORANDO restricoes leves e a maioria das
 * restricoes duras (acessibilidade, recursos, andar, separacao, reserva).
 * Serve de linha de base para a tela de comparacao.
 */
export function alocacaoBaseline(dados) {
  const { salas = [], setores = [], equipes = [], restricoes = [] } = dados;
  const setorPorId = new Map(setores.map((s) => [s.id, s]));
  const livres = salas.filter((s) => s.disponivel !== false).sort((a, b) => a.andar - b.andar || a.capacidade - b.capacidade);
  const usadas = new Set();

  const atribuicoes = [];
  const naoAlocadas = [];

  for (const e of equipes) {
    const sala = livres.find((s) => !usadas.has(s.id) && s.capacidade >= e.pessoas);
    if (!sala) {
      naoAlocadas.push({
        equipeId: e.id,
        equipeNome: e.nome,
        setorId: e.setorId,
        setorNome: setorPorId.get(e.setorId)?.nome || e.setor,
        pessoas: e.pessoas,
        nivel: 'ALERTA',
        restricaoNaoAtendida: 'capacidade',
        causa: 'Nenhuma sala livre com capacidade fisica suficiente na estrategia inicial.',
        encaminhamento: 'Executar a otimizacao global.',
      });
      continue;
    }
    usadas.add(sala.id);
    atribuicoes.push({
      equipeId: e.id,
      equipeNome: e.nome,
      setorId: e.setorId,
      setorNome: setorPorId.get(e.setorId)?.nome || e.setor,
      pessoas: e.pessoas,
      prioridade: e.prioridade ?? 3,
      recursosNecessarios: e.recursosNecessarios || [],
      acessibilidadeObrigatoria: !!e.acessibilidadeObrigatoria,
      andarPreferido: e.andarPreferido ?? null,
      salaId: sala.id,
      salaNome: sala.nome,
      andar: sala.andar,
      capacidade: sala.capacidade,
      tipoSala: sala.tipo,
      ocupacao: sala.capacidade > 0 ? e.pessoas / sala.capacidade : 0,
      origem: 'baseline',
    });
  }

  const metricas = calcularMetricas({ atribuicoes, naoAlocadas, salas, equipes, setores, restricoes });
  return { estrategia: 'primeiro-encaixe', atribuicoes, naoAlocadas, metricas };
}
