/* ════════════════════════════════════════════════════════
   VACACIONES.JS — Feriado legal y proporcional
   Base legal:
   · Art. 67 CT — 15 días hábiles de feriado por año de servicio
   · Art. 73 CT — feriado proporcional al término del contrato
   · Se excluyen del cómputo sábado, domingo y festivos (se
     usa el estándar de 1,25 días hábiles devengados por mes)
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

const LOCAL_VAC_EXTRA = 'agro_vacaciones_extra'; // ajustes manuales (feriado progresivo Art. 68, saldos migrados)
let vacaciones_extra = {};

const DIAS_FERIADO_ANUAL = 15;
const DIAS_FERIADO_MES   = DIAS_FERIADO_ANUAL / 12; // 1,25 días hábiles devengados por mes de servicio

/* ── CARGA / GUARDADO ───────────────────────────────────── */
function cargarVacacionesExtra(){
  try{ vacaciones_extra = Datos.leer(LOCAL_VAC_EXTRA, null) || {}; }
  catch{ vacaciones_extra = {}; }
}
function guardarVacacionesExtra(){
  Datos.guardar(LOCAL_VAC_EXTRA, vacaciones_extra);
}

/* ── INIT ───────────────────────────────────────────────── */
function initVacaciones(){
  cargarGestionLaboral();
  cargarVacacionesExtra();

  const sel = document.getElementById('vac-empresa-selector');
  if(sel) _poblarFiltroEmpresaVacaciones();

  renderVacaciones();
}

function _poblarFiltroEmpresaVacaciones(){
  const sel = document.getElementById('vac-empresa-selector');
  if(!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">Todas las empresas</option>'
    + (empresas_propias||[]).map(e => `<option value="${e.id}">${e.nombre||e.razon_social}</option>`).join('');
  if(val) sel.value = val;
}

/* ════════════════════════════════════════════════════════
   MOTOR DE CÁLCULO — reutilizable por finiquitos.js
   ════════════════════════════════════════════════════════ */

/* Antigüedad completa en meses entre dos fechas */
function _mesesCompletos(fechaInicio, fechaCorte){
  const ini = fechaLocal(fechaInicio);
  const fin = fechaLocal(fechaCorte);
  let meses = (fin.getFullYear() - ini.getFullYear()) * 12 + (fin.getMonth() - ini.getMonth());
  if(fin.getDate() < ini.getDate()) meses--;
  return Math.max(0, meses);
}

/* ✅ V1 — Antigüedad para el feriado: meses completos + días de la
   fracción del mes en curso (Art. 73 CT: el feriado proporcional incluye
   "la fracción de días del mes"). La fecha de corte cuenta como día
   trabajado (ingreso 01-01, corte 31-01 = 1 mes completo). Aritmética
   UTC sobre el texto ISO (sin riesgo de zona horaria). No reemplaza a
   _mesesCompletos, que sigue usando finiquitos.js (se revisa en esa
   auditoría). */
function _antiguedadFeriado(fechaInicio, fechaCorte){
  const p = f => { const [a,m,d] = f.slice(0,10).split('-').map(Number); return {a,m,d}; };
  const utc = (a,m,d) => Date.UTC(a, m-1, d);
  const ini = p(fechaInicio), fin = p(fechaCorte);
  const finExcl = utc(fin.a, fin.m, fin.d) + 86400000; // día siguiente al corte
  if(finExcl <= utc(ini.a, ini.m, ini.d)) return { meses:0, dias:0 };
  // Inicio del mes N° m+1 de servicio. Si el día no existe en ese mes
  // (ingreso un 31 → febrero), el mes cumple el último día del mes y el
  // siguiente parte el día 1 (ingreso 31-01 → 1 mes completo al 28-02).
  const aniv = m => {
    const tot = (ini.m - 1) + m, a = ini.a + Math.floor(tot/12), mes = tot % 12 + 1;
    const ult = new Date(Date.UTC(a, mes, 0)).getUTCDate();
    return ini.d <= ult ? utc(a, mes, ini.d) : utc(a, mes, ult) + 86400000;
  };
  let meses = 0;
  while(aniv(meses+1) <= finExcl) meses++;
  const dias = Math.round((finExcl - aniv(meses)) / 86400000);
  return { meses, dias };
}

/* ✅ V3 + V6 — Contrato que rige el feriado a la fecha de corte: el más
   reciente que ya había empezado (por ID del trabajador o RUT). Un
   contrato nuevo implica un finiquito previo, así que cada contrato
   parte de cero; una prórroga por anexo no cambia el contrato ni su
   fecha de inicio, así que no reinicia el saldo. */
function _contratoFeriado(rut, corte){
  const tid = trabajadores.find(t => t.rut === rut)?.id;
  const lista = (contratos||[]).filter(c =>
    c.trabajador_rut === rut || (typeof _mismoTrabajador === 'function' ? _mismoTrabajador(c.trabajador_id, tid) : (tid && c.trabajador_id === tid)));
  const iniciados = lista.filter(c => (c.fecha_inicio||'') <= corte)
    .sort((a,b) => (b.fecha_inicio||'').localeCompare(a.fecha_inicio||''));
  return iniciados[0] || null;
}

/* ✅ V4 — Promedio de remuneraciones variables para el feriado (Art. 71
   CT): "promedio de lo ganado en los últimos tres meses calendario
   trabajados". Se usan los meses calendario ANTERIORES al de la fecha de
   corte, dentro del contrato vigente, saltando los meses con licencia
   médica o permiso sin goce (contrato suspendido — Dictamen DT 2921/55;
   los meses con faltas injustificadas sí cuentan). Se buscan hasta 12
   meses atrás para encontrar 3; si hay menos, se promedian los que hay.
   Entran los haberes imponibles (bonos de producción, tratos, asistencia,
   etc.). No entran colación, movilización ni viático (no son
   remuneración) ni las horas extra (Art. 71 no las menciona).
   El primer mes del contrato, si empezó después del día 1, se lleva a 30
   días (lo ganado por día × 30) para no castigar el promedio. Si no hay
   ningún mes anterior (contrato que empezó este mes), se usa lo ganado en
   el mes en curso hasta la fecha de corte, llevado a 30 días. */
function _promedioVariablesArt71(rut, corte, inicioContrato, opciones = {}){
  const habs = (typeof haberes_variables !== 'undefined' ? haberes_variables : []) || [];
  const novs = (novedades||[]).filter(n => n.trabajador_rut === rut && n.aprobado !== false &&
    (n.tipo === 'licencia_medica' || n.tipo === 'permiso_sin_goce'));
  const ini = (inicioContrato||'').slice(0,10);
  const diasEntre = (a,b) => Math.round((Date.UTC(+b.slice(0,4), +b.slice(5,7)-1, +b.slice(8,10)) -
                                         Date.UTC(+a.slice(0,4), +a.slice(5,7)-1, +a.slice(8,10))) / 86400000) + 1;
  const ganadoMes = (per, hasta) => {
    const lista = habs.filter(h => h.trabajador_rut === rut && h.periodo === per && (!hasta || !h.fecha || h.fecha <= hasta));
    const imp = typeof _clasificarHaberes === 'function'
      ? _clasificarHaberes(lista).imponibles_total
      : lista.reduce((s,h) => s + (parseFloat(h.monto)||0), 0);
    // ✅ Art. 172 (finiquito): también colación y movilización mensuales
    // (Dictamen DT 4466/308; Corte Suprema, unificación Rol 32.609-2014).
    const extra = (opciones.incluirAsignaciones || []).length
      ? lista.filter(h => opciones.incluirAsignaciones.some(t => (h.tipo||'').toLowerCase().includes(t)))
             .reduce((s,h) => s + (parseFloat(h.monto)||0), 0)
      : 0;
    return imp + extra;
  };
  const meses = [];
  let [a, m] = corte.slice(0,7).split('-').map(Number);
  for(let i = 0; i < 12 && meses.length < 3; i++){
    m--; if(m === 0){ m = 12; a--; }
    const per = `${a}-${String(m).padStart(2,'0')}`;
    const primero = `${per}-01`;
    const ultimo  = `${per}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2,'0')}`;
    if(ini && ultimo < ini) break;                  // mes anterior al contrato vigente
    if(novs.some(n => n.fecha_inicio <= ultimo && (n.fecha_fin||n.fecha_inicio) >= primero)) continue; // suspendido
    let monto = ganadoMes(per);
    if(ini && ini > primero){                       // primer mes incompleto → llevar a 30 días
      const d = diasEntre(ini, ultimo);
      if(d > 0 && d < DIVISOR_MES) monto = monto * DIVISOR_MES / d;
    }
    meses.push({ periodo: per, monto: Math.round(monto) });
  }
  if(!meses.length){
    const per = corte.slice(0,7);
    const desde = ini && ini > `${per}-01` ? ini : `${per}-01`;
    const d = diasEntre(desde, corte.slice(0,10));
    const monto = ganadoMes(per, corte.slice(0,10));
    if(monto > 0 && d > 0) meses.push({ periodo: per, monto: Math.round(monto * DIVISOR_MES / Math.min(d, DIVISOR_MES)) });
  }
  const promedio = meses.length ? Math.round(meses.reduce((s,x) => s + x.monto, 0) / meses.length) : 0;
  return { promedio, meses };
}

/* ✅ V5 — Días a pagar por el feriado pendiente al término del contrato
   (Art. 73 CT: se compensa "el tiempo que por concepto de feriado le
   habría correspondido"). Se imagina que el trabajador sale de vacaciones
   el día siguiente al término: se cuentan sus días hábiles pendientes
   (lunes a viernes sin feriados) y se suman los sábados, domingos y
   festivos que caen entre medio. Ej.: término jueves, 5 días hábiles →
   vie, sáb, dom, lun, mar, mié, jue = 7 días a pagar. Con 1 día → solo
   el viernes = 1.
   ✅ Fracción de día (auditoría Finiquitos, 29-10-2026): se ubica en el
   día HÁBIL siguiente al último día entero, como en el ejemplo de la
   DT (10,08 días desde el 18-11-2021 llegan "hasta el 02.12.2021"); los
   sábados, domingos y festivos que quedan antes de ese día están dentro
   del período y se suman. Ej.: término lunes, 4,29 días → mar–vie (4),
   sáb y dom (+2), fracción el lunes → 6,29 (antes 4,29). */
/* ✅ dic 2026 — `exacto`: devuelve la fracción sin redondear (para el
   monto del finiquito). Sin él, 2 decimales como antes (pantalla). */
function _diasCorridosFeriado(fechaTermino, diasHabiles, exacto){
  if(!(diasHabiles > 0)) return 0;
  const enteros = Math.floor(diasHabiles + 1e-9);
  const fraccion = exacto ? Math.max(0, diasHabiles - enteros) : +(diasHabiles - enteros).toFixed(2);
  let f = fechaTermino.slice(0,10), corridos = 0, habiles = 0;
  while(habiles < enteros){
    f = _diaSiguienteISO(f);
    corridos++;
    if(_diasHabilesFeriado(f, f) === 1) habiles++;
  }
  if(fraccion > 0){
    // inhábiles entre el último día entero y el día hábil de la fracción
    for(let g = _diaSiguienteISO(f), n = 0; _diasHabilesFeriado(g, g) === 0 && n < 15; g = _diaSiguienteISO(g), n++) corridos++;
  }
  return exacto ? corridos + fraccion : +(corridos + fraccion).toFixed(2);
}

/* Días de feriado progresivo Art. 68 CT — ajuste manual guardado por rut */
function getDiasProgresivoManual(rut){
  return parseFloat(vacaciones_extra[rut]?.dias_progresivo) || 0;
}

function setDiasProgresivoManual(rut, dias){
  vacaciones_extra[rut] = { ...(vacaciones_extra[rut]||{}), dias_progresivo: parseFloat(dias)||0 };
  guardarVacacionesExtra();
}

/* Días de feriado ya tomados (novedades tipo 'vacaciones' aprobadas), opcionalmente hasta una fecha de corte */
/* ✅ Paso 2d (A1) — antes sumaba n.dias, que se guardaba en días
   CORRIDOS (2 semanas = 14) y castigaba el saldo ~40%. Ahora recalcula
   cada registro en días hábiles (lunes a viernes sin feriados, Art. 67 y
   69 CT) a partir de sus fechas — así también se corrigen solas las
   vacaciones registradas antes de este cambio. Comparación de fechas como
   texto ISO (sin Date → sin riesgo de zona horaria). */
/* ✅ V3 — `desde`: inicio del contrato vigente. Las vacaciones tomadas
   en un contrato anterior (ya finiquitado) no se descuentan del nuevo. */
function _diasVacacionesTomados(rut, fechaCorte, desde){
  return (novedades||[])
    .filter(n => n.trabajador_rut === rut && n.tipo === 'vacaciones' && n.aprobado)
    .filter(n => !fechaCorte || n.fecha_inicio <= fechaCorte)
    .filter(n => !desde || n.fecha_inicio >= desde)
    .reduce((s,n) => s + (typeof _diasHabilesFeriado === 'function'
      ? _diasHabilesFeriado(n.fecha_inicio, n.fecha_fin || n.fecha_inicio)
      : (parseInt(n.dias)||0)), 0);
}

/* Cálculo completo del saldo de vacaciones de un trabajador a una fecha de corte (por defecto hoy) */
function calcularSaldoVacaciones(rut, fechaCorte, inicioOverride){ // inicioOverride: inicio del primer contrato si hubo renovación (finiquito)
  const t = trabajadores.find(x => x.rut === rut);
  if(!t) return { error: `Trabajador ${rut} no encontrado` };

  const corte = fechaCorte || hoyISO();
  // ✅ V6 — antes tomaba el contrato MÁS ANTIGUO por RUT (con un
  // contrato anterior ya terminado, la antigüedad partía en ese contrato).
  const contrato = _contratoFeriado(rut, corte);

  const fechaIngreso = inicioOverride || contrato?.fecha_inicio || t.fecha_ingreso;
  if(!fechaIngreso) return { error: `Sin fecha de ingreso para ${rut}` };

  // ✅ V1 — antes solo meses completos (ingreso 02-03 → 0 días al 01-04).
  // Ahora 1,25 por mes completo + 1,25/30 (0,04167) por día de fracción.
  const ant = _antiguedadFeriado(fechaIngreso, corte);
  const meses = ant.meses;
  const dias_devengados_base = +(meses * DIAS_FERIADO_MES + ant.dias * DIAS_FERIADO_MES / DIVISOR_MES).toFixed(2);
  const dias_progresivo      = getDiasProgresivoManual(rut);
  const dias_devengados_total = +(dias_devengados_base + dias_progresivo).toFixed(2);
  const dias_tomados         = _diasVacacionesTomados(rut, corte, fechaIngreso);
  const dias_saldo           = +(dias_devengados_total - dias_tomados).toFixed(2);
  // ✅ dic 2026 — saldo sin redondear: el monto se calcula con él y con
  // el valor día sin redondear (antes 1,04 días × $18.452 → $31 menos
  // para 25 días trabajados). En pantalla se siguen mostrando 2 decimales.
  const dias_saldo_exacto    = meses * DIAS_FERIADO_MES + ant.dias * DIAS_FERIADO_MES / DIVISOR_MES + dias_progresivo - dias_tomados;

  // ✅ V4 — valor día = remuneración íntegra / 30 (Art. 71 CT): sueldo
  // + promedio de las variables de los últimos 3 meses trabajados. Antes
  // era solo el sueldo base (con $200.000 de bono de producción mensual,
  // $20.000 en vez de $26.667).
  const sueldoInfo = _getSueldoBase(rut, corte.slice(0,7));
  // ✅ H7 — sueldo vigente a la fecha de corte
  const sueldo_base = (typeof _sueldoEnFecha === 'function' ? _sueldoEnFecha(rut, corte) : 0) || sueldoInfo?.monto || parseFloat(contrato?.sueldo_monto) || 0;
  const varInfo = _promedioVariablesArt71(rut, corte, fechaIngreso);
  const promedio_variables = varInfo.promedio;
  const remuneracion_integra = sueldo_base + promedio_variables;
  const valor_dia_habil = remuneracion_integra > 0 ? Math.round(remuneracion_integra / DIVISOR_MES) : 0;
  // ✅ V5 — antes se pagaban solo los días hábiles del saldo. Ahora se
  // pagan los días corridos que habría durado ese feriado contado desde
  // el día siguiente a la fecha de corte (en el finiquito, la de término).
  // La provisión de la tabla usa el mismo cálculo: es lo que costaría
  // finiquitar hoy.
  const dias_corridos_pago = dias_saldo > 0 ? _diasCorridosFeriado(corte, dias_saldo) : 0;
  const dias_corridos_exacto = dias_saldo_exacto > 1e-9 ? _diasCorridosFeriado(corte, dias_saldo_exacto, true) : 0;
  const monto_saldo_pendiente = Math.max(0, Math.round(dias_corridos_exacto * remuneracion_integra / DIVISOR_MES));

  return {
    rut, nombre: t.nombre,
    fecha_ingreso: fechaIngreso,
    fecha_corte: corte,
    antiguedad_meses: meses,
    antiguedad_dias_fraccion: ant.dias,
    antiguedad_anios: +(meses/12).toFixed(1),
    dias_devengados_base,
    dias_progresivo,
    dias_devengados_total,
    dias_tomados,
    dias_saldo,
    sueldo_base,
    promedio_variables,
    meses_promedio: varInfo.meses,
    remuneracion_integra,
    valor_dia_habil,
    dias_corridos_pago,
    dias_saldo_exacto,
    dias_corridos_exacto,
    monto_saldo_pendiente,
  };
}

/* Antigüedad legible: en meses si es menor a 1 año (más claro que "0.1
   años" para alguien recién ingresado), en años con 1 decimal desde el
   año 1 en adelante. */
function _fmtAntiguedad(meses){
  if(meses < 12) return `${meses} mes${meses===1?'':'es'}`;
  return `${(meses/12).toFixed(1)} años`;
}

/* ════════════════════════════════════════════════════════
   RENDER PRINCIPAL — tabla de saldos
   ════════════════════════════════════════════════════════ */
/* ✅ Módulo propio (dic 2026): decimales con coma, tarjetas que filtran,
   botones con texto y "Revisar" con el historial y el feriado progresivo. */
let _vacFiltro = '';      // '' | 'mes' (con vacaciones este mes) | 'alto' (saldo > 20)
let _vacAbierto = null;   // RUT con el detalle abierto

/* Número de días con coma decimal (2,25) */
function _fmtDiasVac(n){
  const v = +(+n || 0).toFixed(2);
  return v.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
/* Vacaciones registradas de un trabajador en el contrato vigente */
function _vacRegistros(rut, desde){
  return (novedades || []).filter(n => n.trabajador_rut === rut && n.tipo === 'vacaciones' && n.aprobado && (!desde || n.fecha_inicio >= desde))
    .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
}
/* ¿Tiene vacaciones que tocan el mes actual? */
function _vacEnMes(rut, desde){
  const mes = hoyISO().slice(0, 7);
  return _vacRegistros(rut, desde).some(n => n.fecha_inicio.slice(0, 7) <= mes && (n.fecha_fin || n.fecha_inicio).slice(0, 7) >= mes);
}
/* ¿Son anticipadas? El derecho nace al año de servicio (Art. 67 CT) */
function _vacEsAnticipada(rut, inicio){
  const s = typeof calcularSaldoVacaciones === 'function' ? calcularSaldoVacaciones(rut, inicio) : null;
  return !!(s && !s.error && s.antiguedad_meses < 12);
}
function _vacTarjeta(k){ _vacFiltro = _vacFiltro === k ? '' : k; renderVacaciones(); }
function limpiarFiltrosVacaciones(){
  const b = document.getElementById('vac-buscar'); if(b) b.value = '';
  const e = document.getElementById('vac-empresa-selector'); if(e) e.value = '';
  _vacFiltro = ''; renderVacaciones();
}
function toggleDetalleVacaciones(rut){ _vacAbierto = _vacAbierto === rut ? null : rut; renderVacaciones(); }

function _htmlDetalleVacaciones(s){
  const regs = _vacRegistros(s.rut, s.fecha_ingreso);
  const filas = regs.length ? regs.map(n => {
    const d = typeof _diasHabilesFeriado === 'function' ? _diasHabilesFeriado(n.fecha_inicio, n.fecha_fin || n.fecha_inicio) : (n.dias || 0);
    const rango = (n.fecha_fin && n.fecha_fin !== n.fecha_inicio) ? `${fmtFecha(n.fecha_inicio).slice(0, 5)} al ${fmtFecha(n.fecha_fin)}` : fmtFecha(n.fecha_inicio);
    const ant = n.anticipadas || _vacEsAnticipada(s.rut, n.fecha_inicio);
    return `<div class="vac-hist-fila">
      <span>${rango}</span>
      <span class="badge badge-azul" style="width:max-content;">${_fmtDiasVac(d)} día${d === 1 ? '' : 's'} hábil${d === 1 ? '' : 'es'}</span>
      <span style="color:${ant ? 'var(--t-aviso)' : 'var(--texto2)'};">${ant ? '⚠️ Anticipadas (menos de 1 año de servicio)' : (n.observacion || '—')}</span>
      <button class="btn btn-danger btn-sm" onclick="eliminarNovedad('${n.id}')" title="Eliminar"><i class="ti ti-trash"></i></button>
    </div>`;
  }).join('') : '<div style="color:var(--texto3);font-size:14.5px;padding:6px 0;">Sin vacaciones registradas en este contrato</div>';
  const rid = s.rut.replace(/\W/g, '');
  return filas + `<div class="vac-prog">Feriado progresivo (Art. 68 CT):
      <input type="number" class="f-input" id="vac-prog-${rid}" min="0" step="1" value="${s.dias_progresivo}">
      días adicionales <button class="btn btn-secondary btn-sm" onclick="guardarProgresivoVacaciones('${s.rut}')">Guardar</button>
      <span class="tf-rut">1 día extra por cada 3 años nuevos con el mismo empleador, sobre 10 años cotizados.</span></div>`;
}

function _vacListaActual(){
  const empresaId = document.getElementById('vac-empresa-selector')?.value || '';
  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(document.getElementById('vac-buscar')?.value) : '';
  const qRut = q.replace(/[.\-\s]/g, '');
  let lista = trabajadores.filter(t => t.estado === 'activo');
  if(empresaId) lista = lista.filter(t => t.empresa_propia_id === empresaId);
  if(q) lista = lista.filter(t => _normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)));
  let saldos = lista.map(t => calcularSaldoVacaciones(t.rut)).filter(s => !s.error);
  if(_vacFiltro === 'mes')  saldos = saldos.filter(s => _vacEnMes(s.rut, s.fecha_ingreso));
  if(_vacFiltro === 'alto') saldos = saldos.filter(s => s.dias_saldo > 20);
  return saldos;
}

function renderVacaciones(){
  const selE = document.getElementById('vac-empresa-selector');
  if(selE?.options[0]) selE.options[0].text = 'Todas';
  const empresaId = selE?.value || '';
  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(document.getElementById('vac-buscar')?.value) : (document.getElementById('vac-buscar')?.value || '').toLowerCase();
  const qRut = q.replace(/[.\-\s]/g, '');
  const tbody      = document.getElementById('tbody-vacaciones');
  if(!tbody) return;

  let lista = trabajadores.filter(t => t.estado === 'activo');
  if(empresaId) lista = lista.filter(t => t.empresa_propia_id === empresaId);
  if(q) lista = lista.filter(t => (typeof _normBusqTrab === 'function' ? _normBusqTrab(t.nombre) : (t.nombre||'').toLowerCase()).includes(q)
    || (/^[0-9k]+$/.test(qRut) && String(t.rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)));

  const todos = lista.map(t => calcularSaldoVacaciones(t.rut)).filter(s => !s.error);
  _renderKPIsVacaciones(todos);

  let saldos = todos;
  if(_vacFiltro === 'mes')  saldos = todos.filter(s => _vacEnMes(s.rut, s.fecha_ingreso));
  if(_vacFiltro === 'alto') saldos = todos.filter(s => s.dias_saldo > 20);
  const aviso = document.getElementById('vac-aviso-tarjeta');
  if(aviso){
    const nom = { mes: 'Con vacaciones este mes', alto: 'Con saldo alto (más de 20 días)' }[_vacFiltro];
    aviso.style.display = nom ? 'flex' : 'none';
    aviso.innerHTML = nom ? `<span>Mostrando solo: <strong>${nom}</strong></span><button type="button" class="ce-limpiar" onclick="_vacTarjeta('${_vacFiltro}')">Ver todos</button>` : '';
  }

  if(!saldos.length){
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--texto3);">
      ${q || empresaId || _vacFiltro ? '🔍 Sin resultados para los filtros' : 'Sin trabajadores para mostrar'}</td></tr>`;
    return;
  }

  tbody.innerHTML = saldos.map(s => {
    const alerta = s.dias_saldo > 20; // acumulación excesiva — riesgo de fiscalización DT
    const tV = trabajadores.find(x => x.rut === s.rut);
    const epV = typeof getEmpresaEmpleadora === 'function' ? getEmpresaEmpleadora(tV?.empresa_propia_id) : null;
    const rid = s.rut.replace(/\W/g, '');
    const abierto = _vacAbierto === s.rut;
    return `<tr id="fila-vac-${rid}">
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${s.nombre}</div><div class="tf-rut">${s.rut}</div></td>
      <td class="wrap-ok" style="font-size:13.5px;min-width:110px;">${epV?.razon_social || epV?.nombre || '—'}</td>
      <td style="font-size:13.5px;">${fmtFecha(s.fecha_ingreso)}</td>
      <td style="font-size:13.5px;text-align:center;">${_fmtAntiguedad(s.antiguedad_meses)}</td>
      <td style="font-size:13.5px;text-align:center;">${_fmtDiasVac(s.dias_devengados_total)}</td>
      <td style="font-size:13.5px;text-align:center;">${_fmtDiasVac(s.dias_tomados)}</td>
      <td style="font-size:14.5px;text-align:center;font-weight:700;${alerta?'color:var(--t-peligro);':'color:var(--t-ok);'}">
        ${_fmtDiasVac(s.dias_saldo)} ${alerta ? '<i class="ti ti-alert-triangle" title="Saldo alto — riesgo de fiscalización"></i>' : ''}
      </td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" onclick="imprimirCertificadoVacaciones('${s.rut}')" title="Certificado de saldo"><i class="ti ti-printer"></i> Certificado</button>
        <button class="btn btn-secondary btn-sm" onclick="toggleDetalleVacaciones('${s.rut}')"><i class="ti ti-chevron-${abierto ? 'up' : 'down'}"></i> ${abierto ? 'Cerrar' : 'Revisar'}</button>
      </td>
    </tr>
    <tr id="detalle-vac-${rid}" style="display:${abierto ? '' : 'none'};"><td colspan="8" style="padding:0;background:var(--gris-bg);"><div style="padding:12px 18px;">${abierto ? _htmlDetalleVacaciones(s) : ''}</div></td></tr>`;
  }).join('');
}

function _renderKPIsVacaciones(saldos){
  const wrap = document.getElementById('vac-kpis-wrap');
  if(!wrap) return;
  const total = saldos.reduce((s, x) => s + x.dias_saldo, 0);
  const enMes = saldos.filter(x => _vacEnMes(x.rut, x.fecha_ingreso)).length;
  const altos = saldos.filter(x => x.dias_saldo > 20).length;
  const monto = saldos.reduce((s, x) => s + x.monto_saldo_pendiente, 0);
  const fijo = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></div>`;
  const filtro = (k, l, v, sub, c) => `<button type="button" class="kpi kpi-filtro${_vacFiltro === k ? ' on' : ''}" onclick="_vacTarjeta('${k}')" title="${_vacFiltro === k ? 'Quitar filtro' : 'Ver solo estos'}"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></button>`;
  wrap.innerHTML = fijo('Trabajadores', saldos.length, 'activos', 'var(--t-acento)')
    + fijo('Saldo total', total.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), 'días hábiles pendientes', 'var(--t-ok)')
    + filtro('mes', 'Con vacaciones este mes', enMes, 'trabajadores', 'var(--t-acento)')
    + filtro('alto', 'Con saldo alto', altos, 'más de 20 días', 'var(--t-peligro)')
    + fijo('Provisión', '$' + Math.round(monto).toLocaleString('es-CL'), 'si se finiquita hoy', 'var(--t-aviso)');
}

/* ── AJUSTE MANUAL DE FERIADO PROGRESIVO (Art. 68 CT) ───── */
function guardarProgresivoVacaciones(rut){
  const el = document.getElementById('vac-prog-' + rut.replace(/\W/g, ''));
  const dias = parseFloat(String(el?.value ?? '').replace(',', '.'));
  if(isNaN(dias) || dias < 0){ toast('⚠️ Ingresa un número válido (0 o más)', 'error'); return; }
  setDiasProgresivoManual(rut, dias);
  toast('✅ Feriado progresivo guardado', 'exito');
  renderVacaciones();
}
/* Compatibilidad: el botón antiguo abría una ventanita; ahora abre "Revisar" */
function _abrirAjusteProgresivo(rut){ _vacAbierto = rut; renderVacaciones(); }

/* ── EXPORTAR EXCEL ──────────────────────────────────────── */
function exportarVacacionesExcel(){
  // Exporta lo que se ve en pantalla (empresa, buscador y tarjeta elegida)
  const saldos = _vacListaActual();
  if(!saldos.length){ toast('⚠️ Sin datos para exportar', 'error'); return; }

  const rows = saldos.map(s => ({
    'RUT': s.rut, 'Nombre': s.nombre,
    'Fecha ingreso': s.fecha_ingreso,
    'Antigüedad (años)': s.antiguedad_anios,
    'Días devengados (base)': s.dias_devengados_base,
    'Días progresivo Art. 68': s.dias_progresivo,
    'Total devengado': s.dias_devengados_total,
    'Días tomados': s.dias_tomados,
    'Saldo pendiente (días)': s.dias_saldo,
    'Sueldo base': s.sueldo_base,
    'Promedio variables (Art. 71)': s.promedio_variables,
    'Días a pagar (corridos)': s.dias_corridos_pago,
    'Valor día': s.valor_dia_habil,
    'Provisión $': s.monto_saldo_pendiente,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0]).map(k => ({ wch: Math.min(Math.max(k.length+2, 10), 24) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Vacaciones');
  XLSX.writeFile(wb, `Saldo_Vacaciones_${hoyISO()}.xlsx`);
  toast('⬇️ Excel exportado', 'exito');
}

/* ── CERTIFICADO IMPRIMIBLE DE SALDO ────────────────────── */
function imprimirCertificadoVacaciones(rut){
  const s = calcularSaldoVacaciones(rut);
  if(s.error){ toast(`❌ ${s.error}`, 'error'); return; }
  const t  = trabajadores.find(x => x.rut === rut);
  const ep = getEmpresaEmpleadora(t?.empresa_propia_id);

  const win = window.open('', '_blank', 'width=800,height=650');
  win.document.write(`<!DOCTYPE html><html lang="es"><head>
    <meta charset="UTF-8"><title>Certificado de vacaciones — ${s.nombre}</title>
    <style>
      body{font-family:'Segoe UI',system-ui,sans-serif;margin:32px;color:#1e293b;}
      h2{color:#0f2942;margin-bottom:2px;}
      .sub{color:#64748b;font-size:13px;margin-bottom:20px;}
      table{width:100%;border-collapse:collapse;margin:16px 0;}
      td{padding:8px 10px;border-bottom:1px solid #f1f5f9;font-size:13px;}
      td:first-child{color:#64748b;width:55%;}
      td:last-child{font-weight:600;text-align:right;}
      .destacado{background:#f1f2f4;border-radius:8px;}
      .destacado td{font-size:15px;color:#111;font-weight:700;}
      .firma{margin-top:60px;border-top:1px dashed #cbd5e1;padding-top:8px;width:280px;text-align:center;font-size:12px;color:#475569;}
      @media print{@page{margin:15mm;}}
    </style>
  </head><body>
    <h2>Certificado de Saldo de Vacaciones</h2>
    <div class="sub">${ep?.razon_social||ep?.nombre||'—'} · Emitido el ${new Date().toLocaleDateString('es-CL')}</div>
    <table>
      <tr><td>Trabajador</td><td>${s.nombre}</td></tr>
      <tr><td>RUT</td><td>${s.rut}</td></tr>
      <tr><td>Fecha de ingreso</td><td>${fmtFecha(s.fecha_ingreso)}</td></tr>
      <tr><td>Antigüedad</td><td>${_fmtDiasVac(s.antiguedad_anios)} años (${s.antiguedad_meses} meses)</td></tr>
      <tr><td>Días devengados (1,25 día hábil/mes — Art. 67 CT)</td><td>${_fmtDiasVac(s.dias_devengados_base)}</td></tr>
      <tr><td>Días adicionales feriado progresivo (Art. 68 CT)</td><td>${_fmtDiasVac(s.dias_progresivo)}</td></tr>
      <tr><td>Total días devengados</td><td>${_fmtDiasVac(s.dias_devengados_total)}</td></tr>
      <tr><td>Días ya tomados</td><td>${_fmtDiasVac(s.dias_tomados)}</td></tr>
      <tr class="destacado"><td>Saldo pendiente</td><td>${_fmtDiasVac(s.dias_saldo)} días</td></tr>
      <tr><td>Sueldo base</td><td>$${s.sueldo_base.toLocaleString('es-CL')}</td></tr>
      <tr><td>Promedio remuneraciones variables (últimos ${s.meses_promedio.length||0} mes(es) trabajados — Art. 71 CT)</td><td>$${s.promedio_variables.toLocaleString('es-CL')}</td></tr>
      <tr><td>Valor día ((sueldo + promedio variables) / 30)</td><td>$${s.valor_dia_habil.toLocaleString('es-CL')}</td></tr>
      <tr><td>Días a pagar si termina hoy (hábiles + sáb., dom. y festivos — Art. 73 CT)</td><td>${_fmtDiasVac(s.dias_corridos_pago)}</td></tr>
      <tr class="destacado"><td>Provisión estimada</td><td>$${s.monto_saldo_pendiente.toLocaleString('es-CL')}</td></tr>
    </table>
    <div class="firma">Firma empleador</div>
    <script>setTimeout(()=>window.print(),500);<\/script>
  </body></html>`);
  win.document.close();
}

/* ── UTILIDAD LOCAL (evita depender del orden de carga de otros JS) ── */
function fmtFecha(f){
  if(!f) return '—';
  return new Date(f+'T12:00:00').toLocaleDateString('es-CL');
}
