// Consolida os requisitos de uma equipe a partir dos seus atributos base
// somados as restricoes cadastradas separadamente pelo Coordenador Geral / de Setor.

/**
 * @param {object} equipe
 * @param {Array} restricoes  lista global de restricoes
 * @param {Map} setorPorId
 * @returns {object} requisitos efetivos usados pelo motor
 */
export function requisitosEfetivos(equipe, restricoes = [], setorPorId = new Map()) {
  const setor = setorPorId.get(equipe.setorId) || {};
  const req = {
    equipeId: equipe.id,
    equipeNome: equipe.nome,
    setorId: equipe.setorId,
    setorNome: setor.nome || equipe.setor || equipe.setorId,
    pessoas: equipe.pessoas,
    horario: equipe.horario || null,
    prioridade: clampPrioridade(equipe.prioridade),
    capacidadeMinima: equipe.pessoas,
    tipoSalaDesejado: equipe.tipoSalaDesejado || null,
    recursosNecessarios: [...(equipe.recursosNecessarios || [])],
    acessibilidadeObrigatoria: !!equipe.acessibilidadeObrigatoria,
    andaresPermitidos: null, // null = qualquer andar
    andarPreferido: equipe.andarPreferido ?? null,
    proximaDe: new Set(equipe.proximaDe || []),
    salasReservadas: [], // ids de salas reservadas para o setor desta equipe
  };

  for (const r of restricoes) {
    switch (r.tipo) {
      case 'capacidade_minima':
        if (r.equipeId === equipe.id) req.capacidadeMinima = Math.max(req.capacidadeMinima, Number(r.valor) || 0);
        break;
      case 'andar_permitido':
        if (r.equipeId === equipe.id) {
          const lista = (r.andares || []).map(Number);
          req.andaresPermitidos = req.andaresPermitidos
            ? req.andaresPermitidos.filter((a) => lista.includes(a))
            : lista;
        }
        break;
      case 'acessibilidade_obrigatoria':
        if (r.equipeId === equipe.id) req.acessibilidadeObrigatoria = true;
        break;
      case 'equipamento_obrigatorio':
        if (r.equipeId === equipe.id) {
          for (const rec of r.recursos || []) if (!req.recursosNecessarios.includes(rec)) req.recursosNecessarios.push(rec);
        }
        break;
      case 'proximidade':
        if (r.equipeId === equipe.id) req.proximaDe.add(r.equipeIdAlvo);
        if (r.equipeIdAlvo === equipe.id) req.proximaDe.add(r.equipeId);
        break;
      case 'prioridade':
        if (r.equipeId === equipe.id) req.prioridade = clampPrioridade(r.valor);
        break;
      case 'sala_reservada':
        if (r.setorId === equipe.setorId) req.salasReservadas.push(r.salaId);
        break;
      default:
        break;
    }
  }
  return req;
}

function clampPrioridade(p) {
  const n = Number(p);
  if (!Number.isFinite(n)) return 3;
  return Math.min(5, Math.max(1, Math.round(n)));
}
