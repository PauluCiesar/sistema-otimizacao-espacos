import { VERSAO_MOTOR } from './version.js';
import { requisitosEfetivos } from './requisitos.js';
import { verificarViabilidade, setoresConflitantes } from './constraints.js';
import { pontuar } from './scoring.js';
import { calcularMetricas } from './metrics.js';

const agora = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

/**
 * Motor inteligente de alocacao (heuristica gulosa com pontuacao + programacao por restricoes).
 *
 * Estrategia:
 *  1. Consolida requisitos (atributos da equipe + restricoes cadastradas).
 *  2. Ordena equipes por prioridade (desc) e depois por tamanho (desc) -> equipes criticas primeiro.
 *  3. Para cada equipe, filtra salas VIAVEIS (restricoes duras) e pontua as leves.
 *  4. Escolhe a de maior score; se nenhuma for viavel, gera um diagnostico de excecao.
 *
 * @param {{salas:Array, setores:Array, equipes:Array, restricoes:Array}} dados
 * @param {{usuario?:string}} opts
 */
export function gerarAlocacao(dados, opts = {}) {
  const inicio = agora();
  const { salas = [], setores = [], equipes = [], restricoes = [] } = dados;
  const usuario = opts.usuario || 'coordenador-geral';

  const setorPorId = new Map(setores.map((s) => [s.id, s]));
  const paresConflito = setoresConflitantes(restricoes);
  const salaReservadaPara = new Map();
  for (const r of restricoes) if (r.tipo === 'sala_reservada') salaReservadaPara.set(r.salaId, r.setorId);

  const requisitos = equipes.map((e) => requisitosEfetivos(e, restricoes, setorPorId));
  const setorDaEquipe = new Map(requisitos.map((r) => [r.equipeId, r.setorId]));

  const ordem = [...requisitos].sort(
    (a, b) => b.prioridade - a.prioridade || b.pessoas - a.pessoas || a.equipeNome.localeCompare(b.equipeNome),
  );

  const salasLivres = new Map(salas.filter((s) => s.disponivel !== false).map((s) => [s.id, s]));
  const ocupacaoAndar = new Map(); // andar -> Set(setorId)
  const salaDaEquipe = new Map(); // equipeId -> sala
  const atribuicoes = [];
  const naoAlocadas = [];

  for (const req of ordem) {
    const candidatas = [];
    for (const sala of salasLivres.values()) {
      const viab = verificarViabilidade(req, sala, { ocupacaoAndar, paresConflito, salaReservadaPara });
      if (!viab.viavel) continue;
      const p = pontuar(req, sala, { salaDaEquipe, setorDaEquipe });
      candidatas.push({ sala, score: p.score, ocupacao: p.ocupacao, parcelas: p.parcelas, checks: viab.checks });
    }

    if (candidatas.length === 0) {
      naoAlocadas.push(diagnosticar(req, { salas, salasLivres, ocupacaoAndar, paresConflito, salaReservadaPara }));
      continue;
    }

    candidatas.sort((a, b) => b.score - a.score || a.sala.capacidade - b.sala.capacidade);
    const escolhida = candidatas[0];

    salasLivres.delete(escolhida.sala.id);
    if (!ocupacaoAndar.has(escolhida.sala.andar)) ocupacaoAndar.set(escolhida.sala.andar, new Set());
    ocupacaoAndar.get(escolhida.sala.andar).add(req.setorId);
    salaDaEquipe.set(req.equipeId, escolhida.sala);

    atribuicoes.push(montarAtribuicao(req, escolhida, candidatas));
  }

  // Passo de reparo (busca local 1-swap): tenta encaixar equipes que ficaram de fora
  // porque as salas compativeis foram tomadas por equipes anteriores. Move uma equipe
  // ja alocada para outra sala livre viavel, liberando a sala para a equipe sem lugar.
  repararAlocacao({
    requisitos, atribuicoes, naoAlocadas, salasLivres, salaDaEquipe,
    ocupacaoAndar, setorDaEquipe, paresConflito, salaReservadaPara, salas,
  });

  // Mantem a ordem original das equipes na saida (mais legivel para a UI).
  atribuicoes.sort((a, b) => a.equipeNome.localeCompare(b.equipeNome));

  const metricas = calcularMetricas({ atribuicoes, naoAlocadas, salas, equipes, setores, restricoes });
  const duracaoMs = Math.round((agora() - inicio) * 100) / 100;

  return {
    algoritmo: VERSAO_MOTOR,
    usuario,
    timestamp: new Date().toISOString(),
    equipesAnalisadas: equipes.length,
    salasAnalisadas: salas.length,
    atribuicoes,
    naoAlocadas,
    metricas,
    duracaoMs,
  };
}

function repararAlocacao(ctx) {
  const { requisitos, atribuicoes, naoAlocadas, salasLivres, salaDaEquipe, setorDaEquipe, paresConflito, salaReservadaPara, salas } = ctx;
  const reqPorId = new Map(requisitos.map((r) => [r.equipeId, r]));
  const salaPorId = new Map(salas.map((s) => [s.id, s]));

  const ocupacaoSem = (equipeId) => {
    const m = new Map();
    for (const a of atribuicoes) {
      if (a.equipeId === equipeId) continue;
      if (!m.has(a.andar)) m.set(a.andar, new Set());
      m.get(a.andar).add(a.setorId);
    }
    return m;
  };
  const viavel = (req, sala, semEquipeId) =>
    verificarViabilidade(req, sala, { ocupacaoAndar: ocupacaoSem(semEquipeId), paresConflito, salaReservadaPara }).viavel;

  for (const na of [...naoAlocadas]) {
    if (na.restricaoNaoAtendida !== 'disponibilidade') continue;
    const req = reqPorId.get(na.equipeId);
    if (!req) continue;

    let resolvido = false;
    for (let i = 0; i < atribuicoes.length && !resolvido; i++) {
      const ocupante = atribuicoes[i];
      const salaAlvo = salaPorId.get(ocupante.salaId);
      const reqOc = reqPorId.get(ocupante.equipeId);
      if (!salaAlvo || !reqOc) continue;
      if (!viavel(req, salaAlvo, ocupante.equipeId)) continue;

      for (const destino of salasLivres.values()) {
        if (destino.capacidade < salaAlvo.capacidade * 0.5) continue; // evita jogar equipe grande em sala minuscula
        if (!viavel(reqOc, destino, ocupante.equipeId)) continue;

        // aplica o swap
        salasLivres.delete(destino.id);
        const pOc = pontuar(reqOc, destino, { salaDaEquipe, setorDaEquipe });
        const movida = montarAtribuicao(reqOc, { sala: destino, score: pOc.score, ocupacao: pOc.ocupacao, parcelas: pOc.parcelas }, [{ sala: destino, ocupacao: pOc.ocupacao, score: pOc.score }]);
        movida.origem = 'motor-reparo';
        atribuicoes[i] = movida;
        salaDaEquipe.set(reqOc.equipeId, destino);

        const pNa = pontuar(req, salaAlvo, { salaDaEquipe, setorDaEquipe });
        const nova = montarAtribuicao(req, { sala: salaAlvo, score: pNa.score, ocupacao: pNa.ocupacao, parcelas: pNa.parcelas }, [{ sala: salaAlvo, ocupacao: pNa.ocupacao, score: pNa.score }]);
        nova.origem = 'motor-reparo';
        nova.explicacao.resumo = `[reparo por realocacao] ${nova.explicacao.resumo}`;
        atribuicoes.push(nova);
        salaDaEquipe.set(req.equipeId, salaAlvo);

        const idx = naoAlocadas.indexOf(na);
        if (idx >= 0) naoAlocadas.splice(idx, 1);
        resolvido = true;
        break;
      }
    }
  }
}

function montarAtribuicao(req, escolhida, candidatas) {
  const { sala } = escolhida;
  const ocupacao = escolhida.ocupacao;
  const recursosOk = (req.recursosNecessarios || []).every((r) => (sala.recursos || []).includes(r));
  const andarOk = !req.andaresPermitidos || req.andaresPermitidos.includes(sala.andar);

  const alternativas = candidatas
    .slice(0, 5)
    .map((c) => ({
      salaId: c.sala.id,
      salaNome: c.sala.nome,
      andar: c.sala.andar,
      capacidade: c.sala.capacidade,
      ocupacao: Math.round(c.ocupacao * 100) / 100,
      score: c.score,
      escolhida: c.sala.id === sala.id,
    }));

  return {
    equipeId: req.equipeId,
    equipeNome: req.equipeNome,
    setorId: req.setorId,
    setorNome: req.setorNome,
    pessoas: req.pessoas,
    prioridade: req.prioridade,
    recursosNecessarios: req.recursosNecessarios,
    acessibilidadeObrigatoria: req.acessibilidadeObrigatoria,
    andarPreferido: req.andarPreferido,
    salaId: sala.id,
    salaNome: sala.nome,
    andar: sala.andar,
    capacidade: sala.capacidade,
    tipoSala: sala.tipo,
    ocupacao: Math.round(ocupacao * 10000) / 10000,
    score: escolhida.score,
    origem: 'motor',
    explicacao: {
      capacidadeSala: sala.capacidade,
      pessoasEquipe: req.pessoas,
      ocupacaoPrevista: `${Math.round(ocupacao * 100)}%`,
      assentosOciosos: sala.capacidade - req.pessoas,
      recursosNecessariosAtendidos: recursosOk,
      restricaoAndarAtendida: andarOk,
      acessibilidadeAtendida: !req.acessibilidadeObrigatoria || sala.acessivel === true,
      andarPreferidoAtendido: req.andarPreferido == null ? null : req.andarPreferido === sala.andar,
      alternativasAvaliadas: candidatas.length,
      alternativasTop: alternativas,
      parcelasScore: escolhida.parcelas,
      resumo:
        `${sala.nome} recomendada para ${req.equipeNome}. ` +
        `Capacidade ${sala.capacidade} para ${req.pessoas} pessoas (ocupacao ${Math.round(ocupacao * 100)}%). ` +
        `Recursos necessarios atendidos: ${recursosOk ? 'sim' : 'nao'}. ` +
        `Restricao de andar atendida: ${andarOk ? 'sim' : 'nao'}. ` +
        `Apresentou o melhor equilibrio entre capacidade, localizacao e restricoes dentre ${candidatas.length} alternativas viaveis.`,
    },
  };
}

/**
 * Diagnostico de excecao: identifica a restricao que impede a alocacao e sugere encaminhamento.
 * Nao inventa alocacao invalida so para melhorar indicador.
 */
function diagnosticar(req, ctx) {
  const { salas, salasLivres, ocupacaoAndar, paresConflito, salaReservadaPara } = ctx;
  const todas = salas.filter((s) => s.disponivel !== false);

  const capacidadeMaxPredio = Math.max(0, ...todas.map((s) => s.capacidade));
  const semCapacidadeNoPredio = capacidadeMaxPredio < req.capacidadeMinima;

  // Quantas salas seriam viaveis se estivessem livres (ignora ocupacao atual)?
  let viaveisSeLivres = 0;
  const motivos = new Map();
  for (const sala of todas) {
    const viab = verificarViabilidade(req, sala, { ocupacaoAndar: new Map(), paresConflito, salaReservadaPara });
    if (viab.viavel) viaveisSeLivres += 1;
    else motivos.set(viab.motivoPrincipal, (motivos.get(viab.motivoPrincipal) || 0) + 1);
  }

  let restricaoNaoAtendida;
  let causa;
  let encaminhamento;

  if (semCapacidadeNoPredio) {
    restricaoNaoAtendida = 'capacidade';
    causa = `Equipe possui ${req.pessoas} pessoas; a maior sala do predio comporta ${capacidadeMaxPredio}.`;
    encaminhamento = 'Dividir a equipe em subgrupos, liberar sala especial de maior capacidade ou usar auditorio em horario alternado.';
  } else if (viaveisSeLivres > 0) {
    restricaoNaoAtendida = 'disponibilidade';
    causa = `Existem ${viaveisSeLivres} sala(s) compativel(is), mas todas ja foram ocupadas por equipes de maior prioridade/tamanho.`;
    encaminhamento = 'Disponibilizar mais salas para o setor, revisar prioridades ou reavaliar equipes de baixa ocupacao.';
  } else {
    const [chave] = [...motivos.entries()].sort((a, b) => b[1] - a[1])[0] || ['restricoes'];
    restricaoNaoAtendida = chave;
    causa = descricaoMotivo(chave, req);
    encaminhamento = encaminhamentoMotivo(chave);
  }

  return {
    equipeId: req.equipeId,
    equipeNome: req.equipeNome,
    setorId: req.setorId,
    setorNome: req.setorNome,
    pessoas: req.pessoas,
    prioridade: req.prioridade,
    nivel: 'ALERTA',
    restricaoNaoAtendida,
    causa,
    encaminhamento,
    salasCompativeisSeLivres: viaveisSeLivres,
    mensagem: `ALERTA - nao foi encontrada uma sala compativel para a equipe ${req.equipeNome} (${req.pessoas} pessoas).`,
  };
}

function descricaoMotivo(chave, req) {
  switch (chave) {
    case 'acessibilidade':
      return 'A equipe exige acessibilidade e nenhuma sala compativel e acessivel.';
    case 'recursos':
      return `Nenhuma sala possui todos os recursos exigidos: ${(req.recursosNecessarios || []).join(', ')}.`;
    case 'andar_permitido':
      return `As restricoes limitam a equipe aos andares ${(req.andaresPermitidos || []).join('/')}, sem sala compativel disponivel.`;
    case 'separacao_setores':
      return 'As regras de separacao de setores impedem alocar a equipe nos andares com salas compativeis.';
    case 'sala_reservada':
      return 'As salas compativeis estao reservadas para outros setores.';
    default:
      return 'A combinacao de restricoes cadastradas nao permite nenhuma sala compativel.';
  }
}

function encaminhamentoMotivo(chave) {
  switch (chave) {
    case 'acessibilidade':
      return 'Adaptar uma sala compativel para acessibilidade ou reservar sala acessivel para o setor.';
    case 'recursos':
      return 'Instalar os equipamentos exigidos em uma sala compativel ou flexibilizar o requisito.';
    case 'andar_permitido':
      return 'Rever a restricao de andar com o Coordenador de Setor.';
    case 'separacao_setores':
      return 'Rever a regra de separacao de setores ou liberar um novo andar.';
    case 'sala_reservada':
      return 'Rever as reservas de sala com o Coordenador Geral.';
    default:
      return 'Revisar as restricoes cadastradas junto aos coordenadores.';
  }
}
