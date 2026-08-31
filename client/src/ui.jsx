import React from 'react';
import { pct, num, corOcupacao } from './format.js';

export function Card({ rotulo, valor, nota }) {
  return (
    <div className="card">
      <div className="rotulo">{rotulo}</div>
      <div className="valor">{valor}</div>
      {nota && <div className="nota">{nota}</div>}
    </div>
  );
}

export function Barra({ ocupacao }) {
  const cor = corOcupacao(ocupacao);
  return (
    <div className="barra">
      <span className={cor} style={{ width: `${Math.min(100, Math.round((ocupacao || 0) * 100))}%` }} />
    </div>
  );
}

export function BadgeOcupacao({ ocupacao }) {
  return <span className={`badge ${corOcupacao(ocupacao)}`}>{pct(ocupacao)}</span>;
}

export function MapaAndares({ ocupacaoPorAndar = [] }) {
  return (
    <div className="andares">
      {[...ocupacaoPorAndar].sort((a, b) => b.andar - a.andar).map((a) => (
        <div className="andar-linha" key={a.andar}>
          <span className="rot">{a.andar}º andar</span>
          <Barra ocupacao={a.ocupacao} />
          <span className="info">
            {num(a.pessoas)}/{num(a.capacidade)} · {a.salasOcupadas}/{a.salasTotais} salas
          </span>
        </div>
      ))}
    </div>
  );
}

export function Loading() {
  return <div className="loading">Carregando…</div>;
}

export function useAsync(fn, deps = []) {
  const [estado, setEstado] = React.useState({ loading: true, dados: null, erro: null });
  React.useEffect(() => {
    let vivo = true;
    setEstado((e) => ({ ...e, loading: true }));
    fn()
      .then((dados) => vivo && setEstado({ loading: false, dados, erro: null }))
      .catch((erro) => vivo && setEstado({ loading: false, dados: null, erro: erro.message }));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return estado;
}
