import React, { useState } from 'react';
import { api } from '../api.js';
import { Loading, useAsync, BadgeOcupacao } from '../ui.jsx';

export default function Explicabilidade() {
  const { loading, dados, erro } = useAsync(() => api.alocacaoAtual());
  const [sel, setSel] = useState(null);
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;
  if (!dados) return <div className="painel">Gere uma alocacao para ver as justificativas.</div>;

  const atual = sel || dados.atribuicoes[0];
  const ex = atual?.explicacao || {};

  return (
    <>
      <h2>Explicabilidade</h2>
      <p className="subtitulo">Por que cada sala foi recomendada para cada equipe. Selecione uma linha.</p>

      <div className="painel">
        <table>
          <thead><tr><th>Equipe</th><th>Sala</th><th>Ocupacao</th><th>Alternativas</th></tr></thead>
          <tbody>
            {dados.atribuicoes.map((a) => (
              <tr key={a.equipeId} className="clicavel" onClick={() => setSel(a)}
                style={{ background: atual?.equipeId === a.equipeId ? 'var(--panel-2)' : undefined }}>
                <td>{a.equipeNome}</td>
                <td>{a.salaNome} ({a.andar}º)</td>
                <td><BadgeOcupacao ocupacao={a.ocupacao} /></td>
                <td>{a.explicacao?.alternativasAvaliadas ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {atual && (
        <div className="painel explica">
          <h3>{atual.salaNome} recomendada para {atual.equipeNome}</h3>
          <dl>
            <dt>Capacidade da sala</dt><dd>{ex.capacidadeSala} pessoas</dd>
            <dt>Equipe</dt><dd>{ex.pessoasEquipe} pessoas</dd>
            <dt>Ocupacao prevista</dt><dd>{ex.ocupacaoPrevista}</dd>
            <dt>Assentos ociosos</dt><dd>{ex.assentosOciosos}</dd>
            <dt>Recursos necessarios atendidos</dt><dd>{fmtBool(ex.recursosNecessariosAtendidos)}</dd>
            <dt>Restricao de andar atendida</dt><dd>{fmtBool(ex.restricaoAndarAtendida)}</dd>
            <dt>Acessibilidade atendida</dt><dd>{fmtBool(ex.acessibilidadeAtendida)}</dd>
            <dt>Andar preferido atendido</dt><dd>{ex.andarPreferidoAtendido == null ? 'nao aplicavel' : fmtBool(ex.andarPreferidoAtendido)}</dd>
            <dt>Alternativas avaliadas</dt><dd>{ex.alternativasAvaliadas}</dd>
            <dt>Score final</dt><dd className="mono">{atual.score}</dd>
          </dl>

          {ex.parcelasScore && (
            <>
              <h3 style={{ marginTop: 16 }}>Decomposicao do score</h3>
              <table>
                <tbody>
                  {Object.entries(ex.parcelasScore).map(([k, val]) => (
                    <tr key={k}><td>{k}</td><td className="mono">{val}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {ex.alternativasTop?.length > 0 && (
            <>
              <h3 style={{ marginTop: 16 }}>Alternativas consideradas</h3>
              <table>
                <thead><tr><th>Sala</th><th>Andar</th><th>Cap.</th><th>Ocupacao</th><th>Score</th><th></th></tr></thead>
                <tbody>
                  {ex.alternativasTop.map((alt) => (
                    <tr key={alt.salaId}>
                      <td>{alt.salaNome}</td><td>{alt.andar}º</td><td>{alt.capacidade}</td>
                      <td>{Math.round(alt.ocupacao * 100)}%</td>
                      <td className="mono">{alt.score}</td>
                      <td>{alt.escolhida ? <span className="badge verde">escolhida</span> : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          <p style={{ marginTop: 16, fontStyle: 'italic', color: 'var(--muted)' }}>{ex.resumo}</p>
        </div>
      )}
    </>
  );
}

const fmtBool = (b) => (b ? 'sim' : 'nao');
