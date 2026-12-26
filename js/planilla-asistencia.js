/* ════════════════════════════════════════════════════════
   PLANILLA-ASISTENCIA.JS — Planilla del mes (Control de Asistencia)
   AgroContratista · 19-12-2026

   Grilla trabajador × día del mes, POR EMPRESA MANDANTE (una contratista
   lleva el control de cada mandante por separado; el operador ve la suya
   fija). Solo lee: marcaciones (asistencia_AAAA-MM-DD), ausencias
   (novedades), feriados, jornada y contrato — con las MISMAS reglas que
   usa la liquidación (variables.js → _leerAsistenciaMes), para que la
   planilla y el sueldo cuenten lo mismo.

   Marcas:  ✓ vino · ✗ faltó · V vacaciones · PE permiso · L licencia
            F feriado · · no le tocaba (jornada) · – sin contrato ese día
            S faena suspendida · ? día sin marcaciones del mandante (revisar)

   Día sin marcaciones: si NADIE de la mandante marcó un día laboral, no
   se asume falta: la columna queda en ámbar "revisar" y se resuelve con
   Faena suspendida / Cargar asistencia / Todos faltaron. La resolución se
   guarda en 'agro_dias_sin_marca' y la liquidación la respeta.
   ════════════════════════════════════════════════════════ */

const LOCAL_DIAS_SIN_MARCA = 'agro_dias_sin_marca';
let _planMes = '';          // 'AAAA-MM'
let _planDiaSel = '';       // 'AAAA-MM-DD'
let _planUltimo = null;     // último cálculo (para imprimir / exportar)

/* ── Resoluciones de días sin marcaciones ───────────────── */
function _leerDiasSinMarca(){ try{ return Datos.leer(LOCAL_DIAS_SIN_MARCA, null) || []; }catch{ return []; } }
function _resolucionDiaSinMarca(mandanteId, fecha){
  const r = _leerDiasSinMarca().find(x => x.fecha === fecha && (x.mandante_id || '') === (mandanteId || ''));
  return r ? r.resolucion : null;  // 'suspendida' | 'falta' | null
}
function _guardarResolucionDia(mandanteId, fecha, resolucion, motivo){
  const lista = _leerDiasSinMarca().filter(x => !(x.fecha === fecha && (x.mandante_id || '') === (mandanteId || '')));
  if(resolucion){
    const por = (typeof sesionActiva !== 'undefined' && sesionActiva?.usuario) || '';
    lista.push({ id: 'dsm-' + Date.now(), mandante_id: mandanteId || '', fecha, resolucion, motivo: motivo || '', por, el: new Date().toISOString() });
  }
  Datos.guardar(LOCAL_DIAS_SIN_MARCA, lista);
}

/* Mandante de una marcación: el de la marca, o el del trabajador. */
function _mandanteDeMarca(m){
  if(m.mandante_id) return m.mandante_id;
  const t = (trabajadores || []).find(x => x.rut === m.rut);
  return t?.mandante_id || '';
}
/* Marcaciones de un día que pertenecen a una mandante ('' = todas). */
function _marcasDelMandante(fecha, mandanteId){
  let data = [];
  try{ data = Datos.leer('asistencia_' + fecha, []); }catch{ data = []; }
  return mandanteId ? data.filter(m => _mandanteDeMarca(m) === mandanteId) : data;
}

/* ── Utilidades de fecha (texto ISO, sin zona horaria) ──── */
function _planDiasDelMes(ym){
  const [y, m] = ym.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
}
function _planHoyISO(){
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function _planMesMas(ym, n){
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const _PLAN_LETRA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const _PLAN_DIA_LARGO = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const _planDow = f => new Date(f + 'T12:00:00').getDay();

/* ── Estado de un trabajador un día (mismas reglas que la liquidación) ── */
const _PLAN_COD = {
  vino:      ['✓',  'ok',    'Vino'],
  falta:     ['✗',  'mal',   'Faltó (sin marca ni ausencia registrada)'],
  injust:    ['✗',  'mal',   'Ausencia injustificada registrada'],
  vac:       ['V',  'vac',   'Vacaciones'],
  permiso:   ['PE', 'per',   'Permiso'],
  licencia:  ['L',  'lic',   'Licencia médica'],
  otro:      ['O',  'per',   'Ausencia "otro" — reclasificar'],
  feriado:   ['F',  'neu',   'Feriado'],
  nolab:     ['·',  'neu',   'No le tocaba trabajar (jornada)'],
  fuera:     ['–',  'neu',   'Sin contrato ese día'],
  suspendida:['S',  'neu',   'Faena suspendida'],
  sinmarca:  ['?',  'rev',   'Nadie de la mandante marcó este día — revisar'],
  futuro:    ['',   'neu',   ''],
};

function _planEstado(t, fecha, ctx){
  const { hoy, marcasDia, novRut, contrato, mandanteId } = ctx;
  const ym = fecha.slice(0, 7);
  const primer = ym + '-01', ultimo = _planDiasDelMes(ym).slice(-1)[0];
  const ini = (contrato?.fecha_inicio && contrato.fecha_inicio > primer) ? contrato.fecha_inicio : primer;
  const fin = (contrato?.fecha_termino && contrato.fecha_termino < ultimo) ? contrato.fecha_termino : ultimo;
  if(fecha < ini || fecha > fin) return 'fuera';
  if(fecha > hoy) return 'futuro';

  const marcas = marcasDia[fecha] || [];
  if(marcas.some(m => m.rut === t.rut)) return 'vino';

  if(typeof esFeriado === 'function' && esFeriado(fecha)) return 'feriado';
  if(typeof _esDiaLaboral === 'function' && !_esDiaLaboral(t.rut, fecha)) return 'nolab';

  const nov = novRut.find(n => n.aprobado !== false && n.fecha_inicio && fecha >= n.fecha_inicio && fecha <= (n.fecha_fin || n.fecha_inicio));
  if(nov){
    if(nov.tipo === 'vacaciones') return 'vac';
    if(nov.tipo === 'licencia_medica') return 'licencia';
    if(nov.tipo === 'permiso_goce' || nov.tipo === 'permiso_sin_goce') return 'permiso';
    if(nov.tipo === 'ausencia_injustificada') return 'injust';
    return 'otro';
  }

  if(!marcas.length){
    const r = _resolucionDiaSinMarca(mandanteId, fecha);
    if(r === 'suspendida') return 'suspendida';
    if(r !== 'falta') return 'sinmarca';
  }
  return 'falta';
}

/* ── Cálculo de la planilla ─────────────────────────────── */
function _calcularPlanilla(ym, mandanteId){
  const dias = _planDiasDelMes(ym);
  const hoy = _planHoyISO();
  const marcasDia = {};
  dias.forEach(f => { marcasDia[f] = _marcasDelMandante(f, mandanteId); });

  // Trabajadores de la mandante con contrato que toque el mes, o con alguna marca en el mes
  const conMarca = new Set();
  dias.forEach(f => marcasDia[f].forEach(m => conMarca.add(m.rut)));
  const lista = (trabajadores || []).filter(t => {
    if(conMarca.has(t.rut)) return true; // marcó en esta mandante (aunque después se cambiara)
    if(mandanteId && t.mandante_id !== mandanteId) return false;
    const c = (typeof _getContratoVigente === 'function') ? _getContratoVigente(t.rut, ym) : null;
    return !!c || t.estado === 'activo';
  }).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

  const filas = lista.map(t => {
    const contrato = (typeof _getContratoVigente === 'function') ? _getContratoVigente(t.rut, ym) : null;
    const novRut = (typeof getNovedadesPorRut === 'function') ? getNovedadesPorRut(t.rut, ym) : [];
    const ctx = { hoy, marcasDia, novRut, contrato, mandanteId };
    const es = dias.map(f => _planEstado(t, f, ctx));
    return { t, es, racha: _planRachaSinMarca(es, dias),
      vino:   es.filter(e => e === 'vino').length,
      faltas: es.filter(e => e === 'falta' || e === 'injust').length };
  });

  const porDia = dias.map((f, i) => {
    const revisar = f <= hoy && !marcasDia[f].length && filas.some(r => r.es[i] === 'sinmarca');
    return {
      fecha: f, revisar,
      resolucion: _resolucionDiaSinMarca(mandanteId, f),
      vino:   filas.filter(r => r.es[i] === 'vino').length,
      faltas: filas.filter(r => r.es[i] === 'falta' || r.es[i] === 'injust').length,
    };
  });
  return { ym, mandanteId, dias, filas, porDia };
}

/* ✅ dic 2026 — racha más larga de días laborables seguidos sin marca
   en el mes (falta o ausencia injustificada). Feriados, días que no le
   tocaban, días sin marcaciones de nadie y faena suspendida no cuentan
   ni cortan; una marca, vacaciones, licencia o permiso la cortan. */
function _planRachaSinMarca(es, dias){
  let mejor = { dias: 0, desde: '', hasta: '' }, act = { dias: 0, desde: '', hasta: '' };
  es.forEach((e, i) => {
    if(e === 'falta' || e === 'injust'){
      if(!act.dias) act.desde = dias[i];
      act.dias++; act.hasta = dias[i];
      if(act.dias > mejor.dias) mejor = { ...act };
    } else if(!['nolab', 'feriado', 'sinmarca', 'suspendida', 'futuro'].includes(e)){
      act = { dias: 0, desde: '', hasta: '' };
    }
  });
  return mejor;
}

/* Días sin marcaciones sin resolver, para Alertas (mes en curso hasta ayer). */
function diasSinMarcacionPendientes(mandanteId, ym){
  const ayer = (() => { const d = new Date(); d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const p = _calcularPlanilla(ym, mandanteId);
  return p.porDia.filter(d => d.revisar && d.fecha <= ayer).map(d => d.fecha);
}

/* ── Interfaz ───────────────────────────────────────────── */
function initPlanillaAsistencia(){
  if(!_planMes) _planMes = _planHoyISO().slice(0, 7);
  const sel = document.getElementById('plan-mandante');
  if(sel){
    const actual = sel.value;
    const activas = (empresas || []).filter(e => e.estado !== 'inactivo');
    sel.innerHTML = activas.map(e => `<option value="${e.id || e.rut}">${e.nombre}</option>`).join('')
      || '<option value="">— Sin empresas mandantes —</option>';
    if(actual && activas.some(e => (e.id || e.rut) === actual)) sel.value = actual;
    const esOperador = typeof sesionActiva !== 'undefined' && sesionActiva?.rol === 'operador';
    if(esOperador && sesionActiva.mandante_id) sel.value = sesionActiva.mandante_id;
    sel.disabled = !!esOperador;
  }
  renderPlanillaAsistencia();
}

function moverMesPlanilla(n){
  _planMes = _planMesMas(_planMes || _planHoyISO().slice(0, 7), n);
  _planDiaSel = '';
  const d = document.getElementById('plan-dia'); if(d) d.value = '';
  renderPlanillaAsistencia();
}

function buscarDiaPlanilla(){
  const v = document.getElementById('plan-dia')?.value || '';
  if(!v){ _planDiaSel = ''; renderPlanillaAsistencia(); return; }
  _planMes = v.slice(0, 7);
  _planDiaSel = v;
  renderPlanillaAsistencia();
}

function seleccionarDiaPlanilla(fecha){
  _planDiaSel = (_planDiaSel === fecha) ? '' : fecha;
  const d = document.getElementById('plan-dia'); if(d) d.value = _planDiaSel;
  renderPlanillaAsistencia();
}

function renderPlanillaAsistencia(){
  const cont = document.getElementById('plan-contenido');
  if(!cont) return;
  if(!_planMes) _planMes = _planHoyISO().slice(0, 7);
  const mandanteId = document.getElementById('plan-mandante')?.value || '';
  const buscar = (document.getElementById('plan-buscar')?.value || '').toLowerCase().trim();

  const [y, m] = _planMes.split('-').map(Number);
  const nombreMes = new Date(y, m - 1, 1).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  const lbl = document.getElementById('plan-mes-label');
  if(lbl) lbl.textContent = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

  if(!mandanteId){
    cont.innerHTML = `<div class="vacio">Registra una empresa mandante para ver la planilla.</div>`;
    return;
  }

  const p = _calcularPlanilla(_planMes, mandanteId);
  _planUltimo = p;
  const filas = buscar
    ? p.filas.filter(r => {
        const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(buscar) : buscar, qRut = q.replace(/[.\-\s]/g, '');
        return (typeof _normBusqTrab === 'function' ? _normBusqTrab(r.t.nombre) : (r.t.nombre || '').toLowerCase()).includes(q)
          || (/^[0-9k]+$/.test(qRut) && String(r.t.rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
      })
    : p.filas;
  const iSel = p.dias.indexOf(_planDiaSel);

  // Panel del día seleccionado / días por revisar
  let panel = '';
  if(iSel >= 0){
    const d = p.porDia[iSel], f = d.fecha;
    const vinieron = p.filas.filter(r => r.es[iSel] === 'vino');
    const faltaron = p.filas.filter(r => r.es[iSel] === 'falta' || r.es[iSel] === 'injust');
    const otros = p.filas.filter(r => ['vac','permiso','licencia','otro'].includes(r.es[iSel]));
    const resolucion = d.resolucion
      ? `<div class="plan-resuelto">${d.resolucion === 'suspendida' ? 'Marcado como <b>faena suspendida</b>' : 'Marcado como <b>todos faltaron</b>'}
           <button type="button" class="btn btn-secondary btn-sm" onclick="resolverDiaPlanilla('${f}','')">Deshacer</button></div>` : '';
    panel = `<div class="plan-panel ${d.revisar ? 'revisar' : ''}">
      <div class="plan-panel-tit">${_PLAN_DIA_LARGO[_planDow(f)]} ${fmtFecha(f)}
        <button type="button" class="plan-cerrar" onclick="seleccionarDiaPlanilla('${f}')" title="Cerrar">✕</button></div>
      ${d.revisar ? `<div class="plan-revisar-txt"><b>Nadie de esta empresa marcó este día.</b> No se cuenta como falta hasta que lo resuelvas:</div>
        <div class="plan-acciones">
          <button type="button" class="btn btn-secondary btn-sm" onclick="resolverDiaPlanilla('${f}','suspendida')">Faena suspendida</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="cargarAsistenciaDesdePlanilla('${f}')">Cargar asistencia</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="resolverDiaPlanilla('${f}','falta')">Todos faltaron</button>
        </div>` : resolucion}
      ${!d.revisar ? `<div class="plan-cifras">
        <button type="button" class="plan-cifra ok" onclick="verListaDiaPlanilla('${f}','vino')"><span class="n">${vinieron.length}</span> Vinieron <span class="ver">Ver lista</span></button>
        <button type="button" class="plan-cifra mal" onclick="verListaDiaPlanilla('${f}','falta')"><span class="n">${faltaron.length}</span> Faltaron <span class="ver">Ver lista</span></button>
        ${otros.length ? `<button type="button" class="plan-cifra neu" onclick="verListaDiaPlanilla('${f}','otros')"><span class="n">${otros.length}</span> Con ausencia registrada <span class="ver">Ver lista</span></button>` : ''}
      </div>` : ''}
    </div>`;
  } else {
    const pend = p.porDia.filter(d => d.revisar);
    if(pend.length) panel = `<div class="aviso-alerta" style="display:flex;">
      <div><b>${pend.length} día${pend.length > 1 ? 's' : ''} sin marcaciones en esta empresa</b> — no se cuentan como falta hasta resolverlos.
        <div class="aviso-detalle">Haz clic en el día marcado con <b>?</b> para resolverlo: ${pend.map(d => fmtFecha(d.fecha).slice(0, 5)).join(', ')}</div></div></div>`;
  }
  // ✅ dic 2026 — 3 o más días laborables seguidos sin marcar
  const sinMarcar = p.filas.filter(r => r.racha.dias >= 3);
  if(sinMarcar.length) panel += `<div class="aviso-alerta" style="display:flex;">
      <div><b>${sinMarcar.length} trabajador${sinMarcar.length > 1 ? 'es' : ''} con 3 o más días seguidos sin marcar</b> — revisa si es renuncia, abandono o inasistencia (Art. 160 N°3 y 4).
        <div class="aviso-detalle">${sinMarcar.map(r => `${r.t.nombre} (${fmtFecha(r.racha.desde).slice(0, 5)} al ${fmtFecha(r.racha.hasta).slice(0, 5)}, ${r.racha.dias} días)`).join(' · ')}
        <button type="button" class="btn btn-secondary btn-sm" style="margin-left:6px;" onclick="irA('finiquitos')">Ver en Finiquitos</button></div></div></div>`;

  const cab = p.dias.map((f, i) => {
    const d = p.porDia[i];
    const cls = [i === iSel ? 'sel' : '', d.revisar ? 'rev' : '', [0].includes(_planDow(f)) ? 'dom' : ''].join(' ');
    return `<th class="plan-dia ${cls}"><button type="button" onclick="seleccionarDiaPlanilla('${f}')" title="${_PLAN_DIA_LARGO[_planDow(f)]} ${fmtFecha(f)}">
      <span class="plan-letra">${_PLAN_LETRA[_planDow(f)]}</span><span class="plan-num">${+f.slice(8)}</span></button></th>`;
  }).join('');

  const cuerpo = filas.length ? filas.map(r => `<tr>
      <td class="plan-nom"><div class="plan-nom-t">${r.t.nombre || '—'}</div><div class="plan-nom-r">${r.t.rut || ''}</div>${r.racha.dias >= 3 ? `<span class="plan-nom-alerta" title="Días laborables seguidos sin marcar">⚠️ ${r.racha.dias} días seguidos sin marcar</span>` : ''}</td>
      ${r.es.map((e, i) => {
        const [txt, cls, tit] = _PLAN_COD[e];
        const click = (e === 'falta' || e === 'injust') ? ` onclick="clasificarDesdePlanilla('${r.t.rut}','${p.dias[i]}')"` : '';
        return `<td class="plan-c ${i === iSel ? 'sel' : ''} ${p.porDia[i].revisar ? 'rev' : ''}">${txt ? `<span class="ac ac-${cls}${click ? ' clic' : ''}" title="${tit}"${click}>${txt}</span>` : ''}</td>`;
      }).join('')}
      <td class="plan-tot ok">${r.vino}</td><td class="plan-tot mal">${r.faltas}</td>
    </tr>`).join('')
    : `<tr><td colspan="${p.dias.length + 3}" class="vacio">${buscar ? 'Ningún trabajador coincide con la búsqueda.' : 'Sin trabajadores en esta empresa mandante.'}</td></tr>`;

  const pie = `<tr class="plan-pie ok"><td class="plan-nom">Vinieron</td>${p.porDia.map((d, i) => `<td class="plan-c ${i === iSel ? 'sel' : ''}">${d.fecha <= _planHoyISO() && !d.revisar && (d.vino || d.faltas) ? d.vino : ''}</td>`).join('')}<td class="plan-tot ok">${p.filas.reduce((s, r) => s + r.vino, 0)}</td><td></td></tr>
    <tr class="plan-pie mal"><td class="plan-nom">Faltaron</td>${p.porDia.map((d, i) => `<td class="plan-c ${i === iSel ? 'sel' : ''}">${d.fecha <= _planHoyISO() && !d.revisar && (d.vino || d.faltas) ? d.faltas : ''}</td>`).join('')}<td></td><td class="plan-tot mal">${p.filas.reduce((s, r) => s + r.faltas, 0)}</td></tr>`;

  cont.innerHTML = `${panel}
    <div class="tabla-wrap plan-wrap"><table class="plan-tabla">
      <thead><tr><th class="plan-nom">Trabajador</th>${cab}<th class="plan-tot">Vino</th><th class="plan-tot">Faltas</th></tr></thead>
      <tbody>${cuerpo}</tbody><tfoot>${pie}</tfoot></table></div>
    <div class="plan-leyenda">
      <span><span class="ac ac-ok">✓</span> Vino</span><span><span class="ac ac-mal">✗</span> Faltó</span>
      <span><span class="ac ac-vac">V</span> Vacaciones</span><span><span class="ac ac-per">PE</span> Permiso</span>
      <span><span class="ac ac-lic">L</span> Licencia</span><span><span class="ac ac-neu">F</span> Feriado</span>
      <span><span class="ac ac-neu">·</span> No le tocaba</span><span><span class="ac ac-neu">–</span> Sin contrato</span>
      <span><span class="ac ac-neu">S</span> Faena suspendida</span><span><span class="ac ac-rev">?</span> Sin marcaciones — revisar</span>
    </div>`;
}

/* ── Ventana flotante con la lista del día ──────────────── */
function verListaDiaPlanilla(fecha, cual){
  const p = _planUltimo; if(!p) return;
  const i = p.dias.indexOf(fecha); if(i < 0) return;
  const grupos = {
    vino:  { tit: 'Vinieron', cls: 'ok',  filtro: e => e === 'vino' },
    falta: { tit: 'Faltaron', cls: 'mal', filtro: e => e === 'falta' || e === 'injust' },
    otros: { tit: 'Con ausencia registrada', cls: 'neu', filtro: e => ['vac','permiso','licencia','otro'].includes(e) },
  };
  const g = grupos[cual]; if(!g) return;
  const lista = p.filas.filter(r => g.filtro(r.es[i]));
  let m = document.getElementById('plan-modal');
  if(!m){
    m = document.createElement('div');
    m.id = 'plan-modal'; m.className = 'modal-overlay';
    m.addEventListener('click', ev => { if(ev.target === m) cerrarListaDiaPlanilla(); });
    document.body.appendChild(m);
  }
  m.innerHTML = `<div class="plan-modal-caja" role="dialog" aria-modal="true" aria-labelledby="plan-modal-tit">
    <div class="plan-modal-cab">
      <div><div id="plan-modal-tit" class="plan-modal-tit ${g.cls}">${g.tit} · ${lista.length}</div>
        <div class="plan-modal-sub">${_PLAN_DIA_LARGO[_planDow(fecha)]} ${fmtFecha(fecha)} · ${_planEmpresaNombre()}</div></div>
      <button type="button" class="plan-cerrar" onclick="cerrarListaDiaPlanilla()" title="Cerrar">✕</button>
    </div>
    <input class="f-input plan-modal-buscar" placeholder="Buscar nombre o RUT…" oninput="_filtrarListaModalPlanilla(this.value)">
    ${cual === 'falta' && lista.length ? '<div class="plan-ayuda" style="margin:0 0 8px;">Haz clic en un trabajador para clasificar la ausencia (permiso, licencia o falta).</div>' : ''}
    <div class="plan-modal-lista">${lista.length ? lista.map(r => {
      const extra = cual === 'otros' ? `<span class="ac ac-${_PLAN_COD[r.es[i]][1]}">${_PLAN_COD[r.es[i]][0]}</span>` : '';
      const attrs = cual === 'falta' ? `class="plan-modal-fila clic" onclick="cerrarListaDiaPlanilla(); clasificarDesdePlanilla('${r.t.rut}','${fecha}')"` : 'class="plan-modal-fila"';
      return `<div ${attrs} data-q="${((r.t.nombre || '') + ' ' + (r.t.rut || '')).toLowerCase()}">
        <div><div class="plan-nom-t">${r.t.nombre}</div><div class="plan-nom-r">${r.t.rut || ''}</div></div>${extra}</div>`;
    }).join('') : '<div class="vacio">Nadie.</div>'}</div>
  </div>`;
  m.style.display = 'flex';
  m.querySelector('.plan-modal-buscar')?.focus();
}
function _filtrarListaModalPlanilla(q){
  q = (q || '').toLowerCase().trim();
  document.querySelectorAll('#plan-modal .plan-modal-fila').forEach(el => { el.style.display = !q || el.dataset.q.includes(q) ? '' : 'none'; });
}
function cerrarListaDiaPlanilla(){ const m = document.getElementById('plan-modal'); if(m) m.style.display = 'none'; }
document.addEventListener('keydown', ev => { if(ev.key === 'Escape') cerrarListaDiaPlanilla(); });

/* ── Acciones ───────────────────────────────────────────── */
function clasificarDesdePlanilla(rut, fecha){
  irA('ausencias');
  setTimeout(() => { if(typeof clasificarAusencia === 'function') clasificarAusencia(rut, fecha); }, 150);
}

function cargarAsistenciaDesdePlanilla(fecha){
  switchTabAsistencia('manual');
  const f = document.getElementById('manual-fecha') || document.querySelector('#sub-tab-asist-manual input[type=date]');
  if(f){ f.value = fecha; f.dispatchEvent(new Event('change')); }
  toast(`Registra la asistencia del ${fmtFecha(fecha)} a mano o súbela por Excel`, 'exito');
}

function resolverDiaPlanilla(fecha, resolucion){
  const mandanteId = document.getElementById('plan-mandante')?.value || '';
  if(resolucion === 'falta' && !confirm(`¿Confirmas que TODOS los trabajadores de esta empresa faltaron el ${fmtFecha(fecha)}?\n\nSe contará como falta en la liquidación de cada uno (salvo quien tenga permiso, licencia o vacaciones).`)) return;
  let motivo = '';
  if(resolucion === 'suspendida'){
    motivo = prompt(`Faena suspendida el ${fmtFecha(fecha)} — motivo (opcional, ej. lluvia, sin fruta):`, '');
    if(motivo === null) return;
  }
  _guardarResolucionDia(mandanteId, fecha, resolucion, motivo);
  toast(resolucion ? '✅ Día resuelto' : 'Resolución deshecha', 'exito');
  renderPlanillaAsistencia();
}

/* ── Imprimir / Excel ───────────────────────────────────── */
function _planEmpresaNombre(){
  const id = _planUltimo?.mandanteId;
  return (empresas || []).find(e => (e.id || e.rut) === id)?.nombre || '';
}

function imprimirPlanillaAsistencia(){
  const p = _planUltimo; if(!p){ toast('⚠️ Nada para imprimir', 'error'); return; }
  const lbl = document.getElementById('plan-mes-label')?.textContent || p.ym;
  const win = window.open('', '_blank', 'width=1100,height=700');
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Asistencia ${p.ym}</title>
    <style>body{font-family:Arial,Helvetica,sans-serif;margin:16px;font-size:10px;color:#111}
      h1{font-size:15px;margin:0 0 2px} .sub{color:#444;margin:0 0 10px}
      table{border-collapse:collapse;width:100%} th,td{border:1px solid #bbb;padding:2px 3px;text-align:center}
      td.n{text-align:left;white-space:nowrap} th{background:#f1f2f4} .mal{font-weight:700}
      @media print{@page{size:landscape;margin:8mm}}</style></head><body>
    <h1>Planilla de asistencia — ${lbl}</h1>
    <p class="sub">${_planEmpresaNombre()} · ✓ vino · ✗ faltó · V vacaciones · PE permiso · L licencia · F feriado · · no le tocaba · – sin contrato · S faena suspendida · ? sin marcaciones</p>
    <table><thead><tr><th>Trabajador</th>${p.dias.map(f => `<th>${_PLAN_LETRA[_planDow(f)]}<br>${+f.slice(8)}</th>`).join('')}<th>Vino</th><th>Faltas</th></tr></thead>
    <tbody>${p.filas.map(r => `<tr><td class="n">${r.t.nombre}</td>${r.es.map(e => `<td class="${e === 'falta' || e === 'injust' ? 'mal' : ''}">${_PLAN_COD[e][0]}</td>`).join('')}<td><b>${r.vino}</b></td><td><b>${r.faltas}</b></td></tr>`).join('')}</tbody></table>
    <script>setTimeout(()=>window.print(),500);<\/script></body></html>`);
  win.document.close();
}

function exportarPlanillaAsistenciaExcel(){
  const p = _planUltimo; if(!p){ toast('⚠️ Nada para exportar', 'error'); return; }
  const txt = { vino:'✓', falta:'✗', injust:'✗', vac:'V', permiso:'PE', licencia:'L', otro:'O', feriado:'F', nolab:'·', fuera:'–', suspendida:'S', sinmarca:'?', futuro:'' };
  const rows = p.filas.map(r => {
    const o = { 'Trabajador': r.t.nombre, 'RUT': r.t.rut };
    p.dias.forEach((f, i) => { o[`${_PLAN_LETRA[_planDow(f)]} ${+f.slice(8)}`] = txt[r.es[i]]; });
    o['Vino'] = r.vino; o['Faltas'] = r.faltas;
    return o;
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 30 }, { wch: 13 }, ...p.dias.map(() => ({ wch: 4 })), { wch: 6 }, { wch: 7 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Planilla');
  XLSX.writeFile(wb, `Planilla_Asistencia_${p.ym}_${(_planEmpresaNombre() || 'empresa').replace(/[^\wÁÉÍÓÚáéíóúÑñ]+/g, '_')}.xlsx`);
  toast('⬇️ Excel exportado', 'exito');
}
