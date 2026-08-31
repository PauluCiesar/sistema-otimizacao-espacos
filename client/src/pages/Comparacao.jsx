import React from 'react';
import { api } from '../api.js';
import { Loading, useAsync } from '../ui.jsx';

export default function Comparacao() {
  const { loading, dados, erro } = useAsync(() => api.comparar());
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;

  const fmt = (rot, val) => (rot.toLowerCase().includes('ocupacao') || rot.toLowerCase().includes('qualidade'))
    ? typeof val === 'number' ? (rot.toLowerCase().includes('qualidade') ? val.toFixed(2) : `${Math.round(val * 100)}%`) : val
    : val;

  return (
    <>
      <h2>Comparacao antes / depois</h2>
      <p className="subtitulo">
        <b>Antes:</b> estrategia inicial (primeiro-encaixe, ignora restricoes leves). <b>Depois:</b> {dados.depois.estrategia}.
      </p>

      <div className="painel">
        <table>
          <thead><tr><th>Indicador</th><th>Antes</th><th>Depois</th><th>Variacao</th><th>Resultado</th></tr></thead>
          <tbody>
            {dados.indicadores.map((i) => (
              <tr key={i.indicador}>
                <td>{i.indicador}</td>
                <td>{fmt(i.indicador, i.antes)}</td>
                <td>{fmt(i.indicador, i.depois)}</td>
                <td className="mono">{i.delta > 0 ? '+' : ''}{i.delta}</td>
                <td><span className={`badge ${i.melhorou ? 'verde' : 'vermelho'}`}>{i.melhorou ? 'melhorou' : 'piorou'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="cards">
        <ResumoLado titulo="Antes" m={dados.antes.metricas} />
        <ResumoLado titulo="Depois" m={dados.depois.metricas} />
      </div>
    </>
  );
}

function ResumoLado({ titulo, m }) {
  return (
    <div className="card">
      <div className="rotulo">{titulo}</div>
      <div className="nota" style={{ marginTop: 8, lineHeight: 1.7 }}>
        Ocupacao media: <b>{Math.round(m.ocupacaoMedia * 100)}%</b><br />
        Assentos ociosos: <b>{m.assentosOciosos}</b><br />
        Equipes sem sala: <b>{m.equipesNaoAlocadas}</b><br />
        Restricoes violadas: <b>{m.restricoesVioladas}</b><br />
        Qualidade global: <b>{m.qualidadeGlobal.toFixed(2)}</b>
      </div>
    </div>
  );
}
