// Actualiza data/contratos.json con los procesos de contratación del
// GAD Parroquial Rural San Juan de Ilumán publicados en la plataforma de
// datos abiertos del SERCOP (estándar OCDS).
//
// Uso:
//   node scripts/actualizar-sercop.mjs          -> consulta la API y fusiona
//   node scripts/actualizar-sercop.mjs --seed   -> crea el archivo desde scripts/seed-rows.json
//
// Política: solo se guardan datos del proceso (objeto, monto, fechas) y,
// para el ganador, únicamente el nombre que publica el SERCOP. Nunca cédulas,
// RUC de personas naturales, direcciones ni teléfonos.

import { readFile, writeFile } from 'node:fs/promises';

const API = 'https://datosabiertos.compraspublicas.gob.ec/PLATAFORMA/api';
const CODIGO_ENTIDAD = '115769'; // código del GAD en el SERCOP
const DESDE = 2023;
const ARCHIVO = new URL('../data/contratos.json', import.meta.url);
const META = new URL('../data/meta.json', import.meta.url);

const esIluman = (buyer = '') => /ILUMAN/i.test(buyer);
const limpiar = (s = '') =>
  s.replace('Orden de compra para adquirir los siguientes productos:', '').replace(/\s+/g, ' ').trim();
const num = (v) => (v === null || v === undefined || v === '' ? null : Math.round(Number(v) * 100) / 100);

function categoria(tipo = '') {
  if (!tipo) return 'Sin datos';
  if (/Cat[aá]logo/i.test(tipo)) return 'Catálogo electrónico';
  return 'Proceso de contratación';
}

async function json(url, intentos = 3) {
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      const t = await r.text();
      return JSON.parse(t);
    } catch (e) {
      if (i === intentos - 1) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)));
    }
  }
}

async function buscar(year, termino) {
  const out = [];
  const primera = await json(`${API}/search_ocds?year=${year}&search=${encodeURIComponent(termino)}&page=1`);
  out.push(...(primera.data || []));
  for (let p = 2; p <= (primera.pages || 1); p++) {
    const r = await json(`${API}/search_ocds?year=${year}&search=${encodeURIComponent(termino)}&page=${p}`);
    out.push(...(r.data || []));
    await new Promise((ok) => setTimeout(ok, 400)); // ser amables con el servidor
  }
  return out;
}

async function detalle(ocid) {
  try {
    const j = await json(`${API}/record?ocid=${encodeURIComponent(ocid)}`, 2);
    const rel = j.records?.[0]?.compiledRelease || j.releases?.[0] || j;
    const award = (rel.awards || [])[0];
    const contrato = (rel.contracts || [])[0];
    return {
      ganador: award?.suppliers?.map((s) => s.name).join(', ') || null,
      ofertas: rel.tender?.numberOfTenderers ?? null,
      plazoDias: contrato?.period?.durationInDays ?? null,
    };
  } catch {
    return {};
  }
}

function normalizar(d) {
  return {
    ocid: d.ocid,
    anio: d.year,
    fecha: d.date ? String(d.date).slice(0, 10) : null,
    tipo: d.internal_type || null,
    categoria: categoria(d.internal_type),
    monto: num(d.amount),
    presupuesto: num(d.budget),
    descripcion: limpiar(d.description || ''),
  };
}

async function cargarActual() {
  try {
    return JSON.parse(await readFile(ARCHIVO, 'utf8'));
  } catch {
    return [];
  }
}

async function guardar(lista, nota) {
  lista.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || a.ocid.localeCompare(b.ocid));
  await writeFile(ARCHIVO, JSON.stringify(lista, null, 2) + '\n');
  await writeFile(
    META,
    JSON.stringify({ actualizado: new Date().toISOString(), registros: lista.length, nota }, null, 2) + '\n',
  );
  console.log(`Guardados ${lista.length} registros.`);
}

// Detalles verificados a mano el 29/11/2026 (la API no siempre los devuelve).
const DETALLES_CONOCIDOS = {
  'ocds-5wno2w-CDC-GADPRSJI-2024-02-115769': { ganador: 'MOYANO VALENZUELA OSCAR GUSTAVO', ofertas: 1, plazoDias: 90 },
  'ocds-5wno2w-SIE-GADPRSJI-2024-01-115769': { ganador: 'ECHEVERRIA BARRERA MARCO LAUREANO', ofertas: 2, plazoDias: 15 },
  'ocds-5wno2w-LICO-GADPRSJI-2026-00001-115769': { ganador: 'LOPEZ GUEVARA FAUSTO MARCELO', ofertas: 3, plazoDias: 45 },
};

async function seed() {
  const filas = JSON.parse(await readFile(new URL('./seed-rows.json', import.meta.url), 'utf8'));
  const lista = filas.map(([ocid, year, date, internal_type, amount, budget, description]) => ({
    ...normalizar({ ocid, year, date, internal_type, amount, budget, description }),
    ...(DETALLES_CONOCIDOS[ocid] || {}),
  }));
  await guardar(lista, 'Carga inicial desde la plataforma de datos abiertos del SERCOP (29/11/2026).');
}

async function actualizar() {
  const actual = await cargarActual();
  const porId = new Map(actual.map((c) => [c.ocid, c]));
  const hasta = new Date().getFullYear();
  let nuevos = 0;

  for (let y = DESDE; y <= hasta; y++) {
    for (const termino of [CODIGO_ENTIDAD, 'GADPRSJI']) {
      let datos = [];
      try {
        datos = await buscar(y, termino);
      } catch (e) {
        console.warn(`No se pudo consultar ${y}/${termino}: ${e.message}`);
        continue;
      }
      for (const d of datos.filter((x) => esIluman(x.buyer))) {
        const previo = porId.get(d.ocid);
        const base = normalizar(d);
        // Nunca borrar datos buenos con respuestas vacías de la API.
        const fusion = { ...previo, ...Object.fromEntries(Object.entries(base).filter(([, v]) => v !== null && v !== '')) };
        if (!previo) nuevos++;
        porId.set(d.ocid, fusion);
      }
    }
  }

  // Ganador y número de ofertas para procesos grandes que aún no los tienen.
  for (const c of porId.values()) {
    if (c.categoria === 'Proceso de contratación' && !c.ganador) {
      Object.assign(c, DETALLES_CONOCIDOS[c.ocid] || (await detalle(c.ocid)));
      await new Promise((ok) => setTimeout(ok, 800));
    }
  }

  await guardar([...porId.values()], `Actualización automática. Registros nuevos en esta corrida: ${nuevos}.`);
}

if (process.argv.includes('--seed')) await seed();
else await actualizar();
