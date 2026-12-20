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
function switchTabPrevision(tab){
  ['rem-indicadores','rem-previred'].forEach(id => {
    const btn   = document.getElementById('tab-' + id);
    const panel = document.getElementById('panel-' + id);
    const activo = id === tab;
    if(btn){
      btn.classList.toggle('activo', activo);
    }
    if(panel) panel.style.display = activo ? 'block' : 'none';
  });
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
        <button onclick="irA('prevision',null)" class="btn btn-secondary btn-sm" style="flex-shrink:0;">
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
  switchTabPrevision('rem-indicadores');
  verificarAlertaIndicadores();

  // Período por defecto: el mes a liquidar (I1)
  const sel = document.getElementById('ind-periodo-selector');
  if(sel && !sel.value) sel.value = getPeriodoCerrado();

  renderListaIndicadores();
  renderFeriados(); // ✅ Paso 2b
  const periodo = document.getElementById('ind-periodo-selector')?.value || getPeriodoCerrado();
  renderDetalleIndicador(periodo);

  // Ocultar formulario si no hay nada en edición
  const wrap = document.getElementById('ind-form-wrap');
  if(wrap) wrap.style.display = 'none';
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

  _llenarFormulario({ ...indAnterior, periodo: periodoDestino });
  toast(`✅ Copiado desde ${getNombreMes(periodoAnterior)} — revisa UF, UTM y UTA antes de guardar, suelen cambiar cada mes`, 'exito');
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
  setM('ind-f-utm', ind.utm);
  setM('ind-f-uta', ind.uta);

  // B — Topes y Rentas
  setM('ind-f-tope-afp', ind.tope_imponible_afp);
  setM('ind-f-tope-afc', ind.tope_imponible_afc);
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
    utm:                 getM('ind-f-utm'),
    uta:                 getM('ind-f-uta'),
    tope_imponible_afp:  getM('ind-f-tope-afp'),
    tope_imponible_afc:  getM('ind-f-tope-afc'),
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

    <div class="card" style="margin-bottom:14px;">
      <div class="card-title card-title-oscuro"><i class="ti ti-building-bank"></i> C — Tasas AFP</div>
      <div class="tabla-wrap">
        <table class="tabla" style="min-width:450px;">
          <thead><tr><th>AFP</th><th style="text-align:center;">Trabajador</th><th style="text-align:center;">Empleador</th><th style="text-align:center;">Total</th></tr></thead>
          <tbody>
            ${Object.entries(ind.afp||{}).map(([key,v])=>`<tr>
              <td style="font-size:14.5px;font-weight:500;">${afpNombres[key]||key}</td>
              <td style="text-align:center;">${fmtP(v.trabajador)}</td>
              <td style="text-align:center;">${fmtP(v.empleador)}</td>
              <td style="text-align:center;font-weight:600;">${fmtP(v.total)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="g2" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-title card-title-oscuro"><i class="ti ti-briefcase"></i> E — Seguro de Cesantía (AFC)</div>
        <div style="font-size:14.5px;line-height:2;">
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--borde);padding-bottom:4px;"><span>Plazo Indefinido</span><strong>${fmtP(ind.afc?.indefinido?.empleador)} emp · ${fmtP(ind.afc?.indefinido?.trabajador)} trab</strong></div>
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--borde);padding-bottom:4px;"><span>Plazo Fijo</span><strong>${fmtP(ind.afc?.fijo?.empleador)} emp</strong></div>
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--borde);padding-bottom:4px;"><span>Indefinido 11+ años</span><strong>${fmtP(ind.afc?.indefinido_11anios?.empleador)} emp</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>Casa Particular</span><strong>${fmtP(ind.afc?.casa_particular?.empleador)} emp</strong></div>
        </div>
      </div>
      <div class="card">
        <div class="card-title card-title-oscuro"><i class="ti ti-users"></i> F — Asignación Familiar</div>
        <div style="font-size:14.5px;line-height:2;">
          ${(ind.asignacion_familiar||[]).map(a=>`
            <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--borde);padding-bottom:4px;">
              <span>Tramo ${a.tramo}</span>
              <strong>${fmt(a.monto)}${a.hasta?' · hasta '+fmt(a.hasta):' · sin tope'}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>

    <div style="display:flex;gap:8px;margin-top:4px;">
      <button class="btn btn-secondary btn-sm" onclick="editarIndicadorExistente('${periodo}')">
        <i class="ti ti-edit"></i> Editar
      </button>
      <button class="btn btn-danger btn-sm" onclick="eliminarIndicadorPeriodo('${periodo}')">
        <i class="ti ti-trash"></i> Eliminar
      </button>
    </div>`;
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
      aviso.innerHTML = `<i class="ti ti-alert-triangle" style="font-size:16px;flex-shrink:0;"></i><div><strong>No hay feriados cargados para ${anio}.</strong> ${pre.length
        ? 'Usa "Cargar feriados nacionales" o agrégalos uno por uno.'
        : 'Agrégalos cuando se publique la lista oficial. Mientras tanto, el sistema no puede reconocer los feriados de ese año.'}</div>`;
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
