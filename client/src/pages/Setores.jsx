import React, { useState } from 'react';
import { api } from '../api.js';
import { num } from '../format.js';
import { Loading, useAsync } from '../ui.jsx';

const TIPOS_RESTRICAO = [
  ['capacidade_minima', 'Capacidade minima da sala'],
  ['andar_permitido', 'Andar(es) permitido(s)'],
  ['acessibilidade_obrigatoria', 'Acessibilidade obrigatoria'],
  ['equipamento_obrigatorio', 'Equipamento obrigatorio'],
  ['proximidade', 'Proximidade entre equipes'],
  ['separacao_setores', 'Separacao de setores (mesmo andar proibido)'],
  ['sala_reservada', 'Sala reservada para setor'],
];

export default function Setores() {
  const [v, setV] = useState(0);
  const rec = () => setV((x) => x + 1);
  const { loading, dados, erro } = useAsync(
    () => Promise.all([api.setores(), api.equipes(), api.restricoes(), api.salas()]),
    [v],
  );
  const [nova, setNova] = useState({ nome: '', setorId: '', pessoas: 10, prioridade: 3, horario: '08:00-17:00' });
  const [restr, setRestr] = useState({ tipo: 'capacidade_minima' });

  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;
  const [setores, equipes, restricoes, salas] = dados;

  async function salvarPessoas(eq, valor) {
    await api.atualizarEquipe(eq.id, { pessoas: Number(valor) });
    rec();
  }
  async function criarEquipe(e) {
    e.preventDefault();
    await api.criarEquipe({ ...nova, pessoas: Number(nova.pessoas), prioridade: Number(nova.prioridade), setorId: nova.setorId || setores[0].id });
    setNova({ nome: '', setorId: '', pessoas: 10, prioridade: 3, horario: '08:00-17:00' });
    rec();
  }
  async function criarRestricao(e) {
    e.preventDefault();
    await api.criarRestricao(restr);
    setRestr({ tipo: restr.tipo });
    rec();
  }

  return (
    <>
      <h2>Setores, equipes e restricoes</h2>
      <p className="subtitulo">Coordenadores de Setor informam equipes, tamanhos, horarios e requisitos. Restricoes alimentam o motor.</p>

      <div className="painel">
        <h3>Setores</h3>
        <table>
          <thead><tr><th>Setor</th><th>Coordenador</th><th>Funcionarios</th><th>Equipes</th></tr></thead>
          <tbody>
            {setores.map((s) => (
              <tr key={s.id}>
                <td>{s.nome}</td><td>{s.coordenador}</td><td>{num(s.totalFuncionarios)}</td>
                <td>{equipes.filter((e) => e.setorId === s.id).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="painel">
        <h3>Nova equipe</h3>
        <form onSubmit={criarEquipe}>
          <div className="form-grid">
            <div><label>Nome</label><input required value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></div>
            <div><label>Setor</label>
              <select value={nova.setorId} onChange={(e) => setNova({ ...nova, setorId: e.target.value })}>
                {setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
            </div>
            <div><label>Pessoas</label><input type="number" min="1" value={nova.pessoas} onChange={(e) => setNova({ ...nova, pessoas: e.target.value })} /></div>
            <div><label>Prioridade (1-5)</label><input type="number" min="1" max="5" value={nova.prioridade} onChange={(e) => setNova({ ...nova, prioridade: e.target.value })} /></div>
            <div><label>Horario</label><input value={nova.horario} onChange={(e) => setNova({ ...nova, horario: e.target.value })} /></div>
          </div>
          <button className="acao" type="submit">Adicionar equipe</button>
        </form>
      </div>

      <div className="painel">
        <h3>{equipes.length} equipes</h3>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Equipe</th><th>Setor</th><th>Pessoas</th><th>Prioridade</th><th>Horario</th><th>Requisitos</th><th></th></tr></thead>
            <tbody>
              {equipes.map((e) => (
                <tr key={e.id}>
                  <td>{e.nome}</td>
                  <td>{e.setor}</td>
                  <td>
                    <input type="number" defaultValue={e.pessoas} style={{ width: 70 }}
                      onBlur={(ev) => Number(ev.target.value) !== e.pessoas && salvarPessoas(e, ev.target.value)} />
                  </td>
                  <td>{e.prioridade}</td>
                  <td>{e.horario}</td>
                  <td className="mono">
                    {[
                      e.acessibilidadeObrigatoria ? 'acessivel' : null,
                      e.andarPreferido ? `andar ${e.andarPreferido}` : null,
                      ...(e.recursosNecessarios || []),
                    ].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td><button className="acao secundaria" onClick={() => api.removerEquipe(e.id).then(rec)}>Remover</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="painel">
        <h3>Restricoes ({restricoes.length})</h3>
        <form onSubmit={criarRestricao}>
          <div className="form-grid">
            <div><label>Tipo</label>
              <select value={restr.tipo} onChange={(e) => setRestr({ tipo: e.target.value })}>
                {TIPOS_RESTRICAO.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
              </select>
            </div>
            <CamposRestricao restr={restr} setRestr={setRestr} equipes={equipes} setores={setores} salas={salas} />
          </div>
          <button className="acao" type="submit">Adicionar restricao</button>
        </form>
        <table style={{ marginTop: 14 }}>
          <thead><tr><th>Tipo</th><th>Detalhe</th><th></th></tr></thead>
          <tbody>
            {restricoes.map((r) => (
              <tr key={r.id}>
                <td>{r.tipo}</td>
                <td className="mono">{r.descricao || JSON.stringify(r)}</td>
                <td><button className="acao secundaria" onClick={() => api.removerRestricao(r.id).then(rec)}>Remover</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CamposRestricao({ restr, setRestr, equipes, setores, salas }) {
  const u = (patch) => setRestr({ ...restr, ...patch });
  const selEquipe = (campo) => (
    <select value={restr[campo] || ''} onChange={(e) => u({ [campo]: e.target.value })}>
      <option value="">equipe…</option>
      {equipes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
    </select>
  );
  const selSetor = (campo) => (
    <select value={restr[campo] || ''} onChange={(e) => u({ [campo]: e.target.value })}>
      <option value="">setor…</option>
      {setores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
    </select>
  );

  switch (restr.tipo) {
    case 'capacidade_minima':
      return (<>
        <div><label>Equipe</label>{selEquipe('equipeId')}</div>
        <div><label>Minimo</label><input type="number" onChange={(e) => u({ valor: Number(e.target.value) })} /></div>
      </>);
    case 'andar_permitido':
      return (<>
        <div><label>Equipe</label>{selEquipe('equipeId')}</div>
        <div><label>Andares (ex: 3,4)</label><input onChange={(e) => u({ andares: e.target.value.split(',').map((n) => Number(n.trim())).filter(Boolean) })} /></div>
      </>);
    case 'acessibilidade_obrigatoria':
      return <div><label>Equipe</label>{selEquipe('equipeId')}</div>;
    case 'equipamento_obrigatorio':
      return (<>
        <div><label>Equipe</label>{selEquipe('equipeId')}</div>
        <div><label>Recursos (virgula)</label><input onChange={(e) => u({ recursos: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></div>
      </>);
    case 'proximidade':
      return (<>
        <div><label>Equipe A</label>{selEquipe('equipeId')}</div>
        <div><label>Equipe B</label>{selEquipe('equipeIdAlvo')}</div>
      </>);
    case 'separacao_setores':
      return (<>
        <div><label>Setor A</label>{selSetor('setorA')}</div>
        <div><label>Setor B</label>{selSetor('setorB')}</div>
      </>);
    case 'sala_reservada':
      return (<>
        <div><label>Sala</label>
          <select value={restr.salaId || ''} onChange={(e) => u({ salaId: e.target.value })}>
            <option value="">sala…</option>
            {salas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </div>
        <div><label>Setor</label>{selSetor('setorId')}</div>
      </>);
    default:
      return null;
  }
}
