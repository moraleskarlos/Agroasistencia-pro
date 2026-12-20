/* ════════════════════════════════════════════════════════
   FICHAS-ENVIO.JS — Fichas que el trabajador envía por el QR (20-12-2026)
   Lo usan los dos lados:
     · app/FichaIngreso.html (el trabajador, desde su celular) → enviar()
     · Registro Personal → "Fichas recibidas" (la dueña)       → listar(), guardarTodas()

   HOY: se guarda en este navegador (clave agro_fichas_recibidas), así que
   para probar, el formulario se abre en el mismo navegador del sistema.
   AL MIGRAR A SUPABASE: solo cambia este archivo. enviar() pasa a llamar
   la función enviar_ficha(token, datos) — el formulario público solo puede
   AGREGAR fichas, nunca leerlas (ver supabase/esquema.sql).

   Ficha: { id, recibida_el (ISO), estado: 'pendiente'|'aprobada',
            origen: 'qr', datos: {…mismos campos de la ficha del trabajador},
            aprobada_el, trabajador_id }
   ════════════════════════════════════════════════════════ */
const FichasIngreso = (() => {
  const CLAVE = 'agro_fichas_recibidas';
  const leer  = () => (typeof Datos !== 'undefined' ? Datos.leer(CLAVE, []) : JSON.parse(localStorage.getItem(CLAVE) || '[]')) || [];
  const grabar = lista => (typeof Datos !== 'undefined' ? Datos.guardar(CLAVE, lista) : localStorage.setItem(CLAVE, JSON.stringify(lista)));

  /* El trabajador envía su ficha. Devuelve la ficha creada. */
  async function enviar(datos, opciones = {}){
    const ficha = {
      id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
      recibida_el: new Date().toISOString(),
      estado: 'pendiente',
      origen: 'qr',
      escaneo_cedula: !!opciones.escaneoCedula,
      datos,
    };
    const lista = leer();
    lista.push(ficha);
    grabar(lista);
    return ficha;
  }

  return {
    enviar,
    listar: () => leer(),
    guardarTodas: grabar,
    CLAVE,
  };
})();
