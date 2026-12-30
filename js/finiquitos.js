/* ════════════════════════════════════════════════════════
   FINIQUITOS.JS — Documento de finiquito
   Causales cubiertas (las más comunes en faenas agrícolas):
   · Art. 159 N°1 — Mutuo acuerdo de las partes
   · Art. 159 N°2 — Renuncia del trabajador
   · Art. 159 N°4 — Vencimiento del plazo del contrato
   · Art. 161    — Necesidades de la empresa
   Indemnizaciones (solo aplican a Art. 161):
   · Art. 162 — Sustitutiva del aviso previo (si no se avisó
     con 30 días de anticipación)
   · Art. 163 — Por años de servicio (tope 11 años, base
     tope 90 UF)
   AgroContratista · Versión 1.0
   ⚠️ Este módulo cubre los casos más frecuentes. Casos con
   causales del Art. 160, fuero, o pactos especiales deben
   revisarse con un abogado laboral antes de firmar.
   ════════════════════════════════════════════════════════ */

const LOCAL_FINIQUITOS = 'agro_finiquitos';
let finiquitos_guardados = [];

/* ✅ Paso 2 (auditoría Finiquitos, 29-10-2026) — causales para
   contratistas pymes, acordadas con el usuario. Se agregan Art. 159 N°5
   (conclusión de la obra o faena, muy usada en contratos por faena) y
   Art. 160 (despido disciplinario, sin indemnizaciones; exige describir
   los hechos). `carta`: requiere carta de aviso del Art. 162 (3 días
   hábiles desde la separación, copia a la Inspección del Trabajo).
   Quedan fuera por uso muy raro: 159 N°3 (muerte), 159 N°6 (caso
   fortuito) y desahucio (161 inc. 2, solo gerentes y casa particular). */
const CAUSALES_FINIQUITO = {
  mutuo_acuerdo:       { label: 'Mutuo acuerdo de las partes',     articulo: 'Art. 159 N°1 CT', indemniza: false, carta: false },
  renuncia:            { label: 'Renuncia voluntaria',             articulo: 'Art. 159 N°2 CT', indemniza: false, carta: false },
  vencimiento_plazo:   { label: 'Vencimiento del plazo convenido', articulo: 'Art. 159 N°4 CT', indemniza: false, carta: true },
  conclusion_obra:     { label: 'Conclusión del trabajo o servicio que dio origen al contrato', articulo: 'Art. 159 N°5 CT', indemniza: false, carta: true },
  art160_1:            { label: 'Conductas indebidas de carácter grave, debidamente comprobadas', articulo: 'Art. 160 N°1 CT', indemniza: false, carta: true, requiereHechos: true, requiereLetra: true },
  art160_3:            { label: 'No concurrencia a sus labores sin causa justificada', articulo: 'Art. 160 N°3 CT', indemniza: false, carta: true, requiereHechos: true },
  art160_4:            { label: 'Abandono del trabajo', articulo: 'Art. 160 N°4 CT', indemniza: false, carta: true, requiereHechos: true },
  art160_7:            { label: 'Incumplimiento grave de las obligaciones que impone el contrato', articulo: 'Art. 160 N°7 CT', indemniza: false, carta: true, requiereHechos: true },
  necesidades_empresa: { label: 'Necesidades de la empresa',       articulo: 'Art. 161 CT',     indemniza: true,  carta: true, requiereHechos: true },
};

const LETRAS_160_1 = {
  a: 'Falta de probidad del trabajador en el desempeño de sus funciones',
  b: 'Conductas de acoso sexual',
  c: 'Vías de hecho ejercidas por el trabajador en contra del empleador o de cualquier trabajador que se desempeñe en la misma empresa',
  d: 'Injurias proferidas por el trabajador al empleador',
  e: 'Conducta inmoral del trabajador que afecte a la empresa donde se desempeña',
  f: 'Conductas de acoso laboral',
};

const DIAS_AVISO_PREVIO = 30; // Art. 161 inc. 1 / 162 inc. 4

/* ✅ Paso 5 — Al elegir al trabajador: si su contrato es a PLAZO FIJO y
   tiene fecha de término, se proponen esa fecha, la causal "Vencimiento
   del plazo" (Art. 159 N°4) y la fecha de aviso = término (todo
   editable). Solo plazo fijo, por decisión del usuario: un contrato de
   temporada puede terminar antes o después de la fecha estimada. Lo
   propuesto se marca (data-auto) para limpiarlo si se cambia a otro
   trabajador; lo que el usuario escribió no se toca. */
function onCambioTrabajadorFiniquito(){
  const rut = document.getElementById('fin-sel-trabajador')?.value;
  const elF = document.getElementById('fin-fecha-termino');
  const elC = document.getElementById('fin-causal');
  const elA = document.getElementById('fin-fecha-aviso');
  [elF, elC, elA].forEach(el => { if(el && el.dataset.auto === '1'){ el.value = ''; delete el.dataset.auto; } });
  const c = rut ? (_getContratoVigente(rut, hoyISO().slice(0,7)) || _contratoFinPorFiniquitar(rut)) : null;
  const tipo = (c?.tipo_contrato || c?.tipo || '').toLowerCase();
  // ✅ dic 2026 — también temporada (decisión del usuario): se propone, editable.
  const gG = document.getElementById('fin-grupo-grat');
  if(gG) gG.style.display = (c && c.gratificacion === 'art50') ? 'none' : '';
  // ✅ dic 2026 — el corte sale de Asistencia: vencimiento solo si los
  // días entre la última marca y el término del contrato están cubiertos;
  // si no, se propone la última marca y la causal queda por elegir.
  const cache = {};
  if(c && /plazo|temporada/.test(tipo)){
    const pv = _finPropuestaCorte(rut, 'vencimiento_plazo', cache);
    if(pv.fecha && !pv.aviso){
      if(elF && !elF.value){ elF.value = pv.fecha; elF.dataset.auto = '1'; }
      if(elC && !elC.value){ elC.value = 'vencimiento_plazo'; elC.dataset.auto = '1'; }
      if(elA && !elA.value){ elA.value = pv.fecha; elA.dataset.auto = '1'; }
    } else if(elF && !elF.value && pv.ultima){ elF.value = pv.ultima; elF.dataset.auto = '1'; }
  } else if(rut && elF && !elF.value){
    const pr = _finPropuestaCorte(rut, '', cache);
    if(pr.fecha){ elF.value = pr.fecha; elF.dataset.auto = '1'; }
  }
  _finFirmaPrecargar(rut);
  onCambioCausalFiniquito();
}

/* Al elegir la causal, si la fecha la propuso el sistema se recalcula. */
function onSelCausalFiniquito(){
  const rut = document.getElementById('fin-sel-trabajador')?.value;
  const elF = document.getElementById('fin-fecha-termino');
  const causal = document.getElementById('fin-causal')?.value || '';
  const elC = document.getElementById('fin-causal'); if(elC) delete elC.dataset.auto;
  if(rut && elF && (!elF.value || elF.dataset.auto === '1')){
    const pr = _finPropuestaCorte(rut, causal);
    if(pr.fecha){ elF.value = pr.fecha; elF.dataset.auto = '1'; }
    const elA = document.getElementById('fin-fecha-aviso');
    if(elA && elA.dataset.auto === '1'){ elA.value = causal === 'vencimiento_plazo' ? elF.value : ''; if(!elA.value) delete elA.dataset.auto; }
  }
  onCambioCausalFiniquito();
}

/* Recuadro con el corte, el tiempo de servicio, las reglas y los plazos. */
function _finInfoCorte(){
  const box = document.getElementById('fin-corte-info');
  if(!box) return;
  const rut = document.getElementById('fin-sel-trabajador')?.value;
  const fecha = document.getElementById('fin-fecha-termino')?.value;
  const causal = document.getElementById('fin-causal')?.value || '';
  if(!rut){ box.innerHTML = ''; return; }
  const cache = {};
  const c = _contratoFinPorFiniquitar(rut);
  const pr = _finPropuestaCorte(rut, causal, cache);
  const lin = [];
  lin.push(`Última marca en Asistencia: <strong>${pr.ultima ? fmtFecha(pr.ultima) : 'sin marcas'}</strong>${pr.tc ? ` · Contrato hasta ${fmtFecha(pr.tc)}` : ''}`);
  let alerta = '';
  if(fecha && c){
    const ts = _finTiempoServicio(rut, c, fecha);
    lin.push(`Tiempo de servicio: <strong>${ts.dias} día${ts.dias === 1 ? '' : 's'}</strong> (${fmtFecha(ts.inicio)} al ${fmtFecha(fecha)})${ts.renovado ? ' · con renovación' : ''}`);
    lin.push(ts.exento44 ? 'Feriado: <strong>incluido en la remuneración</strong> (Art. 44 inc. 4, 30 días o menos' + (ts.dias > 30 ? ', o hasta 60 con renovación' : '') + ')' : 'Feriado proporcional: <strong>se paga</strong> (Art. 73)');
    lin.push(ts.requiere_ratificacion ? 'Ratificación: <strong>requiere</strong> ministro de fe (más de 30 días)' : 'Ratificación: <strong>no requiere</strong> (30 días o menos, Art. 177)');
    const plazo = _sumarDiasHabiles177(fecha, 10);
    lin.push(`Plazo para el finiquito y su pago: <strong>hasta el ${fmtFecha(plazo)}</strong> (10 días hábiles, lunes a sábado)`);
    if(typeof tieneFeriadosCargados === 'function' && plazo.slice(0,4) !== fecha.slice(0,4) && !tieneFeriadosCargados(+plazo.slice(0,4)))
      lin.push(`<span style="color:var(--t-aviso);">⚠️ No hay feriados cargados para ${plazo.slice(0,4)}: el plazo podría estar corrido (por ejemplo, el 1 de enero). Cárgalos en el menú Feriados.</span>`);
    if((CAUSALES_FINIQUITO[causal] || {}).carta) lin.push(`Carta de aviso: entregar <strong>hasta el ${fmtFecha(_sumarDiasHabiles177(fecha, causal === 'caso_fortuito' ? 6 : 3))}</strong> y enviar copia a la Inspección del Trabajo`);
    const elFF = document.getElementById('fin-firma-fecha');
    if(elFF && (!elFF.value || elFF.dataset.auto === '1')){ elFF.value = plazo; elFF.dataset.auto = '1'; }
    _finAvisoFirmaFecha();
    const v = _finValidarCorte(rut, causal, fecha, cache);
    if(v.error) alerta = `<div style="color:var(--t-peligro);margin-top:6px;"><strong>⚠️ ${v.error}</strong></div>`;
    else if(v.aviso) alerta = `<div style="color:var(--t-aviso);margin-top:6px;">⚠️ ${v.aviso}</div>`;
  }
  if(causal === 'vencimiento_plazo' && pr.aviso && !alerta) alerta = `<div style="color:var(--t-peligro);margin-top:6px;"><strong>⚠️ ${pr.aviso}</strong></div>`;
  box.innerHTML = `<div style="background:var(--fondo2, #f8fafc);border:1px solid var(--borde, #e2e8f0);border-radius:8px;padding:9px 12px;font-size:13.5px;line-height:1.6;">${lin.join('<br>')}${alerta}</div>`;
}

/* ✅ dic 2026 — la firma no puede caer en domingo ni feriado */
function _finFirmaDiaInhabil(f){
  if(!f) return '';
  if(typeof esFeriado === 'function' && esFeriado(f)){
    const fe = (typeof feriadosDelAnio === 'function' ? feriadosDelAnio(f.slice(0,4)) : []).find(x => x.fecha === f);
    const nom = fe && fe.nombre ? String(fe.nombre).split('.')[0].trim() : '';
    return `feriado${nom ? ' (' + nom + ')' : ''}`;
  }
  if(f === `${f.slice(0,4)}-01-01`) return 'feriado (Año Nuevo)';
  if(new Date(f + 'T12:00:00').getDay() === 0) return 'domingo';
  return '';
}
function _finAvisoFirmaFecha(){
  const el = document.getElementById('fin-firma-fecha-aviso');
  if(!el) return;
  const f = document.getElementById('fin-firma-fecha')?.value || '';
  const d = _finFirmaDiaInhabil(f);
  el.textContent = d ? `⚠️ El ${fmtFecha(f)} es ${d}: elige un día hábil para la firma.` : '';
}

/* ── Firma del finiquito: modalidad, lugar, fecha y hora ── */
const LOCAL_FIN_LUGARES = 'agro_fin_lugares'; // { empresa_propia_id: { modalidad, lugar, direccion, comuna } }
function _finFirmaPrecargar(rut){
  const t = trabajadores.find(x => x.rut === rut);
  const ult = (t && (Datos.leer(LOCAL_FIN_LUGARES, {}) || {})[t.empresa_propia_id || '']) || null;
  const set = (id, v) => { const el = document.getElementById(id); if(el && !el.value && v) el.value = v; };
  if(ult){ const m = document.getElementById('fin-firma-modalidad'); if(m && ult.modalidad) m.value = ult.modalidad; set('fin-firma-lugar', ult.lugar); set('fin-firma-direccion', ult.direccion); set('fin-firma-comuna', ult.comuna); }
  _finFirmaModalidad();
}
function _finFirmaModalidad(){
  const pres = (document.getElementById('fin-firma-modalidad')?.value || 'presencial') === 'presencial';
  document.querySelectorAll('.fin-firma-pres').forEach(el => el.style.display = pres ? '' : 'none');
}
function _finLeerFirma(){
  const v = id => (document.getElementById(id)?.value || '').trim();
  return { modalidad: v('fin-firma-modalidad') || 'presencial', fecha: v('fin-firma-fecha'), hora: v('fin-firma-hora'),
           lugar: v('fin-firma-lugar'), direccion: v('fin-firma-direccion'), comuna: v('fin-firma-comuna') };
}

/* Muestra u oculta los campos propios de cada causal (Art. 160). */
function onCambioCausalFiniquito(){
  const c = CAUSALES_FINIQUITO[document.getElementById('fin-causal')?.value] || {};
  const gH = document.getElementById('fin-grupo-hechos');
  const gL = document.getElementById('fin-grupo-letra160');
  if(gH) gH.style.display = c.carta ? '' : 'none';
  const lH = document.getElementById('fin-label-hechos');
  if(lH) lH.textContent = c.requiereHechos ? 'Hechos en que se funda el término (obligatorio)' : 'Hechos en que se funda el término (opcional — si se deja vacío, la carta usa un texto estándar)';
  if(gL) gL.style.display = c.requiereLetra ? '' : 'none';
  _finInfoCorte();
  // ✅ Paso 3 — aporte AFC del empleador (solo Art. 161)
  const gA = document.getElementById('fin-grupo-afc');
  if(gA) gA.style.display = c.indemniza ? '' : 'none';
  const sug = document.getElementById('fin-afc-sugerencia');
  const rut = document.getElementById('fin-sel-trabajador')?.value;
  const fecha = document.getElementById('fin-fecha-termino')?.value;
  if(sug && c.indemniza && rut && fecha){
    const est = _estimarAporteAFCEmpleador(rut, fecha);
    sug.textContent = `Art. 13 Ley 19.728: se descuenta de la indemnización por años de servicio. Estimación según liquidaciones guardadas: $${est.toLocaleString('es-CL')} (sin rentabilidad — usa el monto del certificado de la AFC). Vacío = no se descuenta.`;
  }
}

/* ✅ Paso 3 — Estimación del aporte del empleador a la cuenta individual
   de cesantía durante el contrato vigente, con las liquidaciones
   guardadas: del 2,4% (indefinido) van 1,6 puntos a la cuenta individual;
   del 3% (plazo fijo / obra), 2,8; con más de 11 años (0,8%), 0. No
   incluye rentabilidad: el monto real está en el certificado de la AFC. */
function _estimarAporteAFCEmpleador(rut, fechaTermino){
  const c = _getContratoVigente(rut, fechaTermino.slice(0,7));
  const desde = (c?.fecha_inicio || '').slice(0,7);
  return Math.round((typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : [])
    .filter(l => l.rut === rut && (!desde || l.periodo >= desde) && l.periodo <= fechaTermino.slice(0,7))
    .reduce((s,l) => {
      const base = l.base_afc || 0, emp = l.monto_afc_emp || 0;
      if(!base || !emp) return s;
      const pct = emp / base * 100;
      const cuenta = pct > 2.7 ? 2.8 : pct > 1.2 ? 1.6 : 0;
      return s + base * cuenta / 100;
    }, 0));
}

/* ════════════════════════════════════════════════════════
   CORTE, TIEMPO DE SERVICIO Y PLAZOS (dic 2026, VB del usuario)
   • Corte = última marca de Asistencia (renuncia, mutuo acuerdo, faena,
     Art. 160/161) o fecha del contrato (vencimiento), si los días entre
     la última marca y esa fecha están cubiertos (descanso, feriado,
     licencia, vacaciones, permiso, o día sin marcas de nadie).
   • Tiempo de servicio = inicio del contrato (o del primero, si fue
     renovado sin interrupción) → corte, en días corridos.
   • Art. 44 inc. 4-5: con 30 días o menos (o primer contrato ≤ 30 y
     total ≤ 60 con renovaciones) el feriado va incluido en la
     remuneración. Art. 177: ratificación solo si pasa de 30 días.
   • Plazos: finiquito 10 días hábiles y carta 3 (6 si caso fortuito),
     de lunes a sábado sin feriados, desde el día siguiente al corte.
   ════════════════════════════════════════════════════════ */
const CAUSALES_CORTE_ESTRICTO = ['renuncia','mutuo_acuerdo','vencimiento_plazo','conclusion_obra'];

function _finMarcasDia(f, cache){ return (cache[f] ??= (Datos.leer('asistencia_' + f, []) || [])); }

/* Última fecha (hasta hoy) con marca del trabajador, sin ir antes de `desde`. */
function _finUltimaMarca(rut, desde, cache = {}){
  let f = hoyISO();
  for(let i = 0; i < 400 && (!desde || f >= desde); i++, f = _finFechaMas(f, -1)){
    if(_finMarcasDia(f, cache).some(m => m.rut === rut)) return f;
  }
  return '';
}

/* ¿El día está cubierto aunque no tenga marca? Devuelve el motivo o ''. */
function _finDiaCubierto(rut, f, cache = {}){
  if(typeof esFeriado === 'function' && esFeriado(f)) return 'feriado';
  if(typeof _esDiaLaboral === 'function' && !_esDiaLaboral(rut, f)) return 'descanso';
  const n = (typeof novedades !== 'undefined' ? novedades : []).find(n => n.trabajador_rut === rut && n.aprobado !== false
    && n.fecha_inicio && f >= n.fecha_inicio && f <= (n.fecha_fin || n.fecha_inicio));
  if(n && n.tipo !== 'ausencia_injustificada') return n.tipo || 'novedad';
  if(!_finMarcasDia(f, cache).length) return 'sin marcas de la empresa';
  return '';
}

/* Días entre la última marca (excluida) y `hasta` (incluido) que no
   tienen marca ni justificación. Solo se revisan días ya pasados. */
function _finDiasNoCubiertos(rut, ultima, hasta, cache = {}){
  if(!ultima || !hasta || hasta <= ultima) return [];
  const tope = _finFechaMas(hoyISO(), -1), out = [];
  for(let f = _finFechaMas(ultima, 1); f <= hasta && f <= tope; f = _finFechaMas(f, 1)){
    if(_finMarcasDia(f, cache).some(m => m.rut === rut)) continue;
    if(!_finDiaCubierto(rut, f, cache)) out.push(f);
  }
  return out;
}

/* Fecha de término original del contrato (antes de que un finiquito la cambiara). */
function _finTerminoOriginal(c){
  if(!c) return '';
  const f = finiquitos_guardados.find(x => x.contrato_id === c.id && x.fecha_termino_contrato_anterior);
  return ((f ? f.fecha_termino_contrato_anterior : c.fecha_termino) || '').slice(0,10);
}

/* Propuesta de fecha de término según la causal. */
function _finPropuestaCorte(rut, causal, cache = {}){
  const c = _contratoFinPorFiniquitar(rut);
  const ini = (c?.fecha_inicio || '').slice(0,10);
  const ultima = _finUltimaMarca(rut, ini, cache);
  const tc = _finTerminoOriginal(c);
  const r = { ultima, tc, fecha: '', aviso: '' };
  if(causal === 'vencimiento_plazo'){
    if(!tc){ r.aviso = 'El contrato no tiene fecha de término: el vencimiento del plazo no corresponde.'; r.fecha = ultima; return r; }
    const nc = _finDiasNoCubiertos(rut, ultima, tc, cache);
    if(!nc.length){ r.fecha = tc; return r; }
    r.aviso = `No marca desde el ${fmtFecha(nc[0])} y esos días no tienen justificación: no corresponde vencimiento del plazo. ¿Es renuncia o abandono del trabajo (Art. 160 N°4)?`;
    r.fecha = ultima;
    return r;
  }
  r.fecha = ultima || (tc && tc < hoyISO() ? tc : '');
  return r;
}

/* Valida la fecha de término contra Asistencia. { error } o { aviso }. */
function _finValidarCorte(rut, causal, fecha, cache = {}){
  const c = _contratoFinPorFiniquitar(rut);
  const ultima = _finUltimaMarca(rut, (c?.fecha_inicio || '').slice(0,10), cache);
  if(!ultima) return {};
  if(fecha < ultima) return { error: `${trabajadores.find(t => t.rut === rut)?.nombre || rut} marcó asistencia el ${fmtFecha(ultima)}, después de la fecha de término (${fmtFecha(fecha)}).` };
  const nc = _finDiasNoCubiertos(rut, ultima, fecha, cache);
  if(!nc.length) return {};
  const lista = nc.length > 6 ? `${nc.slice(0,6).map(f => fmtFecha(f).slice(0,5)).join(', ')} y ${nc.length - 6} más` : nc.map(f => fmtFecha(f).slice(0,5)).join(', ');
  if(CAUSALES_CORTE_ESTRICTO.includes(causal))
    return { error: `Entre la última marca (${fmtFecha(ultima)}) y la fecha de término hay días sin marca ni justificación: ${lista}. Usa la última marca como fecha de término${causal === 'vencimiento_plazo' ? ' y revisa la causal (¿renuncia o abandono?)' : ''}, o registra esas ausencias en Asistencia.` };
  return { aviso: `Entre la última marca (${fmtFecha(ultima)}) y la fecha de término hay días sin marca ni justificación (${lista}): en la liquidación se descuentan como falta.` };
}

/* Tiempo de servicio y reglas de los 30/60 días. */
function _finTiempoServicio(rut, contrato, corte){
  const todos = (typeof contratos !== 'undefined' ? contratos : []).filter(c => c.trabajador_rut === rut && c.estado !== 'anulado');
  let primero = contrato, renovado = false;
  for(let i = 0; i < 10; i++){
    const ini = (primero.fecha_inicio || '').slice(0,10);
    const prev = todos.find(c => c !== primero && c.fecha_termino && (c.empresa_propia_id || '') === (contrato.empresa_propia_id || '')
      && (() => { const g = _diasEntreISO(_finTerminoOriginal(c) || c.fecha_termino.slice(0,10), ini); return g >= 0 && g <= 1; })());
    if(!prev) break;
    primero = prev; renovado = true;
  }
  if(primero.fecha_termino_original) renovado = true; // prórroga por anexo
  const inicio = (primero.fecha_inicio || '').slice(0,10);
  const terPrimero = ((primero.fecha_termino_original || _finTerminoOriginal(primero)) || '').slice(0,10);
  const primero_dias = (renovado && terPrimero) ? _diasEntreISO(inicio, terPrimero) + 1 : null;
  const dias = inicio ? _diasEntreISO(inicio, corte) + 1 : null;
  const exento44 = dias != null && (dias <= 30 || (renovado && primero_dias != null && primero_dias <= 30 && dias <= 60));
  return { inicio, dias, renovado, primero_dias, exento44, requiere_ratificacion: !(dias != null && dias <= 30) };
}

/* Días hábiles del Art. 177 / 162: lunes a sábado, sin feriados. */
function _sumarDiasHabiles177(fecha, n){
  let f = fecha.slice(0,10), k = 0;
  while(k < n){ f = _finFechaMas(f, 1); if(new Date(f + 'T12:00:00').getDay() !== 0 && !(typeof esFeriado === 'function' && esFeriado(f))) k++; }
  return f;
}

/* Días corridos entre dos fechas ISO (b − a), sin zona horaria. */
function _diasEntreISO(a, b){
  const u = f => Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10));
  return Math.round((u(b) - u(a)) / 86400000);
}

/* Lee y valida el formulario. Devuelve los datos o null (con toast). */
function _leerFormularioFiniquito(){
  const rut       = document.getElementById('fin-sel-trabajador')?.value;
  const fecha     = document.getElementById('fin-fecha-termino')?.value;
  const causal    = document.getElementById('fin-causal')?.value;
  const fechaAviso= document.getElementById('fin-fecha-aviso')?.value || '';
  const hechos    = (document.getElementById('fin-hechos')?.value || '').trim();
  const letra     = document.getElementById('fin-letra160')?.value || '';
  const afc_cuenta = document.getElementById('fin-afc-cuenta')?.value || '';
  const alimentos  = document.getElementById('fin-alimentos')?.value || '';
  const alimentos_consultado = !!document.getElementById('fin-alimentos-consultado')?.checked;
  const forma_pago = document.getElementById('fin-forma-pago')?.value || '';
  const pagar_gratificacion = !!document.getElementById('fin-grat')?.checked;
  const firma = _finLeerFirma();

  if(!rut)    { toast('⚠️ Selecciona un trabajador', 'error'); return null; }
  if(!fecha)  { toast('⚠️ Ingresa la fecha de término', 'error'); return null; }
  if(!causal) { toast('⚠️ Selecciona la causal de término', 'error'); return null; }
  const ci = CAUSALES_FINIQUITO[causal] || {};
  if(ci.requiereLetra && !letra){ toast('⚠️ Indica cuál conducta del Art. 160 N°1 se invoca', 'error'); return null; }
  if(ci.requiereHechos && hechos.length < 20){
    toast('⚠️ Describe los hechos en que se funda el término (con fechas y datos concretos). La carta del Art. 162 debe indicarlos; sin ellos, el despido puede declararse injustificado', 'error');
    return null;
  }
  if(parseFloat(alimentos) < 0){ toast('⚠️ La retención por pensión de alimentos no puede ser negativa', 'error'); return null; }
  // ✅ dic 2026 — dónde y cuándo se firma (Dictamen DT 3866/42)
  if(!firma.fecha){ toast('⚠️ Indica la fecha de firma del finiquito', 'error'); return null; }
  if(firma.fecha < fecha){ toast('⚠️ La fecha de firma no puede ser anterior a la fecha de término', 'error'); return null; }
  const _inh = _finFirmaDiaInhabil(firma.fecha);
  if(_inh){ toast(`⚠️ La fecha de firma (${fmtFecha(firma.fecha)}) es ${_inh}: elige un día hábil`, 'error'); return null; }
  if(firma.modalidad === 'presencial' && (!firma.lugar || !firma.direccion || !firma.comuna || !firma.hora)){
    toast('⚠️ Completa el lugar, la dirección, la comuna y la hora de firma del finiquito', 'error'); return null;
  }
  return { rut, fecha, causal, fechaAviso, hechos: ci.carta ? hechos : '', letra: ci.requiereLetra ? letra : '', afc_cuenta: ci.indemniza ? afc_cuenta : '', alimentos, alimentos_consultado, forma_pago, pagar_gratificacion, firma };
}

const TOPE_ANIOS_INDEMNIZACION = 11;
const TOPE_UF_INDEMNIZACION    = 90;

/* ── CARGA / GUARDADO ───────────────────────────────────── */
function cargarFiniquitos(){
  try{ finiquitos_guardados = Datos.leer(LOCAL_FINIQUITOS, null) || []; }
  catch{ finiquitos_guardados = []; }
}
function guardarFiniquitos(){
  if(typeof _completarTrabajadorId === 'function') _completarTrabajadorId(finiquitos_guardados, 'rut'); // ✅ E3
  Datos.guardar(LOCAL_FINIQUITOS, finiquitos_guardados);
}

/* ── INIT ───────────────────────────────────────────────── */
function initFiniquitos(){
  cargarFiniquitos();
  cargarGestionLaboral();
  cargarIndicadores();
  cargarVacacionesExtra();
  _poblarSelectTrabajadorFiniquito();
  renderListaFiniquitos();
}

function _poblarSelectTrabajadorFiniquito(){
  const sel = document.getElementById('fin-sel-trabajador');
  if(!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">— Seleccionar trabajador —</option>'
    + trabajadores.filter(t => t.estado === 'activo').sort((a,b) => (a.nombre || '').localeCompare(b.nombre || ''))
      .map(t => `<option value="${t.rut}">${t.nombre} · ${t.rut}</option>`).join('');
  if(val) sel.value = val;
}

/* ════════════════════════════════════════════════════════
   MOTOR DE CÁLCULO
   ════════════════════════════════════════════════════════ */
/* `aviso`: fecha ISO en que se avisó al trabajador ('' si no hubo), o
   un booleano (formato antiguo: true = se avisó con 30 días). */
function calcularFiniquito(rut, fechaTermino, causal, aviso, extra = {}){
  const t = trabajadores.find(x => x.rut === rut);
  if(!t) return { error: `Trabajador ${rut} no encontrado` };

  const causalInfo = CAUSALES_FINIQUITO[causal];
  if(!causalInfo) return { error: `Causal "${causal}" no reconocida` };

  const periodo = fechaTermino.slice(0,7);
  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind) return { error: `Sin indicadores previsionales para ${getNombreMes(periodo)} — regístralos primero` };

  const contrato = _getContratoVigente(rut, periodo);
  if(!contrato) return { error: `Sin contrato vigente para ${rut}` };
  // ✅ dic 2026 — tiempo de servicio (con renovaciones), regla de los
  // 30/60 días del Art. 44 (feriado incluido) y ratificación (Art. 177).
  const ts = _finTiempoServicio(rut, contrato, fechaTermino);
  const duracion_dias = ts.dias;
  const requiere_ratificacion = ts.requiere_ratificacion;

  const fechaIngreso = contrato.fecha_inicio || t.fecha_ingreso;
  // ✅ F6 (paso 4) — antes se aceptaba un término anterior al inicio.
  if(fechaIngreso && fechaTermino < fechaIngreso.slice(0,10))
    return { error: `La fecha de término (${fmtFecha(fechaTermino)}) es anterior al inicio del contrato (${fmtFecha(fechaIngreso)})` };
  // ✅ F2 (paso 3) — antigüedad con meses y días, contando el día de
  // término (antes: 01-01-2025 → 31-12-2025 = 11 meses; ahora 12).
  const ant = _antiguedadFeriado(fechaIngreso, fechaTermino);
  const antiguedadMeses = ant.meses;
  const antiguedadAnios = antiguedadMeses / 12;

  // ── 1. Remuneración del último mes ──
  // ✅ F1 + F7 (auditoría Finiquitos, 29-10-2026) — antes el finiquito
  // pagaba valor día × día del mes de término: sin descontar AFP, salud
  // ni AFC, sin faltas ni bonos, con errores (término el 31 → 31 días;
  // ingreso el 15 → mes completo) y además la liquidación del mes volvía
  // a pagar ese sueldo. Ahora (opción A, igual que Buk) los días
  // trabajados del último mes se pagan en la LIQUIDACIÓN de ese período,
  // que los prorratea hasta la fecha de término (H3) y los informa a
  // PreviRed y al Libro. El finiquito solo la referencia.
  // ✅ H7 — sueldo vigente a la fecha de término (anexo a mitad de mes)
  const sueldoInfo = _getSueldoBase(rut, periodo);
  const sueldo_base = (typeof _sueldoEnFecha === 'function' ? _sueldoEnFecha(rut, fechaTermino) : 0) || sueldoInfo?.monto || parseFloat(contrato.sueldo_monto) || 0;
  const valor_dia = Math.round(sueldo_base / DIVISOR_MES);
  const diaTermino = +fechaTermino.slice(8,10);
  const dias_ultimo_mes = _diasContratoEnMes({ ...contrato, fecha_termino: fechaTermino }, periodo);
  const liqUltimoMes = (typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : [])
    .find(l => l.rut === rut && l.periodo === periodo);
  const liquidacion_ultimo_mes = liqUltimoMes
    ? { periodo, folio: liqUltimoMes.folio || '', liquido: liqUltimoMes.liquido || 0,
        dias: Math.max(0, DIVISOR_MES - (liqUltimoMes.dias_a_descontar||0)),
        prorrateada: (liqUltimoMes.dias_contrato_mes ?? DIVISOR_MES) === dias_ultimo_mes }
    : null;
  const sueldo_pendiente = 0; // se paga en la liquidación del mes

  // ── 2. Vacaciones proporcionales (reutiliza vacaciones.js) ──
  // ✅ dic 2026 — con 30 días o menos (Art. 44 inc. 4) el feriado va
  // incluido en la remuneración: no se paga aparte. Si el contrato fue
  // renovado sin interrupción, el feriado se cuenta desde el primero.
  const feriado_incluido = !!ts.exento44;
  const vac = feriado_incluido ? { dias_saldo: 0, dias_corridos_pago: 0, monto_saldo_pendiente: 0 }
    : calcularSaldoVacaciones(rut, fechaTermino, ts.renovado ? ts.inicio : undefined);
  const monto_vacaciones = vac.error ? 0 : Math.max(0, vac.monto_saldo_pendiente);

  // ── 3. Indemnización sustitutiva de aviso previo (Art. 162) ──
  // Solo aplica en necesidades de la empresa, y solo si NO se avisó con 30 días de anticipación.
  // ✅ Paso 2 — se calcula desde la fecha de aviso (antes, una casilla).
  const fecha_aviso = typeof aviso === 'string' ? aviso : '';
  const dias_anticipacion_aviso = fecha_aviso ? _diasEntreISO(fecha_aviso, fechaTermino) : null;
  const avisoPrevioDado = typeof aviso === 'boolean' ? aviso
    : (dias_anticipacion_aviso != null && dias_anticipacion_aviso >= DIAS_AVISO_PREVIO);
  // ✅ F3 (paso 3) — base del Art. 172 ("última remuneración mensual"):
  // sueldo + promedio de los últimos 3 meses calendario de bonos y
  // demás haberes, incluidas colación y movilización mensuales
  // (Dictamen DT 4466/308; CS unificación Rol 32.609-2014). Se excluyen
  // horas extra, asignación familiar, viático y beneficios esporádicos.
  // Meses con licencia o permiso sin goce se saltan. Tope 90 UF. Antes
  // era solo el sueldo base.
  const var172 = _promedioVariablesArt71(rut, fechaTermino, fechaIngreso, { incluirAsignaciones: ['colacion','movilizacion'] });
  const remuneracion_art172 = sueldo_base + var172.promedio;
  const base_indemnizacion = Math.round(Math.min(remuneracion_art172, ind.uf * TOPE_UF_INDEMNIZACION));
  const base_con_tope = remuneracion_art172 > ind.uf * TOPE_UF_INDEMNIZACION;

  let monto_aviso_previo = 0;
  if(causalInfo.indemniza && !avisoPrevioDado){
    monto_aviso_previo = base_indemnizacion;
  }

  // ── 4. Indemnización por años de servicio (Art. 163) ──
  // 1 mes de remuneración por año y fracción superior a 6 meses, tope 11 años
  let monto_anios_servicio = 0;
  let anios_indemnizables = 0;
  // ✅ F2 (paso 3) — solo si el contrato duró 1 año o más (antes, con 7
  // meses pagaba 1 año). "Fracción superior a seis meses" cuenta los
  // días: 6 meses y 1 día ya es superior (antes 1 año, 6 meses y 15
  // días pagaba 1 año en vez de 2).
  if(causalInfo.indemniza && antiguedadMeses >= 12){
    const aniosCompletos  = Math.floor(antiguedadMeses / 12);
    const mesesResto      = antiguedadMeses - (aniosCompletos * 12);
    const fraccionMayor6  = mesesResto > 6 || (mesesResto === 6 && ant.dias > 0);
    anios_indemnizables   = Math.min(TOPE_ANIOS_INDEMNIZACION, aniosCompletos + (fraccionMayor6 ? 1 : 0));
    monto_anios_servicio  = Math.round(base_indemnizacion * anios_indemnizables);
  }

  // ✅ Paso 3 — Art. 13 Ley 19.728: en la causal Art. 161 se imputa a la
  // indemnización por años de servicio el aporte del empleador a la
  // cuenta individual de cesantía (+ rentabilidad), según certificado de
  // la AFC. Nunca más que la propia indemnización.
  const aporte_afc_informado = Math.max(0, Math.round(parseFloat(extra.afc_cuenta) || 0));
  const descuento_afc = monto_anios_servicio > 0 ? Math.min(aporte_afc_informado, monto_anios_servicio) : 0;

  // ── 5. Descuentos pendientes ──
  // ✅ F1 — los descuentos del mes de término ya se aplican en la
  // liquidación de ese mes (antes se descontaban dos veces). En el
  // finiquito van las cuotas de meses POSTERIORES al término (saldo de
  // préstamos — F4).
  const descuentos_pendientes = (descuentos || []).filter(d => d.trabajador_rut === rut && d.periodo > periodo);
  const total_descuentos = descuentos_pendientes.reduce((s,d) => s + (parseFloat(d.monto)||0), 0);

  // ✅ dic 2026 — gratificación proporcional (Art. 52), solo si se marca
  // y el contrato no la paga mensual. Es imponible: se paga en la
  // liquidación del mes de término (cotiza), no en este total. Aquí se
  // calcula con el motor de la liquidación, con el contrato terminando en
  // la fecha indicada.
  const pagar_gratificacion = !!extra.pagar_gratificacion && contrato.gratificacion !== 'art50';
  let gratificacion_proporcional = 0;
  if(pagar_gratificacion && typeof construirVariablesRemuneracion === 'function'){
    const terOrig = contrato.fecha_termino;
    try{
      _finGratVistaPrevia = { rut, periodo };
      contrato.fecha_termino = fechaTermino;
      const vg = construirVariablesRemuneracion(rut, periodo);
      gratificacion_proporcional = vg?.error ? 0 : (vg.gratificacion || 0);
    } finally {
      contrato.fecha_termino = terOrig;
      _finGratVistaPrevia = null;
    }
  }

  const total_haberes = sueldo_pendiente + monto_vacaciones + monto_aviso_previo + monto_anios_servicio;
  // ✅ Paso 4 — retención por pensión de alimentos (Ley 21.389). Se
  // retiene del finiquito y se paga en la cuenta que ordenó el tribunal.
  const retencion_alimentos = Math.max(0, Math.round(parseFloat(extra.alimentos) || 0));
  // ✅ F5 (paso 4) — si los descuentos superan lo que hay para pagar, el
  // total queda en $0 y la diferencia se informa (antes se perdía sin
  // aviso). Orden: AFC (rebaja la indemnización), alimentos (obligación
  // legal, prioridad) y luego préstamos/anticipos.
  const disponible = Math.max(0, total_haberes - descuento_afc);
  const alimentos_aplicado = Math.min(retencion_alimentos, disponible);
  const descuentos_aplicados = Math.min(total_descuentos, disponible - alimentos_aplicado);
  const saldo_descuentos_no_cubierto = total_descuentos - descuentos_aplicados;
  const alimentos_no_cubierto = retencion_alimentos - alimentos_aplicado;
  const total_a_pagar = Math.max(0, disponible - alimentos_aplicado - descuentos_aplicados);

  return {
    rut, nombre: t.nombre,
    fecha_ingreso: fechaIngreso,
    fecha_termino: fechaTermino,
    causal, causal_label: causalInfo.label, causal_articulo: causalInfo.articulo,
    causal_letra: extra.letra || '',
    causal_letra_texto: extra.letra ? (LETRAS_160_1[extra.letra] || '') : '',
    hechos: extra.hechos || '',
    requiere_carta: !!causalInfo.carta,
    fecha_aviso,
    dias_anticipacion_aviso,
    aviso_previo_dado: !!avisoPrevioDado,
    antiguedad_anios: +antiguedadAnios.toFixed(2),
    antiguedad_meses: antiguedadMeses,

    sueldo_base, valor_dia, dia_termino: diaTermino,
    sueldo_pendiente,
    dias_ultimo_mes,
    liquidacion_ultimo_mes,

    dias_vacaciones_saldo: vac.error ? 0 : vac.dias_saldo,
    dias_vacaciones_corridos: vac.error ? 0 : (vac.dias_corridos_pago || 0), // ✅ V5
    monto_vacaciones,

    antiguedad_dias_fraccion: ant.dias,
    anios_indemnizables,
    tope_uf_aplicado: TOPE_UF_INDEMNIZACION,
    remuneracion_art172,
    promedio_variables_art172: var172.promedio,
    meses_promedio_art172: var172.meses,
    base_indemnizacion,
    base_con_tope,
    descuento_afc,
    monto_aviso_previo,
    monto_anios_servicio,

    descuentos_pendientes,
    total_descuentos,
    descuentos_aplicados,
    saldo_descuentos_no_cubierto,
    retencion_alimentos,
    alimentos_aplicado,
    alimentos_no_cubierto,
    alimentos_consultado: !!extra.alimentos_consultado,
    forma_pago: extra.forma_pago || '',
    tipo_contrato: contrato.tipo_contrato || contrato.tipo || '',
    contrato_fecha_termino: contrato.fecha_termino || '',

    duracion_dias,
    requiere_ratificacion,
    inicio_servicio: ts.inicio,
    renovado: ts.renovado,
    feriado_incluido,
    ultima_marca: _finUltimaMarca(rut, ts.inicio),
    plazo_pago: _sumarDiasHabiles177(fechaTermino, 10),
    plazo_carta: causalInfo.carta ? _sumarDiasHabiles177(fechaTermino, causal === 'caso_fortuito' ? 6 : 3) : '',
    firma: extra.firma || null,
    pagar_gratificacion,
    gratificacion_proporcional,

    total_haberes,
    total_a_pagar,
  };
}

/* ── VISTA PREVIA ───────────────────────────────────────── */
function previsualizarFiniquito(){
  const f = _leerFormularioFiniquito();
  if(!f) return;
  const { rut, fecha, causal } = f;

  const fin = calcularFiniquito(rut, fecha, causal, f.fechaAviso, f);
  if(fin.error){ toast(`❌ ${fin.error}`, 'error'); return; }

  _mostrarModalFiniquito(fin, false);
}

/* ── GENERAR Y GUARDAR ──────────────────────────────────── */
function generarFiniquito(){
  const f = _leerFormularioFiniquito();
  if(!f) return;
  const { rut, fecha, causal } = f;

  if(typeof _bloqueaPorMesCerrado === 'function' && _bloqueaPorMesCerrado(rut, fecha)) return;

  const fin = calcularFiniquito(rut, fecha, causal, f.fechaAviso, f);
  if(fin.error){ toast(`❌ ${fin.error}`, 'error'); return; }

  // ✅ F6 (paso 4) — validaciones antes de guardar.
  const avisos = [];
  // ✅ dic 2026 — corte contra Asistencia y plazo del Art. 177
  const vc = _finValidarCorte(rut, causal, fecha);
  if(vc.error){ toast(`❌ ${vc.error}`, 'error'); return; }
  if(vc.aviso) avisos.push(vc.aviso);
  if(f.firma.fecha > fin.plazo_pago)
    avisos.push(`La fecha de firma (${fmtFecha(f.firma.fecha)}) queda fuera del plazo del Art. 177: el finiquito y su pago deben estar disponibles a más tardar el ${fmtFecha(fin.plazo_pago)} (10 días hábiles). No cumplirlo se multa.`);
  // Fecha de término original del contrato (si un finiquito anterior ya
  // la había cambiado, se usa la que tenía antes).
  const finQueCambio = finiquitos_guardados.find(x => x.rut === rut && x.contrato_id && x.fecha_termino === (fin.contrato_fecha_termino || '').slice(0,10));
  const ctoTer = (finQueCambio ? (finQueCambio.fecha_termino_contrato_anterior || '') : (fin.contrato_fecha_termino || '')).slice(0,10);
  if(causal === 'vencimiento_plazo'){
    if(!ctoTer) avisos.push('El contrato no tiene fecha de término (¿es indefinido?): "vencimiento del plazo" no corresponde a un contrato sin plazo.');
    else if(ctoTer !== fecha) avisos.push(`El contrato vence el ${fmtFecha(ctoTer)}, no el ${fmtFecha(fecha)}. Terminarlo antes por "vencimiento del plazo" puede declararse injustificado.`);
  }
  if(causal === 'conclusion_obra' && /indefinido/i.test(fin.tipo_contrato))
    avisos.push('El contrato es indefinido: la conclusión de la obra o faena (Art. 159 N°5) corresponde a contratos por obra o faena.');
  if(!f.alimentos_consultado)
    avisos.push('No marcaste que consultaste el Registro Nacional de Deudores de Pensiones de Alimentos (Ley 21.389). Si el trabajador figura y no se retiene, la multa es el doble del monto no retenido.');
  if(fin.saldo_descuentos_no_cubierto > 0)
    avisos.push(`Los descuentos superan lo que hay para pagar: quedan $${fin.saldo_descuentos_no_cubierto.toLocaleString('es-CL')} sin cubrir (el finiquito queda en $0 y ese saldo sigue pendiente).`);
  if(fin.alimentos_no_cubierto > 0)
    avisos.push(`La retención de alimentos supera lo que hay para pagar: faltan $${fin.alimentos_no_cubierto.toLocaleString('es-CL')} — infórmalo al tribunal.`);
  // Otro finiquito del mismo trabajador para el mismo contrato
  const inicioCto = (fin.fecha_ingreso || '').slice(0,10);
  const editado = _finEditandoFolio ? finiquitos_guardados.find(x => x.folio === _finEditandoFolio) : null;
  const previo = editado || finiquitos_guardados.find(x => x.rut === rut && x.fecha_termino !== fecha && (x.fecha_termino || '') >= inicioCto);
  if(previo && !editado){
    if(previo.estado === 'ratificado'){
      toast(`❌ ${fin.nombre} ya tiene un finiquito ratificado (folio ${previo.folio}, término ${fmtFecha(previo.fecha_termino)}) para este contrato`, 'error');
      return;
    }
    avisos.push(`Ya existe el finiquito folio ${previo.folio} con término ${fmtFecha(previo.fecha_termino)} para este contrato: se reemplazará por este.`);
  }
  if(avisos.length && !confirm('⚠️ Revisa antes de generar:\n\n• ' + avisos.join('\n\n• ') + '\n\n¿Generar el finiquito igual?')) return;
  if(editado && editado.rut !== rut){ toast('⚠️ Al editar no se puede cambiar el trabajador', 'error'); return; }
  _persistirFiniquito(fin, f, previo, editado);

  toast(`✅ Finiquito generado — Folio ${fin.folio}`, 'exito');
  if(!fin.liquidacion_ultimo_mes){
    toast(`⚠️ Falta generar la liquidación de ${getNombreMes(fecha.slice(0,7))} de ${fin.nombre} (paga ${fin.dias_ultimo_mes} día${fin.dias_ultimo_mes!==1?'s':''} hasta el término)`, 'error');
  } else if(!fin.liquidacion_ultimo_mes.prorrateada){
    toast(`⚠️ La liquidación de ${getNombreMes(fecha.slice(0,7))} de ${fin.nombre} se generó antes del finiquito — aparece en "Datos cambiaron" en Generar Liquidaciones: usa "Recalcular las que cambiaron" para que pague solo hasta el término${fin.gratificacion_proporcional > 0 ? ' e incluya la gratificación proporcional' : ''}`, 'error');
  }
  cerrarModalFiniquito();
  renderListaFiniquitos();
  _mostrarModalFiniquito(fin, true);
}

/* ✅ dic 2026 — guarda un finiquito ya calculado y validado (lo usan el
   individual y "Finiquitar varios"): reemplaza el previo, ajusta el término
   del contrato, folio, lugar de firma recordado, lista y carpeta. */
function _persistirFiniquito(fin, f, previo, editado){
  const { rut, fecha, causal } = f;
  if(previo) finiquitos_guardados = finiquitos_guardados.filter(x => x !== previo);

  // ✅ F7 — la liquidación del mes de término debe pagar solo hasta esa
  // fecha: se registra en el contrato (antes quedaba sin fecha de
  // término y la liquidación pagaba el mes completo). Se guarda la fecha
  // anterior por trazabilidad.
  const cto = _getContratoVigente(rut, fecha.slice(0,7));
  // Si se reemplaza otro finiquito que ya había cambiado el contrato, se
  // conserva la fecha ORIGINAL del contrato (no la del finiquito anterior).
  if(previo && previo.contrato_id && Object.prototype.hasOwnProperty.call(previo, 'fecha_termino_contrato_anterior')){
    fin.contrato_id = previo.contrato_id;
    fin.fecha_termino_contrato_anterior = previo.fecha_termino_contrato_anterior;
  }
  if(cto && cto.fecha_termino !== fecha){
    fin.contrato_id = cto.id;
    if(!Object.prototype.hasOwnProperty.call(fin, 'fecha_termino_contrato_anterior')) fin.fecha_termino_contrato_anterior = cto.fecha_termino || null;
    cto.fecha_termino = fecha;
    if(typeof guardarContratos === 'function') guardarContratos();
  }

  // Regenerar el finiquito del mismo contrato conserva el folio.
  const anterior = previo || finiquitos_guardados.find(x => x.rut === rut && x.fecha_termino === fecha);
  fin.folio = anterior?.folio || (() => {   // único aunque se generen varios en el mismo instante
    let n = Date.now(), fo;
    do{ fo = 'FIN-' + String(n).slice(-8); n++; } while(finiquitos_guardados.some(x => x.folio === fo));
    return fo;
  })();
  fin.fecha_emision = editado?.fecha_emision || hoyISO();
  if(editado) fin.editado_el = hoyISO();
  fin.estado = 'generado'; // generado → ratificado
  // Recordar el lugar de firma por empresa (se propone la próxima vez)
  try{
    const lug = Datos.leer(LOCAL_FIN_LUGARES, {}) || {};
    const tE = trabajadores.find(x => x.rut === rut);
    lug[tE?.empresa_propia_id || ''] = { modalidad: f.firma.modalidad, lugar: f.firma.lugar, direccion: f.firma.direccion, comuna: f.firma.comuna };
    Datos.guardar(LOCAL_FIN_LUGARES, lug);
  }catch(e){}

  const idx = finiquitos_guardados.findIndex(f => f.rut === rut && f.fecha_termino === fecha);
  if(idx >= 0) finiquitos_guardados[idx] = fin;
  else finiquitos_guardados.push(fin);
  guardarFiniquitos();

  registrarDocumentoCarpeta({
    trabajador_rut: rut,
    empresa_propia_id: trabajadores.find(x => x.rut === rut)?.empresa_propia_id || '',
    tipo: 'finiquito',
    subtipo: causal,
    folio: fin.folio,
    fecha_firma: fecha,
    ref_id: fin.folio, // un documento por finiquito (regenerar actualiza, no duplica)
    descripcion: `Finiquito — ${fin.causal_label} — Total $${fin.total_a_pagar.toLocaleString('es-CL')}`,
  });

  return fin;
}

/* Marcar firmado/ratificado: ver abrirMarcarFirmados (al final del archivo). */

/* ════════════════════════════════════════════════════════
   PANTALLA (opción B, dic 2026) — tarjetas que filtran, lista
   "Por finiquitar" (contrato terminado sin finiquito o 3+ días
   laborables seguidos sin marcas), buscador y formulario en ventana.
   ════════════════════════════════════════════════════════ */
let _finFiltro = ''; // 'por' | 'pronto' | 'ratif'

function _finFechaMas(f, n){ const d = new Date(Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10) + n)); return d.toISOString().slice(0,10); }
function _finEsc(s){ return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

/* Contrato más reciente del trabajador (aunque ya haya vencido). */
function _contratoFinPorFiniquitar(rut){
  return (typeof contratos !== 'undefined' ? contratos : [])
    .filter(c => c.trabajador_rut === rut && c.estado !== 'anulado')
    .sort((a,b) => (b.fecha_inicio || '').localeCompare(a.fecha_inicio || ''))[0] || null;
}
function _finTieneFiniquito(rut, desde){
  return finiquitos_guardados.some(f => f.rut === rut && (!desde || (f.fecha_termino || '') >= desde));
}
/* Art. 177: contratos de 30 días o menos no requieren ratificación. */
function _finRequiereRatif(f){
  if(f.requiere_ratificacion !== undefined) return f.requiere_ratificacion;
  const ini = (f.fecha_ingreso || '').slice(0,10), ter = (f.fecha_termino || '').slice(0,10);
  return !(ini && ter && _diasEntreISO(ini, ter) + 1 <= 30);
}

/* Trabajadores activos por finiquitar y los que terminan en 30 días. */
function _finPendientes(){
  const hoy = hoyISO(), en30 = _finFechaMas(hoy, 30), cache = {};
  const por = [], pronto = [];
  (trabajadores || []).filter(t => t.estado === 'activo').forEach(t => {
    const c = _contratoFinPorFiniquitar(t.rut);
    if(!c) return;
    const ini = (c.fecha_inicio || '').slice(0,10), ter = (c.fecha_termino || '').slice(0,10);
    if(_finTieneFiniquito(t.rut, ini)) return;
    const tipo = (c.tipo_contrato || c.tipo || '').toLowerCase();
    const causalPlazo = /plazo|temporada/.test(tipo) ? 'vencimiento_plazo' : (/obra|faena/.test(tipo) ? 'conclusion_obra' : '');
    if(ter && ter < hoy){ por.push({ t, c, motivo: 'vencido', fecha: ter, causal: causalPlazo }); return; }
    const sm = typeof _diasSeguidosSinMarca === 'function' ? _diasSeguidosSinMarca(t.rut, '', cache) : { dias: 0 };
    if(sm.dias >= 3){ por.push({ t, c, motivo: 'sinmarca', sm, fecha: sm.ultima_marca || '', causal: '' }); return; }
    if(ter && ter <= en30) pronto.push({ t, c, motivo: 'pronto', fecha: ter, causal: causalPlazo });
  });
  const ord = (a,b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.t.nombre || '').localeCompare(b.t.nombre || '');
  return { por: por.sort(ord), pronto: pronto.sort(ord) };
}

function _finPasaBusqueda(nombre, rut){
  const raw = document.getElementById('fin-buscar')?.value || '';
  if(!raw.trim()) return true;
  const q = _normBusqTrab(raw), qRut = q.replace(/[.\-\s]/g, '');
  const nom = _normBusqTrab(nombre || '');
  return q.split(/\s+/).filter(Boolean).every(p => nom.includes(p))
    || (/^[0-9k]+$/.test(qRut) && String(rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
}

function _finTarjeta(k){ _finFiltro = _finFiltro === k ? '' : k; renderListaFiniquitos(); }
function limpiarFiltrosFiniquitos(){ _finFiltro = ''; const b = document.getElementById('fin-buscar'); if(b) b.value = ''; renderListaFiniquitos(); }

function renderListaFiniquitos(){
  const { por, pronto } = _finPendientes();
  const mes = hoyISO().slice(0,7);
  const delMes = finiquitos_guardados.filter(f => (f.fecha_termino || '').slice(0,7) === mes);
  const porRatif = finiquitos_guardados.filter(f => f.estado !== 'ratificado' && _finRequiereRatif(f));

  const kp = document.getElementById('fin-kpis-wrap');
  if(kp){
    const fijo = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></div>`;
    const filtro = (k, l, v, sub, c) => `<button type="button" class="kpi kpi-filtro${_finFiltro === k ? ' on' : ''}" onclick="_finTarjeta('${k}')" title="${_finFiltro === k ? 'Quitar filtro' : 'Ver solo estos'}"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></button>`;
    kp.innerHTML = filtro('por', 'Por finiquitar', por.length || '✅ Al día', por.length ? 'contrato terminado o sin marcas' : 'sin pendientes', por.length ? 'var(--t-peligro)' : 'var(--t-ok)')
      + filtro('pronto', 'Terminan en 30 días', pronto.length, 'contratos por vencer', 'var(--t-aviso)')
      + fijo('Finiquitos del mes', delMes.length, `${_fmtMFin(delMes.reduce((s,f) => s + (f.total_a_pagar || 0), 0))} a pagar`, 'var(--t-acento)')
      + filtro('ratif', 'Por ratificar', porRatif.length, 'contratos de más de 30 días', 'var(--t-acento)');
  }
  const aviso = document.getElementById('fin-aviso-tarjeta');
  if(aviso){
    const nom = { por: 'Por finiquitar', pronto: 'Terminan en 30 días', ratif: 'Por ratificar' }[_finFiltro];
    aviso.style.display = nom ? 'flex' : 'none';
    aviso.innerHTML = nom ? `<span>Mostrando solo: <strong>${nom}</strong></span><button type="button" class="ce-limpiar" onclick="_finTarjeta('${_finFiltro}')">Ver todos</button>` : '';
  }

  // ── Por finiquitar / Terminan en 30 días ──
  const cardP = document.getElementById('fin-card-pendientes');
  const tbP = document.getElementById('tbody-fin-pendientes');
  if(cardP) cardP.style.display = _finFiltro === 'ratif' ? 'none' : '';
  const tit = document.getElementById('fin-tit-pendientes');
  if(tit) tit.textContent = _finFiltro === 'pronto' ? 'Terminan en los próximos 30 días' : 'Por finiquitar';
  if(tbP){
    const lista = (_finFiltro === 'pronto' ? pronto : por).filter(x => _finPasaBusqueda(x.t.nombre, x.t.rut));
    const hoy = hoyISO();
    tbP.innerHTML = lista.length ? lista.map(x => {
      const tipo = (x.c.tipo_contrato || x.c.tipo || '—');
      let ter;
      if(x.motivo === 'sinmarca') ter = `${x.c.fecha_termino ? fmtFecha(x.c.fecha_termino) : 'Sin fecha'}<div class="tf-rut" style="color:var(--t-peligro);">Sin marcas desde el ${fmtFecha(x.sm.desde).slice(0,5)} · ${x.sm.dias} días laborables seguidos</div>`;
      else if(x.motivo === 'vencido'){ const d = _diasEntreISO(x.fecha, hoy); ter = `${fmtFecha(x.fecha)}<div class="tf-rut" style="color:var(--t-peligro);">Venció hace ${d} día${d === 1 ? '' : 's'}</div>`; }
      else { const d = _diasEntreISO(hoy, x.fecha); ter = `${fmtFecha(x.fecha)}<div class="tf-rut">${d === 0 ? 'Termina hoy' : `En ${d} día${d === 1 ? '' : 's'}`}</div>`; }
      const causal = x.causal ? `${CAUSALES_FINIQUITO[x.causal].label}<div class="tf-rut">${CAUSALES_FINIQUITO[x.causal].articulo}</div>`
        : `<span style="color:var(--texto3);">Elegir</span><div class="tf-rut">¿Renuncia, abandono o inasistencia?</div>`;
      return `<tr>${_bonCeldaTrab(x.t.rut)}
        <td style="font-size:13.5px;text-transform:capitalize;">${_finEsc(tipo)}</td>
        <td style="font-size:13.5px;">${ter}</td>
        <td style="font-size:13.5px;" class="wrap-ok">${causal}</td>
        <td style="text-align:right;white-space:nowrap;"><button class="btn btn-primary btn-sm" onclick="abrirModalFiniquito('${x.t.rut}','${x.motivo === 'sinmarca' ? (x.fecha || '') : ''}')"><i class="ti ti-file-check"></i> Finiquitar</button></td>
      </tr>`;
    }).join('')
    : `<tr><td colspan="5" style="text-align:center;padding:22px;color:var(--texto3);">${
        (document.getElementById('fin-buscar')?.value || '').trim() ? 'Ningún trabajador coincide con la búsqueda.'
        : _finFiltro === 'pronto' ? 'Ningún contrato termina en los próximos 30 días.' : '✅ Al día: no hay contratos terminados sin finiquito ni trabajadores con 3 o más días seguidos sin marcas.'}</td></tr>`;
  }

  // ── Finiquitos generados ──
  const tbody = document.getElementById('tbody-finiquitos');
  if(!tbody) return;
  let gen = [...finiquitos_guardados].filter(f => _finPasaBusqueda(f.nombre, f.rut));
  if(_finFiltro === 'ratif') gen = gen.filter(f => f.estado !== 'ratificado' && _finRequiereRatif(f));
  gen.sort((a,b) => (b.fecha_termino || '').localeCompare(a.fecha_termino || ''));
  if(!gen.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--texto3);">${finiquitos_guardados.length ? 'Ningún finiquito coincide con los filtros.' : 'Sin finiquitos generados'}</td></tr>`;
    return;
  }
  _finSelFirmar = new Set([..._finSelFirmar].filter(fo => finiquitos_guardados.some(f => f.folio === fo && f.estado !== 'ratificado')));
  setTimeout(_finActualizarBotonFirmar, 0);
  const sT = document.getElementById('fin-sel-todos'); if(sT) sT.checked = _finSelFirmar.size > 0 && _finSelFirmar.size === finiquitos_guardados.filter(f => f.estado !== 'ratificado').length;
  tbody.innerHTML = gen.map(f => {
    const req = _finRequiereRatif(f);
    const estado = f.estado === 'ratificado'
      ? `<span class="badge badge-verde">✅ ${req ? 'Ratificado' : 'Firmado'}</span>`
      : req ? `<span class="badge badge-amarillo">⏳ Por ratificar</span>`
            : `<span class="badge badge-amarillo">⏳ Por firmar</span><div class="tf-rut">No requiere ratificación (contrato de ${f.duracion_dias ?? (_diasEntreISO(f.fecha_ingreso.slice(0,10), f.fecha_termino) + 1)} días)</div>`;
    return `<tr id="fila-finiquito-${f.folio}">
      <td>${f.estado !== 'ratificado' ? `<input type="checkbox" ${_finSelFirmar.has(f.folio) ? 'checked' : ''} onchange="_finToggleSel('${f.folio}', this.checked)" style="width:16px;height:16px;" title="Seleccionar para marcar firmados">` : ''}</td>
      ${_bonCeldaTrab(f.rut)}
      <td style="font-size:13.5px;">${fmtFecha(f.fecha_termino)}<div class="tf-rut">Folio ${_finEsc(f.folio)}</div></td>
      <td style="font-size:13.5px;" class="wrap-ok">${_finEsc(f.causal_label)}<div class="tf-rut">${_finEsc(f.causal_articulo || '')}</div>${f.plazo_carta && f.estado !== 'ratificado' ? `<div class="tf-rut" style="color:var(--t-aviso);">Carta: entregar hasta el ${fmtFecha(f.plazo_carta).slice(0,5)}</div>` : ''}</td>
      <td style="font-size:14.5px;text-align:right;font-weight:600;">${_fmtMFin(f.total_a_pagar)}${f.gratificacion_proporcional > 0 ? `<div class="tf-rut">+ gratificación en la liquidación</div>` : ''}</td>
      <td class="wrap-ok">${estado}</td>
      <td style="white-space:nowrap;text-align:right;">
        <button class="btn btn-secondary btn-sm" onclick="imprimirFiniquito('${f.folio}')" title="Imprimir finiquito"><i class="ti ti-printer"></i> Finiquito</button>
        ${(f.requiere_carta ?? (CAUSALES_FINIQUITO[f.causal]?.carta)) ? `<button class="btn btn-secondary btn-sm" onclick="imprimirCartaAviso('${f.folio}')" title="Carta de aviso de término (Art. 162)"><i class="ti ti-mail"></i> Carta</button>` : ''}
        ${f.causal === 'renuncia' ? `<button class="btn btn-secondary btn-sm" onclick="imprimirCartaRenuncia('${f.folio}')" title="Carta de renuncia (modelo DT)"><i class="ti ti-file-signature"></i> Renuncia</button>` : ''}
        ${f.causal === 'mutuo_acuerdo' ? `<button class="btn btn-secondary btn-sm" onclick="imprimirActaMutuoAcuerdo('${f.folio}')" title="Acta de término por mutuo acuerdo"><i class="ti ti-file-signature"></i> Acta</button>` : ''}
        ${['renuncia','mutuo_acuerdo'].includes(f.causal) ? `<button class="btn btn-secondary btn-sm" onclick="imprimirCitacionFiniquito('${f.folio}')" title="Citación a firma del finiquito"><i class="ti ti-calendar-event"></i> Citación</button>` : ''}
        ${f.estado !== 'ratificado' ? `<button class="btn btn-secondary btn-sm" onclick="editarFiniquito('${f.folio}')" title="Editar el finiquito (no firmado)"><i class="ti ti-edit"></i> Editar</button><button class="btn btn-secondary btn-sm" onclick="eliminarFiniquito('${f.folio}')" title="Eliminar (hecho por error)" aria-label="Eliminar"><i class="ti ti-trash"></i></button>` : ''}
        ${f.estado !== 'ratificado' ? `<button class="btn btn-primary btn-sm" onclick="marcarFiniquitoRatificado('${f.folio}')" title="${req ? 'Marcar ratificado' : 'Marcar firmado'}"><i class="ti ti-check"></i> ${req ? 'Ratificado' : 'Firmado'}</button>` : ''}
      </td>
    </tr>`;
  }).join('');
}

/* ── Ventana del formulario ── */
let _finEditandoFolio = null;   // ✅ dic 2026 — folio del finiquito que se está editando
function abrirModalFiniquito(rut, fechaPropuesta){
  _finEditandoFolio = null;
  const _tt = document.getElementById('fin-modal-titulo'); if(_tt) _tt.textContent = 'Generar finiquito';
  ['fin-fecha-termino','fin-causal','fin-fecha-aviso','fin-hechos','fin-letra160','fin-afc-cuenta','fin-alimentos','fin-buscar-trab',
   'fin-firma-fecha','fin-firma-hora','fin-firma-lugar','fin-firma-direccion','fin-firma-comuna'].forEach(id => {
    const el = document.getElementById(id); if(el){ el.value = ''; delete el.dataset.auto; }
  });
  const chk = document.getElementById('fin-alimentos-consultado'); if(chk) chk.checked = false;
  const g = document.getElementById('fin-grat'); if(g) g.checked = false;
  _poblarSelectTrabajadorFiniquito();
  const sel = document.getElementById('fin-sel-trabajador');
  if(sel){ sel.value = rut || ''; sel.disabled = false; }
  const _bq = document.getElementById('fin-buscar-trab'); if(_bq) _bq.disabled = false;
  onCambioTrabajadorFiniquito();
  // Sin marcas: se propone el último día que marcó y la causal queda por
  // elegir (reemplaza lo que se propuso por el tipo de contrato).
  const elF = document.getElementById('fin-fecha-termino');
  if(rut && fechaPropuesta && elF){
    elF.value = fechaPropuesta; elF.dataset.auto = '1';
    ['fin-causal','fin-fecha-aviso'].forEach(id => { const el = document.getElementById(id); if(el && el.dataset.auto === '1'){ el.value = ''; delete el.dataset.auto; } });
    onCambioCausalFiniquito();
  }
  const m = document.getElementById('modal-finiquito');
  if(m) m.style.display = 'flex';
  setTimeout(() => document.getElementById(rut ? 'fin-causal' : 'fin-buscar-trab')?.focus(), 50);
}
function cerrarModalFiniquito(){ const m = document.getElementById('modal-finiquito'); if(m) m.style.display = 'none'; _finEditandoFolio = null; }

/* ✅ dic 2026 — Editar: abre la ventana con todo lo guardado (solo si no
   está Firmado / Ratificado). Al guardar se conserva el folio. */
function editarFiniquito(folio){
  const f = finiquitos_guardados.find(x => x.folio === folio);
  if(!f) return;
  if(f.estado === 'ratificado'){ toast('⚠️ Un finiquito firmado o ratificado no se puede editar', 'error'); return; }
  abrirModalFiniquito(f.rut);
  _finEditandoFolio = folio;
  const _sel = document.getElementById('fin-sel-trabajador'); if(_sel) _sel.disabled = true;
  const _bq = document.getElementById('fin-buscar-trab'); if(_bq) _bq.disabled = true;
  const _tt = document.getElementById('fin-modal-titulo'); if(_tt) _tt.textContent = `Editar finiquito — folio ${folio}`;
  const set = (id, v) => { const el = document.getElementById(id); if(el){ el.value = v ?? ''; delete el.dataset.auto; } };
  set('fin-fecha-termino', f.fecha_termino);
  set('fin-causal', f.causal);
  onCambioCausalFiniquito();
  set('fin-fecha-aviso', f.fecha_aviso || '');
  set('fin-hechos', f.hechos || '');
  set('fin-letra160', f.causal_letra || '');
  set('fin-afc-cuenta', f.descuento_afc || '');
  set('fin-alimentos', f.retencion_alimentos || '');
  set('fin-forma-pago', f.forma_pago || '');
  const chk = document.getElementById('fin-alimentos-consultado'); if(chk) chk.checked = !!f.alimentos_consultado;
  const g = document.getElementById('fin-grat'); if(g) g.checked = !!f.pagar_gratificacion;
  const fi = f.firma || {};
  set('fin-firma-modalidad', fi.modalidad || 'presencial');
  set('fin-firma-fecha', fi.fecha); set('fin-firma-hora', fi.hora); set('fin-firma-lugar', fi.lugar);
  set('fin-firma-direccion', fi.direccion); set('fin-firma-comuna', fi.comuna);
  if(typeof _finFirmaModalidad === 'function') _finFirmaModalidad();
  onCambioCausalFiniquito();          // recalcula el recuadro con la fecha y causal guardadas
  _finAvisoFirmaFecha();
}

/* ✅ dic 2026 — Eliminar un finiquito hecho por error (no firmado). Devuelve
   el contrato a su fecha de término original y quita el documento de la Carpeta. */
function eliminarFiniquito(folio){
  const f = finiquitos_guardados.find(x => x.folio === folio);
  if(!f) return;
  if(f.estado === 'ratificado'){ toast('⚠️ Un finiquito firmado o ratificado no se puede eliminar', 'error'); return; }
  if(!confirm(`¿Eliminar el finiquito de ${f.nombre} (folio ${folio})?\n\nEl contrato vuelve a su fecha de término original y el documento sale de la Carpeta.`)) return;
  if(f.contrato_id && Object.prototype.hasOwnProperty.call(f, 'fecha_termino_contrato_anterior')){
    const c = (typeof contratos !== 'undefined' ? contratos : []).find(x => x.id === f.contrato_id);
    if(c){ c.fecha_termino = f.fecha_termino_contrato_anterior || null; if(typeof guardarContratos === 'function') guardarContratos(); }
  }
  finiquitos_guardados = finiquitos_guardados.filter(x => x !== f);
  guardarFiniquitos();
  if(typeof carpeta !== 'undefined'){
    const antes = carpeta.length;
    carpeta = carpeta.filter(d => !(d.tipo === 'finiquito' && (d.ref_id === folio || d.folio === folio)));
    if(carpeta.length !== antes && typeof guardarCarpeta === 'function') guardarCarpeta();
  }
  toast(`🗑️ Finiquito ${folio} eliminado`, 'exito');
  renderListaFiniquitos();
}

/* Buscador del trabajador dentro de la ventana: filtra el desplegable. */
function filtrarTrabajadorFiniquito(){
  const sel = document.getElementById('fin-sel-trabajador');
  const raw = document.getElementById('fin-buscar-trab')?.value || '';
  if(!sel) return;
  const q = _normBusqTrab(raw), qRut = q.replace(/[.\-\s]/g, '');
  let visibles = [];
  [...sel.options].forEach(o => {
    if(!o.value){ o.hidden = false; return; }
    const txt = _normBusqTrab(o.textContent);
    const ok = !raw.trim() || q.split(/\s+/).filter(Boolean).every(p => txt.includes(p)) || (/^[0-9k]+$/.test(qRut) && o.value.replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
    o.hidden = !ok; if(ok) visibles.push(o.value);
  });
  if(visibles.length === 1 && sel.value !== visibles[0]){ sel.value = visibles[0]; onCambioTrabajadorFiniquito(); }
}

/* ════════════════════════════════════════════════════════
   DOCUMENTOS — finiquito, carta de aviso (Art. 162) y carta de renuncia
   ✅ Paso 5 (auditoría Finiquitos, 30-10-2026). Estructura tomada de los
   modelos que usa el usuario (finiquito ratificado ante notario y carta
   de aviso con acuse de recibo), ajustada a la DT:
   · Reserva de derechos: el trabajador puede hacerla al firmar (Art. 177)
     — se deja el espacio, no se niega de antemano.
   · Poder liberatorio limitado a lo expresamente consignado (Art. 177).
   · Declaraciones de hechos (accidente, fuero), sin renuncia anticipada
     a acciones de tutela.
   · Sin cláusulas de confidencialidad ni de computador (no aplican a
     trabajadores de campo — decisión del usuario).
   · Sin recuadro de ratificación: al final queda un espacio en blanco
     que usan el notario o inspector para su timbre y firma, y el
     trabajador para una reserva de derechos (criterio del usuario).
   · Ley 21.389: retención o declaración jurada de no haber retenciones.
   ════════════════════════════════════════════════════════ */

const FORMAS_PAGO_FINIQUITO = {
  transferencia: 'transferencia electrónica a la cuenta del trabajador',
  vale_vista:    'vale vista nominativo a nombre del trabajador',
  cheque:        'cheque nominativo a nombre del trabajador',
  efectivo:      'dinero en efectivo',
};

function _escFin(s){ return String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _fmtMFin(v){ return '$' + Math.round(v||0).toLocaleString('es-CL'); }
function _fmtDiasFin(v){ return String(+(+v||0).toFixed(2)).replace('.', ','); }

/* ✅ dic 2026 — se reemplazó por _sumarDiasHabiles177 (lunes a sábado,
   Dictamen DT 3866/42); antes contaba de lunes a viernes y proponía
   fechas fuera de plazo. Se deja el nombre por compatibilidad. */
function _sumarDiasHabilesFin(fecha, n){ return _sumarDiasHabiles177(fecha, n); }

/* Fecha larga: "31 de agosto de 2026" */
function _fechaLargaFin(f){
  if(!f) return '____ de __________ de 20__';
  const meses = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  return `${+f.slice(8,10)} de ${meses[+f.slice(5,7)-1]} de ${f.slice(0,4)}`;
}

/* Datos comunes de los documentos */
function _datosDocFin(fin){
  const t   = trabajadores.find(x => x.rut === fin.rut) || {};
  const ep  = getEmpresaEmpleadora(t.empresa_propia_id);
  const cto = (contratos||[]).find(c => c.id === fin.contrato_id)
           || _getContratoVigente(fin.rut, (fin.fecha_termino||'').slice(0,7)) || {};
  const causalTxt = `${fin.causal_label}${fin.causal_letra ? `, letra ${fin.causal_letra}) ${fin.causal_letra_texto}` : ''}`;
  return {
    t, ep, cto, causalTxt,
    ciudad: ep.ciudad || ep.comuna || '__________',
    empresa: ep.razon_social || '—',
    rutEmp: ep.rut || '—',
    repr: ep.representante || '______________________',
    rutRepr: ep.rut_representante || '______________',
    domEmp: [ep.direccion, ep.comuna].filter(Boolean).join(', ') || '______________________',
    nombre: fin.nombre, rut: fin.rut,
    domTrab: t.domicilio || '______________________',
    cargo: cto.funcion_cargo || t.funcion_cargo || '______________',
    afp: t.afiliacion_afp || 'AFP', salud: t.sistema_salud || 'Fonasa',
    contactoEmp: [ep.correo, ep.telefono].filter(Boolean).join(' / '),
    fechaPago: fin.plazo_pago || (fin.fecha_termino ? _sumarDiasHabiles177(fin.fecha_termino, 10) : ''),
    firma: fin.firma || null,
  };
}

/* Tabla de prestaciones (compartida por finiquito y carta).
   ✅ dic 2026 — formato fijo del modelo del usuario: siempre las 4
   líneas y el total, aunque estén en $0; los descuentos que existan van
   como líneas "Menos …" antes del total. */
function _tablaPrestacionesFin(fin){
  const m = v => '$ ' + Math.round(v || 0).toLocaleString('es-CL');
  const neg = v => `(${m(v)})`;
  const anios = (fin.monto_anios_servicio > 0 ? (fin.anios_indemnizables || 0) : 0).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const filas = [
    [fin.feriado_incluido ? 'Feriado proporcional (incluido en la remuneración, Art. 44)' : `Feriado proporcional (${_fmtDiasFin(fin.dias_vacaciones_corridos || 0)} días)`, m(fin.monto_vacaciones)],
    ['Indemnización falta de aviso previo', m(fin.monto_aviso_previo)],
    [`Indemnización años de servicio (${anios})`, m(fin.monto_anios_servicio)],
    ['Menos descuento Seguro de Cesantía', neg(fin.descuento_afc)],
  ];
  if(fin.alimentos_aplicado > 0) filas.push(['Menos retención pensión de alimentos (Ley 21.389)', neg(fin.alimentos_aplicado)]);
  if(fin.total_descuentos > 0) filas.push([`Menos saldo de préstamos y anticipos${fin.saldo_descuentos_no_cubierto > 0 ? ` (quedan ${m(fin.saldo_descuentos_no_cubierto)} sin cubrir)` : ''}`, neg(fin.descuentos_aplicados ?? fin.total_descuentos)]);
  return `<table class="fq-tabla">
    ${filas.map(([a,b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}
    <tr class="fq-total"><td>Total a pagar</td><td>${m(fin.total_a_pagar)}</td></tr>
  </table>`;
}

/* Línea del sueldo del último mes, con el líquido ACTUAL de la
   liquidación (si cambió después del finiquito, se lee la nueva). */
function _finLiquidacionActual(fin){
  const per = (fin.fecha_termino || '').slice(0,7);
  const liq = (typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : []).find(l => l.rut === fin.rut && l.periodo === per) || null;
  let estado = liq ? 'generada' : 'sin_generar';
  if(liq && typeof _estadoLiquidacion === 'function'){ try{ estado = _estadoLiquidacion(fin.rut, per)?.estado || estado; }catch(e){} }
  return { liq, estado, per };
}
function _finLineaLiquidacion(fin){
  const { liq, per } = _finLiquidacionActual(fin);
  const grat = fin.gratificacion_proporcional > 0 ? `, junto con la gratificación proporcional (artículo 52 del Código del Trabajo) por ${_fmtMFin(fin.gratificacion_proporcional)},` : '';
  return `<p>La remuneración de ${per ? getNombreMes(per) : 'el último mes'}${fin.dias_ultimo_mes != null ? ` (${fin.dias_ultimo_mes} día${fin.dias_ultimo_mes !== 1 ? 's' : ''})` : ''}${grat}
    se paga${grat ? 'n' : ''} en la liquidación de sueldo de ese período${liq ? `, folio ${_escFin(liq.folio || '')}, por un líquido de ${_fmtMFin(liq.liquido)}` : ''}, con sus cotizaciones previsionales.</p>`;
}
function _finNotaLiquidacion(fin){
  const { estado, per } = _finLiquidacionActual(fin);
  if(estado === 'sin_generar') return `<div class="fq-nota fq-no-print"><strong>Antes de imprimir (no se imprime):</strong> la liquidación de ${getNombreMes(per)} aún no está generada; el documento no muestra su líquido.</div>`;
  if(estado === 'desactualizada') return `<div class="fq-nota fq-no-print"><strong>Antes de imprimir (no se imprime):</strong> la liquidación de ${getNombreMes(per)} cambió después de generarse. Recalcúlala en Generar Liquidaciones ("Recalcular las que cambiaron") para que el líquido sea el correcto.</div>`;
  return '';
}

/* "jueves 10 de diciembre de 2026" */
function _fechaConDiaFin(f){
  if(!f) return _fechaLargaFin(f);
  const dias = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  return `${dias[new Date(f + 'T12:00:00').getDay()]} ${_fechaLargaFin(f)}`;
}
/* Texto de dónde y cuándo: "el jueves 10 de diciembre de 2026, a las 10:00 horas, en X, ubicada en Y, comuna de Z" */
function _finTextoFirma(fi){
  if(!fi) return '';
  if(fi.modalidad === 'electronica') return `el <strong>${_fechaConDiaFin(fi.fecha)}</strong>, por vía electrónica, a través del sitio web de la Dirección del Trabajo (www.dt.gob.cl), al que podrá acceder con su Clave Única`;
  return `el <strong>${_fechaConDiaFin(fi.fecha)}, a las ${_escFin(fi.hora)} horas</strong>, en <strong>${_escFin(fi.lugar)}</strong>, ubicada en <strong>${_escFin(fi.direccion)}, comuna de ${_escFin(fi.comuna)}</strong>`;
}

const _ESTILO_DOC_FIN = `<style>
  @page{margin:12mm 13mm;}
  .fq-doc{max-width:760px;margin:0 auto;font-family:'Segoe UI',system-ui,sans-serif;color:#1e293b;font-size:11px;line-height:1.33;}
  .fq-bloque{break-inside:avoid;page-break-inside:avoid;}
  @media print{.fq-espacio{display:none;}}
  .fq-doc h1{font-size:16px;text-align:center;margin:0 0 3px;letter-spacing:.5px;}
  .fq-doc .fq-folio{text-align:center;font-size:10.5px;color:#64748b;margin-bottom:10px;}
  .fq-doc p{text-align:justify;margin:0 0 6px;}
  .fq-doc .fq-cl{font-weight:700;}
  .fq-tabla{width:100%;border-collapse:collapse;margin:4px 0 8px;}
  .fq-tabla td{padding:3px 8px;border:1px solid #cbd5e1;}
  .fq-tabla td:last-child{text-align:right;white-space:nowrap;width:130px;}
  .fq-tabla .fq-total td{font-weight:700;background:#f1f5f9;}
  .fq-firmas{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:24px;}
  .fq-firma{text-align:center;border-top:1px solid #334155;padding-top:5px;font-size:11.5px;}
  .fq-huella{width:58px;height:70px;border:1px dashed #94a3b8;margin:0 auto 8px;font-size:9px;color:#94a3b8;display:flex;align-items:flex-end;justify-content:center;}
  .fq-nota{font-size:10.5px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;padding:6px 10px;margin-top:10px;}
  .fq-derecha{text-align:right;}
  @media print{.fq-no-print{display:none;} body{margin:0;}}
</style>`;

/* ── FINIQUITO ─────────────────────────────────────────── */
function _generarHTMLFiniquito(fin){
  const d = _datosDocFin(fin);
  const n = `<strong>${_escFin(d.nombre)}</strong>`;
  const emp = `<strong>${_escFin(d.empresa)}</strong>`;
  const mesUlt = fin.fecha_termino ? getNombreMes(fin.fecha_termino.slice(0,7)) : '';
  const formaPago = FORMAS_PAGO_FINIQUITO[fin.forma_pago] || 'transferencia electrónica, vale vista, cheque nominativo o dinero en efectivo';
  const cl = ['PRIMERO','SEGUNDO','TERCERO','CUARTO','QUINTO','SEXTO','SÉPTIMO','OCTAVO','NOVENO','DÉCIMO'];
  let i = 0; const C = () => `<span class="fq-cl">${cl[i++]}:</span>`;

  const alimentos = fin.alimentos_aplicado > 0
    ? `De conformidad con la Ley N° 21.389, que crea el Registro Nacional de Deudores de Pensiones de Alimentos, el empleador retiene del presente finiquito la suma de <strong>${_fmtMFin(fin.alimentos_aplicado)}</strong>, que será pagada en la cuenta ordenada por el tribunal${fin.alimentos_no_cubierto > 0 ? `; el saldo no cubierto de ${_fmtMFin(fin.alimentos_no_cubierto)} será informado al tribunal` : ''}.`
    : `El empleador declara bajo juramento que consultó el Registro Nacional de Deudores de Pensiones de Alimentos y que no se le han notificado retenciones judiciales por concepto de pensiones de alimentos que afecten a ${n}, de conformidad con la Ley N° 21.389.`;

  return `${_ESTILO_DOC_FIN}
  <div class="fq-doc">
    <h1>FINIQUITO DE CONTRATO DE TRABAJO</h1>
    <div class="fq-folio">Folio ${_escFin(fin.folio || '(borrador)')}</div>

    ${_finNotaLiquidacion(fin)}
    <p>En ${_escFin(fin.firma?.modalidad === 'presencial' && fin.firma.comuna ? fin.firma.comuna : d.ciudad)}, a ${_fechaLargaFin(fin.firma?.fecha || fin.fecha_emision || fin.fecha_termino)}, entre ${emp}, RUT ${_escFin(d.rutEmp)},
    representada por don(ña) <strong>${_escFin(d.repr)}</strong>, cédula de identidad N° ${_escFin(d.rutRepr)}, ambos domiciliados en
    ${_escFin(d.domEmp)}, en adelante "el empleador", y don(ña) ${n}, cédula de identidad N° ${_escFin(d.rut)}, domiciliado(a) en
    ${_escFin(d.domTrab)}, en adelante "el trabajador", se ha convenido el siguiente finiquito:</p>

    <p>${C()} El trabajador prestó servicios al empleador en calidad de <strong>${_escFin(d.cargo)}</strong> desde el
    ${_fechaLargaFin(fin.inicio_servicio || fin.fecha_ingreso)} hasta el ${_fechaLargaFin(fin.fecha_termino)}, fecha esta última en que se puso término a su
    contrato de trabajo por la causal <strong>${_escFin(fin.causal_articulo)}: ${_escFin(d.causalTxt)}</strong>${fin.requiere_carta ? `,
    comunicada por escrito${fin.fecha_aviso ? ` el ${_fechaLargaFin(fin.fecha_aviso)}` : ''} conforme al artículo 162 del Código del Trabajo` : ''}.</p>
    ${fin.hechos ? `<p>Los hechos en que se funda el término son: ${_escFin(fin.hechos)}</p>` : ''}

    <p>${C()} Como consecuencia del término de la relación laboral, el trabajador tiene derecho a las siguientes prestaciones:</p>
    ${_tablaPrestacionesFin(fin)}
    ${fin.sueldo_pendiente > 0 ? '' : _finLineaLiquidacion(fin)}
    ${fin.firma?.modalidad === 'electronica'
      ? `<p>La suma de <strong>${_fmtMFin(fin.total_a_pagar)}</strong> se paga al trabajador a través de la Tesorería General de la República, a más tardar 5 días después de suscrito electrónicamente el presente finiquito.</p>`
      : `<p>La suma de <strong>${_fmtMFin(fin.total_a_pagar)}</strong> se paga al trabajador mediante ${formaPago}, quien la recibe en este acto a su entera satisfacción.</p>`}

    <p>${C()} El trabajador declara haber recibido del empleador, correcta y oportunamente, las remuneraciones, feriados y demás
    prestaciones convenidas en su contrato de trabajo, y que con el pago indicado en la cláusula anterior nada se le adeuda por
    los conceptos aquí consignados. De acuerdo con el artículo 177 del Código del Trabajo, el poder liberatorio de este finiquito
    se limita a lo expresamente pactado en él.</p>

    <p>${C()} El trabajador declara que durante la relación laboral no sufrió accidentes del trabajo ni contrajo enfermedades
    profesionales que se encuentren pendientes de declaración o de pago de prestaciones, y que no es titular de fuero laboral
    alguno al término de su contrato.</p>

    <p>${C()} El empleador declara haber pagado íntegramente las cotizaciones previsionales, de salud y del seguro de cesantía del
    trabajador devengadas hasta el último día del mes anterior al término del contrato, lo que acredita con los certificados de
    ${_escFin(d.afp)} y ${_escFin(d.salud)} que se entregan al trabajador (artículos 162 y 177 del Código del Trabajo). Las cotizaciones
    del último mes se pagan en la liquidación de ese período.</p>

    <p>${C()} ${alimentos}</p>

    <p>${C()} El trabajador declara que otorga este finiquito libre y voluntariamente, con pleno conocimiento de sus derechos. Si
    lo estima necesario, puede dejar constancia de reserva de derechos para demandar al empleador, lo que no impide el pago de las
    sumas no disputadas (artículo 177 del Código del Trabajo).</p>

    <div class="fq-bloque">
    <p>${C()} Para constancia, las partes firman el presente finiquito en dos ejemplares, quedando uno en poder de cada parte.</p>

    <div class="fq-firmas">
      <div><div class="fq-huella">Huella</div><div class="fq-firma">${_escFin(d.nombre)}<br>RUT ${_escFin(d.rut)}<br><strong>TRABAJADOR(A)</strong></div></div>
      <div><div style="height:78px;"></div><div class="fq-firma">${_escFin(d.empresa)}<br>RUT ${_escFin(d.rutEmp)}<br>p.p. ${_escFin(d.repr)}<br><strong>EMPLEADOR</strong></div></div>
    </div>

    <!-- ✅ Espacio en blanco, sin recuadro (pedido del usuario): lo usan el
         notario o inspector para su timbre y firma de ratificación, y el
         trabajador si quiere escribir una reserva de derechos. Con 30
         días o menos no se ratifica (Art. 177): queda un espacio menor
         para la reserva de derechos. -->
    ${_finRequiereRatif(fin) ? '' : `<p style="font-size:10.5px;color:#475569;margin-top:16px;">Contrato de ${fin.duracion_dias} días: este finiquito no requiere ratificación ante ministro de fe (artículo 177 del Código del Trabajo).</p>`}
    </div>
    <!-- Espacio para el timbre del ministro de fe / reserva de derechos:
         fuera del bloque de firmas, para que las firmas no salten de página -->
    <div class="fq-espacio" style="height:${_finRequiereRatif(fin) ? 170 : 60}px;"></div>
  </div>`;
}

/* ── CARTA DE AVISO DE TÉRMINO (Art. 162) ──────────────── */
/* ✅ dic 2026 — según el modelo de aviso de la Dirección del Trabajo:
   modalidad del finiquito (presencial o electrónica), dónde y cuándo,
   monto líquido, forma y fecha de pago y reserva de derechos. */
function _generarHTMLCartaAviso(fin){
  const d = _datosDocFin(fin);
  const fechaCarta = fin.fecha_aviso || fin.fecha_emision || fin.fecha_termino;
  const esFortuito = /159 N°6/.test(fin.causal_articulo);
  const plazoDias = esFortuito ? 6 : 3;
  const limite = fin.plazo_carta || _sumarDiasHabiles177(fin.fecha_termino, plazoDias);
  const fi = fin.firma;
  const formaPago = FORMAS_PAGO_FINIQUITO[fin.forma_pago] || 'transferencia electrónica';
  const ratifica = _finRequiereRatif(fin);
  const hechos = fin.hechos
    || (fin.causal === 'vencimiento_plazo' ? `se cumplió el plazo convenido en su contrato de trabajo, que vence el ${_fechaLargaFin(fin.fecha_termino)}.` : '')
    || (fin.causal === 'conclusion_obra' ? `concluyó la obra o faena para la cual fue contratado(a)${d.cto.faena ? ` (${_escFin(d.cto.faena)})` : ''}.` : '');
  const modalidad = fi?.modalidad === 'electronica'
    ? `<p>Se hace presente que su finiquito se otorgará y se pagará de forma <strong>electrónica</strong>. Su finiquito se encontrará disponible ${_finTextoFirma(fi)}.
       El pago se realizará a través de la Tesorería General de la República, a más tardar 5 días después de suscrito el finiquito.
       El monto líquido a percibir asciende a la suma de <strong>${_fmtMFin(fin.total_a_pagar)}</strong>.</p>
       <p>La suscripción del finiquito por vía electrónica es facultativa para usted: si prefiere realizar este trámite de forma presencial
       ante un ministro de fe, le solicitamos informarlo${d.contactoEmp ? ` a ${_escFin(d.contactoEmp)}` : ''} y le remitiremos los antecedentes correspondientes.</p>`
    : `<p>Se hace presente que su finiquito se otorgará y se pagará de forma <strong>presencial</strong>. Su finiquito y el pago estarán a su disposición
       ${fi ? _finTextoFirma(fi) : `a contar del <strong>${_fechaLargaFin(d.fechaPago)}</strong>`}. Debe presentarse con su cédula de identidad para
       firmarlo${ratifica ? ' y ratificarlo ante el ministro de fe' : ''}. El monto líquido a percibir asciende a la suma de
       <strong>${_fmtMFin(fin.total_a_pagar)}</strong>. El pago se realizará mediante ${formaPago}${fi?.fecha ? ` el ${_fechaLargaFin(fi.fecha)}` : ''}.</p>
       <p>Si prefiere firmar su finiquito de forma electrónica en el sitio web de la Dirección del Trabajo, avísenos${d.contactoEmp ? ` a ${_escFin(d.contactoEmp)}` : ''}.</p>`;
  return `${_ESTILO_DOC_FIN}
  <div class="fq-doc">
    ${_finNotaLiquidacion(fin)}
    <p class="fq-derecha">${_escFin(d.ciudad)}, ${_fechaLargaFin(fechaCarta)}</p>
    <p>Señor(a)<br><strong>${_escFin(d.nombre)}</strong><br>RUT ${_escFin(d.rut)}<br>${_escFin(d.domTrab)}<br><u>PRESENTE</u></p>
    <p class="fq-derecha"><strong>Ref.:</strong> Aviso de término de contrato de trabajo.</p>

    <p>Estimado(a) señor(a):</p>
    <p>Nos permitimos comunicar que, con esta fecha, ${_fechaLargaFin(fechaCarta)}, ${_escFin(d.empresa)} ha resuelto poner término al contrato de
    trabajo que lo(a) vincula con la empresa a contar del <strong>${_fechaLargaFin(fin.fecha_termino)}</strong>, por la causal del
    <strong>${_escFin(fin.causal_articulo)}</strong>, esto es, <strong>"${_escFin(d.causalTxt)}"</strong>.</p>
    ${hechos ? `<p>Los hechos en que se funda la causal invocada consisten en que ${_escFin(hechos)}</p>` : ''}

    <p>Informamos que sus cotizaciones previsionales se encuentran al día. Además, le adjuntamos los certificados de cotizaciones de
    ${_escFin(d.afp)} y ${_escFin(d.salud)}, que dan cuenta de que las cotizaciones previsionales del período trabajado hasta el último día del
    mes anterior al término de la relación laboral se encuentran pagadas (artículo 162, inciso 5°, del Código del Trabajo).</p>

    <p>El monto que corresponde pagarle por el término de la relación laboral se desglosa de la siguiente forma:</p>
    ${_tablaPrestacionesFin(fin)}
    ${_finLineaLiquidacion(fin)}

    ${modalidad}

    <p>Informamos a usted que, en caso de estimarlo necesario, podrá formular reserva de derechos en el finiquito, toda vez que tal derecho
    está protegido por ley, de acuerdo con el artículo 162 del Código del Trabajo. La formulación de reserva de derechos no impedirá de
    forma alguna la recepción de los montos ya establecidos y acordados en el finiquito.</p>

    <div class="fq-bloque">
    <p>Saluda atentamente a usted,</p>
    <div style="width:280px;margin-top:56px;" class="fq-firma">${_escFin(d.empresa)}<br>RUT ${_escFin(d.rutEmp)}<br>p.p. ${_escFin(d.repr)}<br><strong>EMPLEADOR(A)</strong></div>

    <div style="margin-top:40px;border-top:1px dashed #94a3b8;padding-top:12px;">
      <p>Recibí copia de la presente carta y de los certificados de cotizaciones previsionales el ____ / ____ / ________.</p>
      <div style="width:280px;margin-top:46px;" class="fq-firma">${_escFin(d.nombre)}<br>RUT ${_escFin(d.rut)}<br><strong>FIRMA DEL TRABAJADOR(A)</strong></div>
    </div>
    </div>

    <div class="fq-nota fq-no-print">
      <strong>Recordatorio (no se imprime):</strong> entregar personalmente (el trabajador firma una copia) o por carta certificada al domicilio
      señalado en el contrato, a más tardar el <strong>${_fechaLargaFin(limite)}</strong> (${plazoDias} días hábiles desde la separación, sábado
      incluido${fin.causal === 'necesidades_empresa' ? '; en necesidades de la empresa, con 30 días de anticipación para no pagar aviso previo' : ''}).
      Enviar copia a la Inspección del Trabajo en el mismo plazo (puede hacerse en línea en el sitio de la DT).
      Si hay cotizaciones impagas, el despido no pone término al contrato (Ley Bustos, art. 162 inc. 5°).
    </div>
  </div>`;
}

/* ── CARTA DE RENUNCIA (formato para el trabajador) ────── */
/* ✅ dic 2026 — según el modelo de renuncia voluntaria de la DT, con
   los datos ya escritos. Espacio de ratificación solo si el contrato
   pasó de 30 días (Art. 177, último inciso). */
function _finFilasDatos(filas){
  return `<table class="fq-tabla" style="margin:6px 0 12px;">${filas.map(([a,b]) => `<tr><td style="width:34%;background:#f8fafc;">${a}</td><td style="text-align:left;white-space:normal;width:auto;">${b || '&nbsp;'}</td></tr>`).join('')}</table>`;
}
function _generarHTMLCartaRenuncia(fin){
  const d = _datosDocFin(fin);
  const ratifica = _finRequiereRatif(fin);
  const comunaEmp = d.ep.comuna || '';
  return `${_ESTILO_DOC_FIN}
  <div class="fq-doc">
    <h1>RENUNCIA VOLUNTARIA</h1>
    <p class="fq-derecha" style="margin-top:14px;">${_escFin(d.ciudad)}, ____ de ______________ de ________</p>
    <p style="margin-bottom:4px;"><strong>Empleador(a)</strong></p>
    ${_finFilasDatos([['Nombre o razón social', _escFin(d.empresa)], ['RUT', _escFin(d.rutEmp)], ['Dirección', _escFin(d.ep.direccion || '')], ['Comuna', _escFin(comunaEmp)]])}

    <p>Por medio del presente instrumento, comunico a mi empleador(a) la voluntad de terminar el contrato de trabajo vigente, por
    aplicación del número 2 del artículo 159 del Código del Trabajo, esto es, <strong>renuncia voluntaria del trabajador</strong>.
    Declaro que esta decisión es libre y voluntaria.</p>
    ${ratifica ? `<p>Conforme al artículo 177 del Código del Trabajo, ratifico mi voluntad de renunciar al contrato de trabajo ante ministro de fe.</p>` : ''}
    <p>Mi último día de trabajo será el <strong>${_fechaLargaFin(fin.fecha_termino)}</strong>, por lo cual desde el día siguiente mi contrato
    de trabajo no estará vigente.</p>

    <p style="margin-bottom:4px;"><strong>Trabajador(a)</strong></p>
    ${_finFilasDatos([['Nombres y apellidos', _escFin(d.nombre)], ['RUT', _escFin(d.rut)], ['Cargo', _escFin(d.cargo)], ['Correo electrónico (opcional)', _escFin(d.t.correo || d.t.email || '')], ['Teléfono (opcional)', _escFin(d.t.telefono || '')]])}

    <div style="display:grid;grid-template-columns:auto 1fr;gap:24px;align-items:end;margin-top:46px;">
      <div class="fq-huella">Huella</div>
      <div style="width:280px;" class="fq-firma">${_escFin(d.nombre)}<br>RUT ${_escFin(d.rut)}<br><strong>FIRMA</strong></div>
    </div>

    ${ratifica ? '<div style="height:160px;"></div><!-- espacio para timbre y firma del ministro de fe -->'
      : `<p style="font-size:11px;color:#475569;margin-top:22px;">Contrato de ${fin.duracion_dias} días: esta renuncia no requiere ratificación ante ministro de fe (artículo 177 del Código del Trabajo).</p>`}
    <div class="fq-nota fq-no-print"><strong>Recordatorio (no se imprime):</strong> el trabajador debe dar aviso con al menos
    30 días de anticipación (art. 159 N°2), aunque el empleador puede aceptar una fecha anterior.${ratifica ? ` Para que el empleador
    pueda invocarla, debe ratificarse ante ministro de fe (notario, inspector del trabajo, oficial del Registro Civil o
    secretario municipal) o electrónicamente en el sitio de la DT (art. 177).` : ''}</div>
  </div>`;
}

/* ── ACTA DE TÉRMINO POR MUTUO ACUERDO (Art. 159 N°1) ───── */
function _generarHTMLActaMutuoAcuerdo(fin){
  const d = _datosDocFin(fin);
  const ratifica = _finRequiereRatif(fin);
  const cl = ['PRIMERO','SEGUNDO','TERCERO','CUARTO']; let i = 0; const C = () => `<span class="fq-cl">${cl[i++]}:</span>`;
  return `${_ESTILO_DOC_FIN}
  <div class="fq-doc">
    <h1>TÉRMINO DE CONTRATO DE TRABAJO POR MUTUO ACUERDO</h1>
    <div class="fq-folio">Artículo 159 N°1 del Código del Trabajo</div>
    <p>En ${_escFin(d.ciudad)}, a ____ de ______________ de ________, entre <strong>${_escFin(d.empresa)}</strong>, RUT ${_escFin(d.rutEmp)},
    representada por don(ña) <strong>${_escFin(d.repr)}</strong>, cédula de identidad N° ${_escFin(d.rutRepr)}, domiciliados en ${_escFin(d.domEmp)},
    en adelante "el empleador", y don(ña) <strong>${_escFin(d.nombre)}</strong>, cédula de identidad N° ${_escFin(d.rut)}, domiciliado(a) en
    ${_escFin(d.domTrab)}, en adelante "el trabajador", se deja constancia de lo siguiente:</p>
    <p>${C()} Las partes acuerdan poner término, de mutuo acuerdo, al contrato de trabajo que las vincula desde el
    ${_fechaLargaFin(fin.inicio_servicio || fin.fecha_ingreso)}, conforme al artículo 159 N°1 del Código del Trabajo. El último día de trabajo
    es el <strong>${_fechaLargaFin(fin.fecha_termino)}</strong>; desde el día siguiente el contrato no estará vigente.</p>
    <p>${C()} El trabajador declara que concurre a este acuerdo en forma libre y voluntaria, con pleno conocimiento de sus derechos.</p>
    <p>${C()} El finiquito y el pago de lo que corresponda estarán a disposición del trabajador ${fin.firma ? _finTextoFirma(fin.firma) : `a más tardar el ${_fechaLargaFin(fin.plazo_pago)}`}
    (artículo 177 del Código del Trabajo).</p>
    <div class="fq-bloque">
    <p>${C()} Para constancia, las partes firman la presente en dos ejemplares, quedando uno en poder de cada parte.</p>
    <div class="fq-firmas">
      <div><div class="fq-huella">Huella</div><div class="fq-firma">${_escFin(d.nombre)}<br>RUT ${_escFin(d.rut)}<br><strong>TRABAJADOR(A)</strong></div></div>
      <div><div style="height:78px;"></div><div class="fq-firma">${_escFin(d.empresa)}<br>RUT ${_escFin(d.rutEmp)}<br>p.p. ${_escFin(d.repr)}<br><strong>EMPLEADOR</strong></div></div>
    </div>
    ${ratifica ? '<div style="height:160px;"></div>' : `<p style="font-size:11px;color:#475569;margin-top:22px;">Contrato de ${fin.duracion_dias} días: no requiere ratificación ante ministro de fe (artículo 177 del Código del Trabajo).</p>`}
    </div>
  </div>`;
}

/* ── CITACIÓN A FIRMA DEL FINIQUITO (renuncia y mutuo acuerdo) ── */
function _generarHTMLCitacionFiniquito(fin){
  const d = _datosDocFin(fin);
  const fi = fin.firma || {};
  const ratifica = _finRequiereRatif(fin);
  const electr = fi.modalidad === 'electronica';
  const formaPago = FORMAS_PAGO_FINIQUITO[fin.forma_pago] || 'transferencia electrónica';
  const filas = electr
    ? [['Día', _fechaConDiaFin(fi.fecha)], ['Modalidad', 'Electrónica, en www.dt.gob.cl (con su Clave Única)']]
    : [['Día', _fechaConDiaFin(fi.fecha)], ['Hora', `${_escFin(fi.hora)} horas`], ['Lugar', _escFin(fi.lugar)], ['Dirección', _escFin(fi.direccion)], ['Comuna', _escFin(fi.comuna)]];
  return `${_ESTILO_DOC_FIN}
  <div class="fq-doc">
    ${_finNotaLiquidacion(fin)}
    <h1>CITACIÓN A FIRMA DE FINIQUITO</h1>
    <p class="fq-derecha" style="margin-top:14px;">${_escFin(d.ciudad)}, ${_fechaLargaFin(fin.fecha_emision || hoyISO())}</p>
    <p>Señor(a)<br><strong>${_escFin(d.nombre)}</strong><br>RUT ${_escFin(d.rut)}<br><u>PRESENTE</u></p>
    <p>Por medio de la presente, ${_escFin(d.empresa)}, RUT ${_escFin(d.rutEmp)}, le cita a firmar su finiquito y recibir el pago por el
    término de su contrato de trabajo (${_escFin(fin.causal_label)}, ${_escFin(fin.causal_articulo)}; último día de trabajo: ${_fechaLargaFin(fin.fecha_termino)}):</p>
    ${_finFilasDatos(filas)}
    <p>El monto líquido a percibir asciende a la suma de <strong>${_fmtMFin(fin.total_a_pagar)}</strong>${electr ? ', que se pagará a través de la Tesorería General de la República, a más tardar 5 días después de suscrito el finiquito' : `, que se pagará mediante ${formaPago}`}.
    ${_finLineaLiquidacion(fin).replace(/^<p>|<\/p>$/g, '')}</p>
    <p>${electr ? 'La firma electrónica es facultativa: si prefiere hacerlo de forma presencial ante un ministro de fe, avísenos' + (d.contactoEmp ? ` a ${_escFin(d.contactoEmp)}` : '') + '.'
      : `Debe presentarse con su cédula de identidad${ratifica ? '; el finiquito se ratificará ante el ministro de fe' : ''}.`}
    En caso de estimarlo necesario, podrá formular reserva de derechos en el finiquito (artículo 177 del Código del Trabajo).</p>
    <div class="fq-bloque">
    <p>Saluda atentamente a usted,</p>
    <div style="width:280px;margin-top:56px;" class="fq-firma">${_escFin(d.empresa)}<br>RUT ${_escFin(d.rutEmp)}<br>p.p. ${_escFin(d.repr)}</div>
    <div style="margin-top:40px;border-top:1px dashed #94a3b8;padding-top:12px;">
      <p>Recibí copia de la presente citación el ____ / ____ / ________.</p>
      <div style="width:280px;margin-top:46px;" class="fq-firma">${_escFin(d.nombre)}<br>RUT ${_escFin(d.rut)}<br><strong>FIRMA DEL TRABAJADOR(A)</strong></div>
    </div>
    </div>
  </div>`;
}

function _abrirDocumentoFin(titulo, html, imprimir){
  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
    <title>${_escFin(titulo)}</title></head><body style="margin:24px;">
    ${html}
    ${imprimir ? '<script>setTimeout(()=>window.print(),700);<\/script>' : ''}
  </body></html>`);
  win.document.close();
}

function _mostrarModalFiniquito(fin, guardado){
  _abrirDocumentoFin(`Finiquito ${fin.nombre}`, _generarHTMLFiniquito(fin), guardado);
}

function imprimirFiniquito(folio){
  const fin = finiquitos_guardados.find(f => f.folio === folio);
  if(!fin){ toast('⚠️ Finiquito no encontrado', 'error'); return; }
  _mostrarModalFiniquito(fin, true);
}

function imprimirCartaAviso(folio){
  const fin = finiquitos_guardados.find(f => f.folio === folio);
  if(!fin){ toast('⚠️ Finiquito no encontrado', 'error'); return; }
  _abrirDocumentoFin(`Carta de aviso ${fin.nombre}`, _generarHTMLCartaAviso(fin), true);
}

function imprimirActaMutuoAcuerdo(folio){
  const fin = finiquitos_guardados.find(f => f.folio === folio);
  if(!fin){ toast('⚠️ Finiquito no encontrado', 'error'); return; }
  _abrirDocumentoFin(`Mutuo acuerdo ${fin.nombre}`, _generarHTMLActaMutuoAcuerdo(fin), true);
}
function imprimirCitacionFiniquito(folio){
  const fin = finiquitos_guardados.find(f => f.folio === folio);
  if(!fin){ toast('⚠️ Finiquito no encontrado', 'error'); return; }
  if(!fin.firma){ toast('⚠️ Este finiquito no tiene lugar ni fecha de firma: vuelve a generarlo', 'error'); return; }
  _abrirDocumentoFin(`Citación ${fin.nombre}`, _generarHTMLCitacionFiniquito(fin), true);
}

function imprimirCartaRenuncia(folio){
  const fin = finiquitos_guardados.find(f => f.folio === folio);
  if(!fin){ toast('⚠️ Finiquito no encontrado', 'error'); return; }
  _abrirDocumentoFin(`Carta de renuncia ${fin.nombre}`, _generarHTMLCartaRenuncia(fin), true);
}

/* ════════════════════════════════════════════════════════════════════
   ✅ dic 2026 — FINIQUITAR VARIOS (fin de temporada)
   Para la causal vencimiento del plazo (Art. 159 N°4): los contratos que
   terminan el mismo día se finiquitan de una vez, con los mismos datos de
   firma. Cada finiquito se calcula y guarda igual que el individual.
   ════════════════════════════════════════════════════════════════════ */
let _fvFecha = '', _fvFilas = [];
function _fvFechas(){
  const { por, pronto } = _finPendientes();
  const m = {};
  [...por.filter(x => x.motivo === 'vencido'), ...pronto].filter(x => x.causal === 'vencimiento_plazo' && x.fecha).forEach(x => { (m[x.fecha] = m[x.fecha] || []).push(x); });
  return Object.entries(m).sort((a, b) => a[0].localeCompare(b[0])).map(([fecha, lista]) => ({ fecha, lista }));
}
function abrirFiniquitarVarios(fecha){
  const fechas = _fvFechas();
  if(!fechas.length){ toast('No hay contratos a plazo que venzan en los próximos 30 días o vencidos sin finiquito', 'exito'); return; }
  _fvFecha = fechas.some(x => x.fecha === fecha) ? fecha : fechas[0].fecha;
  const primero = fechas.find(x => x.fecha === _fvFecha).lista[0];
  const lug = (Datos.leer(LOCAL_FIN_LUGARES, {}) || {})[primero?.t?.empresa_propia_id || ''] || {};
  const formas = document.getElementById('fin-forma-pago')?.innerHTML || '<option value="transferencia">Transferencia electrónica</option>';
  document.getElementById('fv-cuerpo').innerHTML = `
    <div class="form-grid" style="align-items:end;">
      <div class="form-group" style="margin:0;"><label>Fecha de término</label>
        <select id="fv-fecha" onchange="_fvFecha=this.value; _fvRenderFilas()">${fechas.map(x => `<option value="${x.fecha}" ${x.fecha === _fvFecha ? 'selected' : ''}>${fmtFecha(x.fecha)} (${x.lista.length})</option>`).join('')}</select></div>
      <div class="form-group" style="margin:0;"><label>Forma de pago</label><select id="fv-forma-pago">${formas}</select></div>
    </div>
    <div id="fv-filas" style="margin-top:12px;"></div>
    <div style="margin-top:12px;font-weight:700;">Firma del finiquito (la misma para todos)</div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:4px;">
      <div><div style="font-size:13px;color:var(--texto3);">Modalidad</div><select id="fv-firma-modalidad" onchange="_fvModalidad()"><option value="presencial">Presencial</option><option value="electronica">Electrónica (portal de la DT)</option></select></div>
      <div><div style="font-size:13px;color:var(--texto3);">Fecha</div><input type="date" id="fv-firma-fecha" onchange="_fvAvisoFecha()"><div id="fv-firma-aviso" style="font-size:13px;color:var(--t-aviso);margin-top:3px;"></div></div>
      <div class="fv-pres"><div style="font-size:13px;color:var(--texto3);">Hora</div><input type="time" id="fv-firma-hora"></div>
      <div class="fv-pres"><div style="font-size:13px;color:var(--texto3);">Lugar</div><input type="text" id="fv-firma-lugar" value="${_finEsc(lug.lugar || '')}" placeholder="Ej.: Notaría de Linares"></div>
      <div class="fv-pres"><div style="font-size:13px;color:var(--texto3);">Dirección</div><input type="text" id="fv-firma-direccion" value="${_finEsc(lug.direccion || '')}"></div>
      <div class="fv-pres"><div style="font-size:13px;color:var(--texto3);">Comuna</div><input type="text" id="fv-firma-comuna" value="${_finEsc(lug.comuna || '')}"></div>
    </div>
    <label style="display:flex;align-items:center;gap:6px;font-weight:600;margin-top:10px;"><input type="checkbox" id="fv-grat" style="width:auto;" onchange="_fvRenderFilas()"> Pagar gratificación proporcional (Art. 52)</label>
    <label style="display:flex;align-items:center;gap:6px;font-weight:600;margin-top:6px;"><input type="checkbox" id="fv-alimentos-consultado" style="width:auto;"> Consulté el Registro Nacional de Deudores de Pensiones de Alimentos para todos (Ley 21.389)</label>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
      <button class="btn btn-secondary" onclick="cerrarFiniquitarVarios()">Cancelar</button>
      <button class="btn btn-primary" id="fv-generar" onclick="generarFiniquitosVarios()"><i class="ti ti-file-check"></i> Generar finiquitos</button></div>`;
  if(lug.modalidad){ const m = document.getElementById('fv-firma-modalidad'); if(m) m.value = lug.modalidad; }
  _fvModalidad();
  _fvRenderFilas();
  document.getElementById('modal-fin-varios').style.display = 'flex';
}
function cerrarFiniquitarVarios(){ const m = document.getElementById('modal-fin-varios'); if(m) m.style.display = 'none'; }
function _fvModalidad(){ const pres = (document.getElementById('fv-firma-modalidad')?.value || 'presencial') === 'presencial'; document.querySelectorAll('.fv-pres').forEach(el => el.style.display = pres ? '' : 'none'); }
function _fvAvisoFecha(){
  const el = document.getElementById('fv-firma-aviso'); if(!el) return;
  const f = document.getElementById('fv-firma-fecha')?.value || '';
  const d = _finFirmaDiaInhabil(f);
  const plazoMin = _fvFilas.filter(x => x.marcado && x.fin && !x.fin.error).map(x => x.fin.plazo_pago).sort()[0];
  el.textContent = d ? `⚠️ El ${fmtFecha(f)} es ${d}: elige un día hábil.` : (f && plazoMin && f > plazoMin ? `⚠️ Queda fuera del plazo de pago (${fmtFecha(plazoMin)}, Art. 177).` : '');
}
function _fvRenderFilas(){
  const g = _fvFechas().find(x => x.fecha === _fvFecha);
  const grat = !!document.getElementById('fv-grat')?.checked;
  const previos = {}; _fvFilas.forEach(x => { previos[x.rut] = { marcado: x.marcado, alimentos: x.alimentos }; });
  _fvFilas = (g ? g.lista : []).map(x => {
    const rut = x.t.rut;
    let fin;
    try{ fin = calcularFiniquito(rut, _fvFecha, 'vencimiento_plazo', '', { pagar_gratificacion: grat, alimentos: previos[rut]?.alimentos || '' }); }catch(e){ fin = { error: e.message }; }
    const avisos = [];
    if(!fin.error){
      const vc = _finValidarCorte(rut, 'vencimiento_plazo', _fvFecha);
      if(vc.error) fin = { error: vc.error };
      else if(vc.aviso) avisos.push(vc.aviso);
      if(!fin.error && _finRequiereRatif({ fecha_ingreso: fin.fecha_ingreso, fecha_termino: _fvFecha })) avisos.push('Requiere ratificación (más de 30 días)');
      if(!fin.error && fin.saldo_descuentos_no_cubierto > 0) avisos.push(`Descuentos sin cubrir: ${_fmtMFin(fin.saldo_descuentos_no_cubierto)}`);
    }
    return { rut, t: x.t, fin, avisos, marcado: fin.error ? false : (previos[rut]?.marcado ?? true), alimentos: previos[rut]?.alimentos || '' };
  });
  const el = document.getElementById('fv-filas'); if(!el) return;
  const desc = f => +f.descuentos_aplicados || 0;
  el.innerHTML = `<div class="tabla-wrap"><table class="tabla tabla-trab"><thead><tr><th style="width:34px;"></th><th>Trabajador</th><th style="text-align:right;">Días</th><th style="text-align:right;">Feriado prop.</th><th style="text-align:right;">Descuentos</th><th style="text-align:right;">Retención alimentos</th><th style="text-align:right;">Total</th><th>Avisos</th></tr></thead><tbody>
    ${_fvFilas.map((x, i) => x.fin.error
      ? `<tr><td></td>${_bonCeldaTrab(x.rut)}<td colspan="6" style="color:var(--t-peligro);font-size:13.5px;">No se puede finiquitar aquí: ${_finEsc(x.fin.error)}</td></tr>`
      : `<tr><td><input type="checkbox" ${x.marcado ? 'checked' : ''} onchange="_fvFilas[${i}].marcado=this.checked; _fvResumen(); _fvAvisoFecha()" style="width:16px;height:16px;"></td>${_bonCeldaTrab(x.rut)}
        <td style="text-align:right;font-size:13.5px;">${x.fin.duracion_dias ?? '—'}</td>
        <td style="text-align:right;font-size:13.5px;">${x.fin.feriado_incluido ? '<span class="tf-rut">Incluido (≤ 30 días)</span>' : _fmtMFin(x.fin.monto_vacaciones || 0)}</td>
        <td style="text-align:right;font-size:13.5px;">${desc(x.fin) ? '−' + _fmtMFin(desc(x.fin)) : '—'}</td>
        <td style="text-align:right;"><input type="text" inputmode="numeric" value="${x.alimentos}" placeholder="0" style="width:90px;text-align:right;" onchange="_fvFilas[${i}].alimentos=this.value.replace(/\\D/g,''); _fvRenderFilas()"></td>
        <td style="text-align:right;font-weight:700;">${_fmtMFin(x.fin.total_a_pagar || 0)}</td>
        <td class="wrap-ok" style="font-size:12.5px;color:var(--t-aviso);">${x.avisos.map(_finEsc).join('<br>') || '<span style="color:var(--t-ok);">OK</span>'}</td></tr>`).join('')}
    </tbody></table></div><div id="fv-resumen" style="text-align:right;font-size:14px;margin-top:6px;"></div>`;
  // fecha de firma propuesta: el plazo más cercano (si está vacía)
  const ff = document.getElementById('fv-firma-fecha');
  if(ff && !ff.value){ const p = _fvFilas.filter(x => !x.fin.error).map(x => x.fin.plazo_pago).sort()[0]; if(p) ff.value = p; }
  _fvResumen(); _fvAvisoFecha();
}
function _fvResumen(){
  const sel = _fvFilas.filter(x => x.marcado && !x.fin.error);
  const el = document.getElementById('fv-resumen');
  if(el) el.innerHTML = `${sel.length} de ${_fvFilas.length} seleccionados · Total a pagar <b>${_fmtMFin(sel.reduce((s, x) => s + (x.fin.total_a_pagar || 0), 0))}</b>`;
  const b = document.getElementById('fv-generar');
  if(b) b.innerHTML = `<i class="ti ti-file-check"></i> Generar ${sel.length === 1 ? '1 finiquito' : sel.length + ' finiquitos'}`;
}
function generarFiniquitosVarios(){
  const sel = _fvFilas.filter(x => x.marcado && !x.fin.error);
  if(!sel.length){ toast('⚠️ Marca al menos un trabajador', 'error'); return; }
  const v = id => (document.getElementById(id)?.value || '').trim();
  const firma = { modalidad: v('fv-firma-modalidad') || 'presencial', fecha: v('fv-firma-fecha'), hora: v('fv-firma-hora'), lugar: v('fv-firma-lugar'), direccion: v('fv-firma-direccion'), comuna: v('fv-firma-comuna') };
  if(!firma.fecha){ toast('⚠️ Indica la fecha de firma', 'error'); return; }
  if(firma.fecha < _fvFecha){ toast('⚠️ La fecha de firma no puede ser anterior al término', 'error'); return; }
  const inh = _finFirmaDiaInhabil(firma.fecha);
  if(inh){ toast(`⚠️ La fecha de firma (${fmtFecha(firma.fecha)}) es ${inh}: elige un día hábil`, 'error'); return; }
  if(firma.modalidad === 'presencial' && (!firma.lugar || !firma.direccion || !firma.comuna || !firma.hora)){ toast('⚠️ Completa el lugar, la dirección, la comuna y la hora de firma', 'error'); return; }
  const forma_pago = v('fv-forma-pago');
  const pagar_gratificacion = !!document.getElementById('fv-grat')?.checked;
  const alimentos_consultado = !!document.getElementById('fv-alimentos-consultado')?.checked;
  const listos = [], omitidos = [], avisos = [];
  sel.forEach(x => {
    const nom = (x.t.nombre || x.rut).split(' ').slice(0, 2).join(' ');
    const f = { rut: x.rut, fecha: _fvFecha, causal: 'vencimiento_plazo', fechaAviso: '', hechos: '', letra: '', afc_cuenta: '', alimentos: x.alimentos || '', alimentos_consultado, forma_pago, pagar_gratificacion, firma: { ...firma } };
    const fin = calcularFiniquito(x.rut, _fvFecha, 'vencimiento_plazo', '', f);
    if(fin.error){ omitidos.push(`${nom} (${fin.error})`); return; }
    const inicioCto = (fin.fecha_ingreso || '').slice(0, 10);
    const previo = finiquitos_guardados.find(y => y.rut === x.rut && (y.fecha_termino || '') >= inicioCto);
    if(previo && previo.estado === 'ratificado'){ omitidos.push(`${nom} (ya tiene un finiquito firmado)`); return; }
    if(firma.fecha > fin.plazo_pago) avisos.push(`${nom}: la firma (${fmtFecha(firma.fecha)}) queda fuera del plazo de pago (${fmtFecha(fin.plazo_pago)}, Art. 177).`);
    if(fin.alimentos_no_cubierto > 0) avisos.push(`${nom}: la retención de alimentos supera lo que hay para pagar.`);
    listos.push({ f, fin, previo });
  });
  if(!alimentos_consultado) avisos.unshift('No marcaste que consultaste el Registro Nacional de Deudores de Pensiones de Alimentos (Ley 21.389).');
  if(!listos.length){ toast('⚠️ No se generó ningún finiquito: ' + omitidos.join(' · '), 'error'); return; }
  if(typeof _bloqueaPorMesCerrado === 'function' && listos.some(x => _bloqueaPorMesCerrado(x.f.rut, x.f.fecha))) return;
  if(avisos.length && !confirm('⚠️ Revisa antes de generar:\n\n• ' + avisos.join('\n• ') + `\n\n¿Generar ${listos.length} finiquito${listos.length === 1 ? '' : 's'} igual?`)) return;
  const hechos = listos.map(x => _persistirFiniquito(x.fin, x.f, x.previo, null));
  cerrarFiniquitarVarios();
  renderListaFiniquitos();
  toast(`✅ ${hechos.length} finiquito${hechos.length === 1 ? ' generado' : 's generados'} (término ${fmtFecha(_fvFecha)})` + (omitidos.length ? ` · No se generó a: ${omitidos.join(' · ')}` : ''), omitidos.length ? 'error' : 'exito');
  const sinLiq = hechos.filter(f => !f.liquidacion_ultimo_mes).length;
  if(sinLiq) toast(`⚠️ Falta generar la liquidación de ${getNombreMes(_fvFecha.slice(0, 7))} de ${sinLiq} trabajador${sinLiq === 1 ? '' : 'es'} (paga hasta el término)`, 'error');
  const salto = '<div style="page-break-after:always;"></div>';
  _abrirDocumentoFin(`Finiquitos ${fmtFecha(_fvFecha)}`, hechos.map(f => _generarHTMLFiniquito(f) + (CAUSALES_FINIQUITO[f.causal]?.carta ? salto + _generarHTMLCartaAviso(f) : '')).join(salto), true);
}

/* ════════════════════════════════════════════════════════════════════
   ✅ dic 2026 — MARCAR FIRMADO / RATIFICADO con la fecha real
   ════════════════════════════════════════════════════════════════════ */
let _finSelFirmar = new Set();
let _ffFolios = [];
function _finToggleSel(folio, on){ if(on) _finSelFirmar.add(folio); else _finSelFirmar.delete(folio); _finActualizarBotonFirmar(); }
function _finSelTodos(on){
  _finSelFirmar = new Set(on ? finiquitos_guardados.filter(f => f.estado !== 'ratificado').map(f => f.folio) : []);
  renderListaFiniquitos();
}
function _finActualizarBotonFirmar(){
  const b = document.getElementById('fin-btn-firmar-varios');
  if(b){ b.style.display = _finSelFirmar.size ? '' : 'none'; b.innerHTML = `<i class="ti ti-checks"></i> Marcar firmados (${_finSelFirmar.size})`; }
}
function marcarFiniquitoRatificado(folio){ abrirMarcarFirmados([folio]); }
function abrirMarcarFirmados(folios){
  const lista = folios.map(fo => finiquitos_guardados.find(x => x.folio === fo)).filter(f => f && f.estado !== 'ratificado');
  if(!lista.length){ toast('⚠️ Selecciona finiquitos por firmar', 'error'); return; }
  _ffFolios = lista.map(f => f.folio);
  const algunoRatif = lista.some(f => _finRequiereRatif(f));
  const todosRatif = lista.every(f => _finRequiereRatif(f));
  const minF = lista.map(f => f.fecha_termino).sort().pop();
  document.getElementById('ff-titulo').textContent = lista.length === 1
    ? (todosRatif ? `Marcar ratificado — ${lista[0].nombre}` : `Marcar firmado — ${lista[0].nombre}`)
    : `Marcar firmados (${lista.length})`;
  document.getElementById('ff-cuerpo').innerHTML = `
    ${lista.length > 1 ? `<div style="font-size:13.5px;max-height:130px;overflow:auto;margin-bottom:8px;">${lista.map(f => `${_finEsc(f.nombre)} · ${fmtFecha(f.fecha_termino)}${_finRequiereRatif(f) ? ' · <i>ratificación</i>' : ''}`).join('<br>')}</div>` : ''}
    <div class="form-group"><label>Fecha en que se ${todosRatif ? 'ratificó' : algunoRatif ? 'firmó / ratificó' : 'firmó'} *</label>
      <input type="date" id="ff-fecha" value="${hoyISO()}" max="${hoyISO()}" min="${minF}"></div>
    ${algunoRatif ? `<div class="form-group"><label>Ante quién se ratificó (opcional)</label>
      <select id="ff-ante"><option value="">—</option><option value="notaria">Notaría</option><option value="inspeccion">Inspección del Trabajo</option><option value="otro">Otro ministro de fe</option></select></div>` : ''}
    <div class="tf-rut">Esta fecha queda en el finiquito y en su documento. El trabajador pasa a inactivo.</div>
    <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="document.getElementById('modal-fin-firmado').style.display='none'">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarMarcarFirmados()"><i class="ti ti-check"></i> Confirmar</button></div>`;
  document.getElementById('modal-fin-firmado').style.display = 'flex';
}
function guardarMarcarFirmados(){
  const fecha = document.getElementById('ff-fecha')?.value || '';
  const ante = document.getElementById('ff-ante')?.value || '';
  if(!fecha){ toast('⚠️ Indica la fecha', 'error'); return; }
  if(fecha > hoyISO()){ toast('⚠️ La fecha no puede ser futura', 'error'); return; }
  const lista = _ffFolios.map(fo => finiquitos_guardados.find(x => x.folio === fo)).filter(Boolean);
  const antes = lista.find(f => fecha < (f.fecha_termino || ''));
  if(antes){ toast(`⚠️ La fecha no puede ser anterior al término de ${antes.nombre} (${fmtFecha(antes.fecha_termino)})`, 'error'); return; }
  lista.forEach(f => {
    f.estado = 'ratificado'; // ratificado = cerrado (firmado, si no requiere ratificación)
    f.fecha_ratificacion = fecha;
    if(ante && _finRequiereRatif(f)) f.ratificado_ante = ante;
    if(f.firma){ if(!f.firma.fecha_programada) f.firma.fecha_programada = f.firma.fecha; f.firma.fecha = fecha; }
    // Al cerrar el finiquito el trabajador queda inactivo (permite detectar reingresos)
    const t = trabajadores.find(x => x.rut === f.rut);
    if(t) t.estado = 'inactivo';
    _finSelFirmar.delete(f.folio);
  });
  guardarFiniquitos(); guardarLocal();
  document.getElementById('modal-fin-firmado').style.display = 'none';
  renderListaFiniquitos();
  toast(lista.length === 1 ? `✅ Finiquito de ${lista[0].nombre} marcado ${_finRequiereRatif(lista[0]) ? 'ratificado' : 'firmado'} el ${fmtFecha(fecha)}` : `✅ ${lista.length} finiquitos marcados firmados el ${fmtFecha(fecha)}`, 'exito');
}
