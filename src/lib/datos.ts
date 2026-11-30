import contratosJson from '../../data/contratos.json';
import gadJson from '../../data/gad.json';
import otrasJson from '../../data/otras-instituciones.json';
import metaJson from '../../data/meta.json';

export interface Contrato {
  ocid: string;
  anio: number;
  fecha: string | null;
  tipo: string | null;
  categoria: 'Catálogo electrónico' | 'Proceso de contratación' | 'Sin datos';
  monto: number | null;
  presupuesto: number | null;
  descripcion: string;
  ganador?: string | null;
  ofertas?: number | null;
  plazoDias?: number | null;
}

export const contratos = contratosJson as Contrato[];
export const gad = gadJson;
export const otras = otrasJson;
export const meta = metaJson;

export const usd = (n: number | null | undefined, dec = 2) =>
  n === null || n === undefined
    ? '—'
    : new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);

export const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat('es-EC', { dateStyle: 'long', timeZone: 'America/Guayaquil' }).format(new Date(iso));

export const enlaceOcds = (ocid: string) =>
  `https://datosabiertos.compraspublicas.gob.ec/PLATAFORMA/api/record?ocid=${encodeURIComponent(ocid)}`;

export const codigoProceso = (ocid: string) => ocid.replace('ocds-5wno2w-', '');

export function resumenPorAnio() {
  const anios = [...new Set(contratos.map((c) => c.anio))].sort();
  return anios.map((anio) => {
    const del = contratos.filter((c) => c.anio === anio);
    const procesos = del.filter((c) => c.categoria === 'Proceso de contratación');
    const catalogo = del.filter((c) => c.categoria === 'Catálogo electrónico');
    const suma = (xs: Contrato[]) => xs.reduce((s, c) => s + (c.monto || 0), 0);
    return {
      anio,
      registros: del.length,
      procesos: procesos.length,
      montoProcesos: suma(procesos),
      ordenesCatalogo: catalogo.length,
      montoCatalogo: suma(catalogo),
      total: suma(del),
    };
  });
}
