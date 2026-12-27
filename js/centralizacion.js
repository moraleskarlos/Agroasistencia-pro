/* ════════════════════════════════════════════════════════
   CENTRALIZACION.JS — Centralización contable de remuneraciones
   Genera el asiento contable (debe/haber) del período para
   ingresar al sistema de contabilidad.
   Distinto del "Resumen Contador" de libro.js (ese agrupa
   por institución previsional para Previred; este arma la
   partida contable con cuentas genéricas).
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

/* ── Plan de cuentas genérico (editable por el usuario) ─── */
const LOCAL_PLAN_CUENTAS = 'agro_plan_cuentas';
const PLAN_CUENTAS_DEFAULT = {
  // ── Debe (gastos) ──
  gasto_remuneraciones:   'Gasto Sueldos y Salarios',
  gasto_afp_empleador:    'Gasto Aporte Empleador AFP (0,1% cuenta individual)',
  gasto_sis:              'Gasto SIS (Seguro Invalidez y Sobrevivencia)',
  gasto_exp_vida:         'Gasto Seguro Social — Expectativa de Vida',
  gasto_rentabilidad:     'Gasto Seguro Social — Rentabilidad Protegida',
  gasto_afc_empleador:    'Gasto AFC Empleador',
  gasto_mutual:           'Gasto Seguro de Accidentes (Mutual / ISL)',
  gasto_correcciones:     'Gasto Correcciones de Meses Anteriores',
  gasto_finiquitos:       'Gasto Indemnizaciones y Feriado (Finiquitos)',
  asig_familiar_recuperar:'Asignación Familiar por Recuperar',
  // ── Haber (obligaciones) ──
  remuneraciones_pagar:   'Remuneraciones por Pagar',
  afp_pagar:              'AFP por Pagar',
  seguro_social_pagar:    'Seguro Social Previsional por Pagar',
  salud_pagar:            'Salud por Pagar',
  afc_pagar:              'Seguro de Cesantía por Pagar',
  mutual_pagar:           'Mutual / ISL por Pagar',
  iusc_pagar:             'Impuesto Único por Pagar',
  prestamos_personal:     'Préstamos y Anticipos al Personal',
  alimentos_pagar:        'Retención Pensión de Alimentos por Pagar',
  ccaf_pagar:             'CCAF por Pagar',
  otros_desc_pagar:       'Otros Descuentos por Pagar',
  finiquitos_pagar:       'Finiquitos por Pagar',
  recupero_correcciones:  'Recupero de Pagos en Exceso (Correcciones)',
};

// Nombres por defecto de la versión anterior: si siguen guardados tal
// cual (el usuario no los cambió), se reemplazan por el nombre nuevo.
const PLAN_CUENTAS_ANTERIOR = {
  otros_desc_pagar: 'Otros Descuentos por Pagar (Anticipos/Préstamos)',
};

let plan_cuentas = {};

function cargarPlanCuentas(){
  try{ plan_cuentas = { ...PLAN_CUENTAS_DEFAULT, ...(Datos.leer(LOCAL_PLAN_CUENTAS, null)||{}) }; }
  catch{ plan_cuentas = { ...PLAN_CUENTAS_DEFAULT }; }
  Object.keys(PLAN_CUENTAS_ANTERIOR).forEach(k => {
    if(plan_cuentas[k] === PLAN_CUENTAS_ANTERIOR[k]) plan_cuentas[k] = PLAN_CUENTAS_DEFAULT[k];
  });
}
/* ✅ C9 — código de cuenta opcional (el que usa el contador en su plan de
   cuentas). Se guarda en plan_cuentas.codigos = { clave: '2101' }. */
function _codigoCuenta(key, sub){
  const c = plan_cuentas.codigos || {};
  return (sub && c[`${key}:${sub}`]) || c[key] || '';
}

function guardarPlanCuentas(){
  Datos.guardar(LOCAL_PLAN_CUENTAS, plan_cuentas);
}

/* ── INIT ───────────────────────────────────────────────── */
function initCentralizacion(){
  cargarLiquidaciones();
  cargarIndicadores();
  cargarPlanCuentas();

  const hoy    = new Date();
  const mesAnt = new Date(hoy.getFullYear(), hoy.getMonth()-1, 1);
  const periodoDefault = `${mesAnt.getFullYear()}-${String(mesAnt.getMonth()+1).padStart(2,'0')}`;

  const sel = document.getElementById('cent-periodo-selector');
  if(sel && !sel.value) sel.value = periodoDefault;

  _poblarFiltroEmpresaCentralizacion();
  renderCentralizacion();
}

/* ✅ C7 — empresa obligatoria: cada empresa lleva su propia contabilidad,
   un asiento consolidado de varias empresas no sirve para contabilizar.
   Con una sola empresa, queda elegida de inmediato. */
function _poblarFiltroEmpresaCentralizacion(){
  const sel = document.getElementById('cent-empresa-selector');
  if(!sel) return;
  const val = sel.value;
  const lista = empresas_propias || [];
  // ✅ dic 2026 — opción B: empresa obligatoria, la primera por defecto
  sel.innerHTML = lista.length
    ? lista.map(e => `<option value="${e.id}">${e.razon_social || e.nombre}${e.rut ? ' · ' + e.rut : ''}</option>`).join('')
    : '<option value="">Sin empresas registradas</option>';
  if(val && lista.some(e => e.id === val)) sel.value = val;
  else if(lista.length) sel.value = lista[0].id;
}

function moverMesCentralizacion(n){
  const el = document.getElementById('cent-periodo-selector');
  const [y, m] = (el.value || hoyISO().slice(0,7)).split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  el.value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  renderCentralizacion();
}

/* ✅ dic 2026 — detalle por institución: separa "AFP por pagar" y "Salud
   por pagar" en una línea por AFP / Fonasa / Isapre (mismos grupos que el
   resumen de PreviRed). Se guarda en el plan de cuentas. */
function _detallePorInstitucion(){ return !!plan_cuentas.detalle_institucion; }
function toggleDetalleInstitucionCent(on){
  plan_cuentas.detalle_institucion = !!on;
  guardarPlanCuentas();
  renderCentralizacion();
}
function _nombreSaludCent(l){
  const ss = String(l.sistema_salud || '');
  if(!ss.toLowerCase().includes('isapre')) return 'Fonasa';
  if(ss.trim().toLowerCase() !== 'isapre') return ss;
  const t = (typeof trabajadores !== 'undefined' ? trabajadores : []).find(x => x.rut === l.rut);
  return t?.isapre_nombre || 'Isapre';
}
function _nombreAfpCent(l){
  return (typeof nombreAfp === 'function' ? nombreAfp(l.afp) : null) || _capitalizar(l.afp || 'Sin AFP');
}

/* ✅ C8 — avisos antes de contabilizar (mismo criterio que el LRE). */
function _avisosCentralizacion(periodo, empresaId){
  const avisos = [];
  const lista = _getLiquidacionesCentralizacion(periodo, empresaId);
  if(typeof _trabajadoresDelPeriodo === 'function'){
    const sinLiq = _trabajadoresDelPeriodo(empresaId, periodo)
      .filter(t => _empresaDelPeriodo(t.rut, periodo) === empresaId && !lista.some(l => l.rut === t.rut));
    if(sinLiq.length) avisos.push(`${sinLiq.length} trabajador${sinLiq.length!==1?'es':''} con contrato en el mes sin liquidación generada: ${sinLiq.map(t => t.nombre).join(', ')} — no ${sinLiq.length!==1?'están':'está'} en el asiento.`);
  }
  if(typeof _estadoLiquidacion === 'function'){
    const desact = lista.filter(l => _estadoLiquidacion(l.rut, periodo).estado === 'desactualizada');
    if(desact.length) avisos.push(`${desact.length} liquidaci${desact.length!==1?'ones':'ón'} con datos cambiados (🟡): ${desact.map(l => l.nombre).join(', ')} — reábre${desact.length!==1?'las':'la'} para que el asiento use los montos correctos.`);
  }
  return avisos;
}

function _empresaCentralizacion(empresaId){
  return (empresas_propias || []).find(e => e.id === empresaId) || {};
}
function _fechaAsiento(periodo){
  const [a, m] = periodo.split('-').map(Number);
  return `${String(new Date(a, m, 0).getDate()).padStart(2,'0')}-${String(m).padStart(2,'0')}-${a}`;
}

function _getLiquidacionesCentralizacion(periodo, empresaId){
  let lista = liquidaciones_guardadas.filter(l => l.periodo === periodo);
  if(empresaId) lista = lista.filter(l => _empresaDelPeriodo(l.rut, periodo) === empresaId);
  return lista;
}

function _getFiniquitosCentralizacion(periodo, empresaId){
  const lista = (typeof finiquitos_guardados !== 'undefined' ? finiquitos_guardados : [])
    .filter(f => (f.fecha_termino || '').slice(0,7) === periodo);
  return empresaId ? lista.filter(f => _empresaDelPeriodo(f.rut, periodo) === empresaId) : lista;
}

/* ════════════════════════════════════════════════════════
   MOTOR DEL ASIENTO CONTABLE
   ✅ Paso 1 Centralización (23-11-2026) — rehecho para que CUADRE:
   C1  antes el SIS iba al debe sin su contrapartida y el 0,1% del
       empleador al haber sin su gasto → descuadre en TODOS los meses
       ($10.080 con un sueldo de $600.000 + bono $100.000).
   C2  faltaban expectativa de vida, rentabilidad protegida y Mutual/ISL
       (el gasto quedaba $14.350 bajo el costo empresa del Libro).
   C3  préstamos y anticipos descontados se abonan a la cuenta de activo
       "Préstamos y Anticipos al Personal" (se recupera lo prestado, no
       es una deuda); alimentos y CCAF van a sus propias cuentas por pagar.
   C4  correcciones de meses cerrados (ajustes) con su propia cuenta.
   C5  finiquitos del mes: gasto (feriado + indemnizaciones, menos el
       aporte AFC imputado) contra finiquitos por pagar, alimentos y
       préstamos retenidos.
   Cuadra por construcción: haberes + aportes + ajustes = líquido +
   cotizaciones + descuentos; el redondeo o un líquido que no pudo ser
   negativo se informan como diferencia.
   ════════════════════════════════════════════════════════ */
function construirAsientoCentralizacion(periodo, empresaId){
  const lista = _getLiquidacionesCentralizacion(periodo, empresaId);
  const fins  = _getFiniquitosCentralizacion(periodo, empresaId);
  if(!lista.length && !fins.length) return { error: 'Sin liquidaciones ni finiquitos para este período' };

  const S = (fn) => lista.reduce((s,l) => s + Math.round(fn(l) || 0), 0);
  const F = (fn) => fins.reduce((s,f)  => s + Math.round(fn(f) || 0), 0);

  // Descuentos adicionales por tipo (C3)
  const desc = { prestamos:0, alimentos:0, ccaf:0, otros:0 };
  lista.forEach(l => {
    let clasificado = 0;
    (l.descuentos_adicionales || []).forEach(d => {
      const m = Math.round(parseFloat(d.monto) || 0);
      clasificado += m;
      if(d.tipo === 'prestamo' || d.tipo === 'anticipo') desc.prestamos += m;
      else if(d.tipo === 'retencion_judicial')            desc.alimentos += m;
      else if(d.tipo === 'caja_compensacion')             desc.ccaf      += m;
      else                                                desc.otros     += m;
    });
    desc.otros += Math.round(l.total_desc_adicionales || 0) - clasificado; // por si un dato antiguo no trae el detalle
  });

  const ajustes_pos = S(l => Math.max(0, l.total_ajustes || 0));
  const ajustes_neg = S(l => Math.max(0, -(l.total_ajustes || 0)));

  // Finiquitos (C5): el aporte AFC imputado lo paga el fondo de cesantía,
  // no la empresa, así que no es gasto ni deuda de la empresa.
  const fin_gasto     = F(f => (f.monto_vacaciones||0) + (f.monto_aviso_previo||0) + (f.monto_anios_servicio||0) + (f.sueldo_pendiente||0) - (f.descuento_afc||0));
  const fin_pagar     = F(f => f.total_a_pagar);
  const fin_alimentos = F(f => f.alimentos_aplicado);
  const fin_prestamos = F(f => f.descuentos_aplicados ?? f.total_descuentos);

  const pc = plan_cuentas;
  // ✅ dic 2026 — la asignación familiar no es gasto: la paga la empresa y
  // la recupera compensándola en PreviRed (DFL 150). Va a su propia cuenta.
  const asig = S(l => l.asignacion_familiar);
  const debe = [
    { key:'gasto_remuneraciones', monto: S(l => l.total_haberes) - asig,          glosa: 'Remuneraciones brutas del período (imponibles y no imponibles, sin asignación familiar)' },
    { key:'asig_familiar_recuperar', monto: asig,                                 glosa: 'Asignación familiar pagada: se compensa al pagar las cotizaciones en PreviRed' },
    { key:'gasto_afp_empleador',  monto: S(l => l.monto_afp_emp),                 glosa: 'Aporte empleador 0,1% a la cuenta individual (Reforma de Pensiones)' },
    { key:'gasto_sis',            monto: S(l => l.monto_sis),                     glosa: 'Cargo empleador — Seguro de Invalidez y Sobrevivencia' },
    { key:'gasto_exp_vida',       monto: S(l => l.monto_exp_vida),                glosa: 'Cargo empleador — Expectativa de Vida (Seguro Social)' },
    { key:'gasto_rentabilidad',   monto: S(l => l.monto_rentabilidad_protegida),  glosa: 'Cargo empleador — Rentabilidad Protegida (Seguro Social)' },
    { key:'gasto_afc_empleador',  monto: S(l => l.monto_afc_emp),                 glosa: 'Cargo empleador — Seguro de Cesantía' },
    { key:'gasto_mutual',         monto: S(l => l.monto_mutual),                  glosa: 'Cargo empleador — Seguro de accidentes del trabajo (Ley 16.744)' },
    { key:'gasto_correcciones',   monto: ajustes_pos,                             glosa: 'Montos pagados por correcciones de meses ya cerrados' },
    { key:'gasto_finiquitos',     monto: fin_gasto,                               glosa: `Feriado proporcional e indemnizaciones de ${fins.length} finiquito${fins.length===1?'':'s'} (menos aporte AFC imputado)` },
  ];
  const haber = [
    { key:'remuneraciones_pagar', monto: S(l => l.liquido),                       glosa: 'Líquido a pagar a trabajadores' },
    { key:'afp_pagar',            monto: S(l => l.monto_afp) + S(l => l.monto_afp_emp), glosa: 'Cotización AFP trabajador + 0,1% empleador' },
    { key:'seguro_social_pagar',  monto: S(l => l.monto_sis) + S(l => l.monto_exp_vida) + S(l => l.monto_rentabilidad_protegida), glosa: 'SIS + Expectativa de Vida + Rentabilidad Protegida (se pagan en Previred)' },
    { key:'salud_pagar',          monto: S(l => (l.monto_salud || 0) + (l.monto_salud_adicional || 0)),                   glosa: 'Cotización de salud (Fonasa / Isapre / parte CCAF)' },
    { key:'afc_pagar',            monto: S(l => l.monto_afc_trab) + S(l => l.monto_afc_emp), glosa: 'Seguro de Cesantía trabajador + empleador' },
    { key:'mutual_pagar',         monto: S(l => l.monto_mutual),                  glosa: 'Seguro de accidentes del trabajo' },
    { key:'iusc_pagar',           monto: S(l => l.iusc),                          glosa: 'Impuesto único de segunda categoría retenido' },
    { key:'prestamos_personal',   monto: desc.prestamos + fin_prestamos,          glosa: 'Recuperación de préstamos y anticipos (abono a la cuenta del personal)' },
    { key:'alimentos_pagar',      monto: desc.alimentos + fin_alimentos,          glosa: 'Retención judicial de pensión de alimentos (Ley 21.389)' },
    { key:'ccaf_pagar',           monto: desc.ccaf,                               glosa: 'Créditos sociales CCAF descontados' },
    { key:'otros_desc_pagar',     monto: desc.otros,                              glosa: 'Otros descuentos autorizados' },
    { key:'recupero_correcciones',monto: ajustes_neg,                             glosa: 'Descuentos por correcciones de meses ya cerrados' },
    { key:'finiquitos_pagar',     monto: fin_pagar,                               glosa: 'Total a pagar por finiquitos' },
  ];

  // Líquido que no pudo ser negativo (descuentos > haberes): la diferencia
  // queda como saldo a cobrar al trabajador, para que el asiento cuadre.
  const dif0 = debe.reduce((s,l)=>s+l.monto,0) - haber.reduce((s,l)=>s+l.monto,0);
  if(dif0 < 0) debe.push({ key:'prestamos_personal', monto: -dif0, glosa: 'Saldo de descuentos no cubierto por la remuneración (por cobrar al trabajador)' });

  const conNombre = arr => arr.filter(l => l.monto > 0).map(l => ({ ...l, cuenta: l.cuenta || pc[l.key] || PLAN_CUENTAS_DEFAULT[l.key] }));
  // Detalle por institución: AFP y Salud en una línea por institución
  let haberFinal = haber;
  if(_detallePorInstitucion()){
    const porInst = (key, nombreFn, montoFn, glosaFn) => {
      const g = {};
      lista.forEach(l => { const n = nombreFn(l); g[n] = (g[n] || 0) + Math.round(montoFn(l) || 0); });
      return Object.entries(g).sort((a, b) => b[1] - a[1]).map(([n, m]) => ({
        key, sub: n, monto: m, glosa: glosaFn(n),
        cuenta: `${pc[key] || PLAN_CUENTAS_DEFAULT[key]} — ${n}`,
      }));
    };
    haberFinal = [];
    haber.forEach(h => {
      if(h.key === 'afp_pagar') haberFinal.push(...porInst('afp_pagar', _nombreAfpCent,
        l => Math.round(l.monto_afp || 0) + Math.round(l.monto_afp_emp || 0), n => `Cotización AFP ${n}: trabajador + 0,1% empleador`));
      else if(h.key === 'salud_pagar') haberFinal.push(...porInst('salud_pagar', _nombreSaludCent,
        l => Math.round(l.monto_salud || 0) + Math.round(l.monto_salud_adicional || 0), n => n === 'Fonasa' ? 'Cotización de salud 7% (Fonasa / parte CCAF)' : `Cotización ${n}: 7% + adicional del plan`));
      else haberFinal.push(h);
    });
  }
  const D = conNombre(debe), H = conNombre(haberFinal);
  const total_debe  = D.reduce((s,l) => s + l.monto, 0);
  const total_haber = H.reduce((s,l) => s + l.monto, 0);
  const costo_empresa = S(l => l.total_haberes) + S(l => (typeof _aportePatronal === 'function' ? _aportePatronal(l) : l.total_cargo_emp));
  // Lo que el asiento debe sumar si cuadra con el Libro: costo empresa +
  // correcciones de meses cerrados + finiquitos (gasto) + saldo por cobrar
  const esperado_libro = costo_empresa + ajustes_pos + fin_gasto + (dif0 < 0 ? -dif0 : 0);

  return {
    periodo,
    trabajadores: lista.length,
    finiquitos: fins.length,
    debe: D, haber: H,
    total_debe, total_haber,
    costo_empresa,
    asignacion_familiar: asig,
    cuadra_libro: Math.abs(total_debe - esperado_libro) < 1,
    cuadrado: Math.abs(total_debe - total_haber) < 1,
    diferencia: total_debe - total_haber,
  };
}

/* ── RENDER PRINCIPAL ───────────────────────────────────── */
function renderCentralizacion(){
  _poblarFiltroEmpresaCentralizacion();
  const _elP = document.getElementById('cent-periodo-selector');
  if(_elP && !_elP.value){ const h = new Date(); const a = new Date(h.getFullYear(), h.getMonth() - 1, 1); _elP.value = `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, '0')}`; }
  const periodo   = _elP?.value || '';
  const empresaId = document.getElementById('cent-empresa-selector')?.value || '';
  const cont      = document.getElementById('cent-contenido');
  const _lbl = document.getElementById('cent-mes-label');
  if(_lbl && periodo){ const [yy, mm] = periodo.split('-').map(Number); _lbl.textContent = _capitalizar(new Date(yy, mm - 1, 1).toLocaleDateString('es-CL', { month:'long', year:'numeric' })); }
  const _kp = document.getElementById('cent-kpis-wrap');
  if(_kp) _kp.innerHTML = '';
  if(!cont) return;

  const vacio = txt => `<div class="card" style="text-align:center;padding:40px;color:var(--texto3);">${txt}</div>`;
  if(!empresaId){ cont.innerHTML = vacio('Elige la <strong>empresa empleadora</strong> — cada empresa tiene su propio asiento contable.'); return; }
  if(!periodo){ cont.innerHTML = vacio('Selecciona el período.'); return; }

  const asiento = construirAsientoCentralizacion(periodo, empresaId);
  if(asiento.error){
    cont.innerHTML = `<div class="card" style="text-align:center;padding:40px;color:var(--texto3);">
      ${asiento.error}<br><br>
      <button class="btn btn-primary btn-sm" onclick="irA('remuneraciones')">
        <i class="ti ti-file-invoice"></i> Ir a Liquidaciones
      </button></div>`;
    return;
  }

  const fmtM = v => '$' + Math.round(v).toLocaleString('es-CL');
  const ep = _empresaCentralizacion(empresaId);
  const avisos = _avisosCentralizacion(periodo, empresaId);
  if(_kp){
    const k = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};font-size:22px;">${v}</div><div class="kpi-sub">${sub}</div></div>`;
    const ok = asiento.cuadrado && asiento.cuadra_libro;
    _kp.innerHTML = k('Trabajadores', asiento.trabajadores, asiento.finiquitos ? `+ ${asiento.finiquitos} finiquito${asiento.finiquitos > 1 ? 's' : ''}` : 'con liquidación generada', 'var(--t-acento)')
      + k('Total del asiento', fmtM(asiento.total_debe), 'debe = haber', 'var(--t-acento)')
      + k('Costo empresa', fmtM(asiento.costo_empresa), 'según el Libro del mes', 'var(--t-acento)')
      + k('Estado', ok ? '✅ Cuadrado' : '⚠️ Revisar', ok ? 'y cuadra con el Libro' : (!asiento.cuadrado ? `descuadre de ${fmtM(Math.abs(asiento.diferencia))}` : 'no cuadra con el Libro'), ok ? 'var(--t-ok)' : 'var(--t-peligro)');
  }
  const bloque = (titulo) => `<tr><td colspan="4" style="background:var(--fondo2);font-weight:700;font-size:13.5px;color:var(--texto2);padding:8px 10px;">${titulo}</td></tr>`;
  const fila = (l, lado) => `<tr>
      <td style="font-size:13.5px;color:var(--texto2);white-space:nowrap;">${_codigoCuenta(l.key, l.sub) || '—'}</td>
      <td class="wrap-ok" style="font-size:14.5px;">${l.cuenta}<div style="font-size:13px;color:var(--texto3);">${l.glosa}</div></td>
      <td style="text-align:right;font-size:14.5px;">${lado==='d' ? fmtM(l.monto) : ''}</td>
      <td style="text-align:right;font-size:14.5px;">${lado==='h' ? fmtM(l.monto) : ''}</td>
    </tr>`;

  cont.innerHTML = `
    ${avisos.length ? `
    <div class="card" style="margin-bottom:14px;border:1px solid #F0D29A;background:var(--t-aviso-sua);">
      <div class="card-title" style="color:var(--t-aviso);"><i class="ti ti-alert-triangle"></i> Revisa antes de contabilizar</div>
      ${avisos.map(a => `<div style="font-size:14.5px;color:var(--t-aviso);margin-bottom:4px;">• ${a}</div>`).join('')}
    </div>` : ''}

    <div class="card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <div>
          <div style="font-size:14px;font-weight:700;">Asiento de remuneraciones — ${getNombreMes(periodo)}</div>
          <div style="font-size:13.5px;color:var(--texto2);">
            ${ep.razon_social || ep.nombre || ''}${ep.rut ? ' · RUT ' + ep.rut : ''} · Fecha del asiento ${_fechaAsiento(periodo)} ·
            ${asiento.trabajadores} liquidaci${asiento.trabajadores===1?'ón':'ones'}${asiento.finiquitos?` · ${asiento.finiquitos} finiquito${asiento.finiquitos>1?'s':''}`:''}
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:600;cursor:pointer;margin:0 6px 0 0;white-space:nowrap;width:auto;">
            <input type="checkbox" id="cent-detalle-inst" style="width:16px;height:16px;margin:0;" ${_detallePorInstitucion() ? 'checked' : ''} onchange="toggleDetalleInstitucionCent(this.checked)"> Detalle por institución
          </label>
          <button class="btn btn-secondary btn-sm" onclick="_abrirEdicionPlanCuentas()"><i class="ti ti-list-details"></i> Plan de cuentas</button>
          <button class="btn btn-secondary btn-sm" onclick="imprimirCentralizacion()"><i class="ti ti-printer"></i> Imprimir</button>
          <button class="btn btn-primary btn-sm" onclick="exportarCentralizacionExcel()"><i class="ti ti-table-export"></i> Exportar Excel</button>
        </div>
      </div>

      <div class="tabla-wrap">
        <table class="tabla" style="min-width:640px;">
          <thead><tr>
            <th style="width:90px;">Código</th>
            <th>Cuenta</th>
            <th style="text-align:right;width:140px;">Debe</th>
            <th style="text-align:right;width:140px;">Haber</th>
          </tr></thead>
          <tbody>
            ${bloque('Debe — gastos y cuentas por recuperar')}
            ${asiento.debe.map(l => fila(l,'d')).join('')}
            ${bloque('Haber — obligaciones')}
            ${asiento.haber.map(l => fila(l,'h')).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td style="background:var(--t-tinta);color:#fff;"></td>
              <td style="background:var(--t-tinta);color:#fff;font-weight:700;">TOTALES</td>
              <td style="background:var(--t-tinta);color:#fff;font-weight:700;text-align:right;">${fmtM(asiento.total_debe)}</td>
              <td style="background:var(--t-tinta);color:#fff;font-weight:700;text-align:right;">${fmtM(asiento.total_haber)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div style="margin-top:10px;font-size:14.5px;font-weight:600;${asiento.cuadrado ? 'color:var(--t-ok);' : 'color:var(--t-peligro);'}">
        ${asiento.cuadrado ? '✅ Asiento cuadrado' : `⚠️ Asiento descuadrado — diferencia de ${fmtM(Math.abs(asiento.diferencia))}`}${asiento.cuadrado ? (asiento.cuadra_libro ? ' · cuadra con el Libro de Remuneraciones' : ' · ⚠️ no cuadra con el Libro: recalcula las liquidaciones del mes') : ''}
      </div>
    </div>

    <div id="cent-plan-cuentas-wrap" style="display:none;"></div>`;
}

/* ── EDICIÓN DEL PLAN DE CUENTAS (nombres genéricos, editables) ── */
function _abrirEdicionPlanCuentas(){
  const wrap = document.getElementById('cent-plan-cuentas-wrap');
  if(!wrap) return;
  const abierto = wrap.style.display !== 'none';
  if(abierto){ wrap.style.display = 'none'; return; }

  wrap.style.display = 'block';
  wrap.innerHTML = `
    <div class="card" style="margin-top:14px;">
      <div class="card-title card-title-oscuro"><i class="ti ti-list-details"></i> Plan de cuentas</div>
      <div style="font-size:13.5px;color:var(--texto2);margin-bottom:12px;">
        Ajusta el código (opcional) y el nombre para que calcen con el plan de cuentas de tu contador. Se guardan y se usan en todos los períodos.
      </div>
      <div class="tabla-wrap">
        <table class="tabla">
          <thead><tr><th style="width:120px;">Código</th><th>Nombre de la cuenta</th><th style="font-size:13px;">Cuenta del sistema</th></tr></thead>
          <tbody>
            ${Object.keys(PLAN_CUENTAS_DEFAULT).map(key => `<tr>
              <td><input type="text" id="cent-codigo-${key}" value="${_codigoCuenta(key)}" placeholder="Ej: 2101" style="width:100px;"></td>
              <td><input type="text" id="cent-cuenta-${key}" value="${plan_cuentas[key]||PLAN_CUENTAS_DEFAULT[key]}" style="width:100%;min-width:260px;"></td>
              <td style="font-size:13px;color:var(--texto3);">${PLAN_CUENTAS_DEFAULT[key]}</td>
            </tr>`).join('')}
            ${_detallePorInstitucion() ? _filasPlanInstituciones() : ''}
          </tbody>
        </table>
      </div>
      <button class="btn btn-primary btn-sm" style="margin-top:10px;" onclick="_guardarPlanCuentasUI()"><i class="ti ti-device-floppy"></i> Guardar plan de cuentas</button>
    </div>`;
}

function _institucionesPlanCent(){
  const afps = (typeof AFP_NOMBRES !== 'undefined' ? Object.values(AFP_NOMBRES) : ['Capital','Cuprum','Habitat','Modelo','PlanVital','Provida','Uno']);
  const salud = ['Fonasa', ...(typeof PREVIRED_ISAPRES !== 'undefined' ? PREVIRED_ISAPRES : [])];
  return [...new Set(afps)].map(n => ['afp_pagar', n]).concat(salud.map(n => ['salud_pagar', n]));
}
function _filasPlanInstituciones(){
  return `<tr><td colspan="3" style="background:var(--fondo2);font-weight:700;font-size:13px;">Códigos por institución (detalle por institución). Si lo dejas vacío, usa el código de la cuenta general.</td></tr>`
    + _institucionesPlanCent().map(([key, n]) => `<tr>
      <td><input type="text" id="cent-codigo-${key}:${n}" value="${(plan_cuentas.codigos || {})[`${key}:${n}`] || ''}" placeholder="${_codigoCuenta(key) || 'Ej: 2105'}" style="width:100px;"></td>
      <td style="font-size:14px;">${plan_cuentas[key] || PLAN_CUENTAS_DEFAULT[key]} — ${n}</td>
      <td style="font-size:13px;color:var(--texto3);">${PLAN_CUENTAS_DEFAULT[key]}</td></tr>`).join('');
}

function _guardarPlanCuentasUI(){
  const codigos = {};
  _institucionesPlanCent().forEach(([key, n]) => {
    const el = document.getElementById(`cent-codigo-${key}:${n}`);
    const v = el ? el.value.trim() : ((plan_cuentas.codigos || {})[`${key}:${n}`] || '');
    if(v) codigos[`${key}:${n}`] = v;
  });
  Object.keys(PLAN_CUENTAS_DEFAULT).forEach(key => {
    const val = document.getElementById(`cent-cuenta-${key}`)?.value.trim();
    if(val) plan_cuentas[key] = val;
    const cod = document.getElementById(`cent-codigo-${key}`)?.value.trim();
    if(cod) codigos[key] = cod;
  });
  plan_cuentas.codigos = codigos;
  guardarPlanCuentas();
  toast('✅ Plan de cuentas actualizado', 'exito');
  renderCentralizacion();
}

/* ── IMPRIMIR ────────────────────────────────────────────── */
function imprimirCentralizacion(){
  const periodo   = document.getElementById('cent-periodo-selector')?.value || '';
  const empresaId = document.getElementById('cent-empresa-selector')?.value || '';
  if(!empresaId){ toast('⚠️ Elige la empresa empleadora', 'error'); return; }
  const asiento   = construirAsientoCentralizacion(periodo, empresaId);
  if(asiento.error){ toast(`⚠️ ${asiento.error}`, 'error'); return; }
  const fmtM = v => '$' + Math.round(v).toLocaleString('es-CL');
  const ep = _empresaCentralizacion(empresaId);
  const fila = (l, lado) => `<tr><td class="cod">${_codigoCuenta(l.key, l.sub)}</td><td>${l.cuenta}<div class="glosa">${l.glosa}</div></td>
    <td class="num">${lado==='d'?fmtM(l.monto):''}</td><td class="num">${lado==='h'?fmtM(l.monto):''}</td></tr>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
    <title>Centralización ${periodo}</title>
    <style>
      @page{size:letter portrait;margin:14mm;}
      *{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
      body{font-family:'Segoe UI',system-ui,sans-serif;margin:0;font-size:12px;color:#1e293b;}
      .enc{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f2942;padding-bottom:10px;}
      .enc h1{font-size:17px;color:#0f2942;margin:0 0 4px;}
      .enc .emp{font-size:13px;font-weight:700;} .enc .sub{color:#64748b;font-size:11px;line-height:1.5;}
      table{width:100%;border-collapse:collapse;margin-top:16px;}
      th,td{padding:7px 9px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top;}
      th{background:#0f2942;color:#fff;font-size:10px;text-transform:uppercase;letter-spacing:.4px;}
      .num{text-align:right;white-space:nowrap;} .cod{color:#64748b;white-space:nowrap;width:70px;}
      .glosa{font-size:10px;color:#94a3b8;margin-top:2px;}
      tfoot td{background:#1e293b;color:#fff;font-weight:700;}
      .estado{margin-top:10px;font-weight:600;}
      .firmas{display:flex;gap:40px;margin-top:60px;} .firmas div{flex:1;border-top:1px solid #64748b;padding-top:6px;text-align:center;font-size:11px;color:#475569;}
    </style>
  </head><body>
    <div class="enc">
      <div>
        <h1>Centralización Contable de Remuneraciones</h1>
        <div class="emp">${ep.razon_social || ep.nombre || ''}</div>
        <div class="sub">${ep.rut ? 'RUT ' + ep.rut : ''}</div>
      </div>
      <div class="sub" style="text-align:right;">
        Período: <strong>${getNombreMes(periodo)}</strong><br>
        Fecha del asiento: <strong>${_fechaAsiento(periodo)}</strong><br>
        ${asiento.trabajadores} liquidaci${asiento.trabajadores===1?'ón':'ones'}${asiento.finiquitos?` · ${asiento.finiquitos} finiquito${asiento.finiquitos>1?'s':''}`:''}
      </div>
    </div>
    <table>
      <thead><tr><th>Código</th><th>Cuenta</th><th class="num">Debe</th><th class="num">Haber</th></tr></thead>
      <tbody>
        ${asiento.debe.map(l=>fila(l,'d')).join('')}
        ${asiento.haber.map(l=>fila(l,'h')).join('')}
      </tbody>
      <tfoot><tr><td></td><td>TOTALES</td><td class="num">${fmtM(asiento.total_debe)}</td><td class="num">${fmtM(asiento.total_haber)}</td></tr></tfoot>
    </table>
    <div class="estado" style="color:${asiento.cuadrado?'#065f46':'#dc2626'};">${asiento.cuadrado ? 'Asiento cuadrado' : 'Asiento descuadrado — diferencia de ' + fmtM(Math.abs(asiento.diferencia))}</div>
    <div class="firmas"><div>Preparado por</div><div>V°B° Contador</div></div>
    <script>setTimeout(()=>window.print(),600);<\/script>
  </body></html>`);
  win.document.close();
}

/* ── EXPORTAR EXCEL ──────────────────────────────────────── */
function exportarCentralizacionExcel(){
  const periodo   = document.getElementById('cent-periodo-selector')?.value || '';
  const empresaId = document.getElementById('cent-empresa-selector')?.value || '';
  if(!empresaId){ toast('⚠️ Elige la empresa empleadora', 'error'); return; }
  const asiento   = construirAsientoCentralizacion(periodo, empresaId);
  if(asiento.error){ toast(`⚠️ ${asiento.error}`, 'error'); return; }
  const ep = _empresaCentralizacion(empresaId);
  const fecha = _fechaAsiento(periodo);

  const aoa = [
    ['Centralización contable de remuneraciones'],
    ['Empresa', ep.razon_social || ep.nombre || ''],
    ['RUT', ep.rut || ''],
    ['Período', getNombreMes(periodo)],
    ['Fecha del asiento', fecha],
    [],
    ['Fecha', 'Código', 'Cuenta', 'Glosa', 'Debe', 'Haber'],
    ...asiento.debe.map(l  => [fecha, _codigoCuenta(l.key, l.sub), l.cuenta, l.glosa, Math.round(l.monto), 0]),
    ...asiento.haber.map(l => [fecha, _codigoCuenta(l.key, l.sub), l.cuenta, l.glosa, 0, Math.round(l.monto)]),
    ['', '', 'TOTALES', '', Math.round(asiento.total_debe), Math.round(asiento.total_haber)],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{wch:12},{wch:10},{wch:44},{wch:60},{wch:14},{wch:14}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Centralización');
  XLSX.writeFile(wb, `Centralizacion_${periodo}_${nombreArchivoEmpresa(empresaId)}.xlsx`);
  toast('⬇️ Excel exportado', 'exito');
}
