/* ════ QR ════ */

/* QR-008: registro de credenciales realmente impresas (no solo previsualizadas).
   Estructura en localStorage: [{ id, rut, fecha }] — una entrada por trabajador,
   se actualiza la fecha si se vuelve a imprimir.

   ✅ RUT vs ID: el registro ahora se identifica por el id del trabajador.
   Se sigue guardando también el rut, y se reconocen las entradas viejas
   (que solo traían rut) para no perder las credenciales ya registradas:
   al volver a imprimir, esa entrada vieja se actualiza con su id. */
function _credencialesQR(){
  return Datos.leer('credenciales_qr', []);
}

function _coincideCredencialQR(c, t){
  if(c.id) return c.id === t.id;
  return c.rut === t.rut; // entrada vieja, solo con rut
}

function _tieneCredencialQR(t){
  return _credencialesQR().some(c => _coincideCredencialQR(c, t));
}

function _registrarCredencialesQR(lista){
  const registro = _credencialesQR();
  const hoy = hoyISO();
  lista.forEach(t => {
    const existente = registro.find(c => _coincideCredencialQR(c, t));
    if(existente){ existente.id = t.id; existente.rut = t.rut; existente.fecha = hoy; }
    else registro.push({ id: t.id, rut: t.rut, fecha: hoy });
  });
  Datos.guardar('credenciales_qr', registro);
}

/* Mandante actual: el del contrato vigente (con anexos de cambio de
   lugar), si no el de la ficha. */
function _mandanteQR(t){
  const c = typeof _contratoVigenteTrabajador === 'function' ? _contratoVigenteTrabajador(t.id) : null;
  const id = c?.mandante_actual_id || c?.mandante_id;
  return (id && (empresas || []).find(e => e.id === id)) || findMandante(t);
}
function _fechaCredencialQR(t){
  return _credencialesQR().find(c => _coincideCredencialQR(c, t))?.fecha || '';
}

/* Texto del QR: "RUT#APELLIDOS NOMBRES" (formato del fotocheck que ya lee
   la App de asistencia), en mayúsculas y sin tildes para cualquier lector. */
function _textoQR(t){
  const p = typeof partesNombreTrabajador === 'function' ? partesNombreTrabajador(t) : null;
  const nombre = p ? [p.paterno, p.materno, p.nombres].filter(Boolean).join(' ') : (t.nombre || '');
  const rut = String(t.rut || '').replace(/\./g, '').toUpperCase();
  const limpio = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z ]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  return limpio ? `${rut}#${limpio}` : rut;
}

/* QR dibujado en el propio sistema (js/vendor/qrcode.js): sin internet
   y sin enviar el RUT a servicios externos. */
function _svgQR(texto){
  if(typeof qrcode !== 'function') return '<div style="font-size:11px;color:#B42318;">QR no disponible</div>';
  const q = qrcode(0, 'M');
  q.addData(texto);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

let _qrFiltroLista = [];

function _listaQRFiltrada(){
  const fEmp     = document.getElementById('qr-filtro-empresa')?.value || '';
  const fEmpProp = document.getElementById('qr-filtro-empresa-propia')?.value || '';
  const fCred    = document.getElementById('qr-filtro-credencial')?.value || '';
  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(document.getElementById('qr-buscar')?.value) : (document.getElementById('qr-buscar')?.value || '').toLowerCase();
  const qRut = q.replace(/[.\-\s]/g, ''), qEsRut = /^[0-9k]+$/.test(qRut);
  return trabajadores.filter(t => t.estado === 'activo').filter(t => {
    if(fEmpProp && t.empresa_propia_id !== fEmpProp) return false;
    if(fEmp){ const m = _mandanteQR(t); if(!(m && (m.id === fEmp || m.rut === fEmp))) return false; }
    if(fCred === 'pendiente' && _tieneCredencialQR(t)) return false;
    if(fCred === 'impresa' && !_tieneCredencialQR(t)) return false;
    if(q && !_normBusqTrab(t.nombre).includes(q) && !(qEsRut && _rutLimpioTrab(t.rut).includes(qRut))) return false;
    return true;
  }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}

function _filtrarCredencialQR(v){
  const h = document.getElementById('qr-filtro-credencial'); if(h) h.value = v;
  cargarListaQR();
}
function limpiarFiltrosQR(){
  ['qr-buscar','qr-filtro-empresa','qr-filtro-empresa-propia','qr-filtro-credencial'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  cargarListaQR();
}

function cargarListaQR(){
  const selEP = document.getElementById('qr-filtro-empresa-propia'); if(selEP?.options[0]) selEP.options[0].text = 'Todas';
  const selM  = document.getElementById('qr-filtro-empresa');        if(selM?.options[0])  selM.options[0].text  = 'Todos';
  const marcadosAntes = new Set([...document.querySelectorAll('.qr-check:checked')].map(c => c.dataset.id));

  const activos = trabajadores.filter(t => t.estado === 'activo');
  const impresas = activos.filter(t => _tieneCredencialQR(t)).length;
  const fCred = document.getElementById('qr-filtro-credencial')?.value || '';
  const chips = document.getElementById('qr-chips');
  if(chips){
    chips.innerHTML = [['', 'Todas', activos.length], ['pendiente', 'Pendientes', activos.length - impresas], ['impresa', 'Impresas', impresas]]
      .map(([v, txt, n]) => `<button type="button" class="ce-chip${fCred === v ? ' on' : ''}" onclick="_filtrarCredencialQR('${v}')">${txt} <b>${n}</b></button>`).join('');
  }

  const lista = _listaQRFiltrada();
  _qrFiltroLista = lista;
  const el = document.getElementById('qr-lista');
  if(!el) return;
  if(!lista.length){
    el.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--texto3);">${activos.length ? '🔍 Sin resultados para los filtros' : 'Sin trabajadores activos'}</td></tr>`;
    _actualizarSeleccionQR();
    return;
  }
  el.innerHTML = lista.map(t => {
    const emp = getEmpresaEmpleadora(t.empresa_propia_id);
    const man = _mandanteQR(t);
    const fecha = _fechaCredencialQR(t);
    return `<tr>
      <td style="text-align:center;"><input type="checkbox" class="qr-check" data-id="${t.id}" ${marcadosAntes.has(t.id) ? 'checked' : ''} onchange="_actualizarSeleccionQR()" style="width:16px;height:16px;accent-color:var(--t-acento);cursor:pointer;"></td>
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t.nombre}</div><div class="tf-rut">${t.rut}</div></td>
      <td style="font-size:13.5px;">${t.funcion_cargo || '—'}</td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${emp?.razon_social || emp?.nombre || '—'}</td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${man?.nombre || '—'}</td>
      <td>${fecha ? `<span class="badge badge-verde" style="white-space:nowrap;">Impresa ${fmtFecha(fecha)}</span>` : (_tieneCredencialQR(t) ? '<span class="badge badge-verde">Impresa</span>' : '<span class="badge badge-gris">Pendiente</span>')}</td>
      <td style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" onclick="generarQRIndividual('${t.id}')"><i class="ti ti-qrcode"></i> Ver credencial</button></td>
    </tr>`;
  }).join('');
  _actualizarSeleccionQR();
}

function _actualizarSeleccionQR(){
  const marcados = document.querySelectorAll('.qr-check:checked').length;
  const todas = document.querySelectorAll('.qr-check').length;
  const all = document.getElementById('qr-check-all');
  if(all){ all.checked = todas > 0 && marcados === todas; all.indeterminate = marcados > 0 && marcados < todas; }
  const btn = document.getElementById('qr-btn-generar');
  if(btn) btn.innerHTML = `<i class="ti ti-qrcode"></i> Generar credenciales${marcados ? ` (${marcados})` : ''}`;
  const aviso = document.getElementById('qr-sel-aviso');
  if(!aviso) return;
  aviso.style.display = marcados ? 'flex' : 'none';
  aviso.innerHTML = marcados ? `<span><strong>${marcados} ${marcados === 1 ? 'trabajador marcado' : 'trabajadores marcados'}</strong> para generar credencial.</span>
    <button type="button" class="ce-limpiar" onclick="seleccionarTodosQR(false)">Desmarcar</button>` : '';
}

/* Credencial tamaño tarjeta estándar (8,56 × 5,4 cm), horizontal. */
const QR_CSS_CREDENCIAL = `
  .cred{width:8.56cm;height:5.4cm;border:1.2px solid #0B1218;border-radius:10px;overflow:hidden;background:#fff;display:flex;flex-direction:column;box-sizing:border-box;font-family:'Atkinson Hyperlegible','Segoe UI',Arial,sans-serif;color:#0B1218;page-break-inside:avoid;break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .cred-h{background:#0F5E6E;color:#fff;padding:5px 10px;font-size:11px;font-weight:700;display:flex;justify-content:space-between;align-items:center;gap:8px}
  .cred-h span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cred-h span:last-child{font-weight:400;flex-shrink:0}
  .cred-b{flex:1;display:flex;gap:10px;padding:7px 10px;align-items:center;min-height:0}
  .cred-qr{width:3cm;height:3cm;flex-shrink:0}
  .cred-qr svg{width:100%;height:100%;display:block}
  .cred-n{font-size:13.5px;font-weight:700;line-height:1.2}
  .cred-r{font-size:12.5px;margin-top:4px;font-variant-numeric:tabular-nums}
  .cred-c{font-size:11px;color:#3A4651;margin-top:5px}
  .cred-f{background:#E3F0F2;color:#0A4753;font-size:9.5px;padding:4px 10px;display:flex;justify-content:space-between;gap:8px}
  .cred-f span:first-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cred-f span:last-child{flex-shrink:0}`;

function _tarjetaQR(t, fechaEmision){
  const emp = getEmpresaEmpleadora(t.empresa_propia_id);
  const man = _mandanteQR(t);
  const empNom = emp?.razon_social || emp?.nombre || 'Empresa';
  return `<div class="cred">
    <div class="cred-h"><span>${empNom}</span><span>Credencial</span></div>
    <div class="cred-b">
      <div class="cred-qr">${_svgQR(_textoQR(t))}</div>
      <div style="min-width:0;"><div class="cred-n">${t.nombre}</div><div class="cred-r">RUT ${t.rut}</div><div class="cred-c">${t.funcion_cargo || ''}</div></div>
    </div>
    <div class="cred-f"><span>${man ? 'Mandante: ' + man.nombre : ''}</span><span>Emitida ${fmtFecha(fechaEmision || hoyISO())}</span></div>
  </div>`;
}

/* Ver credencial de un solo trabajador — abre el modal directamente */
function generarQRIndividual(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t){ toast('⚠️ Trabajador no encontrado', 'error'); return; }
  abrirModalQR([t]);
}

/* Ver/generar credenciales de los trabajadores marcados */
function generarTodosQR(){
  const checks = [...document.querySelectorAll('.qr-check:checked')];
  if(!checks.length){ toast('⚠️ Marca al menos un trabajador', 'error'); return; }
  abrirModalQR(checks.map(cb => trabajadores.find(t => t.id === cb.dataset.id)).filter(Boolean));
}

function seleccionarTodosQR(val){
  document.querySelectorAll('.qr-check').forEach(c => c.checked = val);
  _actualizarSeleccionQR();
}

/* ════════════════════════════════════════════════════════
   MODAL DE VISTA PREVIA
   ════════════════════════════════════════════════════════ */
let _trabajadores_modal_qr = [];

function abrirModalQR(lista){
  _trabajadores_modal_qr = lista;
  const modal = document.getElementById('modal-qr-preview');
  const cont  = document.getElementById('qr-modal-cards');
  const contador = document.getElementById('qr-modal-contador');
  if(!modal || !cont) return;
  cont.innerHTML = `<style>${QR_CSS_CREDENCIAL}</style>` + lista.map(t => _tarjetaQR(t)).join('');
  const hojas = Math.ceil(lista.length / 8);
  if(contador) contador.textContent = `${lista.length} credencial${lista.length !== 1 ? 'es' : ''} · ${hojas} hoja${hojas !== 1 ? 's' : ''} carta (8 por hoja)`;
  modal.style.display = 'flex';
}

function cerrarModalQR(){
  const modal = document.getElementById('modal-qr-preview');
  if(modal) modal.style.display = 'none';
  _trabajadores_modal_qr = [];
}

/* Hoja carta: 2 columnas × 4 filas = 8 credenciales, con línea de corte.
   (10 por hoja no cabe: 5 × 5,4 cm = 27 cm deja menos de 1 cm de margen
   y la mayoría de las impresoras lo corta.) */
function imprimirQRDesdeModal(){
  if(!_trabajadores_modal_qr.length){ toast('⚠️ Nada para imprimir', 'error'); return; }
  const lista = _trabajadores_modal_qr.slice();
  const hojas = [];
  for(let i = 0; i < lista.length; i += 8) hojas.push(lista.slice(i, i + 8));

  const win = window.open('', '_blank');
  if(!win){ toast('⚠️ El navegador bloqueó la ventana de impresión', 'error'); return; }
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Credenciales QR</title>
    <style>
      @page{size:letter;margin:1.2cm 1.4cm}
      body{margin:0;background:#fff}
      .hoja{display:grid;grid-template-columns:repeat(2,auto);gap:0.3cm 0.6cm;justify-content:center;break-after:page}
      .hoja:last-child{break-after:auto}
      .corte{border:1px dashed #9AA4AE;padding:0.1cm;border-radius:12px;break-inside:avoid}
      .no-print{font-family:Arial,sans-serif;margin:12px 0 18px;display:flex;gap:10px;justify-content:center}
      .no-print button{padding:10px 22px;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer}
      @media print{.no-print{display:none}}
      ${QR_CSS_CREDENCIAL}
    </style></head><body>
    <div class="no-print">
      <button onclick="window.print()" style="background:#0F5E6E;color:#fff;border:none;">🖨️ Imprimir / Guardar PDF</button>
      <button onclick="window.close()" style="background:#fff;border:1.5px solid #6B7682;color:#0B1218;">Cerrar</button>
    </div>
    ${hojas.map(h => `<div class="hoja">${h.map(t => `<div class="corte">${_tarjetaQR(t)}</div>`).join('')}</div>`).join('')}
    <script>window.onload = () => setTimeout(() => window.print(), 200);<\/script>
    </body></html>`);
  win.document.close();

  // Se marca "Impresa" al apretar Imprimir (no al solo mirarla).
  _registrarCredencialesQR(lista);
  cerrarModalQR();
  seleccionarTodosQR(false);
  cargarListaQR();
}
