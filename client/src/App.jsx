import React, { useState } from 'react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Predio from './pages/Predio.jsx';
import Setores from './pages/Setores.jsx';
import Alocacao from './pages/Alocacao.jsx';
import Comparacao from './pages/Comparacao.jsx';
import Explicabilidade from './pages/Explicabilidade.jsx';
import Excecoes from './pages/Excecoes.jsx';
import Governanca from './pages/Governanca.jsx';
import Monitoramento from './pages/Monitoramento.jsx';

const PAGINAS = [
  ['dashboard', 'Dashboard executivo', Dashboard],
  ['predio', 'Predio e salas', Predio],
  ['setores', 'Setores, equipes e restricoes', Setores],
  ['alocacao', 'Gerar alocacao', Alocacao],
  ['comparacao', 'Comparacao antes / depois', Comparacao],
  ['explicabilidade', 'Explicabilidade', Explicabilidade],
  ['excecoes', 'Excecoes', Excecoes],
  ['governanca', 'Governanca / auditoria', Governanca],
  ['monitoramento', 'Monitoramento do motor', Monitoramento],
];

export default function App() {
  const [pagina, setPagina] = useState('dashboard');
  const [versao, setVersao] = useState(0);
  const recarregar = () => setVersao((v) => v + 1);

  const atual = PAGINAS.find((p) => p[0] === pagina) || PAGINAS[0];
  const Componente = atual[2];

  async function reset() {
    if (!confirm('Reiniciar todos os dados para o cenario inicial?')) return;
    await api.reset();
    recarregar();
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Sistema Inteligente de Gestao e Otimizacao de Espacos Corporativos</h1>
        <nav>
          {PAGINAS.map(([id, nome]) => (
            <button key={id} className={id === pagina ? 'ativo' : ''} onClick={() => setPagina(id)}>
              {nome}
            </button>
          ))}
        </nav>
        <button className="acao secundaria" style={{ marginTop: 16, width: '100%' }} onClick={reset}>
          Reiniciar cenario
        </button>
      </aside>
      <main className="main">
        <Componente key={pagina + versao} recarregar={recarregar} irPara={setPagina} />
      </main>
    </div>
  );
}
