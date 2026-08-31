import express from 'express';
import cors from 'cors';
import { createStore } from './store.js';
import { gerarAlocacao, alocacaoBaseline } from './engine/index.js';
import { VERSAO_MOTOR } from './engine/version.js';
import { registrarExecucao, registrarIntervencao, registrarErro } from './governance.js';
import { snapshotObservabilidade } from './observability.js';
import { avaliarCriterios } from './criterios.js';

export function createApp(options = {}) {
  const store = options.store || createStore({ persist: options.persist ?? false, seed: options.seed });
  const app = express();
  app.use(cors());
  app.use(express.json());

  const uid = () => Math.random().toString(36).slice(2, 9);
  const wrap = (fn) => (req, res) => {
    try {
      fn(req, res);
    } catch (err) {
      registrarErro(store, `${req.method} ${req.path}`, err);
      res.status(500).json({ erro: err.message });
    }
  };

  // ---- Info / saude ------------------------------------------------------
  app.get('/api/health', (_req, res) => res.json({ ok: true, motor: VERSAO_MOTOR, hora: new Date().toISOString() }));

  app.get('/api/predio', wrap((_req, res) => {
    const s = store.get();
    res.json({
      salas: s.salas,
      setores: s.setores,
      equipes: s.equipes,
      restricoes: s.restricoes,
      resumo: {
        andares: [...new Set(s.salas.map((x) => x.andar))].length,
        salas: s.salas.length,
        setores: s.setores.length,
        equipes: s.equipes.length,
        funcionarios: s.setores.reduce((t, x) => t + x.totalFuncionarios, 0),
        capacidadeTotal: s.salas.filter((x) => x.disponivel !== false).reduce((t, x) => t + x.capacidade, 0),
      },
    });
  }));

  // ---- Salas (Coordenador Geral) --------------------------------------
  app.get('/api/salas', wrap((_req, res) => res.json(store.get().salas)));
  app.post('/api/salas', wrap((req, res) => {
    const nova = normalizarSala(req.body, uid);
    store.update((s) => s.salas.push(nova));
    res.status(201).json(nova);
  }));
  app.put('/api/salas/:id', wrap((req, res) => {
    let atual;
    store.update((s) => {
      const i = s.salas.findIndex((x) => x.id === req.params.id);
      if (i < 0) return;
      s.salas[i] = { ...s.salas[i], ...req.body, id: s.salas[i].id };
      atual = s.salas[i];
    });
    atual ? res.json(atual) : res.status(404).json({ erro: 'sala nao encontrada' });
  }));
  app.delete('/api/salas/:id', wrap((req, res) => {
    store.update((s) => (s.salas = s.salas.filter((x) => x.id !== req.params.id)));
    res.status(204).end();
  }));

  // ---- Setores ---------------------------------------------------------
  app.get('/api/setores', wrap((_req, res) => res.json(store.get().setores)));
  app.put('/api/setores/:id', wrap((req, res) => {
    let atual;
    store.update((s) => {
      const i = s.setores.findIndex((x) => x.id === req.params.id);
      if (i < 0) return;
      s.setores[i] = { ...s.setores[i], ...req.body, id: s.setores[i].id };
      atual = s.setores[i];
    });
    atual ? res.json(atual) : res.status(404).json({ erro: 'setor nao encontrado' });
  }));

  // ---- Equipes (Coordenador de Setor) --------------------------------
  app.get('/api/equipes', wrap((_req, res) => res.json(store.get().equipes)));
  app.post('/api/equipes', wrap((req, res) => {
    const nova = normalizarEquipe(req.body, uid, store.get().setores);
    store.update((s) => s.equipes.push(nova));
    res.status(201).json(nova);
  }));
  app.put('/api/equipes/:id', wrap((req, res) => {
    let atual;
    store.update((s) => {
      const i = s.equipes.findIndex((x) => x.id === req.params.id);
      if (i < 0) return;
      s.equipes[i] = { ...s.equipes[i], ...req.body, id: s.equipes[i].id, pessoas: Number(req.body.pessoas ?? s.equipes[i].pessoas) };
      atual = s.equipes[i];
    });
    atual ? res.json(atual) : res.status(404).json({ erro: 'equipe nao encontrada' });
  }));
  app.delete('/api/equipes/:id', wrap((req, res) => {
    store.update((s) => (s.equipes = s.equipes.filter((x) => x.id !== req.params.id)));
    res.status(204).end();
  }));

  // ---- Restricoes ----------------------------------------------------
  app.get('/api/restricoes', wrap((_req, res) => res.json(store.get().restricoes)));
  app.post('/api/restricoes', wrap((req, res) => {
    const nova = { id: `r_${uid()}`, ...req.body };
    store.update((s) => s.restricoes.push(nova));
    res.status(201).json(nova);
  }));
  app.delete('/api/restricoes/:id', wrap((req, res) => {
    store.update((s) => (s.restricoes = s.restricoes.filter((x) => x.id !== req.params.id)));
    res.status(204).end();
  }));

  // ---- Motor de alocacao -------------------------------------------
  app.post('/api/alocacao/gerar', wrap((req, res) => {
    const usuario = req.body?.usuario || 'coordenador-geral';
    const dados = store.dados();
    const resultado = gerarAlocacao(dados, { usuario });
    const baseline = alocacaoBaseline(dados);
    const criterios = avaliarCriterios(resultado, baseline);
    const registro = registrarExecucao(store, resultado, { usuario });
    store.update((s) => {
      s.propostaAtual = { ...resultado, execucao: registro, criterios };
      s.aprovada = null;
    });
    res.json({ ...resultado, execucao: registro, criterios });
  }));

  app.get('/api/alocacao/atual', wrap((_req, res) => {
    const s = store.get();
    res.json(s.aprovada || s.propostaAtual || null);
  }));

  app.post('/api/alocacao/aceitar', wrap((req, res) => {
    const s = store.get();
    if (!s.propostaAtual) return res.status(400).json({ erro: 'nenhuma proposta para aceitar' });
    const usuario = req.body?.usuario || 'coordenador-geral';
    registrarIntervencao(store, { tipo: 'aprovacao', usuario, execucao: s.propostaAtual.execucao?.id, detalhe: 'Proposta aprovada integralmente.' });
    store.update((st) => (st.aprovada = { ...st.propostaAtual, aprovadaEm: new Date().toISOString(), aprovadaPor: usuario }));
    res.json(store.get().aprovada);
  }));

  app.post('/api/alocacao/rejeitar', wrap((req, res) => {
    const s = store.get();
    if (!s.propostaAtual) return res.status(400).json({ erro: 'nenhuma proposta para rejeitar' });
    const usuario = req.body?.usuario || 'coordenador-geral';
    registrarIntervencao(store, { tipo: 'rejeicao', usuario, execucao: s.propostaAtual.execucao?.id, detalhe: req.body?.justificativa || 'Proposta rejeitada.' });
    store.update((st) => {
      st.propostaAtual = null;
      st.aprovada = null;
    });
    res.json({ ok: true });
  }));

  // Intervencao humana: reatribuir uma equipe manualmente.
  app.post('/api/alocacao/reatribuir', wrap((req, res) => {
    const { equipeId, salaId, usuario = 'coordenador-geral', justificativa = '' } = req.body || {};
    const s = store.get();
    const proposta = s.aprovada || s.propostaAtual;
    if (!proposta) return res.status(400).json({ erro: 'gere uma alocacao antes de intervir' });
    const sala = s.salas.find((x) => x.id === salaId);
    if (!sala) return res.status(404).json({ erro: 'sala nao encontrada' });

    const equipe = s.equipes.find((x) => x.id === equipeId) ||
      proposta.atribuicoes.find((a) => a.equipeId === equipeId) ||
      proposta.naoAlocadas.find((n) => n.equipeId === equipeId);
    if (!equipe) return res.status(404).json({ erro: 'equipe nao encontrada' });

    // Criterio C1: nenhuma sala pode receber mais pessoas que a capacidade.
    if (equipe.pessoas > sala.capacidade) {
      return res.status(422).json({
        erro: 'realocacao invalida',
        motivo: `Equipe com ${equipe.pessoas} pessoas nao cabe na sala ${sala.nome} (capacidade ${sala.capacidade}).`,
      });
    }
    const ocupada = proposta.atribuicoes.find((a) => a.salaId === salaId && a.equipeId !== equipeId);
    if (ocupada) return res.status(409).json({ erro: `sala ja ocupada pela equipe ${ocupada.equipeNome}` });

    store.update((st) => {
      const p = st.aprovada || st.propostaAtual;
      const antes = p.atribuicoes.find((a) => a.equipeId === equipeId);
      p.naoAlocadas = p.naoAlocadas.filter((n) => n.equipeId !== equipeId);
      p.atribuicoes = p.atribuicoes.filter((a) => a.equipeId !== equipeId);
      p.atribuicoes.push({
        equipeId,
        equipeNome: equipe.equipeNome || equipe.nome,
        setorId: equipe.setorId,
        setorNome: equipe.setorNome || equipe.setor,
        pessoas: equipe.pessoas,
        prioridade: equipe.prioridade ?? 3,
        recursosNecessarios: equipe.recursosNecessarios || [],
        acessibilidadeObrigatoria: !!equipe.acessibilidadeObrigatoria,
        andarPreferido: equipe.andarPreferido ?? null,
        salaId: sala.id,
        salaNome: sala.nome,
        andar: sala.andar,
        capacidade: sala.capacidade,
        tipoSala: sala.tipo,
        ocupacao: equipe.pessoas / sala.capacidade,
        origem: 'intervencao-humana',
        explicacao: {
          resumo: `Alocacao definida manualmente pelo Coordenador Geral. ${justificativa || ''}`.trim(),
          alternativasAvaliadas: 0,
        },
      });
      registrarIntervencao(store, {
        tipo: 'reatribuicao-manual',
        usuario,
        equipeId,
        de: antes?.salaId || null,
        para: sala.id,
        justificativa,
        detalhe: `Equipe ${equipe.equipeNome || equipe.nome} movida para ${sala.nome}.`,
      });
    });

    res.json(store.get().aprovada || store.get().propostaAtual);
  }));

  app.get('/api/alocacao/comparar', wrap((_req, res) => {
    const dados = store.dados();
    const antes = alocacaoBaseline(dados);
    const s = store.get();
    const depois = s.aprovada || s.propostaAtual || gerarAlocacao(dados, { usuario: 'comparacao' });
    res.json({
      antes: { estrategia: antes.estrategia, metricas: antes.metricas, naoAlocadas: antes.naoAlocadas },
      depois: { estrategia: 'motor-otimizado', metricas: depois.metricas, naoAlocadas: depois.naoAlocadas },
      indicadores: comparativo(antes.metricas, depois.metricas),
    });
  }));

  // ---- Dashboard ----------------------------------------------------
  app.get('/api/dashboard', wrap((_req, res) => {
    const s = store.get();
    const dados = store.dados();
    const proposta = s.aprovada || s.propostaAtual;
    const m = proposta ? proposta.metricas : alocacaoBaseline(dados).metricas;
    res.json({
      origem: proposta ? (s.aprovada ? 'alocacao-aprovada' : 'proposta-do-motor') : 'estrategia-inicial',
      metricas: m,
      naoAlocadas: proposta ? proposta.naoAlocadas : [],
      atualizadoEm: new Date().toISOString(),
    });
  }));

  // ---- Criterios de aceitacao -------------------------------------
  app.get('/api/criterios', wrap((_req, res) => {
    const s = store.get();
    const proposta = s.aprovada || s.propostaAtual;
    if (!proposta) return res.json({ aceitavel: null, criterios: [], aviso: 'gere uma alocacao primeiro' });
    const baseline = alocacaoBaseline(store.dados());
    res.json(proposta.criterios || avaliarCriterios(proposta, baseline));
  }));

  // ---- Governanca -------------------------------------------------
  app.get('/api/governanca', wrap((_req, res) => {
    const s = store.get();
    res.json({ execucoes: s.execucoes, intervencoes: s.intervencoes, versaoMotor: VERSAO_MOTOR });
  }));
  app.get('/api/governanca/:id', wrap((req, res) => {
    const reg = store.get().execucoes.find((e) => e.id === req.params.id || String(e.numero) === req.params.id);
    reg ? res.json(reg) : res.status(404).json({ erro: 'execucao nao encontrada' });
  }));

  // ---- Observabilidade ------------------------------------------
  app.get('/api/observabilidade', wrap((_req, res) => res.json(snapshotObservabilidade(store))));

  // ---- Reset (demo / testes) ----------------------------------
  app.post('/api/reset', wrap((_req, res) => {
    store.reset();
    res.json({ ok: true });
  }));

  app.locals.store = store;
  return app;
}

// ---------- helpers ----------
function normalizarSala(body, uid) {
  return {
    id: body.id || `S_${uid()}`,
    nome: body.nome || body.id || `Sala ${uid()}`,
    andar: Number(body.andar) || 1,
    tipo: body.tipo || 'reuniao',
    capacidade: Number(body.capacidade) || 10,
    recursos: body.recursos || [],
    acessivel: body.acessivel ?? true,
    disponivel: body.disponivel ?? true,
    reservadaSetor: body.reservadaSetor || null,
  };
}

function normalizarEquipe(body, uid, setores) {
  const setor = setores.find((s) => s.id === body.setorId || s.nome === body.setor);
  return {
    id: body.id || `eq_${uid()}`,
    nome: body.nome || `Equipe ${uid()}`,
    setorId: setor?.id || body.setorId || 'tec',
    setor: setor?.nome || body.setor || 'Tecnologia',
    pessoas: Number(body.pessoas) || 1,
    horario: body.horario || '08:00-17:00',
    tipoSalaDesejado: body.tipoSalaDesejado || null,
    recursosNecessarios: body.recursosNecessarios || [],
    acessibilidadeObrigatoria: !!body.acessibilidadeObrigatoria,
    andarPreferido: body.andarPreferido ?? null,
    prioridade: Number(body.prioridade) || 3,
    proximaDe: body.proximaDe || [],
  };
}

function comparativo(antes, depois) {
  const linha = (rotulo, a, b, melhorMenor = false) => ({
    indicador: rotulo,
    antes: a,
    depois: b,
    delta: Math.round((b - a) * 100) / 100,
    melhorou: melhorMenor ? b <= a : b >= a,
  });
  return [
    linha('Ocupacao media', round2(antes.ocupacaoMedia), round2(depois.ocupacaoMedia)),
    linha('Ocupacao do predio', round2(antes.ocupacaoPredio), round2(depois.ocupacaoPredio)),
    linha('Assentos ociosos', antes.assentosOciosos, depois.assentosOciosos, true),
    linha('Salas subutilizadas', antes.salasSubutilizadas, depois.salasSubutilizadas, true),
    linha('Equipes sem sala', antes.equipesNaoAlocadas, depois.equipesNaoAlocadas, true),
    linha('Restricoes violadas', antes.restricoesVioladas, depois.restricoesVioladas, true),
    linha('Movimentacao desnecessaria', antes.movimentacaoDesnecessaria, depois.movimentacaoDesnecessaria, true),
    linha('Qualidade global', antes.qualidadeGlobal, depois.qualidadeGlobal),
  ];
}
const round2 = (n) => Math.round(n * 100) / 100;
