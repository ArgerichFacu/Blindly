const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx=(type,props)=>typeof type==='function'?type(props):({type,props});
const t=(s,args={})=>s.replace(/\{(\w+)\}/g,(_,k)=>String(args[k]));
const transpilar=archivo=>ts.transpileModule(fs.readFileSync(archivo,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const lib={};
vm.runInNewContext(transpilar('src/lib/logros.ts'),{exports:lib,require:name=>{if(name==='./sesion')return {asegurarSesion:async()=>{}};if(name==='./supabase')return {supabase:{}};throw Error(name);}});
const ui={};
vm.runInNewContext(transpilar('src/components/Logros.tsx'),{exports:ui,require:name=>{
  if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};
  if(name==='react')return {useCallback:f=>f,useState:v=>[v,()=>{}]};
  if(name==='react-native')return {View:'view'};
  if(name==='expo-router')return {useFocusEffect:()=>{}};
  if(name==='./Controles')return {Etiqueta:'label',Tarjeta:'card',Texto:'text'};
  if(name.includes('Preferencias'))return {usePreferencias:()=>({t,preferencias:{idioma:'es'},mensajeError:String})};
  if(name.includes('TemaContext'))return {useTema:()=>({tema:{acento:'gold',borde:'line',texto:'white'}})};
  if(name==='../lib/logros')return lib;
  throw Error(name);
}});
function nodos(n){if(!n)return [];if(Array.isArray(n))return n.flatMap(nodos);if(typeof n!=='object')return [n];return [n,...nodos(n.props?.children)];}
const texto=n=>nodos(n).filter(x=>typeof x==='string').join('');
const racha=(actual,extra={})=>({actual,mejor:Math.max(actual,extra.mejor??0),vence:'2026-11-08',en_riesgo:false,jugada_esta_semana:false,...extra});

// Catálogo fijo y criterios a la vista para los 8 logros.
assert.equal(lib.LOGROS_PERSONALES.length+lib.LOGROS_CLUB.length,8);
for(const id of [...lib.LOGROS_PERSONALES,...lib.LOGROS_CLUB]){const {nombre,criterio}=ui.textoLogro(id,t);assert.ok(nombre&&criterio,id);}
assert.deepEqual([...lib.ordenarLogros([{id:'racha_4'},{id:'revancha'},{id:'primera_mesa'},{id:'inventado'}]).map(l=>l.id)],['primera_mesa','revancha','racha_4'],'Orden del catálogo, ignora ids desconocidos');
assert.equal(lib.fechaDia('2026-11-08').getDate(),8,'Fecha de día sin corrimiento de huso');

// Racha: una "racha de 1" no se muestra; el aviso de vencimiento sólo en la última semana.
assert.equal(ui.LineaRacha({racha:racha(1)}),null);assert.equal(ui.LineaRacha({racha:null}),null);
assert.equal(texto(ui.LineaRacha({racha:racha(5)})),'Racha del club: 5 semanas');
assert.match(texto(ui.LineaRacha({racha:racha(5,{en_riesgo:true})})),/^Racha del club: 5 semanas · sigue si juegan antes del /);
let seccion=texto(ui.RachaClubSeccion({racha:{club:racha(0,{mejor:3}),mia:racha(0,{mejor:1})}}));
assert.ok(seccion.includes('Sin racha activa')&&seccion.includes('Mejor racha del club: 3 semanas'));assert.ok(!seccion.includes('Tu mejor racha'),'No muestra "1 semanas"');
seccion=texto(ui.RachaClubSeccion({racha:{club:racha(4,{jugada_esta_semana:true}),mia:racha(3)}}));
assert.ok(seccion.includes('4 semanas')&&seccion.includes('Esta semana ya cuenta.')&&seccion.includes('Tu racha: 3 semanas'));

// Recap: sólo lo ganado en esa partida, en orden fijo.
assert.equal(ui.LogrosNuevos({ids:[]}),null);
const nuevos=texto(ui.LogrosNuevos({ids:[{id:'revancha'},{id:'primera_victoria'}]}));
assert.ok(nuevos.startsWith('Logros de esta partida'));assert.ok(nuevos.indexOf('Primera victoria')<nuevos.indexOf('Revancha'));

// Pantallas conectadas, sin premios al azar ni push nuevos.
const fuente=f=>fs.readFileSync(f,'utf8');
assert.match(fuente('src/app/recap.tsx'),/<LogrosNuevos ids=\{logrosNuevos\}/);assert.match(fuente('src/app/recap.tsx'),/vibrarMomento\("logro"/);
assert.match(fuente('src/app/recap.tsx'),/FESTEJO_MS/,'No festeja recaps viejos');
assert.match(fuente('src/components/ResumenClub.tsx'),/<LineaRacha racha=\{detalle\?\.racha\?\.club\}/);
assert.match(fuente('src/app/liga.tsx'),/<RachaClubSeccion racha=\{datos\.racha\}/);
assert.match(fuente('src/app/puntuacion.tsx'),/<LogrosJugador \/>/);
assert.match(fuente('src/components/TarjetaRecap.tsx'),/Mi logro de la noche/);
const sql=fuente('supabase/migrations/20261230120000_rachas_logros.sql');
assert.doesNotMatch(sql,/random\(|gen_random/i,'Sin azar');assert.doesNotMatch(sql,/eventos_club|entregas_push/,'Sin avisos push nuevos');
console.log('Logros UI: catálogo de 8 con criterio visible, racha desde 2 semanas, aviso sólo al vencer, recap, pantallas conectadas y sin azar OK');
