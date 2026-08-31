import React from 'react';
import { api } from '../api.js';
import { pct, num } from '../format.js';
import { Card, MapaAndares, Loading, useAsync } from '../ui.jsx';

export default function Dashboard({ irPara }) {
  const { loading, dados, erro } = useAsync(() => Promise.all([api.dashboard(), api.predio()]));
  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;
  const [dash, predio] = dados;
  const m = dash.metricas;

  return (
    <>
      <h2>Dashboard executivo</h2>
      <p className="subtitulo">
        Fonte dos indicadores: <b>{rotuloOrigem(dash.origem)}</b> · predio de {predio.resumo.andares} andares ·{' '}
        {num(predio.resumo.funcionarios)} funcionarios
      </p>

      <div className="cards">
        <Card rotulo="Ocupacao do predio" valor={pct(m.ocupacaoPredio)} nota={`${num(m.funcionariosAlocados)} de ${num(m.capacidadeTotalPredio)} assentos`} />
        <Card rotulo="Ocupacao media das salas" valor={pct(m.ocupacaoMedia)} nota="pessoas / capacidade das salas usadas" />
        <Card rotulo="Funcionarios alocados" valor={num(m.funcionariosAlocados)} nota={`${num(m.funcionariosNaoAlocados)} nao alocados`} />
        <Card rotulo="Equipes alocadas" valor={`${m.equipesAlocadas}`} nota={`${m.equipesNaoAlocadas} sem sala · taxa ${pct(m.taxaAlocacao)}`} />
        <Card rotulo="Salas ocupadas" valor={`${m.salasOcupadas}`} nota={`${m.salasLivres} livres de ${m.salasDisponiveis}`} />
        <Card rotulo="Assentos ociosos" valor={num(m.assentosOciosos)} nota={`${m.salasSubutilizadas} salas subutilizadas (<50%)`} />
        <Card rotulo="Restricoes violadas" valor={`${m.restricoesVioladas}`} nota={m.restricoesVioladas === 0 ? 'nenhuma' : 'ver governanca'} />
        <Card rotulo="Qualidade global" valor={m.qualidadeGlobal.toFixed(2)} nota="0 a 1 (composto)" />
      </div>

      <div className="painel">
        <h3>Ocupacao por andar (mapa simplificado)</h3>
        <MapaAndares ocupacaoPorAndar={m.ocupacaoPorAndar} />
      </div>

      {dash.naoAlocadas?.length > 0 && (
        <div className="painel">
          <h3>Equipes sem solucao ({dash.naoAlocadas.length})</h3>
          <ul>
            {dash.naoAlocadas.slice(0, 5).map((n) => (
              <li key={n.equipeId} style={{ marginBottom: 4 }}>
                <b>{n.equipeNome}</b> ({n.pessoas} pessoas) — {n.restricaoNaoAtendida}
              </li>
            ))}
          </ul>
          <button className="acao secundaria" onClick={() => irPara('excecoes')}>Ver excecoes</button>
        </div>
      )}

      {dash.origem === 'estrategia-inicial' && (
        <div className="painel">
          <p>Ainda nao ha proposta do motor. Va para <b>Gerar alocacao</b> e execute a otimizacao.</p>
          <button className="acao" onClick={() => irPara('alocacao')}>Ir para Gerar alocacao</button>
        </div>
      )}
    </>
  );
}

function rotuloOrigem(o) {
  return {
    'estrategia-inicial': 'estrategia inicial (primeiro-encaixe)',
    'proposta-do-motor': 'proposta do motor (nao aprovada)',
    'alocacao-aprovada': 'alocacao aprovada pelo Coordenador Geral',
  }[o] || o;
}
