/* ════ CORE — estado global, utilidades, navegación ════ */

const CFG_KEY='agro_cfg', LOCAL_T='agro_trabajadores', LOCAL_E='agro_empresas', LOCAL_EP='agro_empresas_propias';
const LOCAL_C='agro_contratos', LOCAL_AN='agro_anexos', LOCAL_CARPETA='agro_carpeta';
let cfg={}, supabaseClient=null, trabajadores=[], empresas=[], datosExcel=[];
let contratos=[], anexos=[], empresas_propias=[], carpeta=[];
let novedades=[], haberes_variables=[], descuentos=[], jornada_especial=[];
let contratoEditandoId=null, _rutPrecontratoTemp=null;
let tabEmpresasActivo='mis-empresas', tabContratosActivo='contratos';
let toastTimer;
let sesionActiva=null;
// ✅ Seguridad S1 — se eliminó el superadmin con clave escrita en el código (ver auth.js).
const DIAS_JORNADA=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
const TIPOS_ANEXO={
  cambio_labor:'Cambio de Labor',cambio_cargo:'Cambio de Cargo y Labor',
  // ✅ Fusionados en "cambio_asignacion" — estos 3 quedan solo para que
  // los anexos viejos ya guardados con ese tipo sigan mostrándose bien.
  cambio_faena:'Cambio de Faena',cambio_mandante:'Cambio de Empresa Mandante',
  cambio_domicilio:'Cambio de Domicilio Laboral',
  cambio_asignacion:'Cambio de Lugar de Trabajo',
  cambio_jornada:'Cambio de Jornada',cambio_remuneracion:'Cambio de Remuneración',
  prorroga:'Prórroga de Contrato',
  asignacion_especial:'Bono o Asignación',otro:'Otro',
};
const PI={
  dashboard:{title:'Dashboard',sub:()=>`Hoy: ${new Date().toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}`},
  registro:{title:'Registro de Personal',sub:()=>'Ingresa trabajadores al sistema'},
  trabajadores:{title:'Trabajadores',sub:()=>`${trabajadores.length} trabajadores en el sistema`},
  contratistas:{title:'Empresas',sub:()=>`${empresas_propias.length} propias · ${empresas.length} mandantes`},
  contratos:{title:'Contratos',sub:()=>'Registro y generación de contratos de trabajo'},
  qr:{title:'Generar QR',sub:()=>'Credenciales de identificación'},
  asistencia:{title:'Control de Asistencia',sub:()=>'Tareo diario y registro de jornadas'},
  exportar:{title:'Exportar datos',sub:()=>'Descarga reportes en distintos formatos'},
  config:{title:'Configuración',sub:()=>'Sistema y gestión de accesos'},
};

function cargarConfig(){
  try{ cfg=Datos.leer(CFG_KEY, null)||{}; }
  catch(e){ cfg={}; console.warn('localStorage no disponible:', e.message); }
}

function guardarCfg(){Datos.guardar(CFG_KEY, cfg)}

function iniciarSupabase(){
  const url=cfg.supabase_url||'', key=cfg.supabase_key||'';
  if(!url||!key){setDB(false,'Sin configurar — ve a Configuración');return false}
  try{
    supabaseClient=supabase.createClient(url,key);
    verificarConexion(); return true;
  }catch{setDB(false,'Error al inicializar');return false}
}

async function verificarConexion(){
  if(!supabaseClient)return;
  try{
    const{error}=await supabaseClient.from('trabajadores').select('id').limit(1);
    if(error)throw error;
    setDB(true,'Conectado correctamente');
    document.getElementById('top-conexion').textContent='● Supabase OK';
    await cargarDatos();
  }catch{setDB(false,'Error — verifica credenciales')}
}

function setDB(ok,txt){
  const b=document.getElementById('db-status-badge'), l=document.getElementById('db-status-txt');
  if(!b||!l)return;
  b.textContent=ok?'● Conectado':'● Desconectado';
  b.className='badge '+(ok?'badge-verde':'badge-rojo');
  l.textContent=txt;
}

/* ── SIDEBAR COLAPSABLE (botón «) ─────────────────────────
   Reaprovecha el CSS que ya existía para pantallas angostas
   (.sidebar.colapsado usa las mismas reglas), ahora disponible como
   toggle manual en cualquier tamaño de pantalla. Se recuerda la
   preferencia entre sesiones. */
const LOCAL_SB_COLAPSADO = 'agro_sidebar_colapsado';

function toggleSidebar(){
  const sb = document.getElementById('sidebar-main');
  if(!sb) return;
  const colapsado = sb.classList.toggle('colapsado');
  Datos.guardarTexto(LOCAL_SB_COLAPSADO, colapsado ? '1' : '0');
}

function _restaurarSidebarColapsado(){
  const sb = document.getElementById('sidebar-main');
  if(!sb) return;
  if(Datos.leerTexto(LOCAL_SB_COLAPSADO) === '1') sb.classList.add('colapsado');
}

/* ✅ dic 2026 — con el menú plegado, el nombre de cada opción aparece al
   pasar el mouse (y el botón de expandir dice qué hace). */
function _iniciarTooltipsMenu(){
  const sb = document.getElementById('sidebar-main');
  if(!sb || sb._tips) return; sb._tips = true;
  let tip = null;
  const ocultar = () => { if(tip){ tip.remove(); tip = null; } };
  sb.addEventListener('mouseover', ev => {
    const it = ev.target.closest('.sb-item');
    if(!it || !sb.contains(it)) return;
    const sp = it.querySelector('span');
    if(!sp || getComputedStyle(sp).display !== 'none'){ ocultar(); return; }   // menú abierto: no hace falta
    const r = it.getBoundingClientRect();
    if(!tip){ tip = document.createElement('div'); tip.className = 'tip-menu'; document.body.appendChild(tip); }
    const badge = it.querySelector('.sb-badge');
    tip.textContent = sp.textContent.trim() + (badge && badge.style.display !== 'none' && badge.textContent.trim() !== '0' ? ` (${badge.textContent.trim()})` : '');
    tip.style.left = (r.right + 10) + 'px';
    tip.style.top = (r.top + r.height / 2 - 15) + 'px';
  });
  sb.addEventListener('mouseleave', ocultar);
  sb.addEventListener('click', ocultar);
  const tg = sb.querySelector('.sb-toggle');
  if(tg && !tg.title) tg.title = 'Mostrar u ocultar los nombres del menú';
}

/* Resalta temporalmente un elemento y hace scroll hasta él — usado por
   las alertas para llevar al usuario exactamente al registro que
   generó la alerta (Hallazgo Grande #1). */
function _resaltarYScroll(id, intentos){
  const el = document.getElementById(id);
  if(!el){
    // El módulo puede tardar un tick en terminar de renderizar su lista
    // (setTimeout de irA() + su propio render) — reintenta unas pocas veces.
    if((intentos||0) < 10) setTimeout(() => _resaltarYScroll(id, (intentos||0)+1), 100);
    return;
  }
  el.scrollIntoView({behavior:'smooth', block:'center'});
  const fondoOriginal = el.style.background;
  const transicionOriginal = el.style.transition;
  el.style.transition = 'background-color .3s ease';
  el.style.background = '#FEF9C3';
  setTimeout(() => {
    el.style.background = fondoOriginal;
    setTimeout(() => { el.style.transition = transicionOriginal; }, 350);
  }, 1800);
}

function _actualizarRutaTopbar() {
  const tt = document.getElementById('top-title');
  const btn = document.querySelector('.sb-item.activo');
  if (!tt || !btn) return;
  let seccion = '', el = btn.previousElementSibling;
  while (el && !el.classList.contains('sb-section')) el = el.previousElementSibling;
  if (el) seccion = el.textContent.trim();
  const nombre = (btn.querySelector('span') || btn).textContent.trim();
  tt.textContent = '';
  if (seccion) tt.append(seccion + ' › ');
  const b = document.createElement('b'); b.textContent = nombre; tt.append(b);
}

function irA(idPagina, botonEl) {
  // ✅ Seguridad S3 — el operador solo entra a sus páginas, aunque la escriba a mano.
  if(typeof _paginaPermitida === 'function' && !_paginaPermitida(idPagina)){
    if(typeof toast === 'function') toast('🔒 Tu usuario solo tiene acceso a Asistencia', 'error');
    idPagina = 'asistencia'; botonEl = null;
  }

  document.querySelectorAll('.pagina').forEach(pag => {
    pag.classList.remove('activa');
    pag.style.display = 'none';
  });

  // ✅ dic 2026 — "Previsión" se separó en Indicadores del mes, PreviRed y Feriados
  if(idPagina === 'prevision' || idPagina === 'p-prevision'){ idPagina = 'indicadores'; botonEl = null; }
  let idDestino = idPagina.startsWith('p-') ? idPagina : 'p-' + idPagina;
  const paginaActiva = document.getElementById(idDestino);
  
  // 1. Manejar estado visual del botón activo PRIMERO (antes de cualquier init)
  document.querySelectorAll('.sb-item').forEach(btn => btn.classList.remove('activo'));

  if (botonEl) {
    botonEl.classList.add('activo');
  } else {
    document.querySelectorAll('.sb-item').forEach(btn => {
      const attrClick = btn.getAttribute('onclick') || '';
      if (attrClick.includes(`'${idPagina.replace('p-', '')}'`)) {
        btn.classList.add('activo');
      }
    });
  }

  // ✅ Diseño 2.0 — la barra superior muestra dónde estás (antes quedaba fija en "Dashboard").
  _actualizarRutaTopbar();

  // 2. Mostrar página
  if (paginaActiva) {
    paginaActiva.classList.add('activa');
    paginaActiva.style.display = 'block';

    // 3. Inicializar módulo en siguiente tick para no bloquear el render visual
    setTimeout(() => {
      if(idPagina === 'ausencias'  || idPagina === 'p-ausencias'){  initAusencias(); }
      if(idPagina === 'vacaciones' || idPagina === 'p-vacaciones'){ if(typeof initVacaciones === 'function') initVacaciones(); }
      if(idPagina === 'bonos'      || idPagina === 'p-bonos'){      initBonos(); }
      if(idPagina === 'descuentos' || idPagina === 'p-descuentos'){ initDescuentos(); }
      if(idPagina === 'remuneraciones'  || idPagina === 'p-remuneraciones'){  initLiquidaciones(); }
      if(idPagina === 'libro'           || idPagina === 'p-libro'){           initLibro(); }
      if(idPagina === 'indicadores'     || idPagina === 'p-indicadores'){     initIndicadores(); }
      if(idPagina === 'previred'        || idPagina === 'p-previred'){        initPrevired(); }
      if(idPagina === 'feriados'        || idPagina === 'p-feriados'){        cargarFeriados(); renderFeriados(); }
      if(idPagina === 'centralizacion'  || idPagina === 'p-centralizacion'){  initCentralizacion(); }
      if(idPagina === 'finiquitos'      || idPagina === 'p-finiquitos'){      initFiniquitos(); }
      if(idPagina === 'trabajadores' || idPagina === 'p-trabajadores'){ poblarSelects(); poblarSelectsEmpresaPropia(); cargarTrabajadores(); actualizarBadgeExtranjeros(trabajadores.filter(t=>esNacionalidadExtranjera(t.nacionalidad)&&t.estado==='activo')); }
      if(idPagina === 'registro'      || idPagina === 'p-registro'){      poblarSelects(); poblarSelectsEmpresaPropia(); switchTabRegistro('individual'); }
      if(idPagina === 'p-perfil-trabajador'){ /* contenido se carga desde verPerfilTrabajador */ }
      if(idPagina === 'contratistas' || idPagina === 'p-contratistas'){ switchTabEmpresas(tabEmpresasActivo||'mis-empresas'); }
      if(idPagina === 'qr'           || idPagina === 'p-qr'){           poblarSelects(); poblarSelectsEmpresaPropia(); cargarListaQR(); }
      if(idPagina === 'asistencia'   || idPagina === 'p-asistencia'){   initAsistencia(); }
      if(idPagina === 'contratos'    || idPagina === 'p-contratos'){
        const rut = _rutPrecontratoTemp;
        _rutPrecontratoTemp = null;
        initContratos(rut);
      }
      if(idPagina === 'dashboard'    || idPagina === 'p-dashboard'){    renderDashboard(); }
      if(idPagina === 'alertas'      || idPagina === 'p-alertas'){      initAlertas(); }
      if(idPagina === 'config'       || idPagina === 'p-config'){       cargarFormConfig(); }
    }, 0);

  } else {
    console.error(`La página con ID "${idDestino}" no existe en el HTML.`);
  }

  // 4. Notificar al módulo de ayuda
  if (typeof onCambioModuloAyuda === 'function') {
    onCambioModuloAyuda(idPagina);
  }
}

/* ── UTILIDADES DE FECHA (BL-052) ──────────────────────────
   hoyISO() y fechaLocal() son las ÚNICAS formas seguras de trabajar
   con "qué día es hoy" y con fechas ISO existentes en todo el sistema.
   Nunca usar new Date().toISOString() para esto: devuelve la fecha en
   UTC, no en hora de Chile, y cualquier acción después de las 20:00
   (UTC-4) queda registrada al día siguiente. */

/* Fecha de HOY en formato 'YYYY-MM-DD', en hora local del navegador
   (no UTC). Reemplaza cualquier new Date().toISOString().split('T')[0]. */
function hoyISO(){
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth()+1).padStart(2,'0')}-${String(h.getDate()).padStart(2,'0')}`;
}

/* Convierte un string ISO 'YYYY-MM-DD' ya existente a un objeto Date,
   anclado a mediodía local — mismo criterio que gestion-laboral.js
   (_sumarDiaISO/_semanaDeFecha), el patrón más seguro para evitar que
   la conversión a/desde UTC corra la fecha a otro día calendario. */
function fechaLocal(fechaISO){
  return new Date(fechaISO + 'T12:00:00');
}

/* Convierte un objeto Date YA EXISTENTE (ej. una celda de fecha leída
   de un Excel importado vía SheetJS con cellDates:true) a 'YYYY-MM-DD'
   usando sus componentes LOCALES — nunca v.toISOString(), porque eso
   depende de que el huso horario del navegador esté detrás de UTC
   (cierto en Chile, pero no es una garantía real: si alguien abre el
   sistema con el huso mal configurado o desde otro país, la fecha se
   correría un día — verificado con SheetJS 0.18.5 real en Asia/Tokyo
   y Pacific/Kiritimati). */
function fechaDesdeDate(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

/* Presentes hoy: cuenta trabajadores activos con marcación de entrada
   registrada en el día de hoy. Mismo criterio ('hora_entrada' presente)
   que ya usa variables.js (_leerAsistenciaMes) para no tener dos
   definiciones distintas de "asistió". */
function _presentesHoyDashboard(){
  const fecha = hoyISO();
  const data = Datos.leer('asistencia_' + fecha, []);
  const activos = trabajadores.filter(t => t.estado === 'activo');
  const presentes = activos.filter(t => data.some(x => x.rut === t.rut && x.hora_entrada)).length;
  return { presentes, total: activos.length };
}

/* Asistencia promedio del mes en curso: promedio del % de trabajadores
   activos presentes, calculado día hábil por día hábil transcurrido.
   Los días sin ningún dato de Asistencia guardado se omiten (no cuentan
   como 0% ni afectan el promedio) — mismo criterio ya usado en
   gestion-laboral.js (_leerAusenciasAsistencia) para no generar falsos
   negativos en meses/días sin uso del módulo de Asistencia. */
function _asistenciaMesPromedio(){
  const hoy = new Date();
  const anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const activos = trabajadores.filter(t => t.estado === 'activo');
  if(!activos.length) return null;

  let sumaPct = 0, diasContados = 0;
  for(let d = 1; d <= hoy.getDate(); d++){
    const fecha = `${anio}-${String(mes).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const diaSemana = new Date(fecha + 'T12:00:00').getDay();
    if(diaSemana === 0 || diaSemana === 6) continue; // solo días hábiles
    const data = Datos.leer('asistencia_' + fecha, []);
    if(!data.length) continue; // día sin ningún dato registrado: se omite
    // ✅ dic 2026 — solo cuentan quienes tenían contrato ese día (un ingreso
    // reciente ya no baja el promedio de los días anteriores a su contrato)
    const conCto = typeof _dashConContrato === 'function' ? _dashConContrato(fecha) : activos;
    if(!conCto.length) continue;
    const presentes = conCto.filter(t => data.some(x => x.rut === t.rut && x.hora_entrada)).length;
    sumaPct += (presentes / conCto.length) * 100;
    diasContados++;
  }
  return diasContados ? Math.round(sumaPct / diasContados) : null;
}

/* Últimas marcaciones del día de hoy, más recientes primero. */
function _ultimasMarcacionesHoy(limite){
  const fecha = hoyISO();
  const data = Datos.leer('asistencia_' + fecha, []);
  return data
    .filter(x => x.hora_entrada)
    .map(x => ({ ...x, t: trabajadores.find(tr => tr.rut === x.rut) }))
    .sort((a, b) => (b.hora_entrada || '').localeCompare(a.hora_entrada || ''))
    .slice(0, limite);
}

/* Asistencia de la semana actual (lunes a domingo): cantidad de
   trabajadores activos presentes cada día. Los días futuros de la
   semana en curso muestran 0 (todavía no hay marcación posible). */
function _asistenciaSemanalDashboard(){
  const hoy = new Date();
  const diaSemana = hoy.getDay(); // 0 = domingo
  const offsetLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() + offsetLunes);

  const activos = trabajadores.filter(t => t.estado === 'activo');
  const vals = [];
  let idxHoy = 0;
  for(let i = 0; i < 7; i++){
    const d = new Date(lunes);
    d.setDate(lunes.getDate() + i);
    const fecha = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    if(fecha === hoyISO()) idxHoy = i;
    if(d > hoy){ vals.push(0); continue; }
    const data = Datos.leer('asistencia_' + fecha, []);
    const presentes = activos.filter(t => data.some(x => x.rut === t.rut && x.hora_entrada)).length;
    vals.push(presentes);
  }
  return { vals, idxHoy };
}

/* ════ DASHBOARD (dic 2026) ════
   Cuenta a quienes tienen CONTRATO ese día (no "activos": un trabajador con
   contrato terminado sigue activo hasta ratificar el finiquito). Presente =
   tiene marcación de entrada ese día. Colores categóricos fijos (validados
   para daltonismo): empresas contratistas azul/naranjo; mandantes verde agua,
   amarillo y rosado; desde el 4.º, gris. */
const _DASH_COL_CONTRATISTA = ['#257de0', '#f47230', '#008a17'];
const _DASH_COL_MANDANTE    = ['#00b894', '#f2a600', '#ee7fac'];
const _DASH_COL_OTRO        = '#9AA4AE';
let _dashSemanaOffset = 0;

function _dashConContrato(fecha){
  return (trabajadores || []).filter(t => typeof _contratoEnFechaAsist === 'function' && _contratoEnFechaAsist(t, fecha));
}
function _dashPresentes(fecha, lista){
  const data = Datos.leer('asistencia_' + fecha, []);
  return lista.filter(t => data.some(m => m.rut === t.rut && m.hora_entrada && !m.pendiente_ficha));
}
function _dashEmpresaDe(t, fecha){
  const c = _contratoEnFechaAsist(t, fecha);
  return c?.empresa_propia_id || t.empresa_propia_id || '';
}
function _semanaISO(fechaISO){
  const [y, m, d] = fechaISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dia = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dia);
  const inicio = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt - inicio) / 86400000 + 1) / 7);
}
function moverSemanaDashboard(n){
  _dashSemanaOffset = n === 0 ? 0 : Math.min(0, _dashSemanaOffset + n);
  _renderSemanaDashboard();
}

/* Barras de una semana. vals[i] = { v, total, tip } */
function _dashBarras(fechas, vals, color, colorSuave, mini){
  const hoy = hoyISO();
  const max = Math.max(1, ...vals.map(x => x.v));
  const alto = mini ? 70 : 160;
  const N = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  return fechas.map((f, i) => {
    const x = vals[i], esHoy = f === hoy;
    const lbl = `${N[_diaSemanaISO(f)]} ${f.slice(8)}${esHoy && !mini ? ' · hoy' : ''}`;
    const fer = (typeof esFeriado === 'function' && esFeriado(f)) ? '<div class="dash-nota">Feriado</div>' : '';
    const barra = x.v
      ? `<div class="dash-val">${x.v}</div><div class="dash-bar" style="height:${Math.round(x.v / max * alto)}px;background:${esHoy ? color : colorSuave}"></div>`
      : `${fer}<div class="dash-bar dash-vacio"></div>`;
    return `<div class="dash-col" title="${x.tip.replace(/"/g, '&quot;')}">${barra}<div class="dash-lbl${esHoy ? ' hoy' : ''}">${lbl}</div></div>`;
  }).join('');
}

function _renderSemanaDashboard(){
  const hoy = hoyISO();
  const lunes = _sumarDiasISO(_lunesDeSemanaISO(hoy), 7 * _dashSemanaOffset);
  const fechas = Array.from({ length: 7 }, (_, i) => _sumarDiasISO(lunes, i));
  const titulo = document.getElementById('dash-semana-titulo');
  if(titulo) titulo.textContent = `Semana ${_semanaISO(lunes)} · del ${fechas[0].slice(8)} al ${fmtFecha(fechas[6])} · presentes por día`;
  const btnSig = document.getElementById('dash-btn-sem-sig');
  if(btnSig){ btnSig.disabled = _dashSemanaOffset >= 0; btnSig.style.opacity = _dashSemanaOffset >= 0 ? '0.4' : ''; }
  const btnEsta = document.getElementById('dash-btn-esta-semana');
  if(btnEsta) btnEsta.style.display = _dashSemanaOffset ? '' : 'none';

  // Por día: con contrato y presentes (en total y por empresa contratista)
  const porDia = fechas.map(f => {
    const cc = f <= hoy ? _dashConContrato(f) : [];
    const pr = f <= hoy ? _dashPresentes(f, cc) : [];
    return { f, cc, pr };
  });
  const N = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const chart = document.getElementById('chart-semanal');
  if(chart) chart.innerHTML = _dashBarras(fechas, porDia.map(d => ({ v: d.pr.length, tip: `${N[_diaSemanaISO(d.f)]} ${fmtFecha(d.f)}: ${d.pr.length} de ${d.cc.length} con contrato` })), 'var(--t-acento)', '#A9C9CF', false);

  // Tarjetas por empresa contratista
  const cont = document.getElementById('dash-empresas-contratistas');
  if(!cont) return;
  const eps = (empresas_propias || []);
  if(!eps.length){ cont.innerHTML = '<div class="card"><div class="vacio">Agrega tus empresas contratistas para ver este resumen</div></div>'; return; }
  const diaRef = fechas.includes(hoy) ? hoy : fechas[6];
  cont.innerHTML = eps.map((ep, i) => {
    const color = _DASH_COL_CONTRATISTA[i] || _DASH_COL_OTRO;
    const vals = porDia.map(d => {
      const cc = d.cc.filter(t => _dashEmpresaDe(t, d.f) === ep.id), pr = d.pr.filter(t => _dashEmpresaDe(t, d.f) === ep.id);
      return { v: pr.length, total: cc.length, tip: `${N[_diaSemanaISO(d.f)]} ${fmtFecha(d.f)} · ${ep.nombre}: ${pr.length} de ${cc.length} con contrato` };
    });
    const ref = vals[fechas.indexOf(diaRef)];
    const pct = ref.total ? Math.round(ref.v / ref.total * 100) + '%' : '—';
    const etiqueta = diaRef === hoy ? `Hoy, ${N[_diaSemanaISO(hoy)]} ${fmtFecha(hoy).slice(0,5)}` : `${N[_diaSemanaISO(diaRef)]} ${fmtFecha(diaRef).slice(0,5)}`;
    return `<div class="card">
      <div class="dash-emp-tit"><i class="dash-cuadro" style="background:${color};"></i>${ep.razon_social || ep.nombre}</div>
      <div class="dash-emp-pct"><b class="big">${pct}</b><span class="dash-sub">${etiqueta}: <b style="color:var(--texto);">${ref.v} de ${ref.total}</b> con contrato</span></div>
      <div class="dash-sub" style="font-size:12.5px;">Semana ${_semanaISO(lunes)} · presentes por día</div>
      <div class="dash-chart mini">${_dashBarras(fechas, vals, color, color + '80', true)}</div>
    </div>`;
  }).join('');
}

/* Asistencia por empresa mandante (hoy): presentes / con contrato */
function _renderMandantesDashboard(){
  const hoy = hoyISO();
  const barEl = document.getElementById('barras-contratistas');
  const sub = document.getElementById('dash-mandante-sub');
  const N = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  if(sub) sub.textContent = `Hoy, ${N[_diaSemanaISO(hoy)]} ${fmtFecha(hoy).slice(0,5)}`;
  if(!barEl) return;
  if(!empresas.length){ barEl.innerHTML = '<div class="vacio">Agrega mandantes para ver el resumen</div>'; return; }
  const cc = _dashConContrato(hoy), pr = _dashPresentes(hoy, cc);
  barEl.innerHTML = empresas.map((e, i) => {
    const id = e.id || e.rut;
    const color = _DASH_COL_MANDANTE[i] || _DASH_COL_OTRO;
    const t = cc.filter(w => _mandanteTrabEnFecha(w, hoy) === id).length;
    const a = pr.filter(w => _mandanteTrabEnFecha(w, hoy) === id).length;
    const pct = t ? Math.round(a / t * 100) : 0;
    return `<div class="barra-row"><div class="barra-header"><span style="display:flex;align-items:center;gap:8px;"><i class="dash-cuadro" style="background:${color};width:10px;height:10px;"></i>${e.nombre}</span><span><b>${a} de ${t}</b> con contrato${t ? ' · ' + pct + '%' : ''}</span></div>
      <div class="barra-track" style="height:10px;background:#E8ECEF;"><div class="barra-fill" style="width:${pct}%;background:${color};"></div></div></div>`;
  }).join('');
}

function renderDashboard(){
  const hoy = hoyISO();
  if(typeof cargarContratos === 'function' && !(contratos || []).length) cargarContratos();
  const total = trabajadores.length;
  const conContrato = _dashConContrato(hoy);
  const presentes = _dashPresentes(hoy, conContrato);
  document.getElementById('kpi-total').textContent = total;
  document.getElementById('kpi-activos-sub').textContent = `${conContrato.length} con contrato hoy`;
  document.getElementById('kpi-contratistas').textContent = empresas.length;
  document.getElementById('kpi-presentes').textContent = conContrato.length ? presentes.length : '—';
  document.getElementById('kpi-presentes-sub').textContent = conContrato.length ? `de ${conContrato.length} con contrato hoy` : 'nadie con contrato hoy';

  // ✅ Asistencia mes — conectado a Asistencia real (localStorage)
  const pctMes = _asistenciaMesPromedio();
  document.getElementById('kpi-asistencia').textContent = pctMes !== null ? pctMes + '%' : '—%';

  _renderMandantesDashboard();
  _renderSemanaDashboard();

  const bMan=document.getElementById('badge-mandantes-tab'); if(bMan) bMan.textContent=empresas.length;
  const bMis=document.getElementById('badge-mis-empresas'); if(bMis) bMis.textContent=empresas_propias.length;
  poblarSelectsEmpresaPropia();

  // ✅ Últimas marcaciones — conectado a Asistencia real
  const ultimas = _ultimasMarcacionesHoy(5);
  document.getElementById('ultimas-marcaciones').innerHTML = ultimas.length
    ? ultimas.map(m => `<div class="barra-row" style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:15px;font-weight:700;">${m.t?.nombre || m.rut}</span>
        <span style="font-size:14px;color:var(--texto2);">${m.hora_entrada}</span>
      </div>`).join('')
    : '<div class="vacio">Sin marcaciones registradas hoy</div>';

  // Verificar alerta de indicadores
  if(typeof verificarAlertaIndicadores === 'function') verificarAlertaIndicadores();
}

function formatearUF(input){
  // Permite formato 39.485,65 — miles con punto, decimales con coma
  let val = input.value.replace(/[^0-9,]/g,'');
  const partes = val.split(',');
  let entero = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  input.value = partes.length > 1 ? entero + ',' + partes[1].slice(0,2) : entero;
}

function formatearRUT(input){
  let v = input.value.replace(/[^0-9kK]/g,'').toUpperCase();

  if(v.length > 9) v = v.slice(0,9);

  if(v.length > 1){
    const dv = v.slice(-1);
    const num = v.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
    input.value = num + '-' + dv;
  } else {
    input.value = v;
  }
}

function formatearRutBuscador(input){
  let val = input.value.replace(/[^0-9kK]/g,'');
  if(val.length > 1){
    const cuerpo = val.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
    val = cuerpo + '-' + val.slice(-1).toUpperCase();
  }
  input.value = val;
}

function formatearRutInput(input){
  let val = input.value.replace(/[^0-9kK]/g,'').toUpperCase();
  if(val.length > 9) val = val.slice(0,9);
  if(val.length > 1){
    const cuerpo = val.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
    val = cuerpo + '-' + val.slice(-1).toUpperCase();
  }
  input.value = val;
}

function validarRUT(rut){
  if(!rut) return false;
  const limpio = rut.replace(/[^0-9kK]/g,'');
  if(limpio.length < 2) return false;
  const cuerpo = limpio.slice(0,-1);
  const dv     = limpio.slice(-1).toUpperCase();
  let suma = 0, multiplo = 2;
  for(let i = cuerpo.length - 1; i >= 0; i--){
    suma += parseInt(cuerpo[i]) * multiplo;
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }
  const dvEsperado = 11 - (suma % 11);
  const dvCalc = dvEsperado === 11 ? '0' : dvEsperado === 10 ? 'K' : String(dvEsperado);
  return dv === dvCalc;
}

function normalizarEmpresa(ep){
  if(!ep) return {};
  return {
    ...ep,
    razon_social:  ep.razon_social  || ep.nombre || '',
    representante: ep.representante || ep.nombre_representante || '',
    rut_representante: ep.rut_representante || '',
    cargo_representante: ep.cargo_representante || '',
    correo: ep.correo || '',
    direccion: ep.direccion || '',
    ciudad: ep.ciudad || '',
  };
}

function getEmpresaEmpleadora(epId){
  const ep = epId ? empresas_propias.find(e => e.id === epId) : null;
  return normalizarEmpresa(ep);
}

/* ✅ Nacionalidad femenina (Chilena, además de Chileno) — antes el
   sistema solo tenía "Chileno" como valor posible, así que 9 lugares
   distintos comparaban literal contra ese string para detectar
   "extranjero". Con la versión femenina agregada, hay que reconocer
   ambas formas — este helper único evita repetir la lista en cada
   archivo (mismo criterio que ya usamos con findMandante). */
/* Colación del contrato viene como texto libre ("30", "30 minutos", "1 hora")
   — mismo criterio de lectura que ya usaba contratos.js para la jornada
   semanal, ahora centralizado acá para que Asistencia también lo use al
   calcular horas trabajadas (antes no descontaba la colación en absoluto). */
function _colacionMinutosContrato(contrato){
  // ✅ dic 2026 — "1 hora" se leía como 1 minuto; ahora entiende horas y minutos
  const t = String(contrato?.colacion ?? '').toLowerCase().replace(',', '.');
  const n = parseFloat(t);
  if(!isFinite(n)) return 0;
  return /hora/.test(t) ? Math.round(n * 60) : Math.round(n);
}

/* ✅ 19-12-2026 — al subir un Excel se lee la hoja que trae la columna
   indicada (ej. "RUT"), no la primera: las plantillas traían primero la
   hoja de instrucciones y el sistema leía esa. */
function hojaDeDatosExcel(wb, columna){
  for(const nombre of wb.SheetNames){
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, defval: '' });
    if((filas[0] || []).some(h => String(h).trim().toLowerCase() === columna.toLowerCase())) return wb.Sheets[nombre];
  }
  return wb.Sheets[wb.SheetNames[0]];
}

/* ✅ 19-12-2026 — el N° de documento solo se pide cuando el trabajador aún
   no tiene cédula chilena (su RUT ya identifica a quien la tiene). */
function docMigratorioPideNumero(tipo){ return tipo === 'Documento en trámite' || tipo === 'Otro'; }

function esNacionalidadExtranjera(nacionalidad){
  return !!nacionalidad && nacionalidad !== 'Chileno' && nacionalidad !== 'Chilena';
}

/* ✅ BL-065 — blindaje central del mismo patrón ya corregido en
   _getContratoVigente() (variables.js): comparar dos ids directo
   (`a.trabajador_id === t.id`) es riesgoso si a ALGUNO de los dos le
   falta el dato — undefined === undefined da true por accidente y
   mezcla el registro de otro trabajador. Este helper exige que ambos
   valores existan antes de comparar. Reemplaza el mismo patrón repetido
   en 18 lugares de contratos.js, anexos.js, alertas.js y exportar.js —
   un solo lugar para blindarlo, en vez de 18 variantes escritas a mano. */
function _mismoTrabajador(idA, idB){
  return !!idA && !!idB && idA === idB;
}

function findMandante(t){
  if(!t) return null;
  // ✅ Hallazgo #5 — consolidado a un solo campo. Antes: t.mandante_id ||
  // t.empresa_rut || t.empresa (triplicado, "por compatibilidad"). La
  // migración automática (más abajo, migrarIDs()) ya rellena mandante_id
  // en cualquier trabajador viejo que solo tuviera empresa_rut/empresa —
  // así que a partir de acá el sistema entero puede confiar en un único
  // campo, sin cadenas de respaldo.
  const ref = t.mandante_id || '';
  return empresas.find(e => e.id === ref || e.rut === ref) || null;
}

function toast(msg,tipo='exito'){
  const el=document.getElementById('toast');
  el.textContent=msg; el.className=`toast show ${tipo}`;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3500);
}

/* BL-006 — Bloque compartido de paginado para las ventanas de documentos
   masivos (Anexos Masivo y Contrato Masivo usaban el mismo código
   duplicado en _abrirVentanaAnexosMasivo / _abrirVentanaContratosMasivo).
   En pantalla se ve un documento a la vez con flechas ◀▶; al imprimir
   (@media print) se muestran TODOS, cada uno en su propia página — el
   paginado es solo de pantalla, nunca reduce lo que sale impreso.
   Cada documento debe venir envuelto en <div class="doc-page">…</div>. */
function _bloqueNavegacionMasivo(total){
  const css = `
    .doc-page{ display:none; }
    .doc-page.activo{ display:block; }
    @media print{
      .doc-page{ display:block !important; }
      .doc-page:not(:first-child){ break-before:page; page-break-before:always; }
    }
    .nav-masivo{ display:flex; align-items:center; gap:10px; }
    .nav-masivo button{ padding:8px 14px; background:#f1f5f9; border:1px solid #ddd;
      border-radius:6px; cursor:pointer; font-size:13px; }
    .nav-masivo button:disabled{ opacity:0.4; cursor:not-allowed; }
    .nav-masivo span{ font-size:13px; color:#444; min-width:120px; text-align:center; }`;

  const toolbar = `
    <div class="no-print nav-masivo">
      <button id="nav-masivo-prev" onclick="_navMasivo(-1)">◀</button>
      <span id="nav-masivo-contador">Documento 1 de ${total}</span>
      <button id="nav-masivo-next" onclick="_navMasivo(1)">▶</button>
    </div>`;

  const script = `
    <script>
      let _navMasivoIdx = 0;
      const _navMasivoTotal = ${total};
      function _navMasivo(delta){
        const paginas = document.querySelectorAll('.doc-page');
        paginas[_navMasivoIdx].classList.remove('activo');
        _navMasivoIdx = Math.max(0, Math.min(_navMasivoTotal - 1, _navMasivoIdx + delta));
        paginas[_navMasivoIdx].classList.add('activo');
        document.getElementById('nav-masivo-contador').textContent = 'Documento ' + (_navMasivoIdx + 1) + ' de ' + _navMasivoTotal;
        document.getElementById('nav-masivo-prev').disabled = _navMasivoIdx === 0;
        document.getElementById('nav-masivo-next').disabled = _navMasivoIdx === _navMasivoTotal - 1;
      }
      document.querySelectorAll('.doc-page')[0]?.classList.add('activo');
      document.getElementById('nav-masivo-prev').disabled = true;
      if(_navMasivoTotal <= 1) document.getElementById('nav-masivo-next').disabled = true;
    <\/script>`;

  return { css, toolbar, script };
}

function guardarLocal(){Datos.guardar(LOCAL_T, trabajadores);Datos.guardar(LOCAL_E, empresas);Datos.guardar(LOCAL_EP, empresas_propias);}
function guardarCarpeta(){ Datos.guardar(LOCAL_CARPETA, carpeta); }

function registrarDocumentoCarpeta({ trabajador_id, trabajador_rut, empresa_propia_id, tipo, subtipo, folio, fecha_firma, descripcion, ref_id }){
  // ✅ Paso 5 (H4 + A4, auditoría Liquidaciones / Ausencias, 06-10-2026)
  // (1) Si quien llama no pasa trabajador_id (liquidaciones, novedades,
  //     finiquitos), se resuelve desde el RUT. La Carpeta filtra por ID
  //     desde el cierre de Trabajadores — sin esto esos documentos
  //     quedaban invisibles.
  if(!trabajador_id && trabajador_rut){
    trabajador_id = (trabajadores || []).find(t => t.rut === trabajador_rut)?.id;
  }
  const mismoTrab = d => (trabajador_id && d.trabajador_id) ? d.trabajador_id === trabajador_id : d.trabajador_rut === trabajador_rut;
  // (2) Duplicados:
  //   · con ref_id (ej. el id de la novedad): un registro por cada
  //     origen — dos licencias del mismo tipo son dos documentos.
  //   · liquidación: una por trabajador y período; recalcular otro día
  //     ACTUALIZA el registro (antes creaba un segundo con el mismo folio).
  //   · resto: criterio de siempre (mismo tipo/subtipo/fecha de firma).
  let yaExiste;
  if(ref_id)                   yaExiste = carpeta.find(d => d.tipo === tipo && d.ref_id === ref_id);
  else if(tipo === 'liquidacion') yaExiste = carpeta.find(d => mismoTrab(d) && d.tipo === tipo && d.subtipo === (subtipo||''));
  else                         yaExiste = carpeta.find(d => mismoTrab(d) && d.tipo === tipo && d.subtipo === (subtipo||'') && d.fecha_firma === (fecha_firma||''));
  if(yaExiste){
    if(ref_id || tipo === 'liquidacion'){
      Object.assign(yaExiste, {
        trabajador_id:     yaExiste.trabajador_id || trabajador_id,
        empresa_propia_id: empresa_propia_id || yaExiste.empresa_propia_id,
        folio:             folio || yaExiste.folio,
        fecha_firma:       fecha_firma || yaExiste.fecha_firma,
        descripcion:       descripcion || yaExiste.descripcion,
        fecha_generacion:  hoyISO(),
      });
      guardarCarpeta();
    }
    return yaExiste;
  }

  const doc = {
    id:              Date.now().toString() + Math.random().toString(36).slice(2,6),
    trabajador_id,
    trabajador_rut,
    // ✅ BL-062 punto 2 — empresa con la que se generó este documento.
    // Es lo que permite agrupar la Carpeta Laboral por Carpeta Empresa
    // → Ciclo N° (ver _renderCarpetaTrabajador en trabajadores.js). Cada
    // call site pasa la empresa más precisa disponible en su contexto
    // (la del contrato específico cuando aplica, no siempre "la actual
    // del trabajador" — importante si después cambia de empresa).
    empresa_propia_id: empresa_propia_id || '',
    tipo,            // 'contrato' | 'anexo' | 'epp_riohs_irl' | 'liquidacion' | 'finiquito' | 'carta' | 'otro'
    subtipo:         subtipo || '',
    folio:           folio   || '',
    fecha_generacion: hoyISO(),
    fecha_firma:     fecha_firma || '',
    generado_por:    sesionActiva?.usuario || 'admin',
    descripcion:     descripcion || '',
    ref_id:          ref_id || '',
  };
  carpeta.push(doc);
  guardarCarpeta();
  return doc;
}

/* ✅ BL-062 punto 2 — migración retroactiva: documentos de Carpeta Laboral
   guardados ANTES de que existiera el campo empresa_propia_id quedan sin
   etiqueta. Se les asigna la empresa ACTUAL del trabajador como mejor
   aproximación disponible (si cambió de empresa después de esos
   documentos, quedará etiquetado con la empresa nueva, no la de aquel
   momento — no hay forma de recuperar el dato real). Idempotente: solo
   toca documentos que todavía no tienen el campo, así que es seguro
   llamarla siempre al cargar (mismo patrón que _migrarNumerosContratoRetroactivo). */
function _migrarEmpresaCarpetaRetroactivo(){
  const pendientes = carpeta.filter(d => !d.empresa_propia_id);
  if(!pendientes.length) return;
  let cambios = false;
  pendientes.forEach(d => {
    const t = trabajadores.find(x => x.rut === d.trabajador_rut || (d.trabajador_id && x.id === d.trabajador_id));
    if(t?.empresa_propia_id){ d.empresa_propia_id = t.empresa_propia_id; cambios = true; }
  });
  if(cambios) guardarCarpeta();
}

/* ✅ Paso 5 — migración retroactiva de la Carpeta (idempotente):
   (a) documentos sin trabajador_id (liquidaciones, novedades, finiquitos
       guardados antes) → se les asigna el ID desde el RUT, para que se
       vean en la Carpeta del trabajador;
   (b) liquidaciones duplicadas por recalcular otro día → se deja una por
       trabajador y período (la generada más recientemente). */
function _migrarCarpetaIDsRetroactivo(){
  let cambios = false;
  carpeta.forEach(d => {
    if(!d.trabajador_id && d.trabajador_rut){
      const t = trabajadores.find(x => x.rut === d.trabajador_rut);
      if(t){ d.trabajador_id = t.id; cambios = true; }
    }
  });
  const ultima = {};
  carpeta.forEach((d, i) => {
    if(d.tipo !== 'liquidacion') return;
    const k = (d.trabajador_id || d.trabajador_rut) + '|' + d.subtipo;
    const prev = ultima[k];
    if(prev === undefined || (d.fecha_generacion || '') >= (carpeta[prev].fecha_generacion || '')) ultima[k] = i;
  });
  const antes = carpeta.length;
  carpeta = carpeta.filter((d, i) => d.tipo !== 'liquidacion' || ultima[(d.trabajador_id || d.trabajador_rut) + '|' + d.subtipo] === i);
  if(carpeta.length !== antes) cambios = true;
  if(cambios) guardarCarpeta();
}

function cargarLocal(){
  try{trabajadores=Datos.leer(LOCAL_T, null)||[];}catch{trabajadores=[];}
  try{empresas=Datos.leer(LOCAL_E, null)||[];}catch{empresas=[];}
  try{empresas_propias=Datos.leer(LOCAL_EP, null)||[];}catch{empresas_propias=[];}
  try{carpeta=Datos.leer(LOCAL_CARPETA, null)||[];}catch{carpeta=[];}
}

/* ✅ dic 2026 — Nombre único de cada AFP en todo el sistema. Antes la
   ficha y la Ficha de Ingreso ofrecían "Uno AFP" y el resto usaba "Uno":
   el LRE no la reconocía (código 0) y el Libro la partía en dos filas.
   Acepta "Uno AFP", "AFP Uno", "UNO", "PlanVital", etc. */
const AFP_NOMBRES = { capital:'Capital', cuprum:'Cuprum', habitat:'Habitat', planvital:'Planvital', provida:'Provida', modelo:'Modelo', uno:'Uno' };
function nombreAfp(valor){
  const s = String(valor || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  if(!s) return '';
  if(/no cotiza|sin afp/.test(s)) return 'No cotiza';
  const k = Object.keys(AFP_NOMBRES).find(k => s.replace(/\s/g, '').includes(k));
  return k ? AFP_NOMBRES[k] : String(valor).trim();
}

/* ✅ dic 2026 — Parte del nombre de archivo que identifica a la empresa:
   "Servicios_Agricolas_Valle_Sur_76845210-5". Sin empresa: "todas_las_empresas". */
function nombreArchivoEmpresa(empId){
  const e = (typeof empresas_propias !== 'undefined' ? empresas_propias : []).find(x => x.id === empId);
  if(!e) return 'todas_las_empresas';
  const nom = String(e.nombre || e.razon_social || 'empresa')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(spa|ltda|limitada|s\.?\s?a\.?|eirl|e\.i\.r\.l\.?)\b\.?/gi, '')
    .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'empresa';
  const rut = String(e.rut || '').replace(/\./g, '');
  return rut ? `${nom}_${rut}` : nom;
}
function datosEmpresaExcel(empId, periodo){
  const e = (typeof empresas_propias !== 'undefined' ? empresas_propias : []).find(x => x.id === empId) || {};
  return { 'Empresa': e.razon_social || e.nombre || 'Todas las empresas', 'RUT empresa': e.rut || '', 'Período': periodo };
}

/* ✅ dic 2026 — horas semanales siempre como número (había "42" y 42) */
function _migrarHorasNumero(){
  try{
    const cs = Datos.leer('agro_contratos', []) || [];
    let cambio = false;
    cs.forEach(c => { if(typeof c.horas_semanales === 'string'){ const n = Number(String(c.horas_semanales).replace(',', '.')); c.horas_semanales = isFinite(n) && n ? n : null; cambio = true; } });
    cs.forEach(c => { if(typeof c.sueldo_monto === 'string'){ const n = Number(String(c.sueldo_monto).replace(/[.\s$]/g, '')); c.sueldo_monto = isFinite(n) && n ? n : null; cambio = true; } });
    if(cambio){ Datos.guardar('agro_contratos', cs); if(typeof contratos !== 'undefined' && Array.isArray(contratos)) contratos.forEach(c => { if(typeof c.horas_semanales === 'string') c.horas_semanales = Number(c.horas_semanales) || null; if(typeof c.sueldo_monto === 'string') c.sueldo_monto = Number(String(c.sueldo_monto).replace(/[.\s$]/g, '')) || null; }); }
  }catch(e){}
}

/* ✅ dic 2026 — contratos pactados exactamente al ingreso mínimo de su
   inicio quedan como "sueldo mínimo legal" (se reajustan solos con los
   indicadores de cada mes). Se evalúa una sola vez por contrato. */
function _migrarSueldoMinimo(){
  try{
    const inds = Datos.leer('agro_indicadores', []) || [];
    if(!inds.some(i => i.renta_minima)) return;
    const cs = Datos.leer('agro_contratos', []) || [];
    let cambio = false;
    cs.forEach(c => {
      if(c.sueldo_minimo_legal !== undefined) return;
      const per = (c.fecha_inicio || c.fecha_firma || '').slice(0, 7);
      const ind = per && [...inds].filter(i => i.periodo <= per && i.renta_minima).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
      if(!ind){ c.sueldo_minimo_legal = false; cambio = true; return; }
      const ref = typeof _jornadaMaximaLegal === 'function' ? _jornadaMaximaLegal(per) : 42;
      const hs = parseFloat(c.horas_semanales) || ref;
      const min = Math.round(ind.renta_minima * Math.min(hs, ref) / ref);
      c.sueldo_minimo_legal = c.tipo_remuneracion !== 'diaria' && Math.abs((parseFloat(c.sueldo_monto) || 0) - min) <= 1;
      if(c.sueldo_minimo_legal) c.sueldo_minimo_auto = true;
      cambio = true;
    });
    if(cambio){
      Datos.guardar('agro_contratos', cs);
      if(typeof contratos !== 'undefined' && Array.isArray(contratos)) contratos.forEach(c => { const n = cs.find(x => x.id === c.id); if(n){ c.sueldo_minimo_legal = n.sueldo_minimo_legal; if(n.sueldo_minimo_auto) c.sueldo_minimo_auto = true; } });
    }
  }catch(e){}
}

function migrarIDs(){
  _migrarHorasNumero();
  _migrarSueldoMinimo();
  // Asignar id a empresas que no lo tienen (datos legacy)
  let cambios = false;
  // ✅ dic 2026 — AFP con el nombre único ("Uno AFP" → "Uno")
  trabajadores.forEach(t => {
    if(t.afiliacion_afp){ const n = nombreAfp(t.afiliacion_afp); if(n !== t.afiliacion_afp){ t.afiliacion_afp = n; cambios = true; } }
  });
  empresas.forEach(e => {
    // ✅ Punto 6 del reporte de Contratos — el catálogo de regiones ya
    // tiene el nombre oficial completo desde el cierre de Empresas; esto
    // corrige el dato VIEJO que haya quedado guardado con el nombre
    // truncado de antes. Solo se verificó la VI Región hasta ahora — si
    // aparece otro caso truncado, agregar acá mismo.
    if(e.region === 'VI Región del Libertador'){
      e.region = "VI Región del Libertador General Bernardo O'Higgins";
      cambios = true;
    }
    if(!e.id){ e.id = crypto.randomUUID(); cambios = true; }
  });
  trabajadores.forEach(t => {
    if(!t.mandante_id && (t.empresa_rut || t.empresa)){
      // Buscar el id del mandante por rut
      const m = empresas.find(x => x.rut === (t.empresa_rut||t.empresa));
      t.mandante_id = m?.id || t.empresa_rut || t.empresa;
      cambios = true;
    }
  });
  if(cambios) guardarLocal();
}

async function cargarDatos(){
  if(!supabaseClient){cargarLocal();poblarSelects();return;}
  try{
    const[rt,re]=await Promise.all([supabaseClient.from('trabajadores').select('*'),supabaseClient.from('empresas').select('*')]);
    if(!rt.error)trabajadores=rt.data||[];
    if(!re.error)empresas=re.data||[];
    guardarLocal(); poblarSelects();
  }catch{cargarLocal();poblarSelects();}
}

function poblarSelects(){
  // Selects de mandantes (antes "contratistas")
  // ✅ Bypass de Mandante: m-empresa (Registro Personal individual) y
  // lote-mandante (carga masiva de Registro Personal) ya no existen —
  // el Mandante se elige en Contratos. cp-mandante es del Contrato
  // Individual. El de Contrato Masivo (masivo-mandante) tampoco existe
  // más como select fijo (Punto 13 del reporte de Contratos) — ahora
  // se arma dinámicamente por bloque dentro de abrirConfigGrupoMasivo(),
  // que ya rellena sus opciones directo desde `empresas` al crear el HTML.
  const ids=['cp-mandante','filtro-empresa','filtro-empresa-ext','asist-empresa','qr-filtro-empresa'];
  ids.forEach(id=>{
    const el=document.getElementById(id); if(!el)return;
    const val=el.value;
    const isFilter=(id!=='cp-mandante');
    el.innerHTML=(isFilter
      ?'<option value="">Todos los mandantes</option>'
      :'<option value="">— Seleccionar mandante —</option>'
    )+empresas.map(e=>`<option value="${e.id||e.rut}">${e.nombre}</option>`).join('');
    if(val)el.value=val;
  });

  const bMan=document.getElementById('badge-mandantes-tab'); if(bMan) bMan.textContent=empresas.length;
  const bMis=document.getElementById('badge-mis-empresas'); if(bMis) bMis.textContent=empresas_propias.length;
  poblarSelectsEmpresaPropia();
  // ✅ Se sacó el llenado de 'liq-sel-trabajador' — ese selector ya no
  // existe, reemplazado por la tabla-reporte con checkboxes de la
  // pestaña "Generar Liquidaciones" (ver liquidaciones.js).
}

function actualizarUI(){
  const n=cfg.admin_nombre||'Administrador';
  document.getElementById('sb-nombre').textContent=n;
  document.getElementById('sb-av').textContent=n.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase();
}


/* ════════════════════════════════════════════════════════
   ✅ Paso E3 (18-12-2026) — RUT → ID en los registros del trabajador
   Novedades, bonos, descuentos, horas extra, ajustes, liquidaciones,
   finiquitos y asistencia guardaban solo el RUT. Ahora cada registro
   lleva también trabajador_id (el que usará Supabase), y:
   1. _completarTrabajadorId(): completa el id en los registros que no lo
      tienen (al abrir el sistema y al guardar). Automático y repetible.
   2. _propagarCambioRut(): si se corrige el RUT de una ficha, se actualiza
      en todos sus registros (antes quedaban "huérfanos" con el RUT viejo).
   Las búsquedas por RUT siguen funcionando igual (el RUT es único por
   empresa); el id asegura la relación al migrar.
   ════════════════════════════════════════════════════════ */
function _idPorRut(rut){
  if(!rut) return '';
  const n = String(rut).replace(/[^0-9kK]/g,'').toUpperCase();
  const t = (trabajadores || []).find(x => String(x.rut||'').replace(/[^0-9kK]/g,'').toUpperCase() === n);
  return t?.id || '';
}
/* Completa trabajador_id en una lista; devuelve true si cambió algo. */
function _completarTrabajadorId(lista, campoRut = 'trabajador_rut'){
  let cambio = false;
  (lista || []).forEach(r => {
    if(r && !r.trabajador_id){ const id = _idPorRut(r[campoRut]); if(id){ r.trabajador_id = id; cambio = true; } }
  });
  return cambio;
}
const _REGISTROS_POR_TRABAJADOR = [
  // [clave, campo del RUT]
  ['agro_novedades','trabajador_rut'], ['agro_haberes_variables','trabajador_rut'], ['agro_descuentos','trabajador_rut'],
  ['agro_jornada_especial','trabajador_rut'], ['agro_ajustes','trabajador_rut'], ['agro_liquidaciones','rut'],
  ['agro_finiquitos','rut'], ['agro_asist_anuladas','rut'], ['credenciales_qr','rut'],
];
function _migrarTrabajadorIdRegistros(){
  _REGISTROS_POR_TRABAJADOR.forEach(([clave, campo]) => {
    const lista = Datos.leer(clave, null);
    if(Array.isArray(lista) && _completarTrabajadorId(lista, campo)) Datos.guardar(clave, lista);
  });
  Datos.claves('asistencia_').forEach(clave => {
    const data = Datos.leer(clave, null);
    if(Array.isArray(data) && _completarTrabajadorId(data, 'rut')) Datos.guardar(clave, data);
  });
}

/* Corrige el RUT en todos los registros del trabajador (por id, o por el
   RUT anterior en los que aún no tienen id). Recarga las listas en memoria. */
function _propagarCambioRut(trabajadorId, rutAnterior, rutNuevo){
  if(!rutAnterior || !rutNuevo || rutAnterior === rutNuevo) return 0;
  const n = v => String(v||'').replace(/[^0-9kK]/g,'').toUpperCase();
  let total = 0;
  const corregir = (lista, campo) => {
    let c = 0;
    (lista || []).forEach(r => {
      if(r && (r.trabajador_id === trabajadorId || (!r.trabajador_id && n(r[campo]) === n(rutAnterior)))){
        if(r[campo] !== rutNuevo){ r[campo] = rutNuevo; c++; }
        if(!r.trabajador_id) r.trabajador_id = trabajadorId;
      }
    });
    return c;
  };
  [..._REGISTROS_POR_TRABAJADOR, ['agro_contratos','trabajador_rut'], ['agro_anexos','trabajador_rut'], ['agro_carpeta','trabajador_rut']]
    .forEach(([clave, campo]) => {
      const lista = Datos.leer(clave, null);
      if(Array.isArray(lista)){ const c = corregir(lista, campo); if(c){ Datos.guardar(clave, lista); total += c; } }
    });
  Datos.claves('asistencia_').forEach(clave => {
    const data = Datos.leer(clave, null);
    if(Array.isArray(data)){ const c = corregir(data, 'rut'); if(c){ Datos.guardar(clave, data); total += c; } }
  });
  const vx = Datos.leer('agro_vacaciones_extra', null);
  if(vx && vx[rutAnterior] && !vx[rutNuevo]){ vx[rutNuevo] = vx[rutAnterior]; delete vx[rutAnterior]; Datos.guardar('agro_vacaciones_extra', vx); total++; }
  // recargar lo que está en memoria
  ['cargarContratos','cargarGestionLaboral','cargarLiquidaciones','cargarAjustes','cargarFiniquitos','cargarVacacionesExtra']
    .forEach(f => { try{ if(typeof window[f] === 'function') window[f](); }catch(e){} });
  try{ carpeta = Datos.leer(LOCAL_CARPETA, null) || []; }catch(e){}
  return total;
}

/* ════════════════════════════════════════════════════════
   ✅ 20-12-2026 — FORMATO AUTOMÁTICO DE TEXTOS
   Campos marcados con data-fmt en el HTML:
   · comuna → sugerencias al escribir + al salir se corrige a la forma
               oficial ("linares" → "Linares", "curico" → "Curicó");
               si no existe, aviso bajo el campo (no bloquea).
   · ciudad → sugerencias + corrección si coincide con una comuna; sin aviso.
   · nombre → mayúscula inicial por palabra, conectores en minúscula
               ("maría de los ángeles" → "María de los Ángeles").
   · correo → minúsculas.
   Las mismas reglas se aplican al guardar y al subir el Excel.
   ════════════════════════════════════════════════════════ */
const _CONECTORES_NOMBRE = ['de','del','la','las','los','y','e','da','van','von','di'];
function formatoNombrePropio(txt){
  const s = String(txt || '').trim().replace(/\s+/g, ' ');
  if(!s) return '';
  return s.toLocaleLowerCase('es-CL').split(' ').map((w, i) =>
    (i > 0 && _CONECTORES_NOMBRE.includes(w)) ? w
      : w.split('-').map(p => p.charAt(0).toLocaleUpperCase('es-CL') + p.slice(1)).join('-')
  ).join(' ').replace(/\b(O|D)'(\w)/g, (m, a, b) => a + "'" + b.toUpperCase());
}
function formatoCorreo(txt){ return String(txt || '').trim().replace(/\s+/g, '').toLowerCase(); }

function _normTextoComuna(t){
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-zñ0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
/* Devuelve el nombre oficial de la comuna, o null si no la reconoce. */
function comunaOficial(txt){
  if(typeof LRE_COMUNAS === 'undefined') return null;
  const n = _normTextoComuna(txt);
  if(!n) return null;
  const hit = LRE_COMUNAS.find(([, c]) => _normTextoComuna(c) === n);
  return hit ? hit[1] : null;
}
/* ✅ dic 2026 — domicilio en partes (dirección, número, comuna) y su texto completo */
function armarDomicilio(calle, numero, comuna){
  const c = String(calle || '').trim(), n = String(numero || '').trim(), co = String(comuna || '').trim();
  return [[c, n].filter(Boolean).join(' '), co].filter(Boolean).join(', ');
}
function separarDomicilio(texto){
  let t = String(texto || '').trim().replace(/\s+/g, ' ');
  const r = { calle: '', numero: '', comuna: '' };
  if(!t) return r;
  const i = t.lastIndexOf(',');
  if(i > 0){
    const of = typeof comunaOficial === 'function' ? comunaOficial(t.slice(i + 1).trim()) : null;
    if(of){ r.comuna = of; t = t.slice(0, i).trim(); }
  }
  const m = t.match(/^(.*?)[\s,]+(?:n[°º]?\s*)?(\d+[a-zA-Z]?|s\/n)$/i);
  if(m && m[1]){ r.calle = m[1].replace(/,$/, '').trim(); r.numero = m[2]; }
  else r.calle = t;
  return r;
}
function partesDomicilio(t){
  if(t && (t.domicilio_calle || t.domicilio_numero || t.domicilio_comuna))
    return { calle: t.domicilio_calle || '', numero: t.domicilio_numero || '', comuna: t.domicilio_comuna || '' };
  return separarDomicilio(t?.domicilio);
}

/* ✅ dic 2026 — los campos de fecha aceptaban años de 6 dígitos (202622):
   se fija un tope a todos, también a los que se crean después. */
function _topeAnioFechas(raiz){
  (raiz || document).querySelectorAll?.('input[type="date"]:not([max])').forEach(i => i.setAttribute('max', '9999-12-31'));
  (raiz || document).querySelectorAll?.('input[type="month"]:not([max])').forEach(i => i.setAttribute('max', '9999-12'));
}
if(typeof document !== 'undefined'){
  const _iniTope = () => {
    _topeAnioFechas(document);
    try{ new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if(n.nodeType === 1){ if(n.matches?.('input[type="date"]:not([max])')) n.setAttribute('max', '9999-12-31'); _topeAnioFechas(n); } }))).observe(document.body, { childList: true, subtree: true }); }catch(e){}
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniTope); else _iniTope();
}

function _datalistComunas(){
  let dl = document.getElementById('dl-comunas');
  if(!dl && typeof LRE_COMUNAS !== 'undefined'){
    dl = document.createElement('datalist');
    dl.id = 'dl-comunas';
    dl.innerHTML = LRE_COMUNAS.map(([, c]) => c).sort((a,b) => a.localeCompare(b, 'es')).map(c => `<option value="${c.replace(/"/g,'&quot;')}">`).join('');
    document.body.appendChild(dl);
  }
  return dl;
}
function _avisoComuna(input, mostrar){
  let av = input.parentElement?.querySelector(':scope > .fmt-aviso');
  if(!mostrar){ if(av) av.remove(); return; }
  if(!av){
    av = document.createElement('div');
    av.className = 'fmt-aviso';
    input.insertAdjacentElement('afterend', av);
  }
  av.textContent = 'No reconozco esta comuna; revisa cómo está escrita.';
}
/* ✅ 20-12-2026 — Región según la comuna. El código oficial de la comuna
   (LRE) trae la región en sus primeros dígitos: 7401 Linares → 7 → "VII ...". */
const _ROMANOS_REGION = ['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI'];
function regionDeComuna(txt){
  if(typeof LRE_COMUNAS === 'undefined') return null;
  const n = _normTextoComuna(txt);
  const hit = n && LRE_COMUNAS.find(([, c]) => _normTextoComuna(c) === n);
  return hit ? _ROMANOS_REGION[Math.floor(hit[0] / 1000)] || null : null;
}
function _ponerRegionDeComuna(input){
  const sel = input?.dataset?.region && document.getElementById(input.dataset.region);
  const rom = sel && regionDeComuna(input.value);
  if(!rom) return;
  const op = [...sel.options].find(o => o.text.startsWith(rom + ' '));
  if(op && sel.value !== op.value){ sel.value = op.value; sel.dispatchEvent(new Event('change', { bubbles:true })); }
}
document.addEventListener('input', e => { if(e.target?.dataset?.fmt === 'comuna') _ponerRegionDeComuna(e.target); });

/* Aplica el formato a un campo. Devuelve true si cambió el valor. */
function formatearCampoTexto(input){
  const tipo = input?.dataset?.fmt;
  if(!tipo || input.readOnly) return false;
  const antes = input.value;
  let v = antes;
  if(tipo === 'nombre') v = formatoNombrePropio(antes);
  else if(tipo === 'correo') v = formatoCorreo(antes);
  else if(tipo === 'comuna' || tipo === 'ciudad'){
    v = antes.trim().replace(/\s+/g, ' ');
    const of = comunaOficial(v);
    if(of) v = of;
    if(tipo === 'comuna') _avisoComuna(input, !!v && !of);
    if(tipo === 'comuna' && of){ input.value = v; _ponerRegionDeComuna(input); }
  }
  if(v !== antes){
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles:true }));
    return true;
  }
  return false;
}
document.addEventListener('focusin', e => {
  const el = e.target;
  if(el?.dataset?.fmt === 'comuna' || el?.dataset?.fmt === 'ciudad'){
    if(_datalistComunas()) el.setAttribute('list', 'dl-comunas');
  }
});
document.addEventListener('focusout', e => { if(e.target?.dataset?.fmt) formatearCampoTexto(e.target); });

/* ════════════════════════════════════════════════════════
   ✅ 20-12-2026 — REGLAS DE NOMBRES Y PLAN ISAPRE
   Las usan la ficha, el formulario QR y la carga por Excel.
   ════════════════════════════════════════════════════════ */
/* Solo letras (con tildes, ñ, ü…), espacios, guion y apóstrofo. */
function nombreConCaracteresInvalidos(txt){
  return !!String(txt || '').trim() && !/^[\p{L}\p{M}' -]+$/u.test(String(txt).trim());
}
/* Conectores de apellidos compuestos: De la Fuente, San Martín, Del Río… */
const _CONECTORES_APELLIDO = ['de','del','la','las','los','san','santa','da','das','do','dos','van','von','di','mc','y','e'];
/* true si el campo de apellido parece traer DOS apellidos ("Pérez Soto"). */
function pareceDosApellidos(txt){
  const p = String(txt || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(p.length < 2 || String(txt).includes('-')) return false;
  return !p.some(w => _CONECTORES_APELLIDO.includes(w));
}
/* Plan Isapre en UF: "35" → 3.5 · "225" → 2.25 · "3,5" / "3.5" → 3.5 · "12" → 12.
   Si viene solo con números y pasa de 20 UF (plan muy raro), se corre la coma. */
function ordenarPlanUF(v){
  if(v === null || v === undefined || v === '') return null;
  if(typeof v === 'number') v = String(v);
  let t = String(v).trim().replace(/\s|UF/gi, '');
  if(!t) return null;
  if(/^\d+$/.test(t)){
    let L = t.length;
    while(L > 1 && parseFloat(t.slice(0, L) + '.' + t.slice(L)) > 20) L--;
    t = t.slice(0, L) + '.' + t.slice(L);
  } else t = t.replace(',', '.');
  const n = parseFloat(t);
  return isNaN(n) || n <= 0 ? null : Math.round(n * 1000) / 1000;
}
function _ufReferencia(){
  if(typeof indicadores === 'undefined' || !indicadores.length) return null;
  const ult = [...indicadores].filter(i => i.uf).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
  return ult ? { uf: ult.uf, periodo: ult.periodo } : null;
}
/* Avisos bajo los campos de nombre de la ficha (no bloquean, salvo caracteres). */
function _avisoCampo(input, html, tipo){
  let av = input.parentElement?.querySelector(':scope > .fmt-aviso');
  if(!html){ if(av) av.remove(); return; }
  if(!av){ av = document.createElement('div'); av.className = 'fmt-aviso'; input.insertAdjacentElement('afterend', av); }
  av.classList.toggle('fmt-aviso-error', tipo === 'error');
  av.classList.toggle('info', tipo === 'info');
  if(av.dataset.html !== html){ av.dataset.html = html; av.innerHTML = html; }  // no re-dibujar: si no, se pierde el clic en "Separar"
}
function revisarCamposNombreFicha(){
  const nom = document.getElementById('m-nombres'), pat = document.getElementById('m-ap-paterno'), mat = document.getElementById('m-ap-materno');
  const malos = 'Solo letras: sin números ni símbolos.';
  if(nom){
    const palabras = nom.value.trim().split(/\s+/).filter(Boolean).length;
    _avisoCampo(nom, nombreConCaracteresInvalidos(nom.value) ? malos
      : palabras >= 4 ? '¿Escribiste también los apellidos? Van en sus propios campos.' : '', nombreConCaracteresInvalidos(nom.value) ? 'error' : '');
  }
  if(pat){
    const dos = pareceDosApellidos(pat.value);
    _avisoCampo(pat, nombreConCaracteresInvalidos(pat.value) ? malos
      : dos ? `¿Escribiste los dos apellidos aquí? El materno va en su campo.${mat && !mat.value.trim() ? ' <button type="button" class="btn btn-secondary btn-sm" style="margin-left:6px;padding:2px 10px;" onclick="separarApellidosFicha()">Separar</button>' : ''}` : '',
      nombreConCaracteresInvalidos(pat.value) ? 'error' : '');
  }
  if(mat){
    _avisoCampo(mat, nombreConCaracteresInvalidos(mat.value) ? malos
      : pareceDosApellidos(mat.value) ? '¿Escribiste dos apellidos aquí? Revisa que sea solo el materno.' : '', nombreConCaracteresInvalidos(mat.value) ? 'error' : '');
  }
}
/* "Pérez Soto" en el paterno → paterno "Pérez", materno "Soto". */
function separarApellidosFicha(){
  const pat = document.getElementById('m-ap-paterno'), mat = document.getElementById('m-ap-materno');
  if(!pat || !mat) return;
  const p = pat.value.trim().split(/\s+/);
  if(p.length < 2) return;
  pat.value = p[0]; mat.value = p.slice(1).join(' ');
  if(typeof _componerNombreFicha === 'function') _componerNombreFicha();
  revisarCamposNombreFicha();
}
/* Plan pactado en la ficha: coma automática y equivalente en pesos. */
function revisarPlanFicha(){
  const el = document.getElementById('m-plan-isapre');
  if(!el) return;
  const n = ordenarPlanUF(el.value);
  if(el.value.trim() && n !== null) el.value = String(n).replace('.', ',');
  const ref = _ufReferencia();
  _avisoCampo(el, !el.value.trim() ? ''
    : n === null ? 'Escribe el plan en UF, por ejemplo 3,5.'
    : ref ? `${String(n).replace('.', ',')} UF ≈ $${Math.round(n * ref.uf).toLocaleString('es-CL')} (UF de ${getNombreMes ? getNombreMes(ref.periodo) : ref.periodo})` : '',
    n === null ? 'error' : 'info');
}
document.addEventListener('focusout', e => {
  const id = e.target?.id;
  if(id === 'm-nombres' || id === 'm-ap-paterno' || id === 'm-ap-materno') setTimeout(revisarCamposNombreFicha, 0);
  if(id === 'm-plan-isapre') revisarPlanFicha();
});
