/* ════════════════════════════════════════════════════════
   BONOS Y HORAS EXTRAS — rediseño dic 2026 (opción B)
   - 2 pestañas (Bonificaciones / Horas Extras), cada una con sus 4
     tarjetas que filtran, buscador grande y registro en ventana.
   - Bonificaciones: se puede registrar el mismo bono a varios
     trabajadores a la vez. Tipo nuevo "Aguinaldo" (imponible, LRE 2110).
     "Bono producción" guarda si se gana por día o por kilo (genera
     semana corrida; el cálculo se hará en Liquidaciones).
   - Horas Extras: bloque "Detectadas en Asistencia" (Aprobar/Descartar).
     Recargo 50% por defecto; 100% solo si está pactado.
     Topes (Art. 31 CT y doctrina DT, ORD. 332/23, 1673/103 y 5632):
       · día de su jornada: máx. 2 h;
       · día fuera de la jornada (sábado con jornada L–V, domingo,
         feriado): máx. 8 h, o 2 h si hizo horas extra en cada día de
         jornada de esa semana; la colación no cuenta;
       · siempre máx. 12 h por semana (lunes a domingo).
     Domingo o feriado: aviso de descanso compensatorio (Art. 38).
   ════════════════════════════════════════════════════════ */

const _BON_TIPOS = [
  ['bono_produccion', '🌿 Bono producción'], ['bono_asistencia', '📅 Bono asistencia'],
  ['bono_puntualidad', '⏰ Bono puntualidad'], ['bono_responsabilidad', '⭐ Bono responsabilidad'],
  ['aguinaldo', '🎁 Aguinaldo'], ['colacion', '🍽️ Colación'], ['movilizacion', '🚌 Movilización'],
  ['viatico', '✈️ Viático'], ['asignacion_especial', '💼 Asignación especial'], ['otro', '📋 Otro'],
];
const _BON_NO_IMPONIBLES = ['colacion', 'movilizacion', 'viatico'];
const LOCAL_HE_DESCARTADAS = 'agro_he_descartadas';
let _bonFiltro = { hab: '', jor: '', pac: '' };
let _bonSeleccion = new Set();   // RUTs marcados en la ventana de bonificación


/* ✅ dic 2026 — listas de trabajadores en las ventanas: si la ventana viene
   con trabajadores elegidos (desde una alerta, una fila o Renovar) se
   muestran solo esos, con "+ Agregar otros trabajadores"; en la lista
   completa, los marcados van primero. pref: 'bon-m' | 'ph-m' | 'des-m'. */
const _selEnfoque = {};
function _selOrdenar(lista, sel){ return [...lista.filter(t => sel.has(t.rut)), ...lista.filter(t => !sel.has(t.rut))]; }
function _selVisibles(pref, candidatos, sel){
  if(_selEnfoque[pref] && !sel.size) _selEnfoque[pref] = false;
  if(_selEnfoque[pref]) return (trabajadores || []).filter(t => sel.has(t.rut)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  return _selOrdenar(candidatos, sel);
}
function _selAplicarEnfoque(pref, sel, redibujar){
  if(_selEnfoque[pref] && !sel.size) _selEnfoque[pref] = false;
  const enf = !!_selEnfoque[pref];
  const buscar = document.getElementById(pref + '-buscar')?.closest('.tf-buscar');
  const marcar = document.getElementById(pref + '-marcar');
  if(buscar) buscar.style.display = enf ? 'none' : '';
  if(marcar) marcar.style.display = enf ? 'none' : 'flex';
  const lista = document.getElementById(pref + '-lista');
  let mas = document.getElementById(pref + '-mas');
  if(!mas && lista){
    mas = document.createElement('button'); mas.type = 'button'; mas.id = pref + '-mas'; mas.className = 'ce-limpiar';
    mas.style.marginTop = '6px'; mas.textContent = '+ Agregar otros trabajadores';
    lista.insertAdjacentElement('afterend', mas);
  }
  if(mas){ mas.style.display = enf ? '' : 'none'; mas.onclick = () => { _selEnfoque[pref] = false; redibujar(); setTimeout(() => document.getElementById(pref + '-buscar')?.focus(), 30); }; }
  if(lista) lista.style.maxHeight = enf ? 'none' : '';
}

/* ── Mes y pestañas ────────────────────────────────────── */
function _bonPeriodo(){
  const el = document.getElementById('bon-mes');
  if(el && !el.value) el.value = _mesActual();
  return el?.value || _mesActual();
}
function moverMesBonos(n){
  const el = document.getElementById('bon-mes');
  const [y, m] = _bonPeriodo().split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  el.value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  _renderBonos();
}
function _bonMesLabel(){
  const [y, m] = _bonPeriodo().split('-').map(Number);
  const lbl = document.getElementById('bon-mes-label');
  if(lbl) lbl.textContent = `${_AUS_MESES[m - 1]} ${y}`;
}
function switchTabBonos(tab){
  _tabBonosActivo = tab;
  ['gl-haberes', 'gl-jornada', 'gl-pactos'].forEach(id => {
    document.getElementById('tab-' + id)?.classList.toggle('activo', id === tab);
    const panel = document.getElementById('panel-' + id);
    if(panel) panel.style.display = id === tab ? 'block' : 'none';
  });
  const btn = document.getElementById('bon-btn-registrar');
  if(btn) btn.innerHTML = `<i class="ti ti-plus"></i> ${tab === 'gl-haberes' ? 'Registrar bonificación' : tab === 'gl-pactos' ? 'Generar pacto' : 'Registrar horas extra'}`;
  _renderBonos();
}
function _renderBonos(){
  _bonMesLabel();
  _bonPoblarEmpresas();
  if(_tabBonosActivo === 'gl-jornada') renderJornada(); else if(_tabBonosActivo === 'gl-pactos') renderPactosHE(); else renderHaberes();
  _renderKPIsBonos();
}
function _bonPoblarEmpresas(){
  ['hab-empresa', 'jor-empresa'].forEach(id => {
    const sel = document.getElementById(id);
    if(!sel || sel.options.length > 1) return;
    sel.innerHTML = '<option value="">Todas</option>' + (empresas_propias || []).map(e => `<option value="${e.id}">${e.nombre || e.razon_social}</option>`).join('');
  });
  // Pactos: empresa obligatoria (por defecto la primera)
  const sp = document.getElementById('pac-empresa');
  if(sp && !sp.options.length) sp.innerHTML = (empresas_propias || []).map(e => `<option value="${e.id}">${e.nombre || e.razon_social}</option>`).join('');
}
function limpiarFiltrosBonos(){
  ['hab-buscar', 'hab-empresa', 'hab-tipo', 'jor-buscar', 'jor-empresa', 'pac-buscar', 'pac-estado'].forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  _bonFiltro = { hab: '', jor: '', pac: '' };
  _renderBonos();
}
function _bonTarjeta(cual, k){ _bonFiltro[cual] = _bonFiltro[cual] === k ? '' : k; _renderBonos(); }

/* ¿El trabajador pasa el buscador y el filtro de empresa? */
function _bonPasaFiltro(rut, pref){
  const t = trabajadores.find(x => x.rut === rut);
  const emp = document.getElementById(pref + '-empresa')?.value || '';
  if(emp && t?.empresa_propia_id !== emp) return false;
  const q = _normBusqTrab(document.getElementById(pref + '-buscar')?.value || '');
  if(!q) return true;
  const qRut = q.replace(/[.\-\s]/g, '');
  return _normBusqTrab(t?.nombre || '').includes(q) || (/^[0-9k]+$/.test(qRut) && String(rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
}
function _bonCeldaTrab(rut){
  const t = trabajadores.find(x => x.rut === rut);
  return `<td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t?.nombre || rut}</div><div class="tf-rut">${rut}</div></td>`;
}
function _fmtHoras(h){ return (+(+h || 0).toFixed(1)).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' h'; }
function _fmtPesos(n){ return '$' + Math.round(+n || 0).toLocaleString('es-CL'); }
function _bonEsImponible(tipo){ return !_BON_NO_IMPONIBLES.includes(tipo); }
function _bonAviso(id, nom, cual){
  const el = document.getElementById(id);
  if(!el) return;
  el.style.display = nom ? 'flex' : 'none';
  el.innerHTML = nom ? `<span>Mostrando solo: <strong>${nom}</strong></span><button type="button" class="ce-limpiar" onclick="_bonTarjeta('${cual}','${_bonFiltro[cual]}')">Ver todos</button>` : '';
}

/* ── KPIs: 4 por pestaña ───────────────────────────────── */
function _renderKPIsBonos(){
  const wrap = document.getElementById('bonos-kpis-wrap');
  if(!wrap) return;
  const fijo = (l, v, sub, c) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></div>`;
  const filtro = (cual, k, l, v, sub, c) => `<button type="button" class="kpi kpi-filtro${_bonFiltro[cual] === k ? ' on' : ''}" onclick="_bonTarjeta('${cual}','${k}')" title="${_bonFiltro[cual] === k ? 'Quitar filtro' : 'Ver solo estos'}"><div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${sub}</div></button>`;
  if(_tabBonosActivo === 'gl-pactos'){
    const c = _phConteo();
    wrap.innerHTML = filtro('pac', 'vigente', 'Vigentes', c.vigente, 'pactos al día', 'var(--t-ok)')
      + filtro('pac', 'por_vencer', 'Por vencer', c.por_vencer, 'vencen en 15 días o menos', 'var(--t-aviso)')
      + filtro('pac', 'vencido', 'Vencidos', c.vencido, 'sin renovar', 'var(--t-peligro)')
      + filtro('pac', 'sin', 'Horas extra sin pacto', c.sin, `trabajador${c.sin === 1 ? '' : 'es'} en ${_AUS_MESES[+_bonPeriodo().slice(5) - 1].toLowerCase()}`, 'var(--t-peligro)');
    return;
  }
  if(_tabBonosActivo === 'gl-jornada'){
    const lista = _heListaMes().filter(j => _bonPasaFiltro(j.trabajador_rut, 'jor'));
    const horas = lista.reduce((s, j) => s + (parseFloat(j.horas) || 0), 0);
    const monto = lista.reduce((s, j) => s + (_montoHoraExtra(j) || 0), 0);
    const pend = _heDetectadas().filter(d => _bonPasaFiltro(d.rut, 'jor')).length;
    const desc = lista.filter(j => !_esDiaLaboral(j.trabajador_rut, j.fecha)).length;
    wrap.innerHTML = fijo('Horas extra del mes', _fmtHoras(horas), `${new Set(lista.map(j => j.trabajador_rut)).size} trabajadores`, 'var(--t-acento)')
      + fijo('Monto', _fmtPesos(monto), 'imponible', 'var(--t-ok)')
      + filtro('jor', 'pend', 'Por aprobar', pend, 'detectadas en Asistencia', 'var(--t-aviso)')
      + filtro('jor', 'desc', 'Día de descanso o feriado', desc, 'sábado, domingo o feriado', 'var(--t-acento)');
  } else {
    const lista = _habListaMes().filter(h => _bonPasaFiltro(h.trabajador_rut, 'hab'));
    const total = lista.reduce((s, h) => s + (parseFloat(h.monto) || 0), 0);
    const imp = lista.filter(h => _bonEsImponible(h.tipo)).reduce((s, h) => s + (parseFloat(h.monto) || 0), 0);
    wrap.innerHTML = fijo('Bonificaciones del mes', _fmtPesos(total), `${lista.length} registros`, 'var(--t-ok)')
      + fijo('Trabajadores', new Set(lista.map(h => h.trabajador_rut)).size, 'con bonificación', 'var(--t-acento)')
      + filtro('hab', 'imp', 'Imponibles', _fmtPesos(imp), 'pagan cotizaciones', 'var(--t-acento)')
      + filtro('hab', 'noimp', 'No imponibles', _fmtPesos(total - imp), 'colación, movilización, viático', 'var(--t-aviso)');
  }
}

/* ════════════════════════════════════════════════════════
   BONIFICACIONES
   ════════════════════════════════════════════════════════ */
function _habListaMes(){ return (haberes_variables || []).filter(h => h.periodo === _bonPeriodo()); }

function renderHaberes(){
  const tbody = document.getElementById('tbody-haberes');
  if(!tbody) return;
  const tipo = document.getElementById('hab-tipo')?.value || '';
  let lista = _habListaMes().filter(h => _bonPasaFiltro(h.trabajador_rut, 'hab'));
  if(tipo) lista = lista.filter(h => h.tipo === tipo);
  if(_bonFiltro.hab === 'imp')   lista = lista.filter(h => _bonEsImponible(h.tipo));
  if(_bonFiltro.hab === 'noimp') lista = lista.filter(h => !_bonEsImponible(h.tipo));
  _bonAviso('hab-aviso-tarjeta', { imp: 'Imponibles', noimp: 'No imponibles' }[_bonFiltro.hab], 'hab');
  lista.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || _nombreTrab(a.trabajador_rut).localeCompare(_nombreTrab(b.trabajador_rut)));
  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--texto3);">Sin bonificaciones para los filtros en este mes</td></tr>`;
    return;
  }
  tbody.innerHTML = lista.map(h => `<tr>
      ${_bonCeldaTrab(h.trabajador_rut)}
      <td>${_badgeHaber(h.tipo)}${h.variable_diario ? '<div class="tf-rut">genera semana corrida</div>' : ''}</td>
      <td style="font-size:14.5px;font-weight:600;text-align:right;color:var(--t-ok);">${_fmtPesos(h.monto)}</td>
      <td style="font-size:13.5px;">${_fmtFecha(h.fecha) || '—'}</td>
      <td class="wrap-ok" style="font-size:13.5px;color:var(--texto2);">${h.observacion || '—'}</td>
      <td><button class="btn btn-danger btn-sm" onclick="eliminarHaber('${h.id}')" title="Eliminar"><i class="ti ti-trash"></i></button></td>
    </tr>`).join('');
}
function _nombreTrab(rut){ return trabajadores.find(x => x.rut === rut)?.nombre || rut; }

function _badgeHaber(tipo){
  const cls = { bono_produccion: 'badge-verde', bono_asistencia: 'badge-verde', bono_puntualidad: 'badge-azul', bono_responsabilidad: 'badge-azul', aguinaldo: 'badge-verde', colacion: 'badge-amarillo', movilizacion: 'badge-amarillo', viatico: 'badge-gris', asignacion_especial: 'badge-azul' }[tipo] || 'badge-gris';
  const lbl = (_BON_TIPOS.find(([v]) => v === tipo) || [tipo, tipo])[1];
  return `<span class="badge ${cls}">${lbl}</span>`;
}

function abrirRegistroBonos(){ if(_tabBonosActivo === 'gl-jornada') abrirModalHoraExtra(); else if(_tabBonosActivo === 'gl-pactos') abrirModalPactoHE(); else abrirModalBonificacion(); }
function cerrarModalBonos(){ const m = document.getElementById('modal-bonos'); if(m) m.style.display = 'none'; }

/* Fecha propuesta: hoy si cae en el mes elegido; si no, el último día del mes */
function _bonFechaPropuesta(){
  const p = _bonPeriodo(), hoy = hoyISO();
  if(hoy.slice(0, 7) === p) return hoy;
  const [y, m] = p.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

function abrirModalBonificacion(ruts){
  _bonSeleccion = new Set(ruts || []);
  _selEnfoque['bon-m'] = !!(ruts && ruts.length);
  document.getElementById('bon-modal-titulo').textContent = 'Registrar bonificación';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div class="f-group"><label class="form-label">Trabajadores * <span class="tf-rut" style="display:inline;" id="bon-m-cuenta"></span></label>
      <div class="tf-buscar" style="margin:0;"><i class="ti ti-search"></i><input class="f-input" id="bon-m-buscar" placeholder="Busca por nombre o RUT…" autocomplete="off" oninput="_bonModalLista()"></div>
      <div style="display:flex;gap:8px;margin:6px 0;" id="bon-m-marcar">
        <button type="button" class="ce-limpiar" onclick="_bonModalMarcar(true)">Marcar los de la lista</button>
        <button type="button" class="ce-limpiar" onclick="_bonModalMarcar(false)">Quitar todos</button></div>
      <div id="bon-m-lista" class="bon-m-lista"></div></div>
    <div class="form-grid" style="margin-top:10px;">
      <div class="f-group"><label class="form-label">Tipo *</label>
        <select class="f-input" id="bon-m-tipo" onchange="_bonModalTipo()"><option value="">— Seleccionar —</option>
          ${_BON_TIPOS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
      <div class="f-group"><label class="form-label">Monto por trabajador ($) *</label>
        <input class="f-input" type="number" id="bon-m-monto" min="1" placeholder="0"></div>
      <div class="f-group"><label class="form-label">Fecha *</label>
        <input class="f-input" type="date" id="bon-m-fecha" value="${_bonFechaPropuesta()}"></div>
      <div class="f-group"><label class="form-label">Observación</label>
        <input class="f-input" id="bon-m-obs" maxlength="160" placeholder="Opcional"></div>
    </div>
    <label id="bon-m-variable-wrap" class="bon-m-check" style="display:none;">
      <input type="checkbox" id="bon-m-variable"> Se gana por día o por kilo (genera semana corrida)</label>
    <div id="bon-m-nota" class="tf-rut" style="margin-top:6px;"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarBonificacionModal()"><i class="ti ti-check"></i> Guardar</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
  _bonModalLista();
  if(!_selEnfoque['bon-m']) setTimeout(() => document.getElementById('bon-m-buscar')?.focus(), 50);
}
/* Trabajadores con contrato en el mes elegido */
function _bonCandidatos(){
  const ruts = new Set(typeof _rutsConContratoEnMes === 'function' ? _rutsConContratoEnMes(_bonPeriodo(), '') : []);
  return (trabajadores || []).filter(t => ruts.has(t.rut)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
function _bonModalVisibles(){
  const q = _normBusqTrab(document.getElementById('bon-m-buscar')?.value || ''), qRut = q.replace(/[.\-\s]/g, '');
  return _selVisibles('bon-m', _bonCandidatos().filter(t => !q || _normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut))), _bonSeleccion);
}
function _bonModalLista(){
  const el = document.getElementById('bon-m-lista');
  if(!el) return;
  const vis = _bonModalVisibles();
  el.innerHTML = vis.length ? vis.map(t => `<label class="bon-m-op"><input type="checkbox" ${_bonSeleccion.has(t.rut) ? 'checked' : ''} onchange="_bonModalToggle('${t.rut}', this.checked)"><span>${t.nombre}</span><span class="tf-rut">· ${t.rut}</span></label>`).join('')
    : '<div style="color:var(--texto3);padding:8px;">Sin trabajadores con contrato en el mes</div>';
  const c = document.getElementById('bon-m-cuenta');
  if(c) c.textContent = `· ${_bonSeleccion.size} seleccionado${_bonSeleccion.size === 1 ? '' : 's'}`;
  _selAplicarEnfoque('bon-m', _bonSeleccion, _bonModalLista);
}
function _bonModalToggle(rut, on){ if(on) _bonSeleccion.add(rut); else _bonSeleccion.delete(rut); _bonModalLista(); }
function _bonModalMarcar(on){
  if(on) _bonModalVisibles().forEach(t => _bonSeleccion.add(t.rut)); else _bonSeleccion.clear();
  _bonModalLista();
}
function _bonModalTipo(){
  const tipo = document.getElementById('bon-m-tipo')?.value || '';
  const w = document.getElementById('bon-m-variable-wrap');
  if(w) w.style.display = tipo === 'bono_produccion' ? 'flex' : 'none';
  const nota = document.getElementById('bon-m-nota');
  if(nota) nota.textContent = !tipo ? '' : (_bonEsImponible(tipo)
    ? (tipo === 'bono_produccion' ? 'Imponible. Si se paga por día o por kilo, genera semana corrida (Art. 45).' : 'Imponible: paga cotizaciones e impuesto.')
    : 'No imponible (Art. 41): no paga cotizaciones.');
}

function guardarBonificacionModal(){
  if(_guardandoGL) return;
  const ruts = [..._bonSeleccion];
  const tipo = document.getElementById('bon-m-tipo')?.value || '';
  const monto = parseFloat(document.getElementById('bon-m-monto')?.value || '');
  const fecha = document.getElementById('bon-m-fecha')?.value || '';
  const obs = (document.getElementById('bon-m-obs')?.value || '').trim();
  const variable = tipo === 'bono_produccion' && !!document.getElementById('bon-m-variable')?.checked;
  if(!ruts.length){ toast('⚠️ Marca al menos un trabajador', 'error'); return; }
  if(!tipo){ toast('⚠️ Elige el tipo de bonificación', 'error'); return; }
  if(!(monto > 0)){ toast('⚠️ El monto debe ser mayor que $0', 'error'); return; }
  if(!fecha){ toast('⚠️ Ingresa la fecha', 'error'); return; }

  // Revisión previa de cada trabajador
  const omitidos = [], conNovedad = [], ok = [];
  ruts.forEach(rut => {
    const nom = _nombreTrab(rut);
    const errC = _errorFechaFueraDeContrato(rut, fecha);
    if(errC){ omitidos.push(`${nom}: ${errC}`); return; }
    if(typeof esMesCerrado === 'function' && esMesCerrado(fecha.slice(0, 7), _empresaDelPeriodo(rut, fecha.slice(0, 7)))){ omitidos.push(`${nom}: mes cerrado`); return; }
    if(haberes_variables.some(h => h.trabajador_rut === rut && h.tipo === tipo && h.monto === monto && h.fecha === fecha)){ omitidos.push(`${nom}: ya tiene esa bonificación`); return; }
    const n = novedades.find(x => x.trabajador_rut === rut && x.fecha_inicio <= fecha && (x.fecha_fin || x.fecha_inicio) >= fecha);
    if(n) conNovedad.push(`${nom} (${_labelNovedad(n.tipo, n)})`);
    ok.push(rut);
  });
  if(!ok.length){ toast('⚠️ No se registró nada: ' + omitidos.join(' · '), 'error'); return; }
  if(conNovedad.length && !confirm(`⚠️ El ${_fmtFecha(fecha)} tienen una ausencia registrada:\n\n• ${conNovedad.join('\n• ')}\n\n¿Registrar igual la bonificación?`)) return;

  _guardandoGL = true;
  const base = Date.now();
  ok.forEach((rut, i) => haberes_variables.push({
    id: String(base + i), trabajador_rut: rut, periodo: fecha.slice(0, 7), tipo, monto, fecha, observacion: obs,
    ...(variable ? { variable_diario: true } : {}),
    registrado_por: sesionActiva?.usuario || 'admin',
  }));
  guardarHaberes();
  _guardandoGL = false;
  ok.forEach(rut => { if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, fecha.slice(0, 7)); });
  toast(`✅ Bonificación registrada a ${ok.length} trabajador${ok.length === 1 ? '' : 'es'}` + (omitidos.length ? ` · No se registró a: ${omitidos.join(' · ')}` : ''), omitidos.length ? 'error' : 'exito');
  cerrarModalBonos();
  const el = document.getElementById('bon-mes'); if(el) el.value = fecha.slice(0, 7);
  _renderBonos();
}

function eliminarHaber(id){
  const h = haberes_variables.find(x => x.id === id);
  if(h && _bloqueaPorMesCerrado(h.trabajador_rut, h.fecha)) return;
  if(!confirm('¿Eliminar esta bonificación?')) return;
  haberes_variables = haberes_variables.filter(x => x.id !== id);
  guardarHaberes();
  _renderBonos();
}

/* ════════════════════════════════════════════════════════
   HORAS EXTRAS
   ════════════════════════════════════════════════════════ */
function _heListaMes(){ return (jornada_especial || []).filter(j => j.periodo === _bonPeriodo() && j.tipo === 'hora_extra'); }

/* Monto de un registro (misma fórmula DT que la liquidación) */
function _montoHoraExtra(j){
  if(j.tipo !== 'hora_extra') return null;
  if(typeof _getContratoVigente !== 'function' || typeof _getSueldoBase !== 'function' || typeof _montoHorasExtra !== 'function') return null;
  const contrato = _getContratoVigente(j.trabajador_rut, j.periodo);
  const sueldoInfo = _getSueldoBase(j.trabajador_rut, j.periodo);
  if(!contrato || !sueldoInfo || !sueldoInfo.monto) return null;
  const hs = (j.fecha && typeof _horasSemanalesVigentes === 'function') ? _horasSemanalesVigentes(j.trabajador_rut, j.fecha, contrato) : _jornadaEfectiva(contrato.horas_semanales, j.periodo);
  const sueldo = (j.fecha && typeof _sueldoEnFecha === 'function') ? (_sueldoEnFecha(j.trabajador_rut, j.fecha) || sueldoInfo.monto) : sueldoInfo.monto;
  return _montoHorasExtra(sueldo, hs, j.horas, j.recargo);
}

/* Horas extra ya registradas de un trabajador en un rango */
function _heHoras(rut, desde, hasta, ignorarId, incluirSobreTope){
  // ✅ dic 2026 — las horas aprobadas "sobre el tope" no consumen el tope legal
  return (jornada_especial || []).filter(j => j.trabajador_rut === rut && j.tipo === 'hora_extra' && j.fecha >= desde && j.fecha <= hasta && j.id !== ignorarId && (incluirSobreTope || !j.sobre_tope))
    .reduce((s, j) => s + (parseFloat(j.horas) || 0), 0);
}

/* Tope legal disponible para un trabajador en una fecha.
   Devuelve { maxDia, disponible, yaDia, yaSemana, fueraJornada, motivo }. */
function _heTope(rut, fecha, ignorarId){
  const { inicio, fin } = _semanaDeFecha(fecha);
  const yaSemana = _heHoras(rut, inicio, fin, ignorarId);
  const yaDia = _heHoras(rut, fecha, fecha, ignorarId);
  const fueraJornada = !_esDiaLaboral(rut, fecha);
  let maxDia = 2, motivo = 'máx. 2 h en un día de su jornada (Art. 31)';
  if(fueraJornada){
    // Día fuera de la jornada: hasta 8 h, salvo que haya hecho horas
    // extra en CADA día de jornada de esa semana (entonces 2 h).
    const diasJornada = [];
    for(let i = 0; i < 7; i++){
      const f = new Date(Date.UTC(...inicio.split('-').map((v, k) => k === 1 ? v - 1 : +v)) + i * 864e5).toISOString().slice(0, 10);
      if(f !== fecha && _esDiaLaboral(rut, f)) diasJornada.push(f);
    }
    const todos = diasJornada.length > 0 && diasJornada.every(f => _heHoras(rut, f, f, ignorarId) > 0);
    maxDia = todos ? 2 : 8;
    motivo = todos ? 'máx. 2 h: ya hizo horas extra todos los días de jornada de esa semana'
                   : 'día fuera de su jornada: máx. 8 h (la colación no cuenta)';
  }
  const disponible = Math.max(0, Math.min(maxDia - yaDia, 12 - yaSemana));
  return { maxDia, disponible, yaDia, yaSemana, fueraJornada, motivo, semana: { inicio, fin } };
}

/* Valida un registro de horas extra. Devuelve { error } o { avisos: [] } */
function _validarHE(rut, fecha, horas, ignorarId, sobreTope){
  const nom = _nombreTrab(rut);
  const errC = _errorFechaFueraDeContrato(rut, fecha);
  if(errC) return { error: `${nom} ${errC}` };
  if(!(horas > 0)) return { error: 'Las horas deben ser mayores que 0' };
  const n = novedades.find(x => x.trabajador_rut === rut && x.fecha_inicio <= fecha && (x.fecha_fin || x.fecha_inicio) >= fecha && x.tipo !== 'permiso_horas');
  if(n) return { error: `${nom} tiene "${_labelNovedad(n.tipo, n)}" el ${_fmtFecha(fecha)}: no puede tener horas extra ese día (Art. 32)` };
  const tp = _heTope(rut, fecha, ignorarId);
  if(sobreTope) return { avisos: [] };   // ✅ dic 2026 — se pagan igual (Art. 32 / Art. 29); la causa queda registrada
  if(tp.yaDia + horas > tp.maxDia) return { error: `Tope legal: ${tp.motivo}. ${nom} ya tiene ${_fmtHoras(tp.yaDia)} ese día` };
  if(tp.yaSemana + horas > 12) return { error: `Tope legal: máx. 12 h extra por semana. ${nom} ya tiene ${_fmtHoras(tp.yaSemana)} entre el ${_fmtFecha(tp.semana.inicio)} y el ${_fmtFecha(tp.semana.fin)}` };
  const avisos = [];
  const dow = new Date(fecha + 'T12:00:00').getDay();
  const fer = typeof esFeriado === 'function' && esFeriado(fecha);
  if(dow === 0 || fer) avisos.push(`El ${_fmtFecha(fecha)} es ${fer ? 'feriado' : 'domingo'}: corresponde un día de descanso compensatorio (Art. 38).`);
  let marcas = [];
  try{ marcas = Datos.leer('asistencia_' + fecha, []); }catch{ marcas = []; }
  if(marcas.length && !marcas.some(x => x.rut === rut && x.hora_entrada)) avisos.push('No tiene marca de asistencia ese día (otros trabajadores sí marcaron).');
  return { avisos };
}

/* Registra (sin preguntar) un registro ya validado */
function _guardarHE(rut, fecha, horas, recargo, obs, origen, sobreTope){
  const j = {
    id: Date.now().toString() + Math.floor(Math.random() * 1000), trabajador_rut: rut, periodo: fecha.slice(0, 7),
    tipo: 'hora_extra', fecha, horas, recargo: recargo === '100' ? '100' : '50', observacion: obs || '',
    origen: origen || 'manual', registrado_por: sesionActiva?.usuario || 'admin',
    ...(sobreTope ? { sobre_tope: sobreTope } : {}),
  };
  jornada_especial.push(j);
  guardarJornadaEspecial();
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(rut, j.periodo);
  if(!_pactoVigenteHE(rut, fecha)) setTimeout(() => toast(`⚠️ ${_nombreTrab(rut)} no tiene pacto de horas extras vigente el ${_fmtFecha(fecha)}. Las horas se pagan igual; genera el pacto en la pestaña Pactos de horas extras.`, 'error'), 400);
  return j;
}

/* ✅ dic 2026 — Exceso de horas según la marca del día, calculado siempre
   desde la entrada y la salida con la regla actual de colación (no con el
   número guardado, que pudo quedar con una regla anterior). */
function _heExcesoMarca(rut, fecha){
  let marcas = [];
  try{ marcas = Datos.leer('asistencia_' + fecha, []) || []; }catch{ marcas = []; }
  const r = marcas.find(x => x.rut === rut && x.hora_entrada && x.hora_salida);
  if(!r) return null;
  const esperadas = _horasEsperadasDia(rut, fecha);
  if(esperadas === null) return null;
  const col = typeof _colacionMinutosTrabajador === 'function' ? _colacionMinutosTrabajador(rut, fecha) : 0;
  const trabajadas = calcularHoras(r.hora_entrada, r.hora_salida, col);
  const fuera = !_esDiaLaboral(rut, fecha);
  const exceso = Math.floor(((trabajadas || 0) - (fuera ? 0 : esperadas)) * 2 + 1e-6) / 2;
  return { exceso: Math.max(0, exceso), entrada: r.hora_entrada, salida: r.hora_salida, fuera };
}
/* Horas extra aprobadas desde Asistencia que no calzan con su marca. */
function _heDescalce(j){
  if(!j || j.origen !== 'asistencia' || j.tipo !== 'hora_extra' || j.sobre_tope) return null;
  const r = _heExcesoMarca(j.trabajador_rut, j.fecha);
  if(!r || Math.abs(r.exceso - (+j.horas || 0)) < 0.5) return null;
  const tp = _heTope(j.trabajador_rut, j.fecha, j.id);
  const propuesta = Math.min(r.exceso, tp.disponible);
  // ✅ dic 2026 — si no hay nada que actualizar (ya está en el tope) no es descalce:
  // lo que pasa del tope se ofrece en "Detectadas" como horas sobre el tope.
  if(Math.abs(propuesta - (+j.horas || 0)) < 0.5) return null;
  return { marca: r.exceso, propuesta, aprobadas: +j.horas || 0, entrada: r.entrada, salida: r.salida, tope: tp };
}
function _heDescalces(desde, hasta){
  return (jornada_especial || []).filter(j => j.tipo === 'hora_extra' && j.origen === 'asistencia' && j.fecha >= desde && j.fecha <= hasta)
    .map(j => { const d = _heDescalce(j); return d ? { ...d, id: j.id, fecha: j.fecha, rut: j.trabajador_rut, nombre: _nombreTrab(j.trabajador_rut) } : null; })
    .filter(Boolean);
}
function actualizarHEDesdeMarca(id){
  const j = (jornada_especial || []).find(x => x.id === id);
  const d = _heDescalce(j);
  if(!j || !d) return;
  if(_bloqueaPorMesCerrado(j.trabajador_rut, j.fecha)) return;
  if(d.propuesta <= 0){ toast(`⚠️ Sin margen: ${d.tope.motivo}`, 'error'); return; }
  const v = _validarHE(j.trabajador_rut, j.fecha, d.propuesta, j.id);
  if(v.error){ toast('⚠️ ' + v.error, 'error'); return; }
  const antes = j.horas;
  j.horas = d.propuesta;
  j.observacion = `Asistencia: ${d.entrada}–${d.salida}`;
  j.actualizado_desde_marca = { de: antes, el: new Date().toISOString(), por: sesionActiva?.usuario || 'admin' };
  guardarJornadaEspecial();
  if(typeof _avisoLiquidacionGenerada === 'function') _avisoLiquidacionGenerada(j.trabajador_rut, j.periodo);
  toast(`✅ ${_nombreTrab(j.trabajador_rut)} ${_fmtFecha(j.fecha)}: ${_fmtHoras(antes)} → ${_fmtHoras(d.propuesta)} extra`, 'exito');
  _renderBonos();
}

/* ── Detectadas en Asistencia ──────────────────────────── */
function _heDescartadas(){ try{ return Datos.leer(LOCAL_HE_DESCARTADAS, []) || []; }catch{ return []; } }
function _heDetectadas(){
  const p = _bonPeriodo(), hoy = hoyISO();
  const [y, m] = p.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const desc = new Set(_heDescartadas().map(d => d.rut + '|' + d.fecha));
  const out = [];
  for(let d = 1; d <= ultimo; d++){
    const fecha = `${p}-${String(d).padStart(2, '0')}`;
    if(fecha > hoy) break;
    let marcas = [];
    try{ marcas = Datos.leer('asistencia_' + fecha, []) || []; }catch{ marcas = []; }
    marcas.forEach(r => {
      if(!r?.rut || !r.hora_entrada || !r.hora_salida) return;
      if(desc.has(r.rut + '|' + fecha)) return;
      const yaReg = _heHoras(r.rut, fecha, fecha, null, true);
      const esperadas = _horasEsperadasDia(r.rut, fecha);
      if(esperadas === null) return;
      const col = typeof _colacionMinutosTrabajador === 'function' ? _colacionMinutosTrabajador(r.rut, fecha) : 0;
      // ✅ dic 2026 — siempre desde entrada y salida (no el número guardado)
      const trabajadas = calcularHoras(r.hora_entrada, r.hora_salida, col);
      const fuera = !_esDiaLaboral(r.rut, fecha);
      const exceso = Math.floor(((trabajadas || 0) - (fuera ? 0 : esperadas)) * 2 + 1e-6) / 2;
      if(exceso - yaReg < 0.5) return;
      if(_errorFechaFueraDeContrato(r.rut, fecha)) return;
      const tp = _heTope(r.rut, fecha);
      const pendiente = exceso - yaReg;
      const propuesta = Math.min(pendiente, tp.disponible);
      // Si ya hay horas aprobadas y aún cabe en el tope, es un descalce: se corrige con "Actualizar"
      if(yaReg > 0 && propuesta > 0) return;
      // Si ya se aprobó algo ese día y no queda margen, solo se ofrece lo que pasa del tope
      out.push({ rut: r.rut, fecha, entrada: r.hora_entrada, salida: r.hora_salida, exceso, yaReg, propuesta, sobreTope: Math.max(0, pendiente - propuesta), tope: tp, fuera });
    });
  }
  return out;
}
function _renderHEDetectadas(lista){
  const wrap = document.getElementById('he-detectadas-wrap');
  if(!wrap) return;
  if(!lista.length){ wrap.style.display = 'none'; wrap.innerHTML = ''; return; }
  const dn = f => ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'][new Date(f + 'T12:00:00').getDay()];
  wrap.style.display = '';
  wrap.innerHTML = `<div class="card-title" style="color:var(--t-aviso);"><i class="ti ti-clock-exclamation"></i> Detectadas en Asistencia · por aprobar (${lista.length})</div>
    <div class="tabla-wrap"><table class="tabla tabla-trab"><tbody>${lista.map(d => {
      const k = `${d.rut}|${d.fecha}`;
      const nota = (d.sobreTope > 0 ? `<span style="color:var(--t-peligro);">trabajó ${_fmtHoras(d.exceso)} extra${d.yaReg ? ` (aprobadas ${_fmtHoras(d.yaReg)})` : ''}: ${_fmtHoras(d.sobreTope)} sobre el máximo legal</span>` : '')
        || (d.fuera ? 'día fuera de su jornada' : '');
      return `<tr>
        ${_bonCeldaTrab(d.rut)}
        <td style="font-size:13.5px;">${_fmtFecha(d.fecha)} (${dn(d.fecha)})</td>
        <td style="font-size:13.5px;">${d.entrada}–${d.salida}</td>
        <td style="font-size:14.5px;font-weight:700;text-align:center;">${d.propuesta > 0 ? _fmtHoras(d.propuesta) + ' · 50%' : '—'}<div class="tf-rut">${nota}</div></td>
        <td style="white-space:nowrap;text-align:right;">
          ${d.propuesta > 0 ? `<button class="btn btn-primary btn-sm" onclick="aprobarHEDetectada('${k}')"><i class="ti ti-check"></i> Aprobar</button>` : ''}
          ${d.propuesta <= 0 && d.sobreTope > 0 ? `<button class="btn btn-primary btn-sm" onclick="abrirSobreTopeHE('${k}')" title="Se pagan igual (Art. 32); hay que indicar la causa"><i class="ti ti-alert-triangle"></i> Aprobar ${_fmtHoras(d.sobreTope)} sobre el tope</button>` : ''}
          <button class="btn btn-secondary btn-sm" onclick="descartarHEDetectada('${k}')">Descartar</button></td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}
/* ✅ dic 2026 — horas trabajadas por sobre el máximo legal: se pagan igual
   (DT: toda hora extraordinaria trabajada con conocimiento del empleador se
   remunera, aunque supere el límite). Se registra la causa: Art. 29 (fuerza
   mayor, caso fortuito, evitar accidentes, reparación impostergable) o
   exceso sin causa legal (infracción). */
function abrirSobreTopeHE(k){
  const [rut, fecha] = k.split('|');
  const d = _heDetectadas().find(x => x.rut === rut && x.fecha === fecha);
  if(!d || d.sobreTope <= 0) return;
  document.getElementById('bon-modal-titulo').textContent = 'Horas extra sobre el máximo legal';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div style="font-size:14.5px;margin-bottom:6px;"><strong>${_nombreTrab(rut)}</strong> · ${_fmtFecha(fecha)} · marcó ${d.entrada}–${d.salida}</div>
    <div style="font-size:14px;margin-bottom:12px;">Trabajó <strong>${_fmtHoras(d.exceso)}</strong> extra; el máximo es ${_fmtHoras(d.tope.maxDia)} (${d.tope.motivo}). Las <strong>${_fmtHoras(d.sobreTope)}</strong> que pasan del tope <strong>se pagan igual</strong> con recargo de 50%. Indica la causa:</div>
    <label class="bon-m-check" style="align-items:flex-start;"><input type="radio" name="he-st" value="art29" checked onchange="document.getElementById('he-st-det-wrap').style.display=''">
      <span><strong>Art. 29 — situación excepcional</strong><br><span class="tf-rut">Fuerza mayor o caso fortuito, evitar accidentes, o reparación impostergable de maquinaria o instalaciones. Solo lo indispensable y a continuación de la jornada.</span></span></label>
    <div id="he-st-det-wrap" class="f-group" style="margin:4px 0 8px 26px;"><input class="f-input" id="he-st-det" maxlength="160" placeholder="¿Qué pasó? Ej: corte de camino por lluvia, no podían salir del predio"></div>
    <label class="bon-m-check" style="align-items:flex-start;"><input type="radio" name="he-st" value="sin_causa" onchange="document.getElementById('he-st-det-wrap').style.display='none'">
      <span><strong>Exceso sin causa legal</strong><br><span class="tf-rut" style="color:var(--t-peligro);">Se pagan, pero exceder el máximo constituye infracción (multa). Corrige la práctica con el contratista.</span></span></label>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarSobreTopeHE('${k}')"><i class="ti ti-check"></i> Aprobar y pagar ${_fmtHoras(d.sobreTope)}</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
}
function guardarSobreTopeHE(k){
  const [rut, fecha] = k.split('|');
  const d = _heDetectadas().find(x => x.rut === rut && x.fecha === fecha);
  if(!d || d.sobreTope <= 0) return;
  if(_bloqueaPorMesCerrado(rut, fecha)) return;
  const causa = document.querySelector('input[name="he-st"]:checked')?.value || 'art29';
  const det = (document.getElementById('he-st-det')?.value || '').trim();
  if(causa === 'art29' && det.length < 5){ toast('⚠️ Describe brevemente la situación del Art. 29', 'error'); return; }
  const v = _validarHE(rut, fecha, d.sobreTope, null, true);
  if(v.error){ toast('⚠️ ' + v.error, 'error'); return; }
  const st = { causa, detalle: causa === 'art29' ? det : 'Exceso sin causa legal', por: sesionActiva?.usuario || 'admin', el: new Date().toISOString() };
  _guardarHE(rut, fecha, d.sobreTope, '50', `Sobre el tope · ${causa === 'art29' ? 'Art. 29: ' + det : 'sin causa legal'} · Asistencia: ${d.entrada}–${d.salida}`, 'asistencia', st);
  cerrarModalBonos();
  toast(`✅ ${_fmtHoras(d.sobreTope)} sobre el tope aprobadas a ${_nombreTrab(rut)}${causa === 'sin_causa' ? ' · queda registrada como infracción' : ''}`, 'exito');
  _renderBonos();
}
/* Días del mes en que la marca supera el máximo legal de horas extra */
function _heSobreTopeMes(periodo){
  const [y, m] = periodo.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate(), hoy = hoyISO(), out = [];
  for(let d = 1; d <= ultimo; d++){
    const fecha = `${periodo}-${String(d).padStart(2, '0')}`;
    if(fecha > hoy) break;
    let marcas = [];
    try{ marcas = Datos.leer('asistencia_' + fecha, []) || []; }catch{ marcas = []; }
    marcas.forEach(r => {
      if(!r?.rut || r.anulada || !r.hora_entrada || !r.hora_salida) return;
      const ex = _heExcesoMarca(r.rut, fecha);
      if(!ex || ex.exceso <= 0) return;
      const tp = _heTope(r.rut, fecha);
      if(ex.exceso > tp.maxDia) out.push({ rut: r.rut, fecha, exceso: ex.exceso, maxDia: tp.maxDia,
        registrada: (jornada_especial || []).some(j => j.trabajador_rut === r.rut && j.fecha === fecha && j.sobre_tope) });
    });
  }
  return out;
}

function aprobarHEDetectada(k){
  const [rut, fecha] = k.split('|');
  const d = _heDetectadas().find(x => x.rut === rut && x.fecha === fecha);
  if(!d || d.propuesta <= 0) return;
  if(_bloqueaPorMesCerrado(rut, fecha)) return;
  const v = _validarHE(rut, fecha, d.propuesta);
  if(v.error){ toast('⚠️ ' + v.error, 'error'); return; }
  _guardarHE(rut, fecha, d.propuesta, '50', `Asistencia: ${d.entrada}–${d.salida}`, 'asistencia');
  toast(`✅ ${_fmtHoras(d.propuesta)} extra aprobadas a ${_nombreTrab(rut)}` + (v.avisos.length ? ' · ' + v.avisos.join(' ') : ''), 'exito');
  _renderBonos();
}
/* Descartar pide el motivo (dic 2026): nada se borra sin explicación.
   1) Trabajó, pero no se pagan: queda descartada; la marca no cambia.
   2) La hora de salida está mal: lleva a Asistencia, a ese día y
      trabajador, para corregirla (motivo "Corrección de hora", queda en
      el historial). Al corregirla, sale sola de Detectadas. */
function descartarHEDetectada(k){
  const [rut, fecha] = k.split('|');
  const d = _heDetectadas().find(x => x.rut === rut && x.fecha === fecha);
  document.getElementById('bon-modal-titulo').textContent = 'Descartar horas extra detectadas';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div style="font-size:14.5px;margin-bottom:10px;"><strong>${_nombreTrab(rut)}</strong> · ${_fmtFecha(fecha)}${d ? ` · marcó ${d.entrada}–${d.salida} (exceso ${_fmtHoras(d.exceso)})` : ''}</div>
    <label class="bon-m-check" style="align-items:flex-start;"><input type="radio" name="he-desc" value="nopagar" checked>
      <span><strong>Trabajó, pero no se pagan como horas extra</strong><br><span class="tf-rut">Sale de la lista y la marca de Asistencia queda igual.</span></span></label>
    <label class="bon-m-check" style="align-items:flex-start;"><input type="radio" name="he-desc" value="corregir">
      <span><strong>La hora de salida está mal</strong><br><span class="tf-rut">Te lleva a Asistencia para corregirla (queda en el historial). Al corregirla, sale sola de esta lista.</span></span></label>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" onclick="_confirmarDescarteHE('${k}')"><i class="ti ti-check"></i> Continuar</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
}
function _confirmarDescarteHE(k){
  const [rut, fecha] = k.split('|');
  const op = document.querySelector('input[name="he-desc"]:checked')?.value || 'nopagar';
  cerrarModalBonos();
  if(op === 'corregir'){ irACorregirSalidaAsistencia(rut, fecha); return; }
  const l = _heDescartadas();
  l.push({ rut, fecha, motivo: 'Trabajó, pero no se pagan como horas extra', por: sesionActiva?.usuario || 'admin', el: new Date().toISOString() });
  Datos.guardar(LOCAL_HE_DESCARTADAS, l);
  toast('Horas extra descartadas: no se pagarán', 'exito');
  _renderBonos();
}
/* Abre Asistencia en ese día con la fila del trabajador en edición */
function irACorregirSalidaAsistencia(rut, fecha){
  irA('asistencia');
  setTimeout(() => {
    const dEl = document.getElementById('asist-fecha-desde'), hEl = document.getElementById('asist-fecha-hasta');
    if(dEl) dEl.value = fecha;
    if(hEl) hEl.value = fecha;
    if(typeof _filasEditandoAsist !== 'undefined') _filasEditandoAsist.clear();
    if(typeof habilitarEdicionAsistencia === 'function') habilitarEdicionAsistencia(rut); else cargarAsistencia();
    const fila = document.getElementById('fila-' + rut.replace(/\W/g, ''));
    if(fila){ fila.scrollIntoView?.({ block: 'center' }); fila.classList.add('fila-destacada'); }
    toast(`Corrige la hora de salida de ${_nombreTrab(rut)} y guarda con el motivo "Corrección de hora"`, 'exito');
  }, 60);
}

/* ── Tabla de registradas ──────────────────────────────── */
function renderJornada(){
  const tbody = document.getElementById('tbody-jornada');
  if(!tbody) return;
  const det = _heDetectadas().filter(d => _bonPasaFiltro(d.rut, 'jor'));
  _renderHEDetectadas(det);
  const regCard = tbody.closest('.card');
  if(regCard) regCard.style.display = _bonFiltro.jor === 'pend' ? 'none' : '';
  _bonAviso('jor-aviso-tarjeta', { desc: 'Día de descanso o feriado' }[_bonFiltro.jor], 'jor');
  if(_bonFiltro.jor === 'pend' && !det.length){
    const w = document.getElementById('he-detectadas-wrap');
    if(w){ w.style.display = ''; w.innerHTML = `<div style="text-align:center;padding:18px;color:var(--texto3);">✅ No hay horas extra por aprobar este mes <button type="button" class="ce-limpiar" onclick="_bonTarjeta('jor','pend')">Ver todas</button></div>`; }
  }
  let lista = _heListaMes().filter(j => _bonPasaFiltro(j.trabajador_rut, 'jor'));
  if(_bonFiltro.jor === 'desc') lista = lista.filter(j => !_esDiaLaboral(j.trabajador_rut, j.fecha));
  lista.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:28px;color:var(--texto3);">Sin horas extra registradas para los filtros en este mes</td></tr>`;
    return;
  }
  const dn = f => ['do', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá'][new Date(f + 'T12:00:00').getDay()];
  tbody.innerHTML = lista.map(j => {
    const m = _montoHoraExtra(j);
    const dow = new Date(j.fecha + 'T12:00:00').getDay();
    const fer = typeof esFeriado === 'function' && esFeriado(j.fecha);
    const extra = fer ? ' · feriado' : (dow === 0 ? ' · domingo' : (dow === 6 && !_esDiaLaboral(j.trabajador_rut, j.fecha) ? ' · sábado' : ''));
    const origen = (j.sobre_tope ? `<span class="badge" style="background:var(--t-peligro-sua,#fde8e8);color:var(--t-peligro);">Sobre el tope · ${j.sobre_tope.causa === 'art29' ? 'Art. 29' : 'sin causa legal'}</span> ` : '')
      + (j.origen === 'asistencia' ? '<span class="badge badge-verde">Asistencia</span>' : `<span class="badge badge-azul">Manual${extra}</span>`)
      + (_pactoVigenteHE(j.trabajador_rut, j.fecha) ? '' : ` <span class="badge badge-rojo" title="No tiene pacto de horas extras vigente ese día. Se pagan igual; genera el pacto en la pestaña Pactos.">Sin pacto</span>`);
    return `<tr>
      ${_bonCeldaTrab(j.trabajador_rut)}
      <td style="font-size:13.5px;">${_fmtFecha(j.fecha)} (${dn(j.fecha)})</td>
      <td style="font-size:14.5px;font-weight:600;text-align:center;">${_fmtHoras(j.horas)}${(() => { const dc = _heDescalce(j); return dc ? `<div style="font-size:12.5px;font-weight:400;color:var(--t-aviso);margin-top:2px;">La marca da ${_fmtHoras(dc.marca)} (aprobadas ${_fmtHoras(dc.aprobadas)})</div>${dc.propuesta > 0 && dc.propuesta !== dc.aprobadas ? `<button class="btn btn-secondary btn-sm" style="margin-top:4px;" onclick="actualizarHEDesdeMarca('${j.id}')">Actualizar a ${_fmtHoras(dc.propuesta)}</button>` : ''}` : ''; })()}</td>
      <td style="font-size:13.5px;text-align:center;">${j.recargo === '100' ? '100% pactado' : '50%'}</td>
      <td style="font-size:14.5px;font-weight:600;text-align:right;color:var(--t-ok);">${m !== null ? _fmtPesos(m) : '—'}</td>
      <td>${origen}${j.origen === 'asistencia' && extra ? `<div class="tf-rut">${extra.slice(3)}</div>` : ''}</td>
      <td class="wrap-ok" style="font-size:13.5px;color:var(--texto2);">${j.observacion || '—'}</td>
      <td><button class="btn btn-danger btn-sm" onclick="eliminarJornada('${j.id}')" title="Eliminar"><i class="ti ti-trash"></i></button></td>
    </tr>`;
  }).join('');
}

/* ── Ventana de registro manual ────────────────────────── */
function abrirModalHoraExtra(rut, fecha){
  const t = rut ? trabajadores.find(x => x.rut === rut) : null;
  document.getElementById('bon-modal-titulo').textContent = 'Registrar horas extra';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div class="f-group" style="position:relative;"><label class="form-label">Trabajador *</label>
      <input class="f-input" id="he-m-buscar" placeholder="Busca por nombre o RUT…" autocomplete="off" value="${t ? `${t.nombre} · ${t.rut}` : ''}" oninput="_heModalBuscar()">
      <input type="hidden" id="he-m-rut" value="${t ? t.rut : ''}">
      <div id="he-m-lista" class="aus-m-lista" style="display:none;"></div></div>
    <div class="form-grid" style="margin-top:10px;">
      <div class="f-group"><label class="form-label">Fecha *</label>
        <input class="f-input" type="date" id="he-m-fecha" value="${fecha || _bonFechaPropuesta()}" onchange="_heModalResumen()"></div>
      <div class="f-group"><label class="form-label">Horas extra *</label>
        <input class="f-input" type="number" id="he-m-horas" min="0.5" step="0.5" placeholder="0" oninput="_heModalResumen()"></div>
    </div>
    <label class="bon-m-check">
      <input type="checkbox" id="he-m-100"> Recargo de 100% pactado con el trabajador (si no, 50%: mínimo legal, Art. 32)</label>
    <div class="f-group" style="margin-top:10px;"><label class="form-label">Observación</label>
      <input class="f-input" id="he-m-obs" maxlength="160" placeholder="Motivo"></div>
    <div id="he-m-resumen" class="tf-rut" style="margin-top:8px;"></div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" onclick="guardarHoraExtraModal()"><i class="ti ti-check"></i> Guardar</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
  _heModalResumen();
  if(!t) setTimeout(() => document.getElementById('he-m-buscar')?.focus(), 50);
}
function _heModalBuscar(){
  const q = _normBusqTrab(document.getElementById('he-m-buscar').value), qRut = q.replace(/[.\-\s]/g, '');
  document.getElementById('he-m-rut').value = '';
  const lista = document.getElementById('he-m-lista');
  if(!q){ lista.style.display = 'none'; _heModalResumen(); return; }
  const res = _bonCandidatos().filter(t => _normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut))).slice(0, 8);
  lista.innerHTML = res.length ? res.map(t => `<div class="aus-m-op" onclick="_heModalElegir('${t.rut}')">${t.nombre} <span class="tf-rut" style="display:inline;">· ${t.rut}</span></div>`).join('') : '<div class="aus-m-op" style="color:var(--texto3);cursor:default;">Sin resultados</div>';
  lista.style.display = 'block';
  _heModalResumen();
}
function _heModalElegir(rut){
  const t = trabajadores.find(x => x.rut === rut);
  document.getElementById('he-m-rut').value = rut;
  document.getElementById('he-m-buscar').value = t ? `${t.nombre} · ${t.rut}` : rut;
  document.getElementById('he-m-lista').style.display = 'none';
  _heModalResumen();
}
function _heModalResumen(){
  const el = document.getElementById('he-m-resumen');
  if(!el) return;
  const rut = document.getElementById('he-m-rut')?.value || '';
  const fecha = document.getElementById('he-m-fecha')?.value || '';
  if(!rut || !fecha){ el.textContent = ''; return; }
  const tp = _heTope(rut, fecha);
  el.textContent = `Disponible ese día: ${_fmtHoras(tp.disponible)} (${tp.motivo}; lleva ${_fmtHoras(tp.yaSemana)} de 12 h en la semana).`;
}
function guardarHoraExtraModal(){
  if(_guardandoGL) return;
  const rut = document.getElementById('he-m-rut')?.value || '';
  const fecha = document.getElementById('he-m-fecha')?.value || '';
  const horas = parseFloat(String(document.getElementById('he-m-horas')?.value || '').replace(',', '.'));
  const recargo = document.getElementById('he-m-100')?.checked ? '100' : '50';
  const obs = (document.getElementById('he-m-obs')?.value || '').trim();
  if(!rut){ toast('⚠️ Elige al trabajador de la lista', 'error'); return; }
  if(!fecha){ toast('⚠️ Ingresa la fecha', 'error'); return; }
  if(_bloqueaPorMesCerrado(rut, fecha)) return;
  const v = _validarHE(rut, fecha, horas);
  if(v.error){ toast('⚠️ ' + v.error, 'error'); return; }
  if(v.avisos.length && !confirm(`⚠️ Revisa antes de registrar:\n\n• ${v.avisos.join('\n• ')}\n\n¿Registrar igual?`)) return;
  _guardandoGL = true;
  _guardarHE(rut, fecha, horas, recargo, obs, 'manual');
  _guardandoGL = false;
  toast('✅ Horas extra registradas', 'exito');
  cerrarModalBonos();
  const el = document.getElementById('bon-mes'); if(el) el.value = fecha.slice(0, 7);
  _renderBonos();
}

function eliminarJornada(id){
  const j = jornada_especial.find(x => x.id === id);
  if(j && _bloqueaPorMesCerrado(j.trabajador_rut, j.fecha)) return;
  if(!confirm('¿Eliminar este registro de horas extra?')) return;
  jornada_especial = jornada_especial.filter(x => x.id !== id);
  guardarJornadaEspecial();
  _renderBonos();
}

/* Compatibilidad con llamadas antiguas (aviso de Liquidaciones) */
function _bonIrA(tab, periodo, rut){
  switchTabBonos(tab);
  const el = document.getElementById('bon-mes'); if(el && periodo) el.value = periodo;
  const b = document.getElementById(tab === 'gl-jornada' ? 'jor-buscar' : 'hab-buscar'); if(b && rut) b.value = rut;
  _renderBonos();
}

/* ════════════════════════════════════════════════════════
   PACTOS DE HORAS EXTRAS (dic 2026)
   Art. 32: las horas extra se pactan por escrito, solo para necesidades
   temporales, con vigencia no superior a 3 meses, renovable. Art. 31:
   máximo 2 h por día. Sin pacto igual se pagan (Art. 32 inc. 2), pero se
   avisa para regularizar.
   ════════════════════════════════════════════════════════ */
const LOCAL_PACTOS_HE = 'agro_pactos_he';
let _phSeleccion = new Set();
function _pactosHE(){ try{ return Datos.leer(LOCAL_PACTOS_HE, []) || []; }catch{ return []; } }
function _guardarPactosHE(l){ Datos.guardar(LOCAL_PACTOS_HE, l); }
function _pactoVigenteHE(rut, fecha){ return _pactosHE().find(p => p.trabajador_rut === rut && p.desde <= fecha && p.hasta >= fecha) || null; }
function _phSumarDias(f, n){ const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
/* Último día permitido: 3 meses menos un día (02-01 → 01-04) */
function _phHastaMax(desde){
  const [y, m, d] = desde.split('-').map(Number);
  const ultimo = new Date(Date.UTC(y, m + 3, 0)).getUTCDate();
  const f = new Date(Date.UTC(y, m + 2, Math.min(d, ultimo)));
  f.setUTCDate(f.getUTCDate() - 1);
  return f.toISOString().slice(0, 10);
}
function _phContrato(rut, fecha){
  const t = trabajadores.find(x => x.rut === rut);
  return t && typeof _contratoEnFechaAsist === 'function' ? _contratoEnFechaAsist(t, fecha) : null;
}
function _phTerminoContrato(rut, fecha){
  const c = _phContrato(rut, fecha);
  return c && c.tipo !== 'indefinido' && c.fecha_termino ? c.fecha_termino : null;
}
function _phRenovado(p){ return _pactosHE().some(o => o.id !== p.id && o.trabajador_rut === p.trabajador_rut && o.desde > p.hasta && o.desde <= _phSumarDias(p.hasta, 1)); }
/* vigente · por_vencer (≤15 días) · vencido · futuro · renovado */
function _phEstado(p){
  const hoy = hoyISO();
  if(p.desde > hoy) return 'futuro';
  if(p.hasta < hoy) return _phRenovado(p) ? 'renovado' : 'vencido';
  const dias = Math.round((new Date(p.hasta + 'T12:00:00') - new Date(hoy + 'T12:00:00')) / 864e5);
  if(dias <= 15 && !_phRenovado(p) && p.hasta !== _phTerminoContrato(p.trabajador_rut, p.hasta)) return 'por_vencer';
  return 'vigente';
}
/* Trabajadores con horas extra del mes sin pacto vigente ese día */
function _phSinPactoMes(periodo){
  const m = {};
  (jornada_especial || []).filter(j => j.tipo === 'hora_extra' && j.periodo === periodo && !_pactoVigenteHE(j.trabajador_rut, j.fecha)).forEach(j => {
    const x = m[j.trabajador_rut] = m[j.trabajador_rut] || { rut: j.trabajador_rut, fechas: [], horas: 0 };
    x.fechas.push(j.fecha); x.horas += parseFloat(j.horas) || 0;
  });
  return Object.values(m).map(x => ({ ...x, fechas: x.fechas.sort() }));
}
function _phEmpresa(){ return document.getElementById('pac-empresa')?.value || (empresas_propias || [])[0]?.id || ''; }
function _phDeEmpresa(rut, empId){
  const t = trabajadores.find(x => x.rut === rut);
  return !empId || t?.empresa_propia_id === empId;
}
function _phPasaBuscar(rut){
  const t = trabajadores.find(x => x.rut === rut);
  const q = _normBusqTrab(document.getElementById('pac-buscar')?.value || '');
  if(!q) return true;
  const qRut = q.replace(/[.\-\s]/g, '');
  return _normBusqTrab(t?.nombre || '').includes(q) || (/^[0-9k]+$/.test(qRut) && String(rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
}
function _phConteo(){
  const emp = _phEmpresa();
  const l = _pactosHE().filter(p => (p.empresa_propia_id || '') === emp || (!p.empresa_propia_id && _phDeEmpresa(p.trabajador_rut, emp)));
  const c = { vigente: 0, por_vencer: 0, vencido: 0, sin: 0 };
  l.forEach(p => { const e = _phEstado(p); if(e === 'vigente' || e === 'futuro') c.vigente++; else if(c[e] !== undefined) c[e]++; });
  c.sin = _phSinPactoMes(_bonPeriodo()).filter(x => _phDeEmpresa(x.rut, emp)).length;
  return c;
}
const _PH_BADGE = {
  vigente: '<span class="badge badge-verde">Vigente</span>',
  futuro: '<span class="badge badge-azul">Desde su inicio</span>',
  renovado: '<span class="badge badge-gris">Renovado</span>',
  vencido: '<span class="badge badge-rojo">Vencido</span>',
};
function renderPactosHE(){
  const tbody = document.getElementById('tbody-pactos');
  if(!tbody) return;
  const emp = _phEmpresa();
  const filtro = _bonFiltro.pac || document.getElementById('pac-estado')?.value || '';
  _bonAviso('pac-aviso-tarjeta', { vigente: 'Vigentes', por_vencer: 'Por vencer', vencido: 'Vencidos', sin: 'Horas extra sin pacto' }[_bonFiltro.pac], 'pac');
  const hoy = hoyISO();
  const filas = [];
  if(!filtro || filtro === 'sin'){
    _phSinPactoMes(_bonPeriodo()).filter(x => _phDeEmpresa(x.rut, emp) && _phPasaBuscar(x.rut))
      .sort((a, b) => _nombreTrab(a.rut).localeCompare(_nombreTrab(b.rut))).forEach(x => {
        const fs = x.fechas.map(f => _fmtFecha(f).slice(0, 5));
        filas.push(`<tr>${_bonCeldaTrab(x.rut)}
          <td colspan="3" class="wrap-ok" style="font-size:13.5px;color:var(--t-peligro);">Sin pacto · ${_fmtHoras(x.horas)} extra en ${_AUS_MESES[+_bonPeriodo().slice(5) - 1].toLowerCase()} (${fs.slice(0, 5).join(', ')}${fs.length > 5 ? '…' : ''})</td>
          <td><span class="badge badge-rojo">Sin pacto</span></td>
          <td style="white-space:nowrap;"><button class="btn btn-primary btn-sm" onclick="abrirPactoDesdeSinPacto(['${x.rut}'])"><i class="ti ti-plus"></i> Generar pacto</button></td></tr>`);
      });
  }
  if(filtro !== 'sin'){
    const orden = { por_vencer: 0, vencido: 1, vigente: 2, futuro: 3, renovado: 4 };
    _pactosHE().filter(p => ((p.empresa_propia_id || '') === emp || (!p.empresa_propia_id && _phDeEmpresa(p.trabajador_rut, emp))) && _phPasaBuscar(p.trabajador_rut))
      .map(p => ({ p, e: _phEstado(p) }))
      .filter(({ e }) => !filtro || e === filtro || (filtro === 'vigente' && e === 'futuro'))
      .sort((a, b) => orden[a.e] - orden[b.e] || _nombreTrab(a.p.trabajador_rut).localeCompare(_nombreTrab(b.p.trabajador_rut)) || b.p.desde.localeCompare(a.p.desde))
      .forEach(({ p, e }) => {
        const dias = Math.round((new Date(p.hasta + 'T12:00:00') - new Date(hoy + 'T12:00:00')) / 864e5);
        const badge = e === 'futuro' ? `<span class="badge badge-azul">Comienza el ${_fmtFecha(p.desde).slice(0, 5)}</span>` : e === 'por_vencer' ? `<span class="badge badge-amarillo">${dias === 0 ? 'Vence hoy' : `Vence en ${dias} día${dias === 1 ? '' : 's'}`}</span>` : _PH_BADGE[e];
        const renovar = (e === 'por_vencer' || e === 'vencido' || e === 'vigente') ? `<button class="btn btn-secondary btn-sm" onclick="renovarPactoHE('${p.id}')" title="Renovar"><i class="ti ti-refresh"></i> Renovar</button>` : '';
        filas.push(`<tr>${_bonCeldaTrab(p.trabajador_rut)}
          <td style="font-size:13.5px;">${_fmtFecha(p.desde)}</td>
          <td style="font-size:13.5px;">${_fmtFecha(p.hasta)}</td>
          <td class="wrap-ok" style="font-size:13.5px;color:var(--texto2);">${p.motivo || 'General'}</td>
          <td>${badge}</td>
          <td style="white-space:nowrap;"><button class="btn btn-secondary btn-sm" onclick="imprimirPactoHE(['${p.id}'])" title="Ver / imprimir PDF"><i class="ti ti-file-type-pdf"></i> PDF</button>
            ${renovar}
            <button class="btn btn-danger btn-sm" onclick="eliminarPactoHE('${p.id}')" title="Eliminar"><i class="ti ti-trash"></i></button></td></tr>`);
      });
  }
  tbody.innerHTML = filas.join('') || `<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--texto3);">${_pactosHE().length ? 'Sin pactos para los filtros' : 'Aún no hay pactos. Usa <b>Generar pacto</b>.'}</td></tr>`;
}

/* ── Ventana Generar pacto ─────────────────────────────── */
function abrirModalPactoHE(ruts, desde){
  _phSeleccion = new Set(ruts || []);
  _selEnfoque['ph-m'] = !!(ruts && ruts.length);
  const emp = (ruts && ruts[0] && trabajadores.find(t => t.rut === ruts[0])?.empresa_propia_id) || _phEmpresa();
  const d0 = desde || hoyISO();
  document.getElementById('bon-modal-titulo').textContent = 'Generar pacto de horas extras';
  document.getElementById('bon-modal-cuerpo').innerHTML = `
    <div class="form-grid"><div class="f-group"><label class="form-label">Empresa *</label>
      <select class="f-input" id="ph-m-empresa" onchange="_phSeleccion.clear(); _phModalLista()">${(empresas_propias || []).map(e => `<option value="${e.id}" ${e.id === emp ? 'selected' : ''}>${e.nombre || e.razon_social}</option>`).join('')}</select></div></div>
    <div class="f-group" style="margin-top:10px;"><label class="form-label">Trabajadores * <span class="tf-rut" style="display:inline;" id="ph-m-cuenta"></span></label>
      <div class="tf-buscar" style="margin:0;"><i class="ti ti-search"></i><input class="f-input" id="ph-m-buscar" placeholder="Busca por nombre o RUT…" autocomplete="off" oninput="_phModalLista()"></div>
      <div style="display:flex;gap:8px;margin:6px 0;" id="ph-m-marcar">
        <button type="button" class="ce-limpiar" onclick="_phModalMarcar(true)">Marcar los de la lista</button>
        <button type="button" class="ce-limpiar" onclick="_phModalMarcar(false)">Quitar todos</button></div>
      <div id="ph-m-lista" class="bon-m-lista"></div></div>
    <div class="form-grid" style="margin-top:10px;">
      <div class="f-group"><label class="form-label">Desde *</label><input class="f-input" type="date" id="ph-m-desde" value="${d0}" onchange="_phDesdeCambio()"></div>
      <div class="f-group"><label class="form-label">Hasta * <span class="tf-rut" style="display:inline;">máx. 3 meses</span></label><input class="f-input" type="date" id="ph-m-hasta" value="${_phHastaMax(d0)}" max="${_phHastaMax(d0)}" onchange="_phModalNotas()"></div>
    </div>
    <div id="ph-m-notas" style="font-size:13px;color:var(--t-aviso);margin-top:4px;"></div>
    <div class="f-group" style="margin-top:10px;"><label class="form-label">Motivo específico <span class="tf-rut" style="display:inline;">(opcional)</span></label>
      <input class="f-input" id="ph-m-motivo" maxlength="160" placeholder="Opcional. Si lo dejas vacío, el pacto usa el texto general"></div>
    <div class="tf-rut" style="margin-top:8px;">Máximo 2 horas extra por día · recargo 50% · se pagan con la remuneración del mes.</div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
      <button class="btn btn-secondary" onclick="cerrarModalBonos()">Cancelar</button>
      <button class="btn btn-primary" id="ph-m-guardar" onclick="guardarPactoHEModal()"><i class="ti ti-file-type-pdf"></i> Generar pacto</button></div>`;
  document.getElementById('modal-bonos').style.display = 'flex';
  _phModalLista();
}
function _phCandidatos(){
  const emp = document.getElementById('ph-m-empresa')?.value || '';
  const desde = document.getElementById('ph-m-desde')?.value || hoyISO();
  return (trabajadores || []).filter(t => (!emp || t.empresa_propia_id === emp) && (_phContrato(t.rut, desde) || _phSeleccion.has(t.rut)))
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
function _phModalVisibles(){
  const q = _normBusqTrab(document.getElementById('ph-m-buscar')?.value || ''), qRut = q.replace(/[.\-\s]/g, '');
  return _selVisibles('ph-m', _phCandidatos().filter(t => !q || _normBusqTrab(t.nombre).includes(q) || (/^[0-9k]+$/.test(qRut) && String(t.rut).replace(/[.\-\s]/g, '').toLowerCase().includes(qRut))), _phSeleccion);
}
function _phModalLista(){
  const el = document.getElementById('ph-m-lista');
  if(!el) return;
  const vis = _phModalVisibles();
  el.innerHTML = vis.length ? vis.map(t => {
    const ult = _pactosHE().filter(p => p.trabajador_rut === t.rut).sort((a, b) => b.hasta.localeCompare(a.hasta))[0];
    return `<label class="bon-m-op"><input type="checkbox" ${_phSeleccion.has(t.rut) ? 'checked' : ''} onchange="_phModalToggle('${t.rut}', this.checked)"><span>${t.nombre}</span><span class="tf-rut">· ${t.rut}${ult ? ` (renovación, el anterior ${ult.hasta < hoyISO() ? 'venció' : 'vence'} el ${_fmtFecha(ult.hasta)})` : ''}</span></label>`;
  }).join('') : '<div style="color:var(--texto3);padding:8px;">Sin trabajadores con contrato en esa fecha</div>';
  const c = document.getElementById('ph-m-cuenta');
  if(c) c.textContent = `· ${_phSeleccion.size} seleccionado${_phSeleccion.size === 1 ? '' : 's'}`;
  _selAplicarEnfoque('ph-m', _phSeleccion, _phModalLista);
  const b = document.getElementById('ph-m-guardar');
  if(b) b.innerHTML = `<i class="ti ti-file-type-pdf"></i> Generar ${_phSeleccion.size > 1 ? _phSeleccion.size + ' pactos' : 'pacto'} (PDF)`;
  _phModalNotas();
}
function _phModalToggle(rut, on){ if(on) _phSeleccion.add(rut); else _phSeleccion.delete(rut); _phModalLista(); }
function _phModalMarcar(on){ if(on) _phModalVisibles().forEach(t => _phSeleccion.add(t.rut)); else _phSeleccion.clear(); _phModalLista(); }
function _phDesdeCambio(){
  const d = document.getElementById('ph-m-desde')?.value, h = document.getElementById('ph-m-hasta');
  if(d && h){ h.max = _phHastaMax(d); h.value = _phHastaMax(d); }
  _phModalLista();
}
/* Notas por trabajador: contrato que termina antes, pacto que se cruza */
/* Inicio del pacto para un trabajador: la fecha elegida, o el inicio de su
   contrato si empezó después (regularización desde la primera hora extra). */
function _phDesdeTrab(rut, desde, hasta){
  if(_phContrato(rut, desde)) return desde;
  const t = trabajadores.find(x => x.rut === rut);
  const c = (contratos || []).filter(c => (_mismoTrabajador(c.trabajador_id, t?.id) || c.trabajador_rut === rut) && c.fecha_inicio > desde && c.fecha_inicio <= hasta)
    .sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio))[0];
  return c ? c.fecha_inicio : null;
}
function _phNotasTrab(rut, desde, hasta){
  const n = [], nom = _nombreTrab(rut).split(' ').slice(0, 2).join(' ');
  const dW = _phDesdeTrab(rut, desde, hasta);
  if(!dW){ n.push({ tipo: 'sin_contrato', txt: `${nom} no tiene contrato en esas fechas.` }); return n; }
  if(dW !== desde) n.push({ tipo: 'inicio', txt: `${nom} empezó su contrato el ${_fmtFecha(dW)}: su pacto parte ese día.`, desde: dW });
  const term = _phTerminoContrato(rut, dW);
  if(term && term < hasta) n.push({ tipo: 'recorta', txt: `${nom} termina contrato el ${_fmtFecha(term)}: su pacto llega hasta esa fecha.`, hasta: term });
  const hW = term && term < hasta ? term : hasta;
  const cruces = _pactosHE().filter(p => p.trabajador_rut === rut && p.desde <= hW && p.hasta >= dW);
  // Adelantar: un solo pacto que empieza después y, adelantado, no pasa de 3 meses
  if(cruces.length === 1 && cruces[0].desde > dW && cruces[0].hasta <= _phHastaMax(dW)){
    const c = cruces[0];
    n.push({ tipo: 'adelanta', id: c.id, desde: dW, txt: `${nom} ya tiene un pacto del ${_fmtFecha(c.desde)} al ${_fmtFecha(c.hasta)}: se adelanta su inicio al ${_fmtFecha(dW)} (mantiene el término).` });
  } else if(cruces.length){
    const c = cruces[0];
    n.push({ tipo: 'cruce', txt: `${nom} ya tiene un pacto del ${_fmtFecha(c.desde)} al ${_fmtFecha(c.hasta)}: el nuevo debe empezar el ${_fmtFecha(_phSumarDias(c.hasta, 1))} o después.` });
  }
  return n;
}
function _phModalNotas(){
  const el = document.getElementById('ph-m-notas');
  if(!el) return;
  const desde = document.getElementById('ph-m-desde')?.value || '', hasta = document.getElementById('ph-m-hasta')?.value || '';
  if(!desde || !hasta){ el.innerHTML = ''; return; }
  const notas = [];
  if(desde < hoyISO()) notas.push('La fecha de inicio es anterior a hoy: el pacto debe firmarse antes de trabajar las horas extra.');
  [..._phSeleccion].forEach(r => _phNotasTrab(r, desde, hasta).forEach(x => notas.push(x.tipo === 'cruce' || x.tipo === 'sin_contrato' ? `<span style="color:var(--t-peligro);">${x.txt}</span>` : x.txt)));
  el.innerHTML = notas.map(x => `<div>${x}</div>`).join('');
}
function guardarPactoHEModal(){
  const ruts = [..._phSeleccion];
  const emp = document.getElementById('ph-m-empresa')?.value || '';
  const desde = document.getElementById('ph-m-desde')?.value || '';
  const hasta = document.getElementById('ph-m-hasta')?.value || '';
  const motivo = (document.getElementById('ph-m-motivo')?.value || '').trim();
  if(!ruts.length){ toast('⚠️ Marca al menos un trabajador', 'error'); return; }
  if(!desde || !hasta){ toast('⚠️ Indica desde y hasta cuándo rige el pacto', 'error'); return; }
  if(hasta < desde){ toast('⚠️ La fecha "Hasta" es anterior a "Desde"', 'error'); return; }
  if(hasta > _phHastaMax(desde)){ toast(`⚠️ El pacto no puede durar más de 3 meses: máximo hasta el ${_fmtFecha(_phHastaMax(desde))} (Art. 32)`, 'error'); return; }
  const lista = _pactosHE(), ids = [], omitidos = [];
  let adelantados = 0;
  ruts.forEach((rut, k) => {
    const nom = _nombreTrab(rut).split(' ').slice(0, 2).join(' ');
    const notas = _phNotasTrab(rut, desde, hasta);
    if(notas.some(x => x.tipo === 'sin_contrato')){ omitidos.push(nom + ' (sin contrato en esas fechas)'); return; }
    if(notas.some(x => x.tipo === 'cruce')){ omitidos.push(nom + ' (ya tiene pacto en esas fechas)'); return; }
    const dW = notas.find(x => x.tipo === 'inicio')?.desde || desde;
    const ad = notas.find(x => x.tipo === 'adelanta');
    if(ad){
      const p = lista.find(x => x.id === ad.id);
      p.desde = dW; p.fecha_firma = dW; p.adelantado_el = new Date().toISOString();
      if(motivo && !p.motivo) p.motivo = motivo;
      ids.push(p.id); adelantados++;
      if(typeof registrarDocumentoCarpeta === 'function') registrarDocumentoCarpeta({ trabajador_rut: rut, empresa_propia_id: p.empresa_propia_id, tipo: 'pacto_he',
        folio: p.folio, fecha_firma: dW, ref_id: 'phe:' + p.id, descripcion: `Pacto de horas extras del ${_fmtFecha(dW)} al ${_fmtFecha(p.hasta)}${p.motivo ? ' — ' + p.motivo : ''}` });
      return;
    }
    const h = notas.find(x => x.tipo === 'recorta')?.hasta || hasta;
    const id = Date.now().toString() + '-' + k;
    const folio = 'PH-' + Math.abs([...(rut + id)].reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)).toString(36).toUpperCase().slice(0, 6);
    const empT = _phContrato(rut, dW)?.empresa_propia_id || trabajadores.find(t => t.rut === rut)?.empresa_propia_id || emp;
    const p = { id, folio, trabajador_rut: rut, empresa_propia_id: empT, desde: dW, hasta: h, motivo, max_dia: 2, recargo: 50,
      fecha_firma: dW, creado_por: sesionActiva?.usuario || 'admin', creado_el: new Date().toISOString() };
    lista.push(p); ids.push(id);
    if(typeof registrarDocumentoCarpeta === 'function') registrarDocumentoCarpeta({ trabajador_rut: rut, empresa_propia_id: empT, tipo: 'pacto_he',
      folio, fecha_firma: dW, ref_id: 'phe:' + id, descripcion: `Pacto de horas extras del ${_fmtFecha(dW)} al ${_fmtFecha(h)}${motivo ? ' — ' + motivo : ''}` });
  });
  if(!ids.length){ toast('⚠️ No se generó ningún pacto: ' + omitidos.join(' · '), 'error'); return; }
  _guardarPactosHE(lista);
  const nuevos = ids.length - adelantados;
  toast(`✅ ${[nuevos ? (nuevos === 1 ? '1 pacto generado' : nuevos + ' pactos generados') : '', adelantados ? (adelantados === 1 ? '1 pacto adelantado' : adelantados + ' pactos adelantados') : ''].filter(Boolean).join(' · ')}` + (omitidos.length ? ` · No se generó a: ${omitidos.join(' · ')}` : ''), omitidos.length ? 'error' : 'exito');
  cerrarModalBonos();
  const se = document.getElementById('pac-empresa'); if(se) se.value = emp;
  _renderBonos();
  imprimirPactoHE(ids);
}
/* Desde la alerta o la fila "Sin pacto": propone la primera hora extra sin pacto */
function abrirPactoDesdeSinPacto(ruts, periodo){
  const per = periodo || _bonPeriodo();
  const fechas = _phSinPactoMes(per).filter(x => ruts.includes(x.rut)).flatMap(x => x.fechas).sort();
  abrirModalPactoHE(ruts, fechas[0] || hoyISO());
}
function renovarPactoHE(id){
  const p = _pactosHE().find(x => x.id === id);
  if(!p) return;
  const d = p.hasta < hoyISO() ? hoyISO() : _phSumarDias(p.hasta, 1);
  abrirModalPactoHE([p.trabajador_rut], d);
  const m = document.getElementById('ph-m-motivo'); if(m) m.value = p.motivo || '';
}
function eliminarPactoHE(id){
  const p = _pactosHE().find(x => x.id === id);
  if(!p) return;
  if(!confirm(`¿Eliminar el pacto de horas extras de ${_nombreTrab(p.trabajador_rut)} (${_fmtFecha(p.desde)} al ${_fmtFecha(p.hasta)})? También se quita de su carpeta.`)) return;
  _guardarPactosHE(_pactosHE().filter(x => x.id !== id));
  if(typeof carpeta !== 'undefined'){ carpeta = carpeta.filter(d => !(d.tipo === 'pacto_he' && d.ref_id === 'phe:' + id)); if(typeof guardarCarpeta === 'function') guardarCarpeta(); }
  toast('Pacto eliminado', 'exito');
  _renderBonos();
}

/* ── Documento ─────────────────────────────────────────── */
function _docPactoHEHTML(id){
  const p = _pactosHE().find(x => x.id === id);
  if(!p) return '';
  const { t, emp } = _desPartes(p.trabajador_rut, p.desde.slice(0, 7));
  const c = _phContrato(p.trabajador_rut, p.desde);
  const hs = c ? parseFloat(String(c.horas_semanales || '').replace(',', '.')) : NaN;
  const jornada = isFinite(hs) && hs > 0 ? `de ${String(hs).replace('.', ',')} horas semanales` : 'pactada en su contrato de trabajo';
  const contTxt = c ? `contrato de trabajo de fecha ${_fmtFecha(c.fecha_firma || c.fecha_inicio)}` : 'contrato de trabajo vigente';
  const cl = [
    ['Antecedentes', `El Trabajador presta servicios al Empleador en virtud de su ${contTxt}, con una jornada ordinaria ${jornada}.`],
    ['Necesidad temporal', p.motivo
      ? `Las partes acuerdan que el Trabajador podrá laborar horas extraordinarias para atender la siguiente necesidad o situación temporal de la empresa: <b>${p.motivo}</b>.`
      : 'Las partes acuerdan que el Trabajador podrá laborar hasta dos horas extraordinarias diarias cuando se verifiquen necesidades o situaciones temporales de la empresa que lo requieran.'],
    ['Vigencia', `El presente pacto rige desde el <b>${_desFechaLarga(p.desde)}</b> hasta el <b>${_desFechaLarga(p.hasta)}</b>, ambas fechas inclusive, plazo que no excede de tres meses. Podrá renovarse por acuerdo escrito de las partes, conforme al artículo 32 del Código del Trabajo.`],
    ['Límite diario', 'Las horas extraordinarias no podrán exceder de dos horas por día, conforme al artículo 31 del Código del Trabajo, salvo los casos del artículo 29 del mismo Código.'],
    ['Remuneración', 'Las horas extraordinarias se pagarán con un recargo del 50% sobre el sueldo convenido para la jornada ordinaria, y se liquidarán y pagarán conjuntamente con las remuneraciones ordinarias del respectivo período.'],
    ['Registro', 'Las horas extraordinarias trabajadas quedarán consignadas en el sistema de registro y control de asistencia del Empleador.'],
    ['Ejemplares', 'El presente pacto se firma en dos ejemplares de igual tenor, quedando uno en poder de cada parte.'],
  ];
  return `<div class="pag">
<div class="doc">DOC. N° ${p.folio || '—'} · ${(t.nombre || '').toUpperCase()} · RUT ${p.trabajador_rut} · EMITIDO EL ${_fmtFecha(p.fecha_firma || p.desde)}</div>
<h1>PACTO DE HORAS EXTRAORDINARIAS</h1><div class="sub">Artículos 31 y 32 del Código del Trabajo</div>
<p>En la ciudad de ${emp.ciudad || '______________'}, a ${_desFechaLarga(p.fecha_firma || p.desde)}, entre la empresa <b>${emp.razon_social || '______________'}</b>, RUT ${emp.rut || '___________'}, representada legalmente por don(ña) ${emp.representante || '______________'}, cédula de identidad ${emp.rut_representante || '___________'}, ambos domiciliados en ${emp.direccion || '______________'}, en adelante "el Empleador"; y don(ña) <b>${t.nombre || '______________'}</b>, RUT ${p.trabajador_rut}${t.domicilio ? `, con domicilio en ${t.domicilio}` : ''}, en adelante "el Trabajador", se acuerda lo siguiente:</p>
${cl.map(([tit, txt], i) => `<h2>${_DES_ORD[i]} — ${tit}</h2><p>${txt}</p>`).join('\n')}
<div class="firmas"><div>${emp.representante || '______________'}<br>RUT ${emp.rut_representante || '___________'}<br>p.p. ${emp.razon_social || ''}<br><b>EMPLEADOR</b></div><div>${t.nombre || ''}<br>RUT ${p.trabajador_rut}<br><b>TRABAJADOR</b></div></div>
</div>`;
}
function imprimirPactoHE(ids){
  const h = (ids || []).map(_docPactoHEHTML).join('');
  if(h) _desAbrirVentana('Pacto de horas extraordinarias', h);
}
function imprimirPactoHEPorRef(ref){
  const id = String(ref || '').replace(/^phe:/, '');
  if(!_pactosHE().some(x => x.id === id)){ toast('⚠️ El pacto de este documento ya no existe', 'error'); return; }
  imprimirPactoHE([id]);
}
