/* ════ CONTRATOS ════ */

function cargarContratos(){
  try{ contratos = Datos.leer(LOCAL_C, null)  || []; } catch{ contratos = []; }
  try{ anexos    = Datos.leer(LOCAL_AN, null) || []; } catch{ anexos    = []; }
  _migrarNumerosContratoRetroactivo();
  if(typeof _aplicarAnexosVigentes === 'function' && typeof trabajadores !== 'undefined') _aplicarAnexosVigentes();
}

function guardarContratos(){
  Datos.guardar(LOCAL_C, contratos);
  Datos.guardar(LOCAL_AN, anexos);
}

/* Nº de Contrato correlativo, independiente por Empresa Contratista (cada
   empresa tiene su propio RUT, aunque compartan dueño) — se guarda aparte en
   localStorage, no en el objeto contrato, para no perder el conteo si un
   contrato se borra. */
function _siguienteNumeroContrato(epId){
  const key = 'contrato_numero_contador';
  const contador = Datos.leer(key, {});
  const ep = epId || 'sin-empresa';
  contador[ep] = (contador[ep] || 0) + 1;
  Datos.guardar(key, contador);
  return contador[ep];
}

/* Asigna Nº de Contrato a los contratos creados antes de este cambio, que no
   tienen numero_contrato — en el orden en que ya están guardados (orden de
   creación), agrupados por Empresa Contratista. Idempotente: solo toca los
   que todavía no tienen número, así que es seguro llamarla siempre al cargar. */
function _migrarNumerosContratoRetroactivo(){
  const pendientes = contratos.filter(c => !c.numero_contrato);
  if(!pendientes.length) return;
  const key = 'contrato_numero_contador';
  const contador = Datos.leer(key, {});
  pendientes.forEach(c => {
    const ep = c.empresa_propia_id || 'sin-empresa';
    contador[ep] = (contador[ep] || 0) + 1;
    c.numero_contrato = contador[ep];
  });
  Datos.guardar(key, contador);
  guardarContratos();
}

/* Generador de jornada día por día — base común reutilizada por Contrato
   Individual, Contrato Masivo y el anexo de Cambio de Jornada. idFn(tipo, i)
   arma el id real de cada input ('dia' | 'dia-ini' | 'dia-fin', índice del
   día 0-6) — cada llamador mantiene su propio esquema de ids para no romper
   nada que ya dependa de ellos (Masivo, por ejemplo, ya tenía el suyo). */
/* ✅ dic 2026 — colación en minutos desde cualquier texto guardado
   ("60", "30 minutos", "1 hora", "1,5 horas"). Antes "1 hora" se leía como 1 minuto. */
function _colacionMinutos(v){
  const t = String(v ?? '').toLowerCase().replace(',', '.');
  const n = parseFloat(t);
  if(!isFinite(n)) return 0;
  return /hora/.test(t) ? Math.round(n * 60) : Math.round(n);
}
/* Horario por defecto que suma 42 h según la colación: entrada 08:00,
   lunes y martes 9 h efectivas, miércoles a viernes 8 h (máx. 9 h diarias). */
function jornadaDefectoPorColacion(colMin){
  const c = _colacionMinutos(colMin) || 0;
  const hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const ini = 8 * 60, largo = hhmm(ini + 9 * 60 + c), corto = hhmm(ini + 8 * 60 + c);
  return {
    'Lunes':{activo:true,inicio:'08:00',fin:largo}, 'Martes':{activo:true,inicio:'08:00',fin:largo},
    'Miércoles':{activo:true,inicio:'08:00',fin:corto}, 'Jueves':{activo:true,inicio:'08:00',fin:corto},
    'Viernes':{activo:true,inicio:'08:00',fin:corto}, 'Sábado':{activo:false,inicio:'',fin:''}, 'Domingo':{activo:false,inicio:'',fin:''},
  };
}
/* Línea de control bajo el horario: total semanal y máximo diario. */
function _controlJornada(elId, j, colMin){
  const el = document.getElementById(elId);
  if(!el) return;
  const c = (_colacionMinutos(colMin) || 0) / 60;
  let total = 0; const largos = []; let maxDia = 0;
  DIAS_JORNADA.forEach(d => {
    const x = j?.[d];
    if(!x?.activo || !x.inicio || !x.fin) return;
    const h = calcularHoras(x.inicio, x.fin, (c * 60)) || 0;
    total += h; maxDia = Math.max(maxDia, h);
    if(h > 10) largos.push(`${d} ${String(Math.round(h * 10) / 10).replace('.', ',')} h`);
  });
  total = Math.round(total * 10) / 10;
  const fmt = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const tope = typeof _jornadaMaximaLegal === 'function' ? _jornadaMaximaLegal(document.getElementById('c-fecha-firma')?.value || hoyISO()) : 42;
  const problemas = [];
  if(total > tope) problemas.push(`suma ${fmt(total)} h semanales (máximo ${tope} h)`);
  if(largos.length) problemas.push(`más de 10 h ordinarias en: ${largos.join(', ')}`);
  el.innerHTML = !total ? '' : problemas.length
    ? `<span style="color:var(--t-peligro);font-weight:600;">⚠️ ${problemas.join(' · ')}</span>`
    : `<span style="color:var(--t-ok);font-weight:600;">✅ Total ${fmt(total)} h semanales · máximo ${fmt(maxDia)} h diarias</span>`;
}

function _renderJornadaDiasBase(contenedorId, idFn, jornadaGuardada, onChangeAttr){
  const cont = document.getElementById(contenedorId);
  if(!cont) return;
  const g = jornadaGuardada || jornadaDefectoPorColacion(60);

  cont.innerHTML = DIAS_JORNADA.map((dia,i) => {
    const d   = g[dia] || {};
    const act = d.activo !== undefined ? d.activo : i < 5;
    const ini = d.inicio || (i < 5 ? '08:00' : '');
    const fin = d.fin    || (i < 5 ? '18:00' : '');
    const idAct = idFn('dia', i), idIni = idFn('dia-ini', i), idFin = idFn('dia-fin', i);
    return `
      <div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:${i<6?'1px solid var(--borde)':'none'};background:${act?'var(--t-ok-sua)':'#fff'};">
        <input type="checkbox" id="${idAct}" ${act?'checked':''} onchange="${onChangeAttr}" style="width:16px;height:16px;accent-color:var(--verde);cursor:pointer;">
        <label for="${idAct}" style="flex:1;font-size:14.5px;font-weight:500;color:var(--texto);cursor:pointer;text-transform:none;letter-spacing:0;">${dia}</label>
        <input type="time" id="${idIni}" value="${ini}" onchange="${onChangeAttr}" style="width:95px;padding:4px 7px;font-size:13.5px;">
        <span style="color:var(--texto3);font-size:13.5px;">–</span>
        <input type="time" id="${idFin}" value="${fin}" onchange="${onChangeAttr}" style="width:95px;padding:4px 7px;font-size:13.5px;">
      </div>`;
  }).join('');
}

function _leerJornadaDiasBase(idFn, colacionMin){
  const j = {};
  let totalHoras = 0;
  const colHoras = (colacionMin||0) / 60;

  DIAS_JORNADA.forEach((dia,i) => {
    const act = document.getElementById(idFn('dia', i))?.checked || false;
    const ini = document.getElementById(idFn('dia-ini', i))?.value || '';
    const fin = document.getElementById(idFn('dia-fin', i))?.value || '';
    j[dia] = { activo: act, inicio: ini, fin: fin };
    if(act && ini && fin){
      // ✅ dic 2026 — misma regla que Asistencia y la validación legal: la colación
      // se descuenta antes de redondear (antes 08:00–17:45 con 45 min daba 9,05 h)
      const h = calcularHoras(ini, fin, colacionMin);
      if(h) totalHoras += h;
    }
  });
  return { jornada: j, totalHoras: Math.round(totalHoras*10)/10 };
}

function renderJornadaDias(jornadaGuardada){
  const cont = document.getElementById('jornada-dias');
  const colMin = _colacionMinutos(document.getElementById('c-colacion')?.value) || 60;
  _renderJornadaDiasBase('jornada-dias', (tipo,i) => `${tipo}-${i}`, jornadaGuardada || jornadaDefectoPorColacion(colMin),
    "document.getElementById('jornada-dias').dataset.defecto='';onJornadaChange()");
  if(cont) cont.dataset.defecto = jornadaGuardada ? '' : '1';
  onJornadaChange();
}
/* Al cambiar la colación: si el horario sigue siendo el de defecto, se
   rearma para que siga sumando 42 h; si se editó a mano, solo se recalcula. */
function onColacionChange(){
  const cont = document.getElementById('jornada-dias');
  if(cont && cont.dataset.defecto === '1') renderJornadaDias(null);
  else onJornadaChange();
  actualizarPrevia();
}
/* Pone la colación guardada en la lista (agrega la opción si no es 30/45/60). */
function _setColacionSelect(id, valor){
  const sel = document.getElementById(id);
  if(!sel) return;
  const m = _colacionMinutos(valor);
  if(!m){ sel.value = '60'; return; }
  if(![...sel.options].some(o => o.value === String(m))){
    const o = document.createElement('option'); o.value = String(m); o.textContent = `${m} minutos`; sel.appendChild(o);
  }
  sel.value = String(m);
}

function leerJornadaDias(){
  // Leer colación en horas (puede venir como "30 minutos", "60", "1 hora", etc.)
  const colRaw = document.getElementById('c-colacion')?.value || '';
  const colMin = _colacionMinutos(colRaw);
  return _leerJornadaDiasBase((tipo,i) => `${tipo}-${i}`, colMin);
}

/* Tercera instancia — anexo "Cambio de Jornada". No descuenta colación acá
   (la colación queda pactada en el contrato base, el anexo solo cambia
   horarios), así que horas_semanales de este helper es solo informativo. */
function _renderJornadaAnexo(jornadaGuardada){
  _renderJornadaDiasBase('anx-jornada-dias', (tipo,i) => `anx-${tipo}-${i}`, jornadaGuardada, 'actualizarPreviaAnexo()');
}

function _leerJornadaAnexo(){
  return _leerJornadaDiasBase((tipo,i) => `anx-${tipo}-${i}`, 0);
}

function resumenJornadaTexto(){
  return _distribucionEnPalabras(leerJornadaDias().jornada);
}

/* Distribución de la jornada redactada para el contrato, agrupando días
   seguidos con el mismo horario: "lunes a viernes, de 08:00 a 16:54 horas" o
   "lunes y martes, de 08:00 a 18:00 horas; miércoles a viernes, de 08:00 a 17:00 horas". */
function _distribucionEnPalabras(j){
  const tramos = [];
  DIAS_JORNADA.forEach((d, i) => {
    const x = j?.[d];
    if(!x?.activo) return;
    const hor = (x.inicio && x.fin) ? `de ${x.inicio} a ${x.fin} horas` : 'sin horario';
    const ult = tramos[tramos.length - 1];
    if(ult && ult.hor === hor && ult.hasta === i - 1){ ult.hasta = i; ult.dias.push(d); }
    else tramos.push({ hor, desde: i, hasta: i, dias: [d] });
  });
  if(!tramos.length) return 'Sin días asignados';
  const txt = tramos.map(t => {
    const ds = t.dias.map(d => d.toLowerCase());
    const dias = ds.length === 1 ? ds[0] : ds.length === 2 ? `${ds[0]} y ${ds[1]}` : `${ds[0]} a ${ds[ds.length-1]}`;
    return `${dias}, ${t.hor}`;
  }).join('; ');
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

/* Días marcados sin hora de inicio o término (el contrato debe indicar el horario). */
function _diasSinHorario(j){
  return DIAS_JORNADA.filter(d => j?.[d]?.activo && !(j[d].inicio && j[d].fin));
}

function _avisoHorarioJornada(avisoId, j){
  const el = document.getElementById(avisoId);
  if(!el) return;
  const faltan = _diasSinHorario(j);
  el.style.display = faltan.length ? 'block' : 'none';
  el.innerHTML = faltan.length
    ? `<i class="ti ti-alert-triangle"></i> Falta la hora de inicio o de término en: <strong>${faltan.join(', ')}</strong>. El contrato debe indicar el horario de cada día.`
    : '';
}

function onJornadaChange(){
  const { totalHoras } = leerJornadaDias();
  const horasEl = document.getElementById('c-horas');
  const distEl  = document.getElementById('c-distribucion');
  if(horasEl) horasEl.value = totalHoras;
  if(distEl)  distEl.value  = resumenJornadaTexto();
  _avisoHorarioJornada('c-aviso-horario', leerJornadaDias().jornada);
  _controlJornada('c-control-jornada', leerJornadaDias().jornada, document.getElementById('c-colacion')?.value);
  actualizarPrevia();
}

function initContratos(rutPreseleccionado){
  cargarLocal();
  cargarContratos();
  poblarSelectsEmpresaPropia();
  poblarSelectTrabajadoresContrato();
  poblarSelectAnexoTrabajador();
  actualizarBadgesContratos();
  if(!rutPreseleccionado){
    limpiarContrato();
    switchTabContratos('ct-individual');
  } else {
    switchTabContratos('ct-individual');
    const t   = trabajadores.find(x => x.rut === rutPreseleccionado);
    const sel = document.getElementById('c-trabajador');
    if(sel && t){ sel.value = t.id; precargarContrato(); }
  }
  renderJornadaDias();
  if(rutPreseleccionado) _tomarBasePrevia();
}

function poblarSelectTrabajadoresContrato(){
  const sel = document.getElementById('c-trabajador');
  if(!sel) return;
  const val = sel.value;

  sel.innerHTML = '<option value="">— Seleccionar trabajador —</option>' +
    trabajadores.map(t => {
      const yaTiene = contratos.some(c => _mismoTrabajador(c.trabajador_id, t.id));
      return `<option value="${t.id}">${yaTiene ? '✓ ' : ''}${t.nombre} — ${t.rut}</option>`;
    }).join('');

  if(val) sel.value = val;
  _actualizarContadorContratos();
  _renderListaVisualTrabajadorContrato();
}

function _renderListaVisualTrabajadorContrato(){
  const cont = document.getElementById('lista-visual-trabajador-contrato');
  if(!cont) return;

  const buscar  = (document.getElementById('ct-buscar-visual')?.value || '').toLowerCase().trim();
  const valActual = document.getElementById('c-trabajador')?.value || '';
  const epFiltro  = document.getElementById('c-empresa-propia')?.value || '';

  let lista = trabajadores.slice();

  if(epFiltro){
    lista = lista.filter(t => (t.empresa_propia_id || '') === epFiltro);
  }

  // ✅ Punto 14 del reporte de Contratos — Individual (igual que Masivo)
  // ya no muestra trabajadores que ya tienen contrato. Editar un contrato
  // existente se hace exclusivamente desde "Contratos Emitidos" — así
  // quedó definido en una sesión anterior, para no arriesgar
  // sobrescrituras accidentales desde la pantalla de creación.
  lista = lista.filter(t => !contratos.some(c => _mismoTrabajador(c.trabajador_id, t.id)));

  if(buscar){
    lista = lista.filter(t => t.nombre?.toLowerCase().includes(buscar) || t.rut?.toLowerCase().includes(buscar));
  }
  lista.sort((a,b) => a.nombre?.localeCompare(b.nombre));

  if(!lista.length){
    cont.innerHTML = `<div style="padding:18px;text-align:center;color:var(--texto3);font-size:14.5px;">Sin trabajadores pendientes de contrato${epFiltro ? ' en esta empresa' : ''}.</div>`;
    return;
  }

  cont.innerHTML = lista.map(t => {
    const seleccionado  = valActual === t.id;
    // ✅ Columna "Fecha de Ingreso" agregada a pedido — mismo criterio
    // ya usado en el panel de "Datos Precargados" (t.fecha_ingreso),
    // ahora visible también acá arriba, antes de elegir al trabajador.
    return `<div onclick="_seleccionarTrabajadorContratoVisual('${t.id}')"
        style="display:grid;grid-template-columns:28px 1fr 130px 180px 130px;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;
        border-bottom:1px solid var(--borde);background:${seleccionado?'var(--t-acento-sua)':'#fff'};"
        onmouseover="this.style.background='${seleccionado?'var(--t-acento-sua)':'#F5F8F9'}'"
        onmouseout="this.style.background='${seleccionado?'var(--t-acento-sua)':'#fff'}'">
      <span style="width:18px;height:18px;border-radius:50%;flex-shrink:0;box-sizing:border-box;
        border:2px solid ${seleccionado?'var(--t-acento)':'var(--t-borde)'};background:${seleccionado?'var(--t-acento)':'#fff'};
        display:flex;align-items:center;justify-content:center;">
        ${seleccionado ? '<span style="width:6px;height:6px;border-radius:50%;background:#fff;"></span>' : ''}
      </span>
      <span style="font-size:14.5px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.nombre}</span>
      <span class="rut-mono">${t.rut}</span>
      <span style="font-size:13.5px;color:var(--texto2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.funcion_cargo || '—'}</span>
      <span style="font-size:13.5px;color:var(--texto2);white-space:nowrap;">${t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'}</span>
    </div>`;
  }).join('');
}

/* Al cambiar la Empresa Empleadora: refiltra la lista de trabajadores y, si el
   trabajador ya seleccionado no pertenece a la empresa recién elegida, limpia
   la selección para no dejar datos de un trabajador que ya no aparece en la lista. */
function onCambioEmpresaFiltroContrato(){
  const epFiltro = document.getElementById('c-empresa-propia')?.value || '';
  const selTrabajador = document.getElementById('c-trabajador');
  const actual = trabajadores.find(t => t.id === selTrabajador?.value);

  if(epFiltro && actual && (actual.empresa_propia_id || '') !== epFiltro){
    selTrabajador.value = '';
    limpiarPreview();
  }

  _renderListaVisualTrabajadorContrato();
  precargarContrato();
  _masivoSel = new Set(); _masivoCargo = {};
  renderBloquesMasivo();
}

function _seleccionarTrabajadorContratoVisual(id){
  const sel = document.getElementById('c-trabajador');
  if(!sel) return;
  sel.value = id;
  precargarContrato();
  _renderListaVisualTrabajadorContrato();
}

/* Ir directo al tab EPP de Contratos con un trabajador preseleccionado —
   usado por las alertas "EPP no registrado" / "RIOHS-IRL no declarado"
   (Hallazgo Grande #1). */
function irAContratoEpp(rut){
  irA('contratos');
  setTimeout(() => {
    if(typeof switchTabContratos === 'function') switchTabContratos('epp');
    setTimeout(() => {
      // El buscador guarda el id del trabajador (antes se asignaba el RUT y no lo encontraba)
      const t = trabajadores.find(x => x.rut === rut || x.id === rut);
      if(t && typeof _elegirTrabajadorEpp === 'function') _elegirTrabajadorEpp(t.id);
    }, 80);
  }, 80);
}

function _actualizarContadorContratos(){
  const el = document.getElementById('contratos-contador');
  if(!el) return;
  const conContrato = trabajadores.filter(t => contratos.some(c => _mismoTrabajador(c.trabajador_id, t.id))).length;
  const sinContrato = trabajadores.length - conContrato;
  el.innerHTML = `
    <span style="cursor:pointer;color:var(--t-ok);font-weight:600;" onclick="switchTabContratos('ct-emitidos')">${conContrato} con contrato</span>
    <span style="color:var(--texto3);"> · </span>
    <span style="cursor:pointer;color:var(--t-aviso);font-weight:600;" onclick="switchTabContratos('ct-individual')">${sinContrato} sin contrato</span>`;
}

function precargarContrato(){
  const id = document.getElementById('c-trabajador').value;
  const eppCont = document.getElementById('epp-en-contrato');
  if(!id){ limpiarPreview(); if(eppCont) eppCont.innerHTML = ''; return; }
  _basePrevia = null;

  const t = trabajadores.find(x => x.rut === id || x.id === id);
  if(!t) return;

  // Fecha de ingreso — dato de trazabilidad, no editable desde acá.
  // (antes mostraba fecha de registro por error; corregido a pedido)
  const elFechaReg = document.getElementById('c-fecha-registro-txt');
  if(elFechaReg){
    elFechaReg.textContent = t.fecha_ingreso
      ? new Date(t.fecha_ingreso + 'T00:00:00').toLocaleDateString('es-CL', {day:'2-digit', month:'2-digit', year:'numeric'})
      : '— (sin fecha de ingreso registrada)';
  }

  if(contratos.some(c => _mismoTrabajador(c.trabajador_id, t.id))){
    toast(`ℹ️ ${t.nombre} ya tiene contrato: se muestra para verlo o imprimirlo. Para corregirlo usa "Rectificar" en Contratos emitidos; para cambiar una condición, un Anexo.`, 'info');
  }

  if(eppCont){
    eppCont.innerHTML = _htmlFormularioEpp('cepp', t);
    // ✅ dic 2026 — marcar EPP o RIOHS/IRL actualiza la vista previa al instante
    eppCont.onchange = () => { if(typeof actualizarPrevia === 'function') actualizarPrevia(); };
    // ✅ Punto 7 del reporte de Contratos — igual que en Contrato Masivo:
    // estas 2 fechas ya no se piden por separado, se auto-completan con
    // la Fecha de Firma al guardar (ver guardarContrato()).
    const indInput = document.getElementById('cepp-irl-fecha-induccion');
    if(indInput) indInput.closest('.form-group').style.display = 'none';
    const eppFechaInput = document.getElementById('cepp-epp-fecha-entrega');
    if(eppFechaInput) eppFechaInput.closest('.form-group').style.display = 'none';
  }

  // Precargar datos bloqueados — trabajador
  document.getElementById('cp-rut').value           = t.rut || '';
  document.getElementById('cp-nombre').value        = t.nombre || '';
  document.getElementById('cp-nacionalidad').value  = t.nacionalidad || '';
  document.getElementById('cp-estado-civil').value  = t.estado_civil || '';
  document.getElementById('cp-afp').value           = t.afiliacion_afp || '';
  document.getElementById('cp-salud').value         = t.sistema_salud || '';

  // Auto-seleccionar la empresa empleadora del trabajador (o la ya guardada en su contrato existente)
  const contratoPrevio = (typeof contratos !== 'undefined' ? contratos : []).find(c => _mismoTrabajador(c.trabajador_id, t.id));
  const epIdTrabajador = contratoPrevio?.empresa_propia_id || t.empresa_propia_id || '';
  const selEmpresaPropia = document.getElementById('c-empresa-propia');
  if(selEmpresaPropia && epIdTrabajador) selEmpresaPropia.value = epIdTrabajador;

  // Precargar datos bloqueados — EMPRESA CONTRATISTA (desde select de empresa propia)
  const epId = document.getElementById('c-empresa-propia')?.value;
  const contratista = getEmpresaEmpleadora(epId);
  document.getElementById('cp-empresa-rut').value    = contratista.rut || '';
  document.getElementById('cp-empresa-nombre').value = contratista.razon_social || contratista.nombre || '';
  document.getElementById('cp-rep-nombre').value     = contratista.nombre_representante || '';
  document.getElementById('cp-rep-rut').value        = contratista.rut_representante || '';

  // Precargar EMPRESA MANDANTE — ✅ Bypass de Mandante: ya no viene del
  // trabajador (Registro Personal no lo pide). Se precarga con el
  // Mandante del Contrato ya existente si lo hay (contratoPrevio,
  // arriba) o con t.mandante_id si el trabajador ya tiene uno
  // sincronizado de un Contrato anterior — pero sigue siendo 100%
  // editable acá, es el selector el que manda.
  const mandanteSel = document.getElementById('cp-mandante');
  if(mandanteSel){
    mandanteSel.innerHTML = _opcionesMandantePorCargo([t.funcion_cargo], '— Seleccionar mandante —');
    mandanteSel.value = contratoPrevio?.mandante_id || t.mandante_id || '';
  }
  _onCambioMandanteContrato();

  // Precargar Cargo automáticamente desde el trabajador (viene de Registro Personal)
  const cCargo = document.getElementById('c-cargo');
  if(cCargo) cCargo.value = t.funcion_cargo || '';
  // ✅ Paso A — labor principal prellenada desde el catálogo (editable)
  const cLabor = document.getElementById('c-labor');
  if(cLabor) cLabor.value = (typeof laborDeCargo === 'function') ? laborDeCargo(t.funcion_cargo) : '';
  // Faena ya no se prellena desde el trabajador (Hallazgo Grande #13) ni
  // se escribe libre — se elige desde el selector que arma
  // _onCambioMandanteContrato() según el Mandante recién elegido arriba.

  // Precargar fecha inicio desde fecha_ingreso del trabajador
  const fechaInicio = t.fecha_ingreso || '';
  // Si ya tiene contrato, cargar sus datos
  const contratoExistente = contratos.find(c => _mismoTrabajador(c.trabajador_id, id));
  if(contratoExistente) cargarContratoEnFormulario(contratoExistente);

  _basePrevia = null;
  actualizarPrevia();
  _tomarBasePrevia();
  if(_docMigratorioVencido(t)) toast(_mensajeDocVencido(t), 'error');
}

function _mensajeDocVencido(t){
  return `⚠️ El documento migratorio de ${t.nombre} venció el ${fmtFecha(t.fecha_venc_migratorio)}. Actualiza su ficha en Registro Personal antes de hacer el contrato (si está renovando, elige "Documento en trámite").`;
}

/* ✅ Bypass de Mandante — al elegir un Mandante en el selector del
   Contrato, refleja sus datos (RUT/comuna/región/dirección) en los
   campos de solo lectura de abajo. El nombre ya se ve en el propio
   selector, por eso no tiene campo aparte. */
function _onCambioMandanteContrato(){
  const mandante = _mandanteSeleccionadoContrato();
  const set = (elId,v) => { const el = document.getElementById(elId); if(el) el.value = v || ''; };
  set('cp-man-rut',       mandante?.rut);
  set('cp-man-comuna',    mandante?.comuna);
  set('cp-man-region',    mandante?.region);
  set('cp-man-direccion', mandante ? [mandante.direccion, mandante.comuna, mandante.region].filter(Boolean).join(', ') : '');

  // ✅ Punto 6 del reporte de Contratos — Faena pasa de texto libre a
  // selector cargado según el Mandante elegido (mismo criterio que ya
  // usa Contrato Masivo desde el rediseño del Bypass de Mandante). Se
  // reconstruye acá porque las faenas disponibles cambian según el
  // Mandante — mantiene el id="c-faena" para que cargarContratoEnFormulario
  // pueda seguir precargando el valor guardado normalmente.
  const wrapFaena = document.getElementById('c-faena-wrap');
  if(wrapFaena){
    const faenas = mandante?.faenas || [];
    wrapFaena.innerHTML = faenas.length
      ? `<select class="f-input" id="c-faena" onchange="actualizarPrevia()">
          ${_opcionesFaenaPorCargo(faenas, [_cargoActualContrato()], '')}
        </select>`
      : `<input class="f-input" id="c-faena" placeholder="${mandante ? mandante.nombre+' no tiene faenas registradas' : 'Selecciona primero la Empresa Mandante'}" oninput="actualizarPrevia()">`;
  }

  // Conserva lo desmarcado si solo cambió el mandante principal
  const _excl = Array.from(document.querySelectorAll('.c-mandante-extra:not(:checked)')).map(x => x.value);
  _renderMandantesExtraContrato(_excl);

  if(typeof actualizarPrevia === 'function') actualizarPrevia();
}

/* Otras empresas mandantes que se nombran en la cláusula "Lugar de prestación
   de servicios" (todas las activas, salvo la principal). Vienen marcadas; lo que
   se desmarca se guarda en datos.mandantes_excluidos. */
function _renderMandantesExtraContrato(excluidos){
  const cont = document.getElementById('c-mandantes-extra');
  if(!cont) return;
  const principal = _mandanteSeleccionadoContrato();
  const otros = empresas.filter(e => e.id !== principal?.id && e.estado !== 'inactivo');
  const excl = new Set((excluidos || []).map(String));
  if(!principal || !otros.length){
    cont.innerHTML = principal ? '<div class="nota-campo">No hay otras empresas mandantes activas.</div>' : '';
    return;
  }
  cont.innerHTML = otros.map(m => `
    <label class="check-linea"><input type="checkbox" class="c-mandante-extra" value="${m.id}" ${excl.has(String(m.id)) ? '' : 'checked'} onchange="actualizarPrevia()">
      <span><strong>${m.nombre}</strong>${m.comuna ? ` · ${m.comuna}` : ''}</span></label>`).join('');
}

/* Campos que dependen del tipo de contrato: "Aloja en su domicilio" solo
   existe en temporada y plazo fijo (Art. 95). */
function _onTipoContratoCamposNuevos(){
  const tipo = document.getElementById('c-tipo')?.value;
  const w = document.getElementById('c-aloja-domicilio-wrap');
  if(w) w.style.display = tipo === 'indefinido' ? 'none' : '';
}


/* ════ Cargo ↔ faena del mandante (solo ayuda, nunca bloquea) ════
   Empareja el cargo con las faenas por palabras del nombre de la faena.
   Cargos generales (Operario Agrícola, Jefe de Cuadrilla, Chofer…) no tienen
   palabras: sirven en cualquier faena y no se filtran. */
const _PALABRAS_FAENA_CARGO = [
  [/cosech/, /cosech|vendimi/],
  [/podador/, /poda/],
  [/raleador/, /raleo/],
  [/amarrador/, /amarr/],
  [/seleccionador|packing/, /packing|selecci|embala/],
  [/riego/, /riego/],
  [/aplicador|agroquim|fumig/, /aplicaci|fumig|agroquim|sanitari/],
];
const _sinTildeFaena = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* Regex de faenas que calzan con el cargo, o null si el cargo es general. */
function _palabrasFaenaDeCargo(cargo){
  const c = _sinTildeFaena(cargo);
  const par = _PALABRAS_FAENA_CARGO.find(([re]) => re.test(c));
  return par ? par[1] : null;
}
/* true = calza · false = no calza · null = cargo general o sin datos */
function _faenaCalzaCargo(faena, cargo){
  const re = _palabrasFaenaDeCargo(cargo);
  if(!re || !faena) return null;
  return re.test(_sinTildeFaena(faena));
}
function _faenasQueCalzan(mandante, cargos){
  const lista = (mandante?.faenas || []).map(f => f.nombre || f);
  return lista.filter(f => cargos.some(c => _faenaCalzaCargo(f, c) === true));
}
/* <option>s de mandantes: primero las que tienen faena para el cargo (con ✓). */
function _opcionesMandantePorCargo(cargos, placeholder){
  cargos = (cargos || []).filter(Boolean);
  const conRe = cargos.filter(c => _palabrasFaenaDeCargo(c));
  const op = e => `<option value="${e.id||e.rut}">${e.nombre}</option>`;
  if(!conRe.length) return `<option value="">${placeholder}</option>` + empresas.map(op).join('');
  const si = empresas.filter(e => _faenasQueCalzan(e, conRe).length);
  const no = empresas.filter(e => !si.includes(e));
  const nombreCargo = conRe.length === 1 ? conRe[0] : 'este lote';
  return `<option value="">${placeholder}</option>`
    + (si.length ? `<optgroup label="Con faena para ${nombreCargo}">${si.map(e => `<option value="${e.id||e.rut}">✓ ${e.nombre} — ${_faenasQueCalzan(e, conRe).join(', ')}</option>`).join('')}</optgroup>` : '')
    + (no.length ? `<optgroup label="${si.length ? 'Otras mandantes' : `Ninguna mandante tiene faena para ${nombreCargo}`}">${no.map(op).join('')}</optgroup>` : '');
}
/* <option>s de faenas con ✓ en las que calzan; preselecciona si calza una sola. */
function _opcionesFaenaPorCargo(faenas, cargos, valorActual){
  const nombres = faenas.map(f => f.nombre || f);
  const calzan = nombres.filter(f => cargos.some(c => _faenaCalzaCargo(f, c) === true));
  const elegida = valorActual || (calzan.length === 1 ? calzan[0] : '');
  return `<option value="">— Seleccionar faena —</option>` + nombres.map(f =>
    `<option value="${f}" ${f === elegida ? 'selected' : ''}>${calzan.includes(f) ? '✓ ' : ''}${f}</option>`).join('');
}
function _textoAvisoFaena(faena, cargos){
  const malos = (cargos || []).filter(c => _faenaCalzaCargo(faena, c) === false);
  return malos.length
    ? `<i class="ti ti-info-circle"></i> El cargo <strong>${malos.join(', ')}</strong> no parece corresponder a la faena "${faena}". Revisa si es correcto (es solo un aviso).`
    : '';
}
function _cargoActualContrato(){
  const v = document.getElementById('c-cargo')?.value.trim();
  if(v) return v;
  const id = document.getElementById('c-trabajador')?.value;
  return trabajadores.find(x => x.id === id)?.funcion_cargo || '';
}
function _avisoFaenaContrato(){
  const el = document.getElementById('c-aviso-faena');
  if(!el) return;
  const html = _textoAvisoFaena(document.getElementById('c-faena')?.value || '', [_cargoActualContrato()]);
  el.innerHTML = html; el.style.display = html ? 'block' : 'none';
}

function cargarContratoEnFormulario(c){
  document.getElementById('c-tipo').value          = c.tipo || 'temporada';
  document.getElementById('c-ciudad').value        = c.ciudad_firma || '';
  document.getElementById('c-fecha-firma').value   = c.fecha_firma || '';
  document.getElementById('c-cargo').value         = c.funcion_cargo || '';
  const _cLab = document.getElementById('c-labor');
  if(_cLab) _cLab.value = c.labor_cargo ?? ((typeof laborDeCargo === 'function') ? laborDeCargo(c.funcion_cargo) : '');
  document.getElementById('c-faena').value         = c.nombre_faena || '';
  document.getElementById('c-temporada').value     = c.temporada || '';
  // Con prórroga, el contrato se regenera con su término original (la prórroga va en su anexo)
  document.getElementById('c-fecha-termino').value = c.fecha_termino_original || c.fecha_termino || '';
  document.getElementById('c-horas').value         = c.horas_semanales || '';
  document.getElementById('c-distribucion').value  = c.distribucion_jornada || '';
  _setColacionSelect('c-colacion', c.colacion);
     renderJornadaDias(c.jornada_dias);
  // Compatibilidad: contratos guardados con el select viejo (tiempo/trato/
  // kilo/caja/bin) se muestran como "mensual" por defecto.
  const _formasValidas = ['mensual','diaria'];
  document.getElementById('c-tipo-rem').value = _formasValidas.includes(c.tipo_remuneracion) ? c.tipo_remuneracion : 'mensual';
  document.getElementById('c-sueldo').value        = c.sueldo_monto || '';
  { const cb = document.getElementById('c-sueldo-minimo'); if(cb){ cb.checked = !!c.sueldo_minimo_legal; document.getElementById('c-sueldo').disabled = cb.checked; } }
  const elGrat = document.getElementById('c-gratificacion'); if(elGrat) elGrat.value = c.gratificacion || '';
  document.getElementById('c-sueldo-escrito').value= c.sueldo_escrito || '';
  const bens = c.beneficios || [];
  document.getElementById('ben-alojamiento').checked = bens.includes('alojamiento');
  document.getElementById('ben-alimentacion').checked = bens.includes('alimentacion');
  document.getElementById('ben-transporte').checked  = bens.includes('transporte');
  document.getElementById('ben-luz').checked         = bens.includes('luz');
  const _mp = document.getElementById('c-medio-pago'); if(_mp) _mp.value = c.medio_pago || 'efectivo';
  const _al = document.getElementById('c-aloja-domicilio'); if(_al) _al.checked = c.aloja_domicilio !== undefined ? !!c.aloja_domicilio : true;
  const _ic = document.getElementById('c-incluir-constancias'); if(_ic) _ic.checked = c.incluir_constancias !== false;
  _renderMandantesExtraContrato(c.mandantes_excluidos || []);
  _onTipoContratoCamposNuevos();
  contratoEditandoId = c.id;
}

/* ✅ Bypass de Mandante — helper único: el Mandante del Contrato
   Individual siempre sale del selector cp-mandante, nunca del
   trabajador (que ya no lo guarda como fuente primaria). Se usa
   tanto al guardar como en la vista previa/PDF, para que ambos
   coincidan siempre con lo que el usuario ve en pantalla. */
function _mandanteSeleccionadoContrato(){
  const id = document.getElementById('cp-mandante')?.value || '';
  return empresas.find(e => e.id === id || e.rut === id) || null;
}

/* Resuelve el Mandante de un Contrato YA GUARDADO (para listados
   históricos como "Contratos Emitidos") — usa el mandante_id propio
   del contrato, no el del trabajador, porque el trabajador puede
   haber tenido Mandantes distintos en Contratos sucesivos (ciclo de
   Reingreso). Con contratos antiguos guardados antes de este campo,
   cae de respaldo al mandante_rut ya guardado. */
function _mandanteDeContrato(c){
  if(!c) return null;
  return empresas.find(e => (c.mandante_id && e.id === c.mandante_id) || e.rut === c.mandante_rut) || null;
}

function obtenerDatosFormulario(){
const trabajadorId = document.getElementById('c-trabajador').value;

const t = trabajadores.find(
  x => x.rut === trabajadorId || x.id === trabajadorId
);
  _sincronizarSueldoMinimo(t);
  const beneficios = [];
  if(document.getElementById('ben-alojamiento').checked) beneficios.push('alojamiento');
  if(document.getElementById('ben-alimentacion').checked) beneficios.push('alimentacion');
  if(document.getElementById('ben-transporte').checked)  beneficios.push('transporte');
  if(document.getElementById('ben-luz').checked)         beneficios.push('luz');

  // ✅ Mandante ya no se lee del trabajador (Bypass de Mandante) — se
  // elige directamente en este formulario, vía el selector cp-mandante.
  const mandanteId  = document.getElementById('cp-mandante')?.value || '';
  const mandanteObj = _mandanteSeleccionadoContrato();

  return {
    ..._leerFormularioEpp('cepp'),
    trabajador_id:       trabajadorId,
    trabajador_rut:      t?.rut || '',
    empresa_rut:         mandanteObj?.rut || '',
    empresa_propia_id:   document.getElementById('c-empresa-propia')?.value || t?.empresa_propia_id || '',
    tipo:                document.getElementById('c-tipo').value,
    ciudad_firma:        document.getElementById('c-ciudad').value.trim(),
    fecha_firma:         document.getElementById('c-fecha-firma').value,
    funcion_cargo:       document.getElementById('c-cargo').value.trim(),
    labor_cargo:         (document.getElementById('c-labor')?.value || '').trim().replace(/\.+$/, ''),
    nombre_faena:        document.getElementById('c-faena').value.trim(),
    ubicacion_faena:     [mandanteObj?.direccion, mandanteObj?.comuna].filter(Boolean).join(', '),
    region:              mandanteObj?.region || '',
    mandante_id:         mandanteId,
    mandante_nombre:     mandanteObj?.nombre || '',
    mandante_rut:        mandanteObj?.rut || '',
    mandante_direccion:  mandanteObj?.direccion || '',
    mandante_comuna:     mandanteObj?.comuna || '',
    mandante_region:     mandanteObj?.region || '',
    temporada:           document.getElementById('c-temporada').value.trim(),
    fecha_inicio:        t?.fecha_ingreso || '',
    fecha_termino:       document.getElementById('c-fecha-termino').value,
    horas_semanales:     Number(document.getElementById('c-horas').value) || null,   // ✅ dic 2026 — siempre número
    distribucion_jornada:document.getElementById('c-distribucion').value.trim(),
          jornada_dias:        leerJornadaDias().jornada,
    colacion:            String(_colacionMinutos(document.getElementById('c-colacion').value) || ''),
    tipo_remuneracion:   document.getElementById('c-tipo-rem').value,
    sueldo_monto:        Number(document.getElementById('c-sueldo').value) || null,   // ✅ dic 2026 — siempre número
    sueldo_minimo_legal: !!document.getElementById('c-sueldo-minimo')?.checked && document.getElementById('c-tipo-rem').value !== 'diaria',
    gratificacion:       document.getElementById('c-gratificacion')?.value || '', // ✅ opcional (Art. 50 mensual)
    sueldo_escrito:      document.getElementById('c-sueldo-escrito').value.trim(),
    medio_pago:          document.getElementById('c-medio-pago')?.value || 'efectivo',
    beneficios,
    aloja_domicilio:     document.getElementById('c-tipo').value !== 'indefinido' && !!document.getElementById('c-aloja-domicilio')?.checked,
    mandantes_excluidos: Array.from(document.querySelectorAll('.c-mandante-extra:not(:checked)')).map(x => x.value),
    incluir_constancias: document.getElementById('c-incluir-constancias')?.checked !== false,
    estado:             'activo',
    creado_en:          new Date().toISOString(),
    // Estructura anexos (relacionados a este contrato):
    // anexos = [{ id, contrato_id, tipo, fecha, descripcion, pdf_url }]
    // Tipos: 'sueldo' | 'cargo' | 'faena' | 'prorroga' | 'otro'
  };
}

/* ✅ dic 2026 — aviso (no bloquea) si el contrato empieza en domingo o feriado:
   ese día se paga en la liquidación. El inicio es la fecha de ingreso de la ficha. */
function _avisoInicioInhabil(lista){
  const N = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  const casos = (lista || []).filter(Boolean).map(t => {
    const f = t.fecha_ingreso; if(!f) return null;
    const d = new Date(f + 'T12:00:00');
    const fer = typeof esFeriado === 'function' && esFeriado(f);
    if(d.getDay() !== 0 && !fer) return null;
    const sig = new Date(d); do { sig.setDate(sig.getDate() + 1); } while(sig.getDay() === 0 || (typeof esFeriado === 'function' && esFeriado(sig.toISOString().slice(0,10))));
    return `${t.nombre}: empieza el ${fer ? 'feriado' : N[d.getDay()]} ${fmtFecha(f)} (ese día se paga en la liquidación). ¿O empieza el ${N[sig.getDay()]} ${fmtFecha(sig.toISOString().slice(0,10))}?`;
  }).filter(Boolean);
  if(!casos.length) return '';
  return `⚠️ Inicio del contrato en día no laboral:\n\n• ${casos.join('\n• ')}\n\nSi empieza otro día, cambia la fecha de ingreso en la ficha. ¿Guardar igual?`;
}

function guardarContrato(){
  const id = document.getElementById('c-trabajador').value;
  if(!id){ toast('⚠️ Selecciona un trabajador','error'); return; }

  // Documento migratorio vencido: mismo bloqueo que Contrato masivo
  const _tVenc = trabajadores.find(x => x.id === id || x.rut === id);
  if(_docMigratorioVencido(_tVenc)){ toast(_mensajeDocVencido(_tVenc), 'error'); return; }

  // Contrato repetido: si ya tiene uno vigente en el mismo período, no se crea otro ni se reemplaza
  if(contratoEditandoId){
    const cv = contratos.find(c => c.id === contratoEditandoId);
    toast(`⛔ ${_tVenc?.nombre || 'Este trabajador'} ya tiene el contrato ${cv?.numero_contrato ? 'Nº ' + cv.numero_contrato : ''} vigente${cv?.fecha_termino ? ' hasta el ' + fmtFecha(cv.fecha_termino) : ''}. Para corregirlo usa "Rectificar" en Contratos emitidos; para cambiar una condición, un Anexo.`, 'error');
    return;
  }
  if(_tVenc && _contratoQueSeSuperpone(_tVenc, _tVenc.fecha_ingreso)){
    toast(`⛔ ${_tVenc.nombre} ya tiene un contrato que cubre su fecha de ingreso. Para un contrato nuevo, primero debe terminar el anterior (finiquito) y registrar el nuevo ingreso.`, 'error');
    return;
  }

  const cargo = document.getElementById('c-cargo').value.trim();
  if(!cargo){ toast('⚠️ Ingresa la función/cargo','error'); return; }

  const faena = document.getElementById('c-faena').value.trim();
  if(!faena){ toast('⚠️ Ingresa el nombre de la faena','error'); return; }

  const mandanteSel = document.getElementById('cp-mandante')?.value || '';
  if(!mandanteSel){ toast('⚠️ Selecciona la Empresa Mandante','error'); return; }

  const termino = document.getElementById('c-fecha-termino').value;
  if(!termino){ toast('⚠️ Ingresa la fecha de término','error'); return; }
  if(termino && _tVenc?.fecha_ingreso && document.getElementById('c-tipo').value !== 'indefinido' && termino < _tVenc.fecha_ingreso){
    toast(`⛔ La fecha de término (${fmtFecha(termino)}) es anterior al ingreso de ${_tVenc.nombre} (${fmtFecha(_tVenc.fecha_ingreso)})`, 'error'); return;
  }

  const formaRem = document.getElementById('c-tipo-rem').value;
  if(!formaRem){ toast('⚠️ Selecciona la forma de remuneración (Mensual o Diaria)','error'); return; }

  // ✅ A9 — distribución legal de la jornada (Art. 28 / Ley 21.561).
  // Solo avisa; ver _validarDistribucionJornada en variables.js.
  if(typeof _validarDistribucionJornada === 'function'){
    const colMinJ = _colacionMinutos(document.getElementById('c-colacion')?.value);
    const fechaJ  = document.getElementById('c-fecha-firma')?.value || hoyISO();
    const probJ   = _validarDistribucionJornada(leerJornadaDias().jornada, colMinJ, fechaJ);
    if(!_confirmarJornadaLegal(probJ, 'contrato')) return;
  }

  // Menores de 18 años (Arts. 13-18) y vigencia del contrato con el mandante
  {
    const jm = leerJornadaDias().jornada;
    const reglas = _reglasMenorEdad(_tVenc, jm, _colacionMinutos(document.getElementById('c-colacion')?.value), _tVenc?.fecha_ingreso);
    if(reglas.bloqueos.length){ toast('⛔ ' + reglas.bloqueos.join(' '), 'error'); return; }
    if(reglas.avisos.length && !confirm(`⚠️ ${_tVenc.nombre} tiene ${reglas.edad} años:\n\n• ${reglas.avisos.join('\n• ')}\n\n¿Continuar?`)) return;
    const mAviso = _avisoVigenciaMandante(empresas.find(e => e.id === mandanteSel), termino, document.getElementById('c-tipo').value);
    if(mAviso && !confirm(`⚠️ ${mAviso}\n\n¿Guardar igual?`)) return;
    const avIni = _avisoInicioInhabil([_tVenc]);
    if(avIni && !confirm(avIni)) return;
  }

  // ✅ Nuevo — validación de sueldo mínimo. No bloquea (podría haber
  // motivos legítimos: jornada parcial ya contemplada, o el indicador
  // del período todavía no se cargó) — avisa y pide confirmación
  // explícita, mismo criterio que el aviso de 3er contrato de más
  // abajo. Se compara el sueldo pactado contra el mínimo proporcional
  // a la jornada semanal (referencia = jornada máxima legal vigente,
  // ver _jornadaMaximaLegal en variables.js — H10).
  {
    const tChequeoMin = trabajadores.find(x => x.rut === id || x.id === id);
    const sueldoIngresado = parseFloat(document.getElementById('c-sueldo')?.value) || 0;
    // ✅ H10 (auditoría Liquidaciones) — referencia = jornada máxima legal
    // vigente en la fecha de firma (misma fecha que ya usa este aviso para
    // elegir el mínimo del período) — Ley 21.561: 44/42/40h, no 45h fijas.
    const jornadaRefMin = (typeof _jornadaMaximaLegal === 'function') ? _jornadaMaximaLegal(document.getElementById('c-fecha-firma')?.value || hoyISO()) : 45;
    const horasSemIngresadas = parseFloat(document.getElementById('c-horas')?.value) || jornadaRefMin;
    const fechaFirmaMin = document.getElementById('c-fecha-firma')?.value;
    const periodoMin = (fechaFirmaMin || hoyISO()).slice(0,7);
    const minimo = (typeof _sueldoMinimoAplicable === 'function') ? _sueldoMinimoAplicable(tChequeoMin, periodoMin) : null;

    if(minimo && sueldoIngresado > 0){
      const minimoProporcional = Math.round(minimo.monto * Math.min(horasSemIngresadas, jornadaRefMin) / jornadaRefMin);
      if(sueldoIngresado < minimoProporcional){
        toast(`⛔ El sueldo ($${sueldoIngresado.toLocaleString('es-CL')}) es menor al ingreso mínimo legal de ${periodoMin} para ${horasSemIngresadas} horas semanales: $${minimoProporcional.toLocaleString('es-CL')}`, 'error');
        return;
      }
    }
  }

  // ✅ BL-062 punto 4 — aviso del 3er contrato a Plazo Fijo genérico
  // (Art. 159 N°4 CT, distinto de Temporada — no aplica a esta última,
  // que sí puede repetirse faena tras faena indefinidamente). Se avisa
  // solo al crear un contrato NUEVO (no al editar uno existente vía
  // contratoEditandoId), usando la Carpeta Laboral como fuente del
  // historial real — es la que preserva los ciclos, no la tabla
  // operativa `contratos` que solo guarda el vigente.
  const tipoSel = document.getElementById('c-tipo').value;
  if(!contratoEditandoId && tipoSel === 'plazo_fijo'){
    const tChequeo  = trabajadores.find(x => x.rut === id || x.id === id);
    const epChequeo = document.getElementById('c-empresa-propia')?.value || tChequeo?.empresa_propia_id || '';
    const previos = (carpeta || [])
      .filter(d => d.tipo === 'contrato' && d.subtipo === 'plazo_fijo' &&
                   d.trabajador_rut === tChequeo?.rut && (d.empresa_propia_id||'') === epChequeo)
      .sort((a,b) => _fechaOrdenDoc(a) - _fechaOrdenDoc(b));

    if(previos.length >= 2){
      const fechaPrimero = new Date(_fechaOrdenDoc(previos[0]));
      const fechaFirmaNueva = document.getElementById('c-fecha-firma')?.value;
      const fechaNueva = fechaFirmaNueva ? new Date(fechaFirmaNueva+'T12:00:00') : new Date();
      const mesesDesdePrimero = (fechaNueva - fechaPrimero) / (1000*60*60*24*30.44);

      if(mesesDesdePrimero <= 15){
        const continuar = confirm(
          `⚠️ Este sería el 3er contrato a Plazo Fijo de ${tChequeo?.nombre||'este trabajador'} con la misma empresa, dentro de una ventana de 15 meses desde el primero (Art. 159 N°4 del Código del Trabajo).\n\n` +
          `Por ley, la 2ª renovación de un contrato a Plazo Fijo genérico transforma la relación laboral en INDEFINIDA — no aplica a contratos de Temporada (Art. 93-96 CT), que sí pueden repetirse.\n\n` +
          `¿Continuar y guardar igual como Plazo Fijo?`
        );
        if(!continuar) return;
      }
    }
  }

  const datos = obtenerDatosFormulario();
  cargarContratos();

  if(contratoEditandoId){
    const idx = contratos.findIndex(c => c.id === contratoEditandoId);
    if(idx >= 0) contratos[idx] = {...contratos[idx], ...datos};
  } else {
    const existe = -1; // un contrato nuevo nunca reemplaza a otro (ver bloqueo de contrato vigente arriba)
    if(existe >= 0){
      contratos[existe] = {...contratos[existe], ...datos};
    } else {
      contratos.push({id: Date.now().toString(), numero_contrato: _siguienteNumeroContrato(datos.empresa_propia_id), ...datos});
    }
  }

  guardarContratos();
  contratoEditandoId = null;

  // Guardar EPP/IRL en la misma acción (evita un segundo viaje a la pestaña EPP/IRL)
  const t = trabajadores.find(x => x.rut === id || x.id === id);
  if(t){
    // ✅ Punto 7 del reporte de Contratos — Fecha de entrega EPP y Fecha
    // de inducción RIOHS/IRL ya no se piden por separado, se auto-completan
    // con la Fecha de Firma (mismo criterio que ya usa Contrato Masivo).
    const datosEpp = _leerFormularioEpp('cepp');
    datosEpp.epp_fecha_entrega   = datos.fecha_firma || null;
    datosEpp.irl_fecha_induccion = datos.fecha_firma || null;
    Object.assign(t, datosEpp);
    // ✅ Sincronización del Bypass de Mandante: el trabajador ya no elige
    // su Mandante en Registro Personal — se fija aquí, al guardar el
    // Contrato, y queda reflejado en t.mandante_id — un solo campo
    // (Hallazgo #5, consolidado: antes se triplicaba en mandante_id/
    // empresa_rut/empresa "por compatibilidad"; ya no hace falta, todo
    // el sistema lee solo mandante_id). Se actualiza siempre al valor
    // del Contrato más reciente/vigente.
    t.mandante_id  = datos.mandante_id;
  }
  guardarLocal();

  // ✅ Corregido — guardarContrato() nunca registraba el contrato en
  // Carpeta Laboral; eso solo pasaba dentro de generarPDFContrato(),
  // una acción SEPARADA (el botón "Generar PDF"/"Imprimir"). Como
  // _tieneContratoVigente() (usada por Contrato Masivo para filtrar
  // "pendientes", y también por el aviso del 3er contrato a Plazo Fijo
  // más arriba) lee la Carpeta, no la tabla contratos[] — un contrato
  // guardado sin haber generado su PDF quedaba invisible para esos dos
  // chequeos: seguía apareciendo como "pendiente" en Masivo aunque ya
  // estuviera creado, y el aviso legal de Art. 159 N°4 podía no
  // dispararse cuando correspondía. Se registra acá también, en el
  // mismo momento de guardar — registrarDocumentoCarpeta() ya evita
  // duplicados si después sí se genera el PDF (mismo trabajador+tipo+
  // subtipo+fecha_firma).
  {
    const empCarpeta      = getEmpresaEmpleadora(datos.empresa_propia_id);
    const mandanteCarpeta = empresas.find(e => e.id === datos.mandante_id) || null;
    const { folioDoc, tipo } = construirDocumentoContrato(t, empCarpeta, mandanteCarpeta, datos);
    const tipoTxtCarpeta = { temporada:'Temporada', plazo_fijo:'Plazo Fijo', indefinido:'Indefinido' }[tipo] || tipo;
    registrarDocumentoCarpeta({
      trabajador_id:  id,
      trabajador_rut: t?.rut || '',
      empresa_propia_id: datos.empresa_propia_id || '',
      tipo:           'contrato',
      subtipo:        tipo,
      folio:          folioDoc,
      fecha_firma:    datos.fecha_firma || '',
      descripcion:    `Contrato ${tipoTxtCarpeta} — ${datos.nombre_faena || ''} — ${datos.temporada || ''}`.trim().replace(/—\s*$/, ''),
    });
  }

  toast('✅ Contrato guardado correctamente','exito');
  limpiarContrato();
  _renderListaVisualTrabajadorContrato();
}

function limpiarContrato(){
  contratoEditandoId = null;
  _basePrevia = null;
  const campos = ['c-ciudad','c-fecha-firma','c-cargo','c-faena',
    'c-temporada','c-fecha-termino','c-horas','c-distribucion','c-colacion',
    'c-sueldo','c-sueldo-escrito','cp-rut','cp-nombre','cp-nacionalidad',
    'cp-estado-civil','cp-afp','cp-salud','cp-empresa-rut','cp-empresa-nombre',
    'cp-rep-nombre','cp-rep-rut','cp-mandante','cp-man-rut','cp-man-comuna',
    'cp-man-region','cp-man-direccion'];
  campos.forEach(id => { const el = document.getElementById(id); if(el) el.value = ''; });
  { const cb = document.getElementById('c-sueldo-minimo'); if(cb) cb.checked = false; const su = document.getElementById('c-sueldo'); if(su) su.disabled = false; }
  // Vuelve el selector de Faena a su estado por defecto (input libre,
  // deshabilitado hasta elegir Mandante) — si quedó como <select> del
  // trabajador anterior, no se resetea solo con .value=''.
  const wrapFaena = document.getElementById('c-faena-wrap');
  if(wrapFaena) wrapFaena.innerHTML = `<input class="f-input" id="c-faena" placeholder="Selecciona primero la Empresa Mandante" oninput="actualizarPrevia()">`;
  const elFechaReg = document.getElementById('c-fecha-registro-txt');
  if(elFechaReg) elFechaReg.textContent = '—';
  ['ben-alojamiento','ben-alimentacion','ben-transporte','ben-luz'].forEach(id => {
    const el = document.getElementById(id); if(el) el.checked = false;
  });
  const _mp = document.getElementById('c-medio-pago'); if(_mp) _mp.value = 'efectivo';
  const _al = document.getElementById('c-aloja-domicilio'); if(_al) _al.checked = true;
  const _ic = document.getElementById('c-incluir-constancias'); if(_ic) _ic.checked = true;
  const _me = document.getElementById('c-mandantes-extra'); if(_me) _me.innerHTML = '';
  document.getElementById('c-trabajador').value = '';
  document.getElementById('c-tipo').value = 'temporada';
  document.getElementById('c-tipo-rem').value = '';

  // ✅ Corregido — la Jornada y el bloque EPP/IRL nunca se limpiaban al
  // guardar un contrato: quedaban con los datos del trabajador anterior
  // marcados, listos para colarse sin querer en el próximo contrato que
  // se generara. Se resetean acá también, mismo criterio que el resto
  // del formulario.
  _setColacionSelect('c-colacion', '60');
  renderJornadaDias(null); // vuelve la Jornada a su estado por defecto (mismo que al elegir un trabajador nuevo)
  const eppCont = document.getElementById('epp-en-contrato');
  if(eppCont) eppCont.innerHTML = _htmlFormularioEpp('cepp', {}); // limpia checks de EPP + Fecha/Declaración de IRL

  limpiarPreview();
}

function limpiarPreview(){
  const p = document.getElementById('contrato-preview');
  if(p) p.innerHTML = '<div style="text-align:center;padding:20px;color:var(--texto3);font-size:13px;">Selecciona un trabajador para ver la vista previa</div>';
}

/* ✅ dic 2026 — "Sueldo mínimo legal": el monto lo pone el sistema con el
   ingreso mínimo vigente a la fecha de firma, proporcional a la jornada. */
function _minimoFormularioContrato(t){
  const f = document.getElementById('c-fecha-firma')?.value || hoyISO();
  const hs = parseFloat(document.getElementById('c-horas')?.value) || null;
  return typeof _minimoLegalContrato === 'function' ? _minimoLegalContrato(t?.rut, { horas_semanales: hs }, f.slice(0, 7)) : null;
}
function _sincronizarSueldoMinimo(t){
  const cb = document.getElementById('c-sueldo-minimo'), su = document.getElementById('c-sueldo');
  if(!cb || !su) return;
  const diaria = document.getElementById('c-tipo-rem')?.value === 'diaria';
  if(diaria && cb.checked) cb.checked = false;
  su.disabled = cb.checked;
  if(!cb.checked) return;
  const min = _minimoFormularioContrato(t);
  if(min && +su.value !== min){
    su.value = min;
    const esc = document.getElementById('c-sueldo-escrito'); if(esc) esc.value = numeroALetras(min) + ' pesos';
  }
}
function onSueldoMinimoChange(){
  const cb = document.getElementById('c-sueldo-minimo');
  if(cb?.checked && document.getElementById('c-tipo-rem')?.value === 'diaria'){ cb.checked = false; toast('⚠️ El sueldo mínimo legal es para remuneración mensual', 'error'); return; }
  const id = document.getElementById('c-trabajador')?.value;
  const t = trabajadores.find(x => x.rut === id || x.id === id);
  if(cb?.checked && !_minimoFormularioContrato(t)){ cb.checked = false; toast('⚠️ No hay ingreso mínimo cargado en Indicadores del mes', 'error'); return; }
  _sincronizarSueldoMinimo(t);
  actualizarPrevia();
}

function autoEscribirSueldo(){
  const monto = parseInt(document.getElementById('c-sueldo').value) || 0;
  if(monto > 0){
    document.getElementById('c-sueldo-escrito').value = numeroALetras(monto) + ' pesos';
  }
  actualizarPrevia();
}

function numeroALetras(n){
  const unidades = ['','un','dos','tres','cuatro','cinco','seis','siete','ocho','nueve',
    'diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve'];
  const decenas  = ['','','veinte','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
  const centenas = ['','ciento','doscientos','trescientos','cuatrocientos','quinientos',
    'seiscientos','setecientos','ochocientos','novecientos'];
  if(n === 0)   return 'cero';
  if(n === 100) return 'cien';
  if(n === 1000000) return 'un millón';
  let resultado = '';
  if(n >= 1000000){ resultado += numeroALetras(Math.floor(n/1000000)) + ' millón '; n %= 1000000; }
  if(n >= 1000){
    const miles = Math.floor(n/1000);
    resultado += (miles === 1 ? 'mil' : numeroALetras(miles) + ' mil') + ' ';
    n %= 1000;
  }
  if(n >= 100){ resultado += centenas[Math.floor(n/100)] + ' '; n %= 100; }
  if(n >= 20){ resultado += decenas[Math.floor(n/10)]; n %= 10; if(n > 0) resultado += ' y '; }
  if(n > 0 && n < 20) resultado += unidades[n];
  return resultado.trim();
}

function actualizarPrevia(){
  _avisoFaenaContrato();
  const id = document.getElementById('c-trabajador')?.value;
  const p  = document.getElementById('contrato-preview');
  if(!id || !p){ limpiarPreview(); return; }

  const t        = trabajadores.find(x => x.id === id);
  const epId     = document.getElementById('c-empresa-propia')?.value || t?.empresa_propia_id || '';
  const emp      = getEmpresaEmpleadora(epId);
  const mandante = _mandanteSeleccionadoContrato();
  const datos    = obtenerDatosFormulario();

  const { htmlCompleto } = construirDocumentoContrato(t, emp, mandante, datos);
  const docHTML = _contenidoInternoDocumento(htmlCompleto);

  const scrollPrevio = p.querySelector('.prev-scroll')?.scrollTop || 0;
  p.innerHTML = `
    <div style="background:var(--t-tinta);color:#fff;padding:9px 12px;border-radius:var(--radius) var(--radius) 0 0;font-size:13.5px;font-weight:600;text-align:center;">
      Vista previa del documento
    </div>
    <div class="prev-scroll"><div class="doc-wrap">${docHTML}</div></div>`;
  const sc = p.querySelector('.prev-scroll');
  if(sc) sc.scrollTop = scrollPrevio;
  _marcarAgregadoPrevia();
  if(_clausulaEnFoco) _marcarClausulaPrevia(_clausulaEnFoco, false);
}

/* Lo que el usuario va completando queda en amarillo en la vista previa
   (solo en pantalla; el PDF no cambia). Se compara contra cómo quedó la
   vista previa al elegir al trabajador (datos que vienen solos). */
let _basePrevia = null;
const _txtPrev = el => (el.textContent || '').replace(/\s+/g, ' ').trim();
/* Cada dato de la vista previa con su "lugar": cláusula (o párrafo) + orden
   dentro de ella. Así se compara cada dato con el mismo lugar de antes, aunque
   el mismo texto aparezca en otra parte (ej. fecha de ingreso = fecha de firma). */
function _datosPrevia(sc){
  const saltos = Array.from(sc.querySelectorAll('.salto'));
  const cont = {}, out = [];
  sc.querySelectorAll('strong, .dato').forEach(el => {
    if(el.parentElement?.closest('strong, .dato')) return;
    const cl = el.closest('.clausula'), sa = el.closest('.salto');
    const blk = cl ? 'c:' + cl.dataset.tit : sa ? 's:' + saltos.indexOf(sa) : 'intro';
    cont[blk] = (cont[blk] || 0) + 1;
    out.push({ el, key: blk + '#' + cont[blk], txt: _txtPrev(el) });
  });
  return out;
}
function _tomarBasePrevia(){
  const sc = document.querySelector('#contrato-preview .prev-scroll');
  _basePrevia = sc ? new Map(_datosPrevia(sc).map(d => [d.key, d.txt])) : null;
}
function _marcarAgregadoPrevia(){
  if(!_basePrevia) return;
  const sc = document.querySelector('#contrato-preview .prev-scroll');
  if(!sc) return;
  _datosPrevia(sc).forEach(d => {
    if(d.txt && !/^[_\s$().,-]*$/.test(d.txt) && _basePrevia.get(d.key) !== d.txt) d.el.classList.add('prev-nuevo');
  });
}

/* Campo del formulario → cláusula de la vista previa que lo usa. La vista
   previa salta a esa cláusula y la resalta mientras se completa el campo. */
const _CAMPO_A_CLAUSULA = [
  [/^c-(ciudad|fecha-firma)$/, ['@INICIO']],
  [/^c-(cargo|labor)$/, ['Funciones del cargo']],
  [/^(cp-mandante|c-faena)$|c-mandante-extra/, ['Lugar de prestación de servicios']],
  [/^c-(temporada|fecha-termino)$/, ['Vigencia del contrato', 'Plazo y duración del contrato']],
  [/^c-colacion$|^dia-/, ['Jornada de trabajo']],
  [/^c-(tipo-rem|sueldo|sueldo-escrito|gratificacion|medio-pago)$/, ['Remuneración']],
  [/^(ben-|c-aloja)/, ['Alojamiento, alimentación y movilización', 'Beneficios adicionales']],
  [/^cepp-.*irl/, ['@IRL']],
  [/^cepp-/, ['@EPP']],
];
let _clausulaEnFoco = null;

function _clausulaDeCampo(el){
  const id = el?.id || '', cls = String(el?.className || '');
  for(const [re, tits] of _CAMPO_A_CLAUSULA){ if(re.test(id) || re.test(cls)) return tits; }
  return null;
}

function _marcarClausulaPrevia(tits, desplazar){
  const sc = document.querySelector('#contrato-preview .prev-scroll');
  if(!sc) return;
  sc.querySelectorAll('.prev-foco').forEach(x => x.classList.remove('prev-foco'));
  let el = null;
  for(const tit of tits){
    if(tit === '@INICIO') el = sc.querySelector('h1');
    else if(tit === '@EPP' || tit === '@IRL')
      el = Array.from(sc.querySelectorAll('.salto')).find(x => (x.querySelector('.doc-titulo')?.textContent || '').includes(tit.slice(1)));
    else el = Array.from(sc.querySelectorAll('.clausula')).find(x => x.dataset.tit === tit);
    if(el) break;
  }
  if(!el) return;
  if(el.tagName !== 'H1') el.classList.add('prev-foco');
  if(desplazar){
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 12;
    sc.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
}

document.addEventListener('focusin', e => {
  if(!e.target.closest?.('#g2-contrato-cols')) return;
  const tits = _clausulaDeCampo(e.target);
  if(!tits) return;
  _clausulaEnFoco = tits;
  _marcarClausulaPrevia(tits, true);
});


function cambiarTipoContrato(){
  const tipo = document.getElementById('c-tipo')?.value;
  const campoTemporada = document.getElementById('campo-temporada');
  const campoFechaTermino = document.getElementById('campo-fecha-termino');
  const lblFechaTermino = document.getElementById('lbl-fecha-termino');

  if(campoTemporada) campoTemporada.style.display = (tipo === 'temporada') ? '' : 'none';
  _onTipoContratoCamposNuevos();

  if(campoFechaTermino){
    if(tipo === 'indefinido'){
      campoFechaTermino.style.display = 'none';
    } else {
      campoFechaTermino.style.display = '';
      if(lblFechaTermino) lblFechaTermino.textContent = 'Fecha término *';
    }
  }

  actualizarPrevia();
}

/* Construye el documento completo (Contrato + EPP + RIOHS + IRL) a partir de
   t/emp/mandante/datos ya resueltos. Es la ÚNICA fuente del documento — la usan
   tanto la Vista Previa en vivo como la generación de PDF (individual y masivo),
   así lo que se ve en pantalla mientras se completa el formulario es exactamente
   el documento que se imprime. */
function construirDocumentoContrato(t, emp, mandante, datos){
  const otrosMandantes = empresas.filter(e => e.id !== mandante?.id && e.estado !== 'inactivo');

  // ✅ Redacción dinámica según Sexo (Registro Personal) — reemplaza la
  // notación genérica "(a)"/"(o)" en todo el documento (contrato + anexos
  // EPP/IRL). Si el trabajador no tiene sexo registrado (dato viejo,
  // anterior a que existiera el campo), se usa la forma masculina como
  // respaldo, igual que hacía la notación "(a)" antes.
  const esMujer            = t?.sexo === 'Mujer';
  const ElTrabajador       = esMujer ? 'La trabajadora'  : 'El trabajador';
  const elTrabajador       = esMujer ? 'la trabajadora'  : 'el trabajador';
  const Trabajador         = esMujer ? 'Trabajadora'     : 'Trabajador';
  const trabajador_        = esMujer ? 'trabajadora'     : 'trabajador';
  const nacidoTxt          = esMujer ? 'nacida'          : 'nacido';
  const afiliadoTxt        = esMujer ? 'afiliada'        : 'afiliado';
  const informadoTxt       = esMujer ? 'informada'       : 'informado';
  const elTrabajadorCap    = esMujer ? 'la Trabajadora'  : 'el Trabajador';
  const delTrabajador      = esMujer ? 'de la'           : 'del';

  // Fechas formateadas
  // ✅ Corregido — mismo bug de zona horaria de toda la sesión
  // (BL-052 y siguientes): sin el ancla de mediodía, new Date(v)
  // interpreta la fecha como UTC medianoche, que en Chile cae en el
  // día ANTERIOR — el documento del contrato (el PDF legal que firma
  // el trabajador) imprimía la fecha de firma, término, ingreso y
  // nacimiento un día antes de la real.
  const fmtLarga = v => v ? new Date(v+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'}) : '___________';
  const fmtCorta = v => v ? new Date(v+'T12:00:00').toLocaleDateString('es-CL') : '___________';

  const fechaFirma   = fmtLarga(datos.fecha_firma);
  const fechaIngreso = fmtLarga(t?.fecha_ingreso);
  const fechaTermino = fmtLarga(datos.fecha_termino);
  const fechaNac     = fmtCorta(t?.fecha_nacimiento);

  // Sueldo
  const sueldoNum    = parseInt(datos.sueldo_monto || 0);
  const sueldoFmt    = sueldoNum ? '$' + sueldoNum.toLocaleString('es-CL') : '$___________';
  const sueldoPalab  = sueldoNum
    ? numeroALetras(sueldoNum).trim() + ' pesos'
    : '_____________';
  const formaRemTxt  = datos.tipo_remuneracion === 'diaria' ? 'diaria' : 'mensual';

  // Jornada
  const horasSem  = datos.horas_semanales || '___';
  const detHorario= datos.distribucion_jornada || '_______________';
  const colacion  = datos.colacion || '___';

  // Mandantes adicionales (máx 3)
  const _excl = new Set((datos.mandantes_excluidos || []).map(String));
  const mandantesExtra = otrosMandantes.filter(m => !_excl.has(String(m.id)));
  const filaMandante = (m) => m
    ? `<li><strong>${m.nombre}</strong>, RUT ${m.rut}, ${[m.direccion, m.comuna].filter(Boolean).join(', ')}</li>`
    : '';

  // Dirección mandante completa
  const dirMandante = mandante
    ? [mandante.direccion, mandante.comuna, mandante.region].filter(Boolean).join(', ')
    : '___________';

  // Código de documento (folio interno, no oficial-correlativo) para trazabilidad de hojas sueltas
  const folioDoc = (() => {
    const base = (t?.rut||'').replace(/[^0-9kK]/g,'') + (t?.id||'') + new Date().toISOString().slice(0,10);
    let hash = 0;
    for(let i=0;i<base.length;i++){ hash = ((hash<<5)-hash + base.charCodeAt(i))|0; }
    return Math.abs(hash).toString(36).toUpperCase().slice(0,8);
  })();
  const folioLinea = `Doc. N° ${folioDoc} · ${t?.nombre||'—'} · RUT ${t?.rut||'—'} · Emitido el ${new Date().toLocaleDateString('es-CL')}`;

  // ══════════════════════════════════════════
  // Armado dinámico de cláusulas según tipo de contrato
  // ══════════════════════════════════════════
  const tipo = datos.tipo || 'temporada';

  // ✅ Corrige "Temporada Temporada 2026" (Punto 3 del reporte de
  // Contratos) — si el usuario ya escribió la palabra "Temporada" en el
  // campo, se le quita antes de anteponerla nosotros. Funciona sin
  // importar mayúsculas/minúsculas ni espacios extra.
  const temporadaLimpia = (datos.temporada || '').replace(/^\s*temporada\s*/i, '').trim();

  const TITULOS = {
    temporada:  'Contrato de Trabajo Agrícola por Temporada',
    plazo_fijo: 'Contrato de Trabajo Agrícola a Plazo Fijo',
    indefinido: 'Contrato de Trabajo Agrícola Indefinido',
  };
  const SUBTITULOS = {
    temporada:  `Temporada ${temporadaLimpia || '________'}`,
    plazo_fijo: `Vigencia hasta el ${fechaTermino}`,
    indefinido: 'Contrato de duración indefinida',
  };
  const TIPO_TEXTO = {
    temporada:  'contrato de trabajo por temporada',
    plazo_fijo: 'contrato de trabajo a plazo fijo',
    indefinido: 'contrato de trabajo de duración indefinida',
  };
  const tituloDoc    = TITULOS[tipo]    || TITULOS.temporada;
  const subtituloDoc = SUBTITULOS[tipo] || SUBTITULOS.temporada;
  const tipoTexto    = TIPO_TEXTO[tipo] || TIPO_TEXTO.temporada;

  const ORDINALES = ['Primero','Segundo','Tercero','Cuarto','Quinto','Sexto','Séptimo','Octavo','Noveno','Décimo',
    'Décimo Primero','Décimo Segundo','Décimo Tercero','Décimo Cuarto','Décimo Quinto','Décimo Sexto',
    'Décimo Séptimo','Décimo Octavo','Décimo Noveno','Vigésimo','Vigésimo Primero','Vigésimo Segundo'];

  const clausulas = [];

  // ✅ Paso A — labor principal del catálogo (o la editada en el contrato).
  // Sin labor (cargo "Otro", campo vacío o contrato emitido antes del
  // catálogo, que no trae labor_cargo) queda el texto anterior: así un
  // contrato antiguo se reimprime igual que como se firmó.
  const _labor = String(datos.labor_cargo ?? '').trim().replace(/\.+$/, '');
  // Labores secundarias: se omiten las que ya figuran como principales (cargo + labor)
  const _sinTilde = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const _principal = _sinTilde(_labor + ' ' + (datos.funcion_cargo || ''));
  const _secundarias = [
    ['cosecha', /cosech/], ['poda', /poda/], ['raleo', /raleo/], ['amarre', /amarr/],
    ['packing', /packing|embala/], ['selección', /selecc/], ['mantención de huertos', /mantenc/],
    ['control de malezas', /maleza/], ['apoyo operacional agrícola', /apoyo operacional/]
  ].filter(([, re]) => !re.test(_principal)).map(([n]) => n);
  clausulas.push({tit:'Funciones del cargo', body:`
    <p>${ElTrabajador} desempeñará la función de <strong>${datos.funcion_cargo}</strong>,
    ${_labor ? `cuyas labores principales son ${_labor}.` : 'siendo sus labores principales aquellas propias de dicho cargo.'}</p>
    <p>Sin perjuicio de lo anterior, podrá ejecutar labores agrícolas relacionadas con
    ${_secundarias.length ? _secundarias.join(', ') + ' y ' : ''}demás funciones afines que le encomiende el empleador, siempre que
    sean compatibles con la naturaleza de su cargo y dentro de su área de trabajo.</p>
    <p>Sus obligaciones y prohibiciones son las del Reglamento Interno de Orden, Higiene y
    Seguridad, cuya copia recibe al firmar este contrato.</p>`});

  clausulas.push({tit:'Lugar de prestación de servicios', body:`
    <p>${ElTrabajador} prestará servicios en la faena agrícola denominada
    <strong>${datos.nombre_faena}</strong>${tipo==='temporada' ? `, correspondiente a la temporada <strong>${temporadaLimpia || '________'}</strong>,` : ','}
    ubicada en <strong>${dirMandante}</strong>,
    de la empresa mandante <strong>${mandante?.nombre || '______________'}</strong>,
    RUT <strong>${mandante?.rut || '___________'}</strong>.</p>
    <p>Se deja expresa constancia de que ${elTrabajador} mantiene vínculo laboral, de subordinación
    y dependencia, con la empresa <strong>${emp.razon_social || '______________'}</strong>,
    en su calidad de contratista, ejecutando sus labores en régimen de subcontratación en las
    dependencias de la empresa mandante individualizada precedentemente.</p>
    ${mandantesExtra.length ? `
    <p>Sin perjuicio de lo anterior, ${elTrabajador} podrá ser ${esMujer ? 'destinada' : 'destinado'} a prestar servicios en las faenas
    agrícolas de las siguientes empresas mandantes con las que el empleador mantiene contratos
    vigentes, manteniendo siempre las condiciones esenciales de este contrato:</p>
    <ul style="margin:2px 0 4px;">${mandantesExtra.map(m => filaMandante(m)).join('')}</ul>
    <p>La destinación a una empresa mandante no señalada en este contrato requerirá un anexo
    firmado por ambas partes.</p>` : ''}
    <p>Conforme al artículo 12 del Código del Trabajo, el empleador podrá alterar, por causa
    justificada, la naturaleza de los servicios o el sitio en que deban prestarse, siempre que se
    trate de labores similares, que el nuevo sitio quede dentro de la misma localidad o área
    agrícola y que ello no cause menoscabo ${esMujer ? 'a la trabajadora' : 'al trabajador'}.</p>`});

  clausulas.push({tit:'Jornada de trabajo', body:`
    <p>La jornada de trabajo será de <strong>${horasSem} horas semanales</strong>,
    distribuidas de la siguiente forma:</p>
    <p><strong>${detHorario}</strong></p>
    <p>La jornada diaria se interrumpirá con un intervalo de
    <strong>${colacion} minutos</strong> de colación, no imputables a la jornada.</p>${_esJornadaParcial(datos.horas_semanales, datos.fecha_firma) ? `
    <p>Se trata de una jornada parcial conforme al artículo 40 bis del Código del Trabajo.</p>` : ''}
    <p>Conforme al artículo 12 del Código del Trabajo, el empleador podrá alterar la
    distribución de la jornada hasta en sesenta minutos, anticipando o postergando la hora
    de ingreso, por circunstancias que afecten a la faena, avisando con treinta días de
    anticipación.</p>`});

  clausulas.push({tit:'Condiciones climáticas', body:`
    <p>Conforme al artículo 89 del Código del Trabajo, si por lluvia u otras condiciones
    climáticas ${elTrabajador} no pudiere realizar su labor habitual, deberá efectuar las labores
    agrícolas compatibles con dichas condiciones que le encomiende el empleador, aun cuando no
    sean las señaladas en este contrato, y tendrá derecho al total de su remuneración, siempre
    que se presente al trabajo y no haya faltado injustificadamente el día anterior.</p>`});

  const _parcialMin = datos.sueldo_minimo_legal && (parseFloat(datos.horas_semanales) || 0) > 0
    && typeof _jornadaMaximaLegal === 'function' && parseFloat(datos.horas_semanales) < _jornadaMaximaLegal(hoyISO());
  const _remIntro = datos.sueldo_minimo_legal ? `
    <p>${ElTrabajador} percibirá como remuneración una suma equivalente al
    <strong>ingreso mínimo mensual</strong> vigente${_parcialMin ? ', en proporción a su jornada' : ''}, que a la fecha de este contrato asciende a
    <strong>${sueldoFmt} (${sueldoPalab})</strong>, correspondiente a una remuneración
    <strong>${formaRemTxt}</strong>. Esta remuneración se reajustará en la misma oportunidad y
    proporción en que se reajuste legalmente el ingreso mínimo mensual, y se liquidará` : `
    <p>${ElTrabajador} percibirá como remuneración la suma de
    <strong>${sueldoFmt} (${sueldoPalab})</strong>, correspondiente a una remuneración
    <strong>${formaRemTxt}</strong>, que se liquidará`;
  clausulas.push({tit:'Remuneración', body:`${_remIntro} y pagará por períodos mensuales vencidos,
    en proporción a los días efectivamente trabajados, dentro de los plazos del artículo 55
    del Código del Trabajo, <span class="dato">${({
      transferencia:`mediante transferencia electrónica a la cuenta bancaria ${delTrabajador} ${trabajador_}, a su solicitud y sin costo para ${esMujer ? 'ella' : 'él'}`,
      cheque:`mediante cheque o vale vista bancario a nombre ${delTrabajador} ${trabajador_}, a su solicitud y sin costo para ${esMujer ? 'ella' : 'él'}`,
    })[datos.medio_pago] || 'en dinero efectivo'}</span> (artículo 54 del Código del Trabajo).</p>
    <p>De la remuneración se efectuarán los descuentos que dispone el artículo 58 del Código del
    Trabajo, y se descontará el tiempo no trabajado por atrasos, inasistencias o permisos sin goce
    de remuneración.</p>
    <p>En caso de corresponder, ${elTrabajador} tendrá derecho a percibir las demás
    remuneraciones, beneficios o asignaciones pactadas en el presente contrato, en sus
    anexos o las que procedan conforme a la legislación laboral vigente.</p>`});

  // Art. 95 — trabajadores agrícolas transitorios o de temporada (modelo DT, cláusula Quinta)
  const BEN = { alojamiento:'alojamiento', alimentacion:'alimentación', transporte:'transporte', luz:'luz' };
  const bens = (datos.beneficios || []).map(b => BEN[b]).filter(Boolean);
  // Contrato indefinido: los beneficios marcados van en su propia cláusula (Art. 10 inc. 2°)
  if(tipo === 'indefinido' && bens.length){
    clausulas.push({tit:'Beneficios adicionales', body:`
      <p>Además de la remuneración, el empleador otorgará ${esMujer ? 'a la trabajadora' : 'al trabajador'} los siguientes
      beneficios: <strong>${bens.join(', ')}</strong>.</p>`});
  }
  if(tipo !== 'indefinido'){
    const elT = esMujer ? 'la trabajadora' : 'el trabajador';
    clausulas.push({tit:'Alojamiento, alimentación y movilización', body:`
      <p>Se deja constancia de que, conforme al artículo 95 del Código del Trabajo, ${elT} tiene
      derecho, cuando corresponda, a: a) <strong>alojamiento</strong> en condiciones higiénicas y
      adecuadas, solo si no puede acceder a su residencia u otro alojamiento adecuado; b) condiciones
      higiénicas para mantener, preparar y consumir sus alimentos; c) <strong>alimentación</strong>,
      solo si por la distancia o las dificultades de transporte no puede adquirirla; y
      d) <strong>movilización</strong>, solo si entre la faena y el lugar donde aloja hay tres
      kilómetros o más y no existe transporte público. Cuando corresponden, estas prestaciones son
      de costo del empleador y no pueden reemplazarse por dinero.${datos.aloja_domicilio ? ` <span class="dato">Se deja constancia de que ${elT} aloja en su domicilio${t?.domicilio ? `, ubicado en
      <strong>${t.domicilio}</strong>` : ''}.</span>` : ''}${bens.length ? ` Además, el empleador proporcionará: <strong>${bens.join(', ')}</strong>.` : ''}</p>`});
  }

  clausulas.push({tit:'Inasistencias', body:`
    <p>Los días no trabajados sin causa justificada no se remuneran. La falta injustificada
    durante dos días seguidos, dos lunes en el mes o un total de tres días en el mes es causal
    de término del contrato, conforme al artículo 160 N°3 del Código del Trabajo.</p>`});

  clausulas.push({tit:'Horas extraordinarias', body:`
    <p>Solo podrán trabajarse horas extraordinarias para atender necesidades o situaciones
    temporales de la faena, mediante acuerdo escrito firmado por ambas partes antes de su
    realización, con una vigencia no superior a tres meses, renovable. No podrán exceder de dos
    horas por día y se pagarán con un recargo del 50% sobre el valor de la hora ordinaria,
    junto con la remuneración del respectivo período. Las partes podrán acordar por escrito que
    se compensen con días adicionales de feriado, conforme al artículo 32 del Código del Trabajo.
    Las horas trabajadas en exceso de la jornada pactada, con conocimiento del empleador, se
    considerarán extraordinarias y se pagarán como tales.</p>`});

  if(tipo === 'plazo_fijo'){
    clausulas.push({tit:'Plazo y duración del contrato', body:`
      <p>El presente contrato es de carácter plazo fijo, conforme a lo dispuesto en el
      artículo 159 N°4 del Código del Trabajo. Su vigencia se extiende desde el
      <strong>${fechaIngreso}</strong> hasta el <strong>${fechaTermino}</strong>.</p>
      <p>Solo admite una renovación: una segunda renovación, la continuación de los servicios
      tras el vencimiento o la prestación de servicios discontinuos por doce meses o más en un
      período de quince meses lo transforman en contrato de duración indefinida. Su término
      anticipado sin causal legal obliga al empleador a pagar las remuneraciones convenidas
      hasta la fecha de término.</p>`});
  } else if(tipo === 'indefinido'){
    clausulas.push({tit:'Vigencia del contrato', body:`
      <p>El presente contrato es de duración indefinida, comenzando a regir desde el
      <strong>${fechaIngreso}</strong>, y se mantendrá vigente mientras subsista la relación
      laboral entre las partes, salvo que se ponga término conforme a las causales establecidas
      en los artículos 159, 160 y 161 del Código del Trabajo.</p>`});
  } else {
    clausulas.push({tit:'Vigencia del contrato', body:`
      <p>El presente contrato es de temporada y se celebra para la temporada agrícola
      <strong>${temporadaLimpia || '________'}</strong> (artículo 93 del Código del Trabajo).
      Terminará el <strong>${fechaTermino}</strong>, o antes si finalizan las labores de la
      temporada que le dieron origen.</p>
      <p>Al término del contrato, ${elTrabajador} tendrá derecho a feriado proporcional conforme
      al artículo 74 del Código del Trabajo, calculado en proporción al tiempo efectivamente
      trabajado durante la temporada.</p>`});
  }

  clausulas.push({tit:'Descanso semanal', body:`
    <p>${ElTrabajador} gozará de descanso semanal los días domingos y festivos, conforme a lo
    dispuesto en el artículo 35 del Código del Trabajo. En casos de excepción calificados
    por la naturaleza de la faena, el descanso podrá distribuirse en otra forma, sin perjuicio
    de las compensaciones que correspondan.</p>`});

  clausulas.push({tit:'Régimen previsional', body:`
    <p>${ElTrabajador} cotizará en el sistema previsional chileno, afiliado a la AFP
    <strong>${t?.afiliacion_afp || '___________'}</strong> y al sistema de salud
    <strong>${t?.sistema_salud || '___________'}</strong>${t?.plan_isapre_uf ? ` (plan pactado de ${String(t.plan_isapre_uf).replace('.', ',')} UF)` : ''}, siendo responsabilidad del empleador
    efectuar las retenciones legales y enterarlas oportunamente en las instituciones
    correspondientes.</p>`});

  {
    clausulas.push({tit:'Fecha de ingreso', body:`
      <p>Se deja constancia de que ${elTrabajador} ingresó al servicio del empleador
      con fecha <strong>${fechaIngreso}</strong>.</p>`});
  }

  // Feriado y Terminación: se rigen por la ley (Arts. 67, 159-163); el modelo DT agrícola permanente no los incluye.

  // ✅ Paso B (18-12-2026) — Protección de datos personales (Ley N° 19.628,
  // modificada por la Ley N° 21.719, vigente desde el 01-12-2026). Sin
  // huella dactilar (decisión del usuario).
  clausulas.push({tit:'Protección de datos personales', body:`
    <p>El empleador tratará los datos personales ${esMujer ? 'de la trabajadora' : 'del trabajador'} (de identificación,
    contacto, domicilio, previsión, salud previsional, cuenta bancaria y los que se generen
    con ocasión de la relación laboral) con la sola finalidad de cumplir el presente contrato
    y las obligaciones legales del empleador, tales como el pago de remuneraciones y
    cotizaciones, el Libro de Remuneraciones Electrónico y las comunicaciones a la Dirección
    del Trabajo, al Servicio de Impuestos Internos y a las instituciones de previsión y
    salud. Dichos datos solo serán comunicados a estas instituciones y, cuando corresponda
    por el régimen de subcontratación, a la empresa principal, en la medida en que la ley
    lo exija.</p>
    <p>El empleador adoptará las medidas de seguridad necesarias para resguardarlos y los
    conservará mientras dure la relación laboral y por los plazos que exija la ley.
    ${ElTrabajador} podrá ejercer sus derechos de acceso, rectificación, supresión,
    oposición y portabilidad conforme a la Ley N° 19.628, modificada por la Ley N° 21.719,
    mediante comunicación escrita al empleador.</p>`});

  clausulas.push({tit:'Ejemplares del contrato', body:`
    <p>El presente contrato se firma en ${tipo !== 'indefinido' ? 'cuatro ejemplares de igual tenor y fecha (artículo 94 del Código del Trabajo)' : 'dos ejemplares de igual tenor y fecha'},
    declarando ${elTrabajador} recibir uno en este acto.</p>`});

  clausulas.push({tit:'Domicilio para efectos legales', body:`
    <p>Para todos los efectos legales derivados del presente contrato, las partes fijan su
    domicilio en la ciudad de
    <strong>${datos.ciudad_firma || emp.ciudad || '______________'}</strong>.</p>`});

  clausulas.push({tit:'Aceptación de las partes', body:`
    <p>Las partes declaran haber leído íntegramente el presente contrato y estar conformes con
    su contenido, firmando en señal de aceptación.</p>`, esUltima:true});

  const clausulasHTML = clausulas.map((c, i) => {
    const numBadge = String(i+1).padStart(2,'0');
    const ordinal  = ORDINALES[i] || `Cláusula ${i+1}`;
    const bloque = `<div class="clausula" data-tit="${c.tit}">
      <div class="clausula-head"><span class="clausula-badge">${numBadge}</span><span class="clausula-tit">${ordinal} — ${c.tit}</span></div>
      ${c.body}
    </div>`;
    return c.esUltima ? `<div class="firma-cierre">\n${bloque}` : bloque;
  }).join('\n');

  const htmlCompleto = `<!DOCTYPE html><html lang="es"><head>
  <meta charset="UTF-8">
  <title>Contrato — ${t?.nombre}</title>
  <style>
    :root{ --verde-doc:#111111; }  /* Diseño 2.0: títulos de cláusula en negro (antes verde #0F4C3A) */
    @page{ size:letter; margin:1.5cm 1.9cm; }
    *{ box-sizing:border-box; }
    body{ font-family:'Times New Roman',serif; font-size:11pt; line-height:1.3;
      margin:0; padding:0; color:#1a1a1a; }
    .doc-wrap{ max-width:88ch; margin:0 auto; overflow-wrap:break-word; word-break:break-word; }
    h1{ font-size:13pt; text-align:center; text-transform:uppercase;
      letter-spacing:1.2px; margin:0 0 4px; font-weight:bold; }
    h2{ font-size:11pt; text-align:center; text-transform:uppercase;
      letter-spacing:0.5px; margin:0 0 16px; font-weight:normal; color:#555; }
    p{ text-align:justify; margin:0 0 6px; orphans:3; widows:3; }
    .clausula{ margin-bottom:11px; }
    .clausula-head{ display:flex; align-items:center; gap:8px; margin-bottom:6px;
      page-break-after:avoid; break-after:avoid; }
    .clausula-badge{ font-family:Arial,Helvetica,sans-serif; background:var(--verde-doc);
      color:#fff; font-size:8pt; font-weight:bold; width:18px; height:18px; border-radius:4px;
      display:flex; align-items:center; justify-content:center; flex-shrink:0; }
    .clausula-tit{ font-family:Arial,Helvetica,sans-serif; font-size:10.5pt; font-weight:700;
      color:var(--verde-doc); letter-spacing:-0.01em; }
    ul, ol{ margin:6px 0 10px 20px; }
    ul li, ol li{ margin-bottom:5px; page-break-inside:avoid; break-inside:avoid; }
    .firma-grid{ display:grid; grid-template-columns:1fr 1fr; gap:50px; margin-top:16px; break-inside:avoid; page-break-inside:avoid; }
    .firma-cierre{ page-break-inside:avoid; break-inside:avoid; }
    .firma-box{ text-align:center; }
    .firma-linea{ border-top:1px solid #000; padding-top:6px; margin-top:22px; }
    .firma-nombre{ font-weight:bold; font-size:10pt; }
    .firma-rol{ font-size:9pt; color:#444; margin-top:1px; }
    .separador{ border:none; border-top:2px solid #000; margin:36px 0; }
    .salto{ break-before:page; page-break-before:always; margin-top:0; padding-top:0; }
    .doc-folio{ font-family:Arial,Helvetica,sans-serif; font-size:6.5pt; color:#aaa;
      text-align:center; margin-bottom:8px; letter-spacing:0.2px; text-transform:uppercase; }
    .doc-titulo{ font-size:12.5pt; font-weight:bold; text-align:center;
      text-transform:uppercase; letter-spacing:0.8px; margin-bottom:14px; color:var(--verde-doc); }
    .doc-subtitulo{ font-size:10pt; text-align:center; margin-bottom:18px; color:#555; }
    table{ width:100%; border-collapse:collapse; margin:10px 0; break-inside:avoid; page-break-inside:avoid; }
    table td{ padding:4px 8px; border:1px solid #ccc; font-size:9.5pt; vertical-align:top; }
    table td:first-child{ font-weight:bold; width:45%; background:#f7f7f7; }
    .check-row{ display:flex; gap:12px; flex-wrap:wrap; margin:8px 0; }
    .check-item{ display:flex; align-items:center; gap:6px; font-size:10pt; }
    .checkbox{ width:16px; height:16px; border:1.8px solid #000;
      display:inline-block; text-align:center; line-height:16px; font-size:12px;
      font-weight:bold; font-family:Arial,sans-serif; flex-shrink:0; }
    .checkbox.checked{ background:#000; color:#fff; }
    .firma-simple{ margin-top:36px; }
    .firma-simple .firma-linea{ width:60%; margin:45px auto 6px; }
    .firma-simple p{ text-align:center; font-size:10pt; }
    .observ-linea{ border-bottom:1px solid #000; margin:8px 0; height:22px; }
    .no-print{ margin-bottom:24px; }
    @media print{ .no-print{display:none !important;} }
  </style>
</head><body>
<div class="doc-wrap">

<!-- BOTONES IMPRIMIR -->
<div class="no-print" style="display:flex;gap:10px;align-items:center;">
  <button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;white-space:nowrap;
    border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">
    🖨️ Imprimir / Guardar PDF
  </button>
  <button onclick="window.close()" style="padding:10px 16px;background:#fff;white-space:nowrap;flex-shrink:0;
    border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;color:#0B1218;">
    Cerrar
  </button>
  <span style="font-size:12px;color:#666;margin-left:8px;">
    💡 EPP e inducción IRL se cargan desde la ficha del trabajador
  </span>
</div>

<!-- ══════════════════════════════════
     CONTRATO DE TRABAJO
══════════════════════════════════ -->
<div class="doc-folio">${folioLinea}</div>
<h1>${tituloDoc}</h1>
<h2>${subtituloDoc}</h2>

<p>En la ciudad de <strong>${datos.ciudad_firma || emp.ciudad || '______________'}</strong>,
a <span class="dato">${fechaFirma}</span>, entre la empresa
<strong>${emp.razon_social || '______________'}</strong>,
RUT <strong>${emp.rut || '___________'}</strong>,
representada legalmente por don(ña) <strong>${emp.representante || '______________'}</strong>,
cédula de identidad <strong>${emp.rut_representante || '___________'}</strong>,
correo electrónico <strong>${emp.correo || '______________'}</strong>,
ambos domiciliados en <strong>${emp.direccion || '______________'}</strong>,
en adelante <em>"el Empleador"</em>; y don(ña)
<strong>${t?.nombre || '______________'}</strong>,
RUT <strong>${t?.rut || '___________'}</strong>,
de nacionalidad <strong>${t?.nacionalidad || '___________'}</strong>,
${nacidoTxt} el <strong>${fechaNac}</strong>,
estado civil <strong>${t?.estado_civil || '___________'}</strong>,
con domicilio en <strong>${t?.domicilio || '___________'}</strong>,
${(t?.sin_correo && !t?.correo_electronico) ? 'sin correo electrónico,' : `correo electrónico <strong>${t?.correo_electronico || '___________'}</strong>,`}
${afiliadoTxt} a AFP <strong>${t?.afiliacion_afp || '___________'}</strong>
y sistema de salud <strong>${t?.sistema_salud || '___________'}</strong>,
en adelante <em>"${elTrabajadorCap}"</em>, se ha convenido celebrar el siguiente
${tipoTexto}, el cual se regirá por el Código del Trabajo y demás disposiciones
legales vigentes.</p>

<p>Las partes acuerdan denominarse <em>"Empleador"</em> y <em>"${Trabajador}"</em>,
respectivamente, y suscriben las siguientes cláusulas:</p>

${clausulasHTML}

<div class="firma-grid">
  <div class="firma-box">
    <div class="firma-linea"></div>
    <div class="firma-nombre">${t?.nombre || '______________'}</div>
    <div class="firma-rol">${Trabajador}</div>
    <div class="firma-rol">RUT: ${t?.rut || '___________'}</div>
  </div>
  <div class="firma-box">
    <div class="firma-linea"></div>
    <div class="firma-nombre">${emp.razon_social || '______________'}</div>
    <div class="firma-rol">Representante legal: ${emp.representante || '______________'}</div>
    <div class="firma-rol">RUT: ${emp.rut_representante || '___________'}</div>
  </div>
</div>
</div>

${datos.incluir_constancias === false ? '' : `<!-- ══════════════════════════════════
     EPP
══════════════════════════════════ -->
<div class="salto">
  <div class="doc-folio">${folioLinea}</div>
  <div class="doc-titulo">Constancia de Recepción de Elementos de Protección Personal (EPP)</div>

  <p>Yo, <strong>${t?.nombre || '______________'}</strong>,
  RUT <strong>${t?.rut || '___________'}</strong>,
  declaro haber recibido de parte de <strong>${emp.razon_social || '______________'}</strong>
  los siguientes elementos de protección personal, necesarios para el adecuado desempeño
  de mis funciones:</p>

  <div class="check-row" style="margin:16px 0;">
    ${['Legionario','Guantes','Lentes','Chaleco','Bloqueador'].map(item => {
      // ✅ Corregido — leía t?.epp_entregados (el TRABAJADOR), que nunca
      // tiene ese dato — el EPP se guarda en el CONTRATO (datos), no en
      // el trabajador. Mismo patrón exacto que ya se corrigió ayer en
      // Alertas y en la ficha del trabajador (trabajadores.js) — acá
      // vivía la misma falla, en el propio documento que se imprime.
      const marcado = (datos?.epp_entregados||[]).includes(item);
      return `<span class="check-item"><span class="checkbox${marcado?' checked':''}">${marcado?'X':''}</span> ${item}</span>`;
    }).join('\n    ')}
    <span class="check-item"><span class="checkbox${(datos?.epp_entregados||[]).includes('Otro')?' checked':''}">${(datos?.epp_entregados||[]).includes('Otro')?'X':''}</span> Otro: ${datos?.epp_otro || '_______________'}</span>
  </div>

  <p>Declaro que los elementos entregados se encuentran en buen estado y cumplen con la
  normativa chilena vigente. Me comprometo a utilizarlos correctamente, cuidarlos y mantenerlos
  en buen estado de funcionamiento, conforme a las instrucciones impartidas por el empleador.
  Se deja constancia de que el uso de los elementos de protección personal es obligatorio
  durante el desempeño de las labores.</p>

  <div class="firma-simple">
    <div class="firma-linea"></div>
    <p><strong>Nombre:</strong> ${t?.nombre || '______________'}</p>
    <p><strong>RUT:</strong> ${t?.rut || '___________'}</p>
    <p><strong>Fecha:</strong> ${fmtCorta(t?.epp_fecha_entrega || t?.fecha_ingreso)}</p>
  </div>
</div>

<!-- ══════════════════════════════════
     RIOHS
══════════════════════════════════ -->
<div class="salto">
  <div class="doc-folio">${folioLinea}</div>
  <div class="doc-titulo" style="margin-bottom:14px;">Constancia de Entrega de Reglamento Interno de Orden, Higiene y Seguridad</div>

  <p style="margin-bottom:10px;">Con fecha <strong>${fmtCorta(datos?.irl_fecha_induccion || t?.fecha_ingreso)}</strong>, la empresa
  <strong>${emp.razon_social || '______________'}</strong>,
  RUT <strong>${emp.rut || '___________'}</strong>,
  representada por don(ña) <strong>${emp.representante || '______________'}</strong>,
  en su calidad de representante legal, hace entrega ${esMujer ? 'a la trabajadora' : 'al trabajador'}
  <strong>${t?.nombre || '______________'}</strong>,
  RUT <strong>${t?.rut || '___________'}</strong>,
  de un ejemplar del Reglamento Interno de Orden, Higiene y Seguridad, en cumplimiento
  de lo dispuesto en el artículo 156 del Código del Trabajo.</p>

  <p style="margin-bottom:10px;">${ElTrabajador} declara haber recibido una copia del referido reglamento, haber sido
  ${informadoTxt} de su contenido y se compromete a cumplir las disposiciones, normas y
  procedimientos establecidos durante el desempeño de sus labores. Asimismo, se deja constancia
  de que ${elTrabajador} ha sido ${informadoTxt} sobre la obligación de conocer y aplicar las
  medidas preventivas de seguridad, higiene y disciplina contenidas en el Reglamento Interno,
  así como de los riesgos asociados a las labores que desempeña.</p>

  <table style="break-inside:auto;page-break-inside:auto;margin:8px 0;">
    <tr><td>Nombre completo</td><td>${t?.nombre || '—'}</td></tr>
    <tr><td>RUT</td><td>${t?.rut || '—'}</td></tr>
    <tr><td>Área o faena</td><td>${datos.nombre_faena || '—'}</td></tr>
    <tr><td>Fecha de ingreso</td><td>${fmtCorta(t?.fecha_ingreso)}</td></tr>
  </table>

  <p style="margin-top:14px;margin-bottom:6px;"><strong>Observaciones:</strong></p>
  <div class="observ-linea" style="margin:6px 0;"></div>
  <div class="observ-linea" style="margin:6px 0;"></div>

  <div class="firma-grid" style="margin-top:24px;">
    <div class="firma-box">
      <div class="firma-linea"></div>
      <div class="firma-nombre">${t?.nombre || '______________'}</div>
      <div class="firma-rol">Firma ${delTrabajador} ${Trabajador}</div>
      <div class="firma-rol">RUT: ${t?.rut || '___________'}</div>
    </div>
    <div class="firma-box">
      <div class="firma-linea"></div>
      <div class="firma-nombre">${emp.representante || '______________'}</div>
      <div class="firma-rol">Entrega efectuada por</div>
      <div class="firma-rol">Fecha: ${fmtCorta(datos?.irl_fecha_induccion || t?.fecha_ingreso)}</div>
    </div>
  </div>
</div>

<!-- ══════════════════════════════════
     IRL — DS N°44
══════════════════════════════════ -->
<div class="salto">
  <div class="doc-folio">${folioLinea}</div>
  <div class="doc-titulo">Planilla de Registro IRL</div>
  <div class="doc-subtitulo">Información de Riesgos Laborales — Art. 15 del D.S. N°44</div>
  <div class="doc-subtitulo">Empresas Contratistas, Subcontratistas y Prestadoras de Servicios en
    <strong>${mandante?.nombre || '______________'}</strong>
  </div>

  <p><strong>Declaración y Alcance:</strong> En conformidad con el Decreto Supremo N°44 del
  Ministerio del Trabajo y Previsión Social, se establece la obligación de garantizar que toda
  persona trabajadora reciba, antes de iniciar sus labores, información clara, oportuna y
  adecuada respecto de los riesgos asociados a las labores a realizar, las medidas preventivas
  a implementar y los métodos o procedimientos de trabajo seguros.</p>

  <p><strong>1. Tipo de Inducción</strong> (marque con una X la opción correspondiente)</p>
  <div style="margin:6px 0 8px;">
    ${[
      ['nueva', 'Persona trabajadora nueva'],
      ['ausencia_prolongada', 'Persona trabajadora con ausencia prolongada'],
      ['reubicada', 'Persona trabajadora reubicada en nuevo cargo'],
      ['cambio_proceso', 'Por cambio de proceso, tecnología, materiales o sustancias'],
    ].map(([valor, etiqueta]) => {
      const marcado = (datos.irl_tipo || t?.irl_tipo || 'nueva') === valor;
      return `<div style="margin-bottom:2px;" class="check-item"><span class="checkbox${marcado?' checked':''}">${marcado?'X':''}</span> &nbsp;${etiqueta}</div>`;
    }).join('\n    ')}
  </div>

  <p><strong>2. Identificación de la Persona Trabajadora</strong></p>
  <table>
    <tr><td>Nombre</td><td>${t?.nombre || '—'}</td></tr>
    <tr><td>RUT</td><td>${t?.rut || '—'}</td></tr>
    <tr><td>Empresa</td><td>${emp.razon_social || '—'}</td></tr>
    <tr><td>Faena</td><td>${datos.nombre_faena || '—'}</td></tr>
    <tr><td>Fecha</td><td>${fmtCorta(datos?.irl_fecha_induccion || t?.fecha_ingreso)}</td></tr>
  </table>

  <p style="margin-top:10px;"><strong>3. Identificación del Relator(a)</strong></p>
  <table>
    <tr><td>Nombre del relator(a)</td><td>${emp.representante || '—'}</td></tr>
    <tr><td>Empresa</td><td>${emp.razon_social || '—'}</td></tr>
    <tr><td>Fecha de inducción</td><td>${fmtCorta(datos?.irl_fecha_induccion || t?.fecha_ingreso)}</td></tr>
    <tr><td>Hora inicio</td><td>&nbsp;</td></tr>
    <tr><td>Hora término</td><td>&nbsp;</td></tr>
  </table>

  <p style="margin-top:10px;"><strong>4. Declaración de Recepción de IRL</strong>
    <!-- ✅ Corregido — leía t?.irl_declarado (trabajador, nunca poblado),
         mismo patrón que el EPP de arriba — ahora lee datos?.irl_declarado
         (el contrato, donde realmente se guarda). -->
    ${datos?.irl_declarado ? ` <span style="color:#0a7a35;">✅ Declarado recibido por ${elTrabajador} en su ficha</span>` : ''}
  </p>
  <p>Declaro haber recibido información clara y suficiente sobre los riesgos laborales
  asociados a mis funciones, así como respecto de las medidas preventivas y procedimientos
  de trabajo seguro, antes del inicio de mis labores.</p>
  <p>Asimismo, declaro comprender la importancia de cumplir las medidas de control indicadas,
  las cuales se encuentran contenidas en el Reglamento Interno de Orden, Higiene y Seguridad
  y en el Reglamento Especial para Empresas Contratistas y Subcontratistas.</p>

  <div class="firma-grid" style="margin-top:6px;">
    <div class="firma-box">
      <div class="firma-linea"></div>
      <div class="firma-nombre">${emp.representante || '______________'}</div>
      <div class="firma-rol">Firma Relator(a)</div>
    </div>
    <div class="firma-box">
      <div class="firma-linea"></div>
      <div class="firma-nombre">${t?.nombre || '______________'}</div>
      <div class="firma-rol">Firma ${Trabajador}</div>
      <div class="firma-rol">RUT: ${t?.rut || '___________'}</div>
      <div class="firma-rol">Fecha: ${fmtCorta(datos?.irl_fecha_induccion || t?.fecha_ingreso)}</div>
    </div>
  </div>
</div>
`}
</div>
</body></html>`;

  return { htmlCompleto, folioDoc, tipo };
}

/* Extrae solo el contenido interno del documento (sin <head>/<style>, sin botones
   de impresión) — usado para la Vista Previa en pantalla y para concatenar varios
   contratos en un solo documento de impresión masiva. */
function _contenidoInternoDocumento(htmlCompleto){
  let contenido = htmlCompleto.split('<div class="doc-wrap">')[1] || '';
  contenido = contenido.split('</body></html>')[0];
  contenido = contenido.replace(/<div class="no-print"[\s\S]*?<\/div>\s*\n/, '');
  return contenido;
}

/* Genera el PDF desde el formulario Individual (o para un trabajador del modo Masivo).
   soloContenido=true devuelve solo el contenido interno, para el combinado masivo. */
function generarPDFContrato(soloContenido){
  const id = document.getElementById('c-trabajador')?.value;
  if(!id){ toast('⚠️ Selecciona un trabajador primero','error'); return; }

  const datos    = obtenerDatosFormulario();
  const t        = trabajadores.find(x => x.id === id);
  const epId     = document.getElementById('c-empresa-propia')?.value || t?.empresa_propia_id || '';
  const emp      = getEmpresaEmpleadora(epId);
  const mandante = _mandanteSeleccionadoContrato();

  if(!datos.funcion_cargo){ toast('⚠️ Ingresa la función/cargo','error'); return; }
  if(!datos.nombre_faena){  toast('⚠️ Ingresa el nombre de la faena','error'); return; }

  const { htmlCompleto, folioDoc, tipo } = construirDocumentoContrato(t, emp, mandante, datos);

  // Registrar en Carpeta Laboral (aplica tanto en modo individual como masivo)
  const tipoTxt = { temporada:'Temporada', plazo_fijo:'Plazo Fijo', indefinido:'Indefinido' }[tipo] || tipo;
  registrarDocumentoCarpeta({
    trabajador_id:  id,
    trabajador_rut: t?.rut || '',
    empresa_propia_id: epId,
    tipo:           'contrato',
    subtipo:        tipo,
    folio:          folioDoc,
    fecha_firma:    datos.fecha_firma || '',
    descripcion:    `Contrato ${tipoTxt} — ${datos.nombre_faena || ''} — ${datos.temporada || ''}`.trim().replace(/—\s*$/, ''),
  });

  if(soloContenido){
    return _contenidoInternoDocumento(htmlCompleto);
  }

  const win = window.open('','_blank');
  win.document.write(htmlCompleto);
  win.document.close();
}

/* Abre exactamente ESE contrato guardado (Emitidos y Carpeta Laboral),
   no el que esté cargado en el formulario ni el último del trabajador.
   Muestra el término original firmado (las prórrogas van por anexo). */
function verContratoPorId(cid){
  if(typeof cargarContratos === 'function') cargarContratos();
  const c = contratos.find(x => x.id === cid);
  if(!c){ toast('⚠️ No se encontró el contrato', 'error'); return; }
  const t = trabajadores.find(x => _mismoTrabajador(x.id, c.trabajador_id)) || trabajadores.find(x => x.rut === c.trabajador_rut);
  const emp = getEmpresaEmpleadora(c.empresa_propia_id || t?.empresa_propia_id);
  const mandante = empresas.find(e => e.id === c.mandante_id) || null;
  const datos = { ...c, fecha_termino: c.fecha_termino_original || c.fecha_termino };
  const { htmlCompleto } = construirDocumentoContrato(t, emp, mandante, datos);
  const win = window.open('', '_blank');
  if(!win){ toast('⚠️ El navegador bloqueó la ventana del contrato', 'error'); return; }
  win.document.write(htmlCompleto);
  win.document.close();
}

function switchTabContratos(tab){
  tabContratosActivo = tab;
  const tabs = { 'ct-individual':'tab-ct-individual', 'ct-masivo':'tab-ct-masivo', 'ct-emitidos':'tab-ct-emitidos', anexos:'tab-anexos', epp:'tab-epp' };
  const subs = { 'ct-individual':'sub-tab-ct-individual', 'ct-masivo':'sub-tab-ct-masivo', 'ct-emitidos':'sub-tab-ct-emitidos', anexos:'sub-tab-anexos', epp:'sub-tab-epp' };
  const hdrBtns = document.getElementById('contratos-header-btns');
  const bloqueEmpresa = document.getElementById('bloque-empresa-compartida');
  const campoTipo = document.getElementById('campo-tipo-contrato-individual');

  Object.keys(tabs).forEach(key => {
    const btn = document.getElementById(tabs[key]);
    if(!btn) return;
    const activo = key === tab;
    btn.classList.toggle('activo', activo);
  });
  Object.keys(subs).forEach(key => {
    const el = document.getElementById(subs[key]);
    if(el) el.style.display = (key === tab) ? '' : 'none';
  });

  if(hdrBtns) hdrBtns.style.display = (tab === 'ct-individual') ? 'flex' : 'none';
  if(bloqueEmpresa) bloqueEmpresa.style.display = (tab === 'ct-individual' || tab === 'ct-masivo') ? 'block' : 'none';
  if(campoTipo) campoTipo.style.display = (tab === 'ct-individual') ? '' : 'none';

  if(tab === 'ct-individual') _initTabContratoIndividual();
  if(tab === 'ct-masivo')     _initTabContratoMasivo();
  if(tab === 'ct-emitidos')   _initTabContratosEmitidos();
  if(tab === 'anexos'){
    poblarSelectAnexoTrabajador();
    actualizarBadgesContratos();
    cambiarModoAnexo('individual');
  }
  if(tab === 'epp') initEppTab();
}

function actualizarBadgesContratos(){
  const bc = document.getElementById('badge-tab-contratos');
  const ba = document.getElementById('badge-tab-anexos');
  if(bc) bc.textContent = contratos.length;
  if(ba) ba.textContent = (anexos||[]).length;
}

/* ════════════════════════════════════════════════════════
   CONTRATOS EMITIDOS
   ════════════════════════════════════════════════════════ */
function _initTabContratosEmitidos(){
  const selEmp = document.getElementById('ce-f-empresa');
  const selReal = document.getElementById('c-empresa-propia');
  if(selEmp && selReal){
    const val = selEmp.value;
    selEmp.innerHTML = '<option value="">Todas</option>' + selReal.innerHTML.replace(/<option value="">[^<]*<\/option>/, '');
    if(val) selEmp.value = val;
  }

  const selMandante = document.getElementById('ce-f-mandante');
  if(selMandante){
    const val = selMandante.value;
    const mandantes = [];
    (contratos||[]).forEach(c => {
      const m = _mandanteDeContrato(c);
      if(m && !mandantes.some(x => x.id === m.id)) mandantes.push(m);
    });
    mandantes.sort((a,b) => a.nombre.localeCompare(b.nombre));
    selMandante.innerHTML = '<option value="">Todos</option>' + mandantes.map(m => `<option value="${m.id}">${m.nombre}</option>`).join('');
    if(val) selMandante.value = val;
  }

  renderContratosEmitidos();
}

/* Etiquetas de estado combinables — se calculan solas, nada se guarda a mano */
function _estadoTagsContrato(c, t){
  const tags = [];
  const hoy = hoyISO();
  // ✅ dic 2026 — contrato con finiquito: "Finiquitado" (gris), no "Vencido"
  const fins = (typeof finiquitos_guardados !== 'undefined' && finiquitos_guardados.length) ? finiquitos_guardados : (Datos.leer('agro_finiquitos', []) || []);
  const fin = fins.find(f => (f.rut === c.trabajador_rut || f.rut === t?.rut) && (f.fecha_termino || '') >= (c.fecha_inicio || '') && (!c.fecha_termino || (f.fecha_termino || '') <= (c.fecha_termino_original || c.fecha_termino) || f.contrato_id === c.id));
  if(fin){
    tags.push({txt:'Finiquitado', bg:'var(--gris-bg)', fg:'var(--texto2)'});
  } else if(c.tipo === 'indefinido' || !c.fecha_termino || c.fecha_termino >= hoy){
    tags.push({txt:'Vigente', bg:'var(--t-ok-sua)', fg:'var(--t-ok)'});
    // Por vencer: término dentro de los próximos 30 días
    const en30 = new Date(hoy + 'T12:00:00'); en30.setDate(en30.getDate() + 30);
    if(c.tipo !== 'indefinido' && c.fecha_termino && c.fecha_termino <= en30.toISOString().slice(0,10))
      tags.push({txt:'Por vencer', bg:'var(--t-aviso-sua)', fg:'var(--t-aviso)'});
  }
  else tags.push({txt:'Vencido', bg:'var(--t-peligro-sua)', fg:'var(--t-peligro)'});

  const yaRectificado = (carpeta||[]).some(d => _mismoTrabajador(d.trabajador_id, c.trabajador_id) && d.tipo === 'rectificacion_contrato');
  if(yaRectificado) tags.push({txt:'Rectificado', bg:'var(--t-aviso-sua)', fg:'var(--t-aviso)'});

  if(c.fecha_termino_original) tags.push({txt:'Prorrogado', bg:'var(--t-acento-sua)', fg:'var(--t-acento-osc)'});
  const tieneAnexo = (anexos||[]).some(a => a.contrato_id === c.id || _mismoTrabajador(a.trabajador_id, c.trabajador_id));
  if(tieneAnexo) tags.push({txt:'Con Anexo', bg:'var(--t-acento-sua)', fg:'var(--t-acento-osc)'});

  return tags;
}

function renderContratosEmitidos(){
  const fEmpresa  = document.getElementById('ce-f-empresa')?.value || '';
  const fMandante = document.getElementById('ce-f-mandante')?.value || '';
  const fTipo     = document.getElementById('ce-f-tipo')?.value || '';
  const fEstado   = document.getElementById('ce-f-estado')?.value || '';
  const fBuscar   = (document.getElementById('ce-f-buscar')?.value || '').toLowerCase().trim();
  const fInicio   = document.getElementById('ce-f-inicio')?.value || '';
  const fTermino  = document.getElementById('ce-f-termino')?.value || '';

  let lista = (contratos||[]).map(c => {
    const t = trabajadores.find(x => _mismoTrabajador(x.id, c.trabajador_id) || x.rut === c.trabajador_rut);
    const mandante = _mandanteDeContrato(c);
    return { c, t, mandante, tags: _estadoTagsContrato(c, t||{}) };
  });

  if(fEmpresa)  lista = lista.filter(({c}) => (c.empresa_propia_id||'') === fEmpresa);
  if(fMandante) lista = lista.filter(({mandante}) => mandante?.id === fMandante);
  if(fTipo)     lista = lista.filter(({c}) => c.tipo === fTipo);
  if(fBuscar)   lista = lista.filter(({t}) => t?.nombre?.toLowerCase().includes(fBuscar) || t?.rut?.toLowerCase().includes(fBuscar));
  if(fInicio)   lista = lista.filter(({c}) => !c.fecha_inicio || c.fecha_inicio >= fInicio);
  if(fTermino)  lista = lista.filter(({c}) => !c.fecha_termino || c.fecha_termino <= fTermino);

  // Botones rápidos por estado, con la cantidad según los demás filtros
  const ESTADOS_CE = [['', 'Todos'], ['Vigente', 'Vigentes'], ['Por vencer', 'Por vencer (30 días)'], ['Vencido', 'Vencidos'], ['Finiquitado', 'Finiquitados'], ['Con Anexo', 'Con anexo'], ['Rectificado', 'Rectificados']];
  const conTag = (l, tx) => tx ? l.filter(({tags}) => tags.some(tg => tg.txt === tx)) : l;
  const chipsEl = document.getElementById('ce-chips');
  if(chipsEl){
    chipsEl.innerHTML = ESTADOS_CE.map(([tx, lab]) => {
      const n = conTag(lista, tx).length;
      if(tx && !n && fEstado !== tx) return '';
      return `<button type="button" class="ce-chip ${fEstado === tx ? 'on' : ''}" onclick="_filtrarEstadoCE('${tx}')">${lab} <b>${n}</b></button>`;
    }).join('');
  }
  lista = conTag(lista, fEstado);
  const hayFiltro = fEmpresa || fMandante || fTipo || fEstado || fBuscar || fInicio || fTermino;
  const contEl = document.getElementById('ce-contador');
  if(contEl) contEl.innerHTML = `Mostrando <b>${lista.length}</b> de ${contratos.length} contrato${contratos.length !== 1 ? 's' : ''}${hayFiltro ? ' · <button type="button" class="ce-limpiar" onclick="_limpiarFiltrosCE()">Limpiar filtros</button>' : ''}`;

  lista.sort((a,b) => (b.c.creado_en||'').localeCompare(a.c.creado_en||''));

  const badge = document.getElementById('badge-tab-contratos');
  if(badge) badge.textContent = contratos.length;

  const tbody = document.getElementById('tbody-contratos-emitidos');
  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:24px;color:var(--texto3);">Sin contratos que coincidan con el filtro</td></tr>`;
    return;
  }

  // ✅ Corregido — mismo bug de zona horaria de toda la sesión, ahora en
  // la tabla de "Contratos Emitidos" (fecha de firma/término mostradas
  // podían salir un día antes de la real).
  const fmt = v => v ? new Date(v+'T12:00:00').toLocaleDateString('es-CL') : '—';
  const tipoTxt = { temporada:'Temporada', plazo_fijo:'Plazo Fijo', indefinido:'Indefinido' };

  tbody.innerHTML = lista.map(({c,t,mandante,tags}) => `
    <tr>
      <td>${c.numero_contrato ? 'Nº '+c.numero_contrato : 'S/N'}</td>
      <td>${fmt(c.creado_en)}</td>
      <td>${fmt(c.fecha_firma)}</td>
      <td>${t?.nombre || 'Trabajador eliminado'}</td>
      <td>${getEmpresaEmpleadora(c.empresa_propia_id)?.nombre || '—'}</td>
      <td>${mandante?.nombre || '—'}</td>
      <td>${tipoTxt[c.tipo] || c.tipo}</td>
      <td>${fmt(c.fecha_inicio)}</td>
      <td>${c.tipo==='indefinido' ? '—' : fmt(c.fecha_termino)}</td>
      <td>${tags.map(tg => `<span style="background:${tg.bg};color:${tg.fg};font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;margin-right:3px;white-space:nowrap;">${tg.txt}</span>`).join('')}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-secondary btn-sm" title="Ver PDF" onclick="verContratoPorId('${c.id}')"><i class="ti ti-file-type-pdf"></i></button>
        <button class="btn btn-secondary btn-sm" title="Rectificar" onclick="abrirRectificacion('${c.id}')"><i class="ti ti-edit"></i></button>
        <button class="btn btn-secondary btn-sm" title="Crear Anexo" onclick="switchTabContratos('anexos')"><i class="ti ti-paperclip"></i></button>
        <button class="btn btn-secondary btn-sm" title="Carpeta Laboral" onclick="verPerfilTrabajador('${t?.id||''}')"><i class="ti ti-folder"></i></button>
      </td>
    </tr>`).join('');
}

function _filtrarEstadoCE(tx){
  const el = document.getElementById('ce-f-estado');
  if(el) el.value = tx;
  renderContratosEmitidos();
}
function _limpiarFiltrosCE(){
  ['ce-f-empresa','ce-f-mandante','ce-f-tipo','ce-f-estado','ce-f-buscar','ce-f-inicio','ce-f-termino'].forEach(id => {
    const el = document.getElementById(id); if(el) el.value = '';
  });
  renderContratosEmitidos();
}


/* ════ Reglas legales del contrato (trampas del Paso 4) ════ */

/* Jornada parcial (Art. 40 bis): no superior a dos tercios de la jornada ordinaria máxima. */
function _esJornadaParcial(horas, fecha){
  const h = parseFloat(horas);
  if(!(h > 0)) return false;
  const max = (typeof _jornadaMaximaLegal === 'function') ? _jornadaMaximaLegal(fecha || hoyISO()) : 42;
  return h <= Math.floor(max * 2 / 3);
}

/* Edad cumplida a una fecha (AAAA-MM-DD). null si no hay fecha de nacimiento. */
function _edadAFecha(fechaNac, fecha){
  if(!fechaNac) return null;
  const n = new Date(fechaNac + 'T12:00:00'), f = new Date((fecha || hoyISO()) + 'T12:00:00');
  let e = f.getFullYear() - n.getFullYear();
  if(f.getMonth() < n.getMonth() || (f.getMonth() === n.getMonth() && f.getDate() < n.getDate())) e--;
  return e;
}
const _minDeHora = h => { const [a, b] = String(h || '').split(':').map(Number); return (a || 0) * 60 + (b || 0); };

/* Adolescentes (15 a 17 años): Arts. 13 a 18 del Código del Trabajo (Ley 21.271).
   Máximo 30 horas semanales, 8 diarias (6 en año escolar) y sin trabajo entre 21:00 y 08:00. */
function _reglasMenorEdad(t, jornada, colMin, fechaInicio){
  const edad = _edadAFecha(t?.fecha_nacimiento, fechaInicio);
  const r = { bloqueos: [], avisos: [], edad };
  if(edad === null || edad >= 18) return r;
  if(edad < 15){ r.bloqueos.push(`${t.nombre} tiene ${edad} años: los menores de 15 años no pueden trabajar.`); return r; }
  let semana = 0; const mas8 = [], mas6 = [], noche = [];
  DIAS_JORNADA.forEach(d => {
    const x = jornada?.[d];
    if(!x?.activo || !x.inicio || !x.fin) return;
    const h = (_minDeHora(x.fin) - _minDeHora(x.inicio) - (colMin || 0)) / 60;
    semana += h;
    if(h > 8) mas8.push(d); else if(h > 6) mas6.push(d);
    if(_minDeHora(x.inicio) < 8 * 60 || _minDeHora(x.fin) > 21 * 60) noche.push(d);
  });
  const hs = Math.round(semana * 10) / 10;
  if(hs > 30) r.bloqueos.push(`${t.nombre} tiene ${edad} años: su jornada no puede superar 30 horas semanales (tiene ${String(hs).replace('.', ',')}).`);
  if(mas8.length) r.bloqueos.push(`${t.nombre}: un menor de edad no puede trabajar más de 8 horas diarias (${mas8.join(', ')}).`);
  if(noche.length) r.bloqueos.push(`${t.nombre}: un menor de edad no puede trabajar entre las 21:00 y las 08:00 (${noche.join(', ')}).`);
  if(mas6.length) r.avisos.push(`Durante el año escolar el máximo es de 6 horas diarias (${mas6.join(', ')} supera${mas6.length > 1 ? 'n' : ''} 6 horas). Solo corresponde si es período de vacaciones.`);
  r.avisos.push('Antes de firmar debe tener la autorización del padre, la madre o quien lo tenga a su cuidado, y el certificado de que está estudiando o terminó la enseñanza media.');
  return r;
}

/* Contrato del trabajador que se superpone con uno nuevo que empieza en "inicio". */
function _contratoQueSeSuperpone(t, inicio, excluirId){
  return (contratos || []).find(c => c.id !== excluirId && (_mismoTrabajador(c.trabajador_id, t?.id) || c.trabajador_rut === t?.rut) &&
    (c.tipo === 'indefinido' || !c.fecha_termino || !inicio || c.fecha_termino >= inicio));
}

/* Término después de la vigencia del contrato con el mandante: solo aviso
   (el contrato de trabajo es con la contratista, Art. 183-A). */
function _avisoVigenciaMandante(mandante, termino, tipo){
  const v = mandante?.vigencia_contrato;
  if(!v) return '';
  if(tipo === 'indefinido' || (termino && termino > v))
    return `El contrato de la contratista con ${mandante.nombre} vence el ${fmtFecha(v)} y este contrato ${tipo === 'indefinido' ? 'es indefinido' : 'termina el ' + fmtFecha(termino)}. Revisa que siga habiendo faena para este trabajador.`;
  return '';
}

/* ── RECTIFICACIÓN ADMINISTRATIVA ─────────────────────────
   Solo campos propios del contrato — RUT/Nombre no se corrigen aquí
   porque pertenecen al registro del Trabajador (Registro Personal). */
let _rectContratoId = null;

const RECT_CAMPOS_TXT = {
  funcion_cargo:    'Cargo',
  nombre_faena:     'Faena',
  sueldo_monto:     'Sueldo',
  tipo_remuneracion:'Forma de pago',
  fecha_firma:      'Fecha de firma',
  fecha_termino:    'Fecha de término',
  ciudad_firma:     'Ciudad de firma',
};

function abrirRectificacion(contratoId){
  const c = contratos.find(x => x.id === contratoId);
  if(!c){ toast('⚠️ Contrato no encontrado', 'error'); return; }
  const t = trabajadores.find(x => _mismoTrabajador(x.id, c.trabajador_id));

  _rectContratoId = contratoId;
  document.getElementById('rect-trabajador-nombre').textContent = `${t?.nombre||'—'} · ${t?.rut||c.trabajador_rut}`;
  document.getElementById('rect-valor-nuevo').value = '';
  document.getElementById('rect-motivo').value = '';
  document.getElementById('rect-campo').value = 'funcion_cargo';
  _cargarValorAnteriorRectificacion();
  document.getElementById('modal-rectificacion').style.display = 'flex';
}

function cerrarModalRectificacion(){
  document.getElementById('modal-rectificacion').style.display = 'none';
  _rectContratoId = null;
}

function _cargarValorAnteriorRectificacion(){
  const c = contratos.find(x => x.id === _rectContratoId);
  if(!c) return;
  const campo = document.getElementById('rect-campo').value;
  const tipoTxt = { mensual:'Mensual', diaria:'Diaria (Jornal)' };
  let valor = c[campo];
  if(campo === 'tipo_remuneracion') valor = tipoTxt[valor] || valor;
  if(campo === 'sueldo_monto') valor = valor ? '$' + Number(valor).toLocaleString('es-CL') : '';
  // ✅ Corregido — mismo bug de zona horaria, ahora en el "valor anterior"
  // que se muestra al rectificar fecha_firma/fecha_termino.
  const esCampoFecha = campo === 'fecha_firma' || campo === 'fecha_termino';
  if(esCampoFecha && valor) valor = new Date(valor+'T12:00:00').toLocaleDateString('es-CL');
  document.getElementById('rect-valor-anterior').value = valor || '—';

  // ✅ Corregido — el campo "Nuevo valor" era texto libre incluso para
  // fechas: sin selector de calendario ni validación de formato, un
  // valor tipeado a mano en formato distinto a AAAA-MM-DD (ej.
  // "21/08/2026") se guardaba tal cual, rompiendo en silencio todos
  // los cálculos posteriores que dependen de esa fecha (Alertas,
  // Liquidaciones, etc. — confirmado con un caso real: da NaN días
  // hasta el vencimiento). Ahora usa un selector de calendario real
  // cuando el campo elegido es una fecha, igual que el resto del
  // sistema.
  // Control según el campo: listas para cargo, faena y forma de pago (antes
  // texto libre: "Diaria" con mayúscula dejaba el contrato como mensual).
  const wrap = document.getElementById('rect-valor-nuevo-wrap');
  const ayuda = document.getElementById('rect-ayuda');
  if(ayuda) ayuda.textContent = '';
  if(wrap){
    let html = '<input type="text" id="rect-valor-nuevo">';
    if(esCampoFecha) html = '<input type="date" id="rect-valor-nuevo">';
    else if(campo === 'sueldo_monto') html = '<input type="number" id="rect-valor-nuevo" min="0" step="1" placeholder="Ej: 560000">';
    else if(campo === 'tipo_remuneracion') html = '<select id="rect-valor-nuevo"><option value="">— Elegir —</option><option value="mensual">Mensual</option><option value="diaria">Diaria (Jornal)</option></select>';
    else if(campo === 'funcion_cargo'){
      const cargos = [...new Set((typeof CARGOS_PARES !== 'undefined' ? CARGOS_PARES : []).flat())].sort();
      html = '<select id="rect-valor-nuevo" onchange="_ayudaRectCargo()"><option value="">— Elegir cargo —</option>' + cargos.map(x => `<option value="${x}">${x}</option>`).join('') + '</select>';
    } else if(campo === 'nombre_faena'){
      const m = empresas.find(e => e.id === c.mandante_id);
      const fa = (m?.faenas || []).map(f => f.nombre || f);
      html = fa.length ? '<select id="rect-valor-nuevo"><option value="">— Elegir faena —</option>' + fa.map(x => `<option value="${x}">${x}</option>`).join('') + '</select>'
                       : '<input type="text" id="rect-valor-nuevo" placeholder="El mandante no tiene faenas registradas">';
      if(ayuda) ayuda.textContent = m ? `Faenas de ${m.nombre}.` : '';
    } else if(campo === 'ciudad_firma') html = '<input type="text" id="rect-valor-nuevo" data-fmt="ciudad" autocomplete="off" placeholder="Ej: Linares">';
    wrap.innerHTML = html;
    if(campo === 'fecha_termino' && c.fecha_termino_original && ayuda)
      ayuda.textContent = `Este contrato tiene prórroga hasta el ${fmtFecha(c.fecha_termino)}: se corrige el término original del contrato; la prórroga se mantiene.`;
  }
}

function _textoValorRect(campo, v, largo){
  if(campo === 'tipo_remuneracion') return ({ mensual:'Mensual', diaria:'Diaria (Jornal)' })[v] || v;
  if(campo === 'sueldo_monto'){
    const n = parseInt(String(v).replace(/\D/g,'')) || 0;
    return '$' + n.toLocaleString('es-CL') + (largo ? ` (${numeroALetras(n).trim()} pesos)` : '');
  }
  if((campo === 'fecha_firma' || campo === 'fecha_termino') && /^\d{4}-\d{2}-\d{2}$/.test(v)) return fmtFecha(v);
  return v;
}

function _ayudaRectCargo(){
  const v = document.getElementById('rect-valor-nuevo')?.value;
  const lab = (typeof laborDeCargo === 'function' && v) ? laborDeCargo(v) : '';
  const ay = document.getElementById('rect-ayuda');
  if(ay) ay.textContent = lab ? `Labor: ${lab}` : '';
}

function guardarRectificacion(){
  const c = contratos.find(x => x.id === _rectContratoId);
  if(!c){ toast('⚠️ Contrato no encontrado', 'error'); return; }

  const campo = document.getElementById('rect-campo').value;
  const valorAnteriorTxt = document.getElementById('rect-valor-anterior').value;
  const valorNuevo = document.getElementById('rect-valor-nuevo').value.trim();
  const motivo = document.getElementById('rect-motivo').value.trim();

  if(!valorNuevo){ toast('⚠️ Ingresa el nuevo valor', 'error'); return; }
  if(!motivo){ toast('⚠️ Ingresa el motivo de la rectificación', 'error'); return; }

  // ✅ Resguardo adicional — aunque el campo ya usa type="date" para
  // fechas, se valida el formato igual antes de guardar (defensa en
  // profundidad, por si el valor llega de otra forma).
  if((campo === 'fecha_firma' || campo === 'fecha_termino') && !/^\d{4}-\d{2}-\d{2}$/.test(valorNuevo)){
    toast('⚠️ La fecha no tiene un formato válido — selecciónala con el calendario','error'); return;
  }

  const t = trabajadores.find(x => _mismoTrabajador(x.id, c.trabajador_id));

  // Mismas reglas que al crear el contrato
  if(campo === 'sueldo_monto'){
    const monto = parseInt(String(valorNuevo).replace(/\D/g,'')) || 0;
    const periodo = (c.fecha_firma || hoyISO()).slice(0, 7);
    const min = (typeof _sueldoMinimoAplicable === 'function') ? _sueldoMinimoAplicable(t, periodo) : null;
    const refMax = (typeof _jornadaMaximaLegal === 'function') ? _jornadaMaximaLegal(c.fecha_firma || hoyISO()) : 42;
    const hs = parseFloat(c.horas_semanales) || refMax;
    const prop = min ? Math.round(min.monto * Math.min(hs, refMax) / refMax) : 0;
    if(c.tipo_remuneracion !== 'diaria' && prop && monto < prop){
      toast(`⛔ El sueldo ($${monto.toLocaleString('es-CL')}) es menor al ingreso mínimo legal para ${hs} horas semanales: $${prop.toLocaleString('es-CL')}`, 'error'); return;
    }
  }
  if(campo === 'fecha_termino' && t?.fecha_ingreso && valorNuevo < t.fecha_ingreso){
    toast(`⛔ La fecha de término es anterior al ingreso (${fmtFecha(t.fecha_ingreso)})`, 'error'); return;
  }

  cargarContratos();
  const idx = contratos.findIndex(x => x.id === _rectContratoId);
  if(idx < 0){ toast('⚠️ Contrato no encontrado', 'error'); return; }

  const cc = contratos[idx];
  if(campo === 'sueldo_monto'){ cc.sueldo_monto = parseInt(String(valorNuevo).replace(/\D/g,'')) || 0; cc.sueldo_minimo_legal = false; }
  else if(campo === 'fecha_termino' && cc.fecha_termino_original) cc.fecha_termino_original = valorNuevo; // la prórroga se mantiene
  else cc[campo] = valorNuevo;
  // Cargo: la labor del contrato sigue al cargo del catálogo
  if(campo === 'funcion_cargo' && typeof laborDeCargo === 'function' && laborDeCargo(valorNuevo)) cc.labor_cargo = laborDeCargo(valorNuevo);
  guardarContratos();

  const refRect = 'rect:' + Date.now().toString(36) + ':' + campo;
  const datosConstancia = { contrato_id: cc.id, campo, anterior: valorAnteriorTxt, nuevo: _textoValorRect(campo, valorNuevo, true),
    motivo, fecha: hoyISO(), folio: 'RECT-' + (cc.numero_contrato || '') + '-' + Date.now().toString(36).slice(-4).toUpperCase(), ref_id: refRect };
  (cc.rectificaciones = cc.rectificaciones || []).push(datosConstancia); // para volver a imprimir la constancia
  guardarContratos();
  registrarDocumentoCarpeta({
    trabajador_id:  c.trabajador_id,
    trabajador_rut: c.trabajador_rut,
    empresa_propia_id: c.empresa_propia_id || '',
    tipo:           'rectificacion_contrato',
    subtipo:        campo,
    fecha_firma:    hoyISO(),
    ref_id:         refRect, // cada rectificación es un documento propio
    folio:          datosConstancia.folio,
    descripcion:    `Rectificación — ${RECT_CAMPOS_TXT[campo]||campo}: "${valorAnteriorTxt}" → "${_textoValorRect(campo, valorNuevo)}". Motivo: ${motivo}`,
  });

  toast(`✅ Rectificación guardada para ${t?.nombre||''}. Imprime la constancia y que la firmen ambas partes.`, 'exito');
  cerrarModalRectificacion();
  renderContratosEmitidos();
  imprimirConstanciaRectificacion(datosConstancia);
}

/* Constancia de rectificación (1 hoja, para firmar): corrige un error de
   escritura del contrato; no es una nueva condición (para eso, un Anexo). */
const _RECT_FUENTE = { funcion_cargo:'cargo', nombre_faena:'lugar', sueldo_monto:'remuneracion', tipo_remuneracion:'remuneracion', fecha_termino:'vigencia' };
function _constanciaRectificacionHTML(k){
  const c = contratos.find(x => x.id === k.contrato_id) || {};
  const t = trabajadores.find(x => _mismoTrabajador(x.id, c.trabajador_id)) || {};
  const emp = getEmpresaEmpleadora(c.empresa_propia_id || t.empresa_propia_id) || {};
  const fuente = _RECT_FUENTE[k.campo];
  const donde = fuente && typeof _refClausulaContrato === 'function'
    ? `en la cláusula <strong>${_refClausulaContrato(fuente, c.tipo)}</strong> del contrato` : 'en el encabezado del contrato';
  const _ = v => v || '___________';
  const razon = emp.razon_social || emp.nombre;
  const html = `<div class="doc-folio">Folio: ${k.folio || ''}${c.numero_contrato ? ' · Contrato Nº ' + c.numero_contrato : ''}</div>
<h1>Constancia de rectificación de contrato de trabajo</h1>
<p>En <strong>${_(c.ciudad_firma || emp.ciudad)}</strong>, a ${fmtFecha(k.fecha)}, entre <strong>${_(razon)}</strong>, RUT <strong>${_(emp.rut)}</strong>,
representada legalmente por don(ña) <strong>${_(emp.representante)}</strong>, RUT <strong>${_(emp.rut_representante)}</strong>,
domiciliada en <strong>${_(emp.direccion)}</strong>, en adelante <em>"el Empleador"</em>, y don <strong>${_(t.nombre)}</strong>,
RUT <strong>${_(t.rut || c.trabajador_rut)}</strong>, domiciliado en <strong>${_(t.domicilio)}</strong>, en adelante
<em>"el Trabajador"</em>, se deja constancia de lo siguiente:</p>
<div class="clausula"><div class="clausula-head"><span class="clausula-badge">01</span><span class="clausula-tit">Primera — Antecedentes</span></div>
<p>Las partes suscribieron con fecha <strong>${fmtFecha(c.fecha_firma)}</strong> el contrato de trabajo${c.numero_contrato ? ' Nº <strong>' + c.numero_contrato + '</strong>' : ''}, que se encuentra vigente.</p></div>
<div class="clausula"><div class="clausula-head"><span class="clausula-badge">02</span><span class="clausula-tit">Segunda — Rectificación</span></div>
<p>Por un error material de escritura, ${donde} se consignó como <strong>${(RECT_CAMPOS_TXT[k.campo] || k.campo).toLowerCase()}</strong>
<strong>${k.anterior}</strong>, en circunstancias que lo acordado por las partes fue <strong>${k.nuevo}</strong>. Motivo: ${k.motivo}.</p></div>
<div class="clausula"><div class="clausula-head"><span class="clausula-badge">03</span><span class="clausula-tit">Tercera — Alcance</span></div>
<p>Esta constancia solo corrige un error de escritura y rige desde la fecha del contrato; no constituye una nueva condición de trabajo.
Las demás cláusulas del contrato y de sus anexos se mantienen vigentes y sin cambios.</p></div>
<div class="firma-cierre"><div class="clausula"><div class="clausula-head"><span class="clausula-badge">04</span><span class="clausula-tit">Cuarta — Ejemplares</span></div>
<p>La presente constancia se firma en dos ejemplares de igual tenor y fecha, declarando el Trabajador recibir uno en este acto.</p></div>
<div class="firma-grid"><div><div class="firma-linea"></div><div class="firma-nombre">${razon || ''}</div><div class="firma-rol">Empleador · RUT: ${emp.rut || ''}</div></div>
<div><div class="firma-linea"></div><div class="firma-nombre">${t.nombre || ''}</div><div class="firma-rol">Trabajador</div><div class="firma-rol">RUT: ${t.rut || ''}</div></div></div></div>`;
  return typeof _ajustarGeneroAnexo === 'function' ? _ajustarGeneroAnexo(html, t) : html;
}
function imprimirConstanciaRectificacionPorRef(ref){
  cargarContratos();
  for(const c of contratos){ const k = (c.rectificaciones || []).find(r => r.ref_id === ref); if(k) return imprimirConstanciaRectificacion(k); }
  toast('⚠️ Esta rectificación es anterior a las constancias: no tiene constancia guardada', 'error');
}
function imprimirConstanciaRectificacion(k){
  if(!k) return;
  const css = (typeof ANEXO_DOC_CSS !== 'undefined') ? ANEXO_DOC_CSS : '';
  const win = window.open('', '_blank');
  if(!win){ toast('⚠️ El navegador bloqueó la ventana de la constancia. Puedes imprimirla desde la Carpeta del trabajador.', 'error'); return; }
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Constancia de rectificación</title>
<style>${css} .no-print{margin-bottom:24px;} @media print{.no-print{display:none !important;}}</style></head><body>
<div class="doc-wrap"><div class="no-print" style="display:flex;gap:10px;">
<button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">🖨️ Imprimir / Guardar PDF</button>
<button onclick="window.close()" style="padding:10px 16px;background:#fff;color:#0B1218;border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">Cerrar</button></div>
${_constanciaRectificacionHTML(k)}</div></body></html>`);
  win.document.close();
}

/* ════════════════════════════════════════════════════════
   CONTRATOS MASIVOS
   ════════════════════════════════════════════════════════ */

/* Se llama al abrir la pestaña "Contrato Individual" */
function _initTabContratoIndividual(){
  document.getElementById('c-trabajador').value = '';
  limpiarPreview();
  poblarSelectTrabajadoresContrato();
}

/* ════════════════════════════════════════════════════════
   CONTRATO MASIVO — Empresa Propia → Mandante → Cargo → lista
   Simplificado tras el Bypass de Mandante: ya no se agrupa por
   Mandante (un trabajador sin Contrato todavía no tiene Mandante).
   El Mandante y el Cargo se ELIGEN una vez para todo el lote — no
   se leen de cada trabajador. "Masivo" es, por diseño, un lote
   homogéneo (mismo Cargo, mismas condiciones); un caso único (ej.
   un Supervisor) se sube por Contrato Individual.
   ════════════════════════════════════════════════════════ */

/* Se llama al abrir la pestaña "Contratos Masivos" */
/* ════════════════════════════════════════════════════════
   CONTRATO MASIVO — rediseño completo (reporte de Contratos, Punto 13)
   Nuevo flujo: Empresa Empleadora → bloques automáticos agrupados por
   Cargo (ya viene de Registro Personal, sin selector manual) → el
   usuario abre un bloque a la vez, selecciona trabajadores → Bloque 1
   del formulario de configuración recién ahí pide Mandante (que trae
   la Faena) — "un grupo por Mandante" es la regla, con aviso visible.
   Reemplaza el flujo anterior donde Mandante y Cargo se elegían ANTES
   de ver la lista de candidatos.
   ════════════════════════════════════════════════════════ */

/* Se llama al abrir la pestaña "Contratos Masivos" */
function _initTabContratoMasivo(){
  _masivoSel = new Set(); _masivoCargo = {};
  renderBloquesMasivo();
}

/* Un trabajador tiene contrato vigente si existe un documento tipo 'contrato' en su carpeta laboral */
function _tieneContratoVigente(rut){
  return (carpeta || []).some(d => d.trabajador_rut === rut && d.tipo === 'contrato');
}

// ✅ Paso A2 (18-12-2026) — una sola lista de pendientes (no un bloque por
// cargo): se marcan los trabajadores del lote y se asigna la labor masiva
// o individual. _masivoCargo guarda el cargo elegido por trabajador.
let _masivoSel = new Set();
let _masivoCargo = {};       // { id_trabajador: cargo }
let _masivoFiltroCargo = '';
let _configGruposActuales = [];

/* Candidatos base: activos, de la Empresa Propia elegida arriba, sin Contrato vigente */
function _candidatosMasivoBase(){
  const epId = document.getElementById('c-empresa-propia')?.value || '';
  if(!epId) return [];
  return trabajadores.filter(t => t.estado === 'activo' && (t.empresa_propia_id||'') === epId && !_tieneContratoVigente(t.rut));
}

/* Cargo del trabajador en el lote: el elegido aquí o el de su ficha. Si la
   ficha trae un nombre antiguo (alias, ej. "Fumigador"), se usa el nombre
   unido del catálogo en su forma m/f (ej. "Aplicador de Agroquímicos"). */
function _cargoMasivo(t){
  if(_masivoCargo[t.id] !== undefined) return _masivoCargo[t.id];
  const c = typeof cargoDelCatalogo === 'function' ? cargoDelCatalogo(t.funcion_cargo) : null;
  return c ? (t.sexo === 'Mujer' ? c.f : c.m) : (t.funcion_cargo || '');
}

/* Opciones de cargo del catálogo en la forma (m/f) que corresponde al trabajador. */
function _opcionesCargoMasivo(t, valor){
  const fem = t?.sexo === 'Mujer';
  const cat = (typeof CATALOGO_CARGOS !== 'undefined') ? CATALOGO_CARGOS : [];
  const enCat = typeof cargoDelCatalogo === 'function' ? cargoDelCatalogo(valor) : null;
  const opts = cat.map(c => { const n = fem ? c.f : c.m; return `<option value="${n}" ${enCat === c ? 'selected' : ''}>${n}</option>`; }).join('');
  const fuera = valor && !enCat ? `<option value="${valor}" selected>${valor} (sin labor en catálogo)</option>` : '';
  return `<option value="" ${!valor ? 'selected' : ''}>— Elegir cargo —</option>${fuera}${opts}`;
}

function renderBloquesMasivo(){
  const epId    = document.getElementById('c-empresa-propia')?.value || '';
  const cont    = document.getElementById('masivo-bloques');
  const vacio   = document.getElementById('masivo-lista-vacio');
  const resumen = document.getElementById('masivo-pendientes-resumen');
  if(!cont) return;

  if(!epId){
    cont.innerHTML = '';
    if(vacio){ vacio.style.display = 'block'; vacio.textContent = 'Selecciona una Empresa Empleadora arriba para mostrar sus trabajadores pendientes de contrato.'; }
    if(resumen) resumen.textContent = '';
    return;
  }

  const candidatos = _candidatosMasivoBase();
  // limpia selecciones de trabajadores que ya no están pendientes
  [..._masivoSel].forEach(id => { const t = candidatos.find(x => x.id === id); if(!t || _docMigratorioVencido(t)) _masivoSel.delete(id); });
  if(!candidatos.length){
    cont.innerHTML = '';
    if(vacio){ vacio.style.display = 'block'; vacio.textContent = 'Esta empresa no tiene trabajadores pendientes de contrato en este momento.'; }
    if(resumen) resumen.textContent = '';
    return;
  }
  if(vacio) vacio.style.display = 'none';

  const norm = c => (typeof cargoDelCatalogo === 'function' && cargoDelCatalogo(c)?.m) || c || 'Sin cargo';
  const cargosFicha = [...new Set(candidatos.map(t => norm(_cargoMasivo(t))))].sort((a,b) => a.localeCompare(b));
  const lista = candidatos
    .filter(t => !_masivoFiltroCargo || norm(_cargoMasivo(t)) === _masivoFiltroCargo)
    .slice().sort((a,b) => (a.nombre||'').localeCompare(b.nombre||''));

  if(resumen){
    resumen.textContent = `${candidatos.length} trabajador${candidatos.length!==1?'es':''} pendiente${candidatos.length!==1?'s':''} de contrato. Marca los del lote; el cargo viene de su ficha y puedes cambiarlo en la fila.${candidatos.some(_docMigratorioVencido) ? ' Los que tienen el documento migratorio vencido no se pueden marcar hasta actualizar su ficha.' : ''}`;
  }

  const marcables = lista.filter(t => !_docMigratorioVencido(t));
  const todosMarcados = marcables.length && marcables.every(t => _masivoSel.has(t.id));
  cont.innerHTML = `
    <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px;">
      <div class="f-group" style="min-width:200px;">
        <label class="form-label">Filtrar por cargo</label>
        <select class="f-input" onchange="_masivoFiltroCargo=this.value;renderBloquesMasivo()">
          <option value="">Todos los cargos</option>
          ${cargosFicha.map(c => `<option value="${c}" ${c===_masivoFiltroCargo?'selected':''}>${c}</option>`).join('')}
        </select>
      </div>
      </div>
    </div>
    <div style="border:1px solid var(--borde);border-radius:8px;overflow:hidden;">
      <label style="display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:14.5px;font-weight:600;background:#F5F8F9;border-bottom:1px solid var(--borde);cursor:pointer;">
        <input type="checkbox" ${todosMarcados?'checked':''} onchange="_toggleTodosMasivo(this.checked)" style="width:auto;"> Marcar todos los visibles (${marcables.length})
      </label>
      <div style="max-height:360px;overflow-y:auto;">
        ${lista.map(t => {
          const cargo = _cargoMasivo(t);
          const sinLabor = cargo && typeof laborDeCargo === 'function' && !laborDeCargo(cargo);
          const vencido = _docMigratorioVencido(t);
          const cambiaFicha = _masivoCargo[t.id] !== undefined && _masivoCargo[t.id] && _masivoCargo[t.id] !== t.funcion_cargo;
          return `
          <div style="display:grid;grid-template-columns:auto 1fr 220px auto;gap:10px;align-items:center;padding:7px 12px;border-bottom:1px solid var(--borde);font-size:14.5px;${vencido?'background:var(--t-peligro-sua);':''}">
            <input type="checkbox" data-id="${t.id}" ${_masivoSel.has(t.id)?'checked':''} ${vencido?'disabled title="Documento migratorio vencido"':''} onchange="_toggleCheckMasivo('${t.id}', this.checked)" style="width:auto;">
            <span>${t.nombre} <span class="rut-mono">${t.rut}</span>${vencido ? `<span class="masivo-nota" style="color:var(--t-peligro);"><i class="ti ti-alert-triangle"></i> Documento migratorio vencido el ${fmtFecha(t.fecha_venc_migratorio)}: actualiza su ficha en Registro Personal.</span>` : ''}${cambiaFicha ? `<span class="masivo-nota" style="color:var(--t-aviso);"><i class="ti ti-info-circle"></i> Su ficha dice "${t.funcion_cargo || 'sin cargo'}"; al generar el contrato quedará "${_masivoCargo[t.id]}".</span>` : ''}</span>
            <select class="f-input" style="padding:5px 8px;font-size:13.5px;${!cargo||sinLabor?'border-color:var(--t-aviso);':''}" onchange="_cambiarCargoMasivo('${t.id}', this.value)">${_opcionesCargoMasivo(t, cargo)}</select>
            <span style="font-size:13.5px;color:var(--texto3);white-space:nowrap;" title="Fecha de ingreso">${t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'}</span>
          </div>`; }).join('')}
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;flex-wrap:wrap;gap:8px;">
      <span id="contador-masivo" style="font-size:13.5px;color:var(--texto3);">${_masivoSel.size ? `${_masivoSel.size} trabajador${_masivoSel.size!==1?'es':''} marcado${_masivoSel.size!==1?'s':''}` : 'Marca los trabajadores del lote'}</span>
      <button class="btn btn-primary btn-sm" onclick="abrirConfigGrupoMasivo()" ${_masivoSel.size?'':'disabled'}><i class="ti ti-settings"></i> Configurar y generar contratos (${_masivoSel.size})</button>
    </div>`;
}

function _toggleCheckMasivo(id, val){
  const t = trabajadores.find(x => x.id === id);
  if(val && _docMigratorioVencido(t)){ toast('⚠️ Documento migratorio vencido: actualiza su ficha antes del contrato', 'error'); renderBloquesMasivo(); return; }
  if(val) _masivoSel.add(id); else _masivoSel.delete(id); renderBloquesMasivo();
}
/* Documento migratorio vencido (mismo criterio que Registro Personal): no se
   le puede hacer contrato hasta actualizar la ficha. */
function _docMigratorioVencido(t){
  return !!(t?.fecha_venc_migratorio && t.tipo_doc_migratorio !== 'Documento en trámite' && t.fecha_venc_migratorio < hoyISO());
}

function _toggleTodosMasivo(val){
  const norm = c => (typeof cargoDelCatalogo === 'function' && cargoDelCatalogo(c)?.m) || c || 'Sin cargo';
  _candidatosMasivoBase().filter(t => !_masivoFiltroCargo || norm(_cargoMasivo(t)) === _masivoFiltroCargo)
    .filter(t => !_docMigratorioVencido(t))
    .forEach(t => { if(val) _masivoSel.add(t.id); else _masivoSel.delete(t.id); });
  renderBloquesMasivo();
}
function _cambiarCargoMasivo(id, cargo){ _masivoCargo[id] = cargo; renderBloquesMasivo(); }
/* Valores por defecto del lote (Paso A2): ciudad de la empresa, sueldo
   mínimo vigente según Indicadores, jornada de 42 h, colación 60 min. */
function _sueldoMinimoVigenteMasivo(){
  const per = hoyISO().slice(0,7);
  if(typeof getRentaMinima === 'function'){
    const r = getRentaMinima(per);
    if(r) return r;
    const ult = (typeof indicadores !== 'undefined' ? indicadores : []).filter(i => i.periodo <= per && i.renta_minima).sort((a,b) => b.periodo.localeCompare(a.periodo))[0];
    if(ult) return ult.renta_minima;
  }
  return '';
}
const JORNADA_MASIVO_DEFECTO = jornadaDefectoPorColacion(60);   // 42 h con 60 min de colación

/* ── CONFIGURACIÓN DEL GRUPO (Bloque 1: Mandante+Faena · Bloque 2:
   condiciones · Bloque 3: documentación) ────────────────────────── */
function abrirConfigGrupoMasivo(){
  const candidatos = _candidatosMasivoBase();
  const trabsSel = candidatos.filter(t => _masivoSel.has(t.id));
  if(!trabsSel.length){ toast('⚠️ Marca al menos un trabajador', 'error'); return; }
  const vencidos = trabsSel.filter(_docMigratorioVencido);
  if(vencidos.length){ toast(`⚠️ Documento migratorio vencido: ${vencidos.map(t => t.nombre).join(', ')}`, 'error'); return; }
  const sinCargo = trabsSel.filter(t => !_cargoMasivo(t));
  if(sinCargo.length){ toast(`⚠️ Falta el cargo de: ${sinCargo.map(t => t.nombre).join(', ')}`, 'error'); return; }
  const cargos = [...new Set(trabsSel.map(_cargoMasivo))];
  const cargo = cargos.join(', ');

  const gid = 'lote';
  _configGruposActuales = [{ gid, mandanteId: '', mandanteNombre: '', cargo, trabajadores: trabsSel, firmas: {} }];

  const epId = document.getElementById('c-empresa-propia')?.value || '';
  const emp  = (typeof getEmpresaEmpleadora === 'function' ? getEmpresaEmpleadora(epId) : null) || {};
  const ciudadDef = emp.ciudad || emp.comuna || '';
  const sueldoDef = _sueldoMinimoVigenteMasivo();

  const cont = document.getElementById('config-grupos-contenido');
  cont.innerHTML = `
    <div style="border:1px solid var(--borde);border-radius:10px;padding:14px;">
      <div style="font-size:14.5px;font-weight:700;margin-bottom:4px;">${trabsSel.length} trabajador${trabsSel.length!==1?'es':''}</div>
      <div style="font-size:13.5px;color:var(--texto2);margin-bottom:12px;">Cargos: ${cargos.map(c => `${c} (${trabsSel.filter(t => _cargoMasivo(t) === c).length})`).join(' · ')}</div>

      <div class="cfg-seccion" style="border-top:none;padding-top:0;">1 — Empresa mandante y faena</div>
      <div class="fila-compacta" style="margin-bottom:10px;">
        <div class="f-group">
          <label class="form-label">Empresa Mandante *</label>
          <select class="f-input" id="cfg-mandante-${gid}" onchange="_onCambioMandanteConfigGrupo('${gid}')">
            ${_opcionesMandantePorCargo(cargos, '— Seleccionar mandante —')}
          </select>
        </div>
      </div>
      <div class="f-group" id="cfg-faena-wrap-${gid}" style="margin-bottom:4px;">
        <label class="form-label">Faena *</label>
        <input class="f-input" id="cfg-faena-${gid}" placeholder="Selecciona primero la Empresa Mandante">
      </div>
      <div id="cfg-aviso-faena-${gid}" class="aviso-horario" style="display:none;"></div>
      <div style="margin-bottom:10px;"></div>

      <div class="cfg-seccion">2 — Trabajadores y fechas</div>
      <div class="nota-campo" style="margin-bottom:8px;">Cada contrato empieza en la fecha de ingreso de su ficha. La firma viene con la fecha de hoy y puedes cambiarla en cada fila.</div>
      <input type="hidden" id="cfg-firma-${gid}" value="${hoyISO()}">
      <div id="cfg-tabla-lote-${gid}" style="margin-bottom:6px;"></div>
      <div id="cfg-aviso-firma-${gid}" style="display:none;font-size:14.5px;color:var(--danger);background:var(--t-peligro-sua);border-radius:6px;padding:6px 10px;margin-bottom:8px;"></div>

      <div class="cfg-seccion">3 — Contrato y horario</div>
      <div class="fila-compacta" style="margin-bottom:8px;">
        <div class="f-group"><label class="form-label">Tipo de contrato</label>
          <select class="f-input" id="cfg-tipo-${gid}" onchange="_onCambioTipoConfigGrupo('${gid}')">
            <option value="temporada">Contrato de Temporada</option>
            <option value="plazo_fijo">Contrato a Plazo Fijo</option>
            <option value="indefinido">Contrato Indefinido</option>
          </select>
        </div>
        <div class="f-group" id="cfg-campo-termino-${gid}"><label class="form-label">Fecha de término *</label><input class="f-input" type="date" id="cfg-termino-${gid}"></div>
        <div class="f-group" id="cfg-campo-temporada-${gid}"><label class="form-label">Temporada *</label><input class="f-input" id="cfg-temporada-${gid}" placeholder="Ej: 2026-2027"></div>
      </div>
      <div class="fila-compacta" style="margin-bottom:8px;">
        <div class="f-group"><label class="form-label">Colación</label><select class="f-input" id="cfg-colacion-${gid}" onchange="_onColacionGrupo('${gid}')"><option value="30">30 minutos</option><option value="45">45 minutos</option><option value="60" selected>60 minutos</option></select></div>
        <div class="f-group"><label class="form-label">Horas semanales (auto)</label><input class="f-input" id="cfg-horas-${gid}" readonly style="background:var(--gris-bg);"></div>
      </div>
      <div style="font-size:14.5px;font-weight:700;color:var(--texto3);margin-bottom:6px;">Horario</div>
      <div id="cfg-jornada-${gid}" style="border:1px solid var(--borde);border-radius:8px;overflow:hidden;margin-bottom:8px;"></div>
      <div id="cfg-aviso-horario-${gid}" class="aviso-horario" style="display:none;"></div>
      <div id="cfg-control-${gid}" style="font-size:13.5px;margin-top:4px;"></div>
      <div style="margin-bottom:12px;"></div>

      <div class="cfg-seccion">4 — Condiciones</div>
      <div class="nota-campo" style="margin-bottom:8px;">Ya vienen completas; revísalas.</div>
      <div class="fila-compacta" style="margin-bottom:8px;">
        <div class="f-group"><label class="form-label">Ciudad de firma</label><input class="f-input" id="cfg-ciudad-${gid}" data-fmt="ciudad" autocomplete="off" value="${ciudadDef}" placeholder="Ej: Santiago"></div>
        <div class="f-group"><label class="form-label">Forma de pago</label>
          <select class="f-input" id="cfg-formapago-${gid}">
            <option value="mensual" selected>Mensual</option>
            <option value="diaria">Diaria (Jornal)</option>
          </select>
        </div>
      </div>
      <div class="fila-compacta" style="margin-bottom:8px;">
        <div class="f-group"><label class="form-label">Sueldo ($)</label><input class="f-input" type="number" id="cfg-valor-${gid}" value="${sueldoDef}" placeholder="Sueldo mínimo vigente"></div>
        <div class="f-group"><label class="form-label">Medio de pago</label>
          <select class="f-input" id="cfg-mediopago-${gid}" title="Art. 54: en efectivo, salvo que el trabajador pida otro medio">
            <option value="efectivo" selected>Efectivo</option>
            <option value="transferencia">Transferencia bancaria</option>
            <option value="cheque">Cheque o vale vista</option>
          </select>
        </div>
      </div>
      <label class="check-linea" id="cfg-aloja-wrap-${gid}"><input type="checkbox" id="cfg-aloja-${gid}" checked> <span>Alojan en su domicilio <span style="color:var(--texto3);">(constancia en el contrato con la dirección de cada ficha)</span></span></label>
      <label class="check-linea" style="margin-bottom:8px;"><input type="checkbox" id="cfg-constancias-${gid}" checked> <span>Incluir constancias (EPP, RIOHS e IRL) al final de cada contrato</span></label>
      <div class="nota-campo" style="margin-bottom:8px;">En la cláusula de lugar de trabajo se nombran todas las otras mandantes activas. Si alguien no debe ir a alguna, hazle su contrato en Contrato Individual.</div>
      <div style="font-size:14.5px;font-weight:700;color:var(--texto3);margin:8px 0;">Documentación y Prevención</div>
      <div id="cfg-epp-${gid}"></div>
    </div>`;

  _renderJornadaDiasGrupo(gid, JORNADA_MASIVO_DEFECTO);
  const eppCont = document.getElementById(`cfg-epp-${gid}`);
  if(eppCont){
    eppCont.innerHTML = _htmlFormularioEpp(`cfg-${gid}`, {irl_declarado:true});
    // La fecha de inducción RIOHS/IRL y la fecha de entrega EPP usan la misma
    // Fecha de Firma del lote — se ocultan los campos propios de
    // _htmlFormularioEpp para no pedirlas dos veces.
    const indInput = document.getElementById(`cfg-${gid}-irl-fecha-induccion`);
    if(indInput) indInput.closest('.form-group').style.display = 'none';
    const eppFechaInput = document.getElementById(`cfg-${gid}-epp-fecha-entrega`);
    if(eppFechaInput) eppFechaInput.closest('.form-group').style.display = 'none';
  }

  _abrirModalArriba('modal-config-grupos-masivo');
}

/* Abre un cuadro flotante siempre desde arriba (si antes se bajó, no queda abajo). */
function _abrirModalArriba(id){
  const m = document.getElementById(id);
  if(!m) return;
  m.style.display = 'flex';
  m.scrollTop = 0;
  m.querySelectorAll('*').forEach(el => { if(el.scrollTop) el.scrollTop = 0; });
}

/* Bloque 1 — al elegir Mandante, trae su Faena automáticamente (mismo
   criterio que Contrato Individual desde el Punto 6 del reporte). */
function _onCambioMandanteConfigGrupo(gid){
  const sel = document.getElementById(`cfg-mandante-${gid}`);
  const mandante = empresas.find(e => (e.id||e.rut) === sel?.value);
  const g = _configGruposActuales.find(x => x.gid === gid);
  if(g){ g.mandanteId = sel?.value || ''; g.mandanteNombre = mandante?.nombre || ''; }

  const wrap = document.getElementById(`cfg-faena-wrap-${gid}`);
  if(!wrap) return;
  const faenas = mandante?.faenas || [];
  wrap.innerHTML = `<label class="form-label">Faena *</label>` + (faenas.length
    ? `<select class="f-input" id="cfg-faena-${gid}" onchange="_avisoFaenaGrupo('${gid}')">
        ${_opcionesFaenaPorCargo(faenas, _cargosDelGrupo(g), '')}
      </select>`
    : `<input class="f-input" id="cfg-faena-${gid}" placeholder="${mandante ? mandante.nombre+' no tiene faenas registradas' : 'Selecciona primero la Empresa Mandante'}" oninput="_avisoFaenaGrupo('${gid}')">`);
  _avisoFaenaGrupo(gid);
}

function _cargosDelGrupo(g){
  return [...new Set((g?.trabajadores || []).map(_cargoMasivo).filter(Boolean))];
}
function _avisoFaenaGrupo(gid){
  const el = document.getElementById(`cfg-aviso-faena-${gid}`);
  if(!el) return;
  const g = _configGruposActuales.find(x => x.gid === gid);
  const html = _textoAvisoFaena(document.getElementById(`cfg-faena-${gid}`)?.value || '', _cargosDelGrupo(g));
  el.innerHTML = html; el.style.display = html ? 'block' : 'none';
}

function cerrarModalConfigGruposMasivo(){
  document.getElementById('modal-config-grupos-masivo').style.display = 'none';
}

function _onCambioTipoConfigGrupo(gid){
  const tipo = document.getElementById(`cfg-tipo-${gid}`)?.value;
  const campoTemp = document.getElementById(`cfg-campo-temporada-${gid}`);
  const campoTermino = document.getElementById(`cfg-campo-termino-${gid}`);
  if(campoTemp) campoTemp.style.display = tipo === 'temporada' ? '' : 'none';
  if(campoTermino) campoTermino.style.display = tipo === 'indefinido' ? 'none' : '';
  const alojaW = document.getElementById(`cfg-aloja-wrap-${gid}`);
  if(alojaW) alojaW.style.display = tipo === 'indefinido' ? 'none' : '';
  _actualizarAvisoFirmaGrupo(gid);
}

/* Misma base que Individual (_renderJornadaDiasBase), con ids propios por grupo */
function _renderJornadaDiasGrupo(gid, jornada){
  _renderJornadaDiasBase(`cfg-jornada-${gid}`, (tipo,i) => `cfg-${tipo}-${gid}-${i}`, jornada || null, `document.getElementById('cfg-jornada-${gid}').dataset.defecto='';_actualizarHorasGrupo('${gid}')`);
  const _c = document.getElementById(`cfg-jornada-${gid}`);
  if(_c) _c.dataset.defecto = (!jornada || jornada === JORNADA_MASIVO_DEFECTO) ? '1' : '';
  _onCambioTipoConfigGrupo(gid);
  _actualizarHorasGrupo(gid);
}

function _actualizarHorasGrupo(gid){
  const horasEl = document.getElementById(`cfg-horas-${gid}`);
  const lj = _leerJornadaGrupo(gid);
  if(horasEl) horasEl.value = lj.horas_semanales;
  _avisoHorarioJornada(`cfg-aviso-horario-${gid}`, lj.jornada_dias);
  _controlJornada(`cfg-control-${gid}`, lj.jornada_dias, document.getElementById(`cfg-colacion-${gid}`)?.value);
}
function _onColacionGrupo(gid){
  const c = document.getElementById(`cfg-jornada-${gid}`);
  if(c && c.dataset.defecto === '1'){
    _renderJornadaDiasGrupo(gid, jornadaDefectoPorColacion(document.getElementById(`cfg-colacion-${gid}`)?.value));
    const c2 = document.getElementById(`cfg-jornada-${gid}`); if(c2) c2.dataset.defecto = '1';
  } else _actualizarHorasGrupo(gid);
}

function _leerJornadaGrupo(gid){
  const colMin = _colacionMinutos(document.getElementById(`cfg-colacion-${gid}`)?.value);
  const { jornada: j, totalHoras } = _leerJornadaDiasBase((tipo,i) => `cfg-${tipo}-${gid}-${i}`, colMin);
  const distribucion = _distribucionEnPalabras(j);
  return { jornada_dias: j, horas_semanales: totalHoras, distribucion_jornada: distribucion };
}

/* Firma de cada trabajador del lote: la editada en su fila o la de hoy. */
function _firmaDeTrabajadorLote(g, t){
  return (t && g?.firmas?.[t.id]) || document.getElementById(`cfg-firma-${g?.gid}`)?.value || hoyISO();
}
function _cambiarFirmaLote(gid, id, valor){
  const g = _configGruposActuales.find(x => x.gid === gid);
  if(!g) return;
  g.firmas = g.firmas || {};
  if(valor) g.firmas[id] = valor; else delete g.firmas[id];
  _actualizarAvisoFirmaGrupo(gid);
}

/* Art. 9 Código del Trabajo: 5 días para contratos de Temporada (obra/faena <30 días),
   15 días para Plazo Fijo/Indefinido, contados desde el ingreso real del trabajador. */
function _actualizarAvisoFirmaGrupo(gid){
  const g = _configGruposActuales.find(x => x.gid === gid);
  const avisoEl = document.getElementById(`cfg-aviso-firma-${gid}`);
  const tablaEl = document.getElementById(`cfg-tabla-lote-${gid}`);
  if(!g) return;

  const tipo = document.getElementById(`cfg-tipo-${gid}`)?.value;
  const limite = tipo === 'temporada' ? 5 : 15;
  let _tRow = null;
  const diasDesde = f => { const firma = _firmaDeTrabajadorLote(g, _tRow); return (firma && f) ? Math.round((new Date(firma + 'T00:00:00') - new Date(f + 'T00:00:00')) / 86400000) : null; };

  const filas = g.trabajadores.slice().sort((a,b) => (a.fecha_ingreso||'').localeCompare(b.fecha_ingreso||'') || (a.nombre||'').localeCompare(b.nombre||''));
  const atrasados = filas.filter(t => { _tRow = t; const d = diasDesde(t.fecha_ingreso); return d !== null && d > limite; });

  if(tablaEl){
    tablaEl.innerHTML = `
      <div style="border:1px solid var(--borde);border-radius:8px;overflow:hidden;">
        <div style="max-height:220px;overflow-y:auto;">
          <table class="tabla" style="min-width:0;margin:0;">
            <thead><tr><th>Trabajador</th><th>Ingreso e inicio</th><th>Firma</th></tr></thead>
            <tbody>${filas.map(t => {
              _tRow = t;
              const d = diasDesde(t.fecha_ingreso), tarde = d !== null && d > limite;
              return `<tr${tarde ? ' style="background:var(--t-peligro-sua);"' : ''}>
                <td>${t.nombre}</td>
                <td>${t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '<span style="color:var(--t-peligro);">Sin fecha de ingreso</span>'}</td>
                <td style="white-space:nowrap;"><input type="date" class="f-input cfg-firma-fila" style="width:150px;padding:4px 8px;display:inline-block;" value="${_firmaDeTrabajadorLote(g, t)}" onchange="_cambiarFirmaLote('${gid}','${t.id}',this.value)">${tarde ? ` <span style="color:var(--t-peligro);" title="Pasaron ${d} días desde el ingreso">⚠️ ${d} días</span>` : ''}</td>
              </tr>`; }).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  if(!avisoEl) return;
  if(atrasados.length){
    avisoEl.style.display = 'block';
    avisoEl.textContent = `⚠️ ${atrasados.length} de ${filas.length} contrato${filas.length!==1?'s':''} se firma${atrasados.length!==1?'n':''} después del plazo legal de ${limite} días desde el ingreso (artículo 9 del Código del Trabajo).`;
  } else {
    avisoEl.style.display = 'none';
  }
}

/* ── VALIDACIÓN + PANTALLA DE CONFIRMACIÓN (antes de generar nada) ──────── */
function _leerConfigGrupoMasivo(gid){
  const tipo = document.getElementById(`cfg-tipo-${gid}`)?.value;
  return {
    mandanteSel: document.getElementById(`cfg-mandante-${gid}`)?.value,
    tipo,
    ciudad:      document.getElementById(`cfg-ciudad-${gid}`)?.value.trim(),
    termino:     document.getElementById(`cfg-termino-${gid}`)?.value,
    temporada:   document.getElementById(`cfg-temporada-${gid}`)?.value.trim(),
    colacion:    String(_colacionMinutos(document.getElementById(`cfg-colacion-${gid}`)?.value) || ''),
    firma:       document.getElementById(`cfg-firma-${gid}`)?.value,
    formaPago:   document.getElementById(`cfg-formapago-${gid}`)?.value,
    valor:       document.getElementById(`cfg-valor-${gid}`)?.value,
    faena:       document.getElementById(`cfg-faena-${gid}`)?.value.trim(),
    inicio:      '', // cada contrato empieza en la fecha de ingreso de su ficha
    medioPago:   document.getElementById(`cfg-mediopago-${gid}`)?.value || 'efectivo',
    aloja:       tipo !== 'indefinido' && document.getElementById(`cfg-aloja-${gid}`)?.checked !== false,
    constancias: document.getElementById(`cfg-constancias-${gid}`)?.checked !== false,
  };
}

/* Arma el objeto `datos` de un contrato del lote para un trabajador puntual
   — función pura, sin efectos secundarios, usada tanto para la vista previa
   (sin guardar nada) como para la generación final (guardando de verdad). */
function _construirDatosContratoMasivo(g, cfgCompleto, t, mandanteObj){
  return {
    trabajador_id: t.id,
    trabajador_rut: t.rut,
    empresa_rut: mandanteObj?.rut || '',
    empresa_propia_id: t.empresa_propia_id || '',
    tipo: cfgCompleto.tipo_contrato,
    ciudad_firma: cfgCompleto.ciudad_firma,
    fecha_firma: _firmaDeTrabajadorLote(g, t),
    funcion_cargo: _cargoMasivo(t),
    labor_cargo:   (typeof laborDeCargo === 'function') ? laborDeCargo(_cargoMasivo(t)) : '',
    nombre_faena: cfgCompleto.faena || '',
    ubicacion_faena: [mandanteObj?.direccion, mandanteObj?.comuna].filter(Boolean).join(', '),
    region: mandanteObj?.region || '',
    mandante_id: g.mandanteId || '',
    mandante_nombre: mandanteObj?.nombre || '',
    mandante_rut: mandanteObj?.rut || '',
    mandante_direccion: mandanteObj?.direccion || '',
    mandante_comuna: mandanteObj?.comuna || '',
    mandante_region: mandanteObj?.region || '',
    temporada: cfgCompleto.temporada || '',
    fecha_inicio: cfgCompleto.inicio || t.fecha_ingreso || '',
    fecha_termino: cfgCompleto.fecha_termino || '',
    horas_semanales: Number(cfgCompleto.horas_semanales) || null,
    distribucion_jornada: cfgCompleto.distribucion_jornada,
    jornada_dias: cfgCompleto.jornada_dias,
    colacion: cfgCompleto.colacion,
    tipo_remuneracion: cfgCompleto.forma_pago,
    sueldo_monto: Number(cfgCompleto.valor) || null,
    // ✅ dic 2026 — pactado justo al mínimo vigente → "sueldo mínimo legal"
    sueldo_minimo_legal: cfgCompleto.forma_pago !== 'diaria' && typeof _minimoLegalContrato === 'function'
      && Number(cfgCompleto.valor) === _minimoLegalContrato(t.rut, { horas_semanales: Number(cfgCompleto.horas_semanales) || null }, (cfgCompleto.fecha_firma || cfgCompleto.inicio || hoyISO()).slice(0, 7)),
    sueldo_escrito: numeroALetras(cfgCompleto.valor).trim() + ' pesos',
    medio_pago: cfgCompleto.medio_pago || 'efectivo',
    aloja_domicilio: !!cfgCompleto.aloja_domicilio,
    incluir_constancias: cfgCompleto.incluir_constancias !== false,
    beneficios: [],
    estado: 'activo',
    creado_en: new Date().toISOString(),
    epp_entregados: cfgCompleto.epp_entregados,
    epp_otro: cfgCompleto.epp_otro,
    epp_fecha_entrega: _firmaDeTrabajadorLote(g, t),
    irl_fecha_induccion: _firmaDeTrabajadorLote(g, t),
    irl_tipo: cfgCompleto.irl_tipo,
    irl_declarado: cfgCompleto.irl_declarado,
  };
}

/* Arma cfgCompleto (config del grupo + EPP/RIOHS + jornada) a partir de los
   campos leídos por _leerConfigGrupoMasivo — separado para poder llamarlo
   tanto desde la vista previa como desde la generación final. */
function _construirCfgCompletoMasivo(gid, cfg){
  const { jornada_dias, horas_semanales, distribucion_jornada } = _leerJornadaGrupo(gid);
  const eppDatos = _leerFormularioEpp(`cfg-${gid}`);
  return {
    tipo_contrato:  cfg.tipo,
    faena:          cfg.faena,
    inicio:         cfg.inicio,
    ciudad_firma:   cfg.ciudad,
    temporada:      cfg.tipo === 'temporada' ? cfg.temporada : '',
    fecha_termino:  cfg.tipo !== 'indefinido' ? cfg.termino : '',
    colacion:       cfg.colacion,
    jornada_dias, horas_semanales, distribucion_jornada,
    fecha_firma:    cfg.firma,
    forma_pago:     cfg.formaPago,
    medio_pago:     cfg.medioPago || 'efectivo',
    aloja_domicilio: !!cfg.aloja,
    incluir_constancias: cfg.constancias !== false,
    valor:          parseInt(cfg.valor) || 0,
    epp_entregados: eppDatos.epp_entregados,
    epp_otro:       eppDatos.epp_otro,
    epp_fecha_entrega: cfg.firma,
    irl_fecha_induccion: cfg.firma,
    irl_tipo:       document.getElementById(`cfg-${gid}-irl-tipo`)?.value || '',
    irl_declarado:  eppDatos.irl_declarado,
  };
}

function generarContratosGrupoMasivo(){
  const g = _configGruposActuales[0];
  if(!g){ toast('⚠️ Vuelve a abrir "Configurar y generar contratos"', 'error'); return; }
  const gid = g.gid;

  const cfg = _leerConfigGrupoMasivo(gid);
  const { mandanteSel, tipo, ciudad, termino, temporada, colacion, firma, formaPago, valor, faena } = cfg;
  if(!mandanteSel){ toast(`⚠️ Selecciona la Empresa Mandante para "${g.cargo}"`, 'error'); return; }
  if(!faena){ toast(`⚠️ Ingresa/selecciona la Faena para "${g.cargo}"`, 'error'); return; }
  if(!ciudad){ toast(`⚠️ Ingresa la ciudad de firma para "${g.cargo}"`, 'error'); return; }
  if(tipo !== 'indefinido' && !termino){ toast(`⚠️ Ingresa la fecha de término para "${g.cargo}"`, 'error'); return; }
  if(tipo === 'temporada' && !temporada){ toast(`⚠️ Ingresa el nombre de la temporada para "${g.cargo}"`, 'error'); return; }
  if(!colacion){ toast(`⚠️ Ingresa la colación para "${g.cargo}"`, 'error'); return; }
  if(!firma){ toast(`⚠️ Ingresa la fecha de firma para "${g.cargo}"`, 'error'); return; }
  if(!formaPago){ toast(`⚠️ Selecciona la forma de pago para "${g.cargo}"`, 'error'); return; }
  if(!valor || parseInt(valor) <= 0){ toast(`⚠️ Ingresa el sueldo en "4 — Condiciones"`, 'error'); return; }
  const terminaAntes = (tipo !== 'indefinido' && termino) ? g.trabajadores.filter(t => t.fecha_ingreso && termino < t.fecha_ingreso) : [];
  if(terminaAntes.length){ toast(`⚠️ La fecha de término es anterior al ingreso de: ${terminaAntes.map(t => t.nombre).join(', ')}`, 'error'); return; }

  // Sueldo mínimo (bloquea), menores de 18 años (bloquea/avisa) y vigencia del mandante (avisa)
  {
    const lj = _leerJornadaGrupo(gid);
    const horasLote = parseFloat(lj.horas_semanales) || 0;
    const refMax = (typeof _jornadaMaximaLegal === 'function') ? _jornadaMaximaLegal(firma || hoyISO()) : 42;
    const bajoMin = g.trabajadores.map(t => {
      const min = (typeof _sueldoMinimoAplicable === 'function') ? _sueldoMinimoAplicable(t, (t.fecha_ingreso || firma || hoyISO()).slice(0, 7)) : null;
      const prop = min ? Math.round(min.monto * Math.min(horasLote || refMax, refMax) / refMax) : 0;
      return { t, prop };
    }).filter(x => x.prop && parseInt(valor) < x.prop);
    if(bajoMin.length){ toast(`⛔ El sueldo ($${parseInt(valor).toLocaleString('es-CL')}) es menor al ingreso mínimo legal ($${bajoMin[0].prop.toLocaleString('es-CL')})`, 'error'); return; }
    const bloqueos = [], avisos = [];
    g.trabajadores.forEach(t => {
      const r = _reglasMenorEdad(t, lj.jornada_dias, _colacionMinutos(colacion), t.fecha_ingreso);
      bloqueos.push(...r.bloqueos);
      if(r.avisos.length) avisos.push(`${t.nombre} (${r.edad} años): ${r.avisos.join(' ')}`);
    });
    if(bloqueos.length){ toast('⛔ ' + bloqueos.join(' ') + ' Hazle su contrato en Contrato individual con una jornada que cumpla.', 'error'); return; }
    if(avisos.length && !confirm(`⚠️ Menores de edad en el lote:\n\n• ${avisos.join('\n• ')}\n\n¿Continuar?`)) return;
    const mAviso = _avisoVigenciaMandante(empresas.find(e => e.id === mandanteSel), termino, tipo);
    if(mAviso && !confirm(`⚠️ ${mAviso}\n\n¿Continuar?`)) return;
    const avIni = _avisoInicioInhabil(g.trabajadores);
    if(avIni && !confirm(avIni)) return;
  }

  // Se eliminó la validación contra vigencia_contrato del Mandante:
  // el contrato de trabajo es exclusivamente entre el trabajador y la
  // Empresa Propia (Art. 183-A Código del Trabajo / Ley 20.123) — el
  // Mandante no tiene rol legal en los términos del contrato de trabajo,
  // así que no correspondía bloquear la fecha de término por esto.

  // Todo validado — se abre la revisión (vista previa real, sin guardar nada
  // todavía) en vez de generar directo.
  abrirConfirmacionMasivo(g);
}

let _previewContratosMasivoActual = [];
let _previewContratosMasivoIdx = 0;

function abrirConfirmacionMasivo(g){
  const gid = g.gid;
  const epId = document.getElementById('c-empresa-propia')?.value || '';
  const emp = getEmpresaEmpleadora(epId);

  document.getElementById('conf-masivo-empresa').textContent  = emp?.razon_social || emp?.nombre || '—';
  document.getElementById('conf-masivo-mandante').textContent = g.mandanteNombre || '—';
  document.getElementById('conf-masivo-cargo').textContent    = g.cargo || '—';

  const resumen = document.getElementById('conf-masivo-trab-resumen');
  if(resumen) resumen.textContent = `Trabajadores seleccionados (${g.trabajadores.length}) ▼`;
  const lista = document.getElementById('conf-masivo-trab-lista');
  if(lista){
    lista.innerHTML = g.trabajadores
      .slice().sort((a,b) => a.nombre?.localeCompare(b.nombre))
      .map(t => `<li>${t.nombre} <span class="rut-mono">(${t.rut})</span></li>`)
      .join('');
  }

  // Vista previa real — mismos datos y mismo motor de documento que la
  // generación final (construirDocumentoContrato), solo que acá no se
  // guarda nada todavía. Se genera un documento por trabajador para que
  // la revisión sea fiel (cargo/faena pueden variar por persona).
  const cfg = _leerConfigGrupoMasivo(gid);
  const cfgCompleto = _construirCfgCompletoMasivo(gid, cfg);
  const mandanteObj = empresas.find(e => e.id === g.mandanteId || e.rut === g.mandanteId);

  _previewContratosMasivoActual = g.trabajadores.map(t => {
    const empT = getEmpresaEmpleadora(t.empresa_propia_id);
    const datos = _construirDatosContratoMasivo(g, cfgCompleto, t, mandanteObj);
    const { htmlCompleto } = construirDocumentoContrato(t, empT, mandanteObj, datos);
    return { nombre: t.nombre, htmlCompleto };
  });
  _previewContratosMasivoIdx = 0;
  _renderPreviewContratoMasivo();

  _abrirModalArriba('modal-confirmacion-masivo');
}

function _renderPreviewContratoMasivo(){
  const total = _previewContratosMasivoActual.length;
  const cont  = document.getElementById('conf-masivo-preview');
  const nav   = document.getElementById('conf-masivo-nav');
  if(!cont || !total) return;

  const actual = _previewContratosMasivoActual[_previewContratosMasivoIdx];
  cont.innerHTML = actual.htmlCompleto ? _contenidoInternoDocumento(actual.htmlCompleto) : '<p style="color:var(--texto3);">Sin documento</p>';

  if(nav){
    nav.style.display = total > 1 ? 'flex' : 'none';
    const contador = document.getElementById('conf-masivo-nav-contador');
    if(contador) contador.textContent = `${actual.nombre} — ${_previewContratosMasivoIdx+1} de ${total}`;
    const prev = document.getElementById('conf-masivo-nav-prev');
    const next = document.getElementById('conf-masivo-nav-next');
    if(prev) prev.disabled = _previewContratosMasivoIdx === 0;
    if(next) next.disabled = _previewContratosMasivoIdx === total - 1;
  }
}

function _navPreviewContratoMasivo(delta){
  const total = _previewContratosMasivoActual.length;
  _previewContratosMasivoIdx = Math.max(0, Math.min(total - 1, _previewContratosMasivoIdx + delta));
  _renderPreviewContratoMasivo();
}

function cerrarModalConfirmacionMasivo(){
  document.getElementById('modal-confirmacion-masivo').style.display = 'none';
}

/* ── GENERACIÓN DIRECTA DE CONTRATOS (sin Excel de por medio) ───────────── */
function confirmarYGenerarContratosMasivo(){
  const g = _configGruposActuales[0];
  if(!g){ toast('⚠️ Vuelve a abrir "Configurar y generar contratos"', 'error'); return; }
  const gid = g.gid;

  cargarContratos();
  const contenidos = [];
  let generados = 0;

  const cfg = _leerConfigGrupoMasivo(gid);
  const cfgCompleto = _construirCfgCompletoMasivo(gid, cfg);

  // ✅ A9 — misma validación de jornada que el contrato individual; la
  // jornada es una sola para todo el grupo, así que se avisa una vez.
  if(typeof _validarDistribucionJornada === 'function'){
    const probJ = _validarDistribucionJornada(cfgCompleto.jornada_dias, _colacionMinutos(cfg.colacion), cfg.firma || hoyISO());
    if(!_confirmarJornadaLegal(probJ, `contratos del grupo (${g.trabajadores.length})`)) return;
  }
  const mandanteObj = empresas.find(e => e.id === g.mandanteId || e.rut === g.mandanteId);
  const tipoTxt = { temporada:'Temporada', plazo_fijo:'Plazo Fijo', indefinido:'Indefinido' }[cfgCompleto.tipo_contrato] || cfgCompleto.tipo_contrato;

  g.trabajadores.forEach(t => {
    const emp = getEmpresaEmpleadora(t.empresa_propia_id);
    const datos = _construirDatosContratoMasivo(g, cfgCompleto, t, mandanteObj);

    const existe = -1; // contrato nuevo: nunca reemplaza a otro
    if(existe >= 0) contratos[existe] = {...contratos[existe], ...datos};
    else contratos.push({id: Date.now().toString() + '_' + t.id, numero_contrato: _siguienteNumeroContrato(datos.empresa_propia_id), ...datos});

    // ✅ Sincronización del Bypass de Mandante — mismo criterio que en el
    // Contrato Individual: el trabajador refleja el Mandante de su
    // Contrato más reciente, para que el resto del sistema siga
    // funcionando sin cambios (Dashboard, Empresas, Asistencia,
    // Trabajadores, Alertas, QR, Exportar). Un solo campo (Hallazgo #5).
    Object.assign(t, {
      mandante_id: g.mandanteId || '',
      funcion_cargo: datos.funcion_cargo || t.funcion_cargo, // ✅ A2 — la ficha toma el cargo del contrato
      epp_entregados: cfgCompleto.epp_entregados,
      epp_otro: cfgCompleto.epp_otro,
      epp_fecha_entrega: datos.epp_fecha_entrega,
      irl_fecha_induccion: datos.irl_fecha_induccion,
      irl_tipo: cfgCompleto.irl_tipo,
      irl_declarado: cfgCompleto.irl_declarado,
    });

    registrarDocumentoCarpeta({
      trabajador_id:  t.id,
      trabajador_rut: t.rut,
      empresa_propia_id: datos.empresa_propia_id || '',
      tipo:           'contrato',
      subtipo:        cfgCompleto.tipo_contrato,
      fecha_firma:    datos.fecha_firma,
      descripcion:    `Contrato ${tipoTxt} — ${cfgCompleto.faena||''} (Masivo)`.trim(),
    });

    const { htmlCompleto } = construirDocumentoContrato(t, emp, mandanteObj, datos);
    if(htmlCompleto) contenidos.push(htmlCompleto);
    generados++;
  });

  guardarContratos();
  guardarLocal();

  cerrarModalConfirmacionMasivo();
  cerrarModalConfigGruposMasivo();
  toast(`✅ ${generados} contrato${generados!==1?'s':''} generado${generados!==1?'s':''}`, 'exito');

  _abrirVentanaContratosMasivo(contenidos);
  // Este bloque (cargo) queda limpio — si a alguno le queda gente sin
  // contrato todavía, renderBloquesMasivo() lo va a mostrar de nuevo con
  // el conteo actualizado (los recién contratados ya no aparecen, por
  // _tieneContratoVigente()).
  g.trabajadores.forEach(t => { _masivoSel.delete(t.id); delete _masivoCargo[t.id]; });
  renderBloquesMasivo();
}



function _abrirVentanaContratosMasivo(contenidos){
  if(!contenidos.length) return;

  const nav = _bloqueNavegacionMasivo(contenidos.length);
  const cuerpo = contenidos.map(c => `<div class="doc-page">${c}</div>`).join('\n');

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html lang="es"><head>
  <meta charset="UTF-8">
  <title>Contratos masivos (${contenidos.length})</title>
  <style>
    :root{ --verde-doc:#111111; }  /* Diseño 2.0: títulos de cláusula en negro (antes verde #0F4C3A) */
    @page{ size:letter; margin:1.5cm 1.9cm; }
    *{ box-sizing:border-box; }
    body{ font-family:'Times New Roman',serif; font-size:11pt; line-height:1.3;
      margin:0; padding:0; color:#1a1a1a; }
    .doc-wrap{ max-width:88ch; margin:0 auto; overflow-wrap:break-word; word-break:break-word; }
    h1{ font-size:13pt; text-align:center; text-transform:uppercase;
      letter-spacing:1.2px; margin:0 0 4px; font-weight:bold; }
    h2{ font-size:11pt; text-align:center; text-transform:uppercase;
      letter-spacing:0.5px; margin:0 0 16px; font-weight:normal; color:#555; }
    p{ text-align:justify; margin:0 0 6px; orphans:3; widows:3; }
    .clausula{ margin-bottom:11px; }
    .clausula-head{ display:flex; align-items:center; gap:8px; margin-bottom:6px;
      page-break-after:avoid; break-after:avoid; }
    .clausula-badge{ font-family:Arial,Helvetica,sans-serif; background:var(--verde-doc);
      color:#fff; font-size:8pt; font-weight:bold; width:18px; height:18px; border-radius:4px;
      display:flex; align-items:center; justify-content:center; flex-shrink:0; }
    .clausula-tit{ font-family:Arial,Helvetica,sans-serif; font-size:10.5pt; font-weight:700;
      color:var(--verde-doc); letter-spacing:-0.01em; }
    ul, ol{ margin:6px 0 10px 20px; }
    ul li, ol li{ margin-bottom:5px; page-break-inside:avoid; break-inside:avoid; }
    .firma-grid{ display:grid; grid-template-columns:1fr 1fr; gap:50px; margin-top:16px; break-inside:avoid; page-break-inside:avoid; }
    .firma-cierre{ page-break-inside:avoid; break-inside:avoid; }
    .firma-box{ text-align:center; }
    .firma-linea{ border-top:1px solid #000; padding-top:6px; margin-top:22px; }
    .firma-nombre{ font-weight:bold; font-size:10pt; }
    .firma-rol{ font-size:9pt; color:#444; margin-top:1px; }
    .separador{ border:none; border-top:2px solid #000; margin:36px 0; }
    .salto{ break-before:page; page-break-before:always; margin-top:0; padding-top:0; }
    .doc-folio{ font-family:Arial,Helvetica,sans-serif; font-size:6.5pt; color:#aaa;
      text-align:center; margin-bottom:8px; letter-spacing:0.2px; text-transform:uppercase; }
    .doc-titulo{ font-size:12.5pt; font-weight:bold; text-align:center;
      text-transform:uppercase; letter-spacing:0.8px; margin-bottom:14px; color:var(--verde-doc); }
    .doc-subtitulo{ font-size:10pt; text-align:center; margin-bottom:18px; color:#555; }
    table{ width:100%; border-collapse:collapse; margin:10px 0; break-inside:avoid; page-break-inside:avoid; }
    table td{ padding:4px 8px; border:1px solid #ccc; font-size:9.5pt; vertical-align:top; }
    table td:first-child{ font-weight:bold; width:45%; background:#f7f7f7; }
    .check-row{ display:flex; gap:12px; flex-wrap:wrap; margin:8px 0; }
    .check-item{ display:flex; align-items:center; gap:6px; font-size:10pt; }
    .checkbox{ width:16px; height:16px; border:1.8px solid #000;
      display:inline-block; text-align:center; line-height:16px; font-size:12px;
      font-weight:bold; font-family:Arial,sans-serif; flex-shrink:0; }
    .checkbox.checked{ background:#000; color:#fff; }
    .firma-simple{ margin-top:36px; }
    .firma-simple .firma-linea{ width:60%; margin:45px auto 6px; }
    .firma-simple p{ text-align:center; font-size:10pt; }
    .observ-linea{ border-bottom:1px solid #000; margin:8px 0; height:22px; }
    .no-print{ margin-bottom:24px; }
    @media print{ .no-print{display:none !important;} }
    ${nav.css}
  </style>
</head><body>
<div class="no-print" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:16px;">
  <button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;white-space:nowrap;
    border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">
    🖨️ Imprimir / Guardar PDF (${contenidos.length} contratos)
  </button>
  <button onclick="window.close()" style="padding:10px 16px;background:#fff;white-space:nowrap;flex-shrink:0;
    border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;color:#0B1218;">
    Cerrar
  </button>
  ${nav.toolbar}
</div>
<div class="doc-wrap">
${cuerpo}
</div>
${nav.script}
</body></html>`);
  win.document.close();
}

/* ════════════════════════════════════════════════════════
   EPP / RIOHS / IRL — pestaña dentro de Contratos
   ════════════════════════════════════════════════════════ */
const EPP_ITEMS = ['Legionario','Guantes','Lentes','Chaleco','Bloqueador'];
let _modoEppActual = 'individual';

function initEppTab(){
  cambiarModoEpp(_modoEppActual);
  _poblarSelectEppTrabajador();
  renderListaEppMasivo();
}

/* Buscador de trabajador (Entrega de EPP, individual): se escribe nombre o
   RUT y la lista aparece siempre debajo. El trabajador elegido queda en el
   campo oculto #epp-sel-trabajador (su id), que usa el resto del código. */
function _poblarSelectEppTrabajador(){
  const hid = document.getElementById('epp-sel-trabajador');
  const inp = document.getElementById('epp-buscar-trabajador');
  if(!hid || !inp) return;
  const t = trabajadores.find(x => x.id === hid.value);
  inp.value = t ? `${t.nombre} — ${t.rut}` : '';
}
let _eppBuscadorIdx = -1;
function _candidatosBuscadorEpp(){
  const epFiltro = document.getElementById('epp-f-empresa')?.value || '';
  const q = (document.getElementById('epp-buscar-trabajador')?.value || '').toLowerCase().trim();
  const sel = trabajadores.find(x => x.id === document.getElementById('epp-sel-trabajador')?.value);
  const qn = (sel && q === `${sel.nombre} — ${sel.rut}`.toLowerCase()) ? '' : q;   // si muestra el elegido, lista todos
  const limpio = x => String(x || '').toLowerCase().replace(/[.\-\s]/g, '');
  return trabajadores
    .filter(t => !epFiltro || (t.empresa_propia_id || '') === epFiltro)
    .filter(t => t.estado !== 'inactivo' && t.estado !== 'finiquitado')
    .filter(t => !qn || (t.nombre || '').toLowerCase().includes(qn) || limpio(t.rut).includes(limpio(qn)))
    .sort((a,b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
function _filtrarBuscadorEpp(){
  const lista = document.getElementById('epp-buscador-lista');
  if(!lista) return;
  const cands = _candidatosBuscadorEpp();
  _eppBuscadorIdx = -1;
  lista.style.display = 'block';
  lista.innerHTML = cands.length
    ? cands.slice(0, 60).map(t => `<div class="epp-buscador-item" data-id="${t.id}" onmousedown="_elegirTrabajadorEpp('${t.id}')"><span>${t.nombre}</span><span class="rut-mono">${t.rut}</span></div>`).join('')
      + (cands.length > 60 ? `<div class="epp-buscador-vacio">Hay ${cands.length - 60} más: escribe más letras para acotar.</div>` : '')
    : '<div class="epp-buscador-vacio">Sin trabajadores que coincidan.</div>';
}
function _teclaBuscadorEpp(e){
  const items = Array.from(document.querySelectorAll('#epp-buscador-lista .epp-buscador-item'));
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
    e.preventDefault();
    if(!items.length) return;
    _eppBuscadorIdx = (_eppBuscadorIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((x, i) => x.classList.toggle('activo', i === _eppBuscadorIdx));
    items[_eppBuscadorIdx].scrollIntoView({ block:'nearest' });
  } else if(e.key === 'Enter'){
    e.preventDefault();
    const it = items[_eppBuscadorIdx >= 0 ? _eppBuscadorIdx : 0];
    if(it) _elegirTrabajadorEpp(it.dataset.id);
  } else if(e.key === 'Escape'){
    document.getElementById('epp-buscador-lista').style.display = 'none';
  }
}
function _elegirTrabajadorEpp(id){
  const hid = document.getElementById('epp-sel-trabajador');
  if(hid) hid.value = id || '';
  _poblarSelectEppTrabajador();
  const lista = document.getElementById('epp-buscador-lista');
  if(lista) lista.style.display = 'none';
  cargarEppTrabajador();
}
document.addEventListener('click', e => {
  if(!e.target.closest?.('.epp-buscador')){
    const l = document.getElementById('epp-buscador-lista');
    if(l) l.style.display = 'none';
  }
});

/* BL-005 resuelto — Al cambiar la Empresa en EPP: refiltra el select
   Individual y la lista Masivo, y si el trabajador ya seleccionado en
   Individual no pertenece a la empresa recién elegida, limpia la
   selección. Mismo patrón que onCambioEmpresaFiltroContrato() en este
   mismo archivo. El onchange en el HTML (epp-f-empresa) ya apuntaba
   a esta función — solo faltaba que existiera. */
function _onCambioEmpresaEpp(){
  const epFiltro = document.getElementById('epp-f-empresa')?.value || '';
  const selTrabajador = document.getElementById('epp-sel-trabajador');
  // ✅ Corregido — RUT vs ID.
  const actual = trabajadores.find(t => t.id === selTrabajador?.value);

  if(epFiltro && actual && (actual.empresa_propia_id || '') !== epFiltro){
    selTrabajador.value = '';
    cargarEppTrabajador();
  }
  const lst = document.getElementById('epp-buscador-lista'); if(lst) lst.style.display = 'none';

  _poblarSelectEppTrabajador();
  renderListaEppMasivo();
}

function cambiarModoEpp(modo){
  _modoEppActual = modo;
  const esMasivo = modo === 'masivo';
  document.getElementById('btn-epp-modo-individual').className = esMasivo ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
  document.getElementById('btn-epp-modo-masivo').className     = esMasivo ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  document.getElementById('bloque-epp-individual').style.display = esMasivo ? 'none' : '';
  document.getElementById('bloque-epp-masivo').style.display     = esMasivo ? '' : 'none';
}

/* Plantilla compartida del formulario de EPP/IRL (usa un prefijo de ids para no chocar entre individual/masivo) */
function _htmlFormularioEpp(prefix, datos, soloEpp){
  datos = datos || {};
  const entregados = datos.epp_entregados || [];
  const bloqueEpp = `
    <div class="form-section"><i class="ti ti-shield-check"></i> Elementos de Protección Personal (EPP)</div>
    <div style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:10px;">
      ${EPP_ITEMS.map(item => `
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
          <input type="checkbox" class="${prefix}-epp-check" value="${item}" ${entregados.includes(item)?'checked':''} style="accent-color:var(--verde);"> ${item}
        </label>`).join('')}
      <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
        <input type="checkbox" id="${prefix}-epp-check-otro" class="${prefix}-epp-check" value="Otro" ${entregados.includes('Otro')?'checked':''}
          onchange="document.getElementById('${prefix}-epp-otro-detalle').style.display=this.checked?'inline-block':'none';" style="accent-color:var(--verde);"> Otro:
      </label>
      <input type="text" id="${prefix}-epp-otro-detalle" placeholder="Especificar" value="${datos.epp_otro||''}"
        style="display:${entregados.includes('Otro')?'inline-block':'none'};max-width:160px;padding:5px 8px;font-size:12px;border:1px solid var(--borde);border-radius:6px;">
    </div>
    <div class="fila-compacta" style="margin-bottom:12px;">
      <div class="form-group">
        <label>Fecha de entrega EPP</label>
        <input type="date" id="${prefix}-epp-fecha-entrega" value="${datos.epp_fecha_entrega||''}">
      </div>
    </div>`;

  if(soloEpp) return bloqueEpp; // pestaña EPP standalone: solo re-entrega de EPP, sin RIOHS/IRL (ya se declara al crear el contrato)

  return bloqueEpp + `
    <div class="form-section"><i class="ti ti-notebook"></i> RIOHS / Inducción (IRL)</div>
    <div class="fila-compacta" style="margin-bottom:10px;">
      <div class="form-group">
        <label>Fecha de inducción</label>
        <input type="date" id="${prefix}-irl-fecha-induccion" value="${datos.irl_fecha_induccion||''}">
      </div>
      <div class="form-group" style="display:flex;align-items:center;gap:8px;margin-top:22px;">
        <input type="checkbox" id="${prefix}-irl-declarado" ${datos.irl_declarado?'checked':''} style="width:auto;min-width:0;flex-shrink:0;">
        <label style="margin:0;">Declara haber recibido RIOHS/IRL</label>
      </div>
    </div>
    <div class="f-group" style="margin-bottom:10px;">
      <label class="form-label">Tipo de Inducción</label>
      <select class="f-input" id="${prefix}-irl-tipo">
        <option value="nueva" ${(!datos.irl_tipo||datos.irl_tipo==='nueva')?'selected':''}>Persona trabajadora nueva</option>
        <option value="ausencia_prolongada" ${datos.irl_tipo==='ausencia_prolongada'?'selected':''}>Persona trabajadora con ausencia prolongada</option>
        <option value="reubicada" ${datos.irl_tipo==='reubicada'?'selected':''}>Persona trabajadora reubicada en nuevo cargo</option>
        <option value="cambio_proceso" ${datos.irl_tipo==='cambio_proceso'?'selected':''}>Por cambio de proceso, tecnología, materiales o sustancias</option>
      </select>
    </div>`;
}

function _leerFormularioEpp(prefix){
  const datos = {
    epp_entregados:    Array.from(document.querySelectorAll(`.${prefix}-epp-check:checked`)).map(c => c.value),
    epp_otro:          document.getElementById(`${prefix}-epp-otro-detalle`)?.value.trim() || '',
    epp_fecha_entrega: document.getElementById(`${prefix}-epp-fecha-entrega`)?.value || null,
  };
  // Los campos RIOHS/IRL solo existen cuando el formulario se generó sin soloEpp
  // (Contrato Individual/Masivo) — si no existen, no se incluyen, para no borrar
  // por accidente la declaración ya hecha al crear el contrato.
  const campoInduccion = document.getElementById(`${prefix}-irl-fecha-induccion`);
  if(campoInduccion){
    datos.irl_fecha_induccion = campoInduccion.value || null;
    datos.irl_declarado = document.getElementById(`${prefix}-irl-declarado`)?.checked || false;
    datos.irl_tipo = document.getElementById(`${prefix}-irl-tipo`)?.value || 'nueva';
  }
  return datos;
}

/* ── INDIVIDUAL ──────────────────────────────────────────── */
function cargarEppTrabajador(){
  const id = document.getElementById('epp-sel-trabajador')?.value;
  const cont = document.getElementById('epp-form-individual');
  if(!cont) return;
  if(!id){ cont.style.display = 'none'; cont.innerHTML = ''; return; }

  // ✅ Corregido — RUT vs ID. El formulario arranca siempre en blanco
  // (no se precarga con la última entrega) — cada guardado acá registra
  // una entrega NUEVA en la Carpeta Laboral, no edita un estado único.
  cont.style.display = 'block';
  cont.innerHTML = _htmlFormularioEpp('eppi', {}, true) + `
    <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="guardarEppIndividual()">
      <i class="ti ti-device-floppy"></i> Guardar EPP
    </button>`;
}

/* ✅ Reescrito — el EPP se puede entregar varias veces durante la
   relación laboral (guantes nuevos, reposición de botas, etc.). Antes
   esto pisaba un único estado en el trabajador (Object.assign) — un
   dato que además, al día de hoy, no lo lee nadie (Alertas y la ficha
   del trabajador ya leen el EPP del CONTRATO vigente, no de acá — ver
   el hallazgo de Alertas). Ahora cada entrega queda como un documento
   nuevo en la Carpeta Laboral, con su propia fecha — igual que ya
   hacen Contratos y Anexos, preservando el historial completo de
   entregas en vez de solo la última. */
function guardarEppIndividual(){
  const id = document.getElementById('epp-sel-trabajador')?.value;
  if(!id){ toast('⚠️ Selecciona un trabajador', 'error'); return; }
  const t = trabajadores.find(x => x.id === id);
  if(!t){ toast('⚠️ Trabajador no encontrado', 'error'); return; }

  const datos = _leerFormularioEpp('eppi');
  if(!datos.epp_entregados.length){ toast('⚠️ Marca al menos un elemento entregado', 'error'); return; }
  if(!datos.epp_fecha_entrega){ toast('⚠️ Ingresa la fecha de entrega', 'error'); return; }

  // ✅ Mismo chequeo de mes cerrado que Anexos/Contratos.
  if(typeof _bloqueaPorMesCerrado === 'function' && _bloqueaPorMesCerrado(t.rut, datos.epp_fecha_entrega)) return;

  const itemsTxt = datos.epp_entregados.map(i => (i==='Otro' && datos.epp_otro) ? `Otro (${datos.epp_otro})` : i).join(', ');
  const folioEpp = 'EPP-' + Date.now().toString(36).toUpperCase();

  registrarDocumentoCarpeta({
    trabajador_id:  t.id,
    trabajador_rut: t.rut,
    empresa_propia_id: t.empresa_propia_id || '',
    tipo:           'epp_riohs_irl', // ✅ Corregido — era 'epp', no coincidía con el mapa de íconos de Carpeta Laboral
    subtipo:        'entrega',
    folio:          folioEpp,
    fecha_firma:    datos.epp_fecha_entrega,
    descripcion:    `Entrega de EPP — ${itemsTxt}`,
    ref_id:         'epp:' + folioEpp, // cada entrega es un documento propio
  });

  toast(`✅ Entrega de EPP registrada en la Carpeta Laboral de ${t.nombre}`, 'exito');
  cargarEppTrabajador(); // vuelve a dejar el formulario en blanco, listo para otra entrega
}

/* ── MASIVO ──────────────────────────────────────────────── */
function renderListaEppMasivo(){
  const buscar = (document.getElementById('epp-cm-buscar')?.value || '').toLowerCase().trim();
  const epFiltro = document.getElementById('epp-f-empresa')?.value || '';
  const cont = document.getElementById('epp-cm-lista');
  if(!cont) return;

  let lista = trabajadores.filter(t => t.estado === 'activo');
  if(epFiltro) lista = lista.filter(t => (t.empresa_propia_id || '') === epFiltro);
  if(buscar) lista = lista.filter(t => t.rut?.toLowerCase().includes(buscar) || t.nombre?.toLowerCase().includes(buscar));

  if(!lista.length){
    cont.innerHTML = `<div style="padding:20px;text-align:center;color:var(--texto3);font-size:13px;">Sin trabajadores para mostrar</div>`;
    return;
  }

  // ✅ Corregido — RUT vs ID: el checkbox ahora guarda el id del
  // trabajador, no su RUT.
  cont.innerHTML = lista.map(t => `
    <label style="display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:13px;border-bottom:1px solid var(--borde);cursor:pointer;">
      <input type="checkbox" class="epp-cm-check-trab" value="${t.id}" onchange="_eppCmActualizarContador()" style="width:auto;">
      <span>${t.nombre} <span class="rut-mono">${t.rut}</span></span>
    </label>`).join('');

  // Mostrar el formulario compartido debajo de la lista (una sola vez)
  const contForm = document.getElementById('epp-form-masivo');
  if(contForm && !contForm.innerHTML){
    contForm.innerHTML = _htmlFormularioEpp('eppm', {}, true) + `
      <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="guardarEppMasivo()">
        <i class="ti ti-device-floppy"></i> Aplicar a seleccionados
      </button>`;
  }

  _eppCmActualizarContador();
}

function _eppCmActualizarContador(){
  const n = document.querySelectorAll('.epp-cm-check-trab:checked').length;
  const contador = document.getElementById('epp-cm-contador');
  if(contador) contador.textContent = n ? `${n} trabajador${n!==1?'es':''} seleccionado${n!==1?'s':''}` : '';
}

function _eppCmSeleccionarTodos(val){
  document.querySelectorAll('.epp-cm-check-trab').forEach(c => c.checked = val);
  _eppCmActualizarContador();
}

/* ✅ Reescrito — mismo motivo que guardarEppIndividual(): cada entrega
   queda como un documento nuevo en la Carpeta Laboral de cada
   trabajador seleccionado, no como un estado que se pisa. */
function guardarEppMasivo(){
  // ✅ Corregido — RUT vs ID: los checkboxes ahora guardan id, no RUT.
  const seleccionados = Array.from(document.querySelectorAll('.epp-cm-check-trab:checked')).map(c => c.value);
  if(!seleccionados.length){ toast('⚠️ Selecciona al menos un trabajador', 'error'); return; }

  const datos = _leerFormularioEpp('eppm');
  if(!datos.epp_entregados.length){ toast('⚠️ Marca al menos un elemento entregado', 'error'); return; }
  if(!datos.epp_fecha_entrega){ toast('⚠️ Ingresa la fecha de entrega', 'error'); return; }

  const trabajadoresSel = seleccionados.map(id => trabajadores.find(x => x.id === id)).filter(Boolean);

  // ✅ Mismo chequeo de mes cerrado que Anexos — revisado por cada
  // trabajador del lote, pueden pertenecer a empresas distintas.
  if(typeof esMesCerrado === 'function'){
    const periodo = datos.epp_fecha_entrega.slice(0,7);
    const bloqueados = trabajadoresSel.filter(t => esMesCerrado(periodo, t.empresa_propia_id));
    if(bloqueados.length){
      alert(`⚠️ No se puede registrar — el período de la fecha de entrega ya está cerrado para: ${bloqueados.map(t=>t.nombre).join(', ')}.`);
      return;
    }
  }

  const itemsTxt = datos.epp_entregados.map(i => (i==='Otro' && datos.epp_otro) ? `Otro (${datos.epp_otro})` : i).join(', ');

  let aplicados = 0;
  const folioLote = 'EPP-' + Date.now().toString(36).toUpperCase();
  trabajadoresSel.forEach(t => {
    registrarDocumentoCarpeta({
      trabajador_id:  t.id,
      trabajador_rut: t.rut,
      empresa_propia_id: t.empresa_propia_id || '',
      tipo:           'epp_riohs_irl', // ✅ Corregido — era 'epp', no coincidía con el mapa de íconos de Carpeta Laboral
      subtipo:        'entrega',
      folio:          folioLote + '-' + t.id,
      fecha_firma:    datos.epp_fecha_entrega,
      descripcion:    `Entrega de EPP — ${itemsTxt}`,
      ref_id:         'epp:' + folioLote + '-' + t.id,
    });
    aplicados++;
  });

  toast(`✅ Entrega de EPP registrada en la Carpeta Laboral de ${aplicados} trabajador${aplicados!==1?'es':''}`, 'exito');
}
