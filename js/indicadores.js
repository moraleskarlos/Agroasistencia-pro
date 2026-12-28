/* ════════════════════════════════════════════════════════
   INDICADORES.JS — Indicadores previsionales mensuales
   Ingreso 100% manual, organizado por secciones A–F
   AgroContratista · Versión 2.0
   ════════════════════════════════════════════════════════ */

/* ── TABS DEL MÓDULO REMUNERACIONES ────────────────────── */
/* Alterna entre Indicadores Previsionales y Previred — los 2 sub-tabs que
   quedaron juntos en la página "Previsión" (Paso 3 de la reorganización:
   antes eran 2 de los 7 sub-tabs de "Remuneraciones"). Usa una lista
   explícita (no un query por prefijo "panel-rem-") porque ese prefijo
   ahora también lo comparten Libro/Centralización/Finiquitos/Remuneraciones
   — que ya viven en páginas separadas y no deben verse afectados. */
/* ✅ dic 2026 — ya no hay pestañas: Indicadores y PreviRed son páginas
   propias. Se deja la función para enlaces antiguos. */
function switchTabPrevision(tab){
  const destino = tab === 'rem-previred' ? 'previred' : 'indicadores';
  const actual = document.querySelector('.pagina.activa')?.id;
  if(actual !== 'p-' + destino) irA(destino);
}

/* ── CONSTANTES ─────────────────────────────────────────── */
const LOCAL_INDICADORES = 'agro_indicadores';

/* ── ESTADO ─────────────────────────────────────────────── */
let indicadores = [];

/* ── CARGA / GUARDADO ───────────────────────────────────── */
function cargarIndicadores(){
  try{ indicadores = Datos.leer(LOCAL_INDICADORES, null) || []; }
  catch{ indicadores = []; }
}

function guardarIndicadores(){
  Datos.guardar(LOCAL_INDICADORES, indicadores);
}

function getIndicadoresPorPeriodo(periodo){
  return indicadores.find(i => i.periodo === periodo) || null;
}

/* ── ALERTA DE INDICADORES PENDIENTES ──────────────────── */
function getPeriodoActual(){
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}`;
}

/* ✅ Nuevo — el mes CERRADO (el anterior al actual), no el mes en curso.
   Las remuneraciones se procesan del mes ya terminado, nunca del mes en
   marcha (mismo criterio que ya usa initLibro() en libro.js, que por
   defecto arranca mostrando el mes anterior). Alertas usaba
   getPeriodoActual() para chequear "sin liquidación generada", lo que
   avisaba todos los días 1-30 de cada mes que faltaba la liquidación del
   mes QUE TODAVÍA NO TERMINÓ — falsa alarma constante. */
function getPeriodoCerrado(){
  const hoy = new Date();
  const mesAnterior = new Date(hoy.getFullYear(), hoy.getMonth()-1, 1);
  return `${mesAnterior.getFullYear()}-${String(mesAnterior.getMonth()+1).padStart(2,'0')}`;
}

function getNombreMes(periodo){
  if(!periodo) return '';
  const [anio, mes] = periodo.split('-');
  return new Date(anio, mes-1, 1)
    .toLocaleDateString('es-CL', { month:'long', year:'numeric' });
}

/* ✅ I1 (auditoría Previsión, 23-11-2026) — la alerta revisa el MES A
   LIQUIDAR (el anterior al actual, getPeriodoCerrado), no el mes en
   curso. Antes, el 23-11 pedía los indicadores de noviembre cuando lo que
   se estaba liquidando era octubre; y si noviembre estaba cargado y
   octubre no, decía "al día" aunque octubre no se podía calcular. */
function verificarAlertaIndicadores(){
  const periodo   = getPeriodoCerrado();
  const existe    = getIndicadoresPorPeriodo(periodo);
  const nombre    = getNombreMes(periodo);

  // Dashboard
  const elDash = document.getElementById('dash-alerta-indicadores');
  if(elDash){
    if(!existe){
      elDash.style.display = 'flex';
      elDash.innerHTML = `
        <i class="ti ti-alert-triangle" style="font-size:18px;flex-shrink:0;"></i>
        <div style="flex:1;">
          <strong>Indicadores previsionales de ${nombre} no registrados</strong>
          <div class="aviso-detalle">
            Es el mes a liquidar — sin estos valores no se pueden calcular sus liquidaciones.
          </div>
        </div>
        <button onclick="irA('indicadores',null)" class="btn btn-secondary btn-sm" style="flex-shrink:0;">
          <i class="ti ti-arrow-right"></i> Ir ahora
        </button>`;
      elDash.className = 'aviso-alerta';
    } else {
      elDash.style.display = 'flex';
      elDash.innerHTML = `
        <i class="ti ti-circle-check" style="font-size:18px;flex-shrink:0;"></i>
        <div>
          <strong>Indicadores de ${nombre} (mes a liquidar) al día</strong>
          <span class="aviso-detalle" style="display:inline;margin-left:8px;">UF $${existe.uf?.toLocaleString('es-CL')||'—'} · UTM $${existe.utm?.toLocaleString('es-CL')||'—'}</span>
        </div>`;
      elDash.className = 'aviso-alerta ok';
    }
  }

  // Remuneraciones
  const elRem = document.getElementById('rem-alerta-indicadores');
  if(elRem){
    if(!existe){
      elRem.style.display = 'flex';
      elRem.innerHTML = `
        <i class="ti ti-alert-triangle" style="font-size:16px;flex-shrink:0;color:var(--t-aviso);"></i>
        <div style="flex:1;font-size:14.5px;color:var(--t-aviso);">
          <strong>Faltan los indicadores de ${nombre} (mes a liquidar).</strong>
          Los indicadores previsionales cambian cada mes. Ingresa los valores antes de calcular liquidaciones.
        </div>`;
    } else {
      elRem.style.display = 'none';
    }
  }
}

/* ── FORMATEO DE NÚMEROS CON SEPARADOR DE MILES ─────────── */
function formatearMiles(input){
  // Guarda posición del cursor
  let val = input.value.replace(/\./g,'').replace(/[^0-9]/g,'');
  if(val === '') { input.value = ''; return; }
  input.value = parseInt(val,10).toLocaleString('es-CL');
}

function formatearDecimal(input){
  // Permite hasta 2 decimales con coma
  let val = input.value.replace(/[^0-9,\.]/g,'');
  input.value = val;
}

/* ✅ 20-12-2026 — Porcentajes: al salir del campo se pone la coma sola.
   "1144" → 11,44 · "010" → 0,10 · "162" (SIS) → 1,62 · "24" (AFC) → 2,4.
   Regla: si empieza en 0, la coma va después del 0; si no, la coma se corre
   hacia la izquierda hasta que el valor quede dentro del rango posible del
   campo (AFP trabajador/total hasta 20%, salud hasta 7%, el resto hasta 5%).
   Un punto usado como decimal ("11.44") también se convierte en coma. */
function _maxPctIndicador(id){
  if(/^ind-f-afp-.*-(trab|tot)$/.test(id)) return 20;
  if(/^ind-f-salud-/.test(id)) return 7;
  return 5;
}
function ordenarDecimalIndicador(input){
  let v = String(input.value || '').trim();
  if(!v) return;
  if(!v.includes(',') && /^\d+\.\d+$/.test(v)) v = v.replace('.', ',');
  if(/^\d+$/.test(v) && v.length > 1){
    if(v[0] === '0') v = '0,' + v.slice(1);
    else {
      const max = _maxPctIndicador(input.id);
      let L = v.length;
      while(L > 1 && parseFloat(v.slice(0,L) + '.' + v.slice(L)) > max) L--;
      if(L < v.length) v = v.slice(0,L) + ',' + v.slice(L);
    }
  }
  input.value = v;
}
document.addEventListener('focusout', e => {
  const el = e.target;
  if(el && el.id && el.id.startsWith('ind-f-') && /formatearDecimal/.test(el.getAttribute('oninput') || '')) ordenarDecimalIndicador(el);
});

function parsearMiles(str){
  if(!str && str !== 0) return null;
  const limpio = String(str).replace(/\./g,'').replace(/,/g,'.').trim();
  const num = parseFloat(limpio);
  return isNaN(num) ? null : num;
}

function parsearDecimal(str){
  if(!str && str !== 0) return null;
  const limpio = String(str).replace(/,/g,'.').trim();
  const num = parseFloat(limpio);
  return isNaN(num) ? null : num;
}

/* ── INIT DEL MÓDULO ────────────────────────────────────── */
function initIndicadores(){
  cargarIndicadores();
  verificarAlertaIndicadores();

  // Período por defecto: el mes a liquidar (I1)
  const sel = document.getElementById('ind-periodo-selector');
  if(sel && !sel.value) sel.value = getPeriodoCerrado();

  renderListaIndicadores();
  const periodo = document.getElementById('ind-periodo-selector')?.value || getPeriodoCerrado();
  renderDetalleIndicador(periodo);

  // Ocultar formulario si no hay nada en edición
  const wrap = document.getElementById('ind-form-wrap');
  if(wrap) wrap.style.display = 'none';
  renderCambioMinimo();
  renderCalendarioLegal();
}

/* ── LISTA HISTÓRICA DE PERÍODOS ────────────────────────── */
function renderListaIndicadores(){
  const tbody = document.getElementById('tbody-indicadores');
  if(!tbody) return;

  if(!indicadores.length){
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--texto3);">
      Sin períodos registrados — ingresa el primer período manualmente</td></tr>`;
    return;
  }

  const ordenados = [...indicadores].sort((a,b) => b.periodo.localeCompare(a.periodo));
  tbody.innerHTML = ordenados.map(ind => {
    const nombre = getNombreMes(ind.periodo);
    const actual = ind.periodo === getPeriodoCerrado();
    return `<tr style="cursor:pointer;" onclick="seleccionarPeriodoIndicador('${ind.periodo}')">
      <td style="font-size:14.5px;font-weight:600;text-transform:capitalize;">
        ${nombre}${actual ? ' <span class="badge badge-verde" style="margin-left:6px;">Mes a liquidar</span>' : ''}
      </td>
      <td style="font-size:13.5px;">$${ind.uf?.toLocaleString('es-CL')||'—'}</td>
      <td style="font-size:13.5px;">$${ind.utm?.toLocaleString('es-CL')||'—'}</td>
      <td style="font-size:13.5px;">$${ind.tope_imponible_afp?.toLocaleString('es-CL')||'—'}</td>
      <td>
        <button class="btn btn-secondary btn-sm"
          onclick="event.stopPropagation();editarIndicadorExistente('${ind.periodo}')">
          <i class="ti ti-edit"></i>
        </button>
        <button class="btn btn-danger btn-sm" style="margin-left:4px;"
          onclick="event.stopPropagation();eliminarIndicadorPeriodo('${ind.periodo}')">
          <i class="ti ti-trash"></i>
        </button>
      </td>
    </tr>`;
  }).join('');
}

function seleccionarPeriodoIndicador(periodo){
  const sel = document.getElementById('ind-periodo-selector');
  if(sel) sel.value = periodo;
  renderDetalleIndicador(periodo);
}

/* ── FORMULARIO INGRESO / EDICIÓN ───────────────────────── */
function nuevoIndicadorManual(){
  const periodo = document.getElementById('ind-periodo-selector')?.value || getPeriodoCerrado();
  const existente = getIndicadoresPorPeriodo(periodo);
  _llenarFormulario(existente || { periodo });
  document.getElementById('ind-form-wrap').style.display = 'block';
  document.getElementById('ind-form-wrap').scrollIntoView({ behavior:'smooth', block:'start' });
}

function copiarIndicadorMesAnterior(){
  const periodoDestino = document.getElementById('ind-f-periodo')?.value || document.getElementById('ind-periodo-selector')?.value;
  if(!periodoDestino || !/^\d{4}-\d{2}$/.test(periodoDestino)){
    toast('⚠️ Define primero el período de destino (AAAA-MM)', 'error');
    return;
  }

  const [anio, mes] = periodoDestino.split('-').map(Number);
  const fechaAnt = new Date(anio, mes - 2, 1); // mes-2 porque mes ya viene en base 1
  const periodoAnterior = `${fechaAnt.getFullYear()}-${String(fechaAnt.getMonth()+1).padStart(2,'0')}`;

  const indAnterior = getIndicadoresPorPeriodo(periodoAnterior);
  if(!indAnterior){
    toast(`⚠️ No hay indicadores guardados de ${getNombreMes(periodoAnterior)} para copiar`, 'error');
    return;
  }

  _llenarFormulario({ ...indAnterior, periodo: periodoDestino, uf: null, uf_mes_anterior: indAnterior.uf });
  toast(`✅ Copiado desde ${getNombreMes(periodoAnterior)} — la UF del mes anterior ya quedó puesta; ingresa la UF de este mes y revisa UTM, UTA y topes`, 'exito');
}

function editarIndicadorExistente(periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind) return;
  const sel = document.getElementById('ind-periodo-selector');
  if(sel) sel.value = periodo;
  _llenarFormulario(ind);
  document.getElementById('ind-form-wrap').style.display = 'block';
  document.getElementById('ind-form-wrap').scrollIntoView({ behavior:'smooth', block:'start' });
}

function _llenarFormulario(ind){
  const setM = (id, val) => {
    const el = document.getElementById(id);
    if(!el) return;
    el.value = val != null ? parseInt(val).toLocaleString('es-CL') : '';
  };
  const setD = (id, val) => {
    const el = document.getElementById(id);
    if(!el) return;
    el.value = val != null ? String(val).replace('.',',') : '';
  };
  const setT = (id, val) => {
    const el = document.getElementById(id);
    if(!el) return;
    el.value = val ?? '';
  };

  setT('ind-f-periodo', ind.periodo || getPeriodoCerrado());

  // A — Generales
  setM('ind-f-uf',  ind.uf ? Math.round(ind.uf) : null);
  // UF tiene decimales
  const elUF = document.getElementById('ind-f-uf');
  if(elUF && ind.uf) elUF.value = ind.uf.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2});
  const elUFa = document.getElementById('ind-f-uf-ant');
  if(elUFa) elUFa.value = ind.uf_mes_anterior ? ind.uf_mes_anterior.toLocaleString('es-CL', {minimumFractionDigits:2, maximumFractionDigits:2}) : '';
  setM('ind-f-utm', ind.utm);
  setM('ind-f-uta', ind.uta);

  // B — Topes y Rentas
  setM('ind-f-tope-afp', ind.tope_imponible_afp);
  setM('ind-f-tope-afc', ind.tope_imponible_afc);
  setM('ind-f-tope-inp', ind.tope_imponible_inp);
  setM('ind-f-renta-no-remun', ind.renta_no_remuneracional);
  // Referencias (no entran al cálculo)
  setD('ind-f-pesado-emp',        ind.trabajo_pesado?.pesado?.empleador);
  setD('ind-f-pesado-trab',       ind.trabajo_pesado?.pesado?.trabajador);
  setD('ind-f-menos-pesado-emp',  ind.trabajo_pesado?.menos_pesado?.empleador);
  setD('ind-f-menos-pesado-trab', ind.trabajo_pesado?.menos_pesado?.trabajador);
  setM('ind-f-apv-mensual',   ind.apv?.tope_mensual);
  setM('ind-f-apv-anual',     ind.apv?.tope_anual);
  setM('ind-f-dep-convenido', ind.deposito_convenido_tope);
  setM('ind-f-renta-min', ind.renta_minima);
  setM('ind-f-renta-menor18', ind.renta_menor18);
  setM('ind-f-renta-casa', ind.renta_casa_particular);

  // D — SIS
  setD('ind-f-sis', ind.sis);
  setD('ind-f-exp-vida', ind.exp_vida);
  setD('ind-f-rentabilidad-protegida', ind.rentabilidad_protegida);

  // C — AFP
  const afpKeys = ['capital','cuprum','habitat','planvital','provida','modelo','uno'];
  afpKeys.forEach(key => {
    setD(`ind-f-afp-${key}-trab`, ind.afp?.[key]?.trabajador);
    setD(`ind-f-afp-${key}-emp`,  ind.afp?.[key]?.empleador);
    setD(`ind-f-afp-${key}-tot`,  ind.afp?.[key]?.total);
  });

  // E — AFC
  setD('ind-f-afc-indef-emp',  ind.afc?.indefinido?.empleador);
  setD('ind-f-afc-indef-trab', ind.afc?.indefinido?.trabajador);
  setD('ind-f-afc-fijo-emp',   ind.afc?.fijo?.empleador);
  setD('ind-f-afc-11-emp',     ind.afc?.indefinido_11anios?.empleador);
  setD('ind-f-afc-casa-emp',   ind.afc?.casa_particular?.empleador);

  // G — Distribución del 7% de salud con CCAF (Paso 1 Previsión)
  setD('ind-f-salud-ccaf',   ind.salud_ccaf?.ccaf);
  setD('ind-f-salud-fonasa', ind.salud_ccaf?.fonasa);

  // F — Asignación Familiar
  const af = ind.asignacion_familiar || [];
  ['A','B','C','D'].forEach(tramo => {
    const dato = af.find(a => a.tramo === tramo);
    setM(`ind-f-af-${tramo}-monto`, dato?.monto);
    setM(`ind-f-af-${tramo}-hasta`, dato?.hasta);
  });
  _textoPeriodoIndicador();
  _rangosAsigFamiliar();
}

/* Encabezado como el PDF de Previred: "Remuneraciones Noviembre 2026 ·
   Cotizaciones a pagar en Diciembre 2026", y las fechas de las dos UF. */
function _textoPeriodoIndicador(){
  const p = document.getElementById('ind-f-periodo')?.value || '';
  const txt = document.getElementById('ind-f-periodo-texto');
  const lbl = document.getElementById('ind-f-uf-lbl'), lblA = document.getElementById('ind-f-uf-ant-lbl');
  const mesUTM = document.getElementById('ind-f-mes-utm');
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(p)){
    if(txt) txt.textContent = 'Formato AAAA-MM (ej: 2026-11)';
    if(lbl) lbl.textContent = 'Al último día del mes';
    if(lblA) lblA.textContent = 'Al último día del mes anterior';
    if(mesUTM) mesUTM.textContent = '—';
    return;
  }
  const [a, m] = p.split('-').map(Number);
  const sig = new Date(a, m, 1);
  const pSig = `${sig.getFullYear()}-${String(sig.getMonth()+1).padStart(2,'0')}`;
  if(txt) txt.innerHTML = `Remuneraciones <b>${cap(getNombreMes(p)).replace(' de ',' ')}</b> · Cotizaciones a pagar en <b>${cap(getNombreMes(pSig)).replace(' de ',' ')}</b>`;
  const finDe = d => `Al ${d.getDate()} de ${d.toLocaleDateString('es-CL',{month:'long'})} del ${d.getFullYear()}`;
  if(lbl)  lbl.textContent  = finDe(new Date(a, m, 0));
  if(lblA) lblA.textContent = finDe(new Date(a, m-1, 0));
  if(mesUTM) mesUTM.textContent = cap(getNombreMes(p)).replace(' de ',' ');
}

/* Asignación familiar: el "desde" de cada tramo es el "hasta" del anterior. */
function _rangosAsigFamiliar(){
  [['A','B'],['B','C'],['C','D']].forEach(([ant, t]) => {
    const el = document.getElementById(`ind-f-af-${t}-desde`);
    if(el) el.textContent = document.getElementById(`ind-f-af-${ant}-hasta`)?.value || '—';
  });
}

function cancelarFormularioIndicador(){
  document.getElementById('ind-form-wrap').style.display = 'none';
}

/* ── GUARDAR ────────────────────────────────────────────── */
function guardarIndicadorPeriodo(){
  const getT = id => document.getElementById(id)?.value?.trim() || null;
  const getM = id => parsearMiles(document.getElementById(id)?.value);
  const getD = id => parsearDecimal(document.getElementById(id)?.value);

  const periodo = getT('ind-f-periodo');
  if(!periodo || !/^\d{4}-\d{2}$/.test(periodo)){
    toast('⚠️ Período inválido — usa el formato AAAA-MM (ej: 2025-09)', 'error');
    return;
  }

  // UF tiene formato especial con coma decimal
  const ufRaw = document.getElementById('ind-f-uf')?.value || '';
  const uf    = _parsearUF(ufRaw);
  const ufAnt = _parsearUF(document.getElementById('ind-f-uf-ant')?.value || '');

  const afpKeys = ['capital','cuprum','habitat','planvital','provida','modelo','uno'];
  const afp = {};
  afpKeys.forEach(key => {
    afp[key] = {
      trabajador: getD(`ind-f-afp-${key}-trab`),
      empleador:  getD(`ind-f-afp-${key}-emp`),
      total:      getD(`ind-f-afp-${key}-tot`),
    };
  });

  const nuevoIndicador = {
    periodo,
    uf,
    uf_mes_anterior:     ufAnt,
    utm:                 getM('ind-f-utm'),
    uta:                 getM('ind-f-uta'),
    tope_imponible_afp:  getM('ind-f-tope-afp'),
    tope_imponible_afc:  getM('ind-f-tope-afc'),
    tope_imponible_inp:  getM('ind-f-tope-inp'),
    renta_no_remuneracional: getM('ind-f-renta-no-remun'),
    renta_minima:        getM('ind-f-renta-min'),
    renta_menor18:       getM('ind-f-renta-menor18'),
    renta_casa_particular: getM('ind-f-renta-casa'),
    sis:                 getD('ind-f-sis'),
    exp_vida:            getD('ind-f-exp-vida'),
    rentabilidad_protegida: getD('ind-f-rentabilidad-protegida'),
    afp,
    afc: {
      indefinido:         { empleador: getD('ind-f-afc-indef-emp'), trabajador: getD('ind-f-afc-indef-trab') },
      fijo:               { empleador: getD('ind-f-afc-fijo-emp'),  trabajador: 0 },
      indefinido_11anios: { empleador: getD('ind-f-afc-11-emp'),    trabajador: 0 },
      casa_particular:    { empleador: getD('ind-f-afc-casa-emp'),  trabajador: 0 },
    },
    salud_ccaf: { ccaf: getD('ind-f-salud-ccaf'), fonasa: getD('ind-f-salud-fonasa') },
    // Referencias del PDF de Previred — se guardan y se muestran, no entran al cálculo
    trabajo_pesado: {
      pesado:       { empleador: getD('ind-f-pesado-emp'),       trabajador: getD('ind-f-pesado-trab') },
      menos_pesado: { empleador: getD('ind-f-menos-pesado-emp'), trabajador: getD('ind-f-menos-pesado-trab') },
    },
    apv: { tope_mensual: getM('ind-f-apv-mensual'), tope_anual: getM('ind-f-apv-anual') },
    deposito_convenido_tope: getM('ind-f-dep-convenido'),
    asignacion_familiar: ['A','B','C','D'].map(tramo => ({
      tramo,
      monto: getM(`ind-f-af-${tramo}-monto`) ?? 0,
      hasta: getM(`ind-f-af-${tramo}-hasta`) ?? null,
    })),
    fecha_registro: hoyISO(),
  };

  // ✅ I2 — no se guarda con datos obligatorios vacíos o fuera de rango
  const errores = _validarIndicador(nuevoIndicador);
  _marcarCamposIndicador(errores.map(e => e.id));
  if(errores.length){
    const lista = errores.slice(0,4).map(e => e.texto).join(' · ');
    toast(`⚠️ No se guardó — revisa: ${lista}${errores.length>4?` y ${errores.length-4} más`:''}`, 'error');
    return;
  }

  const idx = indicadores.findIndex(i => i.periodo === periodo);
  if(idx >= 0) indicadores[idx] = nuevoIndicador;
  else indicadores.push(nuevoIndicador);

  guardarIndicadores();
  toast(`✅ Indicadores de ${getNombreMes(periodo)} guardados`, 'exito');
  document.getElementById('ind-form-wrap').style.display = 'none';
  renderListaIndicadores();
  renderDetalleIndicador(periodo);
  if(typeof _migrarSueldoMinimo === 'function') _migrarSueldoMinimo();
  renderCambioMinimo();
  renderCalendarioLegal();
  verificarAlertaIndicadores();
}

/* ✅ I3 — UF: acepta "41.247,63", "41247,63" y también "41247.63" (punto
   como decimal). Antes "41247.63" se guardaba como 4.124.763. Regla: si
   hay coma, la coma es el decimal y los puntos son miles; si no hay coma
   y el último punto va seguido de 1 o 2 dígitos, ese punto es el decimal. */
function _parsearUF(raw){
  const v = String(raw||'').trim().replace(/\s/g,'');
  if(!v) return null;
  let num;
  if(v.includes(',')) num = parseFloat(v.replace(/\./g,'').replace(',','.'));
  else if(/\.\d{1,2}$/.test(v)) num = parseFloat(v.replace(/\.(?=\d{3}(\.|$))/g,''));
  else num = parseFloat(v.replace(/\./g,''));
  return isNaN(num) ? null : num;
}

/* ✅ I3 — al escribir la UF, un punto usado como decimal ("41247." o un
   valor pegado "41247.63") se convierte en coma antes de formatear; si no,
   formatearUF lo borraba y la UF quedaba ×100. */
/* ✅ 20-12-2026 — al TIPEAR "41.439,89" el punto de miles se convertía en
   coma decimal ("41," → quedaba 41,43). Ahora, mientras se escribe solo se
   quitan caracteres que no sirven ($, espacios, letras); el formato se
   ordena al salir del campo, cuando ya se sabe qué es miles y qué decimal. */
function formatearUFIndicador(input){
  const limpio = input.value.replace(/[^0-9.,]/g, '');
  if(limpio !== input.value) input.value = limpio;
}
function ordenarUFIndicador(input){
  const n = _parsearUF(input.value);
  if(n != null) input.value = n.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ✅ I2 — Datos obligatorios y rangos razonables. Devuelve [{id, texto}]. */
function _validarIndicador(ind){
  const err = [];
  const req = (id, val, texto, min, max) => {
    if(val == null || val === '' || isNaN(val)) err.push({ id, texto: `${texto} (vacío)` });
    else if((min != null && val < min) || (max != null && val > max)) err.push({ id, texto: `${texto} (valor fuera de rango: ${String(val).replace('.',',')})` });
  };
  req('ind-f-uf',        ind.uf,                 'Valor UF', 20000, 100000);
  req('ind-f-utm',       ind.utm,                'UTM', 30000, 200000);
  req('ind-f-tope-afp',  ind.tope_imponible_afp, 'Tope imponible AFP', 1000000, 10000000);
  req('ind-f-tope-afc',  ind.tope_imponible_afc, 'Tope imponible AFC', 1000000, 15000000);
  req('ind-f-renta-min', ind.renta_minima,       'Renta mínima', 200000, 2000000);
  req('ind-f-sis',       ind.sis,                'Tasa SIS', 0, 5);
  if(ind.periodo >= '2025-08') req('ind-f-exp-vida', ind.exp_vida, 'Expectativa de Vida', 0, 5);
  if(ind.periodo >= '2026-08') req('ind-f-rentabilidad-protegida', ind.rentabilidad_protegida, 'Rentabilidad Protegida', 0, 5);
  const nombres = {capital:'Capital',cuprum:'Cuprum',habitat:'Habitat',planvital:'PlanVital',provida:'Provida',modelo:'Modelo',uno:'Uno'};
  Object.keys(nombres).forEach(k => req(`ind-f-afp-${k}-trab`, ind.afp?.[k]?.trabajador, `AFP ${nombres[k]} trabajador`, 9, 14));
  req('ind-f-afc-indef-emp',  ind.afc?.indefinido?.empleador,  'AFC indefinido empleador', 0, 5);
  req('ind-f-afc-indef-trab', ind.afc?.indefinido?.trabajador, 'AFC indefinido trabajador', 0, 5);
  req('ind-f-afc-fijo-emp',   ind.afc?.fijo?.empleador,        'AFC plazo fijo empleador', 0, 5);
  // G — opcional, pero si se llena una casilla debe llenarse la otra y sumar 7%
  const c = ind.salud_ccaf?.ccaf, fo = ind.salud_ccaf?.fonasa;
  if((c != null) !== (fo != null)) err.push({ id: c == null ? 'ind-f-salud-ccaf' : 'ind-f-salud-fonasa', texto: 'Distribución 7% salud: completa ambas casillas' });
  else if(c != null && Math.abs((c + fo) - 7) > 0.001) err.push({ id: 'ind-f-salud-ccaf', texto: `Distribución 7% salud: CCAF + Fonasa deben sumar 7% (suman ${String(+(c+fo).toFixed(2)).replace('.',',')}%)` });
  return err;
}

function _marcarCamposIndicador(ids){
  document.querySelectorAll('#ind-form-wrap input').forEach(el => {
    el.style.borderColor = ids.includes(el.id) ? 'var(--t-peligro)' : '';
    el.style.background  = ids.includes(el.id) ? 'var(--t-peligro-sua)' : '';
  });
}

/* ── ELIMINAR ───────────────────────────────────────────── */
function eliminarIndicadorPeriodo(periodo){
  if(!confirm(`¿Eliminar los indicadores de ${getNombreMes(periodo)}?`)) return;
  indicadores = indicadores.filter(i => i.periodo !== periodo);
  guardarIndicadores();
  renderListaIndicadores();
  renderDetalleIndicador(periodo);
  verificarAlertaIndicadores();
  toast('🗑️ Período eliminado', 'exito');
}

/* ── VISTA DETALLE (SOLO LECTURA) ───────────────────────── */
function renderDetalleIndicador(periodo){
  const cont = document.getElementById('ind-detalle-cont');
  if(!cont) return;
  const ind = getIndicadoresPorPeriodo(periodo);

  if(!ind){
    cont.innerHTML = `<div class="card" style="text-align:center;padding:30px;color:var(--texto3);">
      No hay indicadores para <strong>${getNombreMes(periodo)||periodo}</strong>.
      <br><br>
      <button class="btn btn-primary btn-sm" onclick="nuevoIndicadorManual()">
        <i class="ti ti-plus"></i> Ingresar ahora
      </button>
    </div>`;
    return;
  }

  const fmt  = v => v != null ? '$'+v.toLocaleString('es-CL') : '—';
  const fmtP = v => v != null ? v+'%' : '—';
  const afpNombres = {capital:'Capital',cuprum:'Cuprum',habitat:'Habitat',planvital:'PlanVital',provida:'Provida',modelo:'Modelo',uno:'Uno'};

  cont.innerHTML = `
    <div class="g4" style="margin-bottom:16px;">
      <div class="kpi azul"><div class="kpi-label">Valor UF</div><div class="kpi-value" style="font-size:20px;">${fmt(ind.uf)}</div><div class="kpi-sub">${getNombreMes(periodo)}</div></div>
      <div class="kpi verde"><div class="kpi-label">UTM</div><div class="kpi-value" style="font-size:20px;">${fmt(ind.utm)}</div><div class="kpi-sub">valor mensual</div></div>
      <div class="kpi amarillo"><div class="kpi-label">Tope AFP</div><div class="kpi-value" style="font-size:20px;">${fmt(ind.tope_imponible_afp)}</div><div class="kpi-sub">90 UF</div></div>
      <div class="kpi rojo"><div class="kpi-label">Tasa SIS</div><div class="kpi-value" style="font-size:20px;">${fmtP(ind.sis)}</div><div class="kpi-sub">seg. invalidez</div></div>
    </div>

    ${_detalleTipoPrevired(ind, periodo)}

    <div style="display:flex;gap:8px;margin-top:4px;">
      <button class="btn btn-secondary btn-sm" onclick="editarIndicadorExistente('${periodo}')">
        <i class="ti ti-edit"></i> Editar
      </button>
      <button class="btn btn-danger btn-sm" onclick="eliminarIndicadorPeriodo('${periodo}')">
        <i class="ti ti-trash"></i> Eliminar
      </button>
    </div>`;
}

/* Vista de solo lectura con los mismos recuadros y el mismo orden del PDF
   de Previred (20-12-2026). */
function _detalleTipoPrevired(ind, periodo){
  const fmt  = v => v != null ? '$ ' + Number(v).toLocaleString('es-CL') : '—';
  const fmtU = v => v != null ? '$ ' + Number(v).toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2}) : '—';
  const pct  = v => v != null ? String(v).replace('.',',') + '%' : '—';
  const ri   = v => v != null ? pct(v) + ' R.I.' : '—';
  const cap  = t => t.charAt(0).toUpperCase() + t.slice(1);
  const [a, m] = periodo.split('-').map(Number);
  const finDe = d => `Al ${d.getDate()} de ${d.toLocaleDateString('es-CL',{month:'long'})} del ${d.getFullYear()}`;
  const fila = (l, v) => `<div class="prv-fila"><span>${l}</span><span class="prv-det">${v}</span></div>`;
  const caja = (t, c, ref) => `<div class="prv-caja"><div class="prv-cab">${t}${ref ? ' <span class="prv-ref">Referencia</span>' : ''}</div><div class="prv-cuerpo">${c}</div></div>`;
  const tabla = (cab, filas) => `<table class="prv-tabla"><thead><tr>${cab.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${filas.map(f=>`<tr>${f.map((c,i)=>`<td${i?' class="prv-det"':''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const afpN = {capital:'Capital',cuprum:'Cuprum',habitat:'Habitat',planvital:'PlanVital',provida:'Provida',modelo:'Modelo',uno:'Uno'};
  const af = ind.asignacion_familiar || [];
  const afT = t => af.find(x => x.tramo === t) || {};
  const tp = ind.trabajo_pesado || {};
  const sig = new Date(a, m, 1);
  const pSig = `${sig.getFullYear()}-${String(sig.getMonth()+1).padStart(2,'0')}`;
  const izq = [
    caja('Valor UF', fila(finDe(new Date(a, m, 0)), fmtU(ind.uf)) + fila(finDe(new Date(a, m-1, 0)), fmtU(ind.uf_mes_anterior))),
    caja('Rentas Topes Imponibles', fila('Para afiliados a una AFP (90 UF)', fmt(ind.tope_imponible_afp)) + fila('Para afiliados al INP (60 UF)', fmt(ind.tope_imponible_inp)) + fila('Para Seguro de Cesantía (135,2 UF)', fmt(ind.tope_imponible_afc))),
    caja('Tasa Cotización AFP', tabla(['AFP','Cargo del Trabajador','Cargo del Empleador','Total a Pagar'], Object.entries(ind.afp||{}).map(([k,v]) => [afpN[k]||k, pct(v.trabajador), pct(v.empleador), pct(v.total)]))),
    caja('Seguro de Cesantía (AFC)', tabla(['Contrato','Empleador','Trabajador'], [
      ['Plazo Indefinido', ri(ind.afc?.indefinido?.empleador), ri(ind.afc?.indefinido?.trabajador)],
      ['Plazo Fijo', ri(ind.afc?.fijo?.empleador), '—'],
      ['Plazo Indefinido 11 años o más', ri(ind.afc?.indefinido_11anios?.empleador), '—'],
      ['Trabajador de Casa Particular', ri(ind.afc?.casa_particular?.empleador), '—']])),
    caja('Ahorro Previsional Voluntario (APV)', fila('Tope Mensual (50 UF)', fmt(ind.apv?.tope_mensual)) + fila('Tope Anual (600 UF)', fmt(ind.apv?.tope_anual)) + '<div class="prv-subcab">Depósito Convenido</div>' + fila('Tope Anual (900 UF)', fmt(ind.deposito_convenido_tope)), true),
  ];
  const der = [
    caja('UTM · UTA', tabla(['Valor','UTM','UTA'], [[cap(getNombreMes(periodo)).replace(' de ',' '), fmt(ind.utm), fmt(ind.uta)]])),
    caja('Rentas Mínimas Imponibles', fila('Trab. Dependientes e Independientes', fmt(ind.renta_minima)) + fila('Menores de 18 y Mayores de 65', fmt(ind.renta_menor18)) + fila('Trabajadores de Casa Particular', fmt(ind.renta_casa_particular)) + fila('Para fines no remuneracionales', fmt(ind.renta_no_remuneracional))),
    caja('Seguro Social', fila('Rentabilidad Protegida', pct(ind.rentabilidad_protegida)) + fila('Expectativa de Vida', pct(ind.exp_vida)) + fila('Seguro de Invalidez y Sobrevivencia (SIS)', pct(ind.sis)))
      + caja('Distribución del 7% Salud, para empleadores afiliados a CCAF', ind.salud_ccaf?.ccaf != null ? fila('CCAF', ri(ind.salud_ccaf.ccaf)) + fila('FONASA', ri(ind.salud_ccaf.fonasa)) : '<div class="prv-fila"><span>Sin CCAF — el 7% va completo a Fonasa</span></div>'),
    caja('Cotización para Trabajos Pesados', tabla(['Calificación','Empleador','Trabajador'], [
      ['Trabajo Pesado', ri(tp.pesado?.empleador), ri(tp.pesado?.trabajador)],
      ['Trabajo Menos Pesado', ri(tp.menos_pesado?.empleador), ri(tp.menos_pesado?.trabajador)]]), true),
    caja('Asignación Familiar', tabla(['Tramo','Monto','Requisito de Renta'], [
      ['1 (A)', fmt(afT('A').monto), `Renta ≤ ${fmt(afT('A').hasta)}`],
      ['2 (B)', fmt(afT('B').monto), `Renta > ${fmt(afT('A').hasta)} ≤ ${fmt(afT('B').hasta)}`],
      ['3 (C)', fmt(afT('C').monto), `Renta > ${fmt(afT('B').hasta)} ≤ ${fmt(afT('C').hasta)}`],
      ['4 (D)', '—', `Renta > ${fmt(afT('C').hasta)}`]])),
  ];
  return `<div class="prv-periodo"><span class="prv-periodo-texto">Remuneraciones <b>${cap(getNombreMes(periodo)).replace(' de ',' ')}</b> · Cotizaciones a pagar en <b>${cap(getNombreMes(pSig)).replace(' de ',' ')}</b></span></div>
    <div class="prv-grid">${izq.map((c,i) => `<div class="prv-col">${c}</div><div class="prv-col">${der[i]}</div>`).join('')}</div>`;
}

/* ── API PÚBLICA PARA CALCULO.JS ────────────────────────── */
function getTasaAFP(afpKey, periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  return ind?.afp?.[afpKey.toLowerCase()] || null;
}
function getTopeImponible(periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  return ind?.tope_imponible_afp || null;
}
function getTopeAFC(periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  return ind?.tope_imponible_afc || null;
}
function getRentaMinima(periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  return ind?.renta_minima || null;
}

/* ✅ Nuevo — validación de sueldo mínimo. El dato ya se cargaba en este
   formulario (renta_minima, renta_menor18) desde hacía tiempo, pero
   nada lo usaba — quedaba guardado sin que ningún módulo lo
   consultara. Confirmado con fuentes oficiales (Ley N°21.830, DT
   ORD. N°307/28): el ingreso mínimo mensual tiene dos tramos según
   edad — $553.553 para 18 a 65 años, $412.938 para menores de 18 o
   mayores de 65 (vigentes desde 01-05-2026) — y se aplica de forma
   proporcional a la jornada pactada (no a jornada completa) si es
   menor a la jornada de referencia. */
function _edadEnPeriodo(fecha_nacimiento, periodo){
  if(!fecha_nacimiento || !periodo) return null;
  const fnac = new Date(fecha_nacimiento+'T12:00:00');
  const [anio, mes] = periodo.split('-').map(Number);
  const finPeriodo = new Date(anio, mes, 0, 12); // último día del período — la edad "a la fecha del pago"
  let edad = finPeriodo.getFullYear() - fnac.getFullYear();
  const mDiff = finPeriodo.getMonth() - fnac.getMonth();
  if(mDiff < 0 || (mDiff === 0 && finPeriodo.getDate() < fnac.getDate())) edad--;
  return edad;
}

function _sueldoMinimoAplicable(t, periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind || !ind.renta_minima) return null; // sin dato cargado ese período — no se puede validar, no se asume nada
  const edad = _edadEnPeriodo(t?.fecha_nacimiento, periodo);
  const esMenorOMayor = edad !== null && (edad < 18 || edad >= 65);
  const base = (esMenorOMayor && ind.renta_menor18) ? ind.renta_menor18 : ind.renta_minima;
  return { monto: base, tramo: esMenorOMayor ? 'menor de 18 o mayor de 65' : '18 a 65 años' };
}


/* ════════════════════════════════════════════════════════════════════
   ✅ FERIADOS (Paso 2b, auditoría Ausencias y Permisos, 06-10-2026)
   Calendario de feriados legales editable por año. Se guarda en
   localStorage ('agro_feriados') como [{id, fecha:'AAAA-MM-DD', nombre,
   ambito:'nacional'|'regional'}]. Lo usarán:
     · Paso 2c — un feriado nunca se cuenta como falta.
     · Paso 2d — un feriado no se descuenta de las vacaciones (Art. 69).
   Precarga solo años verificados contra fuente oficial (2026: feriados.cl,
   que cita la Biblioteca del Congreso Nacional). Los demás años los carga
   el usuario cuando se publique la lista oficial — igual que los
   indicadores. Si un año no tiene feriados, el sistema avisa en vez de
   asumir que no hay ninguno.
   ════════════════════════════════════════════════════════════════════ */
const LOCAL_FERIADOS = 'agro_feriados';
let feriados = [];
let _feriadoEditandoId = null;

const FERIADOS_PRECARGA = {
  '2026': [
    ['2026-01-01','Año Nuevo'],
    ['2026-04-03','Viernes Santo'],
    ['2026-04-04','Sábado Santo'],
    ['2026-05-01','Día Nacional del Trabajo'],
    ['2026-05-21','Día de las Glorias Navales'],
    ['2026-06-21','Día Nacional de los Pueblos Indígenas'],
    ['2026-06-29','San Pedro y San Pablo'],
    ['2026-07-16','Día de la Virgen del Carmen'],
    ['2026-08-15','Asunción de la Virgen'],
    ['2026-09-18','Independencia Nacional'],
    ['2026-09-19','Día de las Glorias del Ejército'],
    ['2026-10-12','Encuentro de Dos Mundos'],
    ['2026-10-31','Día de las Iglesias Evangélicas y Protestantes'],
    ['2026-11-01','Día de Todos los Santos'],
    ['2026-12-08','Inmaculada Concepción'],
    ['2026-12-25','Navidad'],
  ],
  // ✅ dic 2026 — verificado con varias fuentes (17 feriados; San Pedro y
  // San Pablo se traslada al lunes 28-06, Encuentro de Dos Mundos al lunes
  // 11-10, feriado adicional de Fiestas Patrias el viernes 17-09).
  '2027': [
    ['2027-01-01','Año Nuevo'],
    ['2027-03-26','Viernes Santo'],
    ['2027-03-27','Sábado Santo'],
    ['2027-05-01','Día Nacional del Trabajo'],
    ['2027-05-21','Día de las Glorias Navales'],
    ['2027-06-21','Día Nacional de los Pueblos Indígenas'],
    ['2027-06-28','San Pedro y San Pablo'],
    ['2027-07-16','Día de la Virgen del Carmen'],
    ['2027-08-15','Asunción de la Virgen'],
    ['2027-09-17','Feriado adicional de Fiestas Patrias'],
    ['2027-09-18','Independencia Nacional'],
    ['2027-09-19','Día de las Glorias del Ejército'],
    ['2027-10-11','Encuentro de Dos Mundos'],
    ['2027-10-31','Día de las Iglesias Evangélicas y Protestantes'],
    ['2027-11-01','Día de Todos los Santos'],
    ['2027-12-08','Inmaculada Concepción'],
    ['2027-12-25','Navidad'],
  ],
};

function cargarFeriados(){
  try{ feriados = Datos.leer(LOCAL_FERIADOS, null) || []; }
  catch{ feriados = []; }
}

function guardarFeriados(){
  feriados.sort((a,b) => a.fecha.localeCompare(b.fecha));
  Datos.guardar(LOCAL_FERIADOS, feriados);
}

/* API para el resto del sistema (2c / 2d). Lee siempre desde
   localStorage para no depender de que la pantalla se haya abierto. */
/* Con caché: el conteo de faltas la llama por cada día y trabajador.
   Se invalida sola si cambia lo guardado en localStorage. */
let _feriadosCacheRaw = null, _feriadosCacheSet = new Set();
function esFeriado(fechaISO){
  const raw = Datos.leerTexto(LOCAL_FERIADOS) || '[]';
  if(raw !== _feriadosCacheRaw){
    let lista = [];
    try{ lista = JSON.parse(raw) || []; }catch{ lista = []; }
    _feriadosCacheSet = new Set(lista.map(f => f.fecha));
    _feriadosCacheRaw = raw;
  }
  return _feriadosCacheSet.has(fechaISO);
}

function feriadosDelAnio(anio){
  cargarFeriados();
  return feriados.filter(f => f.fecha.slice(0,4) === String(anio));
}

function tieneFeriadosCargados(anio){
  return feriadosDelAnio(anio).length > 0;
}

/* Día de la semana sin riesgo de zona horaria (ancla a mediodía local). */
function _nombreDiaFeriado(fechaISO){
  return ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date(fechaISO + 'T12:00:00').getDay()];
}

/* Desde una alerta: abre Previsión con el año pedido y baja a Feriados. */
function irAFeriados(anio){
  irA('feriados');
  setTimeout(() => {
    const sel = document.getElementById('fer-anio');
    if(sel && anio){
      if(![...sel.options].some(o => o.value === String(anio))) sel.add(new Option(String(anio), String(anio)));
      sel.value = String(anio);
    }
    if(typeof renderFeriados === 'function') renderFeriados();
    (sel?.closest('.card') || sel)?.scrollIntoView({ behavior:'smooth', block:'start' });
  }, 150);
}

function _anioFeriadosSeleccionado(){
  return document.getElementById('fer-anio')?.value || hoyISO().slice(0,4);
}

function _poblarAniosFeriados(){
  const sel = document.getElementById('fer-anio');
  if(!sel) return;
  cargarFeriados();
  const actual = Number(hoyISO().slice(0,4));
  const anios = new Set([actual - 1, actual, actual + 1,
    ...Object.keys(FERIADOS_PRECARGA).map(Number),
    ...feriados.map(f => Number(f.fecha.slice(0,4)))]);
  const previo = sel.value || String(actual);
  sel.innerHTML = [...anios].sort((a,b) => a-b).map(a => `<option value="${a}">${a}</option>`).join('');
  sel.value = [...anios].includes(Number(previo)) ? previo : String(actual);
}

function renderFeriados(){
  const tbody = document.getElementById('tbody-feriados');
  if(!tbody) return;
  _poblarAniosFeriados();
  const anio  = _anioFeriadosSeleccionado();
  const lista = feriadosDelAnio(anio).sort((a,b) => a.fecha.localeCompare(b.fecha));

  // Aviso de año vacío + botón de precarga (solo años verificados)
  const aviso = document.getElementById('fer-aviso');
  const btnPre = document.getElementById('fer-btn-precarga');
  const pre = FERIADOS_PRECARGA[anio] || [];
  const faltanPre = pre.filter(([f]) => !lista.some(x => x.fecha === f)).length;
  if(btnPre){
    btnPre.style.display = faltanPre ? '' : 'none';
    btnPre.innerHTML = `<i class="ti ti-download"></i> Cargar feriados nacionales ${anio}${faltanPre < pre.length ? ` (faltan ${faltanPre})` : ''}`;
  }
  if(aviso){
    if(!lista.length){
      aviso.style.display = 'flex';
      /* ✅ 20-12-2026 — mensaje más claro: dice por qué importa y cuál es
         el paso (un clic) en vez de dejar elegir entre dos caminos. */
      aviso.innerHTML = `<i class="ti ti-alert-triangle" style="font-size:16px;flex-shrink:0;margin-top:2px;"></i><div style="line-height:1.55;">
        <strong>Faltan los feriados de ${anio}.</strong> Sin ellos, un trabajador que no vino un feriado aparece con falta y se le descuenta el día.
        ${pre.length
          ? `<div style="margin-top:8px;"><button type="button" class="btn btn-primary btn-sm" onclick="precargarFeriados()"><i class="ti ti-download"></i> Cargar los ${pre.length} feriados nacionales ${anio}</button></div>
             <div style="margin-top:6px;font-size:13.5px;">Es un solo clic: la lista ya viene revisada en el sistema. Después, agrega abajo solo los feriados <strong>regionales</strong> de la zona de tus faenas (si los hay).</div>`
          : `<div style="margin-top:6px;">La lista de ${anio} todavía no viene en el sistema. Ábrela con <strong>Ver calendario de feriados</strong> y agrega cada uno abajo con su fecha y nombre.</div>`}
      </div>`;
    } else {
      aviso.style.display = 'none';
    }
  }

  tbody.innerHTML = lista.length ? lista.map(f => `
    <tr>
      <td>${fmtFecha(f.fecha)}</td>
      <td>${_nombreDiaFeriado(f.fecha)}</td>
      <td>${f.nombre}</td>
      <td>${f.ambito === 'regional' ? '<span class="badge badge-amarillo">Regional</span>' : '<span class="badge badge-verde">Nacional</span>'}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" onclick="editarFeriado('${f.id}')" title="Editar"><i class="ti ti-pencil"></i></button>
        <button class="btn btn-danger btn-sm" onclick="eliminarFeriado('${f.id}')" title="Eliminar"><i class="ti ti-trash"></i></button>
      </td>
    </tr>`).join('')
    : `<tr><td colspan="5" style="text-align:center;padding:22px;color:var(--texto3);">Sin feriados para ${anio}</td></tr>`;
}

function precargarFeriados(){
  const anio = _anioFeriadosSeleccionado();
  const pre  = FERIADOS_PRECARGA[anio];
  if(!pre){ toast(`⚠️ No hay una lista verificada de feriados ${anio} para precargar`, 'error'); return; }
  cargarFeriados();
  let agregados = 0;
  pre.forEach(([fecha, nombre], i) => {
    if(feriados.some(f => f.fecha === fecha)) return;
    feriados.push({ id: `fer_${Date.now()}_${i}`, fecha, nombre, ambito: 'nacional' });
    agregados++;
  });
  guardarFeriados();
  renderFeriados();
  toast(agregados ? `✅ ${agregados} feriado${agregados!==1?'s':''} nacional${agregados!==1?'es':''} de ${anio} cargado${agregados!==1?'s':''}` : `Los feriados de ${anio} ya estaban cargados`);
}

function guardarFeriado(){
  const fecha  = document.getElementById('fer-fecha')?.value || '';
  const nombre = (document.getElementById('fer-nombre')?.value || '').trim();
  const ambito = document.getElementById('fer-ambito')?.value || 'nacional';
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){ toast('⚠️ Ingresa la fecha del feriado', 'error'); return; }
  if(!nombre){ toast('⚠️ Ingresa el nombre del feriado', 'error'); return; }
  cargarFeriados();
  const dup = feriados.find(f => f.fecha === fecha && f.id !== _feriadoEditandoId);
  if(dup){ toast(`⚠️ El ${fmtFecha(fecha)} ya está registrado como "${dup.nombre}"`, 'error'); return; }
  if(_feriadoEditandoId){
    const f = feriados.find(x => x.id === _feriadoEditandoId);
    if(f) Object.assign(f, { fecha, nombre, ambito });
  } else {
    feriados.push({ id: `fer_${Date.now()}`, fecha, nombre, ambito });
  }
  guardarFeriados();
  const fueEdicion = !!_feriadoEditandoId;
  cancelarEdicionFeriado();
  const selAnio = document.getElementById('fer-anio');
  _poblarAniosFeriados();
  if(selAnio) selAnio.value = fecha.slice(0,4);
  renderFeriados();
  toast(fueEdicion ? '✅ Feriado actualizado' : '✅ Feriado agregado');
}

function editarFeriado(id){
  cargarFeriados();
  const f = feriados.find(x => x.id === id);
  if(!f) return;
  _feriadoEditandoId = id;
  document.getElementById('fer-fecha').value  = f.fecha;
  document.getElementById('fer-nombre').value = f.nombre;
  document.getElementById('fer-ambito').value = f.ambito || 'nacional';
  const btn = document.getElementById('fer-btn-guardar');
  if(btn) btn.innerHTML = '<i class="ti ti-device-floppy"></i> Guardar cambios';
  const can = document.getElementById('fer-btn-cancelar');
  if(can) can.style.display = '';
}

function cancelarEdicionFeriado(){
  _feriadoEditandoId = null;
  ['fer-fecha','fer-nombre'].forEach(id => { const e = document.getElementById(id); if(e) e.value = ''; });
  const amb = document.getElementById('fer-ambito'); if(amb) amb.value = 'nacional';
  const btn = document.getElementById('fer-btn-guardar');
  if(btn) btn.innerHTML = '<i class="ti ti-plus"></i> Agregar';
  const can = document.getElementById('fer-btn-cancelar');
  if(can) can.style.display = 'none';
}

function eliminarFeriado(id){
  cargarFeriados();
  const f = feriados.find(x => x.id === id);
  if(!f) return;
  if(!confirm(`¿Eliminar el feriado "${f.nombre}" del ${fmtFecha(f.fecha)}?`)) return;
  feriados = feriados.filter(x => x.id !== id);
  guardarFeriados();
  if(_feriadoEditandoId === id) cancelarEdicionFeriado();
  renderFeriados();
  toast('Feriado eliminado');
}


/* ════════════════════════════════════════════════════════════════════
   ✅ dic 2026 — CAMBIO DEL INGRESO MÍNIMO y CALENDARIO DE CAMBIOS LEGALES
   El mínimo vive en Indicadores del mes (uno por mes): al cargar un mes
   con un mínimo distinto al anterior se avisa cuántos contratos "sueldo
   mínimo legal" se actualizan solos y cuántos pactados quedan abajo.
   ════════════════════════════════════════════════════════════════════ */
function _cambioMinimoInfo(){
  const lista = (indicadores || []).filter(i => i.renta_minima).sort((a, b) => a.periodo.localeCompare(b.periodo));
  if(lista.length < 2) return null;
  const P = lista[lista.length - 1], Q = lista[lista.length - 2];
  if(+P.renta_minima === +Q.renta_minima) return null;
  if(typeof getPeriodoCerrado === 'function' && P.periodo < getPeriodoCerrado()) return null;
  const minimos = [], bajo = [];
  const trabs = typeof _trabajadoresDelPeriodo === 'function' ? _trabajadoresDelPeriodo('', P.periodo) : [];
  trabs.forEach(t => {
    const c = typeof _getContratoVigente === 'function' ? _getContratoVigente(t.rut, P.periodo) : null;
    if(!c || c.tipo_remuneracion === 'diaria') return;
    if(c.sueldo_minimo_legal){ minimos.push(t); return; }
    const an = typeof _anexosSueldo === 'function' ? _anexosSueldo(t.rut, c).filter(a => a.fecha_vigencia.slice(0, 10) <= P.periodo + '-01').pop() : null;
    const pactado = an ? +an.nuevo_sueldo : (parseFloat(c.sueldo_monto) || 0);
    const min = typeof _minimoLegalContrato === 'function' ? _minimoLegalContrato(t.rut, c, P.periodo) : null;
    if(min && pactado > 0 && pactado < min) bajo.push({ t, pactado, min });
  });
  return { P, Q, minimos, bajo };
}
let _cambioMinimoAbierto = false;
function renderCambioMinimo(){
  const el = document.getElementById('ind-cambio-minimo');
  if(!el) return;
  const info = _cambioMinimoInfo();
  if(!info){ el.innerHTML = ''; return; }
  const { P, Q, minimos, bajo } = info;
  const $ = n => '$' + Math.round(n).toLocaleString('es-CL');
  el.innerHTML = `<div style="background:var(--t-aviso-sua,#FFF6E5);border:1px solid #F0D29A;border-radius:var(--radius,10px);padding:14px 16px;margin-bottom:14px;">
    <div style="font-weight:700;font-size:15px;">⚠️ Cambió el ingreso mínimo en ${getNombreMes(P.periodo)}: ${$(Q.renta_minima)} → ${$(P.renta_minima)}</div>
    <div style="font-size:14px;margin-top:6px;line-height:1.6;">
      • <b>${minimos.length} trabajador${minimos.length === 1 ? '' : 'es'}</b> con <b>sueldo mínimo legal</b> se actualiza${minimos.length === 1 ? '' : 'n'} solo${minimos.length === 1 ? '' : 's'} desde ${getNombreMes(P.periodo)} (liquidación, finiquito y anexos).<br>
      • <b>${bajo.length} trabajador${bajo.length === 1 ? '' : 'es'}</b> con sueldo pactado ${bajo.length === 1 ? 'queda' : 'quedan'} bajo el mínimo${bajo.length ? `: la liquidación ${bajo.length === 1 ? 'le' : 'les'} paga el mínimo (Art. 44)` : ''}.<br>
      • Los meses anteriores no cambian: cada mes usa su propio mínimo.</div>
    ${minimos.length || bajo.length ? `<button class="btn btn-secondary btn-sm" style="margin-top:10px;" onclick="_cambioMinimoAbierto=!_cambioMinimoAbierto; renderCambioMinimo()">${_cambioMinimoAbierto ? 'Ocultar' : 'Ver los trabajadores'}</button>` : ''}
    ${_cambioMinimoAbierto ? `<div style="margin-top:8px;font-size:13.5px;line-height:1.7;">${minimos.map(t => `${t.nombre} · ${t.rut} — sueldo mínimo legal`).concat(bajo.map(x => `<span style="color:var(--t-peligro);">${x.t.nombre} · ${x.t.rut} — pactado ${$(x.pactado)}, mínimo ${$(x.min)}</span>`)).join('<br>')}</div>` : ''}
  </div>`;
}

const LOCAL_CAL_LEGAL = 'agro_calendario_legal';
const _CAL_LEGAL_BASE = [
  { id: 'imm-2027-01', fecha: '2027-01-01', titulo: 'Reajuste del ingreso mínimo (IPC mayo–diciembre 2026)', detalle: 'Ley 21.830 · el monto se publica a más tardar el 15-01-2027 · cárgalo en los indicadores de enero' },
  { id: 'imm-2027-06', fecha: '2027-06-01', etiqueta: 'Junio 2027', titulo: 'Proyecto de ley de nuevo reajuste del ingreso mínimo y asignación familiar', detalle: 'Ley 21.830' },
  { id: 'jornada-40', fecha: '2028-04-26', titulo: 'La jornada baja de 42 a 40 horas semanales', detalle: 'Ley 21.561 · revisar contratos y horarios' },
];
function _calendarioLegal(){
  let l = null;
  try{ l = Datos.leer(LOCAL_CAL_LEGAL, null); }catch(e){ l = null; }
  return Array.isArray(l) ? l : _CAL_LEGAL_BASE.map(x => ({ ...x }));
}
function _guardarCalendarioLegal(l){ Datos.guardar(LOCAL_CAL_LEGAL, l); }
function _calDias(f){ return Math.round((new Date(f + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5); }
let _calForm = false;
function renderCalendarioLegal(){
  const el = document.getElementById('ind-calendario');
  if(!el) return;
  const items = _calendarioLegal().filter(x => !x.fecha || _calDias(x.fecha) >= -60).sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  const fmt = f => f.split('-').reverse().join('-');
  const badge = x => {
    const d = _calDias(x.fecha);
    if(d < 0) return '<span class="badge badge-verde">Ya rige</span>';
    if(x.etiqueta) return '<span class="badge badge-gris">Próximo</span>';
    if(d === 0) return '<span class="badge badge-amarillo">Hoy</span>';
    if(d <= 15) return `<span class="badge badge-amarillo">En ${d} día${d === 1 ? '' : 's'}</span>`;
    return '<span class="badge badge-gris">Próximo</span>';
  };
  el.innerHTML = `<div class="card" style="margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;flex-wrap:wrap;">
      <div style="font-weight:700;font-size:16px;">📅 Calendario de cambios legales</div>
      <button class="btn btn-secondary btn-sm" onclick="_calForm=!_calForm; renderCalendarioLegal()"><i class="ti ti-plus"></i> Agregar fecha</button></div>
    ${_calForm ? `<div class="form-grid" style="margin-bottom:10px;align-items:end;">
      <div class="f-group"><label class="form-label">Fecha *</label><input class="f-input" type="date" id="cal-f"></div>
      <div class="f-group"><label class="form-label">Cambio *</label><input class="f-input" id="cal-t" maxlength="120" placeholder="Ej: nuevo tope imponible"></div>
      <div class="f-group"><label class="form-label">Detalle</label><input class="f-input" id="cal-d" maxlength="160" placeholder="Ley, decreto o qué revisar"></div>
      <div><button class="btn btn-primary btn-sm" onclick="agregarFechaCalendarioLegal()"><i class="ti ti-check"></i> Guardar</button></div></div>` : ''}
    <div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Cambio</th><th>Estado</th><th></th></tr></thead><tbody>
      ${items.map(x => `<tr><td style="white-space:nowrap;font-weight:700;font-size:14px;">${x.etiqueta || fmt(x.fecha)}</td>
        <td class="wrap-ok" style="font-size:14px;"><b>${x.titulo}</b>${x.detalle ? `<div class="tf-rut">${x.detalle}</div>` : ''}</td><td>${badge(x)}</td>
        <td><button class="btn btn-secondary btn-sm" title="Quitar del calendario" onclick="quitarFechaCalendarioLegal('${x.id}')"><i class="ti ti-x"></i></button></td></tr>`).join('')}
      <tr><td style="white-space:nowrap;font-weight:700;font-size:14px;">Cada mes</td><td style="font-size:14px;"><b>UF, UTM, topes imponibles y tasas AFP</b><div class="tf-rut">Vienen con los indicadores de PreviRed</div></td><td><span class="badge badge-azul">Mensual</span></td><td></td></tr>
    </tbody></table></div>
    <div class="tf-rut" style="margin-top:6px;">Se avisa en Alertas 15 días antes de cada fecha.</div></div>`;
}
function agregarFechaCalendarioLegal(){
  const f = document.getElementById('cal-f')?.value || '', t = (document.getElementById('cal-t')?.value || '').trim(), d = (document.getElementById('cal-d')?.value || '').trim();
  if(!f || !t){ toast('⚠️ Indica la fecha y el cambio', 'error'); return; }
  const l = _calendarioLegal(); l.push({ id: 'cal-' + Date.now(), fecha: f, titulo: t, detalle: d });
  _guardarCalendarioLegal(l); _calForm = false; renderCalendarioLegal(); toast('✅ Fecha agregada al calendario', 'exito');
}
function quitarFechaCalendarioLegal(id){
  const x = _calendarioLegal().find(y => y.id === id);
  if(!x || !confirm(`¿Quitar "${x.titulo}" del calendario?`)) return;
  _guardarCalendarioLegal(_calendarioLegal().filter(y => y.id !== id)); renderCalendarioLegal();
}
