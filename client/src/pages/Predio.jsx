import React, { useState } from 'react';
import { api } from '../api.js';
import { Loading, useAsync } from '../ui.jsx';

const TIPOS = ['reuniao', 'treinamento', 'auditorio', 'laboratorio', 'projeto', 'colaborativo'];

export default function Predio() {
  const [v, setV] = useState(0);
  const { loading, dados, erro } = useAsync(() => api.salas(), [v]);
  const [nova, setNova] = useState({ nome: '', andar: 1, capacidade: 10, tipo: 'reuniao', acessivel: true });
  const recarregar = () => setV((x) => x + 1);

  if (loading) return <Loading />;
  if (erro) return <div className="erro-topo">{erro}</div>;

  const salas = [...dados].sort((a, b) => a.andar - b.andar || a.capacidade - b.capacidade);

  async function toggle(sala) {
    await api.atualizarSala(sala.id, { disponivel: !sala.disponivel });
    recarregar();
  }
  async function criar(e) {
    e.preventDefault();
    await api.criarSala({ ...nova, andar: Number(nova.andar), capacidade: Number(nova.capacidade), recursos: [] });
    setNova({ nome: '', andar: 1, capacidade: 10, tipo: 'reuniao', acessivel: true });
    recarregar();
  }

  return (
    <>
      <h2>Predio e salas</h2>
      <p className="subtitulo">Coordenador Geral: cadastro, capacidade, caracteristicas e disponibilidade das salas dos 9 andares.</p>

      <div className="painel">
        <h3>Cadastrar sala</h3>
        <form onSubmit={criar}>
          <div className="form-grid">
            <div><label>Nome</label><input required value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></div>
            <div><label>Andar</label><input type="number" min="1" max="9" value={nova.andar} onChange={(e) => setNova({ ...nova, andar: e.target.value })} /></div>
            <div><label>Capacidade</label><input type="number" min="1" value={nova.capacidade} onChange={(e) => setNova({ ...nova, capacidade: e.target.value })} /></div>
            <div><label>Tipo</label>
              <select value={nova.tipo} onChange={(e) => setNova({ ...nova, tipo: e.target.value })}>
                {TIPOS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div><label>Acessivel</label>
              <select value={String(nova.acessivel)} onChange={(e) => setNova({ ...nova, acessivel: e.target.value === 'true' })}>
                <option value="true">sim</option><option value="false">nao</option>
              </select>
            </div>
          </div>
          <button className="acao" type="submit">Adicionar sala</button>
        </form>
      </div>

      <div className="painel">
        <h3>{salas.length} salas cadastradas</h3>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr><th>Sala</th><th>Andar</th><th>Tipo</th><th>Cap.</th><th>Recursos</th><th>Acess.</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {salas.map((s) => (
                <tr key={s.id}>
                  <td>{s.nome}</td>
                  <td>{s.andar}º</td>
                  <td>{s.tipo}</td>
                  <td>{s.capacidade}</td>
                  <td className="mono">{(s.recursos || []).join(', ') || '—'}</td>
                  <td>{s.acessivel ? 'sim' : 'nao'}</td>
                  <td>
                    <span className={`badge ${s.disponivel ? 'verde' : 'vermelho'}`}>{s.disponivel ? 'disponivel' : 'indisponivel'}</span>
                  </td>
                  <td>
                    <button className="acao secundaria" onClick={() => toggle(s)}>
                      {s.disponivel ? 'Desativar' : 'Ativar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
