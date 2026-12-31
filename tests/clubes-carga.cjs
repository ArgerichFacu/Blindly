// Ejecuta useClubes ya pasado por React Compiler, como en la build real: transpilar
// sólo TypeScript no detecta las dependencias que el compilador descarta.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), ts = require("typescript");
const { createRequire } = require("node:module");
const desdeExpo = createRequire(require.resolve("expo/package.json")), desdePreset = createRequire(desdeExpo.resolve("babel-preset-expo"));
const babel = desdePreset("@babel/core"), compilador = desdePreset.resolve("babel-plugin-react-compiler");

const fuente = fs.readFileSync("src/lib/useClubes.ts", "utf8");
const compilado = babel.transformSync(fuente, { filename: "useClubes.ts", configFile: false, babelrc: false, parserOpts: { plugins: ["typescript"] }, plugins: [compilador] }).code;
const codigo = ts.transpileModule(compilado, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

const esperar = () => new Promise(r => setImmediate(r));
const iguales = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

function escenario() {
  const celdas = [], pendientes = [], exportsModulo = {};
  let indice = 0, sucio = false, resultado, emitir, consultas = 0, fallar = false;
  const celda = crear => { const i = indice++; return celdas[i] ??= crear(); };
  const efecto = (fn, deps) => {
    const c = celda(() => ({}));
    if (iguales(c.deps, deps)) return;
    c.deps = deps; pendientes.push(() => { c.limpiar?.(); c.limpiar = fn(); });
  };
  const react = {
    useState: inicial => { const c = celda(() => ({ v: inicial })); c.set ??= n => { const v = typeof n === "function" ? n(c.v) : n; if (!Object.is(v, c.v)) { c.v = v; sucio = true; } }; return [c.v, c.set]; },
    useRef: inicial => celda(() => ({ current: inicial })),
    useCallback: (fn, deps) => { const c = celda(() => ({})); if (!iguales(c.deps, deps)) { c.fn = fn; c.deps = deps; } return c.fn; },
    useEffect: efecto,
  };
  const usuario = { id: "yo" }, liga = { id: "club" };
  const mocks = {
    react,
    "react/compiler-runtime": { c: n => celda(() => Array(n).fill(Symbol.for("react.memo_cache_sentinel"))) },
    "expo-router": { useFocusEffect: fn => efecto(fn, [fn]) },
    "@react-native-async-storage/async-storage": { __esModule: true, default: { getItem: async () => null } },
    "./sesion": { asegurarSesion: async () => usuario },
    "./supabase": { supabase: { auth: { onAuthStateChange: cb => { emitir = cb; return { data: { subscription: { unsubscribe() {} } } }; } } } },
    "./identidad": { identidadUsuario: () => ({ recuperable: true }) },
    "./ligas": { misLigas: async () => { consultas++; if (fallar) throw new Error("SIN_RED"); return [liga]; }, detalleLiga: async () => ({ liga, temporada: { id: "t1" } }) },
    "./seleccionLiga": { elegirLigaHome: ligas => ligas[0] ?? null },
    "./useLigaEnVivo": { useLigaEnVivo: () => false },
  };
  vm.runInNewContext(codigo, { exports: exportsModulo, Symbol, Promise, require: k => { assert.ok(k in mocks, k); return mocks[k]; } });
  async function asentar() {
    for (let i = 0; i < 30; i++) {
      if (sucio || !resultado) { sucio = false; indice = 0; resultado = exportsModulo.useClubes(true); }
      while (pendientes.length) pendientes.shift()();
      await esperar();
    }
    assert.equal(sucio, false, "la carga se estabiliza, sin renders en bucle");
  }
  return { asentar, ver: () => resultado, consultas: () => consultas, emitir: (e, id) => emitir(e, id ? { user: { id } } : null), red: ok => { fallar = !ok; },
    async montar() { indice = 0; resultado = exportsModulo.useClubes(true); while (pendientes.length) pendientes.shift()(); } };
}

(async () => {
  // Arranque en frío: Supabase avisa la sesión con la primera carga ya en curso.
  const frio = escenario();
  await frio.montar(); frio.emitir("INITIAL_SESSION", "yo"); await frio.asentar();
  assert.equal(frio.ver().datos?.elegida, "club", "Tus clubes no puede quedar en Cargando… al abrir la app");

  const antes = frio.consultas();
  frio.ver().recargar(); await frio.asentar();
  assert.equal(frio.consultas(), antes + 1, "recargar vuelve a pedir los clubes una sola vez");

  frio.emitir("TOKEN_REFRESHED", "yo"); await frio.asentar();
  assert.equal(frio.consultas(), antes + 1, "renovar el token no recarga");

  // Reintentar después de un error de red.
  const caido = escenario(); caido.red(false);
  await caido.montar(); caido.emitir("INITIAL_SESSION", "yo"); await caido.asentar();
  assert.ok(caido.ver().error, "el error se muestra");
  caido.red(true); caido.ver().recargar(); await caido.asentar();
  assert.equal(caido.ver().error, null);
  assert.equal(caido.ver().datos?.elegida, "club", "Reintentar recupera los clubes");
  console.log("Carga de clubes con React Compiler: arranque en frío, recarga y reintento OK");
})().catch(e => { console.error(e); process.exit(1); });
