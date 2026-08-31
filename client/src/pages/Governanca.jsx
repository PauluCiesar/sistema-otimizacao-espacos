import React from 'react';
import { api } from '../api.js';
import { Loading, useAsync } from '../ui.jsx';

export default function Governanca() {
  const { loading, dados, erro } = useAsync(() => api.governanca());
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;

  return (
    <>
      <h2>Governanca e auditoria</h2>
      <p className="subtitulo">
        Toda execucao do motor ({dados.versaoMotor}) gera um registro: quem executou, quando, com quais dados e qual resultado.
      </p>

      <div className="painel">
        <h3>Execucoes ({dados.execucoes.length})</h3>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr>
              <th>ID</th><th>Data/hora</th><th>Usuario</th><th>Algoritmo</th><th>Equipes</th>
              <th>Alocadas</th><th>Nao alocadas</th><th>Violacoes</th><th>Ocupacao</th><th>Duracao</th><th>Assinatura</th>
            </tr></thead>
            <tbody>
              {dados.execucoes.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td>{new Date(e.dataHora).toLocaleString('pt-BR')}</td>
                  <td>{e.usuario}</td>
                  <td className="mono">{e.algoritmo}</td>
                  <td>{e.equipesAnalisadas}</td>
                  <td>{e.equipesAlocadas}</td>
                  <td>{e.equipesNaoAlocadas}</td>
                  <td>{e.restricoesVioladas}</td>
                  <td>{Math.round(e.ocupacaoPrevista * 100)}%</td>
                  <td>{e.duracaoMs} ms</td>
                  <td className="mono">{e.assinaturaEntrada}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="painel">
        <h3>Intervencoes humanas ({dados.intervencoes.length})</h3>
        {dados.intervencoes.length === 0 && <p style={{ color: 'var(--muted)' }}>Nenhuma intervencao registrada.</p>}
        <table>
          <thead><tr><th>Data/hora</th><th>Tipo</th><th>Usuario</th><th>Detalhe</th></tr></thead>
          <tbody>
            {dados.intervencoes.map((i) => (
              <tr key={i.id}>
                <td>{new Date(i.dataHora).toLocaleString('pt-BR')}</td>
                <td><span className="badge amarelo">{i.tipo}</span></td>
                <td>{i.usuario}</td>
                <td>{i.detalhe} {i.justificativa ? `— "${i.justificativa}"` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
