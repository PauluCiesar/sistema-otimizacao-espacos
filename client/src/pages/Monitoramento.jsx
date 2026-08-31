import React from 'react';
import { api } from '../api.js';
import { Card, Loading, useAsync } from '../ui.jsx';

export default function Monitoramento() {
  const { loading, dados, erro } = useAsync(() => api.observabilidade());
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;
  const o = dados;

  return (
    <>
      <h2>Monitoramento do motor de alocacao</h2>
      <p className="subtitulo">Indicadores de saude do mecanismo de recomendacao em producao. Atualizado em {new Date(o.atualizadoEm).toLocaleString('pt-BR')}.</p>

      <div className="cards">
        <Card rotulo="Tempo da ultima otimizacao" valor={o.tempoUltimaOtimizacaoMs != null ? `${o.tempoUltimaOtimizacaoMs} ms` : '—'} nota={`media ${o.tempoMedioOtimizacaoMs} ms`} />
        <Card rotulo="Numero de execucoes" valor={o.numeroDeExecucoes} />
        <Card rotulo="Taxa de alocacao (ultima)" valor={o.taxaAlocacaoUltimaExecucao != null ? `${Math.round(o.taxaAlocacaoUltimaExecucao * 100)}%` : '—'} />
        <Card rotulo="Ocupacao media do predio" valor={`${Math.round(o.ocupacaoMediaPredio * 100)}%`} nota={`salas ${Math.round(o.ocupacaoMediaSalas * 100)}%`} />
        <Card rotulo="Conflitos (ultima execucao)" valor={o.conflitosUltimaExecucao ?? '—'} />
        <Card rotulo="Equipes nao alocadas (ultima)" valor={o.equipesNaoAlocadasUltimaExecucao ?? '—'} />
        <Card rotulo="Intervencoes manuais" valor={o.intervencoesManuais} nota={`${o.intervencoesPosRecomendacao} apos recomendacao`} />
        <Card rotulo="Erros" valor={o.erros} />
      </div>

      {o.ultimosErros?.length > 0 && (
        <div className="painel">
          <h3>Ultimos erros</h3>
          <ul>{o.ultimosErros.map((e) => <li key={e.id} className="mono">{e.dataHora} — {e.contexto}: {e.mensagem}</li>)}</ul>
        </div>
      )}
    </>
  );
}
