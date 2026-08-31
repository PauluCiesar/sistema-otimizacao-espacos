// Restricoes DURAS: se qualquer uma falhar, a sala e inviavel para a equipe.
// Cada verificacao devolve { ok, motivo, restricao } para alimentar a explicabilidade.

export function setoresConflitantes(restricoes = []) {
  const pares = [];
  for (const r of restricoes) {
    if (r.tipo === 'separacao_setores') pares.push([r.setorA, r.setorB]);
  }
  return pares;
}

export function conflitaComAndar(setorId, andar, ocupacaoAndar, paresConflito) {
  const setoresNoAndar = ocupacaoAndar.get(andar);
  if (!setoresNoAndar) return null;
  for (const [a, b] of paresConflito) {
    if (a === setorId && setoresNoAndar.has(b)) return b;
    if (b === setorId && setoresNoAndar.has(a)) return a;
  }
  return null;
}

/**
 * @returns {{viavel: boolean, checks: Array, motivoPrincipal: string|null}}
 */
export function verificarViabilidade(req, sala, ctx) {
  const { ocupacaoAndar, paresConflito, salaReservadaPara } = ctx;
  const checks = [];
  const add = (chave, ok, detalhe) => checks.push({ chave, ok, detalhe });

  add('disponibilidade', sala.disponivel !== false, sala.disponivel === false ? 'sala indisponivel' : 'ok');

  const capOk = sala.capacidade >= req.capacidadeMinima;
  add('capacidade', capOk, `capacidade ${sala.capacidade} vs necessario ${req.capacidadeMinima}`);

  // Reserva de sala: se a sala e reservada, so o setor dono pode usa-la.
  const dono = salaReservadaPara.get(sala.id) ?? sala.reservadaSetor ?? null;
  const reservaOk = !dono || dono === req.setorId;
  add('sala_reservada', reservaOk, dono ? `reservada para ${dono}` : 'sem reserva');

  // Acessibilidade
  const acessOk = !req.acessibilidadeObrigatoria || sala.acessivel === true;
  add('acessibilidade', acessOk, req.acessibilidadeObrigatoria ? `exige acessibilidade / sala acessivel=${!!sala.acessivel}` : 'nao exigida');

  // Recursos / equipamentos obrigatorios
  const faltando = (req.recursosNecessarios || []).filter((rec) => !(sala.recursos || []).includes(rec));
  add('recursos', faltando.length === 0, faltando.length ? `faltam recursos: ${faltando.join(', ')}` : 'todos os recursos atendidos');

  // Andar permitido
  const andarOk = !req.andaresPermitidos || req.andaresPermitidos.includes(sala.andar);
  add('andar_permitido', andarOk, req.andaresPermitidos ? `andares permitidos ${req.andaresPermitidos.join('/')} / sala no ${sala.andar}` : 'qualquer andar');

  // Separacao de setores no mesmo andar
  const conflito = conflitaComAndar(req.setorId, sala.andar, ocupacaoAndar, paresConflito || []);
  add('separacao_setores', !conflito, conflito ? `andar ${sala.andar} ja ocupado pelo setor ${conflito}` : 'sem conflito de setor no andar');

  const falha = checks.find((c) => !c.ok);
  return { viavel: !falha, checks, motivoPrincipal: falha ? falha.chave : null };
}
