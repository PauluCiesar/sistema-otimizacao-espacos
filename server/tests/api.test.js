import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';

let app;
beforeEach(() => {
  app = createApp({ store: createStore({ persist: false, seed: 42 }) });
});

describe('API - fluxo principal da demonstracao', () => {
  it('GET /api/predio devolve salas, setores, equipes e restricoes', async () => {
    const r = await request(app).get('/api/predio');
    expect(r.status).toBe(200);
    expect(r.body.salas.length).toBeGreaterThan(0);
    expect(r.body.resumo.andares).toBe(9);
  });

  it('POST /api/alocacao/gerar produz proposta, justificativa e registro de governanca', async () => {
    const r = await request(app).post('/api/alocacao/gerar').send({ usuario: 'coordenador-geral' });
    expect(r.status).toBe(200);
    expect(r.body.atribuicoes.length).toBeGreaterThan(0);
    expect(r.body.atribuicoes[0].explicacao.resumo).toBeTruthy();
    expect(r.body.execucao.id).toMatch(/^EXEC-/);
    expect(r.body.criterios.aceitavel).toBe(true);
  });

  it('governanca acumula execucoes e observabilidade reflete a ultima', async () => {
    await request(app).post('/api/alocacao/gerar').send({});
    await request(app).post('/api/alocacao/gerar').send({});
    const g = await request(app).get('/api/governanca');
    expect(g.body.execucoes.length).toBe(2);
    const o = await request(app).get('/api/observabilidade');
    expect(o.body.numeroDeExecucoes).toBe(2);
    expect(o.body.tempoUltimaOtimizacaoMs).not.toBeNull();
  });

  it('rejeita reatribuicao manual que estoura a capacidade da sala (criterio C1)', async () => {
    await request(app).post('/api/alocacao/gerar').send({});
    const predio = await request(app).get('/api/predio');
    const equipeGrande = predio.body.equipes.sort((a, b) => b.pessoas - a.pessoas)[0];
    const salaPequena = predio.body.salas.sort((a, b) => a.capacidade - b.capacidade)[0];
    const r = await request(app)
      .post('/api/alocacao/reatribuir')
      .send({ equipeId: equipeGrande.id, salaId: salaPequena.id });
    expect(r.status).toBe(422);
  });

  it('reatribuicao manual valida e registrada como intervencao humana', async () => {
    const gen = await request(app).post('/api/alocacao/gerar').send({});
    const predio = await request(app).get('/api/predio');
    const ocupadas = new Set(gen.body.atribuicoes.map((a) => a.salaId));
    const alvo = gen.body.atribuicoes.sort((a, b) => a.pessoas - b.pessoas)[0];
    const salaLivre = predio.body.salas.find(
      (s) => s.disponivel && !ocupadas.has(s.id) && s.capacidade >= alvo.pessoas,
    );
    expect(salaLivre).toBeDefined();
    const r = await request(app)
      .post('/api/alocacao/reatribuir')
      .send({ equipeId: alvo.equipeId, salaId: salaLivre.id, justificativa: 'pedido do diretor' });
    expect(r.status).toBe(200);
    const g = await request(app).get('/api/governanca');
    expect(g.body.intervencoes.some((i) => i.tipo === 'reatribuicao-manual')).toBe(true);
  });

  it('GET /api/alocacao/comparar traz antes e depois com indicadores', async () => {
    await request(app).post('/api/alocacao/gerar').send({});
    const r = await request(app).get('/api/alocacao/comparar');
    expect(r.body.antes.metricas).toBeDefined();
    expect(r.body.depois.metricas).toBeDefined();
    expect(r.body.indicadores.find((i) => i.indicador === 'Ocupacao media')).toBeDefined();
  });
});
