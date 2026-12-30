import { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Etiqueta, Tarjeta, Texto } from "./Controles";
import { usePreferencias } from "../lib/Preferencias";
import { useTema } from "../lib/TemaContext";
import {
  fechaDia, LOGROS_CLUB, LOGROS_PERSONALES, misLogros, NOCHES_OBJETIVO, ordenarLogros, RACHA_OBJETIVO, rachaVisible,
  type LogroId, type MisLogros, type Racha, type RachaClub,
} from "../lib/logros";

type Traducir = ReturnType<typeof usePreferencias>["t"];

// Cada criterio está a la vista: nada oculto, nada sorpresa.
export function textoLogro(id: LogroId, t: Traducir): { nombre: string; criterio: string } {
  switch (id) {
    case "primera_mesa": return { nombre: t("Primera mesa"), criterio: t("Terminá tu primera partida completa.") };
    case "primera_victoria": return { nombre: t("Primera victoria"), criterio: t("Salí 1° en una partida de 3 o más jugadores.") };
    case "tres_al_hilo": return { nombre: t("Tres al hilo"), criterio: t("Ganá 3 partidas seguidas de 3 o más jugadores.") };
    case "mesa_grande": return { nombre: t("Mesa grande"), criterio: t("Ganá una partida de 7 o más jugadores.") };
    case "noche_larga": return { nombre: t("Noche larga"), criterio: t("Jugá una partida completa de 3 horas o más.") };
    case "revancha": return { nombre: t("Revancha"), criterio: t("En tu club, terminá arriba de alguien que te ganó las últimas 3 veces que jugaron juntos.") };
    case "diez_noches": return { nombre: t("Diez noches"), criterio: t("Jugá 10 partidas completas con el mismo club.") };
    case "racha_4": return { nombre: t("Racha de 4"), criterio: t("Llegá a 4 semanas de racha con el mismo club.") };
  }
}

export function useFechaCorta() {
  const { preferencias } = usePreferencias();
  return (valor: string) => (valor.length === 10 ? fechaDia(valor) : new Date(valor))
    .toLocaleDateString(preferencias.idioma, { weekday: "short", day: "numeric", month: "numeric" });
}

/** Una línea discreta: "Racha del club: 5 semanas · sigue si juegan antes del dom 11/1". */
export function LineaRacha({ racha }: { racha?: Racha | null }) {
  const { t } = usePreferencias(), fecha = useFechaCorta();
  if (!racha || !rachaVisible(racha)) return null;
  return <Texto suave>
    {t("Racha del club: {n} semanas", { n: racha.actual })}
    {racha.en_riesgo && racha.vence ? ` · ${t("sigue si juegan antes del {fecha}", { fecha: fecha(racha.vence) })}` : ""}
  </Texto>;
}

export function RachaClubSeccion({ racha }: { racha?: RachaClub }) {
  const { t } = usePreferencias(), { tema } = useTema(), fecha = useFechaCorta();
  const club = racha?.club, mia = racha?.mia, activa = rachaVisible(club);
  return <>
    <Texto suave>{t("Cuenta semanas (lunes a domingo) con al menos una partida completa del club. Una semana sin jugar no la corta; dos seguidas, sí.")}</Texto>
    <Tarjeta style={activa ? { borderColor: tema.acento } : undefined}>
      <Etiqueta activa={activa}>{t("Racha del club")}</Etiqueta>
      <Texto style={{ fontSize: 24, fontWeight: "800" }}>
        {activa && club ? t("{n} semanas", { n: club.actual }) : t("Sin racha activa")}
      </Texto>
      {activa && club?.en_riesgo && !!club.vence && <Texto>{t("Sigue si juegan antes del {fecha}.", { fecha: fecha(club.vence) })}</Texto>}
      {activa && club?.jugada_esta_semana && <Texto suave>{t("Esta semana ya cuenta.")}</Texto>}
      {!activa && <Texto suave>{t("Dos semanas con partida completa arrancan la racha.")}</Texto>}
      {!!club && club.mejor >= 2 && <Texto suave>{t("Mejor racha del club: {n} semanas", { n: club.mejor })}</Texto>}
    </Tarjeta>
    {!!mia && mia.mejor >= 2 && <Texto>{t(rachaVisible(mia) ? "Tu racha: {n} semanas" : "Tu mejor racha: {n} semanas", { n: rachaVisible(mia) ? mia.actual : mia.mejor })}</Texto>}
  </>;
}

/** Logros ganados en esta partida (incluye los de partidas viejas cargadas al estrenar la función). */
export function LogrosNuevos({ ids }: { ids: { id: LogroId }[] }) {
  const { t } = usePreferencias(), { tema } = useTema();
  const logros = ordenarLogros(ids);
  if (!logros.length) return null;
  return <Tarjeta style={{ borderColor: tema.acento }}>
    <Etiqueta activa>{t(logros.length > 1 ? "Logros de esta partida" : "Logro de esta partida")}</Etiqueta>
    {logros.map(({ id }) => {
      const { nombre, criterio } = textoLogro(id, t);
      return <View key={id} style={{ gap: 2 }}>
        <Texto style={{ fontSize: 20, fontWeight: "800" }}>{nombre}</Texto>
        <Texto suave>{criterio}</Texto>
      </View>;
    })}
  </Tarjeta>;
}

function Casillero({ id, obtenido, progreso }: { id: LogroId; obtenido?: string; progreso?: string }) {
  const { t } = usePreferencias(), { tema } = useTema(), fecha = useFechaCorta();
  const { nombre, criterio } = textoLogro(id, t);
  return <View accessibilityLabel={`${nombre}. ${obtenido ? t("Conseguido el {fecha}", { fecha: fecha(obtenido) }) : criterio}`}
    style={{ gap: 2, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: obtenido ? tema.acento : tema.borde, opacity: obtenido ? 1 : .75 }}>
    <Texto style={{ fontWeight: "800", color: obtenido ? tema.acento : tema.texto }}>{nombre}</Texto>
    <Texto suave>{criterio}</Texto>
    {obtenido ? <Texto suave>{t("Conseguido el {fecha}", { fecha: fecha(obtenido) })}</Texto> : !!progreso && <Texto>{progreso}</Texto>}
  </View>;
}

export function LogrosJugador() {
  const { t, mensajeError } = usePreferencias();
  const [datos, setDatos] = useState<MisLogros | null>(null), [error, setError] = useState<unknown>(null);
  useFocusEffect(useCallback(() => {
    let activo = true;
    setError(null);
    void misLogros().then(d => { if (activo) setDatos(d); }).catch(e => { if (activo) setError(e); });
    return () => { activo = false; };
  }, []));
  if (error) return <Texto suave>{mensajeError(error)}</Texto>;
  if (!datos) return <Texto suave>{t("Cargando…")}</Texto>;
  const personales = new Map(datos.personales.map(l => [l.id, l.obtenido_en]));
  return <>
    <Texto suave>{t("Hechos reales de tus partidas completas. No suman puntos ni dan ventajas.")}</Texto>
    <Texto suave>{t("{n} de {total} logros", { n: personales.size, total: LOGROS_PERSONALES.length })}</Texto>
    {LOGROS_PERSONALES.map(id => <Casillero key={id} id={id} obtenido={personales.get(id)} />)}
    {datos.clubes.map(club => {
      const ganados = new Map(club.logros.map(l => [l.id, l.obtenido_en]));
      return <View key={club.liga_id} style={{ gap: 8 }}>
        <Texto style={{ fontWeight: "700" }}>{club.nombre}</Texto>
        {LOGROS_CLUB.map(id => <Casillero key={id} id={id} obtenido={ganados.get(id)}
          progreso={id === "diez_noches"
            ? t("{n} de {total} noches", { n: Math.min(club.noches, NOCHES_OBJETIVO), total: NOCHES_OBJETIVO })
            : t("{n} de {total} semanas", { n: Math.min(club.racha?.actual ?? 0, RACHA_OBJETIVO), total: RACHA_OBJETIVO })} />)}
      </View>;
    })}
  </>;
}
