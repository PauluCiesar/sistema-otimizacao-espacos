import React from 'react';
import { api } from '../api.js';
import { Loading, useAsync } from '../ui.jsx';

export default function Excecoes() {
  const { loading, dados, erro } = useAsync(() => api.alocacaoAtual());
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;
  if (!dados) return <div className="painel">Gere uma alocacao primeiro.</div>;

  const naoAlocadas = dados.naoAlocadas || [];

  return (
    <>
      <h2>Tratamento de excecoes</h2>
      <p className="subtitulo">
        O sistema nao esconde problemas nem faz alocacao invalida para inflar indicadores. Cada excecao traz equipe,
        restricao, causa e encaminhamento.
      </p>

      {naoAlocadas.length === 0 ? (
        <div className="ok-box">Nenhuma excecao: todas as equipes foram alocadas sem violar restricoes.</div>
      ) : (
        naoAlocadas.map((n) => (
          <div className="alerta" key={n.equipeId}>
            <div className="titulo">{n.mensagem || `ALERTA — ${n.equipeNome}`}</div>
            <div className="explica" style={{ marginTop: 6 }}>
              <dl>
                <dt>Equipe afetada</dt><dd>{n.equipeNome} — {n.setorNome} ({n.pessoas} pessoas, prioridade {n.prioridade})</dd>
                <dt>Restricao nao atendida</dt><dd>{n.restricaoNaoAtendida}</dd>
                <dt>Causa</dt><dd>{n.causa}</dd>
                <dt>Possivel encaminhamento</dt><dd>{n.encaminhamento}</dd>
                {n.salasCompativeisSeLivres != null && (
                  <><dt>Salas compativeis se estivessem livres</dt><dd>{n.salasCompativeisSeLivres}</dd></>
                )}
              </dl>
            </div>
          </div>
        ))
      )}
    </>
  );
}
