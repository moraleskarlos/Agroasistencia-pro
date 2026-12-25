/* ════════════════════════════════════════════════════════
   GESTION-LABORAL.JS — Novedades, Bonificaciones, Descuentos, Horas Extras
   AgroContratista · Versión 2.0
   Los 4 submódulos comparten el mismo patrón de interfaz:
   fila única [Mes] [Empresa] [Trabajador-buscador] [Tipo] para
   revisar, y un formulario "Registrar [algo]" oculto por defecto,
   autocontenido (Empresa → Trabajador-buscador en cascada), para
   crear registros. Ya no existe un filtro global de página.
   ════════════════════════════════════════════════════════ */

const LOCAL_NOV  = 'agro_novedades';
const LOCAL_HAB  = 'agro_haberes_variables';
const LOCAL_DES  = 'agro_descuentos';
const LOCAL_JOR  = 'agro_jornada_especial';

/* ── CARGA / GUARDADO ──────────────────────────────────── */
function cargarGestionLaboral(){
  try{ novedades         = Datos.leer(LOCAL_NOV, null)||[]; }catch{ novedades=[]; }
  try{ haberes_variables = Datos.leer(LOCAL_HAB, null)||[]; }catch{ haberes_variables=[]; }
  try{ descuentos        = Datos.leer(LOCAL_DES, null)||[]; }catch{ descuentos=[]; }
  try{ jornada_especial  = Datos.leer(LOCAL_JOR, null)||[]; }catch{ jornada_especial=[]; }
}

function guardarNovedades(){       _completarTrabajadorId(novedades); Datos.guardar(LOCAL_NOV, novedades); }
function guardarHaberes(){         _completarTrabajadorId(haberes_variables); Datos.guardar(LOCAL_HAB, haberes_variables); }
function guardarDescuentos(){      _completarTrabajadorId(descuentos); Datos.guardar(LOCAL_DES, descuentos); }
function guardarJornadaEspecial(){ _completarTrabajadorId(jornada_especial); Datos.guardar(LOCAL_JOR, jornada_especial); }

/* ── INIT DEL MÓDULO ───────────────────────────────────── */
let _tabBonosActivo = 'gl-haberes';
let _guardandoGL = false;
const _buscadoresGL = {};

/* ✅ Separado en 3 páginas (Ausencias / Bonos y Horas Extras / Descuentos)
   — antes era una sola página con 4 sub-tabs. Los 3 init reutilizan las
   mismas funciones de carga/selects/buscadores (que ya cubrían los 4
   submódulos a la vez, sin distinción), solo cambia qué se renderiza al
   final según qué página se está abriendo. */
function initAusencias(){
  cargarGestionLaboral();
  _poblarSelectsGL();
  _initBuscadoresGL();
  // Dic 2026 — Vacaciones es un módulo propio (menú lateral, p-vacaciones).
  // Ausencias queda en una sola pantalla, sin pestañas.
  renderNovedades(); _renderKPIsGL();
}

function initBonos(){
  cargarGestionLaboral();
  _poblarSelectsGL();
  _initBuscadoresGL();
  switchTabBonos(_tabBonosActivo);
}

function initDescuentos(){
  cargarGestionLaboral();
  _poblarSelectsGL();
  _initBuscadoresGL();
  renderDescuentos();
  _renderKPIsGL();
}

/* Compatibilidad: antes Ausencias tenía 2 pestañas. Vacaciones ahora es
   su propio módulo; una llamada antigua a 'rem-vacaciones' lleva allá. */
function switchTabAusencias(tab){
  if(tab === 'rem-vacaciones'){ if(typeof irA === 'function') irA('vacaciones'); return; }
  renderNovedades(); _renderKPIsGL();
}

/* Alterna entre Bonificaciones y Horas Extras — únicos 2 sub-tabs que
   quedaron juntos en la página "Bonos y Horas Extras" (comparten el
   criterio "aumentan el pago", pero son 2 submódulos independientes,
   cada uno con sus propios 4 KPIs — no deben verse los 8 a la vez). */
function switchTabBonos(tab){
  _tabBonosActivo = tab;
  ['gl-haberes','gl-jornada'].forEach(id => {
    const btn     = document.getElementById('tab-' + id);
    const panel   = document.getElementById('panel-' + id);
    const activo  = id === tab;
    if(btn)   { btn.classList.toggle('activo', activo); }
    if(panel) { panel.style.display = activo ? 'block' : 'none'; }
  });
  const kpisHaberes = ['gl-kpi-haberes','gl-kpi-hab-trabajadores','gl-kpi-hab-registros','gl-kpi-hab-promedio'];
  const kpisJornada = ['gl-kpi-hextra','gl-kpi-jor-trabajadores','gl-kpi-jor-registros','gl-kpi-jor-recargo100'];
  kpisHaberes.forEach(id => { const el = document.getElementById(id); if(el) el.style.display = tab==='gl-haberes' ? '' : 'none'; });
  kpisJornada.forEach(id => { const el = document.getElementById(id); if(el) el.style.display = tab==='gl-jornada' ? '' : 'none'; });
  if(tab === 'gl-haberes') renderHaberes();
  if(tab === 'gl-jornada') renderJornada();
  _renderKPIsGL();
}

/* Mes actual en formato YYYY-MM, usado como valor por defecto de los
   4 selectores "Mes" (uno por submódulo). */
function _mesActual(){
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}`;
}

function _poblarSelectsGL(){
  const mes = _mesActual();
  ['gl-nov-rev-mes','gl-hab-rev-mes','gl-des-rev-mes','gl-jor-rev-mes','gl-des-mes'].forEach(id => {
    const el = document.getElementById(id);
    if(el && !el.value) el.value = mes;
  });
  _poblarEmpresasGL();
}

/* Puebla los 8 selectores de Empresa (Revisar + Registrar, ×4 submódulos).
   Usa Empresa Propia (la contratista que realmente emplea y paga al
   trabajador) — no Empresa Mandante (el cliente donde se presta el
   servicio, sin vínculo laboral con el trabajador). El de "Registrar"
   nunca tiene la opción "Todas" — hay que elegir una empresa puntual
   para poder registrar; si solo existe una empresa propia en el
   sistema, se deja preseleccionada automáticamente. */
function _poblarEmpresasGL(){
  ['gl-nov-rev-empresa','gl-hab-rev-empresa','gl-des-rev-empresa','gl-jor-rev-empresa'].forEach(id => {
    const sel = document.getElementById(id);
    if(!sel) return;
    const val = sel.value;
    sel.innerHTML = '<option value="">Todas las Empresas</option>'
      + (empresas_propias||[]).map(e => `<option value="${e.id}">${e.nombre||e.razon_social}</option>`).join('');
    if(val) sel.value = val;
  });
  ['gl-nov-reg-empresa','gl-hab-reg-empresa','gl-des-reg-empresa','gl-jor-reg-empresa'].forEach(id => {
    const sel = document.getElementById(id);
    if(!sel) return;
    const val = sel.value;
    if((empresas_propias||[]).length === 1){
      sel.innerHTML = `<option value="${empresas_propias[0].id}">${empresas_propias[0].nombre||empresas_propias[0].razon_social}</option>`;
      sel.value = empresas_propias[0].id;
    } else {
      sel.innerHTML = '<option value="">— Seleccionar empresa —</option>'
        + (empresas_propias||[]).map(e => `<option value="${e.id}">${e.nombre||e.razon_social}</option>`).join('');
      if(val) sel.value = val;
    }
  });
}

/* Inicializa los 8 Buscadores de Trabajador (Revisar + Registrar, ×4
   submódulos) y conecta la cascada Empresa → Trabajador de cada uno. */
/* ✅ Paso 6 (A6) — se conectan UNA sola vez. Antes, cada visita a
   Ausencias, Bonos o Descuentos volvía a agregar los mismos listeners:
   tras 6 visitas, cambiar el Mes recalculaba la tabla 6 veces. Los
   buscadores leen los datos vigentes en cada uso (getRuts/renders), así
   que no hace falta recrearlos. */
let _buscadoresGLIniciados = false;
function _initBuscadoresGL(){
  if(_buscadoresGLIniciados) return;
  _buscadoresGLIniciados = true;
  const renders = { nov: renderNovedades, hab: renderHaberes, des: renderDescuentos, jor: renderJornada };
  ['nov','hab','des','jor'].forEach(prefix => {
    _buscadoresGL[prefix+'-rev'] = initBuscadorTrabajador({
      inputId:    `gl-${prefix}-rev-trabajador-input`,
      dropdownId: `gl-${prefix}-rev-trabajador-dropdown`,
      hiddenId:   `gl-${prefix}-rev-trabajador`,
      permiteVacio: true,
      getRuts: () => _rutsFiltrados(document.getElementById(`gl-${prefix}-rev-empresa`)?.value || ''),
      onSelect: () => { renders[prefix](); _renderKPIsGL(); },
      onClear:  () => { renders[prefix](); _renderKPIsGL(); },
    });
    _buscadoresGL[prefix+'-reg'] = initBuscadorTrabajador({
      inputId:    `gl-${prefix}-reg-trabajador-input`,
      dropdownId: `gl-${prefix}-reg-trabajador-dropdown`,
      hiddenId:   `gl-${prefix}-reg-trabajador`,
      permiteVacio: false,
      getRuts: () => _rutsFiltrados(document.getElementById(`gl-${prefix}-reg-empresa`)?.value || ''),
    });
    document.getElementById(`gl-${prefix}-reg-empresa`)?.addEventListener('change', () => _buscadoresGL[prefix+'-reg']?.reset());
    document.getElementById(`gl-${prefix}-rev-empresa`)?.addEventListener('change', () => {
      _buscadoresGL[prefix+'-rev']?.reset(); renders[prefix](); _renderKPIsGL();
    });
    document.getElementById(`gl-${prefix}-rev-mes`)?.addEventListener('change', () => { renders[prefix](); _renderKPIsGL(); });
    document.getElementById(`gl-${prefix}-rev-tipo`)?.addEventListener('change', () => renders[prefix]());
  });
}

/* ── KPIs — 4 por submódulo, cada uno con su propio filtro Mes/Empresa ── */
function _renderKPIsGL(){
  if(document.getElementById('aus-kpis-wrap')) _renderKPIsAusencias();

  const mesHab      = document.getElementById('gl-hab-rev-mes')?.value || '';
  const fechaHab    = document.getElementById('gl-hab-rev-fecha')?.value || '';
  const mandanteHab = document.getElementById('gl-hab-rev-empresa')?.value || '';
  const rutsHab     = _rutsFiltrados(mandanteHab);
  let   habPer      = haberes_variables.filter(h => h.periodo === mesHab && rutsHab.includes(h.trabajador_rut));
  if(fechaHab) habPer = habPer.filter(h => h.fecha === fechaHab);
  const totalHab    = habPer.reduce((s,h) => s + (parseFloat(h.monto)||0), 0);
  const trabHab     = new Set(habPer.map(h => h.trabajador_rut)).size;
  const promHab     = habPer.length ? totalHab / habPer.length : 0;
  _setKPI('gl-kpi-haberes',         '$'+totalHab.toLocaleString('es-CL'),          'bonificaciones');
  _setKPI('gl-kpi-hab-trabajadores', trabHab,                                      'trabajadores');
  _setKPI('gl-kpi-hab-registros',    habPer.length,                                'registros');
  _setKPI('gl-kpi-hab-promedio',     '$'+Math.round(promHab).toLocaleString('es-CL'),'promedio por registro');

  const mesDes      = document.getElementById('gl-des-rev-mes')?.value || '';
  const mandanteDes = document.getElementById('gl-des-rev-empresa')?.value || '';
  const rutsDes     = _rutsFiltrados(mandanteDes);
  const fechaDes    = document.getElementById('gl-des-rev-fecha')?.value || '';
  let   desPer      = descuentos.filter(d => d.periodo === mesDes && rutsDes.includes(d.trabajador_rut));
  if(fechaDes) desPer = desPer.filter(d => d.fecha === fechaDes);
  const totalDes    = desPer.reduce((s,d) => s + (parseFloat(d.monto)||0), 0);
  const trabDes     = new Set(desPer.map(d => d.trabajador_rut)).size;
  // Con el modelo de "una cuota por mes", cada registro que aparece en el
  // período YA es una cuota activa de ese mes — no hace falta comparar
  // contra un contador de pagadas.
  const cuotasAct   = desPer.length;
  const saldoTotal  = desPer.reduce((s,d) => s + Math.max(0, parseFloat(d.monto_total||0) - (parseFloat(d.monto||0) * (d.numero_cuota||1))), 0);
  _setKPI('gl-kpi-descuentos',      '$'+totalDes.toLocaleString('es-CL'), 'descuentos período');
  _setKPI('gl-kpi-des-trabajadores', trabDes,                             'trabajadores');
  _setKPI('gl-kpi-des-cuotas',       cuotasAct,                           'cuotas activas');
  _setKPI('gl-kpi-des-saldo',        '$'+saldoTotal.toLocaleString('es-CL'), 'saldo pendiente');

  const mesJor      = document.getElementById('gl-jor-rev-mes')?.value || '';
  const fechaJor    = document.getElementById('gl-jor-rev-fecha')?.value || '';
  const mandanteJor = document.getElementById('gl-jor-rev-empresa')?.value || '';
  const rutsJor     = _rutsFiltrados(mandanteJor);
  let   jorPer      = jornada_especial.filter(j => j.periodo === mesJor && rutsJor.includes(j.trabajador_rut));
  if(fechaJor) jorPer = jorPer.filter(j => j.fecha === fechaJor);
  const totalHex    = jorPer.filter(j => j.tipo==='hora_extra').reduce((s,j) => s + (parseFloat(j.horas)||0), 0);
  const trabJor     = new Set(jorPer.map(j => j.trabajador_rut)).size;
  const recargo100  = jorPer.filter(j => j.tipo==='hora_extra' && j.recargo==='100').reduce((s,j) => s + (parseFloat(j.horas)||0), 0);
  _setKPI('gl-kpi-hextra',          totalHex.toFixed(1)+' h', 'horas extra');
  _setKPI('gl-kpi-jor-trabajadores', trabJor,                 'trabajadores');
  _setKPI('gl-kpi-jor-registros',    jorPer.length,            'registros');
  _setKPI('gl-kpi-jor-recargo100',   recargo100.toFixed(1)+' h','recargo 100%');
}

function _setKPI(id, val, sub){
  const el = document.getElementById(id);
  if(!el) return;
  el.querySelector('.kpi-value').textContent = val;
  el.querySelector('.kpi-sub').textContent   = sub;
}

/* ════════════════════════════════════════════════════════
   TAB 1 — AUSENCIAS (Faltas y Permisos) · rediseño dic 2026
   - Se listan quienes tenían CONTRATO en el mes (no los activos de hoy).
   - "Por revisar" (antes "Sin clasificar") usa la misma regla que la Planilla: un día sin
     marcas de toda la mandante no es falta hasta resolverlo allá.
   - Días seguidos sin clasificar se agrupan en una fila.
   ════════════════════════════════════════════════════════ */
const _AUS_MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
let _ausFiltroTipo = '';   // tarjeta o desplegable "Tipo" elegido ('legal:<clave>' para un permiso legal)
function _ausPeriodo(){
  const el = document.getElementById('gl-nov-rev-mes');
  if(el && !el.value) el.value = _mesActual();
  return el?.value || _mesActual();
}
function moverMesAusencias(n){
  const el = document.getElementById('gl-nov-rev-mes');
  const [y, m] = _ausPeriodo().split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  el.value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  _detalleAbiertoRut = null;
  renderNovedades(); _renderKPIsGL();
}
function limpiarFiltrosAusencias(){
  ['aus-buscar','gl-nov-rev-empresa','aus-mandante','aus-tipo'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  const v = document.getElementById('aus-vista'); if(v) v.value = 'pendientes';
  _ausFiltroTipo = '';
  renderNovedades(); _renderKPIsGL();
}
function _ausVista(v){ const el = document.getElementById('aus-vista'); if(el) el.value = v; _ausFiltroTipo = ''; renderNovedades(); _renderKPIsGL(); }
function _ausTarjeta(k){ _ausFiltroTipo = _ausFiltroTipo === k ? '' : k; renderNovedades(); _renderKPIsGL(); }
function _ausTipoDesplegable(v){ _ausFiltroTipo = v || ''; renderNovedades(); _renderKPIsGL(); }

/* Opciones del desplegable "Tipo" (mismas claves que las tarjetas; los
   permisos legales van uno por uno). */
function _ausOpcionesTipo(){
  const legales = typeof _PERMISOS_LEGALES !== 'undefined' ? Object.entries(_PERMISOS_LEGALES).map(([k, p]) => ['legal:' + k, 'Permiso legal · ' + p.label]) : [];
  return [['sinclasif', 'Por revisar'], ['licencia', 'Licencia médica'], ['goce', 'Permiso con goce (todos)'], ...legales,
          ['singoce', 'Permiso sin goce'], ['horas', 'Permiso por horas'], ['falta', 'Falta injustificada']];
}
/* ¿La novedad corresponde al tipo elegido? */
function _ausCoincideTipo(n, k){
  if(k.startsWith('legal:')) return n.permiso_legal === k.slice(6);
  return _ausGrupo(n) === k;
}

/* Trabajadores con contrato que toque el mes */
function _rutsConContratoEnMes(periodo, empresaId){
  const { desde, hasta } = _rangoPeriodo(periodo);
  return (trabajadores || []).filter(t => {
    if(empresaId && t.empresa_propia_id !== empresaId) return false;
    return (contratos || []).some(c => (_mismoTrabajador(c.trabajador_id, t.id) || c.trabajador_rut === t.rut)
      && (!c.fecha_inicio || c.fecha_inicio <= hasta) && (c.tipo === 'indefinido' || !c.fecha_termino || c.fecha_termino >= desde));
  }).map(t => t.rut);
}
function _fechaRefMes(periodo){
  const { hasta } = _rangoPeriodo(periodo);
  const hoy = hoyISO();
  return hoy < hasta ? hoy : hasta;
}

/* Datos del mes para la tabla y las tarjetas (respeta empresa, mandante y buscador) */
function _datosAusenciasMes(){
  const periodo  = _ausPeriodo();
  const empresa  = document.getElementById('gl-nov-rev-empresa')?.value || '';
  const mandante = document.getElementById('aus-mandante')?.value || '';
  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(document.getElementById('aus-buscar')?.value) : '';
  const qRut = q.replace(/[.\-\s]/g, '');
  if(typeof cargarContratos === 'function' && !(contratos || []).length) cargarContratos();
  const ref = _fechaRefMes(periodo);
  let ruts = _rutsConContratoEnMes(periodo, empresa);
  if(mandante) ruts = ruts.filter(r => { const t = trabajadores.find(x => x.rut === r); return typeof _mandanteTrabEnFecha === 'function' ? _mandanteTrabEnFecha(t, ref) === mandante : t?.mandante_id === mandante; });
  if(q) ruts = ruts.filter(r => { const t = trabajadores.find(x => x.rut === r); return _normBusqTrab(t?.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(r).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)); });
  const ausencias = _leerAusenciasAsistencia(periodo, ruts);
  const novsPer   = novedades.filter(n => _novedadTocaPeriodo(n, periodo) && ruts.includes(n.trabajador_rut));
  const filas = ruts.map(rut => {
    const t = trabajadores.find(x => x.rut === rut);
    const novsRut = novsPer.filter(n => n.trabajador_rut === rut);
    const clasif = new Set();
    novsRut.forEach(n => { let d = n.fecha_inicio; const fin = n.fecha_fin || n.fecha_inicio; while(d <= fin){ clasif.add(d); d = _sumarDiaISO(d); } });
    const sinClasif = ausencias.filter(a => a.rut === rut && !clasif.has(a.fecha));
    const totalDias = novsRut.reduce((s, n) => s + (n.tipo === 'permiso_horas' ? 0 : _diasNovedadEnPeriodo(n, periodo)), 0);
    const horas = novsRut.filter(n => n.tipo === 'permiso_horas').reduce((s, n) => s + (parseFloat(n.horas) || 0), 0);
    return { rut, t, sinClasif, novsRut, totalDias, horas };
  }).filter(f => f.t);
  return { periodo, filas, novsPer };
}

/* Tipo "de tarjeta" de una novedad */
function _ausGrupo(n){
  if(n.tipo === 'permiso_horas') return 'horas';
  if(n.tipo === 'licencia_medica') return 'licencia';
  if(n.tipo === 'permiso_goce') return 'goce';
  if(n.tipo === 'permiso_sin_goce') return 'singoce';
  if(n.tipo === 'ausencia_injustificada' || n.tipo === 'otro') return 'falta';
  if(n.tipo === 'vacaciones') return 'vacaciones';
  return 'otro';
}

function _renderKPIsAusencias(){
  const wrap = document.getElementById('aus-kpis-wrap');
  if(!wrap) return;
  const { periodo, filas } = _datosAusenciasMes();
  const dias = g => filas.reduce((s, f) => s + f.novsRut.filter(n => _ausGrupo(n) === g).reduce((a, n) => a + _diasNovedadEnPeriodo(n, periodo), 0), 0);
  const sinC = filas.reduce((s, f) => s + f.sinClasif.length, 0);
  const trabSin = filas.filter(f => f.sinClasif.length).length;
  const horas = filas.reduce((s, f) => s + f.horas, 0);
  const T = [
    ['sinclasif', 'Por revisar', sinC, `días · ${trabSin} trabajador${trabSin !== 1 ? 'es' : ''}`, 'var(--t-peligro)'],
    ['licencia', 'Licencias', dias('licencia'), 'días', 'var(--t-acento)'],
    ['goce', 'Permiso con goce', dias('goce'), 'días (incluye legales)', 'var(--t-ok)'],
    ['singoce', 'Permiso sin goce', dias('singoce'), 'días', 'var(--t-aviso)'],
    ['falta', 'Faltas', dias('falta'), 'días', 'var(--t-peligro)'],
    ['horas', 'Permisos por horas', String(horas).replace('.', ','), 'horas', 'var(--texto)'],
  ];
  wrap.innerHTML = T.map(([k, l, v, s, c]) => `<button type="button" class="kpi kpi-filtro${_ausFiltroTipo === k ? ' on' : ''}" onclick="_ausTarjeta('${k}')" title="${_ausFiltroTipo === k ? 'Quitar filtro' : 'Ver solo estos'}">
    <div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${s}</div></button>`).join('');
}

/* Agrupa días sin clasificar seguidos (los fines de semana o feriados entre
   medio no cortan la racha si no le tocaba trabajar). */
function _rachasSinClasificar(rut, lista){
  const fechas = lista.map(a => a.fecha).sort();
  const rachas = [];
  fechas.forEach(f => {
    const r = rachas[rachas.length - 1];
    if(r){
      let d = _sumarDiaISO(r.hasta), continua = true;
      while(d < f){ if(typeof _esDiaLaboral === 'function' ? _esDiaLaboral(rut, d) : true){ continua = false; break; } d = _sumarDiaISO(d); }
      if(continua){ r.hasta = f; r.n++; return; }
    }
    rachas.push({ desde: f, hasta: f, n: 1 });
  });
  return rachas;
}

function renderNovedades(){
  const tbody = document.getElementById('tbody-novedades');
  if(!tbody) return;
  const periodo = _ausPeriodo();
  const [y, m] = periodo.split('-').map(Number);
  const lbl = document.getElementById('aus-mes-label'); if(lbl) lbl.textContent = `${_AUS_MESES[m - 1]} ${y}`;
  // Chips cortos
  const selE = document.getElementById('gl-nov-rev-empresa'); if(selE?.options[0]) selE.options[0].text = 'Todas';
  const selM = document.getElementById('aus-mandante');
  if(selM){
    const val = selM.value;
    selM.innerHTML = '<option value="">Todos</option>' + (empresas || []).map(e => `<option value="${e.id || e.rut}">${e.nombre}</option>`).join('');
    selM.value = val;
  }
  _avisoPlanillaAusencias(periodo);

  const { filas } = _datosAusenciasMes();
  const vista = document.getElementById('aus-vista')?.value || 'pendientes';
  const nPend = filas.filter(f => f.sinClasif.length).length;
  const nReg  = filas.filter(f => f.novsRut.length).length;
  const chips = document.getElementById('aus-chips');
  if(chips) chips.innerHTML = [['pendientes', 'Con pendientes', nPend], ['registros', 'Con registros', nReg], ['todos', 'Todos', filas.length]]
    .map(([v, t, n]) => `<button type="button" class="ce-chip${vista === v && !_ausFiltroTipo ? ' on' : ''}" onclick="_ausVista('${v}')">${t} <b>${n}</b></button>`).join('');

  let lista = filas;
  if(_ausFiltroTipo === 'sinclasif') lista = filas.filter(f => f.sinClasif.length);
  else if(_ausFiltroTipo) lista = filas.filter(f => f.novsRut.some(n => _ausCoincideTipo(n, _ausFiltroTipo)));
  else if(vista === 'pendientes') lista = filas.filter(f => f.sinClasif.length);
  else if(vista === 'registros') lista = filas.filter(f => f.novsRut.length);

  const aviso = document.getElementById('aus-aviso-tarjeta');
  const nombres = Object.fromEntries(_ausOpcionesTipo());
  const selT = document.getElementById('aus-tipo');
  if(selT){
    selT.innerHTML = '<option value="">Todos</option>' + _ausOpcionesTipo().map(([k, t]) => `<option value="${k}">${t}</option>`).join('');
    selT.value = _ausFiltroTipo;
  }
  if(aviso){
    aviso.style.display = _ausFiltroTipo ? 'flex' : 'none';
    aviso.innerHTML = _ausFiltroTipo ? `<span>Mostrando solo: <strong>${nombres[_ausFiltroTipo]}</strong></span><button type="button" class="ce-limpiar" onclick="_ausTarjeta('${_ausFiltroTipo}')">Ver todos</button>` : '';
  }

  if(!lista.length){
    const msg = !filas.length ? 'Sin trabajadores con contrato en este mes'
      : (vista === 'pendientes' && !_ausFiltroTipo ? '✅ Todos al día: no hay días por revisar este mes' : '🔍 Sin resultados para los filtros');
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--texto3);">${msg}</td></tr>`;
    return;
  }

  tbody.innerHTML = lista.sort((a, b) => (b.sinClasif.length - a.sinClasif.length) || (a.t.nombre || '').localeCompare(b.t.nombre || '')).map(f => {
    const rid = f.rut.replace(/\W/g, '');
    const ep = getEmpresaEmpleadora(f.t.empresa_propia_id);
    const abierto = _detalleAbiertoRut === f.rut;
    const pend = f.sinClasif.length ? `<span class="badge badge-amarillo" style="white-space:nowrap;">⚠️ ${f.sinClasif.length} día${f.sinClasif.length !== 1 ? 's' : ''}</span>` : '<span class="badge badge-verde" style="white-space:nowrap;">✅ Al día</span>';
    const reg = f.novsRut.length ? f.novsRut.slice(0, 3).map(n => _badgeNovedad(n.tipo, n)).join(' ') + (f.novsRut.length > 3 ? ` <span class="tf-rut">+${f.novsRut.length - 3}</span>` : '') : '<span style="color:var(--texto3);">—</span>';
    const diasTxt = (f.totalDias ? f.totalDias : '') + (f.horas ? `${f.totalDias ? ' · ' : ''}${String(f.horas).replace('.', ',')} h` : '') || '—';
    return `<tr id="fila-res-${rid}">
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${f.t.nombre}</div><div class="tf-rut">${f.rut}</div></td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${ep?.razon_social || ep?.nombre || '—'}</td>
      <td>${pend}</td>
      <td class="wrap-ok">${reg}</td>
      <td style="text-align:center;font-size:14.5px;">${diasTxt}</td>
      <td style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" onclick="toggleDetalleNovedad('${f.rut}')"><i class="ti ti-chevron-${abierto ? 'up' : 'down'}"></i> ${abierto ? 'Cerrar' : 'Revisar'}</button></td>
    </tr>
    <tr id="detalle-${rid}" style="display:${abierto ? '' : 'none'};"><td colspan="6" style="padding:0;background:var(--gris-bg);"><div style="padding:12px 18px;">${_htmlDetalleNovedad(f)}</div></td></tr>`;
  }).join('');
}

let _detalleAbiertoRut = null;
function toggleDetalleNovedad(rut){
  _detalleAbiertoRut = _detalleAbiertoRut === rut ? null : rut;
  renderNovedades();
}
function _reabrirDetalleSiCorresponde(){ /* el detalle abierto se conserva al volver a dibujar */ }

function _htmlDetalleNovedad(f){
  const rachas = _rachasSinClasificar(f.rut, f.sinClasif);
  const filas = [
    ...rachas.map(r => ({ orden: r.desde, html: `<div class="aus-det-fila">
        <span>${r.desde === r.hasta ? _fmtFecha(r.desde) : `${_fmtFecha(r.desde).slice(0, 5)} al ${_fmtFecha(r.hasta)}`}</span>
        <span class="badge badge-amarillo" style="width:max-content;">⚠️ ${r.n > 1 ? r.n + ' días seguidos' : 'Por revisar'}</span>
        <span style="color:var(--texto2);">Sin marca en Asistencia</span>
        <button class="btn btn-primary btn-sm" onclick="abrirModalAusencia('${f.rut}', '', '${r.desde}', '${r.hasta}')"><i class="ti ti-tag"></i> ${r.n > 1 ? `Clasificar los ${r.n}` : 'Clasificar'}</button>
      </div>` })),
    ...f.novsRut.map(n => {
      const rango = n.tipo === 'permiso_horas' ? `${_fmtFecha(n.fecha_inicio)} · ${n.hora_desde || ''}–${n.hora_hasta || ''}`
        : (n.fecha_fin && n.fecha_fin !== n.fecha_inicio ? `${_fmtFecha(n.fecha_inicio).slice(0, 5)} al ${_fmtFecha(n.fecha_fin)}` : _fmtFecha(n.fecha_inicio));
      const cant = n.tipo === 'permiso_horas' ? `${String(n.horas || 0).replace('.', ',')} h` : `${n.dias || 1} día${(n.dias || 1) > 1 ? 's' : ''}`;
      const extra = [n.licencia_numero ? `N° ${n.licencia_numero}` : '', n.licencia_tipo ? _LIC_TIPOS[n.licencia_tipo] || n.licencia_tipo : '', n.observacion || ''].filter(Boolean).join(' · ');
      return { orden: n.fecha_inicio, html: `<div class="aus-det-fila">
        <span>${rango}</span>
        <span>${_badgeNovedad(n.tipo, n)} <span class="badge badge-gris">${cant}</span></span>
        <span style="color:var(--texto2);">${extra || '—'}</span>
        <button class="btn btn-danger btn-sm" onclick="eliminarNovedad('${n.id}')" title="Eliminar"><i class="ti ti-trash"></i></button>
      </div>` };
    }),
  ].sort((a, b) => a.orden.localeCompare(b.orden));
  if(!filas.length) return '<div style="color:var(--texto3);font-size:14.5px;padding:6px 0;">Sin movimientos este mes</div>';
  return filas.map(x => x.html).join('') + (rachas.some(r => r.n > 1) ? '<div class="tf-rut" style="padding-top:6px;">Los días seguidos se agrupan en una fila: se clasifican de una vez (ej. una licencia).</div>' : '');
}

/* Aviso: días sin marcas de toda la mandante (se resuelven en la Planilla) */
function _avisoPlanillaAusencias(periodo){
  const cont = document.getElementById('aus-aviso-planilla');
  if(!cont) return;
  if(typeof diasSinMarcacionPendientes !== 'function'){ cont.innerHTML = ''; return; }
  const items = [];
  (empresas || []).forEach(e => {
    const dias = diasSinMarcacionPendientes(e.id || e.rut, periodo) || [];
    if(dias.length) items.push(`${e.nombre} (${dias.map(d => _fmtFecha(d).slice(0, 5)).join(', ')})`);
  });
  cont.innerHTML = items.length ? `<div class="aus-aviso"><span>📅 <strong>Días sin marcas de toda la mandante:</strong> ${items.join(' · ')}. Se resuelven en la Planilla del mes y <strong>no aparecen aquí como falta</strong>.</span>
    <button type="button" class="ce-limpiar" onclick="irA('asistencia');setTimeout(()=>{switchTabAsistencia('planilla');},150);">Ir a la Planilla</button></div>` : '';
}

/* Determina si el trabajador tiene una marcación REAL de asistencia
   (hora_entrada) en una fecha puntual. Usa el mismo criterio que
   variables.js (_leerAsistenciaMes) para no tener dos definiciones
   distintas de "asistió" en el sistema. */
function _tieneMarcacionAsistencia(rut, fecha){
  const data = Datos.leer('asistencia_' + fecha, []);
  const reg  = data.find(x => x.rut === rut);
  return !!(reg && reg.hora_entrada);
}

/* Recorre un rango [inicio, fin] y devuelve las fechas donde el
   trabajador ya tiene asistencia marcada — usado para bloquear el
   registro de una ausencia que contradice un dato real. */
function _diasConAsistenciaEnRango(rut, inicio, fin){
  const conflictos = [];
  let d = inicio;
  while(d <= fin){
    if(_tieneMarcacionAsistencia(rut, d)) conflictos.push(d);
    d = _sumarDiaISO(d);
  }
  return conflictos;
}

function _leerAusenciasAsistencia(periodo, ruts){
  if(!periodo) return [];
  const [anio, mes] = periodo.split('-').map(Number);
  const diasMes     = new Date(anio, mes, 0).getDate();
  const ausencias   = [];

  // 🐛 Corregido — mismo arreglo aplicado a _leerAsistenciaMes
  // (variables.js): acotar al rango real de contrato de cada
  // trabajador. Sin esto, un trabajador contratado a mitad de mes
  // aparecía con "faltas" en los días previos a su propia contratación,
  // solo porque OTRO trabajador de la misma empresa sí marcó asistencia
  // esos días (lo que hacía que el día "existiera" para el módulo).
  const primerDiaPeriodo = `${anio}-${String(mes).padStart(2,'0')}-01`;
  const ultimoDiaPeriodo = `${anio}-${String(mes).padStart(2,'0')}-${String(diasMes).padStart(2,'0')}`;
  const rangoPorRut = {};
  ruts.forEach(rut => {
    const contrato = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, periodo) : null;
    const inicio = (contrato?.fecha_inicio && contrato.fecha_inicio > primerDiaPeriodo) ? contrato.fecha_inicio : primerDiaPeriodo;
    const fin    = (contrato?.fecha_termino && contrato.fecha_termino < ultimoDiaPeriodo) ? contrato.fecha_termino : ultimoDiaPeriodo;
    rangoPorRut[rut] = { inicio, fin };
  });

  for(let d = 1; d <= diasMes; d++){
    const fecha = `${anio}-${String(mes).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const clave = 'asistencia_' + fecha;
    const data  = Datos.leer(clave, []);
    // ✅ Corregido: si ese día no hay NINGÚN dato de asistencia guardado
    // (nadie marcó nada), significa que el día no fue registrado por el
    // módulo de Asistencia — no que todos los trabajadores faltaron. Antes,
    // un mes sin datos (ej. un mes futuro) marcaba a TODOS como "sin
    // clasificar" en cada día hábil, generando listas falsas como
    // "23 sin clasificar" sin que existiera ninguna inasistencia real.
    if(!data.length) continue;
    ruts.forEach(rut => {
      const rango = rangoPorRut[rut];
      if(fecha < rango.inicio || fecha > rango.fin) return; // fuera del rango real del contrato
      // ✅ dic 2026 — misma regla que la Planilla y la liquidación: si nadie
      // de SU mandante marcó ese día, no se asume falta (se resuelve en la
      // Planilla: faena suspendida / todos faltaron).
      const tM = trabajadores.find(x => x.rut === rut);
      const mandanteT = typeof _mandanteTrabEnFecha === 'function' ? _mandanteTrabEnFecha(tM, fecha) : (tM?.mandante_id || '');
      if(mandanteT && typeof _mandanteDeMarca === 'function' && !data.some(m => _mandanteDeMarca(m) === mandanteT)){
        const resDia = typeof _resolucionDiaSinMarca === 'function' ? _resolucionDiaSinMarca(mandanteT, fecha) : null;
        if(resDia !== 'falta') return;
      }
      const marcacion = data.find(x => x.rut === rut);
      // ✅ Paso 2c — jornada del trabajador + feriados (antes: siempre
      // lunes a viernes, sin feriados). Misma regla que la liquidación.
      if(!marcacion && _esDiaLaboral(rut, fecha)){
        ausencias.push({ rut, fecha });
      }
    });
  }
  return ausencias;
}

/* ── Ventana "Registrar ausencia" ─────────────────────────── */
const _LIC_TIPOS = {
  comun:       'Enfermedad o accidente común',
  laboral:     'Accidente del trabajo o enfermedad profesional',
  maternal:    'Maternal (pre y posnatal)',
  hijo_menor:  'Enfermedad grave de hijo menor de 1 año',
  otra:        'Otra',
};
/* Permisos legales pagados (Código del Trabajo). modo: corridos | habiles66 (lunes a sábado sin
   feriados, Art. 66) | jornada (días de su jornada, continuos). */
const _PERMISOS_LEGALES = {
  fall_hijo:      { label:'Fallecimiento de un hijo',                    dias:10, modo:'corridos',  ley:'Art. 66 — 10 días corridos' },
  fall_conyuge:   { label:'Fallecimiento de cónyuge o conviviente civil', dias:7,  modo:'corridos',  ley:'Art. 66 — 7 días corridos' },
  fall_gestacion: { label:'Fallecimiento de hijo en gestación',          dias:7,  modo:'habiles66', ley:'Art. 66 — 7 días hábiles' },
  fall_padres:    { label:'Fallecimiento de padre, madre o hermano(a)',   dias:4,  modo:'habiles66', ley:'Art. 66 — 4 días hábiles (lunes a sábado)' },
  nacimiento:     { label:'Nacimiento de un hijo (padre)',               dias:5,  modo:'jornada',   ley:'Art. 195 — 5 días' },
  matrimonio:     { label:'Matrimonio o Acuerdo de Unión Civil',         dias:5,  modo:'jornada',   ley:'Art. 207 bis — 5 días hábiles continuos' },
};
const _MOTIVOS_AUSENCIA = [
  ['licencia_medica', 'Licencia médica'],
  ['permiso_goce', 'Permiso con goce de sueldo'],
  ['permiso_sin_goce', 'Permiso sin goce de sueldo'],
  ['permiso_legal', 'Permiso legal (fallecimiento, nacimiento, matrimonio)'],
  ['permiso_horas', 'Permiso por horas'],
  ['vacaciones', 'Vacaciones'],
  ['ausencia_injustificada', 'Falta injustificada'],
];

/* Fecha de término de un permiso legal desde la fecha de inicio */
function _finPermisoLegal(rut, desde, clave){
  const p = _PERMISOS_LEGALES[clave];
  if(!p || !desde) return desde;
  if(p.modo === 'corridos') return _sumarDiasISO(desde, p.dias - 1);
  let d = desde, n = 0, fin = desde, guard = 0;
  while(n < p.dias && guard++ < 60){
    const ok = p.modo === 'habiles66'
      ? (_diaSemanaISO(d) !== 0 && !(typeof esFeriado === 'function' && esFeriado(d)))
      : (typeof _esDiaLaboral === 'function' ? _esDiaLaboral(rut, d) : _diaSemanaISO(d) % 6 !== 0);
    if(ok){ n++; fin = d; }
    d = _sumarDiasISO(d, 1);
  }
  return fin;
}

function abrirModalAusencia(rut, motivo, desde, hasta){
  const modal = document.getElementById('modal-ausencia');
  const cuerpo = document.getElementById('aus-modal-cuerpo');
  if(!modal || !cuerpo) return;
  const t = rut ? trabajadores.find(x => x.rut === rut) : null;
  cuerpo.innerHTML = `
    <div class="f-group" style="position:relative;"><label class="form-label">Trabajador *</label>
      <input class="f-input" id="aus-m-buscar" placeholder="Busca por nombre o RUT…" autocomplete="off" value="${t ? `${t.nombre} · ${t.rut}` : ''}" oninput="_ausModalBuscar()">
      <input type="hidden" id="aus-m-rut" value="${t ? t.rut : ''}">
      <div id="aus-m-lista" class="aus-m-lista" style="display:none;"></div></div>
    <div class="f-group" style="margin-top:10px;"><label class="form-label">Motivo *</label>
      <select class="f-input" id="aus-m-motivo" onchange="_ausModalCampos()"><option value="">— Seleccionar —</option>
        ${_MOTIVOS_AUSENCIA.map(([v, l]) => `<option value="${v}"${v === motivo ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
    <div id="aus-m-campos"></div>
    <div class="f-group" style="margin-top:10px;"><label class="form-label">Observación</label>
      <input class="f-input" id="aus-m-obs" maxlength="160" placeholder="Opcional"></div>
    <div id="aus-m-resumen" class="tf-rut" style="margin-top:8px;"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="cerrarModalAusencia()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarAusenciaModal()"><i class="ti ti-check"></i> Guardar</button></div>`;
  cuerpo.dataset.desde = desde || '';
  cuerpo.dataset.hasta = hasta || desde || '';
  modal.style.display = 'flex';
  _ausModalCampos();
  if(!t) setTimeout(() => document.getElementById('aus-m-buscar')?.focus(), 50);
}
function cerrarModalAusencia(){ const m = document.getElementById('modal-ausencia'); if(m) m.style.display = 'none'; }

function _ausModalBuscar(){
  const q = _normBusqTrab(document.getElementById('aus-m-buscar').value), qRut = q.replace(/[.\-\s]/g, '');
  document.getElementById('aus-m-rut').value = '';
  const lista = document.getElementById('aus-m-lista');
  if(!q){ lista.style.display = 'none'; return; }
  const ruts = new Set(_rutsConContratoEnMes(_ausPeriodo(), ''));
  const res = (trabajadores || []).filter(t => (ruts.has(t.rut) || t.estado === 'activo')
    && (_normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)))).slice(0, 8);
  lista.innerHTML = res.length ? res.map(t => `<div class="aus-m-op" onclick="_ausModalElegir('${t.rut}')">${t.nombre} <span class="tf-rut" style="display:inline;">· ${t.rut}</span></div>`).join('') : '<div class="aus-m-op" style="color:var(--texto3);cursor:default;">Sin resultados</div>';
  lista.style.display = 'block';
}
function _ausModalElegir(rut){
  const t = trabajadores.find(x => x.rut === rut);
  document.getElementById('aus-m-rut').value = rut;
  document.getElementById('aus-m-buscar').value = `${t.nombre} · ${t.rut}`;
  document.getElementById('aus-m-lista').style.display = 'none';
  _ausModalCampos();
}

function _ausModalCampos(){
  const cuerpo = document.getElementById('aus-modal-cuerpo');
  const motivo = document.getElementById('aus-m-motivo')?.value || '';
  const cont = document.getElementById('aus-m-campos');
  const desde = document.getElementById('aus-m-desde')?.value || cuerpo.dataset.desde || '';
  const hasta = document.getElementById('aus-m-hasta')?.value || cuerpo.dataset.hasta || desde;
  const fechas = (lbl1, lbl2) => `<div class="aus-m-g2"><div class="f-group"><label class="form-label">${lbl1} *</label><input type="date" class="f-input" id="aus-m-desde" value="${desde}" onchange="_ausModalResumen(true)"></div>
    <div class="f-group"><label class="form-label">${lbl2} *</label><input type="date" class="f-input" id="aus-m-hasta" value="${hasta}" onchange="_ausModalResumen()"></div></div>`;
  let html = '';
  if(motivo === 'licencia_medica'){
    html = fechas('Desde', 'Hasta') + `<div class="aus-m-g2"><div class="f-group"><label class="form-label">N° de licencia</label><input class="f-input" id="aus-m-lic-num" maxlength="20" placeholder="Ej: 3-4567890"></div>
      <div class="f-group"><label class="form-label">Tipo de licencia</label><select class="f-input" id="aus-m-lic-tipo"><option value="">— Seleccionar —</option>${Object.entries(_LIC_TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>`;
  } else if(motivo === 'permiso_legal'){
    html = `<div class="f-group" style="margin-top:10px;"><label class="form-label">Tipo de permiso legal *</label><select class="f-input" id="aus-m-legal" onchange="_ausModalResumen(true)"><option value="">— Seleccionar —</option>
      ${Object.entries(_PERMISOS_LEGALES).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join('')}</select></div>` + fechas('Desde', 'Hasta');
  } else if(motivo === 'permiso_horas'){
    html = `<div class="aus-m-g2"><div class="f-group"><label class="form-label">Fecha *</label><input type="date" class="f-input" id="aus-m-desde" value="${desde}" onchange="_ausModalResumen()"></div>
      <div class="f-group"><label class="form-label">¿Con goce de sueldo? *</label><select class="f-input" id="aus-m-goce" onchange="_ausModalResumen()"><option value="si">Con goce (se paga)</option><option value="no">Sin goce (se descuentan las horas)</option></select></div></div>
      <div class="aus-m-g2"><div class="f-group"><label class="form-label">Desde *</label><input type="time" class="f-input" id="aus-m-hdesde" onchange="_ausModalResumen()"></div>
      <div class="f-group"><label class="form-label">Hasta *</label><input type="time" class="f-input" id="aus-m-hhasta" onchange="_ausModalResumen()"></div></div>`;
  } else if(motivo){
    html = fechas('Desde', 'Hasta');
  }
  cont.innerHTML = html;
  // Permiso por horas: si ese día tiene marca, propone el resto de la jornada
  if(motivo === 'permiso_horas') _ausPropuestaHoras();
  _ausModalResumen();
}
function _ausPropuestaHoras(){
  const rut = document.getElementById('aus-m-rut')?.value, fecha = document.getElementById('aus-m-desde')?.value;
  if(!rut || !fecha) return;
  const reg = Datos.leer('asistencia_' + fecha, []).find(x => x.rut === rut);
  const hor = typeof _horarioContratoDia === 'function' ? _horarioContratoDia(rut, fecha) : null;
  const hd = document.getElementById('aus-m-hdesde'), hh = document.getElementById('aus-m-hhasta');
  if(reg?.hora_salida && hor?.fin && reg.hora_salida < hor.fin && hd && !hd.value){ hd.value = reg.hora_salida; hh.value = hor.fin; }
}
function _ausModalResumen(recalcFin){
  const motivo = document.getElementById('aus-m-motivo')?.value || '';
  const rut = document.getElementById('aus-m-rut')?.value || '';
  const res = document.getElementById('aus-m-resumen');
  const dEl = document.getElementById('aus-m-desde'), hEl = document.getElementById('aus-m-hasta');
  if(motivo === 'permiso_legal'){
    const clave = document.getElementById('aus-m-legal')?.value;
    if(clave && dEl?.value && (recalcFin || !hEl.value)) hEl.value = _finPermisoLegal(rut, dEl.value, clave);
    if(res) res.textContent = clave ? `${_PERMISOS_LEGALES[clave].ley} · con goce (lo paga el empleador). Fecha de término calculada según la ley; ajústala si corresponde.` : '';
    return;
  }
  if(motivo === 'permiso_horas'){
    if(!document.getElementById('aus-m-hdesde')?.value) _ausPropuestaHoras();
    const h1 = document.getElementById('aus-m-hdesde')?.value, h2 = document.getElementById('aus-m-hhasta')?.value;
    const horas = h1 && h2 && h2 > h1 ? Math.round(((+h2.slice(0, 2) * 60 + +h2.slice(3)) - (+h1.slice(0, 2) * 60 + +h1.slice(3))) / 6) / 10 : 0;
    const goce = document.getElementById('aus-m-goce')?.value === 'si';
    const reg = rut && dEl?.value ? Datos.leer('asistencia_' + dEl.value, []).find(x => x.rut === rut) : null;
    if(res) res.textContent = (horas ? `${String(horas).replace('.', ',')} h · ${goce ? 'se pagan' : 'se descuentan en la liquidación'}` : '')
      + (reg ? ` · ese día tiene marca ${reg.hora_entrada}–${reg.hora_salida || '…'}` : '');
    return;
  }
  if(hEl && dEl && dEl.value && (!hEl.value || hEl.value < dEl.value)) hEl.value = dEl.value;
  if(!res) return;
  if(dEl?.value && hEl?.value){
    const n = _calcDias(dEl.value, hEl.value);
    const txt = { licencia_medica: `${n} día${n !== 1 ? 's' : ''} corridos · no se pagan (subsidio aparte)`,
      permiso_goce: `${n} día${n !== 1 ? 's' : ''} · se pagan`,
      permiso_sin_goce: 'se descuentan los días de su jornada',
      ausencia_injustificada: 'se descuentan los días de su jornada',
      vacaciones: 'se cuentan días hábiles; se pagan' }[motivo] || '';
    // Aviso: el derecho a vacaciones nace al año de servicio (Art. 67 CT)
    const ant = motivo === 'vacaciones' && rut && typeof _vacEsAnticipada === 'function' && _vacEsAnticipada(rut, dEl.value);
    res.textContent = txt + (ant ? ' · ⚠️ Anticipadas: tiene menos de 1 año de servicio; deben ser de común acuerdo' : '');
  } else res.textContent = '';
}

function guardarAusenciaModal(){
  const rut = document.getElementById('aus-m-rut')?.value;
  const motivo = document.getElementById('aus-m-motivo')?.value;
  const obs = (document.getElementById('aus-m-obs')?.value || '').trim();
  if(!rut){ toast('⚠️ Busca y elige al trabajador', 'error'); return; }
  if(!motivo){ toast('⚠️ Elige el motivo', 'error'); return; }
  const desde = document.getElementById('aus-m-desde')?.value;
  if(!desde){ toast('⚠️ Ingresa la fecha', 'error'); return; }
  let datos = { rut, tipo: motivo, inicio: desde, fin: document.getElementById('aus-m-hasta')?.value || desde, obs };
  if(motivo === 'licencia_medica'){
    datos.extra = { licencia_numero: (document.getElementById('aus-m-lic-num')?.value || '').trim(), licencia_tipo: document.getElementById('aus-m-lic-tipo')?.value || '' };
  }
  if(motivo === 'permiso_legal'){
    const clave = document.getElementById('aus-m-legal')?.value;
    if(!clave){ toast('⚠️ Elige el tipo de permiso legal', 'error'); return; }
    datos.tipo = 'permiso_goce';
    datos.extra = { permiso_legal: clave };
  }
  if(motivo === 'permiso_horas'){
    const h1 = document.getElementById('aus-m-hdesde')?.value, h2 = document.getElementById('aus-m-hhasta')?.value;
    if(!h1 || !h2 || h2 <= h1){ toast('⚠️ Ingresa el horario del permiso (desde y hasta)', 'error'); return; }
    const horas = Math.round(((+h2.slice(0, 2) * 60 + +h2.slice(3)) - (+h1.slice(0, 2) * 60 + +h1.slice(3))) / 6) / 10;
    datos.fin = desde;
    datos.extra = { horas, goce: document.getElementById('aus-m-goce')?.value === 'si', hora_desde: h1, hora_hasta: h2 };
  }
  if(datos.fin < datos.inicio){ toast('⚠️ La fecha de término no puede ser anterior al inicio', 'error'); return; }
  const ok = _guardarNovedadCore(datos);
  if(!ok) return;
  toast(datos.tipo === 'vacaciones' && typeof _vacEsAnticipada === 'function' && _vacEsAnticipada(datos.rut, datos.inicio)
    ? '✅ Vacaciones registradas (anticipadas: menos de 1 año de servicio, de común acuerdo)' : '✅ Ausencia registrada', 'exito');
  cerrarModalAusencia();
  _detalleAbiertoRut = rut;
  renderNovedades(); _renderKPIsGL();
  if(typeof renderVacaciones === 'function' && document.getElementById('p-vacaciones')?.classList.contains('activa')) renderVacaciones();
}

/* Entrada desde otros módulos (Alertas, Planilla, Liquidaciones) */
function clasificarAusencia(rut, fecha){
  if(fecha){ const el = document.getElementById('gl-nov-rev-mes'); if(el) el.value = fecha.slice(0, 7); }
  _detalleAbiertoRut = rut;
  if(typeof switchTabAusencias === 'function') switchTabAusencias('gl-novedades');
  abrirModalAusencia(rut, '', fecha, fecha);
}
function toggleFormNovedad(){ abrirModalAusencia(); }
function guardarNovedad(){ guardarAusenciaModal(); }

/* Núcleo de guardado de una novedad — comparte validaciones y persistencia
   entre el formulario de arriba (Registrar Ausencia) y el mini-formulario
   inline de "Clasificar" dentro del detalle (misma lógica, dos entradas
   distintas). Devuelve true/false según si guardó o no; el llamador
   decide qué hacer con el resultado (toast, cerrar formulario, etc.). */
function _guardarNovedadCore({ rut, tipo, inicio, fin, obs, extra }){
  if(_guardandoGL) return false;

  // ✅ Paso 4 (A3) — el motivo "Otro" se eliminó: pagaba el día completo
  // sin dejar rastro en la liquidación. Cada ausencia debe tener un motivo
  // real (licencia, permiso con o sin goce, vacaciones o injustificada).
  if(tipo === 'otro'){
    toast('⚠️ El motivo "Otro" ya no existe — elige el motivo real de la ausencia', 'error');
    return false;
  }

  if(_bloqueaPorMesCerradoRango(rut, inicio, fin || inicio)) return false;

  // ✅ Validación cruzada contra Asistencia — reemplaza al paso de
  // aprobación manual que se eliminó. Si el trabajador ya tiene una
  // marcación real (hora_entrada) en algún día del rango, no se permite
  // registrar una ausencia ahí: el dato objetivo de Asistencia prevalece
  // sobre un registro manual que lo contradice.
  // El permiso por horas es justamente para un día con marca parcial.
  const conflictos = tipo === 'permiso_horas' ? [] : _diasConAsistenciaEnRango(rut, inicio, fin || inicio);
  if(conflictos.length){
    const t = trabajadores.find(x => x.rut === rut);
    toast(`⚠️ ${t?.nombre||'El trabajador'} ya tiene asistencia marcada el ${_fmtFecha(conflictos[0])}${conflictos.length>1?` (y ${conflictos.length-1} día(s) más)`:''} — no se puede registrar una ausencia en un día con asistencia confirmada`, 'error');
    return false;
  }

  // ✅ NUEVO — Validación cruzada entre novedades: un trabajador no puede
  // tener dos motivos de ausencia distintos (o repetidos) en fechas que se
  // superponen. Reemplaza al chequeo de "duplicado exacto" — este es más
  // amplio, porque también detecta motivos DISTINTOS que se cruzan (ej.
  // licencia médica y permiso sin goce el mismo día), no solo repetidos.
  const conflictoNov = novedades.find(n =>
    n.trabajador_rut === rut &&
    n.fecha_inicio <= (fin || inicio) && n.fecha_fin >= inicio);
  if(conflictoNov){
    const t = trabajadores.find(x => x.rut === rut);
    toast(`⚠️ ${t?.nombre||'Este trabajador'} ya tiene "${_labelNovedad(conflictoNov.tipo)}" registrado entre ${_fmtFecha(conflictoNov.fecha_inicio)} y ${_fmtFecha(conflictoNov.fecha_fin)} — no puede tener dos motivos en fechas que se cruzan`, 'error');
    return false;
  }

  let dias = fin ? _calcDias(inicio, fin) : 1;
  if(tipo === 'permiso_horas') dias = 0;
  // ✅ Paso 2c — falta injustificada: solo días de la jornada. Si el rango
  // no tiene ninguno (ej. un domingo para alguien de lunes a viernes, o
  // un feriado), no hay falta que registrar.
  if(typeof TIPOS_NOVEDAD_DIAS_LABORALES !== 'undefined' && TIPOS_NOVEDAD_DIAS_LABORALES.includes(tipo) && typeof _diasLaboralesEnRango === 'function'){
    dias = _diasLaboralesEnRango(rut, inicio, fin || inicio);
    if(dias === 0){
      toast(`⚠️ En esas fechas el trabajador no tenía que trabajar (fuera de su jornada o feriado) — no corresponde registrar ${tipo === 'permiso_sin_goce' ? 'permiso sin goce' : 'falta'}`, 'error');
      return false;
    }
  }
  // ✅ Paso 2d (A1) — vacaciones en días hábiles (lunes a viernes sin
  // feriados; el sábado es siempre inhábil para el feriado, Art. 69).
  if(tipo === 'vacaciones' && typeof _diasHabilesFeriado === 'function'){
    dias = _diasHabilesFeriado(inicio, fin || inicio);
    if(dias === 0){
      toast('⚠️ Ese rango no tiene días hábiles (solo fin de semana o feriados) — no descuenta vacaciones', 'error');
      return false;
    }
    // ✅ V2 — no se pueden tomar más vacaciones que el saldo disponible
    // (criterio del usuario: la mayoría de los contratos son temporales,
    // y un adelanto de feriado no se puede recuperar al finiquitar).
    // Disponible = devengado al día de inicio (contrato vigente, con la
    // fracción del mes) − todas las vacaciones ya registradas en ese
    // contrato, también las de fechas posteriores.
    if(typeof calcularSaldoVacaciones === 'function'){
      const sal = calcularSaldoVacaciones(rut, inicio);
      if(!sal.error){
        const tomadas = _diasVacacionesTomados(rut, null, sal.fecha_ingreso);
        const disponible = +(sal.dias_devengados_total - tomadas).toFixed(2);
        if(dias > disponible + 0.001){
          const t = trabajadores.find(x => x.rut === rut);
          toast(`⚠️ ${t?.nombre||'El trabajador'} tiene ${Math.max(0, disponible).toLocaleString('es-CL')} día(s) hábil(es) de vacaciones disponibles al ${_fmtFecha(inicio)} y se están pidiendo ${dias} — registra como máximo ${Math.max(0, Math.floor(disponible))} día(s)`, 'error');
          return false;
        }
      }
    }
  }

  _guardandoGL = true;
  const nov  = {
    id:              Date.now().toString(),
    trabajador_rut:  rut,
    periodo:         inicio.slice(0,7),
    tipo,
    fecha_inicio:    inicio,
    fecha_fin:       fin || inicio,
    dias,
    observacion:     obs,
    // Se eliminó el paso de aprobación por separado — guardar el
    // formulario es el único trámite necesario. registrado_por y
    // fecha_registro (abajo) quedan como el registro de auditoría de
    // quién ingresó la novedad y cuándo.
    aprobado:        true,
    ...(tipo === 'vacaciones' && typeof _vacEsAnticipada === 'function' && _vacEsAnticipada(rut, inicio) ? { anticipadas: true } : {}),
    registrado_por:  sesionActiva?.usuario||'admin',
    fecha_registro:  hoyISO(),
    ...(extra || {}),
  };

  novedades.push(nov);
  guardarNovedades();
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, [inicio, fin || inicio]);
  registrarDocumentoCarpeta({
    trabajador_rut: rut,
    empresa_propia_id: trabajadores.find(x => x.rut === rut)?.empresa_propia_id || '',
    tipo: 'novedad',
    subtipo: tipo,
    fecha_firma: inicio,
    ref_id: nov.id, // ✅ Paso 5 (A4) — un documento por novedad
    descripcion: `${_labelNovedad(tipo, nov)} — ${_fmtFecha(inicio)}${fin&&fin!==inicio?' al '+_fmtFecha(fin):''}${tipo==='permiso_horas'?` (${nov.hora_desde}–${nov.hora_hasta}, ${nov.horas} h)`:''}`,
  });

  _guardandoGL = false;
  return true;
}

function eliminarNovedad(id){
  const n = novedades.find(x => x.id === id);
  if(n && _bloqueaPorMesCerradoRango(n.trabajador_rut, n.fecha_inicio, n.fecha_fin)) return;
  if(!confirm('¿Eliminar esta novedad?')) return;
  novedades = novedades.filter(x => x.id !== id);
  guardarNovedades();
  // ✅ Paso 5 (A4) — quitar también su registro de la Carpeta Laboral.
  // Los nuevos se ubican por ref_id; los antiguos (sin ref_id), por
  // trabajador + tipo + la misma descripción con que se registraron.
  if(n && typeof carpeta !== 'undefined'){
    const descLegacy = `${_labelNovedad(n.tipo)} — ${_fmtFecha(n.fecha_inicio)}${n.fecha_fin&&n.fecha_fin!==n.fecha_inicio?' al '+_fmtFecha(n.fecha_fin):''}`;
    const antes = carpeta.length;
    carpeta = carpeta.filter(d => !(d.tipo === 'novedad' && (
      d.ref_id === id ||
      (!d.ref_id && d.trabajador_rut === n.trabajador_rut && d.subtipo === n.tipo && d.descripcion === descLegacy)
    )));
    if(carpeta.length !== antes && typeof guardarCarpeta === 'function') guardarCarpeta();
  }
  renderNovedades();
  _renderKPIsGL();
  if(typeof renderVacaciones === 'function' && document.getElementById('p-vacaciones')?.classList.contains('activa')) renderVacaciones();
}

function limpiarFiltroTrabajadorNov(){
  _buscadoresGL['nov-rev']?.reset();
  renderNovedades();
  _renderKPIsGL();
}

function _badgeNovedad(tipo, n){
  if(tipo === 'permiso_goce' && n?.permiso_legal) return `<span class="badge badge-verde" style="white-space:nowrap;" title="${(_PERMISOS_LEGALES[n.permiso_legal]?.label || '').replace(/"/g, '&quot;')}">⚖️ Permiso legal</span>`;
  if(tipo === 'permiso_horas') return `<span class="badge ${n?.goce === false ? 'badge-amarillo' : 'badge-verde'}" style="white-space:nowrap;">⏱️ Permiso ${String(n?.horas || '').replace('.', ',')} h ${n?.goce === false ? 's/goce' : 'c/goce'}</span>`;
  const map = {
    licencia_medica:       ['badge-azul',     '🏥 Lic. Médica'],
    permiso_goce:          ['badge-verde',    '✅ Permiso c/goce'],
    permiso_sin_goce:      ['badge-amarillo', '⚠️ Permiso s/goce'],
    vacaciones:            ['badge-azul',     '🏖️ Vacaciones'],
    ausencia_injustificada:['badge-rojo',     '❌ Falta'],
    // "Otro" ya no se puede registrar; los antiguos se muestran para reclasificar.
    otro:                  ['badge-rojo',     '⚠️ Otro — reclasificar'],
  };
  const [cls, lbl] = map[tipo]||['badge-gris', tipo];
  return `<span class="badge ${cls}" style="white-space:nowrap;">${lbl}</span>`;
}

function _labelNovedad(tipo, n){
  if(tipo === 'permiso_goce' && n?.permiso_legal) return 'Permiso legal — ' + (_PERMISOS_LEGALES[n.permiso_legal]?.label || '');
  if(tipo === 'permiso_horas') return `Permiso por horas ${n?.goce === false ? 'sin goce' : 'con goce'}`;
  const map = {
    licencia_medica:'Licencia Médica', permiso_goce:'Permiso con goce',
    permiso_sin_goce:'Permiso sin goce', vacaciones:'Vacaciones',
    ausencia_injustificada:'Falta injustificada', otro:'Otro (reclasificar)',
  };
  return map[tipo]||tipo;
}

/* ════════════════════════════════════════════════════════
   TAB 2 — BONIFICACIONES
   ════════════════════════════════════════════════════════ */
function renderHaberes(){
  const periodo    = document.getElementById('gl-hab-rev-mes')?.value || '';
  const fechaExacta= document.getElementById('gl-hab-rev-fecha')?.value || '';
  const mandante   = document.getElementById('gl-hab-rev-empresa')?.value || '';
  const filtroTrab = document.getElementById('gl-hab-rev-trabajador')?.value || '';
  const filtroTipo = document.getElementById('gl-hab-rev-tipo')?.value || '';
  const ruts       = _rutsFiltrados(mandante);

  let lista = haberes_variables.filter(h => h.periodo===periodo && ruts.includes(h.trabajador_rut));
  if(fechaExacta) lista = lista.filter(h => h.fecha === fechaExacta);
  if(filtroTrab) lista = lista.filter(h => h.trabajador_rut === filtroTrab);
  if(filtroTipo) lista = lista.filter(h => h.tipo === filtroTipo);

  const tbody = document.getElementById('tbody-haberes');
  if(!tbody) return;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--texto3);">Sin bonificaciones registradas en este período</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(h => {
    const t = trabajadores.find(x => x.rut === h.trabajador_rut);
    return `<tr>
      <td style="font-size:14.5px;font-weight:500;">${t?.nombre||h.trabajador_rut}</td>
      <td>${_badgeHaber(h.tipo)}</td>
      <td style="font-size:14.5px;font-weight:600;color:var(--verde-dark);">$${parseFloat(h.monto||0).toLocaleString('es-CL')}</td>
      <td style="font-size:13.5px;">${_fmtFecha(h.fecha)||'—'}</td>
      <td style="font-size:13.5px;color:var(--texto2);">${h.observacion||'—'}</td>
      <td><button class="btn btn-danger btn-sm" onclick="eliminarHaber('${h.id}')"><i class="ti ti-trash"></i></button></td>
    </tr>`;
  }).join('');
}

function toggleFormHaber(forzar){
  const wrap = document.getElementById('gl-hab-form-wrap');
  const abrir = forzar === true ? true : (forzar === false ? false : wrap.style.display === 'none');
  wrap.style.display = abrir ? 'block' : 'none';
  if(abrir){
    _poblarEmpresasGL();
    _buscadoresGL['hab-reg']?.reset();
  }
  return abrir;
}

/* ✅ B2 (auditoría Bonos y Horas Extras) — ¿la fecha cae dentro del
   contrato vigente del trabajador? Devuelve un texto de error o null.
   Comparación de fechas como texto ISO (sin riesgo de zona horaria). */
function _errorFechaFueraDeContrato(rut, fecha){
  const contrato = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, fecha.slice(0,7)) : null;
  if(!contrato) return `no tiene contrato vigente en ${_fmtFecha(fecha)}`;
  if(contrato.fecha_inicio && fecha < contrato.fecha_inicio) return `su contrato empieza el ${_fmtFecha(contrato.fecha_inicio)}`;
  if(contrato.fecha_termino && fecha > contrato.fecha_termino) return `su contrato terminó el ${_fmtFecha(contrato.fecha_termino)}`;
  return null;
}

function guardarHaber(){
  if(_guardandoGL) return;
  const empresa = document.getElementById('gl-hab-reg-empresa')?.value;
  const rut     = document.getElementById('gl-hab-reg-trabajador')?.value;
  const tipo    = document.getElementById('gl-hab-tipo')?.value;
  const monto   = document.getElementById('gl-hab-monto')?.value;
  const fecha   = document.getElementById('gl-hab-fecha')?.value;
  const obs     = document.getElementById('gl-hab-obs')?.value||'';

  if(!empresa){ toast('⚠️ Selecciona la empresa','error'); return; }
  if(!rut||!tipo||!monto){ toast('⚠️ Completa trabajador, tipo y monto','error'); return; }
  // ✅ Fecha ahora obligatoria — antes, si quedaba vacía, el registro
  // caía en silencio al mes CALENDARIO actual (_mesActual()) en vez del
  // período que el usuario tenía en pantalla, generando bonos "perdidos"
  // en el mes equivocado sin ningún aviso.
  if(!fecha){ toast('⚠️ Ingresa la fecha de la bonificación','error'); return; }

  // ✅ B1 — el monto debe ser un número mayor que 0 (antes se aceptaban
  // negativos y cero: un bono de -$50.000 bajaba la base imponible).
  if(!(parseFloat(monto) > 0)){ toast('⚠️ El monto debe ser mayor que $0','error'); return; }
  // ✅ B2 — la fecha debe estar dentro del contrato del trabajador.
  {
    const errC = _errorFechaFueraDeContrato(rut, fecha);
    if(errC){ const t = trabajadores.find(x => x.rut === rut); toast(`⚠️ No se puede registrar: ${t?.nombre||'el trabajador'} ${errC}`,'error'); return; }
  }

  if(_bloqueaPorMesCerrado(rut, fecha)) return;

  // ✅ NUEVO — Aviso (no bloqueo) si el trabajador tiene una ausencia,
  // licencia médica o permiso registrado justo ese día. A diferencia de
  // Ausencias (que si bloquea contra Asistencia real), acá se avisa nomás
  // y se puede confirmar igual — hay bonos legítimos que no dependen de
  // la asistencia puntual de ese día (ej. un bono ya devengado, o una
  // corrección retroactiva).
  {
    const novedadEseDia = novedades.find(n =>
      n.trabajador_rut === rut && n.fecha_inicio <= fecha && n.fecha_fin >= fecha);
    if(novedadEseDia){
      const t = trabajadores.find(x => x.rut === rut);
      const seguro = confirm(
        `⚠️ ${t?.nombre||'Este trabajador'} tiene "${_labelNovedad(novedadEseDia.tipo)}" registrado el ${_fmtFecha(fecha)}.\n\n¿Confirmas que igual quieres registrar esta bonificación ese día?`
      );
      if(!seguro) return;
    }
  }

  const yaExiste = haberes_variables.some(h =>
    h.trabajador_rut === rut && h.tipo === tipo &&
    h.monto === parseFloat(monto) && h.fecha === (fecha||''));
  if(yaExiste){ toast('⚠️ Ya existe una bonificación idéntica registrada','error'); return; }

  _guardandoGL = true;

  const h = {
    id:             Date.now().toString(),
    trabajador_rut: rut,
    periodo:        fecha.slice(0,7),
    tipo, monto: parseFloat(monto), fecha, observacion: obs,
    registrado_por: sesionActiva?.usuario||'admin',
  };
  haberes_variables.push(h);
  guardarHaberes();
  toast('✅ Bonificación registrada','exito');
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, h.periodo);
  _resetForm('form-haber');
  _buscadoresGL['hab-reg']?.reset();
  document.getElementById('gl-hab-form-wrap').style.display='none';
  renderHaberes();
  _renderKPIsGL();
  _guardandoGL = false;
}

function eliminarHaber(id){
  const h = haberes_variables.find(x => x.id === id);
  if(h && _bloqueaPorMesCerrado(h.trabajador_rut, h.fecha)) return;
  if(!confirm('¿Eliminar esta bonificación?')) return;
  haberes_variables = haberes_variables.filter(x => x.id!==id);
  guardarHaberes();
  renderHaberes();
  _renderKPIsGL();
}

function limpiarFiltroFechaHaber(){
  const el = document.getElementById('gl-hab-rev-fecha');
  if(el){ el.value = ''; renderHaberes(); _renderKPIsGL(); }
}

function limpiarFiltroEmpresaHaber(){
  const el = document.getElementById('gl-hab-rev-empresa');
  if(el){ el.value = ''; _buscadoresGL['hab-rev']?.reset(); renderHaberes(); _renderKPIsGL(); }
}

function limpiarFiltroTrabajadorHaber(){
  _buscadoresGL['hab-rev']?.reset();
  renderHaberes();
  _renderKPIsGL();
}

function _badgeHaber(tipo){
  const map = {
    bono_produccion:    ['badge-verde',   '🌿 Producción'],
    bono_asistencia:    ['badge-verde',   '📅 Asistencia'],
    bono_puntualidad:   ['badge-azul',    '⏰ Puntualidad'],
    bono_responsabilidad:['badge-azul',   '⭐ Responsabilidad'],
    colacion:           ['badge-amarillo','🍽️ Colación'],
    movilizacion:       ['badge-amarillo','🚌 Movilización'],
    viatico:            ['badge-gris',    '✈️ Viático'],
    asignacion_especial:['badge-azul',    '💼 Asig. Especial'],
    otro:               ['badge-gris',    '📋 Otro'],
  };
  const [cls,lbl] = map[tipo]||['badge-gris',tipo];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

/* ════════════════════════════════════════════════════════
   TAB 3 — DESCUENTOS
   ════════════════════════════════════════════════════════ */
function renderDescuentos(){
  const periodo    = document.getElementById('gl-des-rev-mes')?.value || '';
  const mandante   = document.getElementById('gl-des-rev-empresa')?.value || '';
  const filtroTrab = document.getElementById('gl-des-rev-trabajador')?.value || '';
  const filtroTipo = document.getElementById('gl-des-rev-tipo')?.value || '';
  const ruts       = _rutsFiltrados(mandante);

  const fechaExacta= document.getElementById('gl-des-rev-fecha')?.value || '';
  let lista = descuentos.filter(d => d.periodo===periodo && ruts.includes(d.trabajador_rut));
  // ✅ Filtro "Fecha exacta" (pedido del usuario) — por la fecha del
  // anticipo o del acuerdo. Registros antiguos no tienen fecha.
  if(fechaExacta) lista = lista.filter(d => d.fecha === fechaExacta);
  if(filtroTrab) lista = lista.filter(d => d.trabajador_rut === filtroTrab);
  if(filtroTipo) lista = lista.filter(d => d.tipo === filtroTipo);

  const tbody = document.getElementById('tbody-descuentos');
  if(!tbody) return;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--texto3);">Sin descuentos en este período</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(d => {
    const t = trabajadores.find(x => x.rut === d.trabajador_rut);
    // Saldo restante después de aplicar la cuota de ESTE mes.
    // ✅ D2 — saldo = deuda − suma real de las cuotas hasta esta (la
    // última puede ser distinta por el ajuste de redondeo).
    const pagadoHastaAqui = d.grupo_id
      ? descuentos.filter(x => x.grupo_id === d.grupo_id && (x.numero_cuota||1) <= (d.numero_cuota||1)).reduce((s,x) => s + (parseFloat(x.monto)||0), 0)
      : parseFloat(d.monto||0) * (d.numero_cuota||1);
    const saldoRestante = Math.max(0, Math.round(parseFloat(d.monto_total||0) - pagadoHastaAqui));
    return `<tr>
      <td style="font-size:14.5px;font-weight:500;">${t?.nombre||d.trabajador_rut}</td>
      <td>${_badgeDescuento(d.tipo)}</td>
      <td style="font-size:13.5px;">${d.fecha ? _fmtFecha(d.fecha) : '—'}</td>
      <td style="font-size:14.5px;font-weight:600;color:var(--texto);">$${parseFloat(d.monto_total||0).toLocaleString('es-CL')}</td>
      <td style="font-size:14.5px;font-weight:600;color:var(--danger);">$${parseFloat(d.monto||0).toLocaleString('es-CL')}</td>
      <td style="font-size:13.5px;text-align:center;">${d.numero_cuota||1}/${d.cuotas_total||1}</td>
      <td style="font-size:14.5px;font-weight:500;">$${saldoRestante.toLocaleString('es-CL')}</td>
      <td style="font-size:13.5px;color:var(--texto2);">${d.observacion||'—'}</td>
      <td>
        <button class="btn btn-danger btn-sm" onclick="eliminarDescuento('${d.id}')" title="Eliminar solo esta cuota"><i class="ti ti-trash"></i></button>
        ${(d.cuotas_total||1) > 1 ? `
        <button class="btn btn-secondary btn-sm" onclick="eliminarSerieDescuento('${d.grupo_id}')" title="Eliminar todas las cuotas pendientes de este descuento (no toca las ya pasadas)"><i class="ti ti-trash-x"></i></button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

function toggleFormDescuento(forzar){
  const wrap = document.getElementById('gl-des-form-wrap');
  const abrir = forzar === true ? true : (forzar === false ? false : wrap.style.display === 'none');
  wrap.style.display = abrir ? 'block' : 'none';
  if(abrir){
    _poblarEmpresasGL();
    _buscadoresGL['des-reg']?.reset();
    const elMes = document.getElementById('gl-des-mes');
    if(elMes && !elMes.value) elMes.value = _mesActual();
  }
  return abrir;
}

/* Suma N meses a un período 'YYYY-MM' (N puede ser 0). */
function _sumarMeses(periodo, n){
  const [y, m] = periodo.split('-').map(Number);
  const d = new Date(y, (m - 1) + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function _fmtMes(periodo){
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const [y, m] = periodo.split('-').map(Number);
  return `${meses[m-1]} de ${y}`;
}

function guardarDescuento(){
  if(_guardandoGL) return;
  const empresa    = document.getElementById('gl-des-reg-empresa')?.value;
  const rut        = document.getElementById('gl-des-reg-trabajador')?.value;
  const tipo       = document.getElementById('gl-des-tipo')?.value;
  const montoTotal = document.getElementById('gl-des-monto')?.value;
  const cuotas     = document.getElementById('gl-des-cuotas')?.value||1;
  const mesInicio  = document.getElementById('gl-des-mes')?.value;
  const obs        = document.getElementById('gl-des-obs')?.value||'';
  const fecha      = document.getElementById('gl-des-fecha')?.value||'';

  if(!empresa){ toast('⚠️ Selecciona la empresa','error'); return; }
  if(!rut||!tipo||!montoTotal){ toast('⚠️ Completa trabajador, tipo y monto','error'); return; }
  // ✅ Mes ahora obligatorio — mismo motivo que Bonificaciones/Horas
  // Extra: sin esto, caía en silencio al mes calendario actual.
  if(!mesInicio){ toast('⚠️ Selecciona el mes de inicio del descuento','error'); return; }
  if(!fecha){ toast('⚠️ Ingresa la fecha (día del anticipo o de la firma del acuerdo)','error'); return; }
  // ✅ D5 (auditoría Descuentos) — "Cuota sindical" se eliminó del
  // formulario (el sistema es para pymes sin sindicato). "Otro" se
  // mantiene, pero con el motivo obligatorio: se muestra en la
  // liquidación para que el trabajador sepa qué se le descuenta.
  if(tipo === 'cuota_sindical'){ toast('⚠️ El tipo "Cuota sindical" ya no está disponible','error'); return; }
  if(tipo === 'otro' && !obs.trim()){ toast('⚠️ Para el tipo "Otro" escribe el motivo en Observación (aparecerá en la liquidación)','error'); return; }
  // ✅ D1 — monto mayor que 0 (antes un "préstamo" de -$50.000 subía el líquido).
  if(!(parseFloat(montoTotal) > 0)){ toast('⚠️ El monto debe ser mayor que $0','error'); return; }
  if(mesInicio < fecha.slice(0,7)){ toast('⚠️ El mes del descuento no puede ser anterior a la fecha del anticipo o acuerdo','error'); return; }
  // ✅ D4 — fecha y mes de inicio dentro del contrato.
  {
    const t = trabajadores.find(x => x.rut === rut);
    const errC = (typeof _errorFechaFueraDeContrato === 'function') ? _errorFechaFueraDeContrato(rut, fecha) : null;
    if(errC){ toast(`⚠️ No se puede registrar: ${t?.nombre||'el trabajador'} ${errC}`,'error'); return; }
    const cont = _getContratoVigente(rut, mesInicio);
    if(!cont || (cont.fecha_termino && mesInicio > cont.fecha_termino.slice(0,7))){
      toast(`⚠️ No se puede registrar: ${t?.nombre||'el trabajador'} no tiene contrato vigente en ${_fmtMes(mesInicio)}`,'error'); return;
    }
  }

  if(_bloqueaPorMesCerrado(rut, mesInicio)) return;

  // El campo del formulario ("Monto total") es la deuda completa, no la
  // cuota. La cuota mensual se calcula aquí.
  const nCuotas    = parseInt(cuotas) || 1;

  // ✅ NUEVO — Antes, un valor negativo (ej. "-3") pasaba silenciosamente:
  // el bucle de más abajo con nCuotas negativo no corre ninguna vez, no
  // guarda nada, pero el toast decía "✅ Descuento registrado" igual — el
  // peor tipo de bug, porque no avisa que falló.
  if(nCuotas < 1){ toast('⚠️ El número de cuotas debe ser 1 o más','error'); return; }

  const totalNum   = parseFloat(montoTotal);
  const montoCuota = Math.round(totalNum / nCuotas);

  // ✅ D4 — cuotas que caen después del término del contrato: nunca se
  // cobrarían en una liquidación. Aviso con confirmación (el saldo se
  // debe resolver en el finiquito).
  {
    const cont = _getContratoVigente(rut, mesInicio);
    const mesTermino = cont?.fecha_termino ? cont.fecha_termino.slice(0,7) : null;
    if(mesTermino){
      const fuera = [];
      for(let i = 0; i < nCuotas; i++){ const p = _sumarMeses(mesInicio, i); if(p > mesTermino) fuera.push(p); }
      if(fuera.length){
        const t = trabajadores.find(x => x.rut === rut);
        if(!confirm(`⚠️ El contrato de ${t?.nombre||'este trabajador'} termina el ${_fmtFecha(cont.fecha_termino)}: ${fuera.length} de las ${nCuotas} cuotas (${fuera.map(_fmtMes).join(', ')}) caen después y no se cobrarán en ninguna liquidación. Ese saldo deberá resolverse en el finiquito.\n\nSugerencia: reduce el número de cuotas.\n\n¿Registrar igual?`)) return;
      }
    }
  }

  // ✅ D3 (auditoría Descuentos) — tope del Art. 58 CT: los descuentos
  // pactados para "pagos de cualquier naturaleza" (préstamos del
  // empleador y otros) requieren acuerdo escrito y no pueden superar el
  // 15% de la remuneración total del mes. No cuentan los anticipos (son
  // sueldo pagado por adelantado) ni los obligatorios (Caja de
  // Compensación, retención judicial). Se revisa cada mes con cuota.
  // Solo avisa: puede haber pactos especiales (ej. vivienda, hasta 30%)
  // que el sistema no conoce.
  if(TIPOS_DESCUENTO_TOPE_15.includes(tipo)){
    const excedidos = [];
    for(let i = 0; i < nCuotas; i++){
      const p = _sumarMeses(mesInicio, i);
      const rem = _remuneracionTotalEstimada(rut, p);
      if(!rem) continue;
      const cuotaMes = (i === nCuotas - 1) ? Math.round(totalNum - montoCuota * (nCuotas - 1)) : montoCuota;
      const yaMes = descuentos
        .filter(d => d.trabajador_rut === rut && d.periodo === p && TIPOS_DESCUENTO_TOPE_15.includes(d.tipo))
        .reduce((s, d) => s + (parseFloat(d.monto)||0), 0);
      const total = yaMes + cuotaMes, tope = Math.round(rem * 0.15);
      if(total > tope) excedidos.push(`${_fmtMes(p)}: $${total.toLocaleString('es-CL')} (${Math.round(total / rem * 100)}% de $${rem.toLocaleString('es-CL')}; tope 15% = $${tope.toLocaleString('es-CL')})`);
    }
    if(excedidos.length){
      const t = trabajadores.find(x => x.rut === rut);
      if(!confirm(`⚠️ Tope legal de descuentos (Art. 58 CT): los préstamos y otros descuentos pactados no pueden superar el 15% de la remuneración total del mes, y requieren acuerdo escrito con el trabajador.\n\n${t?.nombre||'Este trabajador'} lo supera en:\n• ${excedidos.slice(0,6).join('\n• ')}${excedidos.length > 6 ? `\n• … y ${excedidos.length - 6} mes(es) más` : ''}\n\nSugerencia: aumenta el número de cuotas.\n\n¿Registrar igual?`)) return;
    }
  }

  // ✅ NUEVO — Aviso de dos niveles cuando el trabajador ya tiene un
  // descuento ese mismo mes. No bloquea (Sí/No), porque puede ser legítimo
  // (ej. anticipo Y préstamo el mismo mes) — pero si es el MISMO tipo, el
  // mensaje es más directo, porque huele más a error de tipeo que a un
  // caso real (especialmente en tipos como Retención judicial o Cuota
  // sindical, que normalmente son una obligación única y continua).
  const otroDelMes = descuentos.find(d => d.trabajador_rut === rut && d.periodo === mesInicio);
  if(otroDelMes){
    const t = trabajadores.find(x => x.rut === rut);
    const nombre = t?.nombre || 'Este trabajador';
    const mensaje = otroDelMes.tipo === tipo
      ? `${nombre} ya tiene un descuento de tipo "${_labelDescuento(tipo)}" registrado en ${_fmtMes(mesInicio)} — ¿es un descuento distinto, o fue un error?`
      : `${nombre} ya tiene un descuento este mes (${_labelDescuento(otroDelMes.tipo)}) — ¿confirmas agregar también este?`;
    if(!confirm(mensaje + '\n\nAceptar = continuar de todas formas.\nCancelar = no guardar.')) return;
  }

  _guardandoGL = true;

  // ✅ Recurrencia: se genera UN registro por cada cuota, cada uno en su mes
  // correspondiente (mesInicio, mesInicio+1, ...). Como calculo.js ya filtra
  // los descuentos por período exacto (getDescuentosPorRut), esto hace que
  // cada mes futuro descuente su cuota automáticamente, sin tocar
  // calculo.js ni variables.js — antes solo existía el registro del primer
  // mes y las cuotas siguientes nunca se aplicaban solas.
  const grupoId = Date.now().toString();
  for(let i = 0; i < nCuotas; i++){
    // ✅ D2 — la última cuota absorbe la diferencia del redondeo, para que
    // la suma de las cuotas sea exactamente la deuda ($100.000 en 3 =
    // 33.333 + 33.333 + 33.334; antes sumaba $99.999).
    const esUltima = i === nCuotas - 1;
    descuentos.push({
      id:              grupoId + '-' + i,
      grupo_id:        grupoId,
      trabajador_rut:  rut,
      periodo:         _sumarMeses(mesInicio, i),
      fecha,
      tipo,
      monto:           esUltima ? Math.round(totalNum - montoCuota * (nCuotas - 1)) : montoCuota,
      monto_total:     totalNum,
      numero_cuota:    i + 1,
      cuotas_total:    nCuotas,
      observacion:     obs,
      registrado_por:  sesionActiva?.usuario||'admin',
    });
  }
  guardarDescuentos();
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, Array.from({length:nCuotas}, (_,i) => _sumarMeses(mesInicio, i)));

  const mesFin = _sumarMeses(mesInicio, nCuotas - 1);
  toast(nCuotas > 1
    ? `✅ Descuento registrado — ${nCuotas} cuotas generadas, de ${_fmtMes(mesInicio)} a ${_fmtMes(mesFin)}`
    : '✅ Descuento registrado', 'exito');
  _resetForm('form-descuento');
  _buscadoresGL['des-reg']?.reset();
  document.getElementById('gl-des-form-wrap').style.display='none';
  renderDescuentos();
  _renderKPIsGL();
  _guardandoGL = false;
}

function eliminarDescuento(id){
  const d = descuentos.find(x => x.id === id);
  if(d && _bloqueaPorMesCerrado(d.trabajador_rut, d.periodo)) return;
  if(!confirm('¿Eliminar esta cuota? (Solo se borra la de este mes; las demás cuotas del mismo descuento no se ven afectadas)')) return;
  descuentos = descuentos.filter(x => x.id!==id);
  guardarDescuentos();
  renderDescuentos();
  _renderKPIsGL();
}

function limpiarFiltroTrabajadorDescuento(){
  _buscadoresGL['des-rev']?.reset();
  renderDescuentos();
  _renderKPIsGL();
}

/* ✅ D3 — tipos sujetos al tope del 15% del Art. 58 (pagos de cualquier
   naturaleza pactados por escrito). */
const TIPOS_DESCUENTO_TOPE_15 = ['prestamo', 'otro'];

/* Remuneración total estimada del mes (sueldo proporcional + bonos
   imponibles + horas extra), con los datos ya registrados. Si no se
   puede calcular, usa el sueldo base. */
function _remuneracionTotalEstimada(rut, periodo){
  try{
    const v = (typeof construirVariablesRemuneracion === 'function') ? construirVariablesRemuneracion(rut, periodo) : null;
    if(v && !v.error && v.total_imponible > 0) return Math.round(v.total_imponible);
  }catch(e){}
  const sb = (typeof _getSueldoBase === 'function') ? _getSueldoBase(rut, periodo) : null;
  return sb?.monto ? Math.round(sb.monto) : 0;
}

function limpiarFiltroFechaDescuento(){
  const el = document.getElementById('gl-des-rev-fecha');
  if(el){ el.value = ''; renderDescuentos(); _renderKPIsGL(); }
}

/* Al elegir la fecha, si el mes está vacío se propone el mismo mes
   (un préstamo puede empezar a cobrarse un mes después: es editable). */
function onCambioFechaDescuento(){
  const f = document.getElementById('gl-des-fecha')?.value || '';
  const m = document.getElementById('gl-des-mes');
  if(f && m && !m.value) m.value = f.slice(0,7);
}

function limpiarFiltroEmpresaDescuento(){
  const el = document.getElementById('gl-des-rev-empresa');
  if(el){ el.value = ''; renderDescuentos(); _renderKPIsGL(); }
}

/* Elimina de una sola vez todas las cuotas PENDIENTES (mes actual en
   adelante) de un mismo descuento — ej. el trabajador pagó el préstamo
   antes de tiempo, o el descuento se cargó mal y hay que anularlo
   completo. Las cuotas de meses ya pasados NO se tocan — quedaron
   reflejadas en liquidaciones ya generadas, borrarlas generaría
   inconsistencia con pagos que ya se hicieron. */
function eliminarSerieDescuento(grupoId){
  if(!grupoId){ toast('⚠️ Este descuento no tiene cuotas vinculadas','error'); return; }

  const mesActual = _mesActual();
  const serie = descuentos.filter(x => x.grupo_id === grupoId);
  const pendientes = serie.filter(x => x.periodo >= mesActual);
  const pasadas = serie.length - pendientes.length;

  if(!pendientes.length){
    toast('⚠️ No hay cuotas pendientes de este descuento — todas ya pasaron', 'error');
    return;
  }

  const t = trabajadores.find(x => x.rut === serie[0]?.trabajador_rut);
  const nombreTipo = _labelDescuento(serie[0]?.tipo);
  const aviso = pasadas > 0
    ? `Se eliminarán ${pendientes.length} cuota${pendientes.length!==1?'s':''} pendiente${pendientes.length!==1?'s':''} de "${nombreTipo}" de ${t?.nombre||'este trabajador'}.\n\nLas ${pasadas} cuota${pasadas!==1?'s':''} de meses ya pasados NO se tocan.\n\n¿Continuar?`
    : `Se eliminarán las ${pendientes.length} cuota${pendientes.length!==1?'s':''} de "${nombreTipo}" de ${t?.nombre||'este trabajador'} (ninguna se había cobrado todavía).\n\n¿Continuar?`;
  if(!confirm(aviso)) return;

  descuentos = descuentos.filter(x => !(x.grupo_id === grupoId && x.periodo >= mesActual));
  guardarDescuentos();
  renderDescuentos();
  _renderKPIsGL();
  toast(`✅ ${pendientes.length} cuota${pendientes.length!==1?'s':''} eliminada${pendientes.length!==1?'s':''}`, 'exito');
}

function _labelDescuento(tipo){
  const map = {
    anticipo:'Anticipo', prestamo:'Préstamo', caja_compensacion:'Caja de Compensación',
    cuota_sindical:'Cuota sindical', retencion_judicial:'Retención judicial', otro:'Otro',
  };
  return map[tipo]||tipo;
}

function _badgeDescuento(tipo){
  const map = {
    anticipo:          ['badge-rojo',     '💸 Anticipo'],
    prestamo:          ['badge-rojo',     '🏦 Préstamo'],
    caja_compensacion: ['badge-amarillo', '🏢 Caja Comp.'],
    cuota_sindical:    ['badge-gris',     '👥 Sindical'],
    retencion_judicial:['badge-rojo',     '⚖️ Ret. Judicial'],
    otro:              ['badge-gris',     '📋 Otro'],
  };
  const [cls,lbl] = map[tipo]||['badge-gris',tipo];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

/* ════════════════════════════════════════════════════════
   TAB 4 — HORAS EXTRAS
   ════════════════════════════════════════════════════════ */
function renderJornada(){
  const periodo    = document.getElementById('gl-jor-rev-mes')?.value || '';
  const fechaExacta= document.getElementById('gl-jor-rev-fecha')?.value || '';
  const mandante   = document.getElementById('gl-jor-rev-empresa')?.value || '';
  const filtroTrab = document.getElementById('gl-jor-rev-trabajador')?.value || '';
  const filtroTipo = document.getElementById('gl-jor-rev-tipo')?.value || '';
  const ruts       = _rutsFiltrados(mandante);

  let lista = jornada_especial.filter(j => j.periodo===periodo && ruts.includes(j.trabajador_rut));
  if(fechaExacta) lista = lista.filter(j => j.fecha === fechaExacta);
  if(filtroTrab) lista = lista.filter(j => j.trabajador_rut === filtroTrab);
  if(filtroTipo) lista = lista.filter(j => j.tipo === filtroTipo);

  const tbody = document.getElementById('tbody-jornada');
  if(!tbody) return;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--texto3);">Sin registros de horas extras en este período</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(j => {
    const t      = trabajadores.find(x => x.rut === j.trabajador_rut);
    const recargo = j.tipo==='hora_extra' ? (j.recargo==='100'?'100%':'50%') : '—';
    const monto   = _montoHoraExtra(j);
    return `<tr>
      <td style="font-size:14.5px;font-weight:500;">${t?.nombre||j.trabajador_rut}</td>
      <td>${_badgeJornada(j.tipo)}</td>
      <td style="font-size:13.5px;">${_fmtFecha(j.fecha)||'—'}</td>
      <td style="font-size:14.5px;font-weight:600;text-align:center;">${parseFloat(j.horas||0).toFixed(1)} h</td>
      <td style="font-size:13.5px;text-align:center;">${recargo}</td>
      <td style="font-size:14.5px;font-weight:600;color:var(--verde-dark);">${monto!==null ? '$'+monto.toLocaleString('es-CL') : '—'}</td>
      <td style="font-size:13.5px;color:var(--texto2);">${j.observacion||'—'}</td>
      <td><button class="btn btn-danger btn-sm" onclick="eliminarJornada('${j.id}')"><i class="ti ti-trash"></i></button></td>
    </tr>`;
  }).join('');
}

/* ✅ NUEVO — Monto a pagar por un registro de hora extra. Solo aplica a
   tipo='hora_extra'; los otros 3 tipos (compensada, cambio turno, turno
   especial) no tienen una fórmula de pago asociada. Si no hay contrato
   vigente para calcular, retorna null (la tabla muestra "—" en ese caso).
   ✅ H1 (auditoría Liquidaciones, 04-10-2026) — antes repetía aquí su
   propia copia de la fórmula (la de semana de 5 días, 28,6% bajo lo
   legal). Ahora usa la misma función que la liquidación
   (_montoHorasExtra en variables.js, fórmula DT), así ambas pantallas
   nunca pueden volver a mostrar montos distintos. */
function _montoHoraExtra(j){
  if(j.tipo !== 'hora_extra') return null;
  if(typeof _getContratoVigente !== 'function' || typeof _getSueldoBase !== 'function' || typeof _montoHorasExtra !== 'function' || typeof _jornadaEfectiva !== 'function') return null;
  const contrato   = _getContratoVigente(j.trabajador_rut, j.periodo);
  const sueldoInfo = _getSueldoBase(j.trabajador_rut, j.periodo);
  if(!contrato || !sueldoInfo || !sueldoInfo.monto) return null;
  // ✅ B4 — misma jornada vigente que la liquidación (anexo de jornada).
  const hs = (j.fecha && typeof _horasSemanalesVigentes === 'function')
    ? _horasSemanalesVigentes(j.trabajador_rut, j.fecha, contrato)
    : _jornadaEfectiva(contrato.horas_semanales, j.periodo || (j.fecha||'').slice(0,7));
  const sueldoHE = (j.fecha && typeof _sueldoEnFecha === 'function') ? (_sueldoEnFecha(j.trabajador_rut, j.fecha) || sueldoInfo.monto) : sueldoInfo.monto;
  return _montoHorasExtra(sueldoHE, hs, j.horas, j.recargo);
}

function toggleFormJornada(forzar){
  const wrap = document.getElementById('gl-jor-form-wrap');
  const abrir = forzar === true ? true : (forzar === false ? false : wrap.style.display === 'none');
  wrap.style.display = abrir ? 'block' : 'none';
  if(abrir){
    _poblarEmpresasGL();
    _buscadoresGL['jor-reg']?.reset();
  }
  onCambioTipoJornada();
  return abrir;
}

function onCambioTipoJornada(){
  const tipo   = document.getElementById('gl-jor-tipo')?.value;
  const recGrp = document.getElementById('gl-jor-recargo-grp');
  if(recGrp) recGrp.style.display = tipo==='hora_extra' ? 'block' : 'none';
}

function guardarJornada(){
  if(_guardandoGL) return;
  const empresa = document.getElementById('gl-jor-reg-empresa')?.value;
  const rut     = document.getElementById('gl-jor-reg-trabajador')?.value;
  const tipo    = document.getElementById('gl-jor-tipo')?.value;
  const fecha   = document.getElementById('gl-jor-fecha')?.value;
  const horas   = document.getElementById('gl-jor-horas')?.value;
  const recargo = document.getElementById('gl-jor-recargo')?.value||'50';
  const obs     = document.getElementById('gl-jor-obs')?.value||'';

  if(!empresa){ toast('⚠️ Selecciona la empresa','error'); return; }
  if(!rut||!tipo||!horas){ toast('⚠️ Completa trabajador, tipo y horas','error'); return; }
  // ✅ Fecha ahora obligatoria — mismo motivo que en Bonificaciones: sin
  // esto, un registro sin fecha caía en silencio al mes calendario
  // actual en vez del período que el usuario tenía en pantalla.
  if(!fecha){ toast('⚠️ Ingresa la fecha de la hora extra','error'); return; }

  // ✅ B1 — horas mayores que 0 (antes -2 horas restaban $10.000).
  if(!(parseFloat(horas) > 0)){ toast('⚠️ Las horas deben ser mayores que 0','error'); return; }
  // ✅ B2 — la fecha debe estar dentro del contrato del trabajador.
  {
    const errC = _errorFechaFueraDeContrato(rut, fecha);
    if(errC){ const t = trabajadores.find(x => x.rut === rut); toast(`⚠️ No se puede registrar: ${t?.nombre||'el trabajador'} ${errC}`,'error'); return; }
  }

  if(_bloqueaPorMesCerrado(rut, fecha)) return;

  // ✅ NUEVO — Tope legal diario (Art. 31 Código del Trabajo): máximo 2
  // horas extraordinarias por día. Solo aplica al tipo "hora_extra" — los
  // otros 3 tipos no son horas extraordinarias legales, no tienen tope.
  if(tipo === 'hora_extra'){
    // ✅ NUEVO — Bloqueo legal (Art. 32 Código del Trabajo): la hora extra
    // es, por definición, tiempo trabajado "en exceso de la jornada
    // pactada" — exige que haya existido una jornada ordinaria ese día.
    // Si el trabajador tiene una ausencia registrada ese día (licencia
    // médica, permiso con o sin goce, vacaciones, injustificada), no
    // pudo haber trabajado jornada ordinaria, así que tampoco puede
    // haber hora extra — no es cuestión de criterio, es estructuralmente
    // imposible. Licencia médica además está prohibida por ley: trabajar
    // durante ella es fraude frente al sistema de salud (fiscalizado por
    // la SUSESO), sin importar si se paga como hora extra o no.
    const novedadEseDia = novedades.find(n =>
      n.trabajador_rut === rut && n.fecha_inicio <= fecha && n.fecha_fin >= fecha);
    if(novedadEseDia){
      const t = trabajadores.find(x => x.rut === rut);
      toast(`❌ ${t?.nombre||'Este trabajador'} tiene "${_labelNovedad(novedadEseDia.tipo)}" registrado el ${_fmtFecha(fecha)} — no puede tener horas extra ese día (Art. 32 CT exige jornada ordinaria trabajada para poder excederla)`, 'error');
      return;
    }

    const yaHorasDia = jornada_especial
      .filter(j => j.trabajador_rut === rut && j.tipo === 'hora_extra' && j.fecha === fecha)
      .reduce((s,j) => s + (parseFloat(j.horas)||0), 0);
    const totalDia = yaHorasDia + parseFloat(horas);
    if(totalDia > 2){
      const t = trabajadores.find(x => x.rut === rut);
      toast(`⚠️ Tope legal superado (Art. 31 Código del Trabajo — máx. 2h extra por día). ${t?.nombre||'Este trabajador'} ya tiene ${yaHorasDia.toFixed(1)}h registradas el ${_fmtFecha(fecha)}`, 'error');
      return;
    }

    // ✅ NUEVO — Tope legal semanal (Art. 31/32 CT, confirmado con
    // Dictamen DT N°60157): máximo 12 horas extraordinarias por semana
    // (lunes a domingo), sin importar cómo se repartan entre los días.
    // Combinado con el tope diario de arriba, esto ya cubre correctamente
    // el caso del "6º día" (si los primeros 5 días ya usaron las 12h,
    // el 6º día queda igual sin margen; si sobró margen, el 6º día puede
    // usarlo, pero nunca más de 2h por el tope diario de todas formas).
    const { inicio: semInicio, fin: semFin } = _semanaDeFecha(fecha);
    const yaHorasSemana = jornada_especial
      .filter(j => j.trabajador_rut === rut && j.tipo === 'hora_extra' && j.fecha >= semInicio && j.fecha <= semFin)
      .reduce((s,j) => s + (parseFloat(j.horas)||0), 0);
    const totalSemana = yaHorasSemana + parseFloat(horas);
    if(totalSemana > 12){
      const t = trabajadores.find(x => x.rut === rut);
      toast(`⚠️ Tope legal superado (Art. 31/32 Código del Trabajo — máx. 12h extra por semana). ${t?.nombre||'Este trabajador'} ya tiene ${yaHorasSemana.toFixed(1)}h registradas esta semana (${_fmtFecha(semInicio)} al ${_fmtFecha(semFin)})`, 'error');
      return;
    }

    // ✅ B3 + B5 (auditoría Bonos y Horas Extras) — avisos con
    // confirmación (no bloqueo):
    //  · B5: día fuera de su jornada o feriado. Trabajar en día de
    //    descanso tiene reglas propias (Arts. 35–38, descanso
    //    compensatorio); puede ser válido en agricultura, pero conviene
    //    revisarlo.
    //  · B3: ese día otros trabajadores marcaron en Asistencia y él no.
    //    Datos contradictorios: o trabajó, o falta. Aviso y no bloqueo
    //    porque la App de terreno puede fallar (criterio del usuario).
    {
      const avisos = [];
      const diaLaboral = typeof _esDiaLaboral !== 'function' || _esDiaLaboral(rut, fecha);
      if(!diaLaboral){
        const esFer = typeof esFeriado === 'function' && esFeriado(fecha);
        const nomDia = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][new Date(fecha + 'T12:00:00').getDay()];
        avisos.push(esFer
          ? `El ${_fmtFecha(fecha)} es feriado.`
          : `El ${_fmtFecha(fecha)} (${nomDia}) no es día de su jornada.`);
      }
      let marcas = [];
      try{ marcas = Datos.leer('asistencia_' + fecha, []); }catch{ marcas = []; }
      if(marcas.length && !marcas.some(x => x.rut === rut && x.hora_entrada)){
        avisos.push(`No tiene marca de asistencia ese día (otros trabajadores sí marcaron).${diaLaboral ? ' Si no se registra su asistencia, ese día además se descontará como falta.' : ''}`);
      }
      if(avisos.length){
        const t = trabajadores.find(x => x.rut === rut);
        if(!confirm(`⚠️ Revisa antes de registrar horas extra a ${t?.nombre||'este trabajador'}:\n\n• ${avisos.join('\n• ')}\n\n¿Registrar igual?`)) return;
      }
    }
  }

  _guardandoGL = true;

  const j = {
    id:             Date.now().toString(),
    trabajador_rut: rut,
    periodo:        fecha.slice(0,7),
    tipo, fecha, horas: parseFloat(horas),
    recargo:        tipo==='hora_extra' ? recargo : null,
    observacion:    obs,
    registrado_por: sesionActiva?.usuario||'admin',
  };
  jornada_especial.push(j);
  guardarJornadaEspecial();
  toast('✅ Registro de horas extras guardado','exito');
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, j.periodo);
  _resetForm('form-jornada');
  _buscadoresGL['jor-reg']?.reset();
  document.getElementById('gl-jor-form-wrap').style.display='none';
  renderJornada();
  _renderKPIsGL();
  _guardandoGL = false;
}

function eliminarJornada(id){
  const j = jornada_especial.find(x => x.id === id);
  if(j && _bloqueaPorMesCerrado(j.trabajador_rut, j.fecha)) return;
  if(!confirm('¿Eliminar este registro?')) return;
  jornada_especial = jornada_especial.filter(x => x.id!==id);
  guardarJornadaEspecial();
  renderJornada();
  _renderKPIsGL();
}

function limpiarFiltroFechaJornada(){
  const el = document.getElementById('gl-jor-rev-fecha');
  if(el){ el.value = ''; renderJornada(); _renderKPIsGL(); }
}

function limpiarFiltroEmpresaJornada(){
  const el = document.getElementById('gl-jor-rev-empresa');
  if(el){ el.value = ''; _buscadoresGL['jor-rev']?.reset(); renderJornada(); _renderKPIsGL(); }
}

function limpiarFiltroTrabajadorJornada(){
  _buscadoresGL['jor-rev']?.reset();
  renderJornada();
  _renderKPIsGL();
}

function _badgeJornada(tipo){
  const map = {
    hora_extra:      ['badge-rojo',     '⏱️ Hora Extra'],
    hora_compensada: ['badge-azul',     '🔄 Compensada'],
    cambio_turno:    ['badge-amarillo', '🔀 Cambio Turno'],
    turno_especial:  ['badge-gris',     '📋 T. Especial'],
  };
  const [cls,lbl] = map[tipo]||['badge-gris',tipo];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

/* ════════════════════════════════════════════════════════
   COMPONENTE REUTILIZABLE — BUSCADOR DE TRABAJADOR
   Autocomplete por nombre o RUT, acotado dinámicamente a una lista
   de RUTs (normalmente los de la empresa seleccionada en ese mismo
   bloque). Se usa 8 veces: Revisar + Registrar, en cada uno de los
   4 submódulos.

   cfg = {
     inputId, dropdownId, hiddenId,
     getRuts: () => [...RUTs permitidos ahora],
     permiteVacio: true si "sin selección" es válido (filtros "Revisar"),
     onSelect, onClear: callbacks opcionales,
   }
   Retorna { reset() }.
   ════════════════════════════════════════════════════════ */
function initBuscadorTrabajador(cfg){
  const input    = document.getElementById(cfg.inputId);
  const dropdown = document.getElementById(cfg.dropdownId);
  const hidden   = document.getElementById(cfg.hiddenId);
  if(!input || !dropdown || !hidden) return null;

  let items = [];
  let activeIdx = -1;

  function opcionesDisponibles(){
    const ruts = new Set((cfg.getRuts && cfg.getRuts()) || []);
    return trabajadores
      .filter(t => t.estado === 'activo' && ruts.has(t.rut))
      .sort((a,b) => a.nombre.localeCompare(b.nombre));
  }

  function pintar(lista){
    items = lista;
    activeIdx = -1;
    if(!lista.length){
      dropdown.innerHTML = `<div style="padding:10px 12px;font-size:13.5px;color:var(--texto3);">Sin resultados</div>`;
    } else {
      dropdown.innerHTML = lista.map((t,i) =>
        `<div class="bt-opcion" data-idx="${i}" style="padding:8px 12px;font-size:14.5px;cursor:pointer;border-bottom:1px solid var(--borde);">
          ${t.nombre} <span style="color:var(--texto3);font-size:13px;">· ${t.rut}</span>
        </div>`).join('');
    }
    dropdown.style.display = 'block';
  }

  function cerrar(){
    dropdown.style.display = 'none';
    dropdown.innerHTML = '';
    items = [];
    activeIdx = -1;
  }

  function marcarActivo(){
    [...dropdown.children].forEach((el,i) => {
      el.style.background = i === activeIdx ? 'var(--gris-bg)' : 'transparent';
    });
  }

  function seleccionar(t){
    hidden.value = t.rut;
    input.value  = `${t.nombre} · ${t.rut}`;
    cerrar();
    if(cfg.onSelect) cfg.onSelect(t.rut);
  }

  function buscar(q){
    const base = opcionesDisponibles();
    const qn = (q||'').trim().toLowerCase();
    if(!qn) return pintar(base);
    pintar(base.filter(t =>
      t.nombre.toLowerCase().includes(qn) || t.rut.toLowerCase().includes(qn)
    ));
  }

  input.addEventListener('focus', () => buscar(''));
  input.addEventListener('input', () => {
    if(hidden.value){ hidden.value=''; if(cfg.permiteVacio && cfg.onClear) cfg.onClear(); }
    buscar(input.value);
  });
  input.addEventListener('keydown', e => {
    if(dropdown.style.display !== 'block') return;
    if(e.key === 'ArrowDown'){ e.preventDefault(); activeIdx = Math.min(activeIdx+1, items.length-1); marcarActivo(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); activeIdx = Math.max(activeIdx-1, 0); marcarActivo(); }
    else if(e.key === 'Enter'){ e.preventDefault(); if(items[activeIdx]) seleccionar(items[activeIdx]); }
    else if(e.key === 'Escape'){ cerrar(); }
  });
  dropdown.addEventListener('click', e => {
    const op = e.target.closest('.bt-opcion');
    if(!op) return;
    const t = items[parseInt(op.dataset.idx, 10)];
    if(t) seleccionar(t);
  });
  document.addEventListener('click', e => {
    if(e.target !== input && !dropdown.contains(e.target)) cerrar();
  });

  return {
    reset(){
      hidden.value = '';
      input.value  = '';
      cerrar();
    },
  };
}

/* ── UTILIDADES INTERNAS ───────────────────────────────── */
/* Filtra trabajadores activos por Empresa Propia (la contratista que
   los emplea) — no por Mandante, que es solo dónde prestan servicio. */
function _rutsFiltrados(empresaPropiaId){
  return trabajadores
    .filter(t => {
      if(t.estado !== 'activo') return false;
      if(empresaPropiaId && t.empresa_propia_id !== empresaPropiaId) return false;
      return true;
    })
    .map(t => t.rut);
}

function _calcDias(inicio, fin){
  const d1 = new Date(inicio+'T12:00:00');
  const d2 = new Date(fin+'T12:00:00');
  return Math.max(1, Math.round((d2-d1)/(1000*60*60*24))+1);
}

/* Primer y último día ISO de un período 'YYYY-MM' — comparación por
   string, sin pasar por Date (los strings ISO ordenan igual que las
   fechas reales, no hace falta anclar nada acá). */
function _rangoPeriodo(periodo){
  const [anio, mes] = periodo.split('-').map(Number);
  const desde = `${periodo}-01`;
  const hasta = `${periodo}-${String(new Date(anio, mes, 0).getDate()).padStart(2,'0')}`;
  return { desde, hasta };
}

/* ¿La novedad (fecha_inicio–fecha_fin) toca este período, aunque haya
   empezado en otro mes? Reemplaza la comparación exacta n.periodo===X,
   que dejaba afuera cualquier ausencia que cruzara de mes. */
function _novedadTocaPeriodo(n, periodo){
  if(!periodo) return false;
  const { desde, hasta } = _rangoPeriodo(periodo);
  const fin = n.fecha_fin || n.fecha_inicio;
  return n.fecha_inicio <= hasta && fin >= desde;
}

/* Cuántos días de la novedad caen DENTRO de este período específico
   (prorrateado) — para que una licencia que cruza de mes no cuente sus
   días totales dos veces (una en cada mes), sino solo los que corresponden
   a cada uno. */
function _diasNovedadEnPeriodo(n, periodo){
  if(!_novedadTocaPeriodo(n, periodo)) return 0;
  if(n.tipo === 'permiso_horas') return 0;
  const { desde, hasta } = _rangoPeriodo(periodo);
  const fin = n.fecha_fin || n.fecha_inicio;
  const desdeClip = n.fecha_inicio > desde ? n.fecha_inicio : desde;
  const hastaClip = fin < hasta ? fin : hasta;
  // ✅ Paso 2c — la falta injustificada cuenta solo días de su jornada.
  if(typeof TIPOS_NOVEDAD_DIAS_LABORALES !== 'undefined' && TIPOS_NOVEDAD_DIAS_LABORALES.includes(n.tipo) && typeof _diasLaboralesEnRango === 'function'){
    return _diasLaboralesEnRango(n.trabajador_rut, desdeClip, hastaClip);
  }
  // ✅ Paso 2d — vacaciones del período también en días hábiles.
  if(n.tipo === 'vacaciones' && typeof _diasHabilesFeriado === 'function'){
    return _diasHabilesFeriado(desdeClip, hastaClip);
  }
  return _calcDias(desdeClip, hastaClip);
}

/* Suma un día a una fecha ISO (YYYY-MM-DD) — usado para recorrer el rango
   completo de una novedad al calcular qué días ya quedaron clasificados. */
/* ✅ Paso 6 (A5) — antes: mediodía local + toISOString() (UTC). En
   zonas UTC+13/+14 devolvía el MISMO día y los ciclos while(d <= fin)
   no terminaban (pantalla congelada). Ahora aritmética UTC pura sobre
   el texto ISO: no depende de la zona horaria del equipo. */
function _sumarDiaISO(fechaISO){
  const [y, m, d] = fechaISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

function _fmtFecha(v){
  if(!v) return '—';
  const d = new Date(v+'T12:00:00');
  return isNaN(d) ? v : d.toLocaleDateString('es-CL',{day:'2-digit',month:'2-digit',year:'numeric'});
}

/* Rango lunes→domingo de la semana que contiene 'fecha' (YYYY-MM-DD),
   usado para el tope legal semanal de horas extra (Art. 31/32 CT). */
function _semanaDeFecha(fecha){
  // ✅ Paso 6 (A5) — misma corrección: cálculo en UTC sobre el texto ISO
  // (antes, en UTC+13/+14 la semana salía corrida en un día).
  const [y, m, d] = fecha.split('-').map(Number);
  const diaSemana = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=domingo … 6=sábado
  const offsetLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
  const toYMD = n => new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  return { inicio: toYMD(offsetLunes), fin: toYMD(offsetLunes + 6) };
}

function _resetForm(id){
  const f = document.getElementById(id);
  if(f) f.reset();
}

/* ── API PÚBLICA PARA REMUNERACIONES ───────────────────── */
function getNovedadesPorRut(rut, periodo){
  return novedades
    .filter(n => n.trabajador_rut===rut && _novedadTocaPeriodo(n, periodo))
    .map(n => ({ ...n, dias: _diasNovedadEnPeriodo(n, periodo) }));
}
function getHaberesPorRut(rut, periodo){
  return haberes_variables.filter(h => h.trabajador_rut===rut && h.periodo===periodo);
}
function getDescuentosPorRut(rut, periodo){
  return descuentos.filter(d => d.trabajador_rut===rut && d.periodo===periodo);
}
function getJornadaEspecialPorRut(rut, periodo){
  return jornada_especial.filter(j => j.trabajador_rut===rut && j.periodo===periodo);
}
