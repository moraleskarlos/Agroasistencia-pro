/* ════════════════════════════════════════════════════════
   LIQUIDACIONES.JS — Generación de liquidaciones de sueldo
   Diseño profesional · Cumple Art. 54 CT
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

const LOCAL_LIQUIDACIONES = 'agro_liquidaciones';
let liquidaciones_guardadas = [];
let _liquidacionPreview = null;

/* ✅ Cierre de mes — "meses_cerrados" es por EMPRESA + PERÍODO (no un
   cierre global), porque cada empresa puede cerrar en momentos
   distintos. Un mes cerrado bloquea generar/recalcular liquidaciones
   de esa empresa+período — las correcciones posteriores se hacen vía
   "ajustes" (ver más abajo), nunca reabriendo el mes. */
const LOCAL_MESES_CERRADOS = 'agro_meses_cerrados';
let meses_cerrados = [];

function cargarMesesCerrados(){
  try{ meses_cerrados = Datos.leer(LOCAL_MESES_CERRADOS, null) || []; }
  catch{ meses_cerrados = []; }
}
function guardarMesesCerrados(){
  Datos.guardar(LOCAL_MESES_CERRADOS, meses_cerrados);
}

/* ✅ Ajustes — la forma de corregir un mes YA CERRADO: nunca se reabre
   el mes viejo (queda intacto para siempre, como corresponde
   contablemente), el ajuste se aplica como una línea aparte, visible,
   en la PRÓXIMA liquidación abierta de esa persona (periodo_aplicado =
   el mes calendario siguiente al corregido). */
const LOCAL_AJUSTES = 'agro_ajustes';
let ajustes = [];

function cargarAjustes(){
  try{ ajustes = Datos.leer(LOCAL_AJUSTES, null) || []; }
  catch{ ajustes = []; }
}
function guardarAjustes(){
  if(typeof _completarTrabajadorId === 'function') _completarTrabajadorId(ajustes, 'trabajador_rut'); // ✅ E3
  Datos.guardar(LOCAL_AJUSTES, ajustes);
}

function esMesCerrado(periodo, empresaId){
  return meses_cerrados.some(m => m.periodo === periodo && m.empresa_propia_id === empresaId);
}

/* ✅ Bloqueo centralizado — un solo lugar para el chequeo que se repite
   en los 13 puntos que escriben datos "de un período" (bonos, horas
   extra, descuentos, asistencia, novedades de un solo día, finiquitos).
   Se resuelve la empresa a partir del RUT (mismo campo que ya usan
   estos módulos desde antes — trabajador_rut — no es una dependencia
   nueva). Devuelve true si hay que bloquear (y ya mostró el toast). */
/* ✅ H9 (auditoría Remuneraciones, 30-10-2026) — empresa del CONTRATO
   vigente en ese período (antes, la empresa actual del trabajador: si
   cambió de empresa, se podían cargar datos en un mes ya cerrado). */
function _empresaDelPeriodo(rut, periodo){
  const c = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, periodo) : null;
  return c?.empresa_propia_id || trabajadores.find(x => x.rut === rut)?.empresa_propia_id || '';
}
function _bloqueaPorMesCerrado(rut, fecha){
  if(!fecha) return false; // sin fecha no hay período que chequear (validaciones de campo obligatorio se encargan aparte)
  const periodo = fecha.slice(0,7);
  if(esMesCerrado(periodo, _empresaDelPeriodo(rut, periodo))){
    toast(`🔒 ${getNombreMes(periodo)} ya está cerrado para esta empresa — usa "Corrección" en Libro de Remuneraciones`, 'error');
    return true;
  }
  return false;
}

/* ✅ Variante para RANGOS (Novedades: licencias, permisos que pueden
   cruzar de un mes a otro). Solo bloquea si el rango completo cae
   DENTRO de un único mes ya cerrado — si cruza hacia un mes abierto,
   se deja cargar (el reparto por mes ya existe — _diasNovedadEnPeriodo
   — y el mes cerrado no se recalcula de todas formas, esa protección
   ya la tiene la Liquidación en sí). */
function _bloqueaPorMesCerradoRango(rut, inicio, fin){
  if(!inicio) return false;
  const periodoInicio = inicio.slice(0,7);
  const periodoFin     = (fin||inicio).slice(0,7);
  if(periodoInicio !== periodoFin) return false; // cruza de mes — no bloquea, se reparte
  return _bloqueaPorMesCerrado(rut, inicio);
}

/* ✅ Corrección de emergencia — NO reabre el mes cerrado. Registra un
   ajuste (monto + motivo) que se va a sumar como línea aparte en la
   próxima liquidación abierta del trabajador (periodo_aplicado = mes
   siguiente al corregido). El mes cerrado queda intacto para siempre. */
let _corPeriodoCorregido = null;

/* ✅ H5-A — primer mes ABIERTO después del corregido (antes, siempre el
   mes siguiente: si ya estaba cerrado, el ajuste nunca se aplicaba). */
function _primerMesAbierto(periodo, empresaId){
  let p = _mesSiguiente(periodo);
  for(let i = 0; i < 24 && esMesCerrado(p, empresaId); i++) p = _mesSiguiente(p);
  return p;
}
let _corEmpresaId = '';
function abrirModalCorreccion(periodo, empresaId){
  _corPeriodoCorregido = periodo;
  _corEmpresaId = empresaId || '';
  const periodoAplicado = _primerMesAbierto(periodo, empresaId);

  const sel = document.getElementById('cor-trabajador');
  // ✅ H5 — también los ya finiquitados que tuvieron contrato ese mes
  const activos = _trabajadoresDelPeriodo(empresaId, periodo);
  sel.innerHTML = '<option value="">— Seleccionar trabajador —</option>'
    + activos.map(t => `<option value="${t.rut}">${t.nombre} · ${t.rut}</option>`).join('');

  document.getElementById('cor-periodo-nombre').textContent   = getNombreMes(periodo);
  document.getElementById('cor-periodo-aplicado').textContent = getNombreMes(periodoAplicado);
  document.getElementById('cor-monto').value  = '';
  document.getElementById('cor-motivo').value = '';
  document.getElementById('modal-correccion').style.display = 'flex';
}

function cerrarModalCorreccion(){
  document.getElementById('modal-correccion').style.display = 'none';
  _corPeriodoCorregido = null;
}

function guardarAjuste(){
  const rut    = document.getElementById('cor-trabajador')?.value;
  const monto  = parseFloat(document.getElementById('cor-monto')?.value);
  const motivo = document.getElementById('cor-motivo')?.value?.trim();

  if(!rut){ toast('⚠️ Selecciona el trabajador','error'); return; }
  if(!monto || isNaN(monto)){ toast('⚠️ Ingresa un monto distinto de cero','error'); return; }
  if(!motivo){ toast('⚠️ El motivo es obligatorio','error'); return; }
  if(!_corPeriodoCorregido){ toast('⚠️ Error interno — vuelve a abrir el formulario','error'); return; }

  const periodoAplicado = _primerMesAbierto(_corPeriodoCorregido, _corEmpresaId || _empresaDelPeriodo(rut, _corPeriodoCorregido));
  const t = trabajadores.find(x => x.rut === rut);

  ajustes.push({
    id: Date.now().toString(),
    trabajador_rut:   rut,
    periodo_corregido: _corPeriodoCorregido,
    periodo_aplicado:  periodoAplicado,
    monto,
    motivo,
    creado_en: hoyISO(),
    creado_por: sesionActiva?.usuario || 'admin',
  });
  guardarAjustes();

  const saltados = periodoAplicado !== _mesSiguiente(_corPeriodoCorregido);
  toast(`✅ Ajuste registrado — se va a aplicar en la liquidación de ${getNombreMes(periodoAplicado)} de ${t?.nombre||rut}${saltados ? ' (los meses intermedios ya están cerrados)' : ''}`, 'exito');
  if(liquidaciones_guardadas.some(l => l.rut === rut && l.periodo === periodoAplicado))
    toast(`⚠️ La liquidación de ${getNombreMes(periodoAplicado)} ya estaba generada — queda marcada "Datos cambiaron": reábrela para incluir el ajuste`, 'error');
  cerrarModalCorreccion();
}

/* Mes calendario siguiente, en formato 'YYYY-MM' (mismo criterio de
   siempre — string ISO, sin pasar por Date salvo para el cálculo). */
function _mesSiguiente(periodo){
  const [anio, mes] = periodo.split('-').map(Number);
  const d = new Date(anio, mes, 1); // mes (0-index) ya es "el siguiente"
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

/* ✅ Cerrar mes — valida ANTES de dejar cerrar (no se puede cerrar a
   ciegas). Bloquea si hay trabajadores activos sin liquidación
   generada, o con días de asistencia sin clasificar pendientes. El
   aviso de "datos fuera de período" es informativo, no bloquea (podría
   ser un dato legítimo cerca del borde del mes). Un mes cerrado nunca
   se reabre — las correcciones posteriores se hacen vía "Corrección"
   (ver guardarAjuste), que aplica el ajuste al mes siguiente, ya
   abierto, sin tocar el que se acaba de cerrar. */
function cerrarMes(){
  const periodo  = document.getElementById('libro-periodo-selector')?.value;
  const empresa  = document.getElementById('libro-filtro-empresa')?.value;

  if(!periodo){ toast('⚠️ Selecciona un período','error'); return; }
  if(!empresa){ toast('⚠️ Selecciona una empresa específica para cerrar su mes (no "Todas las empresas")','error'); return; }

  if(esMesCerrado(periodo, empresa)){ toast('Este mes ya está cerrado para esta empresa','error'); return; }

  const activos = _trabajadoresDelPeriodo(empresa, periodo); // ✅ H6 — incluye finiquitados con días en el mes
  const problemas = [];

  activos.forEach(t => {
    const tieneLiq = liquidaciones_guardadas.some(l => l.rut === t.rut && l.periodo === periodo);
    if(!tieneLiq){
      problemas.push(`${t.nombre} — sin liquidación generada`);
      return; // si no tiene liquidación, no tiene sentido chequear asistencia todavía
    }
    // ✅ H5-B — la liquidación guardada debe coincidir con los datos
    // actuales (antes se cerraba con una liquidación desactualizada).
    const est = _estadoLiquidacion(t.rut, periodo);
    if(est.estado === 'desactualizada'){
      problemas.push(`${t.nombre} — los datos cambiaron desde que se generó (${est.textoDiferencia}); reábrela para corregir`);
      return;
    }
    const asist = (typeof _leerAsistenciaMes === 'function') ? _leerAsistenciaMes(t.rut, periodo) : { dias_sin_clasificar: 0 };
    if(asist.dias_sin_clasificar > 0){
      problemas.push(`${t.nombre} — ${asist.dias_sin_clasificar} día(s) de asistencia sin clasificar`);
    }
  });

  if(problemas.length){
    alert(`⚠️ No se puede cerrar el mes todavía. Faltan resolver ${problemas.length} caso(s):\n\n${problemas.join('\n')}\n\nRevisa "Generar Liquidaciones" para verlos con el semáforo y los avisos.`);
    return;
  }

  const nombreEmp = getEmpresaEmpleadora(empresa)?.razon_social || getEmpresaEmpleadora(empresa)?.nombre || empresa;
  if(!confirm(`¿Cerrar ${getNombreMes(periodo)} para ${nombreEmp}?\n\nUna vez cerrado, no se van a poder generar ni recalcular liquidaciones de este período para esta empresa. Cualquier corrección posterior se aplica como ajuste en el mes siguiente.`)) return;

  meses_cerrados.push({
    id: Date.now().toString(),
    periodo, empresa_propia_id: empresa,
    cerrado_en: hoyISO(),
    cerrado_por: sesionActiva?.usuario || 'admin',
  });
  guardarMesesCerrados();
  toast(`🔒 ${getNombreMes(periodo)} cerrado para ${nombreEmp}`, 'exito');
  if(typeof renderLibro === 'function') renderLibro();
}

/* ── CARGA / GUARDADO ──────────────────────────────────── */
function cargarLiquidaciones(){
  try{ liquidaciones_guardadas = Datos.leer(LOCAL_LIQUIDACIONES, null) || []; }
  catch{ liquidaciones_guardadas = []; }
}

function guardarLiquidaciones(){
  if(typeof _completarTrabajadorId === 'function') _completarTrabajadorId(liquidaciones_guardadas, 'rut'); // ✅ E3
  Datos.guardar(LOCAL_LIQUIDACIONES, liquidaciones_guardadas);
}

/* ── INIT ───────────────────────────────────────────────── */
function switchTabRemuneraciones(tab){
  const tabs = { generar:'sub-tab-rem-generar', emitidas:'sub-tab-rem-emitidas' };
  Object.entries(tabs).forEach(([key, id]) => {
    const panel = document.getElementById(id);
    const btn   = document.getElementById('tab-rem-' + key);
    if(panel) panel.style.display = key === tab ? '' : 'none';
    if(btn) btn.classList.toggle('activo', key === tab);
  });
  if(tab === 'generar') renderReporteLiquidaciones();
  else renderListaLiquidaciones();
}

function initLiquidaciones(){
  cargarLiquidaciones();
  cargarIndicadores();

  const hoy   = new Date();
  const mesAnt= new Date(hoy.getFullYear(), hoy.getMonth()-1, 1);
  const periodoDefault = `${mesAnt.getFullYear()}-${String(mesAnt.getMonth()+1).padStart(2,'0')}`;

  const selGen = document.getElementById('rep-liq-periodo');
  if(selGen && !selGen.value) selGen.value = periodoDefault;
  const selEmit = document.getElementById('liq-periodo-selector');
  if(selEmit && !selEmit.value) selEmit.value = periodoDefault;

  _poblarSelectsLiquidacion();
  switchTabRemuneraciones('generar');
}

function limpiarFiltroEmpresaLiq(){
  const el = document.getElementById('liq-filtro-mandante');
  if(el){ el.value = ''; renderListaLiquidaciones(); }
}

function limpiarFiltroTrabajadorLiq(){
  const el = document.getElementById('liq-filtro-trabajador');
  if(el){ el.value = ''; renderListaLiquidaciones(); }
}

/* ════════════════════════════════════════════════════════
   PESTAÑA "GENERAR LIQUIDACIONES" — reporte en vivo
   ════════════════════════════════════════════════════════ */
let _seleccionadosRepLiq = new Set();

function _mesAdyacente(periodo, delta){
  const [anio, mes] = periodo.split('-').map(Number);
  const d = new Date(anio, (mes-1)+delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

/* ¿Este trabajador tiene bonos, horas extra o descuentos fechados en el
   mes anterior o siguiente al que se está viendo? No es un error — solo
   un aviso, para que un dato mal fechado por accidente no pase
   desapercibido como "no tiene nada" (el caso real que encontramos). */
/* ✅ R2 (auditoría Remuneraciones, 30-10-2026) — antes contaba
   cualquier registro del mes anterior o siguiente, incluidas las cuotas
   de préstamos y los bonos mensuales: el aviso salía casi siempre y
   perdía valor. Ahora solo avisa cuando el trabajador tiene bonos (u
   horas extra) en el mes anterior o siguiente pero NINGUNO en este mes
   — señal de que alguno pudo quedar con la fecha equivocada. Las cuotas
   de descuentos no cuentan (se reparten por mes a propósito). */
/* ✅ Art. 71 (auditoría Remuneraciones, 19-11-2026) — aviso, no cálculo
   automático (decisión del usuario: en el sector casi nadie toma
   vacaciones estando contratado; el caso frecuente, el feriado en el
   finiquito, ya incluye el promedio de bonos). Si el trabajador tiene
   vacaciones en el mes y bonos variables en los 3 meses anteriores,
   corresponde pagarle el promedio diario de esos bonos por los días
   CORRIDOS de vacaciones del mes (del primer al último día, con los
   fines de semana de por medio). El aviso desaparece cuando se registra
   un bono con "vacaciones" en el detalle. Sin bonos, no aparece. */
function _avisoVacacionesArt71(rut, periodo){
  if(typeof _promedioVariablesArt71 !== 'function') return null;
  const [a, m] = periodo.split('-').map(Number);
  const primero = `${periodo}-01`, ultimo = `${periodo}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2,'0')}`;
  const vacs = (novedades || []).filter(n => n.trabajador_rut === rut && n.tipo === 'vacaciones' && n.aprobado !== false &&
    n.fecha_inicio <= ultimo && (n.fecha_fin || n.fecha_inicio) >= primero);
  if(!vacs.length) return null;
  const u = f => Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10));
  const dias = vacs.reduce((s, n) => {
    const d = n.fecha_inicio < primero ? primero : n.fecha_inicio;
    const h = (n.fecha_fin || n.fecha_inicio) > ultimo ? ultimo : (n.fecha_fin || n.fecha_inicio);
    return s + Math.round((u(h) - u(d)) / 86400000) + 1;
  }, 0);
  const c = _getContratoVigente(rut, periodo);
  const prom = _promedioVariablesArt71(rut, primero, c?.fecha_inicio || '');
  if(!(prom.promedio > 0)) return null;
  const yaPagado = (haberes_variables || []).some(h => h.trabajador_rut === rut && h.periodo === periodo && /vacaci/i.test(h.observacion || ''));
  if(yaPagado) return null;
  return { dias, promedio: prom.promedio, monto: Math.round(prom.promedio / DIVISOR_MES * dias) };
}

function _tieneDatosFueraDePeriodo(rut, periodo){
  const antes   = _mesAdyacente(periodo, -1);
  const despues = _mesAdyacente(periodo, 1);
  const cerca   = p => p === antes || p === despues;
  const revisar = lista => {
    const delTrab = lista.filter(x => x.trabajador_rut === rut);
    if(delTrab.some(x => x.periodo === periodo)) return 0;
    return delTrab.filter(x => cerca(x.periodo)).length;
  };
  return revisar(haberes_variables) + revisar(jornada_especial);
}

/* ✅ El aviso "⚠️ N" de datos fuera de período era solo un contador con
   tooltip, sin llevar a ningún lado — el usuario tenía que adivinar en
   cuál de los 3 posibles orígenes (Bonificaciones, Horas Extra o
   Descuentos) estaba el o los registros mal fechados. Este click lleva
   directo al primero que encuentre con datos, con el mes y el
   trabajador ya filtrados — mismo patrón que ya usa el aviso de "sin
   clasificar" (irA + setTimeout + rellenar filtros). */
function verDatosFueraDePeriodo(rut, periodo){
  const antes   = _mesAdyacente(periodo, -1);
  const despues = _mesAdyacente(periodo, 1);
  const cerca   = p => p === antes || p === despues;

  const enHaberes    = haberes_variables.filter(h => h.trabajador_rut===rut && cerca(h.periodo));
  const enJornada    = jornada_especial.filter(j => j.trabajador_rut===rut && cerca(j.periodo));
  const enDescuentos = descuentos.filter(d => d.trabajador_rut===rut && cerca(d.periodo));

  // Prioridad: el primer origen que efectivamente tenga registros — así
  // el click siempre lleva a algo concreto, nunca a una pantalla vacía.
  let destino = null;
  if(enHaberes.length)         destino = { pagina:'bonos', tab:'gl-haberes', prefix:'hab', periodo: enHaberes[0].periodo, render: (typeof renderHaberes==='function') ? renderHaberes : null };
  else if(enJornada.length)    destino = { pagina:'bonos', tab:'gl-jornada',  prefix:'jor', periodo: enJornada[0].periodo, render: (typeof renderJornada==='function') ? renderJornada : null };
  else if(enDescuentos.length) destino = { pagina:'descuentos', tab:null,     prefix:'des', periodo: enDescuentos[0].periodo, render: (typeof renderDescuentos==='function') ? renderDescuentos : null };
  if(!destino) return;

  const t = trabajadores.find(x => x.rut === rut);

  irA(destino.pagina);
  if(destino.pagina === 'bonos'){ setTimeout(() => { if(typeof _bonIrA === 'function') _bonIrA(destino.tab, destino.periodo, rut); }, 150); return; }
  if(destino.pagina === 'descuentos'){ setTimeout(() => { if(typeof _desIrA === 'function') _desIrA(destino.periodo, rut); }, 150); return; }
  setTimeout(() => {

    const mesSel = document.getElementById(`gl-${destino.prefix}-rev-mes`);
    if(mesSel) mesSel.value = destino.periodo;

    // Mismo efecto que elegir al trabajador en el buscador con autocompletado
    const hidden = document.getElementById(`gl-${destino.prefix}-rev-trabajador`);
    const input  = document.getElementById(`gl-${destino.prefix}-rev-trabajador-input`);
    if(hidden) hidden.value = rut;
    if(input)  input.value  = t ? `${t.nombre} · ${t.rut}` : rut;

    if(destino.render) destino.render();
    if(typeof _renderKPIsGL === 'function') _renderKPIsGL();
  }, 150);
}

function renderReporteLiquidaciones(){
  const periodo  = document.getElementById('rep-liq-periodo')?.value;
  const empresa  = document.getElementById('rep-liq-empresa')?.value;
  const tbody    = document.getElementById('tbody-reporte-liquidaciones');
  if(!tbody) return;

  _seleccionadosRepLiq.clear();
  _actualizarBotonGenerarSeleccionadas();

  _repLiqMesLabel();
  _renderKPIsRepLiq(null);
  if(!periodo){
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--texto3);">Elige el mes</td></tr>';
    return;
  }

  // Dic 2026 — "Todas" las empresas por defecto (antes había que elegir una)
  let lista = _trabajadoresDelPeriodo(empresa || '', periodo); // ✅ H6 — incluye finiquitados con días en el mes
  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(document.getElementById('rep-liq-buscar')?.value || '') : '';
  if(q){
    const qRut = q.replace(/[.\-\s]/g, '');
    lista = lista.filter(t => _normBusqTrab(t.nombre || '').includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)));
  }
  lista = [...lista].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--texto3);">${q || empresa ? '🔍 Sin resultados para los filtros' : 'No hay trabajadores con contrato en este mes'}</td></tr>`;
    return;
  }

  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind){
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--texto3);">⚠️ No hay indicadores previsionales para ${getNombreMes(periodo)} — regístralos primero en Indicadores del mes</td></tr>`;
    return;
  }

  const resumen = { total: 0, pend: 0, gen: 0, cambio: 0, liquido: 0 };
  _repLiqDatos = [];
  const filas = lista.map(t => {
    const vars = construirVariablesRemuneracion(t.rut, periodo);
    if(vars.error){
      return { estado: 'error', html: `<tr>
        <td></td>${_celdaTrabRepLiq(t, '')}
        <td colspan="7" style="color:var(--texto3);font-size:13.5px;">⚠️ ${vars.error}</td>
        <td></td>
      </tr>` };
    }
    const liq = calcularLiquidacion(vars, periodo);
    const bonos       = [...vars.haberes_imponibles, ...vars.haberes_no_imponibles]
      .reduce((s,h) => s + (parseFloat(h.monto)||0), 0) + (vars.asignacion_familiar || 0);
    const horasExtra  = vars.total_horas_extra_imponible;
    const descuentos_ = liq.total_descuentos;

    // ✅ Aviso de sueldo bajo el mínimo legal — se compara el sueldo
    // PACTADO en el contrato (vars.sueldo_base, antes de cualquier
    // descuento por ausencia de este mes en particular) contra el
    // mínimo vigente para el período, proporcional a la jornada. Solo
    // informativo — no bloquea, capaz de que ya se corrija con un
    // anexo antes de generar.
    const minimoAplicable = (typeof _sueldoMinimoAplicable === 'function') ? _sueldoMinimoAplicable(t, periodo) : null;
    let avisoSueldoMinimo = '';
    if(minimoAplicable){
      // ✅ H10 — la jornada de referencia para el mínimo es la máxima legal
      // DEL PERÍODO (44/42/40h según Ley 21.561), no 45h fijas. Con 42h
      // (jornada completa hoy) corresponde el mínimo entero.
      const jornadaRef = vars.jornada_maxima_legal || _jornadaMaximaLegal(periodo);
      const horasSem = vars.horas_semanales || jornadaRef;
      const minimoProporcional = Math.round(minimoAplicable.monto * Math.min(horasSem, jornadaRef) / jornadaRef);
      if(vars.sueldo_base > 0 && vars.sueldo_base < minimoProporcional){
        avisoSueldoMinimo = `<span class="badge badge-amarillo" style="margin-left:4px;" title="Sueldo pactado $${vars.sueldo_base.toLocaleString('es-CL')} — mínimo legal proporcional a ${horasSem}h (tramo ${minimoAplicable.tramo}): $${minimoProporcional.toLocaleString('es-CL')}">⚠️ Bajo el mínimo</span>`;
      }
    }

    // ✅ Aviso de días sin clasificar (sin marca de Asistencia y sin
    // novedad) — se están descontando por defecto en este cálculo, así
    // que hay que verlo ANTES de generar, no como sorpresa después.
    // Clickeable — mismo patrón que ya usa Alertas para este caso
    // (irA + clasificarAusencia con la primera fecha pendiente).
    const sinClasificar = vars.dias_sin_clasificar || 0;
    const primeraFechaSinClasificar = (vars.fechas_sin_clasificar||[])[0] || '';
    // ✅ D3 (auditoría Descuentos) — si los descuentos superan lo que hay
    // para pagar, el líquido queda en $0 y la diferencia no se descuenta
    // en ninguna parte. Se avisa para ajustar la cuota antes de generar.
    const disponibleLiq = (liq.total_haberes || 0) + (liq.total_ajustes || 0);
    const excesoDesc = Math.round((liq.total_descuentos || 0) - disponibleLiq);
    const avisoExcesoDesc = excesoDesc > 0
      ? `<span class="badge badge-rojo" style="margin-left:4px;cursor:help;" title="Los descuentos ($${Math.round(liq.total_descuentos).toLocaleString('es-CL')}) superan lo que hay para pagar ($${Math.round(disponibleLiq).toLocaleString('es-CL')}). El líquido queda en $0 y $${excesoDesc.toLocaleString('es-CL')} no se descuentan en ninguna parte. Reduce la cuota en Descuentos antes de generar.">⚠️ Descuentos exceden $${excesoDesc.toLocaleString('es-CL')}</span>`
      : '';
    const v71 = _avisoVacacionesArt71(t.rut, periodo);
    const avisoVac71 = v71
      ? `<span class="badge badge-amarillo" style="margin-left:4px;cursor:help;" title="Tiene ${v71.dias} días corridos de vacaciones este mes y bonos variables (promedio ${_fmtPesos(v71.promedio)}/mes en los últimos 3 meses). Art. 71: corresponde pagarle el promedio por los días de vacaciones: ${v71.dias} × ${_fmtPesos(Math.round(v71.promedio/30))} = ${_fmtPesos(v71.monto)}. Regístralo en Bonos y Horas Extras como bono imponible con el detalle 'vacaciones Art. 71' y el aviso desaparece.">🏖️ Vacaciones Art. 71: ${_fmtPesos(v71.monto)}</span>`
      : '';
    const avisoSinClasificar = sinClasificar > 0
      ? `<span class="badge badge-amarillo" style="margin-left:4px;cursor:pointer;" title="Sin marca de asistencia ni novedad: ${(vars.fechas_sin_clasificar||[]).map(fmtFecha).join(', ')} — se están descontando como falta injustificada por defecto. Click para ir a clasificar el primer día pendiente." onclick="irA('ausencias'); setTimeout(() => { if(typeof clasificarAusencia==='function') clasificarAusencia('${t.rut}','${primeraFechaSinClasificar}'); }, 150);">⚠️ ${sinClasificar} sin clasificar</span>`
      : '';

    // ✅ Semáforo — ¿ya existe una liquidación GUARDADA para este
    // trabajador+período? (liquidaciones_guardadas es la fuente real,
    // no lo que se está calculando en vivo acá arriba). Si ya existe,
    // el botón "Generar" se reemplaza por "Recalcular" (con
    // confirmación) para no volver a pisarla en silencio.
    const est = _estadoLiquidacion(t.rut, periodo, liq);
    const yaGenerada = est.estado !== 'pendiente';
    // ✅ Cierre de mes — si esta empresa+período ya está cerrada, nada
    // de generar/recalcular acá — se reemplaza por un candado.
    const mesCerrado = (typeof esMesCerrado === 'function') && esMesCerrado(periodo, empresa || _empresaDelPeriodo(t.rut, periodo));
    // ✅ R1 — una liquidación generada queda BLOQUEADA 🔒: no se reemplaza
    // desde aquí. Si los datos cambiaron, 🟡 con la diferencia y el botón
    // "Reabrir para corregir" (con motivo e historial).
    const vTxt = est.guardada?.version > 1 ? ` v${est.guardada.version}` : '';
    // ✅ Diseño 2.0 — estado en su propia columna, con texto (opción B, 19-12-2026):
    // verde = lista · punteado = por generar · rojo = datos cambiaron (reabrir) · gris = mes cerrado
    const estadoLiq = mesCerrado
      ? `<span class="pill pill-cero" title="Mes cerrado — usa el botón Corrección en Libro de Remuneraciones para ajustar"><i class="ti ti-lock"></i> Mes cerrado</span>`
      : est.estado === 'desactualizada'
      ? `<span class="pill pill-mal" title="Generada ${_fmtPesos(est.guardada.liquido)} — con los datos actuales ${_fmtPesos(liq.liquido)}. Reábrela para corregir.">Datos cambiaron</span><div class="estado-sub">${est.textoDiferencia} · reabrir</div>`
      : yaGenerada
      ? `<span class="pill pill-ok" title="Generada y bloqueada — folio ${est.guardada.folio||''}${vTxt}">✓ Liquidación lista</span>${vTxt ? `<div class="estado-sub">versión${vTxt}</div>` : ''}`
      : `<span class="pill pill-pend" title="Todavía no se generó la liquidación de este período">Por generar</span>`;
    const botonAccion = mesCerrado
      ? `<span class="badge badge-gris" title="Mes cerrado — no se puede generar ni recalcular"><i class="ti ti-lock"></i></span>`
      : est.estado === 'desactualizada'
      ? `<button class="btn btn-danger btn-sm" onclick="reabrirLiquidacion('${t.rut}','${periodo}')" title="Reabrir para corregir (pide motivo y guarda historial)"><i class="ti ti-lock-open"></i> Reabrir</button>`
      : yaGenerada
      ? `<button class="btn btn-secondary btn-sm" onclick="verLiquidacion('${t.rut}','${periodo}')" title="Ver la liquidación generada"><i class="ti ti-file-text"></i> Liquidación</button>`
      : `<button class="btn btn-primary btn-sm" onclick="generarLiquidacionIndividualFila('${t.rut}')" title="Generar solo esta"><i class="ti ti-file-invoice"></i> Generar</button>`;

    const diasPag = Math.max(0, 30 - (vars.dias_a_descontar || 0));
    const bonosHE = bonos + horasExtra;
    // Datos para el Excel de detalle (dic 2026)
    const ffD = l => (l || []).map(f => f.slice(8, 10) + '-' + f.slice(5, 7)).join(', ');
    const faltasD = [..._diasNovedadLiq(liq, ['ausencia_injustificada','otro'], 'laboral'), ...(liq.fechas_sin_clasificar || []), ..._diasNovedadLiq(liq, ['permiso_sin_goce'], 'laboral')];
    const licD = _diasNovedadLiq(liq, ['licencia_medica']);
    const nLicD = (vars.dias_a_descontar||0) - (vars.dias_ausencia||0) - (vars.dias_fuera_contrato||0);
    const avisosTxt = [
      avisoSueldoMinimo ? 'Bajo el mínimo' : '',
      v71 ? `Vacaciones Art. 71: ${_fmtPesos(v71.monto)}` : '',
      sinClasificar > 0 ? `${sinClasificar} sin clasificar (${ffD(vars.fechas_sin_clasificar)})` : '',
      excesoDesc > 0 ? `Descuentos exceden ${_fmtPesos(excesoDesc)}` : '',
    ].filter(Boolean).join(' · ');
    const estadoKey = mesCerrado ? 'cerrado' : (est.estado === 'desactualizada' ? 'cambio' : (yaGenerada ? 'gen' : 'pend'));
    _repLiqDatos.push({ rut: t.rut, nombre: t.nombre, empresa: getEmpresaEmpleadora(vars.empresa_propia_id)?.razon_social || '',
      estadoKey, estado: { pend: 'Por generar', gen: 'Lista', cambio: 'Datos cambiaron', cerrado: 'Mes cerrado' }[estadoKey],
      diferencia: est.estado === 'desactualizada' ? (est.diferencia || 0) : null,
      folio: est.guardada ? `${est.guardada.folio || ''}${est.guardada.version > 1 ? ' v' + est.guardada.version : ''}` : '',
      diasPag, inasist: (vars.dias_ausencia || 0) ? `${vars.dias_ausencia}${faltasD.length ? ' (' + ffD(faltasD) + ')' : ''}` : '',
      licencia: nLicD > 0 ? `${nLicD}${licD.length ? ' (' + ffD(licD) + ')' : ''}` : '',
      sueldo: liq.sueldo_proporcional, bonosHE: bonos - (vars.asignacion_familiar || 0) + horasExtra, asig: vars.asignacion_familiar || 0,
      imponible: liq.total_haberes_imponibles, haberes: liq.total_haberes, afp: liq.monto_afp, salud: (liq.monto_salud || 0) + (liq.monto_salud_adicional || 0),
      otros: liq.total_desc_adicionales || 0, descuentos: liq.total_descuentos, liquido: liq.liquido, avisos: avisosTxt });
    return { estado: estadoKey === 'cerrado' ? 'gen' : estadoKey, liquido: liq.liquido, html: `<tr>
      <td><input type="checkbox" class="chk-rep-liq" data-rut="${t.rut}" ${yaGenerada || mesCerrado ? 'disabled title="Ya generada — no se vuelve a generar"' : ''} onchange="toggleCheckRepLiq('${t.rut}', this.checked)" style="accent-color:var(--verde);width:16px;height:16px;"></td>
      ${_celdaTrabRepLiq(t, _notaRepLiq(vars, periodo))}
      <td style="text-align:center;">${diasPag}</td>
      <td style="text-align:right;">${_fmtPesos(liq.sueldo_proporcional)}</td>
      <td style="text-align:right;">${bonosHE>0 ? _fmtPesos(bonosHE) : '—'}</td>
      <td style="text-align:right;color:var(--rojo);">${descuentos_>0 ? '-' + _fmtPesos(descuentos_) : '—'}</td>
      <td style="text-align:right;font-weight:700;">${_fmtPesos(liq.liquido)}</td>
      <td>${estadoLiq}</td>
      <td>${avisoSueldoMinimo}${avisoVac71}${avisoSinClasificar}${avisoExcesoDesc}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" onclick="previsualizarLiquidacion('${t.rut}')" title="Vista previa sin guardar"><i class="ti ti-eye"></i> Ver</button>
        ${botonAccion}
      </td>
    </tr>` };
  });
  filas.forEach(f => { if(f.estado === 'error') return; resumen.total++; resumen[f.estado]++; resumen.liquido += f.liquido || 0; });
  _renderKPIsRepLiq(resumen);
  const visibles = _repLiqFiltro ? filas.filter(f => f.estado === _repLiqFiltro) : filas;
  _repLiqDatos = _repLiqFiltro ? _repLiqDatos.filter(x => (x.estadoKey === 'cerrado' ? 'gen' : x.estadoKey) === _repLiqFiltro) : _repLiqDatos;
  const nCambio = filas.filter(f => f.estado === 'cambio').length;
  const bRec = document.getElementById('btn-recalcular-cambios');
  if(bRec){ bRec.style.display = nCambio ? '' : 'none'; const tx = document.getElementById('txt-recalcular-cambios'); if(tx) tx.textContent = `Recalcular las que cambiaron (${nCambio})`; }
  const aviso = document.getElementById('rep-liq-aviso-tarjeta');
  if(aviso){
    const nom = { pend: 'Por generar', gen: 'Generadas al día', cambio: 'Datos cambiaron' }[_repLiqFiltro];
    aviso.style.display = nom ? 'flex' : 'none';
    aviso.innerHTML = nom ? `<span>Mostrando solo: <strong>${nom}</strong></span><button type="button" class="ce-limpiar" onclick="_repLiqTarjeta('${_repLiqFiltro}')">Ver todos</button>` : '';
  }
  tbody.innerHTML = visibles.length ? visibles.map(f => f.html).join('')
    : `<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--texto3);">${({ gen: 'No hay liquidaciones generadas al día este mes', cambio: '✅ Ninguna liquidación generada tiene datos cambiados' })[_repLiqFiltro] || '✅ No quedan liquidaciones por generar'}</td></tr>`;
}

/* ── Dic 2026 — piezas del rediseño de "Generar liquidaciones" ── */
let _repLiqFiltro = '';
let _repLiqDatos = [];   // filas visibles, para el Excel de detalle
function _repLiqTarjeta(k){ _repLiqFiltro = _repLiqFiltro === k ? '' : k; renderReporteLiquidaciones(); }
function limpiarFiltrosRepLiq(){
  ['rep-liq-buscar', 'rep-liq-empresa'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  _repLiqFiltro = ''; renderReporteLiquidaciones();
}
function moverMesLiq(n){
  const el = document.getElementById('rep-liq-periodo');
  if(!el.value){ const h = new Date(); el.value = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}`; }
  const [y, m] = el.value.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  el.value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  renderReporteLiquidaciones();
  if(typeof _actualizarBadgeLiquidacionesEmitidas === 'function') _actualizarBadgeLiquidacionesEmitidas();
}
function _repLiqMesLabel(){
  const p = document.getElementById('rep-liq-periodo')?.value, lbl = document.getElementById('rep-liq-mes-label');
  if(!lbl) return;
  if(!p){ lbl.textContent = '—'; return; }
  const M = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const [y, m] = p.split('-').map(Number); lbl.textContent = `${M[m - 1]} ${y}`;
}
function _renderKPIsRepLiq(r){
  const wrap = document.getElementById('liq-gen-kpis');
  if(!wrap) return;
  r = r || { total: 0, pend: 0, gen: 0, cambio: 0, liquido: 0 };
  const fijo = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></div>`;
  const filtro = (k, l, v, sub, c) => `<button type="button" class="kpi kpi-filtro${_repLiqFiltro === k ? ' on' : ''}" onclick="_repLiqTarjeta('${k}')" title="${_repLiqFiltro === k ? 'Quitar filtro' : 'Ver solo estos'}"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></button>`;
  wrap.innerHTML = fijo('Trabajadores', r.total, 'con contrato en el mes', 'var(--t-acento)')
    + filtro('pend', 'Por generar', r.pend, 'liquidaciones', 'var(--t-aviso)')
    + filtro('gen', 'Generadas', r.gen, 'al día', 'var(--t-ok)')
    + filtro('cambio', 'Datos cambiaron', r.cambio || 0, 'generadas con cambios', 'var(--t-peligro)')
    + fijo('Total líquido', _fmtPesos(r.liquido), 'estimado', 'var(--t-acento)');
}
function _celdaTrabRepLiq(t, nota){
  return `<td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t.nombre}</div><div class="tf-rut">${t.rut}${nota ? ' · ' + nota : ''}</div></td>`;
}
/* ── Excel de detalle (lo que se ve en pantalla) ── */
function exportarReporteLiquidacionesExcel(){
  renderReporteLiquidaciones();
  const periodo = document.getElementById('rep-liq-periodo')?.value || '';
  if(!_repLiqDatos.length){ toast('⚠️ No hay filas para exportar con estos filtros', 'error'); return; }
  if(typeof XLSX === 'undefined'){ toast('⚠️ No se pudo cargar la librería de Excel', 'error'); return; }
  const M = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const [y, mm] = periodo.split('-').map(Number), mesTxt = `${M[mm - 1]} ${y}`;
  const head = ['Mes','Empresa','RUT','Nombre','Estado','Diferencia','Folio','Días pagados','Días de inasistencia','Días de licencia','Sueldo del mes','Bonos y horas extra','Asignación familiar','Total imponible','Total haberes','AFP','Salud','Anticipos y cuotas','Total descuentos','Líquido','Avisos'];
  const rows = _repLiqDatos.map(x => [mesTxt, x.empresa, x.rut, x.nombre, x.estado, x.diferencia, x.folio, x.diasPag, x.inasist, x.licencia, x.sueldo, x.bonosHE, x.asig, x.imponible, x.haberes, x.afp, x.salud, x.otros, x.descuentos, x.liquido, x.avisos]);
  const sum = i => rows.reduce((s, r) => s + (+r[i] || 0), 0);
  rows.push(['Total', '', '', `${rows.length} trabajador${rows.length === 1 ? '' : 'es'}`, '', '', '', '', '', '', sum(10), sum(11), sum(12), sum(13), sum(14), sum(15), sum(16), sum(17), sum(18), sum(19), '']);
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws['!cols'] = [10,30,13,32,16,11,18,9,22,22,13,13,12,13,13,11,11,13,13,13,40].map(w => ({ wch: w }));
  const fmt = '"$"#,##0;-"$"#,##0;"—"';
  for(let r = 1; r <= rows.length; r++) [5,10,11,12,13,14,15,16,17,18,19].forEach(c => { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if(cell && typeof cell.v === 'number') cell.z = fmt; });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Liquidaciones');
  XLSX.writeFile(wb, `Liquidaciones_${periodo}_${nombreArchivoEmpresa(document.getElementById('rep-liq-empresa')?.value || '')}.xlsx`);
}

/* ── Recalcular SOLO las generadas cuyos datos cambiaron ── */
function abrirRecalcularCambios(){
  const periodo = document.getElementById('rep-liq-periodo')?.value || '';
  renderReporteLiquidaciones();
  const filtroAnt = _repLiqFiltro; _repLiqFiltro = ''; renderReporteLiquidaciones();
  const lista = _repLiqDatos.filter(x => x.estadoKey === 'cambio');
  _repLiqFiltro = filtroAnt; renderReporteLiquidaciones();
  if(!lista.length){ toast('✅ Ninguna liquidación generada tiene datos cambiados', 'exito'); return; }
  document.getElementById('modal-reabrir-liq')?.remove();
  const ov = document.createElement('div');
  ov.id = 'modal-reabrir-liq';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:3000;';
  ov.innerHTML = `<div style="background:#fff;border-radius:10px;max-width:780px;width:94%;padding:20px 22px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-height:90vh;overflow:auto;">
    <div style="font-size:16px;font-weight:700;margin-bottom:4px;">Recalcular las que cambiaron (${lista.length})</div>
    <div style="font-size:14px;color:var(--texto2);margin-bottom:10px;">${getNombreMes(periodo)} · solo estas liquidaciones; las demás no se tocan.</div>
    <table class="tabla" style="min-width:0;width:100%;margin-bottom:12px;"><thead><tr><th>Trabajador</th><th style="text-align:right;white-space:nowrap;">Generada</th><th style="text-align:right;white-space:nowrap;">Con datos actuales</th></tr></thead><tbody>
      ${lista.map(x => { const md = _motivoDetectado(x.rut, periodo); return `<tr><td>${x.nombre}<div class="tf-rut">${x.rut}</div>
        <div style="font-size:12.5px;color:${md.lista.length ? 'var(--t-acento-osc, #1e5a6b)' : 'var(--t-aviso)'};margin-top:2px;">${md.lista.length ? md.lista.map(m => { const et = MOTIVOS_REAPERTURA[m.tipo].split(' (')[0]; return m.texto.startsWith(et) ? `<strong>${et}</strong>${m.texto.slice(et.length)}` : `<strong>${et}:</strong> ${m.texto}`; }).join('<br>') : 'No se identificó el cambio: escríbelo en el detalle'}</div></td>
        <td style="text-align:right;white-space:nowrap;">${_fmtPesos(x.liquido - (x.diferencia || 0))}</td><td style="text-align:right;font-weight:700;white-space:nowrap;">${_fmtPesos(x.liquido)}</td></tr>`; }).join('')}
    </tbody></table>
    <div class="form-group"><label>Detalle (opcional)</label>
      <textarea id="reabrir-motivo" rows="2" placeholder="Algo más que quieras dejar en el historial"></textarea>
      <div style="font-size:12.5px;color:var(--texto3);margin-top:3px;">El motivo de cada liquidación se detectó solo y queda en su historial.</div></div>
    <div style="font-size:11.5px;color:var(--texto3);margin-bottom:12px;">Cada una conserva su folio, sube de versión y guarda la anterior en su historial. Si ya se pagaron, entrega la nueva versión a cada trabajador.</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modal-reabrir-liq').remove()">Cancelar</button>
      <button class="btn btn-primary btn-sm" onclick="_confirmarRecalcularCambios()"><i class="ti ti-refresh"></i> Recalcular ${lista.length}</button>
    </div></div>`;
  document.body.appendChild(ov);
}
function _confirmarRecalcularCambios(){
  const periodo = document.getElementById('rep-liq-periodo')?.value || '';
  const texto = (document.getElementById('reabrir-motivo')?.value || '').trim();
  if(!_verificarPreCondiciones(periodo)) return;
  const ruts = (liquidaciones_guardadas || []).filter(l => l.periodo === periodo).map(l => l.rut)
    .filter(rut => !(typeof esMesCerrado === 'function' && esMesCerrado(periodo, _empresaDelPeriodo(rut, periodo))))
    .filter(rut => _estadoLiquidacion(rut, periodo).estado === 'desactualizada');
  // ✅ dic 2026 — motivo detectado por trabajador; si alguno no se
  // identificó, el detalle es obligatorio.
  const motivos = {}; ruts.forEach(rut => motivos[rut] = _motivoDetectado(rut, periodo));
  if(ruts.some(r => !motivos[r].lista.length) && texto.length < 5){ toast('⚠️ Hay un cambio que no se identificó: escribe el detalle', 'error'); return; }
  let ok = 0, err = 0;
  ruts.forEach(rut => {
    const m = motivos[rut];
    const l = calcularYGuardarLiquidacion(rut, periodo, { reapertura: { tipo: m.tipo || 'otro', motivo: [m.texto, texto].filter(Boolean).join(' — ') } });
    if(l.error) err++; else ok++;
  });
  document.getElementById('modal-reabrir-liq')?.remove();
  toast(`✅ ${ok} liquidación${ok === 1 ? '' : 'es'} recalculada${ok === 1 ? '' : 's'} (nueva versión)${err ? ` · ${err} con error` : ''}`, err ? 'error' : 'exito');
  _actualizarBadgeLiquidacionesEmitidas();
  renderReporteLiquidaciones();
}

/* Nota corta de lo que tiene el mes (licencia, faltas, ingreso, término, horas extra…) */
function _notaRepLiq(v, periodo){
  const n = [], ff = f => f ? f.slice(8, 10) + '-' + f.slice(5, 7) : '';
  const c = typeof _getContratoVigente === 'function' ? _getContratoVigente(v.rut, periodo) : null;
  if(c?.fecha_inicio && c.fecha_inicio.slice(0, 7) === periodo && c.fecha_inicio.slice(8) !== '01') n.push('ingreso ' + ff(c.fecha_inicio));
  if(c?.fecha_termino && c.fecha_termino.slice(0, 7) === periodo) n.push('término ' + ff(c.fecha_termino));
  if(v.dias_licencia_medica) n.push(`licencia ${v.dias_licencia_medica} día${v.dias_licencia_medica === 1 ? '' : 's'}`);
  if(v.dias_ausencia) n.push(`${v.dias_ausencia} día${v.dias_ausencia === 1 ? '' : 's'} sin pago`);
  if(v.horas_permiso_sin_goce) n.push(`${String(v.horas_permiso_sin_goce).replace('.', ',')} h sin goce`);
  const he = (v.horas_extra || []).reduce((s, h) => s + (h.horas || 0), 0);
  if(he) n.push(`${String(he).replace('.', ',')} h extra`);
  if(v.dias_vacaciones) n.push(`vacaciones ${v.dias_vacaciones} día${v.dias_vacaciones === 1 ? '' : 's'}`);
  if(v.asignacion_familiar) n.push('asig. familiar');
  return n.join(' · ');
}

function toggleCheckRepLiq(rut, checked){
  if(checked) _seleccionadosRepLiq.add(rut);
  else _seleccionadosRepLiq.delete(rut);
  _actualizarBotonGenerarSeleccionadas();
}

function toggleSeleccionarTodosRepLiq(checked){
  document.querySelectorAll('.chk-rep-liq').forEach(el => {
    el.checked = checked;
    if(checked) _seleccionadosRepLiq.add(el.dataset.rut);
    else _seleccionadosRepLiq.delete(el.dataset.rut);
  });
  _actualizarBotonGenerarSeleccionadas();
}

function _actualizarBotonGenerarSeleccionadas(){
  const btn = document.getElementById('btn-generar-seleccionadas');
  const txt = document.getElementById('txt-generar-seleccionadas');
  const btnVer = document.getElementById('btn-ver-seleccionadas');
  const txtVer = document.getElementById('txt-ver-seleccionadas');
  const n = _seleccionadosRepLiq.size;
  if(btn) btn.disabled = n === 0;
  if(txt) txt.textContent = n === 0 ? 'Generar liquidaciones seleccionadas'
    : n === 1 ? 'Generar liquidación seleccionada (1)'
    : `Generar liquidaciones seleccionadas (${n})`;
  if(btnVer) btnVer.disabled = n === 0;
  if(txtVer) txtVer.textContent = n <= 1 ? 'Ver seleccionadas' : `Ver seleccionadas (${n})`;
}

/* Vista previa masiva — recorre con ◀▶ las liquidaciones de los
   trabajadores tildados, calculadas al vuelo, SIN guardar nada.
   Para revisar antes de confirmar "Generar liquidaciones seleccionadas". */
function verSeleccionadas(){
  const periodo = document.getElementById('rep-liq-periodo')?.value;
  if(!periodo || !_seleccionadosRepLiq.size) return;
  if(!_verificarPreCondiciones(periodo)) return;

  const lista = [..._seleccionadosRepLiq].map(rut => {
    const vars = construirVariablesRemuneracion(rut, periodo);
    return vars.error ? null : calcularLiquidacion(vars, periodo);
  }).filter(Boolean);

  if(!lista.length){ toast('⚠️ No se pudo calcular ninguna de las seleccionadas', 'error'); return; }

  lista.sort((a,b) => a.nombre?.localeCompare(b.nombre));
  _listaLiqActual = lista;
  _indiceLiqActual = 0;
  _mostrarModalLiquidacion(lista[0], true); // guardada:true solo para activar la navegación ◀▶ — el HTML igual muestra "vista previa, no guardada" porque estas liq no están en liquidaciones_guardadas
}

function generarLiquidacionIndividualFila(rut){
  const periodo = document.getElementById('rep-liq-periodo')?.value;
  if(!periodo || !_verificarPreCondiciones(periodo)) return;
  if((typeof esMesCerrado === 'function') && esMesCerrado(periodo, _empresaDelPeriodo(rut, periodo))){
    toast('🔒 Este mes ya está cerrado para esta empresa — usa "Corrección" en Libro de Remuneraciones','error'); return;
  }
  // ✅ R1 — nunca reemplaza una ya generada
  if(liquidaciones_guardadas.some(l => l.rut === rut && l.periodo === periodo)){
    toast('🔒 Esta liquidación ya está generada. Si los datos cambiaron, usa "Reabrir para corregir"', 'error'); renderReporteLiquidaciones(); return;
  }
  const liq = calcularYGuardarLiquidacion(rut, periodo);
  if(liq.error){ toast(`❌ ${liq.error}`, 'error'); return; }
  toast(`✅ Liquidación generada — ${liq.nombre}`, 'exito');
  _actualizarBadgeLiquidacionesEmitidas();
  renderReporteLiquidaciones(); // ✅ refresca el semáforo de esta fila (🔴→🟢)
}

/* ✅ Recalcular — para cuando YA existe una liquidación guardada y hay
   que corregirla (ej. se agregó un bono que faltaba, se corrigió una
   ausencia). A diferencia de "Generar" (que no pregunta nada), acá se
   pide confirmación explícita porque se va a REEMPLAZAR la liquidación
   ya generada — mismo motor de cálculo de siempre
   (calcularYGuardarLiquidacion ya reusa el folio original, ver BL-061),
   solo que ahora el usuario sabe conscientemente que está pisando algo
   que ya existía, en vez de que pase en silencio. Bloqueado si el mes
   ya está cerrado — la corrección de un mes cerrado se hace vía
   "Corrección" (ajuste al mes siguiente), nunca recalculando el viejo. */
/* ✅ R1 + H5-B — Estado de la liquidación de un trabajador en un período:
   'pendiente' (no generada), 'generada' (bloqueada, coincide con los
   datos) o 'desactualizada' (los datos cambiaron desde que se generó:
   bono, falta, descuento, licencia, ajuste…). `vivo` es el cálculo
   actual si ya se tiene a mano. */
function _estadoLiquidacion(rut, periodo, vivo){
  const guardada = (liquidaciones_guardadas || []).find(l => l.rut === rut && l.periodo === periodo);
  if(!guardada) return { estado: 'pendiente' };
  let actual = vivo;
  if(!actual){
    const vars = construirVariablesRemuneracion(rut, periodo);
    if(vars.error) return { estado: 'generada', guardada };
    actual = calcularLiquidacion(vars, periodo);
  }
  const campos = ['liquido','total_haberes','total_descuentos','total_haberes_imponibles'];
  const cambio = campos.some(c => Math.round(actual[c] || 0) !== Math.round(guardada[c] || 0));
  if(!cambio) return { estado: 'generada', guardada };
  const dif = Math.round((actual.liquido || 0) - (guardada.liquido || 0));
  return { estado: 'desactualizada', guardada, actual, diferencia: dif,
           textoDiferencia: dif === 0 ? 'mismo líquido, cambió el detalle' : `${dif > 0 ? '+' : '−'}${_fmtPesos(Math.abs(dif))} líquido` };
}
function _fmtPesos(v){ return '$' + Math.round(v || 0).toLocaleString('es-CL'); }

const MOTIVOS_REAPERTURA = {
  finiquito:  'Finiquito (término de contrato)',
  haber:      'Bono o haber (agregado, corregido o eliminado)',
  asistencia: 'Asistencia o falta',
  descuento:  'Descuento (anticipo, préstamo u otro)',
  ausencia:   'Licencia, permiso o vacaciones',
  ajuste:     'Ajuste por corrección de un mes cerrado',
  contrato:   'Contrato o anexo (sueldo, fechas, jornada)',
  otro:       'Otro',
};

/* ✅ dic 2026 — Detecta QUÉ cambió entre la liquidación guardada y la
   que resulta con los datos actuales, para poner el motivo solo.
   Devuelve [{ tipo, texto }] (tipo = clave de MOTIVOS_REAPERTURA). */
function _detectarMotivosCambio(g, a, rut, periodo){
  const out = [];
  const add = (tipo, texto) => { const o = out.find(x => x.tipo === tipo); if(o){ if(!o.texto.includes(texto)) o.texto += '; ' + texto; } else out.push({ tipo, texto }); };
  if(!g || !a) return out;
  const n = v => Math.round(+v || 0);
  const nd = v => +(+v || 0).toFixed(2);
  const firma = (arr, f) => JSON.stringify((arr || []).map(f).sort());
  const suma = (arr, k) => (arr || []).reduce((s, x) => s + n(x[k]), 0);
  const dias = v => `${String(nd(v)).replace('.', ',')} día${nd(v) === 1 ? '' : 's'}`;
  const fin = (typeof finiquitos_guardados !== 'undefined' ? finiquitos_guardados : [])
    .find(f => f.rut === rut && (f.fecha_termino || '').slice(0,7) === periodo);
  const cambioContrato = (g.dias_contrato_mes ?? 30) !== (a.dias_contrato_mes ?? 30);
  // Finiquito o vigencia del contrato
  if(cambioContrato){
    if(fin) add('finiquito', `Finiquito: término el ${fmtFecha(fin.fecha_termino)} (${fin.causal_label || fin.causal || ''})`);
    else add('contrato', `Días de contrato en el mes: ${g.dias_contrato_mes ?? 30} → ${a.dias_contrato_mes ?? 30}`);
  }
  if(n(g.gratificacion) !== n(a.gratificacion)){
    if(a.gratificacion_art52 && fin) add('finiquito', `gratificación proporcional ${_fmtPesos(a.gratificacion)}`);
    else add('otro', `Gratificación ${_fmtPesos(g.gratificacion)} → ${_fmtPesos(a.gratificacion)}`);
  }
  if(n(g.sueldo_base) !== n(a.sueldo_base)) add('contrato', `Sueldo base ${_fmtPesos(g.sueldo_base)} → ${_fmtPesos(a.sueldo_base)}`);
  // Bonos, haberes y horas extra
  if(firma(g.haberes_variables, h => `${h.tipo}|${n(h.monto)}`) !== firma(a.haberes_variables, h => `${h.tipo}|${n(h.monto)}`))
    add('haber', `Bonos y haberes ${_fmtPesos(suma(g.haberes_variables, 'monto'))} → ${_fmtPesos(suma(a.haberes_variables, 'monto'))}`);
  if(firma(g.horas_extra, h => `${nd(h.horas)}|${n(h.monto_imponible)}`) !== firma(a.horas_extra, h => `${nd(h.horas)}|${n(h.monto_imponible)}`))
    add('haber', `Horas extra ${_fmtPesos(suma(g.horas_extra, 'monto_imponible'))} → ${_fmtPesos(suma(a.horas_extra, 'monto_imponible'))}`);
  // Descuentos
  if(firma(g.descuentos_adicionales, d => `${d.tipo}|${n(d.monto)}`) !== firma(a.descuentos_adicionales, d => `${d.tipo}|${n(d.monto)}`))
    add('descuento', `Descuentos ${_fmtPesos(suma(g.descuentos_adicionales, 'monto'))} → ${_fmtPesos(suma(a.descuentos_adicionales, 'monto'))}`);
  // Licencias y permisos
  if(nd(g.dias_licencia_medica) !== nd(a.dias_licencia_medica)) add('ausencia', `Licencia médica: ${dias(g.dias_licencia_medica)} → ${dias(a.dias_licencia_medica)}`);
  if(nd(g.dias_permiso_sin_goce) !== nd(a.dias_permiso_sin_goce)) add('ausencia', `Permiso sin goce: ${dias(g.dias_permiso_sin_goce)} → ${dias(a.dias_permiso_sin_goce)}`);
  if(nd(g.horas_permiso_sin_goce) !== nd(a.horas_permiso_sin_goce)) add('ausencia', `Permiso por horas: ${String(nd(g.horas_permiso_sin_goce)).replace('.', ',')} h → ${String(nd(a.horas_permiso_sin_goce)).replace('.', ',')} h`);
  // Asistencia (si cambió el contrato, los días fuera de contrato ya lo explican)
  if(!cambioContrato){
    if(nd(g.dias_ausencia) !== nd(a.dias_ausencia)) add('asistencia', `Faltas: ${dias(g.dias_ausencia)} → ${dias(a.dias_ausencia)}`);
    if(nd(g.dias_sin_clasificar) !== nd(a.dias_sin_clasificar)) add('asistencia', `Días por revisar: ${dias(g.dias_sin_clasificar)} → ${dias(a.dias_sin_clasificar)}`);
  }
  // Ajustes de meses cerrados y asignación familiar
  if(n(g.total_ajustes) !== n(a.total_ajustes)) add('ajuste', `Ajuste ${_fmtPesos(g.total_ajustes)} → ${_fmtPesos(a.total_ajustes)}`);
  if(n(g.asignacion_familiar) !== n(a.asignacion_familiar)) add('otro', `Asignación familiar ${_fmtPesos(g.asignacion_familiar)} → ${_fmtPesos(a.asignacion_familiar)} (cargas en la ficha)`);
  return out;
}
/* Texto y clave para guardar en el historial */
function _motivoDetectado(rut, periodo, est){
  const e = est || _estadoLiquidacion(rut, periodo);
  const m = e.estado === 'desactualizada' ? _detectarMotivosCambio(e.guardada, e.actual, rut, periodo) : [];
  return { lista: m, tipo: m.map(x => x.tipo).join('+'), texto: m.map(x => x.texto).join(' · ') };
}

/* ✅ R1 — Reabrir una liquidación generada para corregirla: pide motivo,
   recalcula con los datos actuales, conserva el folio, sube la versión
   y guarda el historial (versión anterior, montos, motivo, fecha y
   usuario). */
function reabrirLiquidacion(rut, periodo){
  if((typeof esMesCerrado === 'function') && esMesCerrado(periodo, _empresaDelPeriodo(rut, periodo))){
    toast('🔒 Este mes ya está cerrado — usa "Corrección" en Libro de Remuneraciones para ajustarlo en el mes siguiente','error'); return;
  }
  const est = _estadoLiquidacion(rut, periodo);
  if(est.estado === 'pendiente'){ toast('⚠️ Esta liquidación todavía no se genera', 'error'); return; }
  const nombre = trabajadores.find(x => x.rut === rut)?.nombre || rut;
  const prev = document.getElementById('modal-reabrir-liq'); if(prev) prev.remove();
  const ov = document.createElement('div');
  ov.id = 'modal-reabrir-liq';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:3000;';
  ov.innerHTML = `<div style="background:#fff;border-radius:10px;max-width:460px;width:92%;padding:20px 22px;box-shadow:0 10px 30px rgba(0,0,0,.25);">
    <div style="font-size:16px;font-weight:700;margin-bottom:4px;">Reabrir liquidación para corregir</div>
    <div style="font-size:14.5px;color:var(--texto2);margin-bottom:12px;">${nombre} · ${getNombreMes(periodo)} · folio ${est.guardada.folio || '—'}${est.guardada.version > 1 ? ' v' + est.guardada.version : ''}</div>
    ${est.estado === 'desactualizada' ? `<div style="font-size:14.5px;background:var(--t-aviso-sua);border:1px solid #F0D29A;border-radius:6px;padding:8px 10px;margin-bottom:12px;">Generada: <b>${_fmtPesos(est.guardada.liquido)}</b> → con los datos actuales: <b>${_fmtPesos(est.actual.liquido)}</b></div>` : ''}
    ${(() => { const md = _motivoDetectado(rut, periodo, est); const sel = md.lista[0]?.tipo || '';
      return `<div class="form-group"><label>Motivo${md.lista.length ? ' (detectado)' : ''}</label>
      <select id="reabrir-motivo-tipo"><option value="">— Selecciona —</option>${Object.entries(MOTIVOS_REAPERTURA).map(([k,v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="form-group"><label>Detalle</label>
      <textarea id="reabrir-motivo" rows="2" placeholder="Ej.: bono de producción de la semana 3 no estaba cargado">${md.texto.replace(/</g, '&lt;')}</textarea></div>`; })()}
    <div style="font-size:11.5px;color:var(--texto3);margin-bottom:12px;">Se recalcula con los datos actuales, conserva el folio, sube la versión y guarda la anterior en el historial. Si ya se pagó, entrega la nueva versión al trabajador.</div>
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modal-reabrir-liq').remove()">Cancelar</button>
      <button class="btn btn-primary btn-sm" onclick="_confirmarReapertura('${rut}','${periodo}')"><i class="ti ti-refresh"></i> Recalcular nueva versión</button>
    </div></div>`;
  document.body.appendChild(ov);
}

function _confirmarReapertura(rut, periodo, motivoTipo, motivoTexto){
  const tipo  = motivoTipo  ?? document.getElementById('reabrir-motivo-tipo')?.value;
  const texto = (motivoTexto ?? document.getElementById('reabrir-motivo')?.value ?? '').trim();
  if(!tipo){ toast('⚠️ Selecciona el motivo', 'error'); return false; }
  if(texto.length < 5){ toast('⚠️ Escribe el detalle de la corrección', 'error'); return false; }
  if(!_verificarPreCondiciones(periodo)) return false;
  const liq = calcularYGuardarLiquidacion(rut, periodo, { reapertura: { tipo, motivo: texto } });
  if(liq.error){ toast(`❌ ${liq.error}`, 'error'); return false; }
  document.getElementById('modal-reabrir-liq')?.remove();
  toast(`✅ ${liq.nombre} — liquidación corregida (versión ${liq.version})`, 'exito');
  _actualizarBadgeLiquidacionesEmitidas();
  renderReporteLiquidaciones();
  return true;
}

/* Antes "Recalcular" reemplazaba directo; ahora pasa por "Reabrir". */
function recalcularLiquidacion(rut, periodo){ return reabrirLiquidacion(rut, periodo); }

/* ✅ R1 — aviso al registrar un dato (bono, falta, descuento, horas
   extra) en un mes cuya liquidación ya está generada. */
function _avisoLiquidacionGenerada(rut, periodos){
  const lista = [...new Set([].concat(periodos).filter(Boolean).map(p => String(p).slice(0,7)))];
  const gen = lista.filter(p => (liquidaciones_guardadas || []).some(l => l.rut === rut && l.periodo === p));
  if(gen.length)
    toast(`⚠️ ${gen.map(getNombreMes).join(', ')} ya tiene liquidación generada: para que este cambio se refleje hay que reabrirla ("Reabrir para corregir" en Generar Liquidaciones)`, 'error');
}


function generarLiquidacionesSeleccionadas(){
  const periodo = document.getElementById('rep-liq-periodo')?.value;
  const empresa = document.getElementById('rep-liq-empresa')?.value;
  if(!periodo || !_verificarPreCondiciones(periodo)) return;
  if(!_seleccionadosRepLiq.size){ toast('⚠️ Selecciona al menos un trabajador','error'); return; }
  if(empresa && (typeof esMesCerrado === 'function') && esMesCerrado(periodo, empresa)){
    toast('🔒 Este mes ya está cerrado para esta empresa — usa "Corrección" en Libro de Remuneraciones','error'); return;
  }

  // ✅ R1 (auditoría Remuneraciones, 30-10-2026) — solo genera las
  // PENDIENTES. Antes reemplazaba sin preguntar las ya generadas (un
  // finiquitado a mitad de mes podía quedar con otro monto que el ya
  // pagado). Las generadas quedan bloqueadas; se corrigen con "Reabrir".
  let ok = 0, errores = 0, saltadas = 0;
  _seleccionadosRepLiq.forEach(rut => {
    if(liquidaciones_guardadas.some(l => l.rut === rut && l.periodo === periodo)){ saltadas++; return; }
    if(!empresa && typeof esMesCerrado === 'function' && esMesCerrado(periodo, _empresaDelPeriodo(rut, periodo))){ saltadas++; return; }
    const liq = calcularYGuardarLiquidacion(rut, periodo);
    if(liq.error) errores++; else ok++;
  });

  toast(`✅ ${ok} liquidación${ok===1?'':'es'} generada${ok===1?'':'s'}${errores?` — ${errores} con error`:''}${saltadas?` — ${saltadas} ya estaba${saltadas===1?'':'n'} generada${saltadas===1?'':'s'} y no se modific${saltadas===1?'ó':'aron'}`:''}`, errores ? 'error' : 'exito');
  _actualizarBadgeLiquidacionesEmitidas();
  const selEmit = document.getElementById('liq-periodo-selector');
  if(selEmit) selEmit.value = periodo;
  switchTabRemuneraciones('emitidas');
}

function _actualizarBadgeLiquidacionesEmitidas(){
  const periodo = document.getElementById('rep-liq-periodo')?.value || document.getElementById('liq-periodo-selector')?.value;
  const badge = document.getElementById('badge-tab-liq-emitidas');
  if(badge) badge.textContent = liquidaciones_guardadas.filter(l => l.periodo===periodo).length;
}

function _poblarSelectsLiquidacion(){
  const selEmpresa = document.getElementById('liq-filtro-mandante');
  if(selEmpresa){
    const val = selEmpresa.value;
    selEmpresa.innerHTML = '<option value="">Todas las empresas</option>'
      + (empresas_propias||[]).map(e => `<option value="${e.id}">${e.nombre||e.razon_social}</option>`).join('');
    if(val) selEmpresa.value = val;
  }
  const selRep = document.getElementById('rep-liq-empresa');
  if(selRep){
    const val = selRep.value;
    {
      selRep.innerHTML = '<option value="">Todas</option>'
        + (empresas_propias||[]).map(e => `<option value="${e.id}">${e.nombre||e.razon_social}</option>`).join('');
      if(val) selRep.value = val;
    }
  }
}

/* ── VERIFICACIONES PREVIAS ─────────────────────────────── */
function _verificarPreCondiciones(periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind){
    toast(`⚠️ No hay indicadores previsionales para ${getNombreMes(periodo)} — regístralos primero`, 'error');
    return false;
  }
  const trabActivos = trabajadores.filter(t => t.estado === 'activo');
  if(!trabActivos.length){
    toast('⚠️ No hay trabajadores activos en el sistema', 'error');
    return false;
  }
  return true;
}

/* ── CALCULAR PREVIEW (sin guardar) ─────────────────────── */
function previsualizarLiquidacion(rut){
  const periodo = document.getElementById('rep-liq-periodo')?.value || document.getElementById('liq-periodo-selector')?.value;
  if(!periodo){ toast('⚠️ Selecciona el período primero', 'error'); return; }
  if(!_verificarPreCondiciones(periodo)) return;

  const vars = construirVariablesRemuneracion(rut, periodo);
  if(vars.error){ toast(`❌ ${vars.error}`, 'error'); return; }

  const liq = calcularLiquidacion(vars, periodo);
  if(liq.error){ toast(`❌ ${liq.error}`, 'error'); return; }

  _liquidacionPreview = liq;
  _mostrarModalLiquidacion(liq, false);
}

/* previsualizarLiquidacionSeleccionada() se sacó junto con el resto —
   ver nota más abajo. */

/* ── CALCULAR Y GUARDAR ─────────────────────────────────── */
function calcularYGuardarLiquidacion(rut, periodo, opciones = {}){
  const vars = construirVariablesRemuneracion(rut, periodo);
  if(vars.error) return { error: vars.error };
  const liq  = calcularLiquidacion(vars, periodo);
  if(liq.error) return { error: liq.error };

  // ✅ Corregido — antes se generaba un folio NUEVO cada vez que se
  // recalculaba una liquidación ya existente (ej. para corregir un
  // error), dejando folios huérfanos y pudiendo repetir el mismo folio
  // en otro trabajador distinto. Ahora: si ya existía para este rut+
  // período, se reusa su folio — es la misma liquidación, corregida,
  // no un documento nuevo.
  const idx = liquidaciones_guardadas.findIndex(l => l.rut === rut && l.periodo === periodo);
  liq.folio          = idx >= 0 ? liquidaciones_guardadas[idx].folio : _generarFolio(periodo);
  liq.fecha_emision  = hoyISO();
  liq.estado         = 'generada';
  // ✅ R1 — versión e historial de reaperturas
  if(idx >= 0){
    const ant = liquidaciones_guardadas[idx];
    liq.version   = (ant.version || 1) + 1;
    liq.historial = [...(ant.historial || []), {
      version: ant.version || 1, fecha_emision: ant.fecha_emision || '',
      liquido: ant.liquido, total_haberes: ant.total_haberes, total_descuentos: ant.total_descuentos,
      motivo_tipo: opciones.reapertura?.tipo || '', motivo: opciones.reapertura?.motivo || '',
      reabierta_el: hoyISO(), reabierta_por: (typeof sesionActiva !== 'undefined' && sesionActiva?.usuario) || 'admin',
      liquido_nuevo: liq.liquido,
    }];
  } else {
    liq.version = 1;
    liq.historial = [];
  }

  if(idx >= 0) liquidaciones_guardadas[idx] = liq;
  else liquidaciones_guardadas.push(liq);

  guardarLiquidaciones();

  // Registrar en Carpeta Laboral — empresa del contrato VIGENTE en ESE
  // período (no la actual del trabajador), mismo criterio período-aware
  // que el filtro de Empresa en Liquidaciones Emitidas y Libro de
  // Remuneraciones (BL-061 punto 7) — así la liquidación de un ciclo
  // anterior queda etiquetada con la empresa correcta de ese ciclo,
  // aunque el trabajador haya cambiado de empresa después.
  const empresaDelPeriodo = _getContratoVigente(rut, periodo)?.empresa_propia_id || '';
  registrarDocumentoCarpeta({
    trabajador_rut: rut,
    empresa_propia_id: empresaDelPeriodo,
    tipo:        'liquidacion',
    subtipo:     periodo,
    folio:       liq.folio,
    fecha_firma: liq.fecha_emision,
    descripcion: `Liquidación ${getNombreMes(periodo)} — Líquido $${liq.liquido.toLocaleString('es-CL')}`,
  });

  return liq;
}

/* ✅ generarLiquidacionIndividual(), generarLiquidacionesMasivas() y
   previsualizarLiquidacionSeleccionada() se sacaron — reemplazadas por
   generarLiquidacionIndividualFila()/generarLiquidacionesSeleccionadas()
   de la pestaña "Generar Liquidaciones" (tabla-reporte + checkboxes).
   previsualizarLiquidacion(rut) se mantiene — la sigue usando el botón
   de vista previa (👁) de cada fila de esa misma tabla. */

/* ── FOLIO CORRELATIVO ──────────────────────────────────── */
function _generarFolio(periodo){
  const [anio, mes] = periodo.split('-');
  const existentes  = liquidaciones_guardadas.filter(l => l.periodo === periodo).length;
  const num         = String(existentes + 1).padStart(4,'0');
  return `${anio}${mes}-${num}`;
}

/* ── LISTA DE LIQUIDACIONES ─────────────────────────────── */
function renderListaLiquidaciones(){
  const periodo    = document.getElementById('liq-periodo-selector')?.value || '';
  const mandante   = document.getElementById('liq-filtro-mandante')?.value  || '';
  const busqueda   = (document.getElementById('liq-filtro-trabajador')?.value || '').trim().toLowerCase();
  const tbody      = document.getElementById('tbody-liquidaciones');
  if(!tbody) return;

  let lista = liquidaciones_guardadas.filter(l => !periodo || l.periodo === periodo);
  if(mandante){
    // ✅ Corregido — antes tomaba "el primer contrato que encuentra" del
    // trabajador, sin importar el período. Con Carpeta Empresa (un
    // trabajador puede tener contratos con más de una empresa a lo
    // largo del tiempo), eso podía mostrar la empresa equivocada en
    // liquidaciones de meses viejos. Ahora usa el contrato vigente
    // específico de CADA liquidación, según su propio período.
    lista = lista.filter(l => {
      const c = _getContratoVigente(l.rut, l.periodo);
      return c?.empresa_propia_id === mandante;
    });
  }
  if(busqueda){
    lista = lista.filter(l =>
      (l.nombre||'').toLowerCase().includes(busqueda) ||
      (l.rut||'').toLowerCase().includes(busqueda));
  }

  const badge = document.getElementById('badge-tab-liq-emitidas');
  if(badge) badge.textContent = liquidaciones_guardadas.filter(l => !periodo || l.periodo === periodo).length;

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--texto3);">
      Sin liquidaciones para este período — genera las liquidaciones desde la pestaña "Generar Liquidaciones"</td></tr>`;
    _renderResumenPeriodo([]);
    return;
  }

  lista.sort((a,b) => a.nombre?.localeCompare(b.nombre));
  _listaLiqActual = lista;
  tbody.innerHTML = lista.map((l, i) => {
    // ✅ Cierre de mes — badge informativo si esta liquidación pertenece
    // a un período+empresa ya cerrado (la empresa se resuelve vía el
    // contrato vigente de esa persona en ese período específico).
    const empresaLiq = _getContratoVigente(l.rut, l.periodo)?.empresa_propia_id;
    const cerrado = (typeof esMesCerrado === 'function') && esMesCerrado(l.periodo, empresaLiq);
    return `<tr>
    <td style="font-size:14.5px;font-weight:500;">${l.nombre}</td>
    <td class="rut-mono">${l.rut}</td>
    <td style="font-size:13.5px;text-align:right;">$${l.total_haberes?.toLocaleString('es-CL')||'—'}</td>
    <td style="font-size:13.5px;text-align:right;color:var(--danger);">-$${l.total_descuentos?.toLocaleString('es-CL')||'—'}</td>
    <td style="font-size:14.5px;font-weight:600;text-align:right;color:var(--verde-dark);">$${l.liquido?.toLocaleString('es-CL')||'—'}</td>
    <td style="font-size:13px;color:var(--texto2);">${l.folio||'—'}${cerrado ? ` <span class="badge badge-gris" title="Mes cerrado" style="margin-left:4px;"><i class="ti ti-lock"></i></span>` : ''}</td>
    <td>
      <div style="display:flex;gap:4px;">
        <button class="btn btn-secondary btn-sm" onclick="verLiquidacion('${l.rut}','${l.periodo}')" title="Ver">
          <i class="ti ti-eye"></i>
        </button>
        <button class="btn btn-primary btn-sm" onclick="imprimirLiquidacion('${l.rut}','${l.periodo}')" title="Imprimir/PDF">
          <i class="ti ti-printer"></i>
        </button>
      </div>
    </td>
  </tr>`;
  }).join('');

  _renderResumenPeriodo(lista);
}

function _renderResumenPeriodo(lista){
  const setKPI = (id, val) => { const el = document.getElementById(id); if(el) el.textContent = val; };
  const total_sueldos   = lista.reduce((s,l) => s + (l.sueldo_base||0), 0);
  const total_variables = lista.reduce((s,l) => s + ((l.total_haberes||0) - (l.sueldo_proporcional||0)), 0);
  const total_desc_leg  = lista.reduce((s,l) => s + (l.total_prev_trab||0) + (l.iusc||0), 0);
  const total_desc_emp  = lista.reduce((s,l) => s + (l.total_desc_adicionales||0), 0);
  const total_liq       = lista.reduce((s,l) => s + (l.liquido||0), 0);
  const fmt = n => lista.length ? '$'+n.toLocaleString('es-CL') : '—';

  setKPI('liq-kpi-trabajadores', lista.length);
  setKPI('liq-kpi-sueldos',      fmt(total_sueldos));
  setKPI('liq-kpi-variables',    fmt(total_variables));
  setKPI('liq-kpi-desc-legales', fmt(total_desc_leg));
  setKPI('liq-kpi-desc-empresa', fmt(total_desc_emp));
  setKPI('liq-kpi-liquido',      fmt(total_liq));
}

/* ── VER LIQUIDACIÓN GUARDADA ───────────────────────────── */
let _listaLiqActual = [];
let _indiceLiqActual = -1;

function verLiquidacion(rut, periodo){
  const liq = liquidaciones_guardadas.find(l => l.rut === rut && l.periodo === periodo);
  if(!liq){ toast('⚠️ Liquidación no encontrada', 'error'); return; }
  _indiceLiqActual = _listaLiqActual.findIndex(l => l.rut === rut && l.periodo === periodo);
  _mostrarModalLiquidacion(liq, true);
}

function _navModalLiquidacion(delta){
  if(_indiceLiqActual < 0 || !_listaLiqActual.length) return;
  _indiceLiqActual = (_indiceLiqActual + delta + _listaLiqActual.length) % _listaLiqActual.length;
  _mostrarModalLiquidacion(_listaLiqActual[_indiceLiqActual], true);
}

/* ── MODAL CON LA LIQUIDACIÓN ───────────────────────────── */
function _mostrarModalLiquidacion(liq, guardada){
  const overlay = document.getElementById('liq-modal-overlay');
  const cont    = document.getElementById('liq-modal-contenido');
  if(!overlay || !cont) return;

  cont.innerHTML = _generarHTMLLiquidacion(liq, guardada);
  overlay.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  // Navegación ◀▶ — solo si venimos de la lista (guardada) y hay más de una
  const nav = document.getElementById('liq-modal-nav');
  const mostrarNav = guardada && _indiceLiqActual >= 0 && _listaLiqActual.length > 1;
  if(nav) nav.style.display = mostrarNav ? 'flex' : 'none';
  if(mostrarNav){
    const contador = document.getElementById('liq-modal-nav-contador');
    if(contador) contador.textContent = `${_indiceLiqActual+1} / ${_listaLiqActual.length}`;
  }
}

function cerrarModalLiquidacion(){
  const overlay = document.getElementById('liq-modal-overlay');
  if(overlay) overlay.style.display = 'none';
  document.body.style.overflow = '';
  _indiceLiqActual = -1;
}

/* ── GENERAR HTML DE LIQUIDACIÓN ─────────────────────────── */
/* ════════════════════════════════════════════════════════
   DOCUMENTO DE LIQUIDACIÓN — rediseño (propuesta, muestra)
   Objetivo: que el trabajador entienda qué se le pagó y por qué.
   · Encabezado del EMPLEADOR (el documento es suyo; AgroContratista
     solo al pie).
   · "Tus días del mes" con las fechas de faltas, licencias, vacaciones
     y permisos.
   · Lenguaje simple y explicación de los descuentos en $0.
   · Monto en palabras. Recibo sin renuncia ("recibí conforme").
   · Diseño para imprimir: fondo blanco, alto contraste, legible en
     fotocopia en blanco y negro.
   ════════════════════════════════════════════════════════ */

function _fechasLiq(lista){
  // ['2026-07-16','2026-07-17','2026-07-20'] → "16, 17 y 20 de julio"
  if(!lista.length) return '';
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const porMes = {};
  [...new Set(lista)].sort().forEach(f => { const k = f.slice(0,7); (porMes[k] = porMes[k] || []).push(+f.slice(8,10)); });
  return Object.entries(porMes).map(([k, ds]) => {
    const t = ds.length > 1 ? ds.slice(0,-1).join(', ') + ' y ' + ds[ds.length-1] : String(ds[0]);
    return `${t} de ${meses[+k.slice(5,7)-1]}`;
  }).join('; ');
}

function _diasNovedadLiq(liq, tipos, soloLaborales){
  const per = liq.periodo, out = [];
  (typeof getNovedadesPorRut === 'function' ? getNovedadesPorRut(liq.rut, per) : [])
    .filter(n => tipos.includes(n.tipo))
    .forEach(n => {
      for(let f = n.fecha_inicio; f <= (n.fecha_fin || n.fecha_inicio); f = _diaSiguienteISO(f)){
        if(f.slice(0,7) !== per) continue;
        if(soloLaborales === 'laboral' && typeof _esDiaLaboral === 'function' && !_esDiaLaboral(liq.rut, f)) continue;
        if(soloLaborales === 'habil' && _diasHabilesFeriado(f, f) === 0) continue;
        out.push(f);
      }
    });
  return out;
}

function _generarHTMLLiquidacion(liq, guardada){
  /* ✅ Rediseño (30-10-2026) — modelo elegido por el usuario (estilo
     Buk): ordenado y limpio. Encabezado del empleador, ficha en 3
     columnas, haberes a la izquierda y descuentos a la derecha, bases y
     líquido en barras. Se agregan solo datos útiles para el trabajador:
     fechas de faltas/licencias, cuotas de préstamos y tasa de AFP. */
  const t    = trabajadores.find(x => x.rut === liq.rut) || {};
  const cont = _getContratoVigente(liq.rut, liq.periodo) || {};
  const ep   = getEmpresaEmpleadora(cont.empresa_propia_id || t.empresa_propia_id);
  const ind  = getIndicadoresPorPeriodo(liq.periodo);
  const m   = v => '$ ' + Math.round(v || 0).toLocaleString('es-CL');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const fLarga = f => f ? `${String(+f.slice(8,10)).padStart(2,'0')} ${meses[+f.slice(5,7)-1]} ${f.slice(0,4)}` : '—';
  const nombreMes = _capitalizar(getNombreMes(liq.periodo));
  const tipoC = (cont.tipo_contrato || cont.tipo || liq.tipo_contrato || '').toLowerCase();
  const tipoTxt = { indefinido:'Indefinido', plazo_fijo:'Plazo fijo', temporada:'Temporada', fijo:'Plazo fijo' }[tipoC] || '—';
  const afpN = t.afiliacion_afp || _capitalizar(liq.afp || '') || '—';
  const diasTrab = Math.max(0, 30 - (liq.dias_a_descontar || 0));
  const valorDia = Math.round((liq.sueldo_base || 0) / 30);

  /* Haberes imponibles */
  const faltas   = [..._diasNovedadLiq(liq, ['ausencia_injustificada','otro'], 'laboral'), ...(liq.fechas_sin_clasificar || [])];
  const sinGoce  = _diasNovedadLiq(liq, ['permiso_sin_goce'], 'laboral');
  const licencia = _diasNovedadLiq(liq, ['licencia_medica']);
  const fCorta = l => l.length ? ` (${_fechasLiq(l)})` : '';
  // ✅ H7 — si hubo anexo de sueldo a mitad de mes, se muestra el prorrateo
  const tramosTxt = (liq.sueldo_tramos || []).filter(t => t.dias > 0).map(t => `${t.dias} días × ${m(Math.round(t.monto/30))}`).join(' + ');
  // ✅ dic 2026 — el sueldo va en UNA línea con los días pagados (Art. 54:
  // monto pagado y forma como se determinó). Los días antes del ingreso,
  // las faltas y la licencia ya no aparecen como descuentos: los días de
  // inasistencia y de licencia se informan con sus fechas en la ficha.
  const sueldoDias = (liq.sueldo_proporcional || 0) + (liq.descuento_permiso_horas || 0);
  const habImp = [[tramosTxt ? `Sueldo base (${tramosTxt})` : (diasTrab >= 30 ? 'Sueldo base (30 días)' : `Sueldo proporcional (${diasTrab} de 30 días)`), m(tramosTxt ? liq.sueldo_base : sueldoDias)]];
  if(tramosTxt && sueldoDias !== liq.sueldo_base) habImp[0] = [`Sueldo proporcional (${diasTrab} de 30 días; ${tramosTxt})`, m(sueldoDias)];
  if((liq.descuento_permiso_horas || 0) > 0) habImp.push([`Permiso sin goce por horas (${String(liq.horas_permiso_sin_goce).replace('.', ',')} h)`, '-' + m(liq.descuento_permiso_horas)]);
  const nInasist = faltas.length + sinGoce.length || (liq.dias_ausencia || 0);
  const nLic = (liq.dias_a_descontar||0) - (liq.dias_ausencia||0) - (liq.dias_fuera_contrato||0);
  (liq.haberes_variables || []).filter(h => h.imponible !== false).forEach(h => habImp.push([esc(_labelHaber(h.tipo)), m(h.monto)]));
  // ✅ dic 2026 — horas extra agrupadas por recargo: una línea con horas × valor hora
  // (el monto es la suma exacta de cada registro; el detalle diario queda en Bonos y Horas Extras)
  const heGrupos = {};
  (liq.horas_extra || []).forEach(h => { const g = heGrupos[h.recargo] = heGrupos[h.recargo] || { horas: 0, monto: 0, valores: new Set() }; g.horas += +h.horas || 0; g.monto += h.monto_imponible || 0; g.valores.add(h.valor_hora_extra); });
  Object.entries(heGrupos).forEach(([rec, g]) => {
    const hTxt = String(Math.round(g.horas * 100) / 100).replace('.', ',');
    const vTxt = g.valores.size === 1 ? ` × ${m([...g.valores][0])}` : '';
    habImp.push([`Horas extra ${rec} (${hTxt} h${vTxt})`, m(g.monto)]);
  });
  if((liq.gratificacion || 0) > 0) habImp.push([liq.gratificacion_art52
    ? `Gratificación proporcional al término (Art. 52, 25%${liq.gratificacion_tope && liq.gratificacion >= liq.gratificacion_tope ? ', con tope' : ''})`
    : `Gratificación legal (Art. 50, 25%${liq.gratificacion_tope && liq.gratificacion >= liq.gratificacion_tope ? ', con tope' : ''})`, m(liq.gratificacion)]);
  const habNoImp = (liq.haberes_variables || []).filter(h => h.imponible === false).map(h => [esc(_labelHaber(h.tipo)), m(h.monto)]);
  // ✅ dic 2026 — asignación familiar (no imponible)
  if(liq.asignacion_familiar > 0){
    const a = liq.asignacion_familiar_detalle || {}, nC = (a.simples||0) + (a.maternales||0) + (a.invalidez||0);
    habNoImp.push([`Asignación familiar (${nC} carga${nC === 1 ? '' : 's'}, tramo ${a.tramo || ''}${a.completa === false ? `, ${a.dias} días` : ''})`, m(liq.asignacion_familiar)]);
  }

  /* Descuentos */
  const descLeg = [
    [`Cotiz. previsional obligatoria (${String(liq.pct_afp_trab).replace('.',',')}%)`, m(liq.monto_afp)],
    [`Cotiz. salud obligatoria (7%)`, m(liq.monto_salud)],
    ...((liq.monto_salud_adicional || 0) > 0 ? [[`Cotiz. salud adicional (plan ${String(liq.plan_isapre_uf).replace('.',',')} UF)`, m(liq.monto_salud_adicional)]] : []),
    // ✅ dic 2026 — seguro de cesantía e impuesto solo si hay monto (un $0 no es una deducción)
    ...((liq.monto_afc_trab || 0) > 0 ? [['Seguro cesantía (0,6%)', m(liq.monto_afc_trab)]] : []),
    ...((liq.iusc || 0) > 0 ? [['Impuesto único', m(liq.iusc)]] : []),
  ];
  const otros = (liq.descuentos_adicionales || []).map(d => {
    const nom = (d.tipo === 'otro' && d.observacion) ? 'Descuento: ' + esc(d.observacion) : esc(_labelDescuento(d.tipo));
    return [d.cuotas_total > 1 ? `${nom} Cuota ${d.numero_cuota || 1}/${d.cuotas_total}` : nom, m(d.monto)];
  });
  (liq.detalle_ajustes || []).forEach(a => otros.push([`Ajuste corrección ${_capitalizar(getNombreMes(a.periodo_corregido))}`, (a.monto >= 0 ? '-' : '') + m(Math.abs(a.monto))]));

  const filas = arr => arr.map(([a,b]) => `<tr><td>${a}</td><td class="lq-m">${b}</td></tr>`).join('');
  const bloque = (titulo, total, arr) => `<table class="lq-tab">
      <tr class="lq-th"><th>${titulo}</th><th class="lq-m">${total}</th></tr>${filas(arr)}</table>`;

  return `
  <style>
    .lq{-webkit-print-color-adjust:exact;print-color-adjust:exact;max-width:780px;margin:0 auto;padding:30px 36px 22px;box-sizing:border-box;background:#fff;color:#1f2937;font-family:'Source Sans 3','Segoe UI',system-ui,sans-serif;font-size:13px;line-height:1.5;}
    .lq-top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:30px;}
    .lq-top h1{font-size:21px;font-weight:400;margin:0 0 2px;color:#111827;}
    .lq-top div{font-size:13.5px;}
    .lq-folio{text-align:right;font-size:11px;color:#6b7280;}
    .lq-ficha{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px 24px;margin-bottom:16px;}
    .lq-ficha div{font-size:12.5px;} .lq-ficha b{font-weight:600;}
    .lq-cols{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:28px;align-items:start;}
    .lq-tab{width:100%;border-collapse:collapse;margin-bottom:22px;}
    .lq-th th{background:#f3f4f6;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.2px;padding:10px 10px;text-align:center;}
    .lq-th th.lq-m{text-align:right;}
    .lq-tab td{padding:9px 10px;border-bottom:1px solid #edeff2;}
    .lq-m{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;}
    .lq-vacio{color:#9ca3af;font-style:italic;}
    .lq-tot{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:4px;}
    .lq-bar{background:#f1f2f4;border:1px solid #c9ced4;text-align:center;font-weight:700;font-size:14px;padding:12px;}
    .lq-bases{display:grid;grid-template-columns:1fr 1fr 1fr;background:#f3f4f6;text-align:center;font-size:11px;font-weight:700;padding:10px;margin-top:10px;text-transform:uppercase;}
    .lq-liq{background:#f1f2f4;border:1.5px solid #6b7682;text-align:center;font-weight:700;font-size:16px;padding:15px;margin-top:10px;}
    .lq-cert{margin:34px 8px 0;font-size:12.5px;}
    .lq-firma{width:250px;margin:58px 0 0 60px;border-top:1px solid #374151;text-align:center;padding-top:6px;font-size:11px;text-transform:uppercase;}
    .lq-pie{margin-top:36px;text-align:center;font-size:10px;color:#9ca3af;}
    @media print{body{margin:0;} .lq{padding:0;} .ld-no-print{display:none!important;}}
  </style>
  <div class="lq">
    <div class="lq-top">
      <div>
        <h1>Liquidación de Sueldo</h1>
        <div><b>Empleador:</b> ${esc(ep.razon_social || '—')} (${esc(ep.rut || '—')})</div>
        <div><b>Mes:</b> ${esc(nombreMes)}</div>
      </div>
      <div class="lq-folio">${liq.folio ? `Folio ${esc(liq.folio)}${liq.version > 1 ? ` · versión ${liq.version} (corregida el ${fLarga((liq.historial||[]).slice(-1)[0]?.reabierta_el)})` : ''}` : '<b style="color:#b45309;">Vista previa — no generada</b>'}</div>
    </div>

    <div class="lq-ficha">
      <div><b>Sr(a):</b> ${esc(liq.nombre)}</div>
      <div><b>Tipo Contrato:</b> ${tipoTxt}</div>
      <div><b>Previsión:</b> ${esc(afpN)} (${String(liq.pct_afp_trab ?? '—').replace('.',',')}%)</div>
      <div><b>RUT:</b> ${esc(liq.rut)}</div>
      <div><b>Inicio Contrato:</b> ${fLarga(liq.fecha_inicio_contrato)}</div>
      <div><b>Salud:</b> ${esc(liq.sistema_salud || 'Fonasa')}</div>
      <div><b>Cargo:</b> ${esc(cont.funcion_cargo || t.funcion_cargo || '—')}</div>
      <div><b>Días Trabajados:</b> ${diasTrab >= 30 ? '30 días' : `${diasTrab} de 30`}</div>
      <div><b>UF:</b> ${ind?.uf ? '$ ' + ind.uf.toLocaleString('es-CL',{minimumFractionDigits:2}) : '—'}</div>
      ${nInasist > 0 ? `<div style="grid-column:2 / span 2;"><b>Días de inasistencia:</b> ${nInasist}${fCorta([...faltas, ...sinGoce])}</div>` : ''}
      ${nLic > 0 ? `<div style="grid-column:2 / span 2;"><b>Días de licencia médica:</b> ${nLic}${fCorta(licencia)}</div>` : ''}
    </div>
    <div style="font-size:12.5px;"><b>Sueldo base pactado:</b> ${m(liq.sueldo_base)}${cont.horas_semanales ? ` &nbsp;·&nbsp; <b>Jornada:</b> ${cont.horas_semanales} horas semanales` : ''}</div>

    <div class="lq-cols">
      <div>
        ${bloque('Haberes imponibles', m(liq.total_haberes_imponibles), habImp)}
        ${habNoImp.length ? bloque('Haberes no imponibles', m(liq.total_haberes_no_imponibles), habNoImp) : ''}
      </div>
      <div>
        ${bloque('Descuentos legales', m((liq.total_prev_trab || 0) + (liq.iusc || 0)), descLeg)}
        ${otros.length ? bloque('Otros descuentos', m(liq.total_desc_adicionales || 0), otros) : ''}
      </div>
    </div>

    <div class="lq-tot">
      <div class="lq-bar">TOTAL HABERES ${m(liq.total_haberes)}</div>
      <div class="lq-bar">TOTAL DESCUENTOS ${m(liq.total_descuentos)}</div>
    </div>
    <div class="lq-bases">
      <div>Imp. Prev./Salud: ${m(liq.base_afp)}</div><div>Imp. Cesantía: ${m(liq.base_afc)}</div><div>Base Tributable: ${m(liq.base_iusc)}</div>
    </div>
    <div class="lq-liq">LÍQUIDO A RECIBIR: ${m(liq.liquido)}</div>

    <div class="lq-cert">Certifico que he recibido de ${esc(ep.razon_social || 'mi empleador')} (${esc(ep.rut || '—')}) el monto líquido indicado en la presente liquidación.</div>
    <div class="lq-firma">Firma conforme</div>
    <div class="lq-pie">Generado con AgroContratista</div>
  </div>`;
}

/* ── IMPRIMIR / GUARDAR PDF ─────────────────────────────── */
function imprimirLiquidacion(rut, periodo){
  const liq = liquidaciones_guardadas.find(l => l.rut === rut && l.periodo === periodo);
  if(!liq){ toast('⚠️ Liquidación no encontrada', 'error'); return; }

  const ventana = window.open('', '_blank', 'width=900,height=700');
  ventana.document.write(`<!DOCTYPE html><html lang="es"><head>
    <meta charset="UTF-8"><title>Liquidación ${liq.nombre} ${liq.periodo}</title>
    <style>body{margin:20px;background:#fff;}</style>
  </head><body>
    ${_generarHTMLLiquidacion(liq, true)}
    <script>setTimeout(()=>window.print(),800);<\/script>
  </body></html>`);
  ventana.document.close();
}

/* ── UTILIDADES ─────────────────────────────────────────── */
function _capitalizar(str){
  if(!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function _labelHaber(tipo){
  const map = {
    bono_produccion:'Bono producción', bono_asistencia:'Bono asistencia',
    bono_puntualidad:'Bono puntualidad', bono_responsabilidad:'Bono responsabilidad',
    colacion:'Colación', movilizacion:'Movilización', viatico:'Viático',
    asignacion_especial:'Asignación especial', aguinaldo:'Aguinaldo', otro:'Haber variable',
  };
  return map[tipo] || tipo;
}

function _labelDescuento(tipo){
  const map = {
    anticipo:'Anticipo', prestamo:'Préstamo',
    caja_compensacion:'Caja de Compensación', cuota_sindical:'Cuota sindical',
    retencion_judicial:'Retención judicial', herramientas:'Pérdida o daño de herramientas', casino:'Casino o alimentación', otro:'Descuento',
  };
  return map[tipo] || tipo;
}
