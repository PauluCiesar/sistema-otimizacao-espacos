// Dados ficticios do predio corporativo (9 andares, ~7.000 funcionarios).
// Geracao deterministica (PRNG com semente fixa) para que os testes sejam reprodutiveis.

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TIPOS = {
  reuniao: { cap: [6, 20], recursos: ['projetor', 'videoconferencia', 'lousa'] },
  treinamento: { cap: [24, 48], recursos: ['projetor', 'computadores', 'lousa'] },
  auditorio: { cap: [90, 140], recursos: ['projetor', 'videoconferencia', 'som', 'palco'] },
  laboratorio: { cap: [16, 32], recursos: ['bancadas', 'computadores', 'equipamentos_especiais'] },
  projeto: { cap: [10, 26], recursos: ['lousa', 'quadro_kanban', 'monitores'] },
  colaborativo: { cap: [40, 90], recursos: ['monitores', 'lousa', 'cafe'] },
};

const SETORES_BASE = [
  { id: 'tec', nome: 'Tecnologia', coordenador: 'Ana Prado', total: 1400 },
  { id: 'rh', nome: 'Recursos Humanos', coordenador: 'Bruno Lima', total: 420 },
  { id: 'fin', nome: 'Financeiro', coordenador: 'Carla Nunes', total: 610 },
  { id: 'jur', nome: 'Juridico', coordenador: 'Diego Alves', total: 180 },
  { id: 'mkt', nome: 'Marketing', coordenador: 'Elisa Rocha', total: 350 },
  { id: 'com', nome: 'Comercial', coordenador: 'Felipe Souza', total: 1200 },
  { id: 'ope', nome: 'Operacoes', coordenador: 'Gabriela Dias', total: 1800 },
  { id: 'ped', nome: 'Pesquisa e Desenvolvimento', coordenador: 'Heitor Mattos', total: 540 },
];

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}
function intBetween(rand, a, b) {
  return Math.floor(rand() * (b - a + 1)) + a;
}

export function gerarPredio(seed = 42) {
  const rand = mulberry32(seed);
  const salas = [];
  const distribuicaoAndar = ['reuniao', 'reuniao', 'reuniao', 'treinamento', 'treinamento', 'treinamento', 'projeto', 'projeto', 'colaborativo', 'colaborativo', 'laboratorio'];

  for (let andar = 1; andar <= 9; andar++) {
    // 1 auditorio a cada 3 andares
    const tiposAndar = [...distribuicaoAndar];
    if (andar % 3 === 0) tiposAndar.push('auditorio');
    tiposAndar.forEach((tipo, i) => {
      const [min, max] = TIPOS[tipo].cap;
      const capacidade = intBetween(rand, min, max);
      const num = andar * 100 + (i + 1);
      salas.push({
        id: `S${num}`,
        nome: `Sala ${num}`,
        andar,
        tipo,
        capacidade,
        recursos: TIPOS[tipo].recursos.filter(() => rand() > 0.15),
        acessivel: rand() > 0.25,
        disponivel: rand() > 0.05,
        reservadaSetor: null,
      });
    });
  }

  const setores = SETORES_BASE.map((s) => ({
    id: s.id,
    nome: s.nome,
    coordenador: s.coordenador,
    totalFuncionarios: s.total,
  }));

  const equipes = [];
  const nomesEquipe = ['Alpha', 'Beta', 'Gama', 'Delta', 'Epsilon', 'Zeta', 'Central', 'Norte', 'Sul'];
  for (const s of SETORES_BASE) {
    const qtd = intBetween(rand, 3, 6);
    for (let i = 0; i < qtd; i++) {
      // maioria das equipes e pequena/media; ~20% sao grandes.
      const pessoas = rand() > 0.8 ? intBetween(rand, 35, 78) : intBetween(rand, 6, 34);
      const tipoDesejado = rand() > 0.5 ? pick(rand, Object.keys(TIPOS)) : null;
      equipes.push({
        id: `${s.id}-${i + 1}`,
        nome: `${s.nome} ${nomesEquipe[i]}`,
        setorId: s.id,
        setor: s.nome,
        pessoas,
        horario: pick(rand, ['08:00-12:00', '13:00-17:00', '08:00-17:00', '09:00-15:00']),
        tipoSalaDesejado: tipoDesejado,
        recursosNecessarios: rand() > 0.7 ? [pick(rand, ['projetor', 'monitores', 'computadores', 'videoconferencia'])] : [],
        acessibilidadeObrigatoria: rand() > 0.85,
        andarPreferido: rand() > 0.6 ? intBetween(rand, 1, 9) : null,
        prioridade: intBetween(rand, 2, 5),
        proximaDe: [],
      });
    }
  }

  // Casos propositais para gerar EXCECOES (evidencia de tratamento de excecoes):
  equipes.push({
    id: 'ope-mega',
    nome: 'Operacoes Logistica Nacional',
    setorId: 'ope',
    setor: 'Operacoes',
    pessoas: 150, // maior que qualquer sala do predio
    horario: '08:00-17:00',
    tipoSalaDesejado: 'auditorio',
    recursosNecessarios: [],
    acessibilidadeObrigatoria: false,
    andarPreferido: null,
    prioridade: 4,
    proximaDe: [],
  });
  equipes.push({
    id: 'ped-lab-acess',
    nome: 'P&D Bioinformatica',
    setorId: 'ped',
    setor: 'Pesquisa e Desenvolvimento',
    pessoas: 26,
    horario: '08:00-17:00',
    tipoSalaDesejado: 'laboratorio',
    recursosNecessarios: ['equipamentos_especiais'],
    acessibilidadeObrigatoria: true,
    andarPreferido: 9,
    prioridade: 5,
    proximaDe: [],
  });

  equipes.push({
    id: 'jur-trib',
    nome: 'Juridico Sessoes',
    setorId: 'jur',
    setor: 'Juridico',
    pessoas: 55,
    horario: '13:00-17:00',
    tipoSalaDesejado: 'auditorio',
    recursosNecessarios: ['palco'], // so auditorios tem palco
    acessibilidadeObrigatoria: false,
    andarPreferido: 1,
    prioridade: 3,
    proximaDe: [],
  });

  // Proximidade entre duas equipes de Tecnologia.
  if (equipes.find((e) => e.id === 'tec-1') && equipes.find((e) => e.id === 'tec-2')) {
    equipes.find((e) => e.id === 'tec-1').proximaDe = ['tec-2'];
  }

  const restricoes = [
    { id: 'r1', tipo: 'separacao_setores', setorA: 'jur', setorB: 'com', descricao: 'Juridico e Comercial nao podem compartilhar o mesmo andar.' },
    { id: 'r2', tipo: 'sala_reservada', salaId: 'S308', setorId: 'rh', descricao: 'Sala 308 reservada para Recursos Humanos.' },
    { id: 'r3', tipo: 'proximidade', equipeId: 'tec-1', equipeIdAlvo: 'tec-3', descricao: 'Equipes Tecnologia Alpha e Gama devem ficar proximas.' },
    { id: 'r4', tipo: 'equipamento_obrigatorio', equipeId: 'ped-1', recursos: ['computadores'], descricao: 'P&D Alpha exige computadores.' },
    { id: 'r5', tipo: 'andar_permitido', equipeId: 'fin-1', andares: [3, 4], descricao: 'Financeiro Alpha deve permanecer nos andares 3 ou 4.' },
    { id: 'r6', tipo: 'acessibilidade_obrigatoria', equipeId: 'rh-1', descricao: 'Recursos Humanos Alpha exige sala acessivel.' },
    { id: 'r7', tipo: 'capacidade_minima', equipeId: 'com-1', valor: 40, descricao: 'Comercial Alpha precisa de sala para no minimo 40 pessoas.' },
    { id: 'r8', tipo: 'andar_permitido', equipeId: 'jur-trib', andares: [1, 2], descricao: 'Juridico Sessoes deve ficar nos andares 1 ou 2 (acesso do publico).' },
  ];

  return { salas, setores, equipes, restricoes };
}

export default gerarPredio;
