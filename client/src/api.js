const BASE = import.meta.env.VITE_API_URL || '/api';

async function req(metodo, caminho, corpo) {
  const r = await fetch(`${BASE}${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    let detalhe;
    try {
      detalhe = await r.json();
    } catch {
      detalhe = { erro: r.statusText };
    }
    const err = new Error(detalhe.motivo || detalhe.erro || `HTTP ${r.status}`);
    err.status = r.status;
    err.corpo = detalhe;
    throw err;
  }
  if (r.status === 204) return null;
  return r.json();
}

export const api = {
  predio: () => req('GET', '/predio'),
  salas: () => req('GET', '/salas'),
  criarSala: (s) => req('POST', '/salas', s),
  atualizarSala: (id, s) => req('PUT', `/salas/${id}`, s),
  removerSala: (id) => req('DELETE', `/salas/${id}`),
  setores: () => req('GET', '/setores'),
  equipes: () => req('GET', '/equipes'),
  criarEquipe: (e) => req('POST', '/equipes', e),
  atualizarEquipe: (id, e) => req('PUT', `/equipes/${id}`, e),
  removerEquipe: (id) => req('DELETE', `/equipes/${id}`),
  restricoes: () => req('GET', '/restricoes'),
  criarRestricao: (r) => req('POST', '/restricoes', r),
  removerRestricao: (id) => req('DELETE', `/restricoes/${id}`),
  gerarAlocacao: (usuario) => req('POST', '/alocacao/gerar', { usuario }),
  alocacaoAtual: () => req('GET', '/alocacao/atual'),
  aceitar: (usuario) => req('POST', '/alocacao/aceitar', { usuario }),
  rejeitar: (justificativa) => req('POST', '/alocacao/rejeitar', { justificativa }),
  reatribuir: (dados) => req('POST', '/alocacao/reatribuir', dados),
  comparar: () => req('GET', '/alocacao/comparar'),
  dashboard: () => req('GET', '/dashboard'),
  criterios: () => req('GET', '/criterios'),
  governanca: () => req('GET', '/governanca'),
  observabilidade: () => req('GET', '/observabilidade'),
  reset: () => req('POST', '/reset'),
};
