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
  // ✅ dic 2026 — un mes confirmado con UF provisoria o valores pendientes
  // vuelve a "Sin confirmar" (no se debió poder confirmar así).
  let cambio = false;
  indicadores.forEach(i => {
    if(i.estado === 'confirmado' && Object.values(i.origen || {}).some(t => t === 'provisoria' || t === 'pendiente')){
      i.estado = 'borrador'; delete i.confirmado_por; delete i.confirmado_el; cambio = true;
    }
  });
  if(cambio){ try{ Datos.guardar(LOCAL_INDICADORES, indicadores); }catch(e){} }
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
        ${nombre}${actual ? ' <span class="badge badge-azul" style="margin-left:6px;">Mes a liquidar</span>' : ''}
        ${ind.estado === 'borrador' ? ' <span class="badge badge-amarillo" style="margin-left:4px;">Sin confirmar</span>' : (ind.confirmado_por ? ` <span class="badge badge-verde" style="margin-left:4px;" title="Confirmado por ${ind.confirmado_por} el ${fmtFecha(ind.confirmado_el)}">✓ Confirmado</span>` : '')}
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

  _llenarFormulario({ ...indAnterior, periodo: periodoDestino, uf: null, uf_mes_anterior: indAnterior.uf, origen: {}, estado: 'borrador', confirmado_por: null, confirmado_el: null });
  _indMarcarCopiados(periodoDestino);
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
  // ✅ dic 2026 — topes en UF, origen de cada valor y estado del mes
  const tu = _indTopesUF(ind);
  ['afp', 'afc'].forEach(k => { const el = document.getElementById(`ind-f-tope-${k}-uf`); if(el) el.value = String(tu[k]).replace('.', ','); });
  _indOrigen = { ...(ind.origen || {}) };
  _indEstadoForm = { estado: ind.estado, por: ind.confirmado_por, el: ind.confirmado_el, periodo: ind.periodo };
  const elUFi = document.getElementById('ind-f-uf');
  if(elUFi && !elUFi._topes){ elUFi._topes = true; elUFi.addEventListener('input', () => { delete _indOrigen['ind-f-uf']; _indRecalcularTopes(); }); }
  _indEscucharEdicion();
  _indRenderMarcas();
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
function guardarIndicadorPeriodo(opts = {}){
  const getT = id => document.getElementById(id)?.value?.trim() || null;
  const getM = id => parsearMiles(document.getElementById(id)?.value);
  const getD = id => parsearDecimal(document.getElementById(id)?.value);

  const periodo = getT('ind-f-periodo');
  if(!periodo || !/^\d{4}-\d{2}$/.test(periodo)){
    toast('⚠️ Período inválido — usa el formato AAAA-MM (ej: 2025-09)', 'error');
    return;
  }

  // UF tiene formato especial con coma decimal
  if(periodo > getPeriodoActual() && !getIndicadoresPorPeriodo(periodo)){
    toast(`⚠️ ${getNombreMes(periodo)} todavía no empieza: sus indicadores se preparan solos el día 1`, 'error'); return false;
  }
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
    // ✅ dic 2026 — topes en UF, origen de cada valor y confirmación
    topes_uf: _indLeerTopesUF(),
    origen: { ..._indOrigen },
    estado: opts.confirmar ? 'confirmado' : 'borrador',
    ...(opts.confirmar ? { confirmado_por: sesionActiva?.usuario || 'admin', confirmado_el: hoyISO() } : {}),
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
  if(opts.silencioso){ _indEstadoForm = { estado: nuevoIndicador.estado, periodo }; _indRenderMarcas(); renderListaIndicadores(); if(typeof _migrarSueldoMinimo === 'function') _migrarSueldoMinimo(); renderCambioMinimo(); verificarAlertaIndicadores(); return true; }
  toast(opts.confirmar ? `✅ Indicadores de ${getNombreMes(periodo)} confirmados` : `✅ Indicadores de ${getNombreMes(periodo)} guardados (sin confirmar)`, 'exito');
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
  // ✅ dic 2026 — la primera vez se ve completo; después queda plegado en una línea
  let estado = null; try{ estado = localStorage.getItem('agro_calendario_plegado'); }catch(e){}
  if(estado === null){ try{ localStorage.setItem('agro_calendario_plegado', 'plegado'); }catch(e){} }
  else if(estado === 'plegado' && !_calForm){
    const prox = items.filter(x => x.fecha && _calDias(x.fecha) >= 0)[0];
    el.innerHTML = `<div class="card" style="margin-bottom:14px;padding:10px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
      <span style="font-weight:700;font-size:15px;">📅 Calendario de cambios legales</span>
      ${prox ? `<span style="font-size:14px;color:var(--texto2);">· Próximo: <b style="color:var(--texto);">${prox.etiqueta || fmt(prox.fecha)}</b> ${prox.titulo}</span> ${badge(prox)}` : '<span style="font-size:14px;color:var(--texto2);">· Sin cambios próximos</span>'}
      <button class="ce-limpiar" style="margin-left:auto;" onclick="_calPlegar(false)">Ver calendario ▾</button></div>`;
    return;
  }
  el.innerHTML = `<div class="card" style="margin-bottom:14px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;flex-wrap:wrap;">
      <div style="font-weight:700;font-size:16px;">📅 Calendario de cambios legales</div>
      <span style="display:flex;gap:8px;align-items:center;">
      <button class="btn btn-secondary btn-sm" onclick="_calForm=!_calForm; renderCalendarioLegal()"><i class="ti ti-plus"></i> Agregar fecha</button>
      <button class="ce-limpiar" onclick="_calPlegar(true)">Ocultar ▴</button></span></div>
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
function _calPlegar(plegar){ try{ localStorage.setItem('agro_calendario_plegado', plegar ? 'plegado' : 'abierto'); }catch(e){} _calForm = false; renderCalendarioLegal(); }
function agregarFechaCalendarioLegal(){
  const f = document.getElementById('cal-f')?.value || '', t = (document.getElementById('cal-t')?.value || '').trim(), d = (document.getElementById('cal-d')?.value || '').trim();
  if(!f || !t){ toast('⚠️ Indica la fecha y el cambio', 'error'); return; }
  const l = _calendarioLegal(); l.push({ id: 'cal-' + Date.now(), fecha: f, titulo: t, detalle: d });
  _guardarCalendarioLegal(l); _calForm = false; try{ localStorage.setItem('agro_calendario_plegado', 'abierto'); }catch(e){} renderCalendarioLegal(); toast('✅ Fecha agregada al calendario', 'exito');
}
function quitarFechaCalendarioLegal(id){
  const x = _calendarioLegal().find(y => y.id === id);
  if(!x || !confirm(`¿Quitar "${x.titulo}" del calendario?`)) return;
  _guardarCalendarioLegal(_calendarioLegal().filter(y => y.id !== id)); renderCalendarioLegal();
}

/* ════════════════════════════════════════════════════════════════════
   ✅ dic 2026 — INDICADORES AUTOMÁTICOS, CONFIRMACIÓN Y VISOR DEL PDF
   · UF y UTM desde mindicador.cl (datos del Banco Central, gratis, con
     CORS); si no responde, se escriben a mano como siempre.
   · Topes en UF → montos calculados con la UF del mes.
   · "Preparar automáticamente": copia el mes anterior + UF/UTM/topes;
     el mes queda "Sin confirmar" (ya sirve para calcular).
   · Barra "Confirmar indicadores" (quién y cuándo).
   · Visor flotante del PDF de PreviRed (solo imagen, no se guarda).
   ════════════════════════════════════════════════════════════════════ */
const _IND_TOPES_UF = { afp: 90, afc: 135.2 };
const _IND_REF_UF = { 'ind-f-apv-mensual': 50, 'ind-f-apv-anual': 600, 'ind-f-dep-convenido': 900 };
let _indOrigen = {};          // id de campo → 'auto' | 'provisoria' | 'calculado' | 'copiado' | 'pendiente'
let _indEstadoForm = {};
let _indEditandoProg = false; // evita que el llenado automático cuente como edición
const _IND_MARCA = {
  auto:       ['✓ automático', 'var(--t-ok)'],
  provisoria: ['UF provisoria', 'var(--t-aviso)'],
  calculado:  ['✓ calculado', 'var(--t-ok)'],
  copiado:    ['(copiado)', 'var(--texto3)'],
  pendiente:  ['⚠ pendiente del decreto', 'var(--t-aviso)'],
};

function _indTopesUF(ind){
  if(ind?.topes_uf) return { ..._IND_TOPES_UF, ...ind.topes_uf };
  const r = { ..._IND_TOPES_UF };
  if(ind?.uf){
    const d = (pesos, def) => pesos ? Math.round(pesos / ind.uf * 10) / 10 : def;
    r.afp = d(ind.tope_imponible_afp, r.afp); r.afc = d(ind.tope_imponible_afc, r.afc);
  }
  return r;
}
function _indLeerTopesUF(){
  const r = {};
  ['afp', 'afc'].forEach(k => { const v = parsearDecimal(document.getElementById(`ind-f-tope-${k}-uf`)?.value); r[k] = v > 0 ? v : _IND_TOPES_UF[k]; });
  return r;
}
function _indSetMiles(id, n){ const el = document.getElementById(id); if(el) el.value = n != null ? Math.round(n).toLocaleString('es-CL') : ''; }
function _indSetUF(id, n){ const el = document.getElementById(id); if(el) el.value = n != null ? n.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''; }

/* Topes y referencias APV en pesos = UF del mes × cantidad de UF */
function _indRecalcularTopes(){
  const uf = _parsearUF(document.getElementById('ind-f-uf')?.value || '');
  if(!uf) return;
  _indEditandoProg = true;
  const tu = _indLeerTopesUF();
  [['afp', 'ind-f-tope-afp'], ['afc', 'ind-f-tope-afc']].forEach(([k, id]) => { _indSetMiles(id, uf * tu[k]); _indOrigen[id] = 'calculado'; });
  Object.entries(_IND_REF_UF).forEach(([id, n]) => { _indSetMiles(id, uf * n); _indOrigen[id] = 'calculado'; });
  _indEditandoProg = false;
  _indRenderMarcas();
}

/* UF del último día del mes y del mes anterior, y UTM del mes */
async function _indTraerUFUTM(periodo){
  const [y, m] = periodo.split('-').map(Number);
  const get = async url => { const r = await fetch(url); if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const anios = m === 1 ? [y - 1, y] : [y];
  const series = {};
  for(const a of anios){ (await get(`https://mindicador.cl/api/uf/${a}`)).serie.forEach(x => { series[String(x.fecha).slice(0, 10)] = +x.valor; }); }
  const ult = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const ultAnt = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
  let uf = series[ult], fechaUF = ult, provisoria = false;
  if(!uf){
    const prev = Object.keys(series).filter(f => f <= ult).sort().pop();
    if(prev){ uf = series[prev]; fechaUF = prev; provisoria = true; }
  }
  const ufAnt = series[ultAnt] || null;
  const utmS = (await get(`https://mindicador.cl/api/utm/${y}`)).serie || [];
  const utmX = utmS.find(x => String(x.fecha).slice(0, 7) === periodo);
  return { uf: uf || null, fechaUF, provisoria, ufAnt, utm: utmX ? Math.round(+utmX.valor) : null };
}

async function actualizarUFyUTM(silencioso){
  const periodo = document.getElementById('ind-f-periodo')?.value || '';
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)){ toast('⚠️ Define primero el período (AAAA-MM)', 'error'); return false; }
  let r;
  try{ r = await _indTraerUFUTM(periodo); }
  catch(e){
    toast('⚠️ No se pudo conectar con el Banco Central (mindicador.cl). Escribe la UF y la UTM a mano desde el PDF de PreviRed.', 'error');
    return false;
  }
  if(!r.uf && !r.utm){ toast(`⚠️ Todavía no hay UF ni UTM publicadas para ${getNombreMes(periodo)}`, 'error'); return false; }
  _indEditandoProg = true;
  if(r.uf){ _indSetUF('ind-f-uf', r.uf); _indOrigen['ind-f-uf'] = r.provisoria ? 'provisoria' : 'auto'; }
  if(r.ufAnt){ _indSetUF('ind-f-uf-ant', r.ufAnt); _indOrigen['ind-f-uf-ant'] = 'auto'; }
  if(r.utm){ _indSetMiles('ind-f-utm', r.utm); _indSetMiles('ind-f-uta', r.utm * 12); _indOrigen['ind-f-utm'] = 'auto'; _indOrigen['ind-f-uta'] = 'calculado'; }
  _indEditandoProg = false;
  _indRecalcularTopes();
  if(!silencioso) toast(r.provisoria
    ? `✅ UTM actualizada. La UF del ${fmtFecha(new Date(Date.UTC(+periodo.slice(0, 4), +periodo.slice(5), 0)).toISOString().slice(0, 10))} aún no se publica: quedó la del ${fmtFecha(r.fechaUF)} como provisoria. Vuelve a actualizar después del día 9.`
    : '✅ UF, UTM y topes actualizados desde el Banco Central', 'exito');
  return true;
}

/* Marca como copiado todo lo que no es automático; el mínimo queda
   "pendiente del decreto" si el calendario tiene un reajuste ese mes. */
function _indMarcarCopiados(periodo){
  document.querySelectorAll('#ind-form-wrap input.prv-in:not(.prv-uf)').forEach(el => {
    if(!el.id || el.disabled || ['ind-f-uf', 'ind-f-uf-ant', 'ind-f-utm', 'ind-f-uta'].includes(el.id)) return;
    if(el.value !== '') _indOrigen[el.id] = 'copiado';
  });
  const reajuste = (typeof _calendarioLegal === 'function' ? _calendarioLegal() : []).some(x => x.fecha && x.fecha.slice(0, 7) === periodo && /m[ií]nimo/i.test(x.titulo));
  if(reajuste) ['ind-f-renta-min', 'ind-f-renta-menor18', 'ind-f-renta-casa', 'ind-f-renta-no-remun'].forEach(id => { _indOrigen[id] = 'pendiente'; });
  _indRenderMarcas();
}

async function prepararIndicadoresMes(periodoArg){
  const periodo = periodoArg || document.getElementById('ind-periodo-selector')?.value || getPeriodoActual();
  if(periodo > getPeriodoActual() && !getIndicadoresPorPeriodo(periodo)){
    toast(`⚠️ ${getNombreMes(periodo)} todavía no empieza: sus indicadores se preparan solos el día 1`, 'error'); return;
  }
  if(getIndicadoresPorPeriodo(periodo)){
    editarIndicadorExistente(periodo);
    toast(`Los indicadores de ${getNombreMes(periodo)} ya existen: revísalos o usa "Actualizar UF y UTM"`, 'exito');
    return;
  }
  const prev = [...(indicadores || [])].filter(i => i.periodo < periodo).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
  const sel = document.getElementById('ind-periodo-selector'); if(sel) sel.value = periodo;
  _llenarFormulario(prev ? { ...prev, periodo, uf: null, uf_mes_anterior: prev.uf, utm: null, uta: null, origen: {}, estado: 'borrador', confirmado_por: null, confirmado_el: null } : { periodo });
  document.getElementById('ind-form-wrap').style.display = 'block';
  document.getElementById('ind-form-wrap').scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  if(prev) _indMarcarCopiados(periodo);
  const ok = await actualizarUFyUTM(true);
  if(ok && prev){
    if(guardarIndicadorPeriodo({ silencioso: true })) toast(`✅ Indicadores de ${getNombreMes(periodo)} preparados y guardados sin confirmar. Revisa lo copiado y lo amarillo, y confirma.`, 'exito');
  } else if(prev) toast(`Copiado desde ${getNombreMes(prev.periodo)}. Completa la UF y la UTM a mano y guarda.`, 'exito');
}

function _indFaltantesConfirmar(periodo, origen){
  const f = [];
  if(periodo > getPeriodoActual()) f.push(`${getNombreMes(periodo)} todavía no empieza`);
  if(Object.values(origen || {}).includes('provisoria')){
    const ult = new Date(Date.UTC(+periodo.slice(0, 4), +periodo.slice(5), 0)).toISOString().slice(0, 10);
    f.push(`la UF del ${fmtFecha(ult)} todavía no se publica (sale cerca del día 9; se actualiza sola)`);
  }
  if(Object.values(origen || {}).includes('pendiente')) f.push('hay valores pendientes del decreto (ingreso mínimo): corrígelos o marca "✓ Revisado" si no cambiaron');
  return f;
}
function confirmarIndicadores(){
  const periodo = document.getElementById('ind-f-periodo')?.value || '';
  const falta = _indFaltantesConfirmar(periodo, _indOrigen);
  if(falta.length){ toast(`⚠️ No se puede confirmar ${/^\d{4}-\d{2}$/.test(periodo) ? getNombreMes(periodo) : 'el mes'} todavía: ${falta.join('; ')}. Puedes usar "Guardar sin confirmar".`, 'error'); return; }
  guardarIndicadorPeriodo({ confirmar: true });
}
function marcarRevisadoIndicador(id){ delete _indOrigen[id]; _indRenderMarcas(); }

/* Editar a mano un campo quita su marca automática/copiada */
function _indEscucharEdicion(){
  document.querySelectorAll('#ind-form-wrap input.prv-in').forEach(el => {
    if(el._marcaEscucha) return; el._marcaEscucha = true;
    el.addEventListener('input', () => { if(_indEditandoProg) return; if(_indOrigen[el.id]){ delete _indOrigen[el.id]; _indRenderMarcas(); } else _indRenderBarra(); });
  });
}
function _indRenderMarcas(){
  document.querySelectorAll('#ind-form-wrap .ind-marca').forEach(x => x.remove());
  Object.entries(_indOrigen).forEach(([id, tipo]) => {
    const el = document.getElementById(id), m = _IND_MARCA[tipo];
    if(!el || !m) return;
    el.insertAdjacentHTML('afterend', `<span class="ind-marca" style="display:block;font-size:11.5px;font-weight:600;color:${m[1]};text-align:right;margin-top:1px;">${m[0]}${tipo === 'pendiente' ? ` <button type="button" class="ce-limpiar" style="font-size:11.5px;padding:0 4px;" onclick="marcarRevisadoIndicador('${id}')" title="El decreto no cambió este valor">✓ Revisado</button>` : ''}</span>`);
  });
  _indRenderBarra();
}
function _indRenderBarra(){
  const el = document.getElementById('ind-barra-resumen');
  if(!el) return;
  const p = document.getElementById('ind-f-periodo')?.value || '';
  const c = { auto: 0, calculado: 0, copiado: 0, pendiente: 0, provisoria: 0 };
  Object.values(_indOrigen).forEach(t => { if(c[t] !== undefined) c[t]++; });
  const est = _indEstadoForm.periodo === p && _indEstadoForm.estado === 'confirmado' && _indEstadoForm.por
    ? `<span class="badge badge-verde">✓ Confirmado por ${_indEstadoForm.por} el ${fmtFecha(_indEstadoForm.el)}</span>`
    : (_indEstadoForm.periodo === p && _indEstadoForm.estado === 'borrador' ? '<span class="badge badge-amarillo">Sin confirmar</span>' : '');
  const partes = [];
  if(c.auto + c.calculado) partes.push(`<span style="color:var(--t-ok);">Automáticos: ${c.auto + c.calculado}</span>`);
  if(c.copiado) partes.push(`Copiados: ${c.copiado}`);
  if(c.pendiente + c.provisoria) partes.push(`<span style="color:var(--t-aviso);font-weight:700;">Revisar: ${c.pendiente + c.provisoria}</span>`);
  el.innerHTML = `<b>Revisión ${p && /^\d{4}-\d{2}$/.test(p) ? getNombreMes(p) : ''}</b> ${est}<div class="tf-rut" style="margin-top:2px;">${partes.join(' · ') || 'Valores ingresados a mano'}</div>`;
}

/* ── Visor flotante del PDF de PreviRed ─────────────────────────────── */
const _PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const _PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
let _visor = { doc: null, pag: 1, zoom: 1, url: null };
function _cargarPdfJs(){
  if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((ok, mal) => {
    const sc = document.createElement('script'); sc.src = _PDFJS_URL;
    sc.onload = () => { try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc = _PDFJS_WORKER; ok(window.pdfjsLib); }catch(e){ mal(e); } };
    sc.onerror = () => mal(new Error('pdf.js'));
    document.head.appendChild(sc);
  });
}
function abrirVisorPDF(){
  let inp = document.getElementById('visor-pdf-archivo');
  if(!inp){
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,.pdf'; inp.id = 'visor-pdf-archivo'; inp.style.display = 'none';
    inp.onchange = () => { const f = inp.files?.[0]; if(f) _visorMostrarArchivo(f); inp.value = ''; };
    document.body.appendChild(inp);
  }
  inp.click();
}
function _visorPosGuardada(){ try{ return JSON.parse(localStorage.getItem('agro_visor_pdf_pos') || 'null'); }catch(e){ return null; } }
function _visorGuardarPos(w){ try{ localStorage.setItem('agro_visor_pdf_pos', JSON.stringify({ left: w.offsetLeft, top: w.offsetTop, width: w.offsetWidth, height: w.offsetHeight })); }catch(e){} }
function _visorVentana(nombre){
  let w = document.getElementById('visor-pdf');
  if(!w){
    const pos = _visorPosGuardada() || { left: Math.max(240, window.innerWidth - 580), top: 110, width: 540, height: Math.min(680, window.innerHeight - 140) };
    w = document.createElement('div'); w.id = 'visor-pdf';
    w.style.cssText = `position:fixed;left:${pos.left}px;top:${pos.top}px;width:${pos.width}px;height:${pos.height}px;min-width:300px;min-height:200px;background:#dfe4ea;border:1px solid #9aa4ae;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.35);z-index:900;display:flex;flex-direction:column;overflow:hidden;resize:both;`;
    w.innerHTML = `<div id="visor-pdf-barra" style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--t-acento,#0F5E6E);color:#fff;cursor:move;user-select:none;">
        <b id="visor-pdf-titulo" style="font-size:14px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">✥ PDF PreviRed</b>
        <button class="btn btn-secondary btn-sm" onclick="abrirVisorPDF()" title="Cambiar PDF"><i class="ti ti-file-upload"></i></button>
        <button class="btn btn-secondary btn-sm" onclick="_visorMinimizar()" title="Minimizar">−</button>
        <button class="btn btn-secondary btn-sm" onclick="cerrarVisorPDF()" title="Cerrar">✕</button></div>
      <div id="visor-pdf-herr" style="display:flex;gap:6px;align-items:center;padding:6px 10px;background:#eef1f4;border-bottom:1px solid #d5dae0;font-size:13px;">
        <button class="btn btn-secondary btn-sm" onclick="_visorZoom(-0.15)">−</button><button class="btn btn-secondary btn-sm" onclick="_visorZoom(0.15)">+</button>
        <span id="visor-pdf-zoom">100%</span>
        <button class="btn btn-secondary btn-sm" onclick="_visorPag(-1)">‹</button><span id="visor-pdf-pag">—</span><button class="btn btn-secondary btn-sm" onclick="_visorPag(1)">›</button>
        <span style="margin-left:auto;">Transparencia</span><input type="range" min="35" max="100" value="100" style="width:80px;" oninput="document.getElementById('visor-pdf').style.opacity=this.value/100"></div>
      <div id="visor-pdf-cuerpo" style="flex:1;overflow:auto;padding:10px;text-align:center;"></div>`;
    document.body.appendChild(w);
    const barra = w.querySelector('#visor-pdf-barra');
    barra.addEventListener('mousedown', ev => {
      if(ev.target.closest('button')) return;
      const dx = ev.clientX - w.offsetLeft, dy = ev.clientY - w.offsetTop;
      const mover = e => { w.style.left = Math.max(0, Math.min(window.innerWidth - 120, e.clientX - dx)) + 'px'; w.style.top = Math.max(0, Math.min(window.innerHeight - 40, e.clientY - dy)) + 'px'; };
      const soltar = () => { document.removeEventListener('mousemove', mover); document.removeEventListener('mouseup', soltar); _visorGuardarPos(w); };
      document.addEventListener('mousemove', mover); document.addEventListener('mouseup', soltar);
    });
    w.addEventListener('mouseup', () => _visorGuardarPos(w));
  }
  w.style.display = 'flex';
  const t = w.querySelector('#visor-pdf-titulo'); if(t) t.textContent = '✥ ' + (nombre || 'PDF PreviRed');
  return w;
}
async function _visorMostrarArchivo(file){
  const w = _visorVentana(file.name);
  const cuerpo = w.querySelector('#visor-pdf-cuerpo');
  cuerpo.innerHTML = '<div style="padding:20px;color:#555;">Cargando PDF…</div>';
  if(_visor.url) URL.revokeObjectURL(_visor.url);
  _visor.url = URL.createObjectURL(file);
  try{
    const pdfjs = await _cargarPdfJs();
    _visor.doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    _visor.pag = 1;
    await _visorDibujar();
  }catch(e){
    // Sin pdf.js (sin internet o bloqueado): visor del navegador
    _visor.doc = null;
    cuerpo.innerHTML = `<iframe src="${_visor.url}" style="width:100%;height:100%;border:0;background:#fff;"></iframe>`;
    const pg = w.querySelector('#visor-pdf-pag'); if(pg) pg.textContent = '—';
  }
}
async function _visorDibujar(){
  const w = document.getElementById('visor-pdf');
  if(!w || !_visor.doc) return;
  const cuerpo = w.querySelector('#visor-pdf-cuerpo');
  const page = await _visor.doc.getPage(_visor.pag);
  const ancho = Math.max(280, cuerpo.clientWidth - 20);
  const base = page.getViewport({ scale: 1 });
  const escala = ancho / base.width * _visor.zoom;
  const vp = page.getViewport({ scale: escala * (window.devicePixelRatio || 1) });
  const cv = document.createElement('canvas');
  cv.width = vp.width; cv.height = vp.height;
  cv.style.width = (vp.width / (window.devicePixelRatio || 1)) + 'px';
  cv.style.boxShadow = '0 1px 6px rgba(0,0,0,.25)'; cv.style.background = '#fff';
  await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
  cuerpo.innerHTML = ''; cuerpo.appendChild(cv);
  w.querySelector('#visor-pdf-pag').textContent = `Pág. ${_visor.pag} / ${_visor.doc.numPages}`;
  w.querySelector('#visor-pdf-zoom').textContent = Math.round(_visor.zoom * 100) + '%';
}
function _visorZoom(d){ _visor.zoom = Math.min(3, Math.max(0.5, Math.round((_visor.zoom + d) * 100) / 100)); _visorDibujar(); }
function _visorPag(d){ if(!_visor.doc) return; const n = _visor.pag + d; if(n < 1 || n > _visor.doc.numPages) return; _visor.pag = n; _visorDibujar(); }
function _visorMinimizar(){
  const w = document.getElementById('visor-pdf'); if(!w) return;
  const min = w.dataset.min === '1';
  ['visor-pdf-herr', 'visor-pdf-cuerpo'].forEach(id => { const e = document.getElementById(id); if(e) e.style.display = min ? '' : 'none'; });
  if(min){ w.style.height = w.dataset.h || '600px'; w.style.resize = 'both'; w.dataset.min = '0'; }
  else { w.dataset.h = w.style.height; w.style.height = 'auto'; w.style.resize = 'none'; w.dataset.min = '1'; }
}
function cerrarVisorPDF(){ const w = document.getElementById('visor-pdf'); if(w) w.style.display = 'none'; }


/* ════════════════════════════════════════════════════════════════════
   ✅ dic 2026 — AL ABRIR EL SISTEMA
   · Si el mes actual no tiene indicadores, se crean solos (copia del mes
     anterior + UF/UTM del Banco Central); sin internet, la UF queda
     copiada como provisoria.
   · Si algún mes tiene la UF provisoria, se vuelve a buscar y, si ya se
     publicó la del último día, se reemplaza y se recalculan los topes.
   ════════════════════════════════════════════════════════════════════ */
function _indRecalcularTopesObjeto(ind){
  const tu = _indTopesUF(ind);
  ind.tope_imponible_afp = Math.round(ind.uf * tu.afp);
  ind.tope_imponible_afc = Math.round(ind.uf * tu.afc);
  ind.topes_uf = { afp: tu.afp, afc: tu.afc };
  if(ind.apv){ ind.apv.tope_mensual = Math.round(ind.uf * 50); ind.apv.tope_anual = Math.round(ind.uf * 600); }
  if(ind.deposito_convenido_tope) ind.deposito_convenido_tope = Math.round(ind.uf * 900);
  ind.origen = { ...(ind.origen || {}), 'ind-f-tope-afp': 'calculado', 'ind-f-tope-afc': 'calculado' };
}
async function _indRefrescarUFProvisorias(){
  let n = 0;
  for(const ind of (indicadores || [])){
    if((ind.origen || {})['ind-f-uf'] !== 'provisoria') continue;
    try{
      const r = await _indTraerUFUTM(ind.periodo);
      if(r.uf && !r.provisoria){
        ind.uf = r.uf; ind.origen['ind-f-uf'] = 'auto';
        if(r.ufAnt){ ind.uf_mes_anterior = r.ufAnt; ind.origen['ind-f-uf-ant'] = 'auto'; }
        if(r.utm && (ind.origen['ind-f-utm'] !== 'auto' || !ind.utm)){ ind.utm = r.utm; ind.uta = r.utm * 12; ind.origen['ind-f-utm'] = 'auto'; ind.origen['ind-f-uta'] = 'calculado'; }
        _indRecalcularTopesObjeto(ind); n++;
      }
    }catch(e){ return n; }
  }
  if(n){ guardarIndicadores(); }
  return n;
}
async function _indCrearMesActual(){
  const periodo = getPeriodoActual();
  if(getIndicadoresPorPeriodo(periodo)) return null;
  const prev = [...(indicadores || [])].filter(i => i.periodo < periodo).sort((a, b) => b.periodo.localeCompare(a.periodo))[0];
  if(!prev) return null;
  const nuevo = JSON.parse(JSON.stringify(prev));
  Object.assign(nuevo, { periodo, estado: 'borrador', fecha_registro: hoyISO() });
  delete nuevo.confirmado_por; delete nuevo.confirmado_el;
  const origen = {};
  Object.keys(prev.origen || {}).forEach(k => { origen[k] = 'copiado'; });
  // Campos copiados aunque el mes anterior no tuviera marcas
  ['ind-f-tope-inp','ind-f-renta-min','ind-f-renta-menor18','ind-f-renta-casa','ind-f-renta-no-remun','ind-f-sis','ind-f-exp-vida','ind-f-rentabilidad-protegida','ind-f-af-A-monto','ind-f-af-B-monto','ind-f-af-C-monto','ind-f-af-A-hasta','ind-f-af-B-hasta','ind-f-af-C-hasta']
    .forEach(k => { origen[k] = 'copiado'; });
  ['capital','cuprum','habitat','planvital','provida','modelo','uno'].forEach(a => ['trab','emp','tot'].forEach(c => { origen[`ind-f-afp-${a}-${c}`] = 'copiado'; }));
  const reajuste = (typeof _calendarioLegal === 'function' ? _calendarioLegal() : []).some(x => x.fecha && x.fecha.slice(0, 7) === periodo && /m[ií]nimo/i.test(x.titulo));
  if(reajuste) ['ind-f-renta-min','ind-f-renta-menor18','ind-f-renta-casa','ind-f-renta-no-remun'].forEach(k => { origen[k] = 'pendiente'; });
  nuevo.uf_mes_anterior = prev.uf; origen['ind-f-uf-ant'] = 'copiado';
  nuevo.origen = origen;
  let r = null;
  try{ r = await _indTraerUFUTM(periodo); }catch(e){ r = null; }
  if(r && r.uf){ nuevo.uf = r.uf; origen['ind-f-uf'] = r.provisoria ? 'provisoria' : 'auto'; } else { nuevo.uf = prev.uf; origen['ind-f-uf'] = 'provisoria'; }
  if(r && r.ufAnt){ nuevo.uf_mes_anterior = r.ufAnt; origen['ind-f-uf-ant'] = 'auto'; }
  if(r && r.utm){ nuevo.utm = r.utm; nuevo.uta = r.utm * 12; origen['ind-f-utm'] = 'auto'; origen['ind-f-uta'] = 'calculado'; }
  else { origen['ind-f-utm'] = 'copiado'; origen['ind-f-uta'] = 'copiado'; }
  _indRecalcularTopesObjeto(nuevo);
  nuevo.origen = { ...origen, ...nuevo.origen };
  if(getIndicadoresPorPeriodo(periodo)) return null;
  indicadores.push(nuevo);
  guardarIndicadores();
  return { nuevo, enLinea: !!(r && (r.uf || r.utm)) };
}
async function indicadoresAlAbrir(){
  try{
    const c = await _indCrearMesActual();
    const n = await _indRefrescarUFProvisorias();
    if(c){
      toast(`📈 Se prepararon los indicadores de ${getNombreMes(c.nuevo.periodo)}${c.enLinea ? ' (UF y UTM del Banco Central)' : ' (sin conexión: UF y UTM copiadas, se actualizarán solas)'}. Revísalos y confírmalos.`, 'exito');
      if(typeof _migrarSueldoMinimo === 'function') _migrarSueldoMinimo();
    } else if(n) toast(`📈 UF actualizada en ${n === 1 ? 'un mes' : n + ' meses'}: ya se publicó la del último día`, 'exito');
    if(c || n){
      if(document.getElementById('p-indicadores')?.classList.contains('activa')) initIndicadores();
      if(typeof verificarAlertaIndicadores === 'function') verificarAlertaIndicadores();
      if(typeof actualizarBadgeAlertas === 'function') actualizarBadgeAlertas();
    }
  }catch(e){}
}
