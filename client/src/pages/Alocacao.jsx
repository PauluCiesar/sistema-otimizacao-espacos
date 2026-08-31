import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { BadgeOcupacao, Loading } from '../ui.jsx';

export default function Alocacao({ irPara }) {
  const [proposta, setProposta] = useState(null);
  const [salas, setSalas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rodando, setRodando] = useState(false);
  const [erro, setErro] = useState(null);
  const [msg, setMsg] = useState(null);
  const [edit, setEdit] = useState(null); // { equipeId, salaId }

  async function carregar() {
    setLoading(true);
    const [atual, listaSalas] = await Promise.all([api.alocacaoAtual(), api.salas()]);
    setProposta(atual);
    setSalas(listaSalas);
    setLoading(false);
  }
  useEffect(() => { carregar(); }, []);

  async function gerar() {
    setRodando(true); setErro(null); setMsg(null);
    try {
      const r = await api.gerarAlocacao('coordenador-geral');
      setProposta(r);
      setMsg(`Alocacao ${r.execucao.id} gerada em ${r.duracaoMs} ms.`);
    } catch (e) { setErro(e.message); }
    setRodando(false);
  }
  async function aceitar() { await api.aceitar('coordenador-geral'); setMsg('Proposta aprovada.'); carregar(); }
  async function rejeitar() {
    const j = prompt('Justificativa da rejeicao:') || 'sem justificativa';
    await api.rejeitar(j); setProposta(null); setMsg('Proposta rejeitada e registrada.');
  }
  async function reatribuir() {
    setErro(null);
    try {
      const r = await api.reatribuir({ ...edit, usuario: 'coordenador-geral', justificativa: edit.justificativa || '' });
      setProposta(r); setEdit(null); setMsg('Reatribuicao manual registrada.');
    } catch (e) { setErro(e.corpo?.motivo || e.message); }
  }

  if (loading) return <Loading />;
  const aprovada = proposta?.aprovadaEm;

  return (
    <>
      <h2>Gerar alocacao otimizada</h2>
      <p className="subtitulo">Motor: heuristica gulosa + pontuacao + reparo por realocacao (1-swap). A recomendacao nao e absoluta — o Coordenador Geral decide.</p>

      <div className="linha-acoes">
        <button className="acao" onClick={gerar} disabled={rodando}>{rodando ? 'Otimizando…' : 'GERAR ALOCACAO OTIMIZADA'}</button>
        {proposta && !aprovada && <button className="acao secundaria" onClick={aceitar}>Aceitar proposta</button>}
        {proposta && !aprovada && <button className="acao perigo" onClick={rejeitar}>Rejeitar</button>}
        {proposta && !aprovada && <button className="acao secundaria" onClick={gerar}>Solicitar nova otimizacao</button>}
        {aprovada && <span className="badge verde">aprovada por {proposta.aprovadaPor}</span>}
      </div>

      {msg && <div className="ok-box" style={{ marginBottom: 14 }}>{msg}</div>}
      {erro && <div className="erro-topo">{erro}</div>}

      {!proposta && <div className="painel">Nenhuma proposta ativa. Clique em <b>GERAR ALOCACAO OTIMIZADA</b>.</div>}

      {proposta && (
        <>
          <CriteriosPainel />
          <div className="painel">
            <h3>Distribuicao proposta — {proposta.atribuicoes.length} equipes</h3>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead><tr><th>Equipe</th><th>Setor</th><th>Pessoas</th><th>Sala</th><th>Cap.</th><th>Andar</th><th>Ocupacao</th><th>Origem</th><th></th></tr></thead>
                <tbody>
                  {proposta.atribuicoes.map((a) => (
                    <tr key={a.equipeId}>
                      <td>{a.equipeNome}</td>
                      <td>{a.setorNome}</td>
                      <td>{a.pessoas}</td>
                      <td>{a.salaNome}</td>
                      <td>{a.capacidade}</td>
                      <td>{a.andar}º</td>
                      <td><BadgeOcupacao ocupacao={a.ocupacao} /></td>
                      <td className="mono">{a.origem}</td>
                      <td><button className="acao secundaria" onClick={() => setEdit({ equipeId: a.equipeId, salaId: a.salaId })}>Alterar</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {proposta.naoAlocadas?.length > 0 && (
            <div className="painel">
              <h3>Nao alocadas ({proposta.naoAlocadas.length})</h3>
              {proposta.naoAlocadas.map((n) => (
                <div className="alerta" key={n.equipeId}>
                  <div className="titulo">{n.mensagem || n.equipeNome}</div>
                  <div>Restricao: {n.restricaoNaoAtendida} · {n.causa}</div>
                  <div>Encaminhamento: {n.encaminhamento}</div>
                  <button className="acao secundaria" style={{ marginTop: 6 }} onClick={() => setEdit({ equipeId: n.equipeId, salaId: '' })}>Alocar manualmente</button>
                </div>
              ))}
            </div>
          )}

          <button className="acao secundaria" onClick={() => irPara('explicabilidade')}>Ver explicabilidade das recomendacoes</button>
        </>
      )}

      {edit && (
        <div className="painel" style={{ borderColor: 'var(--accent)' }}>
          <h3>Intervencao humana — alterar alocacao</h3>
          <div className="form-grid">
            <div><label>Equipe</label><input readOnly value={edit.equipeId} /></div>
            <div><label>Nova sala</label>
              <select value={edit.salaId} onChange={(e) => setEdit({ ...edit, salaId: e.target.value })}>
                <option value="">selecione…</option>
                {salas.filter((s) => s.disponivel).map((s) => (
                  <option key={s.id} value={s.id}>{s.nome} · {s.andar}º · cap {s.capacidade}</option>
                ))}
              </select>
            </div>
            <div><label>Justificativa</label><input value={edit.justificativa || ''} onChange={(e) => setEdit({ ...edit, justificativa: e.target.value })} /></div>
          </div>
          <div className="linha-acoes">
            <button className="acao" disabled={!edit.salaId} onClick={reatribuir}>Confirmar</button>
            <button className="acao secundaria" onClick={() => setEdit(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </>
  );
}

function CriteriosPainel() {
  const [c, setC] = useState(null);
  useEffect(() => { api.criterios().then(setC).catch(() => {}); }, []);
  if (!c || !c.criterios?.length) return null;
  return (
    <div className={c.aceitavel ? 'ok-box' : 'alerta'} style={{ marginBottom: 16 }}>
      <b>Criterios de aceitacao: {c.aceitavel ? 'ATENDIDOS' : 'NAO ATENDIDOS'}</b>
      <ul style={{ margin: '8px 0 0' }}>
        {c.criterios.map((x) => (
          <li key={x.id}>{x.ok ? '✓' : '✗'} <b>{x.id}</b> {x.nome} — <span className="mono">{x.detalhe}</span></li>
        ))}
      </ul>
    </div>
  );
}
