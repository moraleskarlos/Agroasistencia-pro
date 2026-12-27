/* ════════════════════════════════════════════════════════
   DESCUENTOS — rediseño dic 2026 (opción B)
   Art. 58 del Código del Trabajo:
   · Obligatorios: Caja de Compensación (crédito social) y retención
     judicial (pensión de alimentos). Se repiten todos los meses hasta
     el término del contrato.
   · Pactados por escrito, tope 15% de la remuneración bruta del mes:
     préstamo del empleador, pérdida o daño de herramientas (solo con
     autorización escrita para ese caso; nunca EPP), casino o
     alimentación adicional y "Otro". Se imprime el Acuerdo de descuento.
   · Anticipo: sueldo pagado por adelantado. Se imprime el Comprobante.
   · Tope global (inc. 4°): los descuentos no pueden superar el 45% de
     la remuneración (aviso; no cuenta el crédito social de la Caja).
   · Prohibidos: arriendo, luz, agua, uso de herramientas, medicinas,
     atención médica, otras prestaciones en especie y multas que no
     estén en el Reglamento Interno.
   ════════════════════════════════════════════════════════ */

const _DES_TIPOS = [
  ['anticipo', 'Anticipo de sueldo'], ['prestamo', 'Préstamo del empleador'],
  ['caja_compensacion', 'Crédito social Caja de Compensación'], ['retencion_judicial', 'Retención judicial (pensión de alimentos)'],
  ['herramientas', 'Pérdida o daño de herramientas'], ['casino', 'Casino o alimentación adicional'], ['otro', 'Otro'],
];
const TIPOS_DESCUENTO_TOPE_15 = ['prestamo', 'herramientas', 'casino', 'otro'];
const _DES_MENSUALES = ['caja_compensacion', 'retencion_judicial'];
const _DES_CON_MEDIO = ['anticipo', 'prestamo'];
const _DES_MEDIOS = [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia bancaria'], ['deposito', 'Depósito bancario'], ['cheque', 'Cheque o vale vista']];
let _desFiltro = '';        // '' | 'anticipo' | 'prest'
let _desAbierto = null;     // grupo_id con "Ver cuotas" abierto
let _desSel = new Set();    // RUTs marcados en la ventana

function _labelDescuento(tipo){
  return ({ anticipo: 'Anticipo', prestamo: 'Préstamo', caja_compensacion: 'Caja de Compensación', cuota_sindical: 'Cuota sindical',
    retencion_judicial: 'Retención judicial', herramientas: 'Pérdida o daño de herramientas', casino: 'Casino o alimentación', otro: 'Otro' })[tipo] || tipo;
}
function _badgeDescuento(tipo){
  const cls = { caja_compensacion: 'badge-amarillo', retencion_judicial: 'badge-amarillo', otro: 'badge-gris', casino: 'badge-gris' }[tipo] || 'badge-rojo';
  return `<span class="badge ${cls}">${_labelDescuento(tipo)}</span>`;
}

/* ── Mes, filtros y tarjetas ───────────────────────────── */
function _desPeriodo(){
  const el = document.getElementById('des-mes');
  if(el && !el.value) el.value = _mesActual();
  return el?.value || _mesActual();
}
function moverMesDescuentos(n){
  const el = document.getElementById('des-mes');
  el.value = _sumarMeses(_desPeriodo(), n);
  _desAbierto = null;
  _renderDescuentosTodo();
}
function _renderDescuentosTodo(){
  const [y, m] = _desPeriodo().split('-').map(Number);
  const lbl = document.getElementById('des-mes-label'); if(lbl) lbl.textContent = `${_AUS_MESES[m - 1]} ${y}`;
  const selE = document.getElementById('des-empresa');
  if(selE && selE.options.length <= 1) selE.innerHTML = '<option value="">Todas</option>' + (empresas_propias || []).map(e => `<option value="${e.id}">${e.nombre || e.razon_social}</option>`).join('');
  const selT = document.getElementById('des-tipo');
  if(selT && selT.options.length <= 1) selT.innerHTML = '<option value="">Todos</option>' + _DES_TIPOS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  renderDescuentos();
  _renderKPIsDescuentos();
}
function limpiarFiltrosDescuentos(){
  ['des-buscar', 'des-empresa', 'des-tipo'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  _desFiltro = ''; _desAbierto = null;
  _renderDescuentosTodo();
}
function _desTarjeta(k){ _desFiltro = _desFiltro === k ? '' : k; _renderDescuentosTodo(); }
function _desPasa(rut){
  const t = trabajadores.find(x => x.rut === rut);
  const emp = document.getElementById('des-empresa')?.value || '';
  if(emp && t?.empresa_propia_id !== emp) return false;
  const q = _normBusqTrab(document.getElementById('des-buscar')?.value || '');
  if(!q) return true;
  const qRut = q.replace(/[.\-\s]/g, '');
  return _normBusqTrab(t?.nombre || '').includes(q) || (/^[0-9k]+$/.test(qRut) && String(rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
}
function _desSerie(d){ return d.grupo_id ? descuentos.filter(x => x.grupo_id === d.grupo_id).sort((a, b) => (a.numero_cuota || 1) - (b.numero_cuota || 1)) : [d]; }
function _desCerrado(d){ return typeof esMesCerrado === 'function' && esMesCerrado(d.periodo, _empresaDelPeriodo(d.trabajador_rut, d.periodo)); }
/* Saldo después de la cuota de este mes (la última cuota absorbe el redondeo) */
function _desSaldo(d){
  if(d.hasta_termino) return null;
  const pagado = _desSerie(d).filter(x => (x.numero_cuota || 1) <= (d.numero_cuota || 1)).reduce((s, x) => s + (parseFloat(x.monto) || 0), 0);
  return Math.max(0, Math.round((parseFloat(d.monto_total) || 0) - pagado));
}
/* Préstamos con cuotas sin cobrar desde el mes en pantalla */
function _desPrestamosPendientes(){
  const p = _desPeriodo(), grupos = new Map();
  descuentos.filter(d => d.tipo === 'prestamo' && d.periodo >= p && !_desCerrado(d) && _desPasa(d.trabajador_rut)).forEach(d => {
    const k = d.grupo_id || d.id;
    grupos.set(k, (grupos.get(k) || 0) + (parseFloat(d.monto) || 0));
  });
  return grupos;
}

function _renderKPIsDescuentos(){
  const wrap = document.getElementById('descuentos-kpis-wrap');
  if(!wrap) return;
  const lista = descuentos.filter(d => d.periodo === _desPeriodo() && _desPasa(d.trabajador_rut));
  const total = lista.reduce((s, d) => s + (parseFloat(d.monto) || 0), 0);
  const ant = lista.filter(d => d.tipo === 'anticipo').reduce((s, d) => s + (parseFloat(d.monto) || 0), 0);
  const pend = _desPrestamosPendientes();
  const saldo = [...pend.values()].reduce((s, v) => s + v, 0);
  const fijo = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></div>`;
  const filtro = (k, l, v, sub, c) => `<button type="button" class="kpi kpi-filtro${_desFiltro === k ? ' on' : ''}" onclick="_desTarjeta('${k}')" title="${_desFiltro === k ? 'Quitar filtro' : 'Ver solo estos'}"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></button>`;
  wrap.innerHTML = fijo('Descuentos del mes', _fmtPesos(total), `${lista.length} registro${lista.length === 1 ? '' : 's'}`, 'var(--t-peligro)')
    + fijo('Trabajadores', new Set(lista.map(d => d.trabajador_rut)).size, 'con descuento', 'var(--t-acento)')
    + filtro('anticipo', 'Anticipos', _fmtPesos(ant), 'del mes', 'var(--t-acento)')
    + filtro('prest', 'Préstamos con cuotas pendientes', pend.size, `saldo ${_fmtPesos(saldo)}`, 'var(--t-aviso)');
}

function renderDescuentos(){
  const tbody = document.getElementById('tbody-descuentos');
  if(!tbody) return;
  const p = _desPeriodo();
  const tipo = document.getElementById('des-tipo')?.value || '';
  let lista = descuentos.filter(d => d.periodo === p && _desPasa(d.trabajador_rut));
  if(tipo) lista = lista.filter(d => d.tipo === tipo);
  if(_desFiltro === 'anticipo') lista = lista.filter(d => d.tipo === 'anticipo');
  if(_desFiltro === 'prest'){ const g = _desPrestamosPendientes(); lista = lista.filter(d => g.has(d.grupo_id || d.id)); }
  const aviso = document.getElementById('des-aviso-tarjeta');
  if(aviso){
    const nom = { anticipo: 'Anticipos', prest: 'Préstamos con cuotas pendientes' }[_desFiltro];
    aviso.style.display = nom ? 'flex' : 'none';
    aviso.innerHTML = nom ? `<span>Mostrando solo: <strong>${nom}</strong></span><button type="button" class="ce-limpiar" onclick="_desTarjeta('${_desFiltro}')">Ver todos</button>` : '';
  }
  lista.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || _nombreTrab(a.trabajador_rut).localeCompare(_nombreTrab(b.trabajador_rut)));
  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--texto3);">Sin descuentos para los filtros en este mes</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(d => {
    const serie = _desSerie(d);
    const saldo = _desSaldo(d);
    const abierto = _desAbierto && _desAbierto === d.grupo_id;
    const cuota = d.hasta_termino ? 'mensual' : ((d.cuotas_total || 1) > 1 ? `${d.numero_cuota || 1}/${d.cuotas_total}` : '—');
    const doc = d.tipo === 'anticipo' ? `<button class="btn btn-secondary btn-sm" onclick="imprimirComprobanteAnticipo(['${d.grupo_id || d.id}'])"><i class="ti ti-printer"></i> Comprobante</button>`
      : (TIPOS_DESCUENTO_TOPE_15.includes(d.tipo) ? `<button class="btn btn-secondary btn-sm" onclick="imprimirAcuerdoDescuento('${d.grupo_id || d.id}')"><i class="ti ti-printer"></i> Acuerdo</button>` : '');
    const ver = serie.length > 1 ? `<button class="btn btn-secondary btn-sm" onclick="toggleCuotasDescuento('${d.grupo_id}')"><i class="ti ti-chevron-${abierto ? 'up' : 'down'}"></i> ${abierto ? 'Cerrar' : 'Ver cuotas'}</button>` : '';
    const borrar = `<button class="btn btn-danger btn-sm" onclick="eliminarDescuento('${d.id}')" title="Eliminar solo esta cuota"><i class="ti ti-trash"></i></button>`
      + (serie.length > 1 ? ` <button class="btn btn-danger btn-sm" onclick="eliminarSerieDescuento('${d.grupo_id}')" title="Eliminar todas las cuotas de meses no cerrados"><i class="ti ti-trash-x"></i></button>` : '');
    const motivo = (d.tipo === 'otro' || d.tipo === 'casino') && d.observacion ? `<div class="tf-rut">${d.observacion}</div>` : (d.detalle?.herramienta ? `<div class="tf-rut">${d.detalle.herramienta}</div>` : '');
    return `<tr>
      ${_bonCeldaTrab(d.trabajador_rut)}
      <td>${_badgeDescuento(d.tipo)}${motivo}</td>
      <td style="font-size:13.5px;">${d.fecha ? _fmtFecha(d.fecha) : '—'}</td>
      <td style="font-size:14.5px;font-weight:600;text-align:right;color:var(--t-peligro);">${_fmtPesos(d.monto)}</td>
      <td style="font-size:13.5px;text-align:center;">${cuota}</td>
      <td style="font-size:14.5px;text-align:right;">${saldo === null ? '—' : _fmtPesos(saldo)}</td>
      <td style="white-space:nowrap;text-align:right;">${doc} ${ver} ${borrar}</td>
    </tr>${abierto ? `<tr><td colspan="7" style="padding:0;background:var(--gris-bg);"><div style="padding:10px 18px;">${_htmlCuotasDescuento(serie)}</div></td></tr>` : ''}`;
  }).join('');
}
function toggleCuotasDescuento(g){ _desAbierto = _desAbierto === g ? null : g; renderDescuentos(); }
function _htmlCuotasDescuento(serie){
  const c = _getContratoVigente(serie[0].trabajador_rut, serie[0].periodo);
  const mesTerm = c?.fecha_termino ? c.fecha_termino.slice(0, 7) : null;
  return `<div class="des-cuotas">${serie.map(x => {
    const estado = _desCerrado(x) ? '<span style="color:var(--t-ok);">Cobrada (mes cerrado)</span>'
      : (mesTerm && x.periodo > mesTerm ? `<span style="color:var(--t-aviso);">Pendiente · se descuenta en el finiquito (contrato termina ${_fmtFecha(c.fecha_termino)})</span>`
      : `<span style="color:var(--texto2);">Pendiente</span>`);
    const [y, m] = x.periodo.split('-').map(Number);
    return `<span>${x.hasta_termino ? 'mes' : `${x.numero_cuota || 1}/${x.cuotas_total || 1}`}</span><span>${_AUS_MESES[m - 1]} ${y}</span><span>${_fmtPesos(x.monto)}</span>${estado}`;
  }).join('')}</div>`;
}

/* ── Ventana de registro ───────────────────────────────── */
function _desFechaPropuesta(){
  const p = _desPeriodo(), hoy = hoyISO();
  return hoy.slice(0, 7) === p ? hoy : `${p}-01`;
}
function abrirModalDescuento(ruts){
  _desSel = new Set(ruts || []);
  if(typeof _selEnfoque !== 'undefined') _selEnfoque['des-m'] = !!(ruts && ruts.length);
  document.getElementById('bon-modal-titulo').textContent = 'Registrar descuento';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div class="f-group"><label class="form-label">Trabajador * <span class="tf-rut" style="display:inline;" id="des-m-cuenta"></span></label>
      <div class="tf-buscar" style="margin:0;"><i class="ti ti-search"></i><input class="f-input" id="des-m-buscar" placeholder="Busca por nombre o RUT…" autocomplete="off" oninput="_desModalLista()"></div>
      <div style="display:flex;gap:8px;margin:6px 0;" id="des-m-marcar">
        <button type="button" class="ce-limpiar" onclick="_desModalMarcar(true)">Marcar los de la lista</button>
        <button type="button" class="ce-limpiar" onclick="_desModalMarcar(false)">Quitar todos</button></div>
      <div id="des-m-lista" class="bon-m-lista"></div></div>
    <div class="form-grid" style="margin-top:10px;">
      <div class="f-group"><label class="form-label">Tipo *</label>
        <select class="f-input" id="des-m-tipo" onchange="_desModalCampos()"><option value="">— Seleccionar —</option>
          ${_DES_TIPOS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      <div class="f-group"><label class="form-label" id="des-m-monto-lbl">Monto total ($) *</label>
        <input class="f-input" type="number" id="des-m-monto" min="1" placeholder="0"></div>
      <div class="f-group"><label class="form-label">Fecha *</label>
        <input class="f-input" type="date" id="des-m-fecha" value="${_desFechaPropuesta()}" onchange="_desModalMeses()"></div>
      <div class="f-group"><label class="form-label">Se descuenta en *</label>
        <select class="f-input" id="des-m-mes"></select></div>
      <div class="f-group" id="des-m-cuotas-wrap"><label class="form-label">N° de cuotas</label>
        <input class="f-input" type="number" id="des-m-cuotas" min="1" step="1" value="1"></div>
      <div class="f-group" id="des-m-medio-wrap" style="display:none;"><label class="form-label">Medio de pago</label>
        <select class="f-input" id="des-m-medio">${_DES_MEDIOS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
    </div>
    <label class="bon-m-check" id="des-m-mensual-wrap" style="display:none;"><input type="checkbox" id="des-m-mensual" checked> Todos los meses hasta el término del contrato</label>
    <div id="des-m-herr" class="form-grid" style="display:none;margin-top:8px;">
      <div class="f-group"><label class="form-label">Herramienta *</label><input class="f-input" id="des-m-herr-desc" maxlength="120" placeholder="Ej: tijera de poda Felco N°2"></div>
      <div class="f-group"><label class="form-label">Qué pasó *</label><select class="f-input" id="des-m-herr-hecho"><option value="extravio">Se extravió</option><option value="dano">Se dañó</option></select></div>
      <div class="f-group"><label class="form-label">Fecha del hecho *</label><input class="f-input" type="date" id="des-m-herr-fecha"></div>
      <div class="f-group"><label class="form-label">Fecha de entrega</label><input class="f-input" type="date" id="des-m-herr-entrega"></div>
    </div>
    <div class="f-group" style="margin-top:10px;"><label class="form-label" id="des-m-obs-lbl">Observación</label>
      <input class="f-input" id="des-m-obs" maxlength="160" placeholder="Opcional"></div>
    <label class="bon-m-check" id="des-m-acuerdo-wrap" style="display:none;"><input type="checkbox" id="des-m-acuerdo"> El trabajador firma el acuerdo escrito (Art. 58). Se imprime al guardar.</label>
    <div id="des-m-nota" class="tf-rut" style="margin-top:6px;"></div>
    <div class="tf-rut" style="margin-top:6px;">No se puede descontar: arriendo, luz, agua, uso de herramientas, medicinas, atención médica, otras prestaciones en especie, EPP, ni multas que no estén en el Reglamento Interno.</div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarDescuentoModal()"><i class="ti ti-check"></i> Guardar</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
  _desModalMeses();
  _desModalCampos();
  if(!_selEnfoque['des-m']) setTimeout(() => document.getElementById('des-m-buscar')?.focus(), 50);
}
function _desModalVisibles(){
  const q = _normBusqTrab(document.getElementById('des-m-buscar')?.value || ''), qRut = q.replace(/[.\-\s]/g, '');
  const ruts = new Set(_rutsConContratoEnMes(_desPeriodo(), ''));
  const l = (trabajadores || []).filter(t => ruts.has(t.rut)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''))
    .filter(t => !q || _normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)));
  return typeof _selVisibles === 'function' ? _selVisibles('des-m', l, _desSel) : l;
}
function _desModalLista(){
  const el = document.getElementById('des-m-lista');
  if(!el) return;
  const vis = _desModalVisibles();
  el.innerHTML = vis.length ? vis.map(t => `<label class="bon-m-op"><input type="checkbox" ${_desSel.has(t.rut) ? 'checked' : ''} onchange="_desModalToggle('${t.rut}', this.checked)"><span>${t.nombre}</span><span class="tf-rut">· ${t.rut}</span></label>`).join('')
    : '<div style="color:var(--texto3);padding:8px;">Sin trabajadores con contrato en el mes</div>';
  const c = document.getElementById('des-m-cuenta');
  if(c) c.textContent = `· ${_desSel.size} seleccionado${_desSel.size === 1 ? '' : 's'}`;
  if(typeof _selAplicarEnfoque === 'function') _selAplicarEnfoque('des-m', _desSel, _desModalLista);
}
function _desModalToggle(rut, on){
  const varios = document.getElementById('des-m-tipo')?.value === 'anticipo';
  if(on && !varios) _desSel.clear();
  if(on) _desSel.add(rut); else _desSel.delete(rut);
  _desModalLista();
}
function _desModalMarcar(on){
  if(on) _desModalVisibles().forEach(t => _desSel.add(t.rut)); else _desSel.clear();
  _desModalLista();
}
function _desModalMeses(){
  const f = document.getElementById('des-m-fecha')?.value || _desFechaPropuesta();
  const sel = document.getElementById('des-m-mes');
  if(!sel) return;
  const prev = sel.value, base = f.slice(0, 7);
  sel.innerHTML = [0, 1, 2, 3].map(i => { const p = _sumarMeses(base, i); const [y, m] = p.split('-').map(Number); return `<option value="${p}">${_AUS_MESES[m - 1]} ${y}</option>`; }).join('');
  if(prev && prev >= base && prev <= _sumarMeses(base, 3)) sel.value = prev;
}
function _desModalCampos(){
  const tipo = document.getElementById('des-m-tipo')?.value || '';
  const mostrar = (id, on) => { const el = document.getElementById(id); if(el) el.style.display = on ? '' : 'none'; };
  const mensual = _DES_MENSUALES.includes(tipo);
  mostrar('des-m-marcar', tipo === 'anticipo');
  mostrar('des-m-cuotas-wrap', !mensual && tipo !== 'anticipo');
  mostrar('des-m-medio-wrap', _DES_CON_MEDIO.includes(tipo));
  mostrar('des-m-mensual-wrap', mensual);
  mostrar('des-m-herr', tipo === 'herramientas');
  mostrar('des-m-acuerdo-wrap', TIPOS_DESCUENTO_TOPE_15.includes(tipo));
  const lbl = document.getElementById('des-m-monto-lbl'); if(lbl) lbl.textContent = mensual ? 'Monto mensual ($) *' : (tipo === 'anticipo' ? 'Monto por trabajador ($) *' : 'Monto total ($) *');
  const olbl = document.getElementById('des-m-obs-lbl'); if(olbl) olbl.textContent = tipo === 'otro' ? 'Motivo * (aparece en la liquidación)' : (tipo === 'casino' ? 'Qué consumió, por sobre lo que entrega la empresa *' : 'Observación');
  if(tipo !== 'anticipo' && _desSel.size > 1){ const p = [..._desSel][0]; _desSel = new Set([p]); }
  _desModalLista();
  const nota = document.getElementById('des-m-nota');
  if(nota) nota.textContent = ({
    anticipo: 'Sueldo pagado por adelantado. Puedes marcar varios trabajadores; se imprime un comprobante para cada uno.',
    prestamo: 'Requiere acuerdo escrito. Cada cuota no puede superar el 15% de la remuneración del mes (Art. 58).',
    caja_compensacion: 'Descuento obligatorio informado por la Caja de Compensación.',
    retencion_judicial: 'Descuento obligatorio ordenado por el tribunal.',
    herramientas: 'Solo si el trabajador fue responsable y lo autoriza por escrito para este caso (DT). Máximo 15% al mes. Nunca EPP.',
    casino: 'Solo lo consumido por sobre lo que la empresa entrega sin costo. Requiere acuerdo escrito; máximo 15% al mes.',
    otro: 'Requiere acuerdo escrito; máximo 15% al mes.',
  })[tipo] || '';
}

function guardarDescuentoModal(){
  if(_guardandoGL) return;
  const ruts = [..._desSel];
  const tipo = document.getElementById('des-m-tipo')?.value || '';
  const monto = parseFloat(document.getElementById('des-m-monto')?.value || '');
  const fecha = document.getElementById('des-m-fecha')?.value || '';
  const mesInicio = document.getElementById('des-m-mes')?.value || '';
  const obs = (document.getElementById('des-m-obs')?.value || '').trim();
  const medio = _DES_CON_MEDIO.includes(tipo) ? (document.getElementById('des-m-medio')?.value || 'efectivo') : '';
  const mensual = _DES_MENSUALES.includes(tipo) && !!document.getElementById('des-m-mensual')?.checked;
  let nCuotas = (tipo === 'anticipo' || _DES_MENSUALES.includes(tipo)) ? 1 : (parseInt(document.getElementById('des-m-cuotas')?.value) || 0);

  if(!ruts.length){ toast('⚠️ Elige al trabajador', 'error'); return; }
  if(!tipo){ toast('⚠️ Elige el tipo de descuento', 'error'); return; }
  if(ruts.length > 1 && tipo !== 'anticipo'){ toast('⚠️ Solo los anticipos se pueden registrar a varios trabajadores a la vez', 'error'); return; }
  if(!(monto > 0)){ toast('⚠️ El monto debe ser mayor que $0', 'error'); return; }
  if(!fecha){ toast('⚠️ Ingresa la fecha', 'error'); return; }
  if(!mesInicio || mesInicio < fecha.slice(0, 7)){ toast('⚠️ El mes del descuento no puede ser anterior a la fecha', 'error'); return; }
  if(nCuotas < 1){ toast('⚠️ El número de cuotas debe ser 1 o más', 'error'); return; }
  if((tipo === 'otro' || tipo === 'casino') && !obs){ toast(tipo === 'otro' ? '⚠️ Escribe el motivo (aparecerá en la liquidación)' : '⚠️ Indica qué consumió por sobre lo que entrega la empresa', 'error'); return; }
  let detalle = null;
  if(tipo === 'herramientas'){
    detalle = { herramienta: (document.getElementById('des-m-herr-desc')?.value || '').trim(), hecho: document.getElementById('des-m-herr-hecho')?.value || 'extravio',
      fecha_hecho: document.getElementById('des-m-herr-fecha')?.value || '', fecha_entrega: document.getElementById('des-m-herr-entrega')?.value || '' };
    if(!detalle.herramienta || !detalle.fecha_hecho){ toast('⚠️ Indica la herramienta y la fecha del hecho', 'error'); return; }
    if(/\bepp\b|casco|guante|lente|zapato|bota|chaleco|protector|mascarilla|antiparra/i.test(detalle.herramienta)){ toast('⚠️ Los elementos de protección personal (EPP) son de cargo del empleador: no se pueden descontar', 'error'); return; }
  }
  if(TIPOS_DESCUENTO_TOPE_15.includes(tipo) && !document.getElementById('des-m-acuerdo')?.checked){ toast('⚠️ Este descuento requiere acuerdo escrito del trabajador (Art. 58): marca la casilla', 'error'); return; }

  // Revisión de cada trabajador
  const omitidos = [], ok = [], repetidos = [];
  ruts.forEach(rut => {
    const nom = _nombreTrab(rut);
    const errC = _errorFechaFueraDeContrato(rut, fecha);
    if(errC){ omitidos.push(`${nom}: ${errC}`); return; }
    const cont = _getContratoVigente(rut, mesInicio);
    if(!cont || (cont.fecha_termino && mesInicio > cont.fecha_termino.slice(0, 7))){ omitidos.push(`${nom}: sin contrato vigente en ${_fmtMes(mesInicio)}`); return; }
    if(esMesCerrado(mesInicio, _empresaDelPeriodo(rut, mesInicio))){ omitidos.push(`${nom}: ${_fmtMes(mesInicio)} ya está cerrado`); return; }
    const otro = descuentos.find(d => d.trabajador_rut === rut && d.periodo === mesInicio && d.tipo === tipo);
    if(otro) repetidos.push(nom);
    ok.push(rut);
  });
  if(!ok.length){ toast('⚠️ No se registró nada: ' + omitidos.join(' · '), 'error'); return; }
  if(repetidos.length && !confirm(`⚠️ Ya tienen un descuento "${_labelDescuento(tipo)}" en ${_fmtMes(mesInicio)}:\n\n• ${repetidos.join('\n• ')}\n\n¿Es un descuento distinto? Aceptar = registrar igual.`)) return;

  // Un solo trabajador: cuotas, término del contrato y topes legales
  if(ok.length === 1){
    const rut = ok[0], nom = _nombreTrab(rut);
    const cont = _getContratoVigente(rut, mesInicio);
    const mesTerm = cont?.fecha_termino ? cont.fecha_termino.slice(0, 7) : null;
    if(mensual){
      nCuotas = mesTerm ? Math.max(1, (Number(mesTerm.slice(0, 4)) - Number(mesInicio.slice(0, 4))) * 12 + Number(mesTerm.slice(5)) - Number(mesInicio.slice(5)) + 1) : 12;
    } else if(mesTerm){
      const fuera = Array.from({ length: nCuotas }, (_, i) => _sumarMeses(mesInicio, i)).filter(p => p > mesTerm);
      if(fuera.length && !confirm(`⚠️ El contrato de ${nom} termina el ${_fmtFecha(cont.fecha_termino)}: ${fuera.length} de las ${nCuotas} cuotas (${fuera.map(_fmtMes).join(', ')}) caen después. Ese saldo se descontará en el finiquito.\n\n¿Registrar igual?`)) return;
    }
    const cuotaBase = mensual ? monto : Math.round(monto / nCuotas);
    const avisos15 = [], avisos45 = [];
    for(let i = 0; i < Math.min(nCuotas, 12); i++){
      const p = _sumarMeses(mesInicio, i);
      const rem = _remuneracionTotalEstimada(rut, p);
      if(!rem) continue;
      const cuotaMes = mensual ? monto : ((i === nCuotas - 1) ? Math.round(monto - cuotaBase * (nCuotas - 1)) : cuotaBase);
      const delMes = descuentos.filter(d => d.trabajador_rut === rut && d.periodo === p);
      if(TIPOS_DESCUENTO_TOPE_15.includes(tipo)){
        const t15 = delMes.filter(d => TIPOS_DESCUENTO_TOPE_15.includes(d.tipo)).reduce((s, d) => s + (parseFloat(d.monto) || 0), 0) + cuotaMes;
        if(t15 > Math.round(rem * 0.15)) avisos15.push(`${_fmtMes(p)}: ${_fmtPesos(t15)} (${Math.round(t15 / rem * 100)}%; tope 15% = ${_fmtPesos(rem * 0.15)})`);
      }
      if(tipo !== 'caja_compensacion'){
        const t45 = delMes.filter(d => d.tipo !== 'caja_compensacion').reduce((s, d) => s + (parseFloat(d.monto) || 0), 0) + cuotaMes;
        if(t45 > Math.round(rem * 0.45)) avisos45.push(`${_fmtMes(p)}: ${_fmtPesos(t45)} (${Math.round(t45 / rem * 100)}%; tope 45% = ${_fmtPesos(rem * 0.45)})`);
      }
    }
    if(avisos15.length && !confirm(`⚠️ Tope legal (Art. 58): los descuentos pactados no pueden superar el 15% de la remuneración del mes.\n\n${nom} lo supera en:\n• ${avisos15.slice(0, 6).join('\n• ')}\n\nSugerencia: aumenta el número de cuotas.\n\n¿Registrar igual?`)) return;
    if(avisos45.length && !confirm(`⚠️ Tope global (Art. 58 inc. 4°): el total de descuentos no puede superar el 45% de la remuneración.\n\n${nom} lo supera en:\n• ${avisos45.slice(0, 6).join('\n• ')}\n\n¿Registrar igual?`)) return;
  }

  _guardandoGL = true;
  const grupos = [];
  ok.forEach((rut, k) => {
    const grupoId = Date.now().toString() + (ok.length > 1 ? '-' + k : '');
    const cuotaBase = mensual ? monto : Math.round(monto / nCuotas);
    const total = mensual ? monto * nCuotas : monto;
    const folio = (tipo === 'anticipo' ? 'AN-' : 'DS-') + Math.abs([...(rut + grupoId)].reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)).toString(36).toUpperCase().slice(0, 6);
    for(let i = 0; i < nCuotas; i++){
      descuentos.push({
        id: grupoId + '-' + i, grupo_id: grupoId, trabajador_rut: rut, periodo: _sumarMeses(mesInicio, i), fecha, tipo,
        monto: mensual ? monto : ((i === nCuotas - 1) ? Math.round(monto - cuotaBase * (nCuotas - 1)) : cuotaBase),
        monto_total: total, numero_cuota: i + 1, cuotas_total: nCuotas, observacion: obs,
        ...(medio ? { medio_pago: medio } : {}), ...(detalle ? { detalle } : {}), ...(mensual ? { hasta_termino: true } : {}),
        folio, registrado_por: sesionActiva?.usuario || 'admin',
      });
    }
    grupos.push(grupoId);
    if(typeof registrarDocumentoCarpeta === 'function' && (tipo === 'anticipo' || TIPOS_DESCUENTO_TOPE_15.includes(tipo))){
      registrarDocumentoCarpeta({ trabajador_rut: rut, empresa_propia_id: _empresaDelPeriodo(rut, mesInicio), tipo: 'descuento', subtipo: tipo,
        folio, fecha_firma: fecha, ref_id: 'des:' + grupoId,
        descripcion: `${tipo === 'anticipo' ? 'Comprobante de anticipo' : 'Acuerdo de descuento'} — ${_labelDescuento(tipo)} ${_fmtPesos(total)}${nCuotas > 1 ? ` en ${nCuotas} cuotas` : ''}` });
    }
  });
  guardarDescuentos();
  _guardandoGL = false;
  ok.forEach(rut => { if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, Array.from({ length: nCuotas }, (_, i) => _sumarMeses(mesInicio, i))); });
  toast((ok.length > 1 ? `✅ Anticipo registrado a ${ok.length} trabajadores` : (nCuotas > 1 ? `✅ Descuento registrado: ${nCuotas} cuotas, de ${_fmtMes(mesInicio)} a ${_fmtMes(_sumarMeses(mesInicio, nCuotas - 1))}` : '✅ Descuento registrado'))
    + (omitidos.length ? ` · No se registró a: ${omitidos.join(' · ')}` : ''), omitidos.length ? 'error' : 'exito');
  cerrarModalBonos();
  const el = document.getElementById('des-mes'); if(el) el.value = mesInicio;
  _renderDescuentosTodo();
  if(tipo === 'anticipo') imprimirComprobanteAnticipo(grupos);
  else if(TIPOS_DESCUENTO_TOPE_15.includes(tipo)) imprimirAcuerdoDescuento(grupos[0]);
}

function eliminarDescuento(id){
  const d = descuentos.find(x => x.id === id);
  if(d && _bloqueaPorMesCerrado(d.trabajador_rut, d.periodo)) return;
  if(!confirm('¿Eliminar esta cuota? Solo se borra la de este mes.')) return;
  descuentos = descuentos.filter(x => x.id !== id);
  guardarDescuentos();
  _renderDescuentosTodo();
}
/* Elimina las cuotas de meses NO cerrados (las de meses cerrados ya
   quedaron en liquidaciones pagadas y no se tocan). */
function eliminarSerieDescuento(grupoId){
  const serie = descuentos.filter(x => x.grupo_id === grupoId);
  const borrables = serie.filter(x => !_desCerrado(x));
  if(!borrables.length){ toast('⚠️ Todas las cuotas son de meses cerrados: no se pueden eliminar', 'error'); return; }
  const cerradas = serie.length - borrables.length;
  if(!confirm(`Se eliminarán ${borrables.length} cuota${borrables.length === 1 ? '' : 's'} de "${_labelDescuento(serie[0].tipo)}" de ${_nombreTrab(serie[0].trabajador_rut)}.${cerradas ? `\n\nLas ${cerradas} de meses cerrados no se tocan.` : ''}\n\n¿Continuar?`)) return;
  const ids = new Set(borrables.map(x => x.id));
  descuentos = descuentos.filter(x => !ids.has(x.id));
  guardarDescuentos();
  _renderDescuentosTodo();
  toast(`✅ ${borrables.length} cuota${borrables.length === 1 ? '' : 's'} eliminada${borrables.length === 1 ? '' : 's'}`, 'exito');
}

/* Compatibilidad: aviso de Liquidaciones ("datos fuera de período") */
function _desIrA(periodo, rut){
  const el = document.getElementById('des-mes'); if(el && periodo) el.value = periodo;
  const b = document.getElementById('des-buscar'); if(b && rut) b.value = rut;
  _renderDescuentosTodo();
}

/* ════════════════════════════════════════════════════════
   DOCUMENTOS: Acuerdo de descuento y Comprobante de anticipo
   (texto aprobado por Carlos el 25-12-2026)
   ════════════════════════════════════════════════════════ */
const _DES_DOC_CSS = `@page{size:Letter;margin:14mm 18mm}
body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.38;color:#111;margin:0}
.pag{page-break-after:always}.pag:last-child{page-break-after:auto}
.doc{font-size:7.5pt;color:#555;text-align:right;letter-spacing:.3px;margin-bottom:10px}
h1{font-size:13pt;text-align:center;margin:0 0 2px}.sub{text-align:center;font-size:9.5pt;color:#333;margin-bottom:14px}
h2{font-size:10pt;margin:9px 0 2px}p{margin:0 0 6px;text-align:justify}
table.c{border-collapse:collapse;width:100%;margin:6px 0 8px;font-size:10pt}
table.c th,table.c td{border:1px solid #999;padding:4px 8px;text-align:left}table.c th{background:#f0f0f0}td.n,th.n{text-align:right}
.firmas{display:flex;justify-content:space-around;margin-top:38px;text-align:center;font-size:9.5pt}
.firmas div{width:42%;border-top:1px solid #111;padding-top:4px}
.comp{border:1px solid #333;padding:14px 16px;height:118mm;box-sizing:border-box;position:relative}
.comp h1{font-size:12pt}.corte{border-top:1px dashed #777;margin:12px 0;position:relative}
.corte span{position:absolute;top:-8px;left:50%;transform:translateX(-50%);background:#fff;padding:0 6px;font-size:7.5pt;color:#777}
.kv{display:grid;grid-template-columns:150px 1fr;gap:3px 10px;font-size:10pt;margin:8px 0}.monto{font-size:14pt;font-weight:700}
.ej{position:absolute;top:10px;right:14px;font-size:7.5pt;color:#555;border:1px solid #999;padding:1px 6px}
.no-print{margin:0 0 18px}@media print{.no-print{display:none!important}}`;
const _DES_ORD = ['Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo'];
function _desMontoTxt(n){ return `${_fmtPesos(n)} (${typeof numeroALetras === 'function' ? numeroALetras(Math.round(n)) + ' pesos' : ''})`; }
function _desFechaLarga(f){ const [y, m, d] = f.split('-').map(Number); return `${d} de ${_AUS_MESES[m - 1].toLowerCase()} de ${y}`; }
function _desAbrirVentana(titulo, html){
  const win = window.open('', '_blank');
  if(!win){ toast('⚠️ El navegador bloqueó la ventana del documento. Puedes imprimirlo con el botón de la fila o desde la Carpeta del trabajador.', 'error'); return null; }
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${titulo}</title><style>${_DES_DOC_CSS}</style></head><body>
<div class="no-print" style="display:flex;gap:10px;"><button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">🖨️ Imprimir / Guardar PDF</button>
<button onclick="window.close()" style="padding:10px 16px;background:#fff;color:#0B1218;border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">Cerrar</button></div>${html}</body></html>`);
  win.document.close();
  return win;
}
function _desPartes(rut, periodo){
  const t = trabajadores.find(x => x.rut === rut) || {};
  const emp = getEmpresaEmpleadora(_empresaDelPeriodo(rut, periodo)) || {};
  return { t, emp };
}

function _docAcuerdoDescuentoHTML(grupoId){
  const serie = descuentos.filter(x => (x.grupo_id || x.id) === grupoId).sort((a, b) => (a.numero_cuota || 1) - (b.numero_cuota || 1));
  if(!serie.length) return '';
  const d = serie[0], { t, emp } = _desPartes(d.trabajador_rut, d.periodo);
  const total = parseFloat(d.monto_total) || 0, n = serie.length;
  const cont = _getContratoVigente(d.trabajador_rut, d.periodo);
  const mesTerm = cont?.fecha_termino ? cont.fecha_termino.slice(0, 7) : null;
  const sub = { prestamo: 'Préstamo del empleador', herramientas: 'Pérdida o daño de herramienta', casino: 'Casino o alimentación adicional', otro: 'Descuento pactado' }[d.tipo] || 'Descuento pactado';
  const medioTxt = ({ transferencia: 'mediante transferencia bancaria', deposito: 'mediante depósito bancario', cheque: 'mediante cheque o vale vista' })[d.medio_pago] || 'en efectivo';
  const cl = [];
  if(d.tipo === 'prestamo') cl.push(['Préstamo', `El Empleador entrega al Trabajador, en calidad de préstamo, la suma de <b>${_desMontoTxt(total)}</b>, que el Trabajador declara recibir a su entera conformidad en esta fecha, ${medioTxt}. El préstamo no devenga intereses.`]);
  else if(d.tipo === 'herramientas'){
    const det = d.detalle || {}, perd = det.hecho === 'dano' ? 'se dañó' : 'se extravió';
    cl.push(['Hecho', `El Trabajador tenía a su cargo la siguiente herramienta de trabajo: <b>${det.herramienta || '—'}</b>${det.fecha_entrega ? `, entregada el ${_fmtFecha(det.fecha_entrega)}` : ''}. El día ${det.fecha_hecho ? _fmtFecha(det.fecha_hecho) : '—'} dicha herramienta <b>${perd}</b> durante la jornada. El Trabajador declara que ${det.hecho === 'dano' ? 'el daño' : 'la pérdida'} se debió a su responsabilidad y no a robo, hurto o hecho de terceros.`]);
  } else if(d.tipo === 'casino') cl.push(['Antecedentes', `El Trabajador consumió en el casino o servicio de alimentación, por sobre lo que el Empleador entrega sin costo, lo siguiente: <b>${d.observacion || '—'}</b>, por un valor total de <b>${_desMontoTxt(total)}</b>.`]);
  else cl.push(['Antecedentes', `Motivo del descuento: <b>${d.observacion || '—'}</b>, por un valor total de <b>${_desMontoTxt(total)}</b>.`]);
  const fila = x => { const [y, m] = x.periodo.split('-').map(Number); return `<tr><td>${x.numero_cuota || 1} de ${n}</td><td>${_AUS_MESES[m - 1]} ${y}${mesTerm && x.periodo > mesTerm ? ' *' : ''}</td><td class="n">${_fmtPesos(x.monto)}</td></tr>`; };
  const hayFuera = mesTerm && serie.some(x => x.periodo > mesTerm);
  cl.push(['Autorización de descuento', `El Trabajador autoriza expresamente al Empleador para descontar de sus remuneraciones ${d.tipo === 'prestamo' ? 'la suma señalada' : `la suma de <b>${_desMontoTxt(total)}</b>`}, en <b>${n} cuota${n === 1 ? '' : 's'} mensual${n === 1 ? '' : 'es'}</b>, según el siguiente detalle:</p>
    <table class="c"><tr><th>Cuota</th><th>Mes de descuento</th><th class="n">Monto</th></tr>${serie.map(fila).join('')}<tr><th colspan="2">Total</th><th class="n">${_fmtPesos(total)}</th></tr></table>
    ${hayFuera ? `<p style="font-size:9pt;">* El contrato de trabajo vigente termina el ${_fmtFecha(cont.fecha_termino)}; esta cuota se rige por la cláusula sobre término de la relación laboral.` : ''}`]);
  if(d.tipo === 'herramientas') cl.push(['Alcance', 'Esta autorización se otorga solo para el hecho descrito en la cláusula Primera y no constituye autorización para descuentos futuros. No comprende elementos de protección personal, cuyo costo es de cargo del Empleador.']);
  cl.push(['Tope legal', 'De acuerdo con el artículo 58 del Código del Trabajo, el descuento de cada mes no podrá exceder del 15% de la remuneración total del Trabajador en ese mes. Si lo excede, se descontará solo hasta el 15% y la diferencia se descontará en el mes siguiente.']);
  if(n > 1 || d.tipo === 'prestamo') cl.push(['Término de la relación laboral', 'Si el contrato de trabajo termina antes de completarse el pago, el Trabajador autoriza que el saldo pendiente se descuente de las sumas que le correspondan en el finiquito, lo que deberá quedar señalado en el mismo finiquito.']);
  if(d.tipo === 'prestamo') cl.push(['Pago anticipado', 'El Trabajador podrá pagar anticipadamente el total o parte del saldo; en tal caso, el Empleador dejará sin efecto las cuotas pagadas y entregará constancia escrita.']);
  cl.push(['Ejemplares', 'El presente acuerdo se firma en dos ejemplares de igual tenor, quedando uno en poder de cada parte.']);
  return `<div class="pag">
<div class="doc">DOC. N° ${d.folio || '—'} · ${(t.nombre || '').toUpperCase()} · RUT ${d.trabajador_rut} · EMITIDO EL ${_fmtFecha(d.fecha)}</div>
<h1>ACUERDO DE DESCUENTO DE REMUNERACIONES</h1><div class="sub">${sub} · Artículo 58 del Código del Trabajo</div>
<p>En la ciudad de ${emp.ciudad || '______________'}, a ${_desFechaLarga(d.fecha)}, entre la empresa <b>${emp.razon_social || '______________'}</b>, RUT ${emp.rut || '___________'}, representada legalmente por don(ña) ${emp.representante || '______________'}, cédula de identidad ${emp.rut_representante || '___________'}, ambos domiciliados en ${emp.direccion || '______________'}, en adelante "el Empleador"; y don(ña) <b>${t.nombre || '______________'}</b>, RUT ${d.trabajador_rut}${t.domicilio ? `, con domicilio en ${t.domicilio}` : ''}, en adelante "el Trabajador", se acuerda lo siguiente:</p>
${cl.map(([tit, txt], i) => `<h2>${_DES_ORD[i]} — ${tit}</h2><p>${txt}</p>`).join('\n')}
<div class="firmas"><div>${emp.representante || '______________'}<br>RUT ${emp.rut_representante || '___________'}<br>p.p. ${emp.razon_social || ''}<br><b>EMPLEADOR</b></div><div>${t.nombre || ''}<br>RUT ${d.trabajador_rut}<br><b>TRABAJADOR</b></div></div>
</div>`;
}
function imprimirAcuerdoDescuento(grupoId){ const h = _docAcuerdoDescuentoHTML(grupoId); if(h) _desAbrirVentana('Acuerdo de descuento', h); }

function _docComprobanteAnticipoHTML(grupoId){
  const d = descuentos.find(x => (x.grupo_id || x.id) === grupoId);
  if(!d) return '';
  const { t, emp } = _desPartes(d.trabajador_rut, d.periodo);
  const [y, m] = d.periodo.split('-').map(Number);
  const medio = (_DES_MEDIOS.find(([v]) => v === (d.medio_pago || 'efectivo')) || _DES_MEDIOS[0])[1];
  const uno = ej => `<div class="comp"><span class="ej">EJEMPLAR ${ej}</span>
<div class="doc" style="text-align:left;">DOC. N° ${d.folio || '—'} · EMITIDO EL ${_fmtFecha(d.fecha)}</div>
<h1>COMPROBANTE DE ANTICIPO DE REMUNERACIÓN</h1>
<div class="kv"><b>Empleador</b><span>${emp.razon_social || '—'} · RUT ${emp.rut || '—'}${emp.ciudad ? ' · ' + emp.ciudad : ''}</span>
<b>Trabajador</b><span>${t.nombre || ''} · RUT ${d.trabajador_rut}</span>
<b>Fecha de entrega</b><span>${_fmtFecha(d.fecha)}</span>
<b>Monto</b><span class="monto">${_fmtPesos(d.monto)}</span><b></b><span>(${typeof numeroALetras === 'function' ? numeroALetras(Math.round(d.monto)) + ' pesos' : ''})</span>
<b>Medio de pago</b><span>${medio}</span>
<b>Se descuenta en</b><span>Liquidación de remuneraciones de <b>${_AUS_MESES[m - 1].toLowerCase()} ${y}</b></span></div>
<p style="font-size:9.5pt;">El trabajador declara recibir la suma indicada como anticipo de su remuneración del mes señalado, la que será descontada en la respectiva liquidación.</p>
<div class="firmas" style="margin-top:30px;"><div>p.p. ${emp.razon_social || ''}<br><b>EMPLEADOR</b></div><div>${t.nombre || ''}<br>RUT ${d.trabajador_rut}<br><b>TRABAJADOR</b></div></div></div>`;
  return `<div class="pag">${uno('TRABAJADOR')}<div class="corte"><span>✂ cortar aquí</span></div>${uno('EMPLEADOR')}</div>`;
}
function imprimirComprobanteAnticipo(grupos){
  const h = (grupos || []).map(_docComprobanteAnticipoHTML).join('');
  if(h) _desAbrirVentana('Comprobante de anticipo', h);
}
/* Reimprimir desde la Carpeta del trabajador */
function imprimirDocumentoDescuentoPorRef(ref){
  const g = String(ref || '').replace(/^des:/, '');
  const d = descuentos.find(x => (x.grupo_id || x.id) === g);
  if(!d){ toast('⚠️ El descuento de este documento ya no existe', 'error'); return; }
  if(d.tipo === 'anticipo') imprimirComprobanteAnticipo([g]); else imprimirAcuerdoDescuento(g);
}
