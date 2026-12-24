/* ════ TRABAJADORES ════ */

function cargarTrabajadores(){
  const fEmp    = document.getElementById('filtro-empresa')?.value || '';
  const fEmpProp= document.getElementById('filtro-empresa-propia')?.value || '';
  const fEst    = document.getElementById('filtro-estado')?.value  || '';
  const fFecha  = document.getElementById('filtro-fecha-ingreso')?.value || '';
  const buscar  = (document.getElementById('buscar-trab')?.value || '').toLowerCase().replace(/\./g,'');

  const lista = trabajadores.filter(t => {
    const m       = findMandante(t);
    const mEmp    = !fEmp || (m?.id === fEmp) || (m?.rut === fEmp) || (t.mandante_id === fEmp);
    const mEmpProp= !fEmpProp || t.empresa_propia_id === fEmpProp;
    const mEst    = !fEst   || t.estado === fEst;
    const rutLimp = (t.rut||'').replace(/\./g,'').toLowerCase();
    const mBus    = !buscar || t.nombre?.toLowerCase().includes(buscar) || rutLimp.includes(buscar);
    const mFecha  = !fFecha || t.fecha_ingreso === fFecha;
    return mEmp && mEmpProp && mEst && mBus && mFecha;
  });

  // KPIs
  const total   = trabajadores.length;
  const activos = trabajadores.filter(t => t.estado === 'activo').length;
  const inact   = total - activos;

  const kT = document.getElementById('kpi-t-total');
  const kA = document.getElementById('kpi-t-activos');
  const kI = document.getElementById('kpi-t-inactivos');
  if(kT) kT.textContent = total;
  if(kA) kA.textContent = activos;
  if(kI) kI.textContent = inact;

  // ✅ KPI "Contratos" eliminado de este módulo — no corresponde mostrar
  // el estado de firma de contratos aquí, ese proceso vive en Contratos
  // (Fase 2, item 11 de la bitácora).

  const tbody = document.getElementById('tbody-trabajadores');
  if(!tbody) return;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--texto3);">
      ${total === 0
        ? '📋 Sin trabajadores — ve a Registro Personal'
        : '🔍 Sin resultados para los filtros'}
    </td></tr>`;
    return;
  }

  tbody.innerHTML = lista.map((t) => {
    const mandante     = findMandante(t);
    const mandanteNom  = mandante ? mandante.nombre : '—';
    const cargoNom     = t.funcion_cargo || '—';
    const empEmpleadora = getEmpresaEmpleadora(t.empresa_propia_id);
    const empPrincipal = empEmpleadora?.razon_social || empEmpleadora?.nombre || '—';
    const activo       = t.estado !== 'inactivo';
    // ✅ Columna/estado de Contrato eliminados de aquí — pertenecen al
    // módulo Contratos, no a Trabajadores (Fase 2, item 16).

    return `<tr>
      <td style="text-align:center;width:36px;">
        <input type="checkbox" class="trab-check"
          data-id="${t.id}" data-rut="${t.rut}"
          style="width:16px;height:16px;accent-color:var(--verde);cursor:pointer;">
      </td>
      <td style="font-size:13.5px;">${empPrincipal}</td>
      <td style="font-size:13.5px;color:var(--texto2);white-space:nowrap;">
        ${t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'}
      </td>
      <td class="rut-mono">${t.rut||'—'}</td>
      <td class="wrap-ok" style="font-size:14.5px;font-weight:500;min-width:160px;">${t.nombre||'—'}</td>
      <td style="font-size:13.5px;">${t.sexo||'—'}</td>
      <td style="font-size:13.5px;">${t.nacionalidad||'—'}</td>
      <td style="font-size:13.5px;">${cargoNom}</td>
      <td style="font-size:13.5px;">${mandanteNom}</td>
      <td>
        <span class="badge ${activo ? 'badge-verde' : 'badge-rojo'}">
          ${activo ? 'Activo' : 'Inactivo'}
        </span>
      </td>
      <td style="min-width:280px;">
        <div style="display:flex;gap:5px;flex-wrap:nowrap;align-items:center;">
          <button class="btn btn-secondary btn-sm"
            onclick="editarTrabajador('${t.id}')" title="Editar">
            <i class="ti ti-edit"></i> Editar
          </button>
          <button class="btn btn-secondary btn-sm"
            onclick="verPerfilTrabajador('${t.id}')" title="Carpeta laboral">
            <i class="ti ti-folder"></i> Carpeta
          </button>
          <button class="btn ${activo ? 'btn-danger' : 'btn-secondary'} btn-sm"
            onclick="cambiarEstado('${t.id}','${activo ? 'inactivo' : 'activo'}')"
            title="${activo ? 'Dar de baja' : 'Reactivar'}">
            <i class="ti ti-${activo ? 'user-minus' : 'user-check'}"></i> ${activo ? 'Baja' : 'Reactivar'}
          </button>
          ${!_tieneMovimientosTrabajador(t.rut) ? `
          <button class="btn btn-danger btn-sm"
            onclick="eliminarTrabajadorDefinitivo('${t.id}')" title="Eliminar definitivamente (sin movimientos registrados)">
            <i class="ti ti-trash"></i> Eliminar
          </button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');
}

function seleccionarTodosTrab(val){
  document.querySelectorAll('.trab-check').forEach(c => c.checked = val);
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


function limpiarFiltroFecha(){
  const el = document.getElementById('filtro-fecha-ingreso');
  if(el){ el.value = ''; cargarTrabajadores(); }
}

/* ── MÓDULO EXTRANJEROS ─────────────────────────────────── */
function actualizarBadgeExtranjeros(extranjeros){
  const badge = document.getElementById('badge-extranjeros-urgente');
  if(!badge) return;
  const urgentes = extranjeros.filter(t => {
    const semaforo = _calcularSemaforo(t.fecha_venc_migratorio);
    return semaforo === 'rojo' || semaforo === 'negro';
  });
  badge.style.display = urgentes.length ? 'inline' : 'none';
  badge.textContent   = urgentes.length;
}

function switchTabTrabajadores(tab){
  // Tabs: 'todos' y 'extranjeros'
  ['todos','extranjeros'].forEach(t => {
    const btn   = document.getElementById(`tab-${t}-trab`);
    const panel = document.getElementById(`sub-tab-${t}-trab`);
    const activo = t === tab;
    if(btn){
      btn.classList.toggle('activo', activo);
    }
    if(panel) panel.style.display = activo ? 'block' : 'none';
  });
  if(tab === 'extranjeros') renderTablaExtranjeros();
}

/* ✅ NUEVO — KPIs de Extranjeros, reutilizando las mismas 4 categorías
   (verde/amarillo/rojo/negro) que ya usa el semáforo de Registro
   Personal y Alertas, para no inventar un criterio nuevo que no calce
   con los badges que ya se ven fila por fila en esta misma tabla.
   Son totales del sistema completo, sin filtrar por los selectores de
   la tabla de abajo — mismo criterio que ya usan los KPIs de la
   pestaña "Trabajadores". */
function renderKpisExtranjeros(){
  const zona = document.getElementById('kpi-extranjeros-zone');
  if(!zona) return;

  const extranjeros = trabajadores.filter(t => esNacionalidadExtranjera(t.nacionalidad));
  const conteo = { verde:0, amarillo:0, rojo:0, negro:0, sinFecha:0 };
  extranjeros.forEach(t => {
    const sem = _calcularSemaforo(t.fecha_venc_migratorio);
    if(sem === 'gris') conteo.sinFecha++;
    else conteo[sem] = (conteo[sem]||0) + 1;
  });

  zona.innerHTML =
    _kpiCard('Vigentes', conteo.verde, '🟢 más de 90 días', 'var(--t-ok)') +
    _kpiCard('Iniciar trámite', conteo.amarillo, '🟡 31 a 90 días', 'var(--t-aviso)') +
    _kpiCard('Urgentes', conteo.rojo, '🔴 30 días o menos', 'var(--t-peligro)') +
    _kpiCard('Vencidos', conteo.negro, '⚫ ya vencidos', 'var(--t-peligro)');
}

function renderTablaExtranjeros(){
  renderKpisExtranjeros();
  const buscar   = (document.getElementById('buscar-extranjero')?.value || '').toLowerCase();
  const fEmpProp = document.getElementById('filtro-empresa-propia-ext')?.value || '';
  const fEmp     = document.getElementById('filtro-empresa-ext')?.value || '';
  const fEst     = document.getElementById('filtro-estado-ext')?.value || '';
  const tbody    = document.getElementById('tbody-extranjeros');
  if(!tbody) return;

  const extranjeros = trabajadores.filter(t => {
    const esExtranjero = esNacionalidadExtranjera(t.nacionalidad);
    if(!esExtranjero) return false;

    const m = findMandante(t);
    const mEmpProp = !fEmpProp || t.empresa_propia_id === fEmpProp;
    const mEmp     = !fEmp || (m?.id === fEmp) || (m?.rut === fEmp) || (t.mandante_id === fEmp);
    const mEst     = !fEst || t.estado === fEst;
    if(!mEmpProp || !mEmp || !mEst) return false;

    if(!buscar) return true;
    return t.nombre?.toLowerCase().includes(buscar) ||
           t.rut?.toLowerCase().replace(/\./g,'').includes(buscar.replace(/\./g,''));
  });

  if(!extranjeros.length){
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--texto3);">
      Sin trabajadores extranjeros registrados</td></tr>`;
    return;
  }

  tbody.innerHTML = extranjeros.map(t => {
    const semaforo  = _calcularSemaforo(t.fecha_venc_migratorio);
    const badge     = _badgeSemaforo(semaforo, t.fecha_venc_migratorio);
    const venc      = t.fecha_venc_migratorio
      ? new Date(t.fecha_venc_migratorio+'T12:00:00')
      : null;
    const diasRest  = venc
      ? Math.floor((venc - new Date()) / (1000*60*60*24))
      : null;
    const diasTxt   = diasRest !== null
      ? (diasRest < 0 ? `Vencido hace ${Math.abs(diasRest)} días` : `${diasRest} días`)
      : '—';
    const fechaTxt  = venc ? venc.toLocaleDateString('es-CL') : '—';

    return `<tr>
      <td class="rut-mono">${t.rut}</td>
      <td style="font-size:14.5px;font-weight:500;">${t.nombre}</td>
      <td style="font-size:13.5px;">${t.nacionalidad}</td>
      <td style="font-size:13.5px;">${t.tipo_doc_migratorio || '—'}</td>
      <td style="font-size:13.5px;">${fechaTxt}</td>
      <td style="font-size:13.5px;">${diasTxt}</td>
      <td style="text-align:center;">${badge}</td>
      <td style="text-align:right;">
        <button class="btn btn-secondary btn-sm" onclick="editarTrabajador('${t.id}')" title="Editar">
          <i class="ti ti-edit"></i> Editar
        </button>
      </td>
    </tr>`;
  }).join('');
}

function _calcularSemaforo(fechaVenc){
  if(!fechaVenc) return 'gris';
  const hoy      = new Date();
  const venc     = new Date(fechaVenc+'T12:00:00');
  const diasRest = Math.floor((venc - hoy) / (1000*60*60*24));
  if(diasRest < 0)   return 'negro';   // vencido
  if(diasRest <= 30) return 'rojo';    // urgente
  if(diasRest <= 90) return 'amarillo';// iniciar trámite
  return 'verde';                      // vigente
}

function _badgeSemaforo(semaforo, fechaVenc){
  const hoy      = new Date();
  const venc     = fechaVenc ? new Date(fechaVenc+'T12:00:00') : null;
  const diasRest = venc ? Math.floor((venc - hoy) / (1000*60*60*24)) : null;

  const map = {
    verde:    ['🟢', 'badge-verde',    'Vigente'],
    amarillo: ['🟡', 'badge-amarillo', `Vence en ${diasRest} días`],
    rojo:     ['🔴', 'badge-rojo',     `⚠️ ${diasRest} días`],
    negro:    ['⚫', 'badge-rojo',     'Vencido'],
    gris:     ['⚪', 'badge-gris',     'Sin fecha'],
  };
  const [icono, cls, texto] = map[semaforo] || map.gris;
  return `<span class="badge ${cls}">${icono} ${texto}</span>`;
}

/* ════════════════════════════════════════════════════════
   PERFIL DE TRABAJADOR — Datos Personales + Carpeta Laboral
   ════════════════════════════════════════════════════════ */
let _perfil_id_actual = null; // ✅ Corregido — RUT vs ID

const _TIPO_DOC_CARPETA = {
  contrato:            { icono:'📄', label:'Contrato' },
  correccion_contrato: { icono:'✏️', label:'Corrección de contrato' },
  rectificacion_contrato: { icono:'✏️', label:'Constancia de rectificación' },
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

  const ini = (t.nombre||'??').split(' ').filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase();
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
            <span class="badge ${t.estado==='activo'?'badge-verde':'badge-gris'}">${t.estado==='activo'?'Activo':'Inactivo'}</span>
          </div>
        </div>
      </div>`;
  }

  _renderDatosPersonalesPerfil(t);
  _renderCarpetaTrabajador(id);
  switchTabPerfil('datos');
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
  const mandante = findMandante(t);
  // ✅ Corregido — EPP e IRL se guardan en el CONTRATO, nunca en el
  // trabajador (contratos.js) — la ficha leía t.epp_entregados/
  // t.irl_declarado directo, que nunca están poblados, así que esta
  // sección siempre se veía vacía sin importar lo que hubiera cargado
  // en el contrato real. Mismo criterio de búsqueda que ya usa Alertas
  // para el mismo dato.
  const contratoEpp = (typeof contratos !== 'undefined' ? contratos : []).find(c => _mismoTrabajador(c.trabajador_id, t.id));

  const fila = (label, valor) => `
    <div style="padding:8px 0;border-bottom:1px solid var(--borde);display:flex;justify-content:space-between;gap:12px;">
      <span style="font-size:14px;color:var(--texto2);">${label}</span>
      <span style="font-size:14px;font-weight:700;text-align:right;">${valor || '—'}</span>
    </div>`;

  let migratorioHTML = '';
  if(esNacionalidadExtranjera(t.nacionalidad)){
    const semaforo = _calcularSemaforo(t.fecha_venc_migratorio);
    migratorioHTML = `
      <div class="form-section" style="margin:18px 0 8px;">
        <i class="ti ti-id"></i> Situación migratoria
      </div>
      ${fila('Tipo de documento', t.tipo_doc_migratorio)}
      ${fila('N° pasaporte o comprobante', t.num_doc_migratorio)}
      ${fila('Vencimiento', t.fecha_venc_migratorio ? fmtFecha(t.fecha_venc_migratorio) : null)}
      <div style="padding:8px 0;">${_badgeSemaforo(semaforo, t.fecha_venc_migratorio)}</div>`;
  }

  cont.innerHTML = `
    <div class="form-section" style="margin-bottom:4px;">
      <i class="ti ti-user"></i> Datos personales
    </div>
    ${fila('Nacionalidad', t.nacionalidad)}
    ${fila('Fecha de nacimiento', t.fecha_nacimiento ? fmtFecha(t.fecha_nacimiento) : null)}
    ${fila('Estado civil', t.estado_civil)}
    ${fila('Domicilio', t.domicilio)}
    ${fila('Correo', t.correo_electronico || (t.sin_correo ? 'No tiene' : null))}

    <div class="form-section" style="margin:18px 0 8px;">
      <i class="ti ti-heart-plus"></i> Previsión
    </div>
    ${fila('AFP', t.afiliacion_afp)}
    ${fila('Sistema de salud', (t.sistema_salud === 'Isapre' && t.isapre_nombre) ? t.isapre_nombre : t.sistema_salud)}${t.plan_isapre_uf ? fila('Plan pactado', String(t.plan_isapre_uf).replace('.', ',') + ' UF') : ''}

    <div class="form-section" style="margin:18px 0 8px;">
      <i class="ti ti-building"></i> Relación laboral
    </div>
    ${fila('Empresa contratista', empEmpleadora?.razon_social || empEmpleadora?.nombre)}
    ${fila('Mandante', mandante?.nombre)}
    ${fila('Cargo', t.funcion_cargo)}
    ${fila('Fecha de ingreso', t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : null)}

    ${migratorioHTML}

    <div class="form-section" style="margin:18px 0 8px;">
      <i class="ti ti-shield-check"></i> EPP entregados
    </div>
    ${fila('Elementos entregados', (contratoEpp?.epp_entregados&&contratoEpp.epp_entregados.length) ? contratoEpp.epp_entregados.join(', ') + (contratoEpp.epp_entregados.includes('Otro')&&contratoEpp.epp_otro?` (${contratoEpp.epp_otro})`:'') : null)}
    ${fila('Fecha de entrega', contratoEpp?.epp_fecha_entrega ? fmtFecha(contratoEpp.epp_fecha_entrega) : null)}

    <div class="form-section" style="margin:18px 0 8px;">
      <i class="ti ti-notebook"></i> RIOHS / IRL
    </div>
    ${fila('Fecha de inducción', contratoEpp?.irl_fecha_induccion ? fmtFecha(contratoEpp.irl_fecha_induccion) : null)}
    <div style="padding:8px 0;">${contratoEpp?.irl_declarado ? '<span class="badge badge-verde">✅ Declarado recibido</span>' : '<span class="badge badge-gris">Pendiente</span>'}</div>`;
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
  const verSePuede = ['contrato','correccion_contrato','rectificacion_contrato','anexo','liquidacion','finiquito'].includes(d.tipo);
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
    if(typeof cargarContratos === 'function') cargarContratos();
    if(typeof poblarSelectTrabajadoresContrato === 'function') poblarSelectTrabajadoresContrato();
    const sel = document.getElementById('c-trabajador');
    if(sel && d.trabajador_id){ sel.value = d.trabajador_id; if(typeof precargarContrato === 'function') precargarContrato(); generarPDFContrato(); }
    else toast('⚠️ No se pudo ubicar el contrato de este trabajador', 'error');
    return;
  }

  if(d.tipo === 'rectificacion_contrato'){
    if(typeof imprimirConstanciaRectificacionPorRef === 'function') imprimirConstanciaRectificacionPorRef(d.ref_id);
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
    if(typeof poblarSelectTrabajadoresContrato === 'function') poblarSelectTrabajadoresContrato();
    const anexo = (anexos||[]).find(a => a.trabajador_rut === d.trabajador_rut && a.fecha_vigencia === d.fecha_firma);
    if(anexo) generarPDFAnexoPorId(anexo.id);
    else toast('⚠️ No se pudo ubicar el anexo exacto (revisa en el módulo Anexos)', 'error');
    return;
  }
}
