// Estado da aplicacao em memoria, com persistencia opcional em disco (JSON).
// Em ambiente de teste a persistencia e desligada para manter os testes isolados.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarPredio } from './data/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARQ = path.join(__dirname, '..', 'data', 'state.json');

export function createStore({ persist = false, seed = 42 } = {}) {
  let state;

  function base() {
    const dados = gerarPredio(seed);
    return {
      ...dados,
      propostaAtual: null, // ultima alocacao gerada pelo motor (ainda nao aprovada)
      aprovada: null, // alocacao aprovada pelo Coordenador Geral
      execucoes: [], // registros de governanca
      intervencoes: [], // intervencoes humanas
      erros: [], // erros registrados (observabilidade)
      seqExecucao: 0,
    };
  }

  function load() {
    if (persist && fs.existsSync(ARQ)) {
      try {
        state = JSON.parse(fs.readFileSync(ARQ, 'utf8'));
        return;
      } catch {
        /* arquivo corrompido -> recomeca do seed */
      }
    }
    state = base();
  }

  function save() {
    if (!persist) return;
    fs.mkdirSync(path.dirname(ARQ), { recursive: true });
    fs.writeFileSync(ARQ, JSON.stringify(state, null, 2));
  }

  load();

  return {
    get: () => state,
    dados: () => ({ salas: state.salas, setores: state.setores, equipes: state.equipes, restricoes: state.restricoes }),
    save,
    reset() {
      state = base();
      save();
    },
    update(fn) {
      fn(state);
      save();
      return state;
    },
    proximaSeqExecucao() {
      state.seqExecucao += 1;
      return state.seqExecucao;
    },
  };
}
