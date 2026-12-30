import { HistorialClub } from "../components/HistorialClub";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Boton,
  Campo,
  Pantalla,
  Seccion,
  Tarjeta,
  Texto,
} from "../components/Controles";
import {
  actualizarLiga,
  crearTemporada,
  detalleLiga,
  finalizarTemporada,
  quitarMiembro,
  cambiarRolLiga,
  actualizarClub,
  type DetalleLiga,
} from "../lib/ligas";
import { usePreferencias } from "../lib/Preferencias";
import { useTema } from "../lib/TemaContext";
import { InvitacionClub } from "../components/InvitacionClub";
import { ProtegerCuenta } from "../components/ProtegerCuenta";
import { ClasificacionTemporada } from "../components/ClasificacionTemporada";
import { useLigaEnVivo } from "../lib/useLigaEnVivo";
import { TitulosJugador } from "../components/TitulosJugador";
import { clasificacion } from "../lib/clasificacion";
import { permisosClub } from "../lib/permisosClub";
import { TituloPersonalizado } from "../components/TituloPersonalizado";
import { ProximaFechaClub } from "../components/ProximaFechaClub";
import { RivalidadesClub } from "../components/RivalidadesClub";
import { FeedClub } from "../components/FeedClub";
import { RachaClubSeccion } from "../components/Logros";
import { PreferenciasAvisosClub } from "../components/PreferenciasAvisosClub";
import { seccionClub, type SeccionClub } from "../lib/destinoAviso";
import { IdentidadClub } from "../components/IdentidadClub";
import { vibrarMomento } from "../lib/hapticos";

import { formatoNumero } from "../lib/numeros";
export default function Liga() {
  const { id, temporada } = useLocalSearchParams<{ id: string; temporada?: string }>();
  return <ContenidoLiga key={`${id}:${temporada ?? ""}`} />;
}

function ContenidoLiga() {
  const { id, temporada: temporadaParam, seccion } = useLocalSearchParams<{
    id: string;
    temporada?: string;
    seccion?: string;
  }>();
  const router = useRouter();
  const { t, mensajeError, preferencias } = usePreferencias();
  const { tema } = useTema();
  const [datos, setDatos] = useState<DetalleLiga | null>(null);
  const [temporadaId, setTemporadaId] = useState<string | null>(
    temporadaParam ?? null,
  );
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [nuevaTemporada, setNuevaTemporada] = useState("");
  const [observada,setObservada] = useState<{liga:string;temporada:string}|null>(null);
  const ultima = useRef<{ clave: string; mvp?: string; estado?: string } | null>(null);
  const scroll = useRef<ScrollView>(null), posiciones = useRef<Partial<Record<SeccionClub, number>>>({});
  const destino = seccionClub(seccion), desplazado = useRef("");
  const irAlDestino = useCallback(() => {
    const clave = `${id}:${temporadaParam ?? ""}:${destino ?? ""}`;
    if (!destino || desplazado.current === clave) return;
    const y = posiciones.current[destino];
    if (y != null) { scroll.current?.scrollTo({ y, animated: false }); desplazado.current = clave; }
  }, [id, temporadaParam, destino]);
  useEffect(() => { desplazado.current = ""; posiciones.current = {}; }, [id, temporadaParam, revision]);
  useEffect(() => { desplazado.current = ""; irAlDestino(); }, [irAlDestino]);

  useFocusEffect(
    useCallback(() => {
      void revision;
      let vivo = true;
      setError(null);
      setDatos(null);
      if (!id) return;
      void detalleLiga(id, temporadaId)
        .then((resultado) => {
          if (!vivo) return;
          const clasif = clasificacion(resultado.ranking, resultado.temporada?.estado);
          const clave = `${id}:${resultado.temporada?.id ?? ""}`;
          if (ultima.current?.clave === clave) {
            if (clasif.mvp && ultima.current.mvp && clasif.mvp.user_id !== ultima.current.mvp)
              void vibrarMomento("mvp", preferencias.hapticos, `mvp:${clave}:${resultado.feed?.find(e => e.tipo === "mvp")?.id ?? clasif.mvp.user_id}`);
            if (resultado.temporada?.estado === "finalizada" && ultima.current.estado === "activa" && resultado.ranking.length)
              void vibrarMomento("campeon", preferencias.hapticos, `campeon:${clave}`);
          }
          ultima.current = { clave, mvp: clasif.mvp?.user_id, estado: resultado.temporada?.estado };
          setDatos(resultado);
          setObservada(resultado.temporada ? {liga:resultado.liga.id,temporada:resultado.temporada.id} : null);
          setNombre(resultado.liga.nombre);
          setDescripcion(resultado.liga.descripcion ?? "");
        })
        .catch((e) => vivo && setError(e));
      return () => {
        vivo = false;
      };
    }, [id, temporadaId, revision, preferencias.hapticos]),
  );
  const temporadaObservada=observada?.liga===id ? observada.temporada : null;
  const actualizarRanking = useCallback(() => setRevision(v => v + 1), []);
  const enVivo = useLigaEnVivo(id, temporadaObservada, actualizarRanking);
  const mvpId = datos ? clasificacion(datos.ranking, datos.temporada?.estado).mvp?.user_id : undefined;
  const permisos = permisosClub(datos);

  async function ejecutar(accion: () => Promise<void>) {
    if (ocupado) return;
    setOcupado(true);
    setError(null);
    try {
      await accion();
      setRevision((v) => v + 1);
    } catch (e) {
      setError(e);
    } finally {
      setOcupado(false);
    }
  }

  const numero = (valor: number) =>
    formatoNumero(Number(valor), preferencias.idioma, 2);

  return (
    <Pantalla
      titulo={datos?.liga.nombre ?? t("Liga")}
      subtitulo={datos?.temporada?.nombre ?? t("Sin temporada")}
      scrollRef={scroll} alMedirContenido={irAlDestino}
    >
      {!!error && (
        <Tarjeta>
          <Texto>{mensajeError(error)}</Texto>
          <ProtegerCuenta error={error} volver="liga" liga={id} seccion={destino ?? undefined} temporada={temporadaParam} />
          <Boton
            titulo={t("Reintentar")}
            onPress={() => setRevision((v) => v + 1)}
          />
        </Tarjeta>
      )}
      {!datos && !error && <Texto>{t("Cargando…")}</Texto>}
      {datos && (
        <>
          {datos.liga.puede_administrar && datos.liga.estado === "activa" && (
            <InvitacionClub key={datos.liga.id} ligaId={datos.liga.id} nombre={datos.liga.nombre} />
          )}
          <Tarjeta>
            <IdentidadClub ligaId={id} nombre={datos.liga.nombre} identidad={datos.liga.identidad} permitido={permisos.editarIdentidad} administrador={datos.liga.puede_administrar} alGuardar={actualizarRanking} />
            <Texto style={{ fontSize: 22, fontWeight: "800" }}>
              {t("Nuestro club de poker")}
            </Texto>
            <Texto suave>
              {datos.liga.descripcion ||
                t(
                  "Un grupo, muchas temporadas. El historial se queda en el club.",
                )}
            </Texto>
            <Texto suave>
              {t("{n} miembros", { n: datos.miembros.length })} ·{" "}
              {t(
                datos.liga.rol === "owner"
                  ? "Owner"
                  : datos.liga.rol === "admin"
                    ? "Administrador"
                    : "Miembro",
              )}
            </Texto>
          </Tarjeta>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {datos.temporadas.map((temporada) => (
              <Boton
                key={temporada.id}
                titulo={temporada.nombre}
                compacto
                secundario={temporada.id !== datos.temporada?.id}
                onPress={() => setTemporadaId(temporada.id)}
              />
            ))}
          </View>

          <View onLayout={e => { posiciones.current.ranking=e.nativeEvent.layout.y; }}><Seccion titulo={t("Ranking")} inicial>
            <Texto suave>{t(enVivo?"Ranking en vivo":"Podés actualizar el ranking manualmente.")}</Texto>
            <Boton titulo={t("Actualizar ranking")} compacto secundario disabled={ocupado} onPress={()=>setRevision(v=>v+1)} />
            <ClasificacionTemporada ranking={datos.ranking} temporada={datos.temporada} movimientos={datos.movimientos} />
            {datos.ranking.length === 0 ? (
              <Texto suave>
                {t(
                  "El ranking aparecerá al finalizar la primera partida de esta temporada.",
                )}
              </Texto>
            ) : (
              <Tarjeta style={{ padding: 12, gap: 0 }}>
                <View style={{ flexDirection: "row", paddingBottom: 8 }}>
                  <Texto suave style={{ width: 34 }}>
                    #
                  </Texto>
                  <Texto suave style={{ flex: 1 }}>
                    {t("Jugador")}
                  </Texto>
                  <Texto suave style={{ width: 38, textAlign: "right" }}>
                    {t("PJ")}
                  </Texto>
                  <Texto suave style={{ width: 38, textAlign: "right" }}>
                    {t("V")}
                  </Texto>
                  <Texto suave style={{ width: 42, textAlign: "right" }}>
                    {t("Podios")}
                  </Texto>
                  <Texto suave style={{ width: 58, textAlign: "right" }}>
                    {t("Pts")}
                  </Texto>
                </View>
                {datos.ranking.map((fila) => (
                  <View
                    key={fila.user_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 10,
                      borderTopWidth: 1,
                      borderColor: tema.borde,
                    }}
                  >
                    <Texto
                      style={{
                        width: 34,
                        color:
                          fila.posicion === 1 ? tema.acento : tema.textoFuerte,
                      }}
                    >
                      {fila.posicion}°
                    </Texto>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Texto numberOfLines={1} style={{ fontWeight: "700" }}>{fila.nombre}</Texto>
                      <TitulosJugador fila={fila} esMvp={mvpId===fila.user_id} />
                    </View>
                    <Texto style={{ width: 38, textAlign: "right" }}>
                      {fila.partidas}
                    </Texto>
                    <Texto style={{ width: 38, textAlign: "right" }}>
                      {fila.victorias}
                    </Texto>
                    <Texto style={{ width: 42, textAlign: "right" }}>
                      {fila.podios}
                    </Texto>
                    <Texto
                      style={{
                        width: 58,
                        textAlign: "right",
                        color: tema.acento,
                        fontWeight: "700",
                      }}
                    >
                      {numero(fila.puntos)}
                    </Texto>
                  </View>
                ))}
              </Tarjeta>
            )}
          </Seccion>

          </View><View onLayout={e => { posiciones.current.fecha=e.nativeEvent.layout.y; }}><Seccion titulo={t("Próxima fecha")} inicial>
            <ProximaFechaClub liga={datos.liga.id} fecha={datos.proxima_fecha} administrar={datos.liga.puede_administrar} activa={datos.liga.estado === "activa"} alCambiar={actualizarRanking} />
          </Seccion>

          </View><Seccion titulo={t("Racha")} inicial>
            <RachaClubSeccion racha={datos.racha} />
          </Seccion>

          <View onLayout={e => { posiciones.current.rivalidades=e.nativeEvent.layout.y; }}><Seccion titulo={t("Rivalidades")} inicial>
            <RivalidadesClub datos={datos.rivalidades} pique={datos.preferencias_avisos?.pique === true} />
          </Seccion>

          </View><Seccion titulo={t("Notificaciones del club")}>
            <PreferenciasAvisosClub liga={datos.liga.id} preferencias={datos.preferencias_avisos}
              actualizar={actualizarRanking} alGuardar={preferencias => setDatos(actual => actual ? { ...actual, preferencias_avisos: preferencias } : null)} />
          </Seccion>
          <Seccion titulo={t("Títulos automáticos")}>
            <Texto suave>{t("Méritos Free de esta temporada. Se recalculan con cada resultado.")}</Texto>
            <Texto>{t("MVP: puesto 1 de la temporada activa, con el mismo desempate del ranking.")}</Texto>
            <Texto>{t("TIBURÓN: al menos 5 partidas y victoria en el 50% o más.")}</Texto>
            <Texto>{t("REY DEL PODIO: al menos 5 partidas y top 3 en el 80% o más.")}</Texto>
          </Seccion>

          <Seccion titulo={t("Actividad del club")} inicial>
            <FeedClub eventos={datos.feed} />
          </Seccion>

          <Seccion titulo={t("Partidas")} inicial>
            {!!datos.temporada && <HistorialClub key={`${datos.temporada.id}:${revision}`} liga={id} temporada={datos.temporada.id} inicial={datos.partidas} hayMas={datos.historial_hay_mas === true} />}
          </Seccion>

          <Seccion titulo={t("Miembros")}>
            {datos.liga.puede_administrar && !permisos.editarTitulos && <Texto suave>{t("Los títulos personalizados requieren Plus vigente del owner. Los guardados siguen visibles.")}</Texto>}
            {datos.miembros.map((miembro) => (
              <View
                key={miembro.user_id}
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <Texto style={{ width: "100%" }}>
                  {miembro.nombre} ·{" "}
                  {t(
                    miembro.owner
                      ? "Owner"
                      : miembro.rol === "admin"
                        ? "Administrador"
                        : "Miembro",
                  )}
                </Texto>
                {datos.liga.soy_owner &&
                  datos.liga.puede_administrar &&
                  !miembro.owner && (
                    <Boton
                      titulo={t(
                        miembro.rol === "admin"
                          ? "Quitar admin"
                          : "Hacer admin",
                      )}
                      compacto
                      secundario
                      disabled={ocupado}
                      onPress={() =>
                        void ejecutar(() =>
                          cambiarRolLiga(
                            datos.liga.id,
                            miembro.user_id,
                            miembro.rol === "admin" ? "member" : "admin",
                          ),
                        )
                      }
                    />
                  )}
                {datos.liga.puede_administrar &&
                  !miembro.owner &&
                  (datos.liga.soy_owner || miembro.rol !== "admin") && (
                    <Boton
                      titulo={t("Quitar")}
                      compacto
                      secundario
                      disabled={ocupado}
                      onPress={() =>
                        Alert.alert(
                          t("Quitar miembro"),
                          t(
                            "Dejará de ver la liga, pero sus resultados históricos se conservan.",
                          ),
                          [
                            { text: t("Cancelar"), style: "cancel" },
                            {
                              text: t("Quitar"),
                              style: "destructive",
                              onPress: () =>
                                void ejecutar(() =>
                                  quitarMiembro(datos.liga.id, miembro.user_id),
                                ),
                            },
                          ],
                        )
                      }
                    />
                  )}
                <TituloPersonalizado ligaId={datos.liga.id} usuarioId={miembro.user_id} titulo={miembro.titulo_personalizado} permitido={permisos.editarTitulos} alGuardar={actualizarRanking} />
              </View>
            ))}
          </Seccion>

          {datos.liga.soy_owner && !datos.liga.puede_administrar && (
            <Tarjeta>
              <Texto style={{ fontWeight: "700" }}>
                {t("Liga en modo lectura")}
              </Texto>
              <Texto suave>
                {t(
                  "Tus datos siguen guardados. Protegé esta identidad para administrar tu club.",
                )}
              </Texto>
              <Boton
                titulo={t("Proteger mi cuenta")}
                onPress={() =>
                  router.push({
                    pathname: "/cuenta",
                    params: { volver: "liga", liga: datos.liga.id },
                  })
                }
              />
            </Tarjeta>
          )}

          {datos.liga.puede_administrar && (
            <Seccion titulo={t("Administrar liga")}>
              {datos.liga.soy_owner &&
                (editando ? (
                  <>
                    <Campo
                      etiqueta={t("Nombre de la liga")}
                      value={nombre}
                      onChangeText={setNombre}
                      maxLength={50}
                    />
                    <Boton
                      titulo={t("Guardar")}
                      disabled={ocupado || nombre.trim().length < 2}
                      onPress={() =>
                        void ejecutar(async () => {
                          await actualizarLiga(
                            datos.liga.id,
                            nombre,
                            datos.liga.estado === "archivada",
                          );
                          setEditando(false);
                        })
                      }
                    />
                    <Boton
                      titulo={t("Cancelar")}
                      secundario
                      onPress={() => setEditando(false)}
                    />
                  </>
                ) : (
                  <Boton
                    titulo={t("Editar nombre")}
                    secundario
                    onPress={() => setEditando(true)}
                  />
                ))}
              <Campo
                etiqueta={t("Descripción del club")}
                value={descripcion}
                onChangeText={setDescripcion}
                maxLength={280}
                multiline
              />
              <Boton
                titulo={t("Guardar descripción")}
                secundario
                disabled={ocupado}
                onPress={() =>
                  void ejecutar(() =>
                    actualizarClub(datos.liga.id, descripcion),
                  )
                }
              />

              {datos.temporada?.estado === "activa" ? (
                <>
                  <Boton
                    titulo={t("Crear partida para esta temporada")}
                    disabled={ocupado || datos.liga.estado === "archivada"}
                    onPress={() =>
                      router.push({
                        pathname: "/crear-sala",
                        params: {
                          temporada: datos.temporada!.id,
                          liga: datos.liga.nombre,
                          temporadaNombre: datos.temporada!.nombre,
                        },
                      })
                    }
                  />
                  <Boton
                    titulo={t("Finalizar temporada")}
                    secundario
                    disabled={ocupado}
                    onPress={() =>
                      Alert.alert(
                        t("Finalizar temporada"),
                        t(
                          "El ranking quedará guardado y luego podrás crear una temporada nueva.",
                        ),
                        [
                          { text: t("Cancelar"), style: "cancel" },
                          {
                            text: t("Finalizar"),
                            onPress: () =>
                              void ejecutar(() =>
                                finalizarTemporada(datos.temporada!.id),
                              ),
                          },
                        ],
                      )
                    }
                  />
                </>
              ) : (
                <>
                  <Campo
                    etiqueta={t("Nombre de la nueva temporada")}
                    value={nuevaTemporada}
                    onChangeText={setNuevaTemporada}
                    maxLength={50}
                    placeholder={t("Temporada 2027")}
                  />
                  <Boton
                    titulo={t("Crear temporada")}
                    disabled={
                      ocupado ||
                      nuevaTemporada.trim().length < 2 ||
                      datos.liga.estado === "archivada"
                    }
                    onPress={() =>
                      void ejecutar(async () => {
                        const nueva = await crearTemporada(
                          datos.liga.id,
                          nuevaTemporada,
                        );
                        setNuevaTemporada("");
                        setTemporadaId(nueva);
                      })
                    }
                  />
                </>
              )}

              {datos.liga.soy_owner && (
                <Boton
                  titulo={t(
                    datos.liga.estado === "archivada"
                      ? "Reactivar liga"
                      : "Archivar liga",
                  )}
                  secundario
                  disabled={ocupado}
                  onPress={() =>
                    void ejecutar(() =>
                      actualizarLiga(
                        datos.liga.id,
                        datos.liga.nombre,
                        datos.liga.estado !== "archivada",
                      ),
                    )
                  }
                />
              )}
            </Seccion>
          )}
        </>
      )}
    </Pantalla>
  );
}
