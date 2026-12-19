/* ════════════════════════════════════════════════════════
   DATOS.JS — Capa única de datos (Paso E2, 18-12-2026)
   Todo el sistema lee y guarda por aquí, nunca directo en
   localStorage. Hoy guarda en el navegador; al migrar a
   Supabase solo cambia este archivo (ver supabase/LEEME.md).

   API:
     Datos.leer(clave, defecto)   → valor guardado (JSON) o defecto
     Datos.guardar(clave, valor)  → guarda el valor como JSON
     Datos.leerTexto(clave)       → texto crudo (o null)
     Datos.guardarTexto(clave, t) → guarda texto crudo
     Datos.borrar(clave)
     Datos.claves(prefijo)        → claves guardadas que empiezan con prefijo

   Claves SOLO_LOCALES: son de la sesión o de la pantalla de este
   navegador; seguirán en el navegador aun después de migrar.
   ════════════════════════════════════════════════════════ */
const Datos = (() => {
  const SOLO_LOCALES = ['agro_sesion','agro_sesion_app','agro_login_bloqueo','agro_sidebar_colapsado',
                        'agro_ultimo_respaldo','rp_borrador_trabajador'];
  const ls = () => { try{ return window.localStorage; }catch(e){ return null; } };

  function leerTexto(clave){
    try{ return ls()?.getItem(clave) ?? null; }catch(e){ return null; }
  }
  function leer(clave, defecto = null){
    const raw = leerTexto(clave);
    if(raw === null || raw === undefined) return defecto;
    try{ return JSON.parse(raw); }catch(e){ return defecto; }
  }
  function guardarTexto(clave, texto){
    ls().setItem(clave, texto);
  }
  function guardar(clave, valor){
    guardarTexto(clave, JSON.stringify(valor));
  }
  function borrar(clave){
    try{ ls()?.removeItem(clave); }catch(e){}
  }
  function claves(prefijo = ''){
    const s = ls(); if(!s) return [];
    const out = [];
    for(let i = 0; i < s.length; i++){
      const k = s.key(i);
      if(k && k.startsWith(prefijo)) out.push(k);
    }
    return out;
  }
  return { leer, guardar, leerTexto, guardarTexto, borrar, claves, SOLO_LOCALES };
})();
