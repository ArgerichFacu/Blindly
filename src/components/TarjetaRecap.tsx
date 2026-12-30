import { forwardRef } from "react";
import { View, type ViewProps } from "react-native";
import { LogoBlindly } from "./LogoBlindly";
import { Texto } from "./Controles";
import type { Recap } from "../lib/recap";
import { duracionLegible } from "../lib/recap";
import { usePreferencias } from "../lib/Preferencias";
import { useTema } from "../lib/TemaContext";
import { ordenarLogros } from "../lib/logros";
import { textoLogro } from "./Logros";

const medalla = (puesto: number) => `${puesto}°`;

export const TarjetaRecap = forwardRef<View, ViewProps & { recap: Recap }>(
  function TarjetaRecap({ recap, style, ...props }, ref) {
    const { t } = usePreferencias();
    const { tema } = useTema();
    const duracion = duracionLegible(recap.duracion_ms);
    return (
      <View
        ref={ref}
        collapsable={false}
        {...props}
        style={[{
          width: "100%",
          aspectRatio: 9 / 16,
          backgroundColor: tema.fondo,
          borderColor: tema.acento,
          borderWidth: 2,
          borderRadius: 12,
          padding: 26,
          justifyContent: "space-between",
          overflow: "hidden",
        }, style]}
      >
        <View style={{ position: "absolute", width: 260, height: 260, borderRadius: 130, right: -100, top: -90, backgroundColor: tema.acento + "18" }} />
        <View style={{ gap: 20 }}>
          <LogoBlindly ancho={150} />
          <View>
            <Texto suave style={{ fontWeight: "700" }}>{t("Noche de poker")}</Texto>
            <Texto style={{ fontSize: 30, lineHeight: 36, fontWeight: "900" }}>{t("Resultado final")}</Texto>
          </View>
          <View style={{ gap: 12 }}>
            {recap.resultados.slice(0, 3).map((resultado, indice) => (
              <View key={resultado.user_id ?? `${resultado.puesto}-${indice}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Texto style={{ fontSize: 24, fontWeight: "700", width: 42, color: resultado.puesto === 1 ? tema.acento : tema.texto }}>{medalla(resultado.puesto)}</Texto>
                <View style={{ flex: 1 }}><Texto numberOfLines={2} style={{ fontSize: 22, fontWeight: resultado.puesto === 1 ? "900" : "700", color: resultado.puesto === 1 ? tema.acento : tema.textoFuerte }}>{resultado.nombre}</Texto><Texto suave>{t("+{n} puntos", { n: resultado.puntos })}</Texto></View>
              </View>
            ))}
          </View>
          <Texto suave style={{ fontSize: 16 }}>
            {t("{n} jugadores", { n: recap.jugadores })}{duracion ? ` • ${duracion}` : ""}
          </Texto>
          {!!recap.liga && (
            <View style={{ padding: 14, borderRadius: 12, backgroundColor: tema.fondoTarjeta }}>
              <Texto style={{ fontWeight: "800" }}>{recap.liga.nombre}</Texto>
              <Texto suave>{recap.liga.temporada}</Texto>
            </View>
          )}
          {!!recap.logros_nuevos?.length && <View style={{ padding: 14, borderRadius: 12, borderColor: tema.acento, borderWidth: 1 }}><Texto style={{ color: tema.acento, fontWeight: "800" }}>{t("Mi logro de la noche")}</Texto><Texto numberOfLines={2}>{ordenarLogros(recap.logros_nuevos).map(l => textoLogro(l.id, t).nombre).join(" · ")}</Texto></View>}
          {!!recap.nuevo_mvp && <View style={{ padding: 14, borderRadius: 12, borderColor: tema.acento, borderWidth: 1 }}><Texto style={{ color: tema.acento, fontWeight: "800" }}>{t("Nuevo MVP")}</Texto><Texto numberOfLines={2}>{recap.nuevo_mvp.nombre}</Texto></View>}
        </View>
        <Texto suave style={{ textAlign: "center" }}>{t("Jugado con Blindly")}</Texto>
      </View>
    );
  },
);
