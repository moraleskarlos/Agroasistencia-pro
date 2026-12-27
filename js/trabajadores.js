/* ════ TRABAJADORES ════ */

/* Texto para buscar sin importar tildes, ñ, mayúsculas, puntos ni guion. */
function _normBusqTrab(s){
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
function _rutLimpioTrab(s){ return _normBusqTrab(s).replace(/[.\-\s]/g, ''); }

/* Lista filtrada (la misma que se ve en pantalla y la que baja el Excel). */
function _listaTrabajadoresFiltrada(){
  const fEmp    = document.getElementById('filtro-empresa')?.value || '';
  const fEmpProp= document.getElementById('filtro-empresa-propia')?.value || '';
  const fEst    = document.getElementById('filtro-estado')?.value  || '';
  const modo    = document.getElementById('filtro-ingreso-modo')?.value || 'mes';
  const fMes    = modo === 'mes' ? (document.getElementById('filtro-ingreso-mes')?.value || '') : '';
  const fFecha  = modo === 'dia' ? (document.getElementById('filtro-fecha-ingreso')?.value || '') : '';
  const q       = _normBusqTrab(document.getElementById('buscar-trab')?.value);
  const qRut    = q.replace(/[.\-\s]/g, '');
  const qEsRut  = /^[0-9k]+$/.test(qRut);

  return trabajadores.filter(t => {
    const m = findMandante(t);
    if(fEmp && !((m?.id === fEmp) || (m?.rut === fEmp) || (t.mandante_id === fEmp))) return false;
    if(fEmpProp && t.empresa_propia_id !== fEmpProp) return false;
    if(fEst && t.estado !== fEst) return false;
    if(fMes && !(t.fecha_ingreso || '').startsWith(fMes)) return false;
    if(fFecha && t.fecha_ingreso !== fFecha) return false;
    if(q){
      const enNombre = _normBusqTrab(t.nombre).includes(q);
      const enRut    = qEsRut && _rutLimpioTrab(t.rut).includes(qRut);
      if(!enNombre && !enRut) return false;
    }
    return true;
  });
}

function _cambiarModoIngresoTrab(){
  const dia = document.getElementById('filtro-ingreso-modo')?.value === 'dia';
  const m = document.getElementById('filtro-ingreso-mes'), d = document.getElementById('filtro-fecha-ingreso');
  if(m) m.style.display = dia ? 'none' : '';
  if(d) d.style.display = dia ? '' : 'none';
  cargarTrabajadores();
}

function _filtrarEstadoTrab(est){
  const h = document.getElementById('filtro-estado'); if(h) h.value = est;
  cargarTrabajadores();
}

function limpiarFiltrosTrab(){
  ['buscar-trab','filtro-empresa-propia','filtro-empresa','filtro-ingreso-mes','filtro-fecha-ingreso','filtro-estado'].forEach(id => {
    const el = document.getElementById(id); if(el) el.value = '';
  });
  const modo = document.getElementById('filtro-ingreso-modo'); if(modo){ modo.value = 'mes'; }
  _cambiarModoIngresoTrab(); // también recarga la lista
}
function limpiarFiltroFecha(){ limpiarFiltrosTrab(); } // compatibilidad

function cargarTrabajadores(){
  // Textos cortos para los chips ("Empresa: Todas", "Mandante: Todos")
  const selEP = document.getElementById('filtro-empresa-propia'); if(selEP?.options[0]) selEP.options[0].text = 'Todas';
  const selM  = document.getElementById('filtro-empresa');        if(selM?.options[0])  selM.options[0].text  = 'Todos';
  // Meses de ingreso que existen (más reciente primero)
  const selMes = document.getElementById('filtro-ingreso-mes');
  if(selMes && selMes.tagName === 'SELECT'){
    const val = selMes.value;
    const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
    const meses = [...new Set(trabajadores.map(t => (t.fecha_ingreso || '').slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();
    selMes.innerHTML = '<option value="">Todos</option>' + meses.map(m => `<option value="${m}">${MESES[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join('');
    if(val && meses.includes(val)) selMes.value = val;
  }

  // Los marcados se conservan al refiltrar (solo los que siguen visibles)
  const marcadosAntes = new Set([...document.querySelectorAll('.trab-check:checked')].map(c => c.dataset.id));

  const lista = _listaTrabajadoresFiltrada();

  // KPIs (sistema completo)
  const total   = trabajadores.length;
  const activos = trabajadores.filter(t => t.estado === 'activo').length;
  const inact   = total - activos;
  const kT = document.getElementById('kpi-t-total');
  const kA = document.getElementById('kpi-t-activos');
  const kI = document.getElementById('kpi-t-inactivos');
  if(kT) kT.textContent = total;
  if(kA) kA.textContent = activos;
  if(kI) kI.textContent = inact;

  // Chips de estado con su número
  const fEst = document.getElementById('filtro-estado')?.value || '';
  const chips = document.getElementById('trab-chips-estado');
  if(chips){
    chips.innerHTML = [['', 'Todos', total], ['activo', 'Activos', activos], ['inactivo', 'Inactivos', inact]]
      .map(([v, txt, n]) => `<button type="button" class="ce-chip${fEst === v ? ' on' : ''}" onclick="_filtrarEstadoTrab('${v}')">${txt} <b>${n}</b></button>`).join('');
  }

  const tbody = document.getElementById('tbody-trabajadores');
  if(!tbody) return;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--texto3);">
      ${total === 0 ? '📋 Sin trabajadores — ve a Registro Personal' : '🔍 Sin resultados para los filtros'}
    </td></tr>`;
    _actualizarSeleccionTrab();
    return;
  }

  tbody.innerHTML = lista.map((t) => {
    const mandante      = findMandante(t);
    const empEmpleadora = getEmpresaEmpleadora(t.empresa_propia_id);
    const activo        = t.estado !== 'inactivo';
    return `<tr>
      <td style="text-align:center;width:36px;">
        <input type="checkbox" class="trab-check" data-id="${t.id}" data-rut="${t.rut}" ${marcadosAntes.has(t.id) ? 'checked' : ''}
          onchange="_actualizarSeleccionTrab()" title="Marcar para descargar en el Excel"
          style="width:16px;height:16px;accent-color:var(--t-acento);cursor:pointer;">
      </td>
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t.nombre || '—'}</div><div class="tf-rut">${t.rut || '—'}</div></td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${empEmpleadora?.razon_social || empEmpleadora?.nombre || '—'}</td>
      <td style="font-size:13.5px;white-space:nowrap;">${t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'}</td>
      <td style="font-size:13.5px;">${t.nacionalidad || '—'}</td>
      <td style="font-size:13.5px;">${t.funcion_cargo || '—'}</td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${mandante ? mandante.nombre : '—'}</td>
      <td><span class="badge ${activo ? 'badge-verde' : 'badge-gris'}">${activo ? 'Activo' : 'Inactivo'}</span></td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" onclick="editarTrabajador('${t.id}')" title="Editar datos"><i class="ti ti-edit"></i> Editar</button>
        <button class="btn btn-secondary btn-sm" onclick="verPerfilTrabajador('${t.id}')" title="Ficha del trabajador: datos, carpeta laboral, baja"><i class="ti ti-id"></i> Ficha</button>
      </td>
    </tr>`;
  }).join('');
  _actualizarSeleccionTrab();
}

/* La casilla elige a quién descargar en el Excel. */
function _idsMarcadosTrab(){ return [...document.querySelectorAll('.trab-check:checked')].map(c => c.dataset.id); }
function _actualizarSeleccionTrab(){
  const marcados = _idsMarcadosTrab().length;
  const todas = document.querySelectorAll('.trab-check').length;
  const chkTodos = document.getElementById('trab-check-todos');
  if(chkTodos){ chkTodos.checked = todas > 0 && marcados === todas; chkTodos.indeterminate = marcados > 0 && marcados < todas; }
  const aviso = document.getElementById('trab-sel-aviso');
  if(!aviso) return;
  if(!marcados){ aviso.style.display = 'none'; aviso.innerHTML = ''; return; }
  aviso.style.display = 'flex';
  aviso.innerHTML = `<span><strong>${marcados} ${marcados === 1 ? 'trabajador marcado' : 'trabajadores marcados'}</strong> — el Excel descargará solo ${marcados === 1 ? 'a este' : 'a estos'}. Sin marcar, descarga todos los que muestra la lista.</span>
    <button type="button" class="ce-limpiar" onclick="seleccionarTodosTrab(false)">Desmarcar</button>`;
}

function seleccionarTodosTrab(val){
  document.querySelectorAll('.trab-check').forEach(c => c.checked = val);
  _actualizarSeleccionTrab();
}

/* Si el guardado vino desde el modal de edición (TR-005), lo cierra y devuelve
   el formulario a su lugar en Registro Personal, y refresca la lista/KPIs. */
function _cerrarModalEditarTrabajadorSiAbierto(){
  const modal = document.getElementById('modal-editar-trabajador');
  if(!modal || modal.style.display === 'none') return;
  _devolverFormularioTrabajadorASuLugar();
  modal.style.display = 'none';
  if(typeof cargarTrabajadores === 'function') cargarTrabajadores();
  if(typeof renderTablaExtranjeros === 'function') renderTablaExtranjeros();
  _refrescarPerfilAbierto();
}

// ✅ Corregido — RUT vs ID: ahora recibe el id del trabajador, no su
// RUT (mismo criterio en las 4 funciones de esta sección). Se
// actualizaron también los onclick que las llaman, en este archivo,
// alertas.js y contratos.js.
function editarTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;

  const modal = document.getElementById('modal-editar-trabajador');
  const slot  = document.getElementById('modal-editar-trabajador-form-slot');
  const form  = document.getElementById('form-trabajador');
  if(!modal || !slot || !form) return;

  slot.appendChild(form); // mueve el formulario real (mismos IDs, misma lógica) dentro del modal
  modal.style.display = 'flex';

  cargarEnFormulario(t);
  const btn = document.getElementById('btn-guardar-txt');
  if(btn) btn.textContent = 'Actualizar trabajador';
}

/* Devuelve el formulario a su lugar de origen en Registro Personal y cierra el modal,
   sin guardar nada — para el botón Cancelar y para el clic fuera del modal. */
function cerrarModalEditarTrabajador(){
  const modal = document.getElementById('modal-editar-trabajador');
  if(!modal || modal.style.display === 'none') return;
  _devolverFormularioTrabajadorASuLugar();
  modal.style.display = 'none';
  limpiarFormulario();
}

function _devolverFormularioTrabajadorASuLugar(){
  const anchor = document.getElementById('form-trabajador-anchor');
  const form   = document.getElementById('form-trabajador');
  if(anchor && form && anchor.parentNode) anchor.parentNode.insertBefore(form, anchor);
}

/* Un trabajador solo se puede eliminar de verdad si nunca tuvo movimientos reales:
   ni contrato/anexo/liquidación/finiquito/novedad (todo eso queda en carpeta[]),
   ni haberes/descuentos/jornada especial, ni asistencia marcada. */
function _tieneMovimientosTrabajador(rut){
  if(typeof cargarGestionLaboral === 'function') cargarGestionLaboral();

  // ✅ Corregido — RUT vs ID: Carpeta Laboral ya guarda trabajador_id en
  // cada documento, se filtra por ahí (más confiable si el RUT cambió
  // alguna vez). Haberes/Descuentos/Jornada/Asistencia siguen por RUT
  // — ese otro subsistema (Gestión Laboral) todavía no guarda id de
  // forma confiable, es una migración más grande, de otro módulo.
  const t = trabajadores.find(x => x.rut === rut);
  const enCarpeta = (carpeta || []).some(d => _mismoTrabajador(d.trabajador_id, t?.id));
  if(enCarpeta) return true;

  const enHaberes    = (typeof haberes_variables !== 'undefined' ? haberes_variables : []).some(h => h.trabajador_rut === rut);
  const enDescuentos = (typeof descuentos !== 'undefined' ? descuentos : []).some(d => d.trabajador_rut === rut);
  const enJornada    = (typeof jornada_especial !== 'undefined' ? jornada_especial : []).some(j => j.trabajador_rut === rut);
  if(enHaberes || enDescuentos || enJornada) return true;

  // Asistencia marcada (no queda registrada en carpeta, hay que revisar localStorage directo)
  for(const key of Datos.claves('asistencia_')){
    if(!key || !key.startsWith('asistencia_')) continue;
    let data;
    try{ data = Datos.leer(key, null) || []; } catch { continue; }
    if(data.some(m => m.rut === rut)) return true;
  }

  return false;
}

function eliminarTrabajadorDefinitivo(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;

  // _tieneMovimientosTrabajador sigue recibiendo rut — sus otros chequeos
  // (haberes/descuentos/jornada/asistencia) todavía son por RUT, ver nota ahí.
  if(_tieneMovimientosTrabajador(t.rut)){
    toast('⚠️ No se puede eliminar: ya tiene movimientos registrados (usa Dar de baja)', 'error');
    return;
  }

  if(!confirm(`¿Eliminar definitivamente a ${t.nombre}?\n\nEsta acción no se puede deshacer. Se usa solo cuando el trabajador nunca llegó a tener movimientos reales en el sistema (ej: se arrepintió antes de ingresar).`)) return;

  trabajadores = trabajadores.filter(x => x.id !== id);
  guardarLocal();
  toast(`🗑️ ${t.nombre} eliminado del sistema`, 'exito');
  if(_perfil_id_actual === id){ _perfil_id_actual = null; irA('trabajadores'); }
  cargarTrabajadores();
}

async function cambiarEstado(id, nuevoEstado){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;

  const accion = nuevoEstado === 'inactivo' ? 'dar de baja' : 'reactivar';
  if(!confirm(`¿Confirmas ${accion} a ${t.nombre}?`)) return;

  t.estado = nuevoEstado;
  if(supabaseClient) await supabaseClient.from('trabajadores').update({estado: nuevoEstado}).eq('rut', t.rut);
  guardarLocal();

  // Quedarse en trabajadores y refrescar tabla (NO redirigir)
  cargarTrabajadores();
  toast(`✅ ${t.nombre} ${nuevoEstado === 'inactivo' ? 'dado de baja' : 'reactivado'}`, 'exito');
}

// irAContrato() eliminada — el botón "Ver contrato" se quitó de la
// tabla de Trabajadores (Fase 2, item 18); esa acción vive en Contratos.


/* ── MÓDULO EXTRANJEROS ─────────────────────────────────── */

/* Días de calendario desde hoy hasta la fecha (no depende de la hora). */
function _diasHastaFecha(fechaISO){
  if(!fechaISO) return null;
  const a = new Date(hoyISO() + 'T12:00:00'), b = new Date(fechaISO + 'T12:00:00');
  return Math.round((b - a) / 86400000);
}

/* Estado del documento según su tipo: la Definitiva no vence y el
   documento en trámite aún no tiene fecha. */
function _semaforoDocMig(t){
  if(t?.tipo_doc_migratorio === 'Residencia Definitiva') return 'definitiva';
  if(t?.tipo_doc_migratorio === 'Documento en trámite')  return 'tramite';
  return _calcularSemaforo(t?.fecha_venc_migratorio);
}

function actualizarBadgeExtranjeros(extranjeros){
  const badge = document.getElementById('badge-extranjeros-urgente');
  if(!badge) return;
  const urgentes = extranjeros.filter(t => ['rojo','negro'].includes(_semaforoDocMig(t)));
  badge.style.display = urgentes.length ? 'inline' : 'none';
  badge.textContent   = urgentes.length;
}

function switchTabTrabajadores(tab){
  ['todos','extranjeros'].forEach(t => {
    const btn   = document.getElementById(`tab-${t}-trab`);
    const panel = document.getElementById(`sub-tab-${t}-trab`);
    const activo = t === tab;
    if(btn) btn.classList.toggle('activo', activo);
    if(panel) panel.style.display = activo ? 'block' : 'none';
  });
  if(tab === 'extranjeros') renderTablaExtranjeros();
}

let _extFiltroSem = ''; // tarjeta elegida ('' = todas)
let _extListaActual = null; // lo que muestra la tabla (lo usa el Excel)
const _EXT_TARJETAS = [
  ['vencido',  'Vencidos',        '⚫ ya vencidos',          'var(--t-peligro)', ['negro']],
  ['urgente',  'Urgentes',        '🔴 30 días o menos',      'var(--t-peligro)', ['rojo']],
  ['tramitar', 'Iniciar trámite', '🟡 31 a 90 días',         'var(--t-aviso)',   ['amarillo']],
  ['vigente',  'Vigentes',        '🟢 más de 90 días',       'var(--t-ok)',      ['verde']],
  ['novence',  'Sin vencimiento', 'Definitiva o en trámite', 'var(--t-acento)',  ['definitiva','tramite']],
];

/* Tarjetas: solo activos (igual que el número de la pestaña); cada una filtra la tabla. */
function renderKpisExtranjeros(){
  const zona = document.getElementById('kpi-extranjeros-zone');
  if(!zona) return;
  const activos = trabajadores.filter(t => esNacionalidadExtranjera(t.nacionalidad) && t.estado === 'activo');
  const sinFecha = activos.filter(t => _semaforoDocMig(t) === 'gris').length;
  zona.innerHTML = _EXT_TARJETAS.map(([k, label, sub, color, sems]) => {
    const n = activos.filter(t => sems.includes(_semaforoDocMig(t))).length;
    const on = _extFiltroSem === k;
    return `<button type="button" class="kpi kpi-filtro${on ? ' on' : ''}" onclick="_filtrarTarjetaExt('${k}')" title="${on ? 'Quitar filtro' : 'Ver solo estos'}">
      <div class="kpi-label">${label}</div><div class="kpi-value" style="color:${color};">${n}</div><div class="kpi-sub">${sub}</div></button>`;
  }).join('') + (sinFecha ? `<button type="button" class="kpi kpi-filtro${_extFiltroSem === 'sinfecha' ? ' on' : ''}" onclick="_filtrarTarjetaExt('sinfecha')">
      <div class="kpi-label">Falta la fecha</div><div class="kpi-value" style="color:var(--t-peligro);">${sinFecha}</div><div class="kpi-sub">⚪ completa su ficha</div></button>` : '');
}

function _filtrarTarjetaExt(k){
  _extFiltroSem = _extFiltroSem === k ? '' : k;
  if(_extFiltroSem){ const h = document.getElementById('filtro-estado-ext'); if(h) h.value = 'activo'; } // las tarjetas cuentan activos
  renderTablaExtranjeros();
}
function _filtrarEstadoExt(est){
  const h = document.getElementById('filtro-estado-ext'); if(h) h.value = est;
  renderTablaExtranjeros();
}
function limpiarFiltrosExt(){
  ['buscar-extranjero','filtro-empresa-propia-ext','filtro-empresa-ext'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  const h = document.getElementById('filtro-estado-ext'); if(h) h.value = 'activo';
  _extFiltroSem = '';
  renderTablaExtranjeros();
}

function renderTablaExtranjeros(){
  const selEP = document.getElementById('filtro-empresa-propia-ext'); if(selEP?.options[0]) selEP.options[0].text = 'Todas';
  const selM  = document.getElementById('filtro-empresa-ext');        if(selM?.options[0])  selM.options[0].text  = 'Todos';
  renderKpisExtranjeros();

  const buscar   = document.getElementById('buscar-extranjero')?.value || '';
  const fEmpProp = document.getElementById('filtro-empresa-propia-ext')?.value || '';
  const fEmp     = document.getElementById('filtro-empresa-ext')?.value || '';
  const fEst     = document.getElementById('filtro-estado-ext')?.value || '';
  const tbody    = document.getElementById('tbody-extranjeros');

  const todosExt = trabajadores.filter(t => esNacionalidadExtranjera(t.nacionalidad));
  const chips = document.getElementById('ext-chips-estado');
  if(chips){
    const act = todosExt.filter(t => t.estado === 'activo').length;
    chips.innerHTML = [['', 'Todos', todosExt.length], ['activo', 'Activos', act], ['inactivo', 'Inactivos', todosExt.length - act]]
      .map(([v, txt, n]) => `<button type="button" class="ce-chip${fEst === v ? ' on' : ''}" onclick="_filtrarEstadoExt('${v}')">${txt} <b>${n}</b></button>`).join('');
  }
  const aviso = document.getElementById('ext-aviso-tarjeta');
  if(aviso){
    const tj = _EXT_TARJETAS.find(x => x[0] === _extFiltroSem);
    const nombre = tj ? tj[1] : (_extFiltroSem === 'sinfecha' ? 'Falta la fecha' : '');
    aviso.style.display = nombre ? 'flex' : 'none';
    aviso.innerHTML = nombre ? `<span>Mostrando solo: <strong>${nombre}</strong></span><button type="button" class="ce-limpiar" onclick="_filtrarTarjetaExt('${_extFiltroSem}')">Ver todos</button>` : '';
  }
  if(!tbody) return;

  const q = _normBusqTrab(buscar), qRut = q.replace(/[.\-\s]/g, ''), qEsRut = /^[0-9k]+$/.test(qRut);
  const semsTarjeta = _extFiltroSem === 'sinfecha' ? ['gris'] : (_EXT_TARJETAS.find(x => x[0] === _extFiltroSem)?.[4] || null);
  const ORDEN = { negro:0, rojo:1, amarillo:2, verde:3, gris:4, tramite:5, definitiva:6 };

  const extranjeros = todosExt.filter(t => {
    const m = findMandante(t);
    if(fEmpProp && t.empresa_propia_id !== fEmpProp) return false;
    if(fEmp && !((m?.id === fEmp) || (m?.rut === fEmp) || (t.mandante_id === fEmp))) return false;
    if(fEst && t.estado !== fEst) return false;
    if(semsTarjeta && !semsTarjeta.includes(_semaforoDocMig(t))) return false;
    if(q && !_normBusqTrab(t.nombre).includes(q) && !(qEsRut && _rutLimpioTrab(t.rut).includes(qRut))) return false;
    return true;
  }).sort((a, b) => {
    const sa = _semaforoDocMig(a), sb = _semaforoDocMig(b);
    return (ORDEN[sa] - ORDEN[sb]) || (a.fecha_venc_migratorio || '').localeCompare(b.fecha_venc_migratorio || '') || (a.nombre || '').localeCompare(b.nombre || '');
  });

  _extListaActual = extranjeros;
  if(!extranjeros.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--texto3);">
      ${todosExt.length ? '🔍 Sin resultados para los filtros' : 'Sin trabajadores extranjeros registrados'}</td></tr>`;
    return;
  }

  tbody.innerHTML = extranjeros.map(t => {
    const mandante = findMandante(t);
    const enTramite = t.tipo_doc_migratorio === 'Documento en trámite';
    return `<tr>
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t.nombre}</div><div class="tf-rut">${t.rut}</div></td>
      <td style="font-size:13.5px;">${t.nacionalidad || '—'}</td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:120px;">${t.tipo_doc_migratorio || '—'}${enTramite && t.num_doc_migratorio ? `<div class="tf-rut">N° ${t.num_doc_migratorio}</div>` : ''}</td>
      <td style="font-size:13.5px;white-space:nowrap;">${t.fecha_venc_migratorio && t.tipo_doc_migratorio !== 'Residencia Definitiva' ? fmtFecha(t.fecha_venc_migratorio) : '—'}</td>
      <td>${_badgeDocMig(t)}</td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${mandante ? mandante.nombre : '—'}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-primary btn-sm" onclick="abrirRenovacionMigratoria('${t.rut}')" title="Registrar el nuevo documento que presentó"><i class="ti ti-refresh"></i> Renovar</button>
        <button class="btn btn-secondary btn-sm" onclick="editarTrabajador('${t.id}')" title="Corregir datos de la ficha"><i class="ti ti-edit"></i> Editar</button>
        <button class="btn btn-secondary btn-sm" onclick="verPerfilTrabajador('${t.id}')" title="Ficha del trabajador"><i class="ti ti-id"></i> Ficha</button>
      </td>
    </tr>`;
  }).join('');
}

function _calcularSemaforo(fechaVenc){
  if(!fechaVenc) return 'gris';
  const diasRest = _diasHastaFecha(fechaVenc);
  if(diasRest < 0)   return 'negro';   // vencido
  if(diasRest <= 30) return 'rojo';    // urgente
  if(diasRest <= 90) return 'amarillo';// iniciar trámite
  return 'verde';                      // vigente
}

function _badgeSemaforo(semaforo, fechaVenc){
  const diasRest = _diasHastaFecha(fechaVenc);
  const dTxt = n => `${n} ${n === 1 ? 'día' : 'días'}`;
  const map = {
    verde:      ['🟢', 'badge-verde',    `Vigente · ${dTxt(diasRest)}`],
    amarillo:   ['🟡', 'badge-amarillo', `Vence en ${dTxt(diasRest)}`],
    rojo:       ['🔴', 'badge-rojo',     diasRest === 0 ? 'Vence hoy' : `Vence en ${dTxt(diasRest)}`],
    negro:      ['⚫', 'badge-rojo',     diasRest != null ? `Vencido hace ${dTxt(Math.abs(diasRest))}` : 'Vencido'],
    gris:       ['⚪', 'badge-gris',     'Falta la fecha'],
    definitiva: ['',   'badge-verde',    'Definitiva · no vence'],
    tramite:    ['',   'badge-azul',     'En trámite'],
  };
  const [icono, cls, texto] = map[semaforo] || map.gris;
  return `<span class="badge ${cls}" style="white-space:nowrap;">${icono ? icono + ' ' : ''}${texto}</span>`;
}
function _badgeDocMig(t){ return _badgeSemaforo(_semaforoDocMig(t), t.fecha_venc_migratorio); }

/* ════════════════════════════════════════════════════════
   PERFIL DE TRABAJADOR — Datos Personales + Carpeta Laboral
   ════════════════════════════════════════════════════════ */
let _perfil_id_actual = null; // ✅ Corregido — RUT vs ID

const _TIPO_DOC_CARPETA = {
  contrato:            { icono:'📄', label:'Contrato' },
  correccion_contrato: { icono:'✏️', label:'Corrección de contrato' },
  rectificacion_contrato: { icono:'✏️', label:'Constancia de rectificación' },
  descuento:           { icono:'🧾', label:'Acuerdo o comprobante de descuento' },
  pacto_he:            { icono:'⏱️', label:'Pacto de horas extras' },
  anexo:               { icono:'📎', label:'Anexo' },
  liquidacion:         { icono:'💰', label:'Liquidación' },
  finiquito:           { icono:'📝', label:'Finiquito' },
  epp_riohs_irl:       { icono:'⚠️', label:'RIOHS / IRL' },
  // ✅ Nuevo — renovación de documento migratorio (ver guardarTrabajador
  // en registro-personal.js). Se agrega acá porque es este mismo mapa
  // el que usa _filaDocCarpeta() para mostrar el ícono/label correcto.
  migratorio:          { icono:'🛂', label:'Documento Migratorio' },
  carta:               { icono:'✉️', label:'Carta' },
  otro:                { icono:'📁', label:'Otro' },
};

function verPerfilTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t){ toast('⚠️ Trabajador no encontrado', 'error'); return; }

  _perfil_id_actual = id;
  irA('perfil-trabajador');
  _renderCabeceraPerfil(t);
  _renderDatosPersonalesPerfil(t);
  _renderCarpetaTrabajador(id);
  switchTabPerfil('datos');
}

function _renderCabeceraPerfil(t){
  const ini = (t.nombre||'??').split(' ').filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase();
  const activo = t.estado === 'activo';
  const header = document.getElementById('perfil-header');
  if(header){
    header.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;">
        <div style="width:44px;height:44px;border-radius:50%;background:var(--t-acento-sua);color:var(--t-acento-osc);
          display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;flex-shrink:0;">${ini}</div>
        <div>
          <div class="sec-title" style="margin-bottom:2px;">${t.nombre}</div>
          <div class="sec-sub" style="display:flex;gap:8px;align-items:center;">
            <span class="rut-mono">${t.rut}</span>
            <span class="badge ${activo?'badge-verde':'badge-gris'}">${activo?'Activo':'Inactivo'}</span>
          </div>
        </div>
      </div>`;
  }
  const acc = document.getElementById('perfil-acciones');
  if(acc){
    const puedeEliminar = !_tieneMovimientosTrabajador(t.rut);
    acc.innerHTML = `
      <button class="btn btn-secondary" onclick="irA('trabajadores')"><i class="ti ti-arrow-left"></i> Volver</button>
      <button class="btn btn-secondary" onclick="editarTrabajador('${t.id}')"><i class="ti ti-edit"></i> Editar</button>
      ${activo
        ? `<button class="btn btn-danger" onclick="abrirBajaTrabajador('${t.id}')"><i class="ti ti-user-minus"></i> Dar de baja</button>`
        : `<button class="btn btn-secondary" onclick="reactivarTrabajador('${t.id}')"><i class="ti ti-user-check"></i> Reactivar</button>`}
      ${puedeEliminar ? `<button class="btn btn-danger" onclick="eliminarTrabajadorDefinitivo('${t.id}')" title="Solo si nunca tuvo movimientos en el sistema"><i class="ti ti-trash"></i> Eliminar</button>` : ''}`;
  }
}

/* Refresca la ficha abierta (tras editar, dar de baja o reactivar). */
function _refrescarPerfilAbierto(){
  const pag = document.getElementById('p-perfil-trabajador');
  if(!_perfil_id_actual || !pag || !pag.classList.contains('activa')) return;
  const t = trabajadores.find(x => x.id === _perfil_id_actual);
  if(!t) return;
  _renderCabeceraPerfil(t);
  _renderDatosPersonalesPerfil(t);
}

/* ── Dar de baja / Reactivar (desde la ficha) ─────────────────────
   Con contrato sin finiquito ratificado → corresponde el finiquito (al
   ratificarlo queda inactivo solo). Sin contrato → fecha y motivo. */
function _contratoPendienteFiniquito(t){
  const c = typeof _contratoVigenteTrabajador === 'function' ? _contratoVigenteTrabajador(t.id) : null;
  if(!c) return null;
  const fins = typeof finiquitos_guardados !== 'undefined' ? finiquitos_guardados : [];
  const ratificado = fins.some(f => f.rut === t.rut && f.estado === 'ratificado' && (f.fecha_termino || '') >= (c.fecha_inicio || ''));
  return ratificado ? null : c;
}

function abrirBajaTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;
  if(typeof cargarContratos === 'function') cargarContratos();
  if(typeof cargarFiniquitos === 'function') cargarFiniquitos();
  const modal = document.getElementById('modal-baja-trabajador');
  const cuerpo = document.getElementById('baja-cuerpo');
  const titulo = document.getElementById('baja-titulo');
  if(!modal || !cuerpo) return;
  const nombreCorto = (t.nombre || '').split(' ')[0];
  const c = _contratoPendienteFiniquito(t);
  const btnCancelar = `<button class="btn btn-secondary" onclick="cerrarBajaTrabajador()">Cancelar</button>`;

  if(c){
    const TIPO = { temporada:'Temporada', plazo_fijo:'Plazo fijo', indefinido:'Indefinido', obra_faena:'Obra o faena' };
    const vigente = c.tipo === 'indefinido' || !c.fecha_termino || c.fecha_termino >= hoyISO();
    const detalle = `${TIPO[c.tipo] || c.tipo || 'Contrato'}${c.tipo !== 'indefinido' && c.fecha_termino ? (vigente ? ', vence ' : ', terminó el ') + fmtFecha(c.fecha_termino) : ''}`;
    titulo.textContent = vigente ? 'Tiene contrato vigente' : 'Contrato sin finiquito';
    cuerpo.innerHTML = `
      <div class="aviso" style="display:block;">
        ${nombreCorto} tiene un <strong>contrato ${vigente ? 'vigente' : 'sin finiquito ratificado'}</strong> (${detalle}).
        Para terminar la relación laboral corresponde hacer el <strong>finiquito</strong>. Al ratificarlo, queda inactivo solo.
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">${btnCancelar}
        <button class="btn btn-primary" onclick="_irAFiniquitoTrabajador('${t.id}')"><i class="ti ti-file-certificate"></i> Ir a Finiquitos</button></div>`;
  } else {
    titulo.textContent = `Dar de baja a ${t.nombre}`;
    cuerpo.innerHTML = `
      <div class="f-group"><label class="form-label">Fecha de baja *</label><input type="date" class="f-input" id="baja-fecha" value="${hoyISO()}"></div>
      <div class="f-group" style="margin-top:10px;"><label class="form-label">Motivo *</label><input type="text" class="f-input" id="baja-motivo" maxlength="160" placeholder="Ej: no se presentó a trabajar, se arrepintió…"></div>
      <div style="font-size:13.5px;color:var(--texto2);margin-top:6px;">Queda anotado en su ficha.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">${btnCancelar}
        <button class="btn btn-danger" onclick="confirmarBajaTrabajador('${t.id}')"><i class="ti ti-user-minus"></i> Dar de baja</button></div>`;
  }
  modal.style.display = 'flex';
}

function cerrarBajaTrabajador(){
  const modal = document.getElementById('modal-baja-trabajador');
  if(modal) modal.style.display = 'none';
}

function _irAFiniquitoTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  cerrarBajaTrabajador();
  irA('finiquitos');
  setTimeout(() => {
    const sel = document.getElementById('fin-sel-trabajador');
    if(sel && t){ sel.value = t.rut; if(typeof onCambioTrabajadorFiniquito === 'function') onCambioTrabajadorFiniquito(); sel.scrollIntoView({block:'center'}); }
  }, 150);
}

async function confirmarBajaTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;
  const fecha  = document.getElementById('baja-fecha')?.value || '';
  const motivo = (document.getElementById('baja-motivo')?.value || '').trim();
  if(!fecha){ toast('⚠️ Ingresa la fecha de baja', 'error'); return; }
  if(!motivo){ toast('⚠️ Ingresa el motivo de la baja', 'error'); return; }
  if(t.fecha_ingreso && fecha < t.fecha_ingreso){ toast('⚠️ La fecha de baja no puede ser anterior al ingreso', 'error'); return; }
  t.estado = 'inactivo';
  t.fecha_baja = fecha;
  t.motivo_baja = motivo;
  if(supabaseClient) await supabaseClient.from('trabajadores').update({estado:'inactivo'}).eq('rut', t.rut);
  guardarLocal();
  cerrarBajaTrabajador();
  cargarTrabajadores();
  _refrescarPerfilAbierto();
  toast(`✅ ${t.nombre} dado de baja`, 'exito');
}

async function reactivarTrabajador(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;
  if(!confirm(`¿Reactivar a ${t.nombre}?\n\nPara volver a trabajar necesitará un contrato nuevo.`)) return;
  if(t.fecha_baja) (t.historial_bajas = t.historial_bajas || []).push({ fecha: t.fecha_baja, motivo: t.motivo_baja || '', reactivado: hoyISO() });
  t.estado = 'activo';
  delete t.fecha_baja; delete t.motivo_baja;
  if(supabaseClient) await supabaseClient.from('trabajadores').update({estado:'activo'}).eq('rut', t.rut);
  guardarLocal();
  cargarTrabajadores();
  _refrescarPerfilAbierto();
  toast(`✅ ${t.nombre} reactivado`, 'exito');
}


function switchTabPerfil(tab){
  const tabs  = { datos:'tab-perfil-datos', carpeta:'tab-perfil-carpeta' };
  const subs  = { datos:'sub-perfil-datos', carpeta:'sub-perfil-carpeta' };

  Object.keys(tabs).forEach(key => {
    const btn = document.getElementById(tabs[key]);
    const sub = document.getElementById(subs[key]);
    if(!btn || !sub) return;
    const activo = key === tab;
    sub.style.display = activo ? 'block' : 'none';
    btn.classList.toggle('activo', activo);
  });

  if(tab === 'carpeta' && _perfil_id_actual) _renderCarpetaTrabajador(_perfil_id_actual);
}

function _renderDatosPersonalesPerfil(t, contenedorId){
  const cont = document.getElementById(contenedorId || 'perfil-datos-resumen');
  if(!cont) return;

  const empEmpleadora = getEmpresaEmpleadora(t.empresa_propia_id);
  const contrato = typeof _contratoVigenteTrabajador === 'function' ? _contratoVigenteTrabajador(t.id)
    : (typeof contratos !== 'undefined' ? contratos : []).find(c => _mismoTrabajador(c.trabajador_id, t.id));
  const mandante = (contrato?.mandante_actual_id && (empresas || []).find(e => e.id === contrato.mandante_actual_id)) || findMandante(t);

  const fila = (label, valor) => `<div class="pf-fila"><span>${label}</span><span>${valor || '—'}</span></div>`;
  const sec  = (icono, txt) => `<div class="pf-sec"><i class="ti ti-${icono}"></i> ${txt}</div>`;

  // EPP: entregas reales registradas en la Carpeta (pestaña EPP de Contratos);
  // si aún no hay, lo marcado al hacer el contrato.
  const entregas = (carpeta || []).filter(d => _mismoTrabajador(d.trabajador_id, t.id) && d.tipo === 'epp_riohs_irl' && d.subtipo === 'entrega')
    .sort((a, b) => (b.fecha_firma || '').localeCompare(a.fecha_firma || ''));
  let eppHTML;
  if(entregas.length){
    const u = entregas[0];
    eppHTML = fila('Última entrega', `${fmtFecha(u.fecha_firma)} — ${(u.descripcion || '').replace(/^Entrega de EPP — /, '')}`)
            + fila('Entregas registradas', `${entregas.length} (ver en Carpeta Laboral)`);
  } else if(contrato?.epp_entregados?.length){
    eppHTML = fila('Entregado con el contrato', contrato.epp_entregados.join(', ') + (contrato.epp_entregados.includes('Otro') && contrato.epp_otro ? ` (${contrato.epp_otro})` : ''))
            + fila('Fecha de entrega', contrato.epp_fecha_entrega ? fmtFecha(contrato.epp_fecha_entrega) : null);
  } else {
    eppHTML = fila('Entregas registradas', 'Sin entregas');
  }

  let migratorioHTML = '';
  if(esNacionalidadExtranjera(t.nacionalidad)){
    migratorioHTML = sec('id', 'Situación migratoria')
      + fila('Tipo de documento', t.tipo_doc_migratorio)
      + fila('N° pasaporte o comprobante', t.num_doc_migratorio)
      + fila('Vencimiento', (t.fecha_venc_migratorio && t.tipo_doc_migratorio !== 'Residencia Definitiva' ? fmtFecha(t.fecha_venc_migratorio) + ' &nbsp;' : '') + _badgeDocMig(t));
  }

  const bajaHTML = (t.estado !== 'activo' && (t.fecha_baja || t.motivo_baja))
    ? sec('user-minus', 'Baja') + fila('Fecha de baja', t.fecha_baja ? fmtFecha(t.fecha_baja) : null) + fila('Motivo', t.motivo_baja)
    : '';

  cont.innerHTML = `<div class="pf-grid${contenedorId ? ' pf-una' : ''}">
    <div>
      ${sec('user', 'Datos personales')}
      ${fila('Sexo', t.sexo)}
      ${fila('Nacionalidad', t.nacionalidad)}
      ${fila('Fecha de nacimiento', t.fecha_nacimiento ? fmtFecha(t.fecha_nacimiento) : null)}
      ${fila('Estado civil', t.estado_civil)}
      ${fila('Domicilio', t.domicilio)}
      ${fila('Correo', t.correo_electronico || (t.sin_correo ? 'No tiene' : null))}
      ${sec('heart-plus', 'Previsión')}
      ${fila('AFP', t.afiliacion_afp)}
      ${fila('Sistema de salud', (t.sistema_salud === 'Isapre' && t.isapre_nombre) ? t.isapre_nombre : t.sistema_salud)}
      ${fila('Cargas familiares', (() => { const n = (parseInt(t.cargas_simples)||0) + (parseInt(t.cargas_maternales)||0) + (parseInt(t.cargas_invalidez)||0); return n ? `${n} · tramo ${t.tramo_asig_familiar || '—'}${parseInt(t.cargas_invalidez) ? ` (${t.cargas_invalidez} por invalidez)` : ''}` : 'Sin cargas'; })())}
      ${t.plan_isapre_uf ? fila('Plan pactado', String(t.plan_isapre_uf).replace('.', ',') + ' UF') : ''}
      ${migratorioHTML}
    </div>
    <div>
      ${sec('building', 'Relación laboral')}
      ${fila('Empresa contratista', empEmpleadora?.razon_social || empEmpleadora?.nombre)}
      ${fila('Mandante', mandante?.nombre)}
      ${fila('Cargo', t.funcion_cargo)}
      ${fila('Fecha de ingreso', t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : null)}
      ${bajaHTML}
      ${sec('shield-check', 'EPP')}
      ${eppHTML}
      ${sec('notebook', 'RIOHS / IRL')}
      ${fila('Fecha de inducción', contrato?.irl_fecha_induccion
          ? `${fmtFecha(contrato.irl_fecha_induccion)} &nbsp;${contrato?.irl_declarado ? '<span class="badge badge-verde">Declarado recibido</span>' : '<span class="badge badge-gris">Pendiente</span>'}`
          : (contrato?.irl_declarado ? '<span class="badge badge-verde">Declarado recibido</span>' : '<span class="badge badge-gris">Pendiente</span>'))}
    </div>
  </div>`;
}


/* ════════════════════════════════════════════════════════
   BL-062 punto 3 — Carpeta Laboral → Carpeta Empresa → Ciclo N°
   Cada empresa distinta con la que el trabajador tuvo relación laboral
   es una "Carpeta Empresa" (nunca se mezclan entre sí — ver diseño
   BL-062). Dentro de cada una, cada contrato/faena es un "Ciclo N°",
   numerado al mostrarse por orden cronológico (no guardado como folio
   fijo, mismo criterio anti-duplicados que los folios de liquidación).
   ════════════════════════════════════════════════════════ */

function _filaDocCarpeta(d, idx){
  const tipoInfo = _TIPO_DOC_CARPETA[d.tipo] || _TIPO_DOC_CARPETA.otro;
  const verSePuede = ['contrato','correccion_contrato','rectificacion_contrato','anexo','liquidacion','finiquito','descuento','pacto_he'].includes(d.tipo);
  return `<tr>
    <td style="font-size:14.5px;white-space:nowrap;">${tipoInfo.icono} ${tipoInfo.label}</td>
    <td style="font-size:13.5px;color:var(--texto2);">${d.descripcion || '—'}</td>
    <td style="font-size:13.5px;font-variant-numeric:tabular-nums;">${d.folio || '—'}</td>
    <td style="font-size:13.5px;">${d.fecha_firma ? fmtFecha(d.fecha_firma) : '—'}</td>
    <td style="font-size:13.5px;color:var(--texto3);">${fmtFecha(d.fecha_generacion)}</td>
    <td style="font-size:13.5px;color:var(--texto3);">${d.generado_por || '—'}</td>
    <td>${verSePuede ? `<button class="btn btn-secondary btn-sm" onclick='_verDocumentoCarpeta(${idx})'><i class="ti ti-eye"></i> Ver</button>` : ''}</td>
  </tr>`;
}

function _tablaDocsCarpeta(docs, idxBase){
  const filas = docs.map((d, i) => _filaDocCarpeta(d, idxBase + i)).join('');
  return `<div style="overflow-x:auto;">
    <table class="tabla">
      <thead><tr>
        <th>Tipo</th><th>Descripción</th><th>Folio</th><th>Fecha firma</th><th>Generado</th><th>Por</th><th></th>
      </tr></thead>
      <tbody>${filas}</tbody>
    </table>
  </div>`;
}

function _fechaOrdenDoc(d){
  // ✅ Corregido — mismo patrón de zona horaria del resto de la sesión.
  // Acá solo se usa para ORDENAR (no para mostrar), así que el riesgo
  // real era bajo, pero se ancla igual por consistencia — mismo criterio
  // en todo el archivo, ninguna sorpresa si se reusa para mostrar fecha
  // en el futuro.
  const raw = d.fecha_firma || d.fecha_generacion || null;
  if(!raw) return 0;
  return new Date(raw+'T12:00:00').getTime();
}

function _renderCarpetaTrabajador(id){
  const cont = document.getElementById('carpeta-laboral-contenedor');
  if(!cont) return;

  // ✅ Corregido — RUT vs ID: esta es LA función que muestra el
  // historial completo de alguien (contratos, anexos, liquidaciones,
  // finiquitos, EPP) — si su RUT cambiara alguna vez, filtrar por RUT
  // dejaría ese historial completo invisible en su propio perfil.
  // Ahora recibe directo el id y filtra por ahí.
  const docs = (carpeta || []).filter(d => _mismoTrabajador(d.trabajador_id, id));

  if(!docs.length){
    cont.innerHTML = `<div style="text-align:center;padding:24px;color:var(--texto3);">Sin documentos registrados</div>`;
    _docsCarpetaActual = [];
    return;
  }

  // Agrupar por empresa (Carpeta Empresa). '' agrupa documentos legacy
  // sin etiquetar que la migración retroactiva no pudo resolver.
  const empresaIds = [...new Set(docs.map(d => d.empresa_propia_id || ''))];

  // Ordenar las Carpetas Empresa: la más reciente actividad primero
  empresaIds.sort((a, b) => {
    const masRecienteA = Math.max(...docs.filter(d => (d.empresa_propia_id||'') === a).map(_fechaOrdenDoc));
    const masRecienteB = Math.max(...docs.filter(d => (d.empresa_propia_id||'') === b).map(_fechaOrdenDoc));
    return masRecienteB - masRecienteA;
  });

  let idxCorriendo = 0;
  const docsOrdenParaVer = []; // flat array en el mismo orden en que se renderizan los botones "Ver"

  const bloquesEmpresa = empresaIds.map(epId => {
    const docsEmpresa = docs.filter(d => (d.empresa_propia_id||'') === epId);
    const emp = epId ? getEmpresaEmpleadora(epId) : null;
    const nombreEmpresa = emp?.razon_social || emp?.nombre || 'Empresa sin identificar (documentos antiguos)';

    // Ciclos: cada documento tipo 'contrato' abre un ciclo nuevo.
    const contratoDocs = docsEmpresa
      .filter(d => d.tipo === 'contrato')
      .sort((a, b) => _fechaOrdenDoc(a) - _fechaOrdenDoc(b)); // cronológico ascendente → Ciclo 1 es el más antiguo

    const otros = []; // documentos sin ciclo (anteriores al primer contrato, o sin ningún contrato registrado)
    const ciclos = contratoDocs.map(cd => ({ inicio: _fechaOrdenDoc(cd), docs: [cd] }));

    docsEmpresa.forEach(d => {
      if(d.tipo === 'contrato') return; // ya está en su ciclo
      const fecha = _fechaOrdenDoc(d);
      // El ciclo al que pertenece: el último contrato cuya fecha sea <= la del documento
      let ciclo = null;
      for(let i = ciclos.length - 1; i >= 0; i--){
        if(ciclos[i].inicio <= fecha){ ciclo = ciclos[i]; break; }
      }
      if(ciclo) ciclo.docs.push(d);
      else otros.push(d);
    });

    // Mostrar el ciclo más reciente primero; dentro de cada ciclo, documento más reciente primero
    const bloquesCiclo = ciclos.slice().reverse().map((ciclo, i) => {
      const numeroCiclo = ciclos.length - i; // Ciclo N° cronológico real (1 = primero)
      const docsCiclo = ciclo.docs.slice().sort((a,b) => _fechaOrdenDoc(b) - _fechaOrdenDoc(a));
      docsOrdenParaVer.push(...docsCiclo);
      const tabla = _tablaDocsCarpeta(docsCiclo, idxCorriendo);
      idxCorriendo += docsCiclo.length;
      const contratoDelCiclo = docsCiclo.find(d => d.tipo === 'contrato');
      return `<div style="margin:10px 0;border:1px solid var(--borde);border-radius:8px;overflow:hidden;">
        <div style="background:var(--t-fondo-2);padding:8px 14px;font-size:14px;font-weight:700;display:flex;justify-content:space-between;align-items:center;">
          <span><i class="ti ti-briefcase"></i> Ciclo N° ${numeroCiclo}${contratoDelCiclo?.descripcion ? ' — ' + contratoDelCiclo.descripcion : ''}</span>
          <span style="font-size:14.5px;color:var(--texto3);font-weight:400;">${docsCiclo.length} documento${docsCiclo.length!==1?'s':''}</span>
        </div>
        ${tabla}
      </div>`;
    }).join('');

    let bloqueOtros = '';
    if(otros.length){
      const docsOtrosOrdenados = otros.slice().sort((a,b) => _fechaOrdenDoc(b) - _fechaOrdenDoc(a));
      docsOrdenParaVer.push(...docsOtrosOrdenados);
      const tabla = _tablaDocsCarpeta(docsOtrosOrdenados, idxCorriendo);
      idxCorriendo += docsOtrosOrdenados.length;
      bloqueOtros = `<div style="margin:10px 0;border:1px solid var(--borde);border-radius:8px;overflow:hidden;">
        <div style="background:var(--t-fondo-2);padding:8px 14px;font-size:14px;font-weight:700;">
          <i class="ti ti-file"></i> Otros documentos (sin contrato asociado)
        </div>
        ${tabla}
      </div>`;
    }

    return `<div class="card" style="margin-bottom:16px;">
      <div class="card-title card-title-oscuro">
        <i class="ti ti-building"></i> Carpeta Empresa — ${nombreEmpresa}
      </div>
      ${bloquesCiclo}
      ${bloqueOtros}
    </div>`;
  }).join('');

  cont.innerHTML = bloquesEmpresa;
  _docsCarpetaActual = docsOrdenParaVer; // guarda referencia para _verDocumentoCarpeta, mismo orden que los botones "Ver"
}

let _docsCarpetaActual = [];

function _verDocumentoCarpeta(indice){
  const d = _docsCarpetaActual[indice];
  if(!d) return;

  if(d.tipo === 'contrato' || d.tipo === 'correccion_contrato'){
    // Abre ESE contrato: mismo trabajador, misma fecha de firma y tipo.
    if(typeof cargarContratos === 'function') cargarContratos();
    const delTrab = (contratos || []).filter(c => _mismoTrabajador(c.trabajador_id, d.trabajador_id) || (d.trabajador_rut && c.trabajador_rut === d.trabajador_rut));
    const c = delTrab.find(c => c.fecha_firma === d.fecha_firma && (!d.subtipo || c.tipo === d.subtipo))
           || delTrab.find(c => c.fecha_firma === d.fecha_firma);
    if(c) verContratoPorId(c.id);
    else toast('⚠️ No se pudo ubicar este contrato (revisa en Contratos emitidos)', 'error');
    return;
  }

  if(d.tipo === 'rectificacion_contrato'){
    if(typeof imprimirConstanciaRectificacionPorRef === 'function') imprimirConstanciaRectificacionPorRef(d.ref_id);
    return;
  }

  if(d.tipo === 'pacto_he'){
    if(typeof imprimirPactoHEPorRef === 'function') imprimirPactoHEPorRef(d.ref_id);
    return;
  }

  if(d.tipo === 'descuento'){
    if(typeof imprimirDocumentoDescuentoPorRef === 'function') imprimirDocumentoDescuentoPorRef(d.ref_id);
    return;
  }

  if(d.tipo === 'finiquito'){
    if(typeof cargarFiniquitos === 'function') cargarFiniquitos();
    if(d.folio) imprimirFiniquito(d.folio);
    else toast('⚠️ No se encontró el folio del finiquito', 'error');
    return;
  }

  if(d.tipo === 'liquidacion'){
    if(typeof cargarLiquidaciones === 'function') cargarLiquidaciones();
    imprimirLiquidacion(d.trabajador_rut, d.subtipo); // subtipo guarda el período (AAAA-MM)
    return;
  }

  if(d.tipo === 'anexo'){
    if(typeof cargarContratos === 'function') cargarContratos();
    const idRef = (d.ref_id || '').startsWith('anexo:') ? d.ref_id.slice(6) : '';
    const anexo = (anexos||[]).find(a => idRef && a.id === idRef)
               || (anexos||[]).find(a => a.trabajador_rut === d.trabajador_rut && a.fecha_vigencia === d.fecha_firma);
    if(anexo) generarPDFAnexoPorId(anexo.id);
    else toast('⚠️ No se pudo ubicar el anexo exacto (revisa en el módulo Anexos)', 'error');
    return;
  }

}


/* ════════════════════════════════════════════════════════
   RENOVACIÓN DEL DOCUMENTO MIGRATORIO (dic 2026)
   Registra lo que presentó el trabajador (definitiva, nueva temporal,
   prórroga de 180 días o documento en trámite) sin abrir la ficha. El
   documento anterior queda en la carpeta como historial.
   ════════════════════════════════════════════════════════ */
const _MIG_OPCIONES = [
  ['def', 'Residencia Definitiva', 'Ingresa el vencimiento de su cédula de identidad (se renueva cada 5 años).'],
  ['tem', 'Nueva Residencia Temporal', 'Ingresa la nueva fecha de vencimiento.'],
  ['pro', 'Prórroga / Ampliación de 180 días', 'Se propone la fecha actual + 180 días; puedes corregirla.'],
  ['tra', 'Documento en trámite', 'Comprobante de solicitud: puede seguir trabajando mientras se resuelve.'],
];
const _MIG_TIPO = { def: 'Residencia Definitiva', tem: 'Residencia Temporal', pro: 'Prórroga / Ampliación de Residencia (180 días)', tra: 'Documento en trámite' };
let _migRut = '', _migOp = '';
function _migSumarDias(f, n){ const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function _migContrato(t){
  const hoy = hoyISO();
  const l = (contratos || []).filter(c => (_mismoTrabajador(c.trabajador_id, t.id) || c.trabajador_rut === t.rut) && (c.tipo === 'indefinido' || !c.fecha_termino || c.fecha_termino >= hoy));
  return l.sort((a, b) => (b.fecha_inicio || '').localeCompare(a.fecha_inicio || ''))[0] || null;
}
function abrirRenovacionMigratoria(rut){
  const t = trabajadores.find(x => x.rut === rut);
  if(!t){ toast('⚠️ No se encontró el trabajador', 'error'); return; }
  _migRut = rut; _migOp = '';
  const c = _migContrato(t);
  const dias = t.fecha_venc_migratorio ? _diasHastaFecha(t.fecha_venc_migratorio) : null;
  const venceTxt = t.tipo_doc_migratorio === 'Documento en trámite'
    ? `en trámite${t.num_doc_migratorio ? ' (N° ' + t.num_doc_migratorio + ')' : ''}${t.fecha_solicitud_tramite ? ' desde el ' + fmtFecha(t.fecha_solicitud_tramite) : ''}`
    : (t.fecha_venc_migratorio ? `vence el <b style="color:${dias !== null && dias <= 30 ? 'var(--t-peligro)' : 'inherit'};">${fmtFecha(t.fecha_venc_migratorio)}</b> (${dias < 0 ? 'vencido hace ' + (-dias) + ' día' + (dias === -1 ? '' : 's') : dias === 0 ? 'hoy' : 'en ' + dias + ' día' + (dias === 1 ? '' : 's')})` : 'sin fecha');
  const contTxt = c ? (c.tipo === 'indefinido' || !c.fecha_termino ? ' · contrato indefinido' : ` · contrato hasta el ${fmtFecha(c.fecha_termino)}`) : ' · sin contrato vigente';
  document.getElementById('mig-r-cuerpo').innerHTML = `
    <div style="font-size:14.5px;"><b>${t.nombre}</b> · ${t.rut}${t.nacionalidad ? ' · ' + t.nacionalidad : ''}</div>
    <div style="font-size:13.5px;margin:4px 0 10px;">Documento actual: <b>${t.tipo_doc_migratorio || '—'}</b> · ${venceTxt}${contTxt}</div>
    <div class="form-label" style="margin-bottom:2px;">¿Qué presentó el trabajador? *</div>
    ${_MIG_OPCIONES.map(([v, tit, sub]) => `<label class="mig-op" id="mig-op-${v}" style="display:flex;gap:10px;align-items:flex-start;border:1.5px solid #d0d5dd;border-radius:8px;padding:10px 12px;margin:6px 0;cursor:pointer;">
      <input type="radio" name="mig-r-op" value="${v}" onchange="_migElegir('${v}')" style="width:16px;height:16px;flex:none;margin-top:2px;"><span><b>${tit}</b><div style="font-size:13px;color:var(--texto2);">${sub}</div></span></label>`).join('')}
    <div id="mig-r-campos" style="display:none;">
      <div class="form-grid" style="margin-top:10px;">
        <div class="f-group" id="mig-r-g-fecha"><label class="form-label" id="mig-r-l-fecha">Nueva fecha de vencimiento *</label><input class="f-input" type="date" id="mig-r-fecha" oninput="_migNota()"></div>
        <div class="f-group" id="mig-r-g-num" style="display:none;"><label class="form-label">N° del comprobante de solicitud *</label><input class="f-input" id="mig-r-num" maxlength="40" placeholder="N° de solicitud"></div>
        <div class="f-group"><label class="form-label" id="mig-r-l-pres">Fecha en que lo presentó</label><input class="f-input" type="date" id="mig-r-pres" value="${hoyISO()}" max="${hoyISO()}"></div>
      </div>
      <div id="mig-r-nota" style="font-size:13px;margin-top:6px;"></div>
    </div>
    <div class="tf-rut" style="margin-top:8px;">El documento anterior queda en su carpeta como historial. La ficha se actualiza sola.</div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button class="btn btn-secondary" onclick="document.getElementById('modal-migratorio').style.display='none'">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarRenovacionMigratoria()"><i class="ti ti-check"></i> Registrar renovación</button></div>`;
  document.getElementById('modal-migratorio').style.display = 'flex';
}
function _migElegir(op){
  _migOp = op;
  const t = trabajadores.find(x => x.rut === _migRut) || {};
  _MIG_OPCIONES.forEach(([v]) => { const el = document.getElementById('mig-op-' + v); if(el){ const r = el.querySelector('input'); if(r) r.checked = v === op; el.style.borderColor = v === op ? 'var(--t-acento)' : '#d0d5dd'; el.style.background = v === op ? 'var(--t-acento-sua,#eef6f7)' : '#fff'; } });
  document.getElementById('mig-r-campos').style.display = '';
  const tra = op === 'tra';
  document.getElementById('mig-r-g-fecha').style.display = tra ? 'none' : '';
  document.getElementById('mig-r-g-num').style.display = tra ? '' : 'none';
  document.getElementById('mig-r-l-pres').textContent = tra ? 'Fecha de la solicitud *' : 'Fecha en que lo presentó';
  document.getElementById('mig-r-l-fecha').textContent = op === 'def' ? 'Vencimiento de la cédula de identidad *' : 'Nueva fecha de vencimiento *';
  const f = document.getElementById('mig-r-fecha');
  if(op === 'pro'){
    const base = t.fecha_venc_migratorio && t.tipo_doc_migratorio !== 'Documento en trámite' && t.tipo_doc_migratorio !== 'Residencia Definitiva' ? t.fecha_venc_migratorio : hoyISO();
    f.value = _migSumarDias(base, 180);
  } else f.value = '';
  _migNota();
}
function _migNota(){
  const el = document.getElementById('mig-r-nota');
  if(!el) return;
  const t = trabajadores.find(x => x.rut === _migRut) || {};
  const f = document.getElementById('mig-r-fecha')?.value || '';
  if(_migOp === 'tra' || !f){ el.innerHTML = _migOp === 'tra' ? '<span style="color:var(--texto2);">Te recordaremos a los 90 días de la solicitud revisar si ya se resolvió.</span>' : ''; return; }
  const c = _migContrato(t);
  if(c && c.tipo !== 'indefinido' && c.fecha_termino){
    el.innerHTML = f >= c.fecha_termino ? `<span style="color:var(--t-ok);">✅ Cubre su contrato completo (hasta el ${fmtFecha(c.fecha_termino)}).</span>`
      : `<span style="color:var(--t-aviso);">⚠️ Vence el ${fmtFecha(f)}, antes del término de su contrato (${fmtFecha(c.fecha_termino)}).</span>`;
  } else el.innerHTML = c ? '<span style="color:var(--texto2);">Contrato indefinido: el sistema avisará antes del nuevo vencimiento.</span>' : '';
}
function guardarRenovacionMigratoria(){
  const idx = trabajadores.findIndex(x => x.rut === _migRut);
  if(idx < 0) return;
  const t = trabajadores[idx], op = _migOp, hoy = hoyISO();
  if(!op){ toast('⚠️ Elige qué documento presentó el trabajador', 'error'); return; }
  const fecha = document.getElementById('mig-r-fecha')?.value || '';
  const pres = document.getElementById('mig-r-pres')?.value || '';
  const num = (document.getElementById('mig-r-num')?.value || '').trim();
  const nuevo = { tipo_doc_migratorio: _MIG_TIPO[op] };
  if(op === 'tra'){
    if(!num){ toast('⚠️ Escribe el N° del comprobante de solicitud', 'error'); return; }
    if(!pres){ toast('⚠️ Indica la fecha de la solicitud', 'error'); return; }
    if(pres > hoy){ toast('⚠️ La fecha de la solicitud no puede ser futura', 'error'); return; }
    Object.assign(nuevo, { num_doc_migratorio: num, fecha_solicitud_tramite: pres });
  } else {
    if(!fecha){ toast('⚠️ Indica la nueva fecha de vencimiento', 'error'); return; }
    if(fecha <= hoy){ toast('⚠️ La nueva fecha de vencimiento debe ser posterior a hoy', 'error'); return; }
    const venceActual = ['Residencia Temporal', 'Prórroga / Ampliación de Residencia (180 días)'].includes(t.tipo_doc_migratorio) ? t.fecha_venc_migratorio : '';
    if((op === 'tem' || op === 'pro') && venceActual && fecha <= venceActual){ toast(`⚠️ La nueva fecha debe ser posterior al vencimiento actual (${fmtFecha(venceActual)})`, 'error'); return; }
    Object.assign(nuevo, { fecha_venc_migratorio: fecha, num_doc_migratorio: '', fecha_solicitud_tramite: '' });
  }
  if(pres) nuevo.fecha_presentacion_migratorio = pres;
  const fmtMig = v => v ? fmtFecha(v) : 'sin fecha';
  const antes = `${t.tipo_doc_migratorio || '—'}${t.tipo_doc_migratorio === 'Documento en trámite' ? (t.num_doc_migratorio ? ' N° ' + t.num_doc_migratorio : '') : ' (vencía ' + fmtMig(t.fecha_venc_migratorio) + ')'}`;
  const despues = `${nuevo.tipo_doc_migratorio}${op === 'tra' ? ' N° ' + num + ' (solicitado el ' + fmtFecha(pres) + ')' : ' (vence ' + fmtMig(fecha) + ')'}`;
  if(typeof registrarDocumentoCarpeta === 'function') registrarDocumentoCarpeta({
    trabajador_id: t.id, trabajador_rut: t.rut, empresa_propia_id: t.empresa_propia_id || '',
    tipo: 'migratorio', subtipo: 'renovacion', folio: 'MIG-' + Date.now().toString(36).toUpperCase(),
    fecha_firma: pres || hoy, ref_id: 'mig:' + t.rut + ':' + Date.now(),
    descripcion: `Renovación de documento migratorio — ${antes} → ${despues}` });
  trabajadores[idx] = { ...t, ...nuevo };
  guardarLocal();
  document.getElementById('modal-migratorio').style.display = 'none';
  toast(`✅ Documento de ${t.nombre.split(' ').slice(0, 2).join(' ')} registrado: ${despues}`, 'exito');
  if(typeof renderTablaExtranjeros === 'function') renderTablaExtranjeros();
  if(document.getElementById('p-alertas')?.classList.contains('activa') && typeof renderAlertas === 'function') renderAlertas();
  if(typeof actualizarBadgeAlertas === 'function') actualizarBadgeAlertas();
}
