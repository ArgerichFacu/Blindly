const {PGlite}=require('@electric-sql/pglite'),assert=require('node:assert/strict'),fs=require('node:fs');
const db=new PGlite(),uid=n=>`70000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const q=async(sql,args=[])=> (await db.query(sql,args)).rows;
async function como(n){await db.exec('reset role');await q("select set_config('request.jwt.claim.sub',$1,false)",[uid(n)]);await db.exec('set role authenticated');}
const archivo='supabase/migrations/20261230120000_rachas_logros.sql';
// 20:00 en Argentina (23:00 UTC) del lunes de la semana n, contando desde el lunes 5/10/2026.
const noche=(semana,dia=0)=>new Date(Date.UTC(2026,9,5+semana*7+dia,23)).toISOString();
(async()=>{
 await db.exec("create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key,is_anonymous boolean not null default false,banned_until timestamptz,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}'::jsonb); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; create publication supabase_realtime;");
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort())await db.exec(fs.readFileSync(`supabase/migrations/${file}`,'utf8'));
 for(let n=1;n<=9;n++)await q('insert into auth.users values($1,$2)',[uid(n),n===7]);
 await como(1);const {liga_id:club,temporada_id:season}=(await q("select crear_liga('Los Jueves','Octubre','Facu') v"))[0].v;
 await db.exec('reset role');
 for(let n=2;n<=7;n++)await q("insert into liga_miembros(liga_id,user_id,nombre) values($1,$2,$3)",[club,uid(n),`Socio ${n}`]);
 const logros=async(n)=>{await db.exec('reset role');return (await q('select logro,liga_id,sala_id from private.logros_jugador where user_id=$1 order by logro',[uid(n)]));};
 const ids=async(n)=>(await logros(n)).map(l=>l.logro);
 let numero=0;
 async function partida(puestos,{cuando,deClub=true,completa=true,duracion=3600000}={}){
  const sala=uid(100+(++numero));await db.exec('reset role');
  if(deClub)await q('insert into liga_partidas(sala_id,temporada_id,codigo_sala,finalizada_en,jugadores,duracion_ms) values($1,$2,$3,$4,$5,$6)',[sala,season,`L${String(numero).padStart(4,'0')}`,completa?cuando:null,puestos.length,duracion]);
  for(const [user,puesto] of puestos)await q('insert into puntuacion_partidas(sala_id,user_id,jugador_id,jugadores,stack_inicio,puesto,puntos,finalizada_en,temporada_id,duracion_ms) values($1,$2,$3,$4,1000,$5,1,$6,$7,$8)',
   [sala,uid(user),uid(5000+numero*10+user),puestos.length,completa?puesto:null,completa?cuando:null,deClub?season:null,duracion]);
  return sala;
 }

 // Semana: lunes a domingo en hora de Argentina.
 const semana=async(ts)=>(await q("select to_char(private.semana_ar($1),'YYYY-MM-DD') v",[ts]))[0].v;
 assert.equal(await semana('2026-10-12T02:59:00Z'),'2026-10-05','Domingo 23:59 en Argentina sigue en la semana anterior');
 assert.equal(await semana('2026-10-12T03:00:00Z'),'2026-10-12','Lunes 00:00 en Argentina abre semana nueva');
 const racha=async(semanas,hoy)=>(await q('select private.racha_semanas($1::date[],$2::date) v',[semanas,hoy]))[0].v;
 assert.deepEqual(await racha([],'2026-10-05'),{actual:0,mejor:0,vence:null,en_riesgo:false,jugada_esta_semana:false});
 let r=await racha(['2026-10-05','2026-10-19'],'2026-10-19');
 assert.deepEqual([r.actual,r.mejor,r.en_riesgo,r.jugada_esta_semana,r.vence],[2,2,false,true,'2026-11-08'],'Una semana de descanso no corta');
 r=await racha(['2026-10-05','2026-10-26'],'2026-10-26');assert.deepEqual([r.actual,r.mejor],[1,1],'Dos semanas sin jugar cortan');
 r=await racha(['2026-10-05','2026-10-12'],'2026-10-26');assert.deepEqual([r.actual,r.en_riesgo,r.vence],[2,true,'2026-11-01'],'Última semana para mantenerla');
 r=await racha(['2026-10-05','2026-10-12'],'2026-11-02');assert.deepEqual([r.actual,r.mejor,r.vence],[0,2,null],'Racha vencida conserva la mejor');

 // Partida suelta de dos: cuenta la primera mesa, no la victoria (anti dos celulares).
 await partida([[8,1],[9,2]],{deClub:false,cuando:noche(0)});
 assert.deepEqual(await ids(8),['primera_mesa']);assert.deepEqual(await ids(9),['primera_mesa']);

 // Club: 2 gana tres al hilo; 1 pierde tres veces contra 2 y después se toma revancha.
 const g1=await partida([[2,1],[1,2],[7,3],[3,4]],{cuando:noche(0),duracion:3*3600000});
 assert.deepEqual(await ids(1),['noche_larga','primera_mesa']);
 assert.deepEqual(await ids(2),['noche_larga','primera_mesa','primera_victoria']);
 await partida([[2,1],[1,2],[7,3],[3,4]],{cuando:noche(1)});
 assert.ok(!(await ids(2)).includes('tres_al_hilo'));
 await partida([[9,1],[8,2],[6,3]],{deClub:false,cuando:noche(2)});
 const g3=await partida([[2,1],[1,2],[7,3],[3,4]],{cuando:noche(3)});
 assert.deepEqual((await logros(2)).filter(l=>l.logro==='tres_al_hilo').map(l=>l.sala_id),[g3],'Tres victorias propias seguidas, aunque el club descanse una semana');
 assert.ok(!(await ids(1)).includes('racha_4'),'Tres semanas de juego todavía no son racha de 4');
 await partida([[1,1],[2,2]],{deClub:false,cuando:noche(3,1)});
 assert.ok(!(await ids(1)).includes('primera_victoria'),'Una victoria con dos jugadores no cuenta');
 const g4=await partida([[1,1],[2,2],[3,3],[7,4]],{cuando:noche(4)});
 const uno=await logros(1);
 assert.deepEqual(uno.filter(l=>['revancha','primera_victoria','racha_4'].includes(l.logro)).map(l=>[l.logro,l.sala_id,l.liga_id]),
  [['primera_victoria',g4,null],['racha_4',g4,club],['revancha',g4,null]]);
 assert.ok(!(await ids(3)).includes('revancha'),'Un invitado anónimo nunca habilita revancha');
 assert.ok((await ids(3)).includes('racha_4'),'Semanas 1, 2, 4 y 5 con una de descanso');

 // Partida abierta no cuenta; una mesa de 7 da mesa grande.
 await partida([[4,1],[5,2],[6,3]],{cuando:noche(5),completa:false});
 assert.deepEqual(await ids(4),[]);
 await partida([[4,1],[1,2],[2,3],[3,4],[5,5],[6,6],[8,7]],{cuando:noche(5)});
 assert.deepEqual((await ids(4)).filter(l=>l!=='primera_mesa'),['mesa_grande','primera_victoria']);
 assert.ok(!(await ids(8)).includes('diez_noches'),'Quien no es socio no suma logros de club');

 // Diez noches con el mismo club (1 ya lleva 5).
 for(let k=0;k<4;k++)await partida([[1,2],[5,1]],{cuando:noche(6,k)});
 assert.ok(!(await ids(1)).includes('diez_noches'),'Nueve noches no alcanzan');
 const g10=await partida([[1,2],[5,1]],{cuando:noche(6,4)});
 assert.deepEqual((await logros(1)).filter(l=>l.logro==='diez_noches').map(l=>[l.sala_id,l.liga_id]),[[g10,club]]);
 const antes=(await q('select count(*)::int n from private.logros_jugador'))[0].n;

 // Lectura: sólo por RPC, cada uno lo suyo.
 await como(1);
 const mios=(await q('select mis_logros() v'))[0].v;
 assert.deepEqual(mios.personales.map(l=>l.id).sort(),['noche_larga','primera_mesa','primera_victoria','revancha']);
 assert.equal(mios.clubes.length,1);assert.equal(mios.clubes[0].noches,10);assert.equal(mios.clubes[0].nombre,'Los Jueves');
 assert.deepEqual(mios.clubes[0].logros.map(l=>l.id),['racha_4','diez_noches']);
 assert.deepEqual(Object.keys(mios.clubes[0].racha).sort(),['actual','en_riesgo','jugada_esta_semana','mejor','vence']);
 assert.equal(mios.clubes[0].racha.mejor,6,'Semanas 1, 2, 4, 5, 6 y 7: mejor racha personal');
 const detalle=(await q('select detalle_liga($1) v',[club]))[0].v;
 assert.equal(detalle.racha.club.mejor,6,'El club jugó las semanas 1, 2, 4, 5, 6 y 7');
 assert.equal(detalle.racha.club.actual,0,'Octubre quedó lejos: la racha actual está cortada');
 assert.ok(Array.isArray(detalle.rivalidades.rivales)&&Array.isArray(detalle.feed),'No pisa rivalidades ni feed');
 await assert.rejects(q('select * from private.logros_jugador'),/permission denied/);
 await assert.rejects(q('select private.otorgar_logros_sala($1)',[g1]),/permission denied/);
 await como(9);assert.deepEqual((await q('select mis_logros() v'))[0].v.clubes,[],'Sin club no ve clubes ajenos');
 await como(8);await assert.rejects(q('select detalle_liga($1) v',[club]),/LIGA_NO_DISPONIBLE/);

 // Re-ejecutar la migración no rompe ni duplica; el backfill reconstruye lo mismo en orden.
 await db.exec('reset role');await db.exec(fs.readFileSync(archivo,'utf8'));
 assert.equal((await q('select count(*)::int n from private.logros_jugador'))[0].n,antes);
 await q('delete from private.logros_jugador');await db.exec(fs.readFileSync(archivo,'utf8'));
 assert.equal((await q('select count(*)::int n from private.logros_jugador'))[0].n,antes,'Backfill completo');
 assert.equal((await logros(1)).find(l=>l.logro==='primera_mesa').sala_id,g1,'Backfill respeta la primera partida real');
 assert.equal((await logros(2)).find(l=>l.logro==='tres_al_hilo').sala_id,g3);
 assert.equal((await q("select count(*)::int n from pg_trigger where tgname in ('logros_puntuacion','logros_liga_partida')"))[0].n,2);

 // Borrar la cuenta borra sus logros.
 await q('delete from auth.users where id=$1',[uid(9)]);
 assert.equal((await q('select count(*)::int n from private.logros_jugador where user_id=$1',[uid(9)]))[0].n,0);
 console.log('Logros SQL: semana argentina, tolerancia de racha, anti dos celulares, revancha privada, club, lectura por RPC, idempotencia, backfill y borrado OK');
 await db.close();
})().catch(async e=>{console.error(e);await db.close();process.exitCode=1;});
