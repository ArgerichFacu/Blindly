import { asegurarSesion } from "./sesion";
import { supabase } from "./supabase";

// Logros = hechos ya registrados de partidas completas. Sin azar, sin puntos.
export type LogroId =
  | "primera_mesa" | "primera_victoria" | "tres_al_hilo" | "mesa_grande"
  | "noche_larga" | "revancha" | "diez_noches" | "racha_4";
export const LOGROS_PERSONALES: LogroId[] = ["primera_mesa", "primera_victoria", "tres_al_hilo", "mesa_grande", "noche_larga", "revancha"];
export const LOGROS_CLUB: LogroId[] = ["diez_noches", "racha_4"];
export const NOCHES_OBJETIVO = 10;
export const RACHA_OBJETIVO = 4;

export type Racha = { actual: number; mejor: number; vence: string | null; en_riesgo: boolean; jugada_esta_semana: boolean };
export type RachaClub = { club: Racha; mia: Racha };
export type LogroObtenido = { id: LogroId; obtenido_en: string };
export type MisLogros = {
  personales: LogroObtenido[];
  clubes: { liga_id: string; nombre: string; noches: number; racha: Racha; logros: LogroObtenido[] }[];
};

export async function misLogros(): Promise<MisLogros> {
  await asegurarSesion();
  const { data, error } = await supabase.rpc("mis_logros");
  if (error) throw error;
  return data as MisLogros;
}

/** Una "racha de 1" no dice nada: se muestra desde dos semanas. */
export function rachaVisible(racha?: Racha | null): boolean {
  return !!racha && Number.isInteger(racha.actual) && racha.actual >= 2;
}

/** Orden fijo del catálogo, para que la lista no salte según la fecha. */
export function ordenarLogros<T extends { id: LogroId }>(logros: T[]): T[] {
  const orden = [...LOGROS_PERSONALES, ...LOGROS_CLUB];
  return [...logros].filter(l => orden.includes(l.id)).sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
}

/** "2026-11-08" → fecha local sin corrimiento por huso horario. */
export function fechaDia(valor: string) {
  const [anio, mes, dia] = valor.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}
