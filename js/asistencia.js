/* ════ ASISTENCIA ════ */

/* ── Calendario puro ─────────────────────────────────────────
   Las fechas de Asistencia son texto "AAAA-MM-DD". Para sumar días o
   recorrer rangos se usa aritmética UTC sobre el calendario, SIN pasar
   por la hora local: así el resultado no depende de la zona horaria del
   computador ni de los cambios de hora de Chile (invierno/verano).
   ✅ Corregido — antes _fechasEnRango recorría con fechas a medianoche
   local: al cruzar el cambio de hora de septiembre la hora "se corría" a
   01:00 y el último día del rango se perdía (ej. el reporte de
   septiembre completo salía sin el día 30). */
function _sumarDiasISO(fechaISO, n){
  const [y, m, d] = fechaISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function _diaSemanaISO(fechaISO){            // 0=domingo ... 6=sábado
  const [y, m, d] = fechaISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
function _lunesDeSemanaISO(fechaISO){
  return _sumarDiasISO(fechaISO, -((_diaSemanaISO(fechaISO) + 6) % 7));
}
function _fechasEnRango(inicio, fin){
  const fechas = [];
  // tope de seguridad (~10 años) para que un rango absurdo no congele el navegador
  for(let f = inicio; f <= fin && fechas.length < 3700; f = _sumarDiasISO(f, 1)) fechas.push(f);
  return fechas;
}

function initAsistencia(){
  // Los menús desplegables de la barra se cierran al hacer clic fuera de ellos.
  if(!window._menusAsistInit){
    window._menusAsistInit = true;
    document.addEventListener('click', e => {
      ['menu-rango-asist','menu-reportes-asist'].forEach(id => {
        const m = document.getElementById(id);
        if(m && m.style.display !== 'none' && m.parentElement && !m.parentElement.contains(e.target)) m.style.display = 'none';
      });
    });
  }
  const hoy = hoyISO();
  document.getElementById('asist-fecha-desde').value = hoy;
  document.getElementById('asist-fecha-hasta').value = hoy;
  const manualFecha = document.getElementById('manual-fecha');
  if(manualFecha) manualFecha.value = hoy;
  if(typeof poblarSelectsEmpresaPropia === 'function') poblarSelectsEmpresaPropia();
  switchTabAsistencia('dia');
  cambiarModoManualAsistencia('individual');
  if(typeof _aplicarFiltroOperadorAsistencia === 'function') _aplicarFiltroOperadorAsistencia(); // ✅ Seguridad S4
  cargarAsistencia();
}

function switchTabAsistencia(tab){
  ['dia', 'manual', 'planilla'].forEach(k => {
    document.getElementById('tab-asist-' + k)?.classList.toggle('activo', k === tab);
    const sub = document.getElementById('sub-tab-asist-' + k);
    if(sub) sub.style.display = k === tab ? '' : 'none';
  });
  if(tab === 'planilla' && typeof initPlanillaAsistencia === 'function') initPlanillaAsistencia();
}

function calcularHoras(entrada, salida, colacionMin){
  if(!entrada || !salida) return null;
  const h1 = new Date('1970-01-01T' + entrada);
  let   h2 = new Date('1970-01-01T' + salida);
  // Manejo trabajo nocturno
  if(h2 <= h1) h2 = new Date('1970-01-02T' + salida);
  const bruto = (h2 - h1) / (1000 * 60 * 60);
  // ✅ dic 2026 — la colación se descuenta solo si la jornada del día supera
  // 5 horas (media jornada o sábado corto no la incluyen).
  const horas = bruto - (bruto > 5 ? (colacionMin || 0) / 60 : 0);
  return Math.round(Math.max(0, horas) * 10) / 10; // redondear a 1 decimal
}

/* Busca el contrato vigente del trabajador para la fecha de la marcación
   y devuelve sus minutos de colación — la fuente real es el Contrato, no
   un valor inventado en Asistencia. */
function _colacionMinutosTrabajador(rut, fecha){
  const periodo   = (fecha||'').slice(0,7);
  const contrato  = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, periodo) : null;
  return _colacionMinutosContrato(contrato);
}

const _NOMBRES_DIA_SEMANA = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

/* Horas esperadas para un trabajador en un día puntual, según su jornada
   vigente (anexo de Cambio de Jornada si existe, si no el contrato base —
   ver _jornadaVigenteTrabajador en anexos.js). Devuelve null si no hay
   jornada configurada (no se puede comparar), o el número de horas
   esperadas (0 si ese día no le corresponde trabajar). */
function _horasEsperadasDia(rut, fecha){
  const jornada = (typeof _jornadaVigenteTrabajador === 'function') ? _jornadaVigenteTrabajador(rut, fecha) : null;
  if(!jornada) return null;

  const diaSemana = _NOMBRES_DIA_SEMANA[_diaSemanaISO(fecha)];
  const d = jornada[diaSemana];
  if(!d || !d.activo || !d.inicio || !d.fin) return 0;

  const colMin = _colacionMinutosTrabajador(rut, fecha);
  return calcularHoras(d.inicio, d.fin, colMin) || 0;
}

/* Horas extra ya cargadas como novedad (Bonos y Horas Extras) para ese
   trabajador y fecha — para no avisar dos veces algo que ya está
   registrado como corresponde. */
function _horasExtraRegistradasDia(rut, fecha){
  // ✅ dic 2026 — las horas extra viven en jornada_especial (antes se leía
  // novedades y nunca encontraba nada, así que el aviso se repetía).
  const lista = (typeof jornada_especial !== 'undefined') ? jornada_especial : [];
  return lista
    .filter(n => n.trabajador_rut === rut && n.tipo === 'hora_extra' && n.fecha === fecha)
    .reduce((s,n) => s + (parseFloat(n.horas) || 0), 0);
}

/* Suma las horas trabajadas de la semana (lunes a domingo) que contiene
   la fecha dada, para validar el máximo legal de 42 horas semanales. */
function _horasSemanaTrabajador(rut, fecha){
  const lunes = _lunesDeSemanaISO(fecha);

  let total = 0;
  for(let i = 0; i < 7; i++){
    const fechaStr = _sumarDiasISO(lunes, i);
    const data = Datos.leer('asistencia_' + fechaStr, []);
    const reg = data.find(x => x.rut === rut);
    if(reg?.horas_trabajadas) total += reg.horas_trabajadas;
  }
  return Math.round(total * 10) / 10;
}

/* Aviso de horas para una marcación puntual — compara contra lo esperado
   ese día, cruza con Horas Extra ya cargadas, y valida los 2 topes legales
   (2h extra diarias, 42h semanales). Devuelve null si no hay nada que
   avisar, o { nivel: 'info'|'aviso'|'critico', texto }. No bloquea nada,
   es solo informativo para quien revisa Asistencia. */
function _avisoHorasDia(rut, fecha, horasReales){
  if(horasReales === null || horasReales === undefined) return null;
  const avisos = [];

  const esperadas = _horasEsperadasDia(rut, fecha);
  if(esperadas !== null){
    const diff = Math.round((horasReales - esperadas) * 10) / 10;
    // ✅ dic 2026 — mismo tope que Bonos y Horas Extras: 2 h en un día de
    // jornada; fuera de jornada hasta 8 h (2 h si ya hizo horas extra todos
    // los días de jornada de esa semana).
    const tp = (typeof _heTope === 'function') ? _heTope(rut, fecha) : { maxDia: esperadas ? 2 : 8, fueraJornada: !esperadas };
    const maxDia = tp.maxDia, fuera = esperadas === 0 || tp.fueraJornada;
    const txtTope = fuera ? `${maxDia}h extra en un día fuera de su jornada` : `${maxDia}h extra diarias`;
    const f1 = v => String(v).replace('.', ',');
    if(Math.abs(diff) >= 0.05){
      if(diff < 0){
        avisos.push({ nivel:'info', texto:`Se esperaban ${f1(esperadas)}h, se registraron ${f1(horasReales)}h` });
      } else {
        const horasExtraCargadas = _horasExtraRegistradasDia(rut, fecha);
        const sinExplicar = Math.round((diff - horasExtraCargadas) * 10) / 10;
        if(diff > maxDia){
          avisos.push({ nivel:'critico', texto:`Trabajó ${f1(diff)}h de más — supera el máximo legal de ${txtTope}` });
        } else if(sinExplicar > 0.05){
          avisos.push({ nivel:'aviso', texto: horasExtraCargadas > 0
            ? `Trabajó ${f1(diff)}h de más y hay ${f1(horasExtraCargadas)}h cargadas como hora extra: ${f1(sinExplicar)}h sin cargar (revísalo en Bonos y Horas Extras)`
            : `Trabajó ${f1(diff)}h de más${fuera ? ' (día fuera de su jornada)' : ''} — ¿es hora extra? Cárgala en Bonos y Horas Extras` });
        }
      }
    }
  }

  const totalSemana = _horasSemanaTrabajador(rut, fecha);
  if(totalSemana > 42){
    avisos.push({ nivel:'critico', texto:`Semana con ${totalSemana}h — supera el máximo legal de 42h semanales` });
  }

  if(!avisos.length) return null;
  const nivel = avisos.some(a => a.nivel === 'critico') ? 'critico'
    : avisos.some(a => a.nivel === 'aviso') ? 'aviso' : 'info';
  return { nivel, texto: avisos.map(a => a.texto).join(' · ') };
}

/* Etiqueta de la jornada comparada con el horario del contrato de ese día
   (se paga por jornada): Completa / Incompleta / Con horas extra / Revisar.
   Sin rut/fecha o sin horario en el contrato usa los cortes antiguos. */
function calcularJornada(horas, rut, fecha){
  if(horas === null || horas === undefined) return { jornada: '—', valor: null, alerta: false };
  if(horas === 0)  return { jornada: 'Ausente', valor: 0, alerta: false };
  if(horas > 12)   return { jornada: '⚠️ Revisar', valor: null, alerta: true };
  const esperadas = (rut && fecha) ? _horasEsperadasDia(rut, fecha) : null;
  // ✅ dic 2026 — marcó un día que no le toca (p. ej. sábado con jornada de
  // lunes a viernes): no es "media jornada", todo es fuera de jornada.
  if(esperadas === 0 && horas > 0){
    const valor = horas <= 5 ? 0.5 : (horas <= 10 ? 1 : 1.5);
    return { jornada: 'Fuera de jornada', valor, alerta: false, esperadas: 0 };
  }
  if(esperadas){
    const diff = Math.round((horas - esperadas) * 10) / 10;
    if(Math.abs(diff) <= 0.2) return { jornada: 'Completa',        valor: 1, alerta: false, esperadas };
    if(diff < 0)              return { jornada: 'Incompleta',      valor: Math.round(horas / esperadas * 100) / 100, alerta: false, esperadas };
    return                           { jornada: 'Con horas extra', valor: 1, alerta: false, esperadas };
  }
  if(horas <= 5)  return { jornada: 'Media',     valor: 0.5, alerta: false };
  if(horas <= 10) return { jornada: 'Completa',  valor: 1,   alerta: false };
  return            { jornada: 'Extendida', valor: 1.5, alerta: false };
}

function badgeJornada(jornada){
  const map = {
    'Ausente':         'badge-rojo',
    'Media':           'badge-amarillo',
    'Incompleta':      'badge-amarillo',
    'Completa':        'badge-verde',
    'Extendida':       'badge-azul',
    'Con horas extra': 'badge-azul',
    'Fuera de jornada':'badge-azul',
    '⚠️ Revisar':      'badge-rojo',
    '—':               'badge-gris',
  };
  const cls = map[jornada] || 'badge-gris';
  const txt = jornada === '⚠️ Revisar' ? '⚠️ Revisar +12 h' : jornada;
  return `<span class="badge ${cls}" style="white-space:nowrap;">${txt}</span>`;
}

function badgeEstado(registro){
  if(!registro)               return '<span class="badge badge-gris" style="white-space:nowrap;">Sin marcar</span>';
  if(!registro.hora_salida)   return '<span class="badge badge-azul" title="Jornada en curso" style="white-space:nowrap;">En curso</span>';
  return                             '<span class="badge badge-verde">Cerrado</span>';
}

/* ── Contrato, horario y mandante de un trabajador en una fecha ── */
function _contratoEnFechaAsist(t, fecha){
  if(!t) return null;
  const l = (contratos || []).filter(c => (_mismoTrabajador(c.trabajador_id, t.id) || c.trabajador_rut === t.rut)
    && (!c.fecha_inicio || c.fecha_inicio <= fecha)
    && (c.tipo === 'indefinido' || !c.fecha_termino || c.fecha_termino >= fecha));
  return l.sort((a, b) => (b.fecha_inicio || '').localeCompare(a.fecha_inicio || ''))[0] || null;
}
/* Horario del contrato (o anexo de jornada) para ese día: { inicio, fin } o null */
function _horarioContratoDia(rut, fecha){
  const jornada = (typeof _jornadaVigenteTrabajador === 'function') ? _jornadaVigenteTrabajador(rut, fecha) : null;
  const d = jornada?.[_NOMBRES_DIA_SEMANA[_diaSemanaISO(fecha)]];
  return (d && d.activo && d.inicio && d.fin) ? { inicio: d.inicio, fin: d.fin } : null;
}
/* Mandante donde trabajaba ese día (contrato vigente; si no, la ficha) */
function _mandanteTrabEnFecha(t, fecha){
  const c = _contratoEnFechaAsist(t, fecha);
  return c?.mandante_actual_id || c?.mandante_id || t?.mandante_id || '';
}
/* Mandante de una marcación: el guardado al marcar; las antiguas, por la ficha */
function _mandanteMarcaAsist(m, t){
  return m?.mandante_id || (typeof _mandanteDeMarca === 'function' ? _mandanteDeMarca(m) : '') || t?.mandante_id || '';
}

/* Reglas antes de guardar una marcación hecha a mano (día o Registro Manual):
   { error } bloquea; { aviso } pide confirmar. */
function _validarFechaMarcacion(t, fecha){
  if(!t) return { error: 'Trabajador no encontrado' };
  if(fecha > hoyISO()) return { error: `La fecha ${fmtFecha(fecha)} es futura` };
  const tieneContratos = (contratos || []).some(c => _mismoTrabajador(c.trabajador_id, t.id) || c.trabajador_rut === t.rut);
  if(tieneContratos && !_contratoEnFechaAsist(t, fecha)) return { error: `${t.nombre} no tenía contrato vigente el ${fmtFecha(fecha)}` };
  const nov = (typeof novedades !== 'undefined' ? novedades : []).find(n => n.trabajador_rut === t.rut && n.fecha_inicio
    && n.tipo !== 'hora_extra' && fecha >= n.fecha_inicio && fecha <= (n.fecha_fin || n.fecha_inicio));
  if(nov) return { aviso: `${t.nombre} tiene registrado "${String(nov.tipo || 'ausencia').replace(/_/g, ' ')}" el ${fmtFecha(fecha)}.\n\n¿Registrar la marcación igual?` };
  return {};
}

/* Ventana para elegir el motivo (anular o corregir), con lista corta. */
function _pedirMotivoAsist(titulo, opciones, onOk){
  let ov = document.getElementById('modal-motivo-asist');
  if(!ov){ ov = document.createElement('div'); ov.id = 'modal-motivo-asist'; ov.className = 'modal-overlay modal-overlay--top'; document.body.appendChild(ov); }
  ov.innerHTML = `<div style="background:#fff;border-radius:14px;padding:22px;width:460px;max-width:94vw;">
    <div style="font-size:16px;font-weight:700;margin-bottom:12px;">${titulo}</div>
    <div class="f-group"><label class="form-label">Motivo *</label>
      <select class="f-input" id="motivo-asist-sel" onchange="document.getElementById('motivo-asist-otro').style.display=this.value==='Otro'?'':'none'">
        ${opciones.map(o => `<option value="${o}">${o}</option>`).join('')}
      </select></div>
    <div class="f-group" id="motivo-asist-otro" style="display:none;margin-top:8px;"><label class="form-label">Detalle *</label><input class="f-input" id="motivo-asist-txt" maxlength="120" placeholder="Escribe el motivo"></div>
    <div style="font-size:13px;color:var(--texto2);margin-top:8px;">Queda en el historial 🕘.</div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
      <button class="btn btn-secondary" id="motivo-asist-cancelar">Cancelar</button>
      <button class="btn btn-primary" id="motivo-asist-ok">Confirmar</button>
    </div></div>`;
  ov.style.display = 'flex';
  document.getElementById('motivo-asist-cancelar').onclick = () => { ov.style.display = 'none'; };
  document.getElementById('motivo-asist-ok').onclick = () => {
    const sel = document.getElementById('motivo-asist-sel').value;
    const txt = (document.getElementById('motivo-asist-txt').value || '').trim();
    if(sel === 'Otro' && !txt){ toast('⚠️ Escribe el detalle del motivo', 'error'); return; }
    ov.style.display = 'none';
    onOk(sel === 'Otro' ? txt : sel);
  };
}
const _MOTIVOS_ANULAR   = ['Marcado por error', 'Corrección de hora', 'Otro'];
const _MOTIVOS_CORREGIR = ['Corrección de hora', 'Marcado por error', 'Otro'];

/* ════════════════════════════════════════════════════════
   ASISTENCIA DEL DÍA — unificada con "Ver rango de fechas"
   Si Desde === Hasta: vista de un solo día, editable (marcar,
   corregir, cierre masivo de turno).
   Si Desde !== Hasta: vista de rango, de solo lectura, con el
   detalle agregado del período (antes era un reporte aparte).
   ════════════════════════════════════════════════════════ */
function cargarAsistencia(){
  const elD = document.getElementById('asist-fecha-desde'), elH = document.getElementById('asist-fecha-hasta');
  const desde = elD?.value;
  if(!desde) return;
  if(elH && !elH.value) elH.value = desde;
  const hasta = elH?.value || desde;
  if(desde > hasta){
    toast('⚠️ "Desde" no puede ser posterior a "Hasta"', 'error');
    return;
  }
  // Textos cortos en los chips
  const selEP = document.getElementById('asist-empresa-propia'); if(selEP?.options[0]) selEP.options[0].text = 'Todas';
  const selM  = document.getElementById('asist-empresa');        if(selM?.options[0])  selM.options[0].text  = 'Todos';
  _mostrarHastaAsist(desde !== hasta);
  if(desde === hasta) _renderAsistenciaDia(desde);
  else _renderAsistenciaRango(desde, hasta);
}

/* Un día: solo se ve "Desde". Rango: aparece "a [Hasta]". */
function _mostrarHastaAsist(esRango){
  const h = document.getElementById('asist-fecha-hasta'), s = document.getElementById('asist-sep-hasta');
  if(h) h.style.display = esRango ? '' : 'none';
  if(s) s.style.display = esRango ? '' : 'none';
}
function _onCambioDesdeAsist(){
  const d = document.getElementById('asist-fecha-desde'), h = document.getElementById('asist-fecha-hasta');
  // En modo día, cambiar la fecha mueve ambas
  if(h && h.style.display === 'none') h.value = d.value;
  cargarAsistencia();
}
/* ‹ › : un día, o el mismo largo del rango */
function moverDiaAsistencia(n){
  const d = document.getElementById('asist-fecha-desde'), h = document.getElementById('asist-fecha-hasta');
  if(!d?.value) return;
  const largo = _fechasEnRango(d.value, h?.value || d.value).length;
  d.value = _sumarDiasISO(d.value, n * largo);
  if(h) h.value = _sumarDiasISO(h.value || d.value, n * largo);
  _filasEditandoAsist.clear(); _filasSalidaAsist.clear();
  cargarAsistencia();
}
function irAHoyAsistencia(){
  const hoy = hoyISO();
  document.getElementById('asist-fecha-desde').value = hoy;
  document.getElementById('asist-fecha-hasta').value = hoy;
  _filasEditandoAsist.clear();
  cargarAsistencia();
}
function limpiarFiltrosAsist(){
  const bus = document.getElementById('asist-buscar'); if(bus) bus.value = '';
  const ep = document.getElementById('asist-empresa-propia'); if(ep) ep.value = '';
  const m = document.getElementById('asist-empresa'); if(m && !m.disabled) m.value = '';
  _asistFiltroTarjeta = '';
  cargarAsistencia();
}

function toggleMenuRangoAsistencia(){
  const menu = document.getElementById('menu-rango-asist');
  if(!menu) return;
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}

/* Atajos rápidos de rango — fijan Desde/Hasta y recargan */
function rangoRapidoAsistencia(tipo){
  // ✅ Calendario puro (ver _sumarDiasISO): sin objetos Date en hora local.
  const hoy = hoyISO();
  let inicio, fin;
  if(tipo === 'hoy'){
    inicio = fin = hoy;
  } else if(tipo === 'ayer'){
    inicio = fin = _sumarDiasISO(hoy, -1);
  } else if(tipo === 'semana'){
    inicio = _lunesDeSemanaISO(hoy);
    fin = hoy;
  } else if(tipo === 'semana_pasada'){
    fin = _sumarDiasISO(_lunesDeSemanaISO(hoy), -1);   // domingo anterior
    inicio = _sumarDiasISO(fin, -6);                   // su lunes
  } else if(tipo === 'mes'){
    inicio = hoy.slice(0,7) + '-01';
    fin = hoy;
  } else if(tipo === 'mes_pasado'){
    fin = _sumarDiasISO(hoy.slice(0,7) + '-01', -1);   // último día del mes anterior
    inicio = fin.slice(0,7) + '-01';
  }
  document.getElementById('asist-fecha-desde').value = inicio;
  document.getElementById('asist-fecha-hasta').value = fin;
  toggleMenuRangoAsistencia();
  cargarAsistencia();
}

/* Las acciones que solo tienen sentido para UN día (Cerrar turno, PDF, Por
   mandante) quedan visibles pero deshabilitadas al ver un rango. */
function _actualizarBarraAsistencia(esDia){
  const aviso = 'Solo disponible al ver un día';
  const cerrar = document.getElementById('btn-asist-cerrar-turno');
  if(cerrar){
    cerrar.disabled = !esDia;
    cerrar.style.opacity = esDia ? '' : '0.5';
    cerrar.title = esDia ? 'Registra la hora de salida de los trabajadores marcados' : aviso;
  }
  ['op-rep-pdf','op-rep-mandante'].forEach(id => {
    const b = document.getElementById(id);
    if(!b) return;
    b.disabled = !esDia;
    b.style.opacity = esDia ? '' : '0.5';
    b.title = esDia ? '' : aviso;
  });
}

function toggleMenuReportesAsistencia(){
  const menu = document.getElementById('menu-reportes-asist');
  if(!menu) return;
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}

/* Menú único "Reportes": Excel / PDF / Por mandante */
function _reporteAsistencia(tipo){
  const menu = document.getElementById('menu-reportes-asist');
  if(menu) menu.style.display = 'none';
  if(tipo === 'excel')    _exportarAsistenciaSegunModo();
  if(tipo === 'pdf')      exportarAsistenciaPDF();
  if(tipo === 'mandante') exportarAsistenciaPorMandante();
}

/* ── Filtros comunes (buscador RUT/tildes, empresa, mandante) ── */
function _filtroTextoAsist(){
  const q = (typeof _normBusqTrab === 'function') ? _normBusqTrab(document.getElementById('asist-buscar')?.value) : (document.getElementById('asist-buscar')?.value || '').toLowerCase().trim();
  const qRut = q.replace(/[.\-\s]/g, '');
  return t => !q || (typeof _normBusqTrab === 'function' ? _normBusqTrab(t?.nombre) : (t?.nombre || '').toLowerCase()).includes(q)
    || (/^[0-9k]+$/.test(qRut) && String(t?.rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut));
}

/* Filas del día (lo mismo que se ve, imprime y exporta): quienes tenían
   contrato ese día o marcaron ese día, con su mandante de ESE día. */
function _filasDiaAsistencia(fecha){
  const fEmp  = document.getElementById('asist-empresa')?.value || '';
  const fEP   = document.getElementById('asist-empresa-propia')?.value || '';
  const pasaTexto = _filtroTextoAsist();
  const data  = Datos.leer('asistencia_' + fecha, []);
  if(typeof cargarContratos === 'function' && !(contratos || []).length) cargarContratos();

  const lista = trabajadores.filter(t => data.some(m => m.rut === t.rut && !m.pendiente_ficha) || _contratoEnFechaAsist(t, fecha)
    || (t.estado === 'activo' && !(contratos || []).some(c => _mismoTrabajador(c.trabajador_id, t.id) || c.trabajador_rut === t.rut) && (!t.fecha_ingreso || t.fecha_ingreso <= fecha)));

  return lista.map(t => {
    const registro = data.find(x => x.rut === t.rut) || null;
    const mandanteId = registro ? _mandanteMarcaAsist(registro, t) : _mandanteTrabEnFecha(t, fecha);
    const horas = registro ? registro.horas_trabajadas : null;
    const jor = registro && registro.hora_salida ? calcularJornada(horas, t.rut, fecha) : { jornada: '—', valor: null, alerta: false };
    const estado = !registro ? 'sinmarcar' : !registro.hora_salida ? 'encurso' : 'cerrado';
    const revisar = jor.jornada === '⚠️ Revisar' || jor.jornada === 'Incompleta';
    return { t, registro, mandanteId, horas, jor, estado, revisar };
  }).filter(f => (!fEmp || f.mandanteId === fEmp) && (!fEP || f.t.empresa_propia_id === fEP) && pasaTexto(f.t))
    .sort((a, b) => (a.t.nombre || '').localeCompare(b.t.nombre || ''));
}

let _asistFiltroTarjeta = ''; // '' | encurso | cerrado | sinmarcar | revisar
function _filtrarTarjetaAsist(k){
  _asistFiltroTarjeta = _asistFiltroTarjeta === k ? '' : k;
  cargarAsistencia();
}

/* ── Vista de un solo día (editable) ─────────────────────── */
function _renderAsistenciaDia(fecha){
  const data   = Datos.leer('asistencia_' + fecha, []);
  const todas  = _filasDiaAsistencia(fecha);
  const n = k => todas.filter(f => k === 'revisar' ? f.revisar : f.estado === k).length;

  const tarjetas = [
    ['',          'Trabajadores', todas.length,    'con contrato ese día', 'var(--texto)'],
    ['encurso',   'En curso',     n('encurso'),    'sin salida aún',       'var(--t-acento)'],
    ['cerrado',   'Cerrados',     n('cerrado'),    'con entrada y salida', 'var(--t-ok)'],
    ['sinmarcar', 'Sin marcar',   n('sinmarcar'),  'sin registro',         'var(--texto)'],
    ['revisar',   'Por revisar',  n('revisar'),    'incompletas o +12 h',  'var(--t-peligro)'],
  ];
  const kpis = document.getElementById('asist-kpi-grid');
  if(kpis) kpis.innerHTML = tarjetas.map(([k, l, v, s, c]) =>
    `<button type="button" class="kpi kpi-filtro${_asistFiltroTarjeta === k && k ? ' on' : ''}" onclick="_filtrarTarjetaAsist('${k}')" title="${k ? 'Ver solo estos' : 'Ver todos'}">
      <div class="kpi-label">${l}</div><div class="kpi-value" style="color:${c};">${v}</div><div class="kpi-sub">${s}</div></button>`).join('');

  const nombreTarjeta = tarjetas.find(x => x[0] === _asistFiltroTarjeta && x[0])?.[1];
  const aviso = document.getElementById('asist-aviso-tarjeta');
  if(aviso){
    aviso.style.display = nombreTarjeta ? 'flex' : 'none';
    aviso.innerHTML = nombreTarjeta ? `<span>Mostrando solo: <strong>${nombreTarjeta}</strong></span><button type="button" class="ce-limpiar" onclick="_filtrarTarjetaAsist('${_asistFiltroTarjeta}')">Ver todos</button>` : '';
  }
  const lista = !_asistFiltroTarjeta ? todas : todas.filter(f => _asistFiltroTarjeta === 'revisar' ? f.revisar : f.estado === _asistFiltroTarjeta);

  const dia = _NOMBRES_DIA_SEMANA[_diaSemanaISO(fecha)];
  const titulo = document.getElementById('asist-card-title');
  if(titulo) titulo.innerHTML = `<i class="ti ti-calendar-check"></i> Asistencia del Día — ${dia} ${fmtFecha(fecha)}`;

  _actualizarBarraAsistencia(true);

  const thead = document.getElementById('thead-asistencia');
  if(thead) thead.innerHTML = `<tr>
    <th style="width:36px;"><input type="checkbox" id="check-all" onchange="seleccionarTodosAsist(this.checked)" title="Marcar los que están en curso (para Cerrar turno)" style="accent-color:var(--t-acento);width:16px;height:16px;"></th>
    <th>Trabajador</th><th>Entrada</th><th>Salida</th><th>Horas</th><th>Jornada</th><th>Estado</th><th></th>
  </tr>`;

  const tbody = document.getElementById('tbody-asistencia');
  _renderSinFichaAsistencia(data, document.getElementById('asist-empresa')?.value || ''); // ✅ Paso C

  if(!lista.length){
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--texto3);">${todas.length ? '🔍 Sin resultados para los filtros' : 'Sin trabajadores con contrato ese día'}</td></tr>`;
    return;
  }

  tbody.innerHTML = lista.map(({ t, registro, horas, jor }) => {
    const rid      = t.rut.replace(/\./g,'').replace('-','');
    const editando = _filasEditandoAsist.has(t.rut);
    const enCurso  = !!registro && !registro.hora_salida;
    const horario  = _horarioContratoDia(t.rut, fecha);
    const horasTxt = horas !== null && horas !== undefined ? String(horas.toFixed(1)).replace('.', ',') + ' h' : '—';
    const real     = registro?.hora_entrada_real && registro.hora_entrada_real !== registro.hora_entrada
      ? `<div class="asist-sub">escaneó ${registro.hora_entrada_real}</div>` : '';

    let celdaIngreso, celdaSalida, celdaAccion;
    const agregandoSalida = !editando && enCurso && _filasSalidaAsist.has(t.rut);
    if(agregandoSalida){
      // ✅ dic 2026 — cerrar un turno abierto: la entrada queda fija, solo se pide la salida
      celdaIngreso = `<span style="font-size:14.5px;">${registro.hora_entrada || '—'}</span>${real}<input type="hidden" id="hora-entrada-${rid}" value="${registro.hora_entrada || ''}">`;
      celdaSalida  = `<input type="time" id="hora-salida-${rid}" value="${horario?.fin || ''}" style="width:100px;padding:4px 7px;font-size:13.5px;" onchange="previewHoras('${rid}')">`;
      celdaAccion  = `<button class="btn btn-primary btn-sm" onclick="guardarSalidaAsistencia('${t.rut}')"><i class="ti ti-check"></i> Guardar salida</button>
                      <button class="btn btn-secondary btn-sm" onclick="cancelarSalidaAsistencia('${t.rut}')" title="Cancelar"><i class="ti ti-x"></i></button>`;
    } else if(editando){
      celdaIngreso = `<input type="time" id="hora-entrada-${rid}" value="${registro?.hora_entrada || horario?.inicio || ''}" style="width:100px;padding:4px 7px;font-size:13.5px;" onchange="previewHoras('${rid}')">`;
      celdaSalida  = `<input type="time" id="hora-salida-${rid}" value="${registro ? (registro.hora_salida || '') : (horario?.fin || '')}" style="width:100px;padding:4px 7px;font-size:13.5px;" onchange="previewHoras('${rid}')">`;
      celdaAccion  = `<button class="btn btn-primary btn-sm" onclick="guardarMarcacion('${t.rut}')"><i class="ti ti-check"></i> Guardar</button>
                      <button class="btn btn-secondary btn-sm" onclick="cancelarEdicionAsistencia('${t.rut}')" title="Cancelar"><i class="ti ti-x"></i></button>`;
    } else if(registro){
      celdaIngreso = `<span style="font-size:14.5px;">${registro.hora_entrada || '—'}</span>${real}`;
      celdaSalida  = `<span style="font-size:14.5px;">${registro.hora_salida || '—'}</span>`;
      celdaAccion  = (enCurso ? `<button class="btn btn-primary btn-sm" onclick="agregarSalidaAsistencia('${t.rut}')" title="Cerrar el turno: solo se ingresa la salida"><i class="ti ti-logout"></i> Agregar salida</button> ` : '')
                   + `<button class="btn btn-secondary btn-sm" onclick="habilitarEdicionAsistencia('${t.rut}')"><i class="ti ti-edit"></i> Corregir</button>
                      <button class="btn btn-secondary btn-sm" onclick="eliminarMarcacionAsistencia('${t.rut}')" title="Anular (con motivo)"><i class="ti ti-ban"></i></button>`;
    } else {
      celdaIngreso = `<span style="font-size:14.5px;color:var(--texto3);">Sin marcar</span>`;
      celdaSalida  = `<span style="color:var(--texto3);">—</span>`;
      celdaAccion  = `<button class="btn btn-secondary btn-sm" onclick="habilitarEdicionAsistencia('${t.rut}')" title="Registrar la marcación"><i class="ti ti-plus"></i> Marcar</button>`;
    }
    // Historial 🕘 (correcciones y anulaciones; la fila queda limpia)
    if(!editando && ((registro?.historial || []).length || _anuladasDe(t.rut, fecha).length)){
      celdaAccion += ` <button class="btn btn-secondary btn-sm" onclick="verHistorialAsistencia('${t.rut}')" title="Historial de cambios">🕘</button>`;
    }

    const avisoH = registro && registro.hora_salida ? _avisoHorasDia(t.rut, fecha, horas) : null;
    const colorAviso = avisoH?.nivel === 'critico' ? 'var(--t-peligro)' : avisoH?.nivel === 'aviso' ? 'var(--t-aviso)' : 'var(--t-acento)';
    const iconoAviso = avisoH ? `<i class="ti ${avisoH.nivel==='critico'?'ti-alert-triangle':'ti-info-circle'}" title="${avisoH.texto.replace(/"/g,'&quot;')}" style="color:${colorAviso};margin-left:4px;cursor:help;font-size:14px;vertical-align:middle;"></i>` : '';
    const esperadasTxt = jor.esperadas ? `<div class="asist-sub">esperadas ${String(jor.esperadas).replace('.', ',')} h</div>` : '';

    return `<tr id="fila-${rid}" data-rut="${t.rut}">
      <td style="text-align:center;">
        <input type="checkbox" class="asist-check" data-rut="${t.rut}" ${enCurso ? '' : 'disabled'}
          title="${enCurso ? 'Seleccionar para Cerrar turno' : 'Solo para jornadas en curso'}" onchange="_actualizarBotonCierreAsist()"
          style="width:16px;height:16px;accent-color:var(--t-acento);cursor:pointer;">
      </td>
      <td class="wrap-ok" style="min-width:150px;"><div style="font-size:14.5px;font-weight:700;">${t.nombre || '—'}</div><div class="tf-rut">${t.rut}</div></td>
      <td>${celdaIngreso}</td>
      <td>${celdaSalida}</td>
      <td id="total-horas-${rid}" style="font-size:14.5px;white-space:nowrap;">${horasTxt}${iconoAviso}</td>
      <td id="jornada-badge-${rid}">${badgeJornada(jor.jornada)}${esperadasTxt}</td>
      <td>${badgeEstado(registro)}${registro?.registrado_por ? `<div class="asist-sub">por ${registro.registrado_por}</div>` : ''}</td>
      <td style="white-space:nowrap;">${celdaAccion}</td>
    </tr>`;
  }).join('');
  _actualizarBotonCierreAsist();
  if(lista.some(f => _filasSalidaAsist.has(f.t.rut))){
    const r = lista.find(f => _filasSalidaAsist.has(f.t.rut));
    const rid = r.t.rut.replace(/\./g,'').replace('-','');
    setTimeout(() => { const el = document.getElementById(`hora-salida-${rid}`); if(el){ previewHoras(rid); el.focus(); } }, 30);
  }
}

/* ✅ dic 2026 — "Agregar salida": cierra un turno abierto sin tocar la entrada */
let _filasSalidaAsist = new Set();
function agregarSalidaAsistencia(rut){
  _filasEditandoAsist.delete(rut);
  _filasSalidaAsist.add(rut);
  cargarAsistencia();
}
function cancelarSalidaAsistencia(rut){
  _filasSalidaAsist.delete(rut);
  cargarAsistencia();
}
function guardarSalidaAsistencia(rut){
  const rid    = rut.replace(/\./g,'').replace('-','');
  const fecha  = document.getElementById('asist-fecha-desde').value;
  const salida = document.getElementById(`hora-salida-${rid}`)?.value || '';
  if(!salida){ toast('⚠️ Ingresa la hora de salida', 'error'); return; }
  const reg = (Datos.leer('asistencia_' + fecha, []) || []).find(x => x.rut === rut);
  if(!reg){ toast('⚠️ No hay entrada registrada ese día', 'error'); return; }
  _guardarMarcacionComun(rut, fecha, reg.hora_entrada, salida, () => { _filasSalidaAsist.delete(rut); cargarAsistencia(); });
}

function _actualizarBotonCierreAsist(){
  const n = document.querySelectorAll('.asist-check:checked').length;
  const b = document.getElementById('btn-asist-cerrar-turno');
  if(b && !b.disabled) b.innerHTML = `<i class="ti ti-door-exit"></i> Cerrar turno${n ? ` (${n})` : ''}`;
}

/* ── Vista de rango (solo lectura, detalle del período) ──── */
function _renderAsistenciaRango(inicio, fin){
  const filtroEmp = document.getElementById('asist-empresa')?.value || '';
  const filtroEP  = document.getElementById('asist-empresa-propia')?.value || '';
  const pasaTexto = _filtroTextoAsist();
  const kpisPrev  = document.getElementById('asist-aviso-tarjeta'); if(kpisPrev) kpisPrev.style.display = 'none';
  if(typeof cargarContratos === 'function' && !(contratos || []).length) cargarContratos();

  const fechas = _fechasEnRango(inicio, fin);
  const filas = [];

  fechas.forEach(fecha => {
    const data = Datos.leer('asistencia_' + fecha, []);
    data.forEach(m => {
      const t = trabajadores.find(x => x.rut === m.rut);
      if(!t) return;
      const mandanteId = _mandanteMarcaAsist(m, t);
      if(filtroEmp && mandanteId !== filtroEmp) return;
      if(filtroEP && t.empresa_propia_id !== filtroEP) return;
      if(!pasaTexto(t)) return;

      const mandante = (empresas || []).find(e => e.id === mandanteId || e.rut === mandanteId) || null;
      const jor = m.hora_salida ? calcularJornada(m.horas_trabajadas, t.rut, fecha) : { jornada: '—' };
      filas.push({
        fecha, nombre: t.nombre, rut: t.rut,
        mandante: mandante?.nombre || '—',
        hora_entrada: m.hora_entrada || '—',
        hora_salida: m.hora_salida || '—',
        horas: m.horas_trabajadas || 0,
        jornada: jor.jornada || '—',
      });
    });
  });

  filas.sort((a,b) => a.fecha === b.fecha ? a.nombre.localeCompare(b.nombre) : a.fecha.localeCompare(b.fecha));

  const diasConDatos = new Set(filas.map(f => f.fecha)).size;
  const totalHoras   = filas.reduce((s,f) => s + (parseFloat(f.horas)||0), 0);
  const promedio     = filas.length ? (totalHoras / filas.length) : 0;
  const porRevisar   = filas.filter(f => f.jornada === '⚠️ Revisar' || f.jornada === 'Incompleta').length;

  const kpis = document.getElementById('asist-kpi-grid');
  if(kpis) kpis.innerHTML = `
    <div class="kpi azul"><div class="kpi-label">Días con datos</div><div class="kpi-value">${diasConDatos}</div><div class="kpi-sub">en el rango</div></div>
    <div class="kpi verde"><div class="kpi-label">Total horas</div><div class="kpi-value">${totalHoras.toFixed(1)}</div><div class="kpi-sub">trabajadas</div></div>
    <div class="kpi azul"><div class="kpi-label">Promedio diario</div><div class="kpi-value">${promedio.toFixed(1)}</div><div class="kpi-sub">horas / marcación</div></div>
    <div class="kpi amarillo"><div class="kpi-label">Por revisar</div><div class="kpi-value">${porRevisar}</div><div class="kpi-sub">incompletas o +12 h</div></div>`;

  const titulo = document.getElementById('asist-card-title');
  if(titulo) titulo.innerHTML = `<i class="ti ti-calendar-stats"></i> Detalle del período — ${fmtFecha(inicio)} a ${fmtFecha(fin)}`;

  _actualizarBarraAsistencia(false);

  const thead = document.getElementById('thead-asistencia');
  if(thead) thead.innerHTML = `<tr>
    <th>Fecha</th><th>Trabajador</th><th>Mandante</th>
    <th>Entrada</th><th>Salida</th><th>Horas</th><th>Jornada</th>
  </tr>`;

  const tbody = document.getElementById('tbody-asistencia');
  if(!filas.length){
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--texto3);">Sin marcaciones en este rango</td></tr>`;
  } else {
    tbody.innerHTML = filas.map(f => `<tr>
      <td style="font-size:13.5px;">${fmtFecha(f.fecha)}</td>
      <td class="wrap-ok"><div style="font-size:14.5px;font-weight:700;">${f.nombre}</div><div class="tf-rut">${f.rut}</div></td>
      <td style="font-size:13.5px;">${f.mandante}</td>
      <td style="font-size:13.5px;">${f.hora_entrada}</td>
      <td style="font-size:13.5px;">${f.hora_salida}</td>
      <td style="font-size:13.5px;text-align:center;">${f.horas || '—'}</td>
      <td>${badgeJornada(f.jornada)}</td>
    </tr>`).join('');
  }

  _reporteAsistenciaActual = filas;
}

let _reporteAsistenciaActual = [];

/* El botón único "Excel" de la barra de filtros exporta según el modo activo */
function _exportarAsistenciaSegunModo(){
  const desde = document.getElementById('asist-fecha-desde')?.value;
  const hasta = document.getElementById('asist-fecha-hasta')?.value;
  if(desde === hasta) exportarAsistenciaExcel();
  else exportarReporteAsistenciaExcel();
}

function exportarReporteAsistenciaExcel(){
  if(!_reporteAsistenciaActual.length){ toast('⚠️ No hay datos para exportar en este rango', 'error'); return; }

  const inicio = document.getElementById('asist-fecha-desde').value;
  const fin    = document.getElementById('asist-fecha-hasta').value;

  const rows = _reporteAsistenciaActual.map(f => ({
    'Fecha': f.fecha, 'Trabajador': f.nombre, 'RUT': f.rut, 'Mandante': f.mandante,
    'Entrada': f.hora_entrada, 'Salida': f.hora_salida, 'Horas': f.horas, 'Jornada': f.jornada,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{wch:12},{wch:26},{wch:14},{wch:24},{wch:10},{wch:10},{wch:8},{wch:14}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Asistencia');
  XLSX.writeFile(wb, `Reporte_Asistencia_${inicio}_a_${fin}.xlsx`);
  toast('⬇️ Excel exportado', 'exito');
}

function previewHoras(rid){
  const entrada = document.getElementById(`hora-entrada-${rid}`)?.value;
  const salida  = document.getElementById(`hora-salida-${rid}`)?.value;
  const rut     = document.getElementById(`fila-${rid}`)?.dataset.rut || '';
  const fecha   = document.getElementById('asist-fecha-desde').value;
  const colMin  = _colacionMinutosTrabajador(rut, fecha);
  const horas   = calcularHoras(entrada, salida, colMin);
  const jor     = calcularJornada(horas, rut, fecha);

  const totalEl   = document.getElementById(`total-horas-${rid}`);
  const jornadaEl = document.getElementById(`jornada-badge-${rid}`);
  const aviso = horas !== null ? _avisoHorasDia(rut, fecha, horas) : null;
  const colorAviso = aviso?.nivel === 'critico' ? 'var(--t-peligro)' : aviso?.nivel === 'aviso' ? 'var(--t-aviso)' : 'var(--t-acento)';
  const iconoAviso = aviso ? `<i class="ti ${aviso.nivel==='critico'?'ti-alert-triangle':'ti-info-circle'}" title="${aviso.texto.replace(/"/g,'&quot;')}" style="color:${colorAviso};margin-left:4px;cursor:help;font-size:14px;vertical-align:middle;"></i>` : '';
  if(totalEl)   totalEl.innerHTML   = (horas !== null ? String(horas.toFixed(1)).replace('.', ',') + ' h' : '—') + iconoAviso;
  if(jornadaEl) jornadaEl.innerHTML = badgeJornada(jor.jornada) + (jor.esperadas ? `<div class="asist-sub">esperadas ${String(jor.esperadas).replace('.', ',')} h</div>` : '');
}

/* Guarda una marcación desde Asistencia del Día o Registro Manual.
   Reglas comunes: entrada obligatoria, fecha válida (contrato, futura,
   permisos), motivo + historial si cambia una existente, mandante del día. */
function _guardarMarcacionComun(rut, fecha, entrada, salida, alTerminar){
  const t = trabajadores.find(x => x.rut === rut);
  if(!t){ toast('⚠️ Trabajador no encontrado', 'error'); return; }
  if(!entrada){ toast('⚠️ Ingresa la hora de entrada', 'error'); return; }
  if(typeof _bloqueaPorMesCerrado === 'function' && _bloqueaPorMesCerrado(rut, fecha)) return;
  const val = _validarFechaMarcacion(t, fecha);
  if(val.error){ toast('⛔ ' + val.error, 'error'); return; }
  if(val.aviso && !confirm('⚠️ ' + val.aviso)) return;

  const colMin = _colacionMinutosTrabajador(rut, fecha);
  const horas  = salida ? calcularHoras(entrada, salida, colMin) : null;
  const jor    = salida ? calcularJornada(horas, rut, fecha) : { jornada: null, valor: null, alerta: false };
  if(jor.alerta) toast(`⚠️ ${t.nombre} — más de 12 horas, revisar`, 'error');

  const registradoPor = _nombreRegistrador(); // ✅ Seguridad S8 — firma con el usuario real
  const clave = 'asistencia_' + fecha;
  const data  = Datos.leer(clave, []);
  const idx   = data.findIndex(x => x.rut === rut);
  const marcacion = {
    rut, fecha,
    hora_entrada:     entrada,
    hora_salida:      salida || null,
    horas_trabajadas: horas,
    jornada_valor:    jor.valor,
    jornada:          jor.jornada,
    mandante_id:      (idx >= 0 && data[idx].mandante_id) || _mandanteTrabEnFecha(t, fecha) || undefined,
    registrado_por:   registradoPor,
  };

  const escribir = motivo => {
    // Se mezcla con lo existente (no se pierde hora_entrada_real) y queda historial.
    if(idx >= 0) data[idx] = _conHistorial(data[idx], marcacion, motivo, registradoPor); else data.push(marcacion);
    Datos.guardar(clave, data);
    toast(`✅ ${t.nombre.split(' ')[0]} — ${entrada}${salida ? ' → ' + salida : ''}`, 'exito');
    // ✅ dic 2026 — aviso (no bloquea: la marca es lo que pasó) si supera el máximo de horas extra
    if(salida && typeof _heExcesoMarca === 'function' && typeof _heTope === 'function'){
      try{
        const ex = _heExcesoMarca(rut, fecha), tp = _heTope(rut, fecha);
        if(ex && ex.exceso > tp.maxDia) setTimeout(() => toast(`⚠️ ${t.nombre}: ${String(ex.exceso).replace('.', ',')} h extra, supera el máximo legal de ${tp.maxDia} h (${tp.fueraJornada ? 'día fuera de jornada' : 'Art. 31'}). Se pagan igual; revisa en Bonos y Horas Extras.`, 'error'), 400);
      }catch(e){}
    }
    if(alTerminar) alTerminar();
  };
  // ✅ dic 2026 — agregar la salida a un turno abierto (misma entrada) no es
  // una corrección: no pide motivo, pero queda en el historial.
  const soloAgregaSalida = idx >= 0 && !data[idx].hora_salida && !!salida && (data[idx].hora_entrada || '') === (entrada || '');
  if(soloAgregaSalida) escribir('Salida agregada');
  else if(idx >= 0 && _cambioMarcacion(data[idx], entrada, salida)){
    _pedirMotivoAsist(`Corregir la marcación de ${t.nombre} · ${fmtFecha(fecha)}`, _MOTIVOS_CORREGIR, escribir);
  } else escribir('');
}

function guardarMarcacion(rut){
  const rid     = rut.replace(/\./g,'').replace('-','');
  const entrada = document.getElementById(`hora-entrada-${rid}`)?.value || '';
  const salida  = document.getElementById(`hora-salida-${rid}`)?.value || '';
  const fecha   = document.getElementById('asist-fecha-desde').value;
  _guardarMarcacionComun(rut, fecha, entrada, salida, () => { _filasEditandoAsist.delete(rut); cargarAsistencia(); });
}

let _filasEditandoAsist = new Set();

function habilitarEdicionAsistencia(rut){
  _filasEditandoAsist.add(rut);
  cargarAsistencia();
}

function cancelarEdicionAsistencia(rut){
  _filasEditandoAsist.delete(rut);
  cargarAsistencia();
}

/* ✅ Paso D — una marcación ya no se borra: se ANULA con motivo. Sale del
   día (no cuenta en horas, faltas ni liquidaciones) y se guarda en
   'agro_asist_anuladas'. La fila queda limpia; se ve en el historial 🕘. */
const LOCAL_ASIST_ANULADAS = 'agro_asist_anuladas';
function _leerAnuladasAsist(){ try{ return Datos.leer(LOCAL_ASIST_ANULADAS, null) || []; }catch{ return []; } }
function _anuladasDe(rut, fecha){ return _leerAnuladasAsist().filter(a => a.rut === rut && a.fecha === fecha); }

function _anularMarcacionComun(rut, fecha, alTerminar){
  const t = trabajadores.find(x => x.rut === rut);
  if(typeof _bloqueaPorMesCerrado === 'function' && _bloqueaPorMesCerrado(rut, fecha)) return;
  const clave = 'asistencia_' + fecha;
  if(Datos.leer(clave, []).findIndex(x => x.rut === rut) < 0){ toast('⚠️ No hay marcación para anular ese día', 'error'); return; }
  _pedirMotivoAsist(`Anular la marcación de ${t?.nombre || rut} · ${fmtFecha(fecha)}`, _MOTIVOS_ANULAR, motivo => {
    const data = Datos.leer(clave, []);
    const idx  = data.findIndex(x => x.rut === rut);
    if(idx < 0) return;
    const anuladas = _leerAnuladasAsist();
    anuladas.push({ ...data[idx], fecha, anulado_el: new Date().toISOString(), anulado_por: _nombreRegistrador(), motivo_anulacion: motivo });
    Datos.guardar(LOCAL_ASIST_ANULADAS, anuladas);
    data.splice(idx, 1);
    Datos.guardar(clave, data);
    toast('🚫 Marcación anulada — queda en el historial 🕘', 'exito');
    if(alTerminar) alTerminar();
  });
}

function eliminarMarcacionAsistencia(rut){
  const fecha = document.getElementById('asist-fecha-desde').value;
  _anularMarcacionComun(rut, fecha, () => { _filasEditandoAsist.delete(rut); cargarAsistencia(); });
}

/* ¿Cambió la entrada o la salida respecto de lo guardado? */
function _cambioMarcacion(ant, entrada, salida){
  return (ant?.hora_entrada || '') !== (entrada || '') || (ant?.hora_salida || '') !== (salida || '');
}
/* Mezcla una corrección con el registro anterior y agrega la entrada al historial. */
function _conHistorial(ant, nuevo, motivo, por){
  const res = { ...ant, ...nuevo };
  if(_cambioMarcacion(ant, nuevo.hora_entrada, nuevo.hora_salida)){
    res.historial = [...(ant.historial || []), {
      cuando: new Date().toISOString(), por, motivo: motivo || 'Corrección',
      antes:   { entrada: ant.hora_entrada || '', salida: ant.hora_salida || '' },
      despues: { entrada: nuevo.hora_entrada || '', salida: nuevo.hora_salida || '' },
    }];
  } else if(ant.historial) res.historial = ant.historial;
  return res;
}

/* Historial 🕘 de un trabajador en un día: correcciones y anulaciones. */
function verHistorialAsistencia(rut){
  const fecha = document.getElementById('asist-fecha-desde').value;
  const t = trabajadores.find(x => x.rut === rut);
  const reg = Datos.leer('asistencia_' + fecha, []).find(x => x.rut === rut);
  const f = iso => new Date(iso).toLocaleString('es-CL', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
  const h = v => `${v.entrada || '—'} → ${v.salida || '—'}`;
  const items = [
    ...(reg?.historial || []).map(x => ({ cuando:x.cuando, html:`<strong>Corrección</strong> ${h(x.antes)} ⇒ ${h(x.despues)}<br><span style="color:var(--texto3);">${x.por || ''} · Motivo: ${x.motivo}</span>` })),
    ..._anuladasDe(rut, fecha).map(a => ({ cuando:a.anulado_el, html:`<strong style="color:var(--t-peligro);">Anulada</strong> <s>${a.hora_entrada || '—'} → ${a.hora_salida || '—'}</s><br><span style="color:var(--texto3);">${a.anulado_por || ''} · Motivo: ${a.motivo_anulacion}</span>` })),
  ].sort((a,b) => a.cuando.localeCompare(b.cuando));
  let ov = document.getElementById('modal-historial-asist');
  if(!ov){ ov = document.createElement('div'); ov.id = 'modal-historial-asist'; ov.className = 'modal-overlay'; document.body.appendChild(ov); }
  ov.innerHTML = `<div style="background:#fff;border-radius:14px;padding:22px;width:520px;max-width:94vw;max-height:80vh;overflow-y:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div style="font-size:15px;font-weight:700;">🕘 Historial — ${t?.nombre || rut} · ${fmtFecha(fecha)}</div>
      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modal-historial-asist').style.display='none'"><i class="ti ti-x"></i></button>
    </div>
    ${items.length ? items.map(x => `<div style="font-size:14.5px;padding:8px 0;border-top:1px solid var(--borde);line-height:1.5;"><div style="font-size:14.5px;color:var(--texto3);">${f(x.cuando)}</div>${x.html}</div>`).join('') : '<div style="font-size:14.5px;color:var(--texto3);">Sin cambios registrados.</div>'}
  </div>`;
  ov.style.display = 'flex';
}

/* Recorre las marcaciones ya guardadas en el rango de fechas elegido en el
   filtro (funciona en modo día o rango) y vuelve a calcular horas/jornada
   de cada una, usando la colación real del contrato vigente de cada
   trabajador en esa fecha. No borra ni agrega marcaciones — solo corrige
   los números de lo que ya existe. Útil para corregir datos cargados
   antes de que Asistencia descontara la colación (o si algún otro
   criterio de cálculo cambia más adelante). */
/* ✅ dic 2026 — "Recalcular horas" pide el MES en una ventana (antes usaba
   el rango del filtro, que en la vista por día es solo ese día). */
let _recHorasMes = '';
function abrirRecalcularHoras(){
  _recHorasMes = (document.getElementById('asist-fecha-desde')?.value || hoyISO()).slice(0, 7);
  const prev = document.getElementById('modal-rec-horas'); if(prev) prev.remove();
  const ov = document.createElement('div');
  ov.id = 'modal-rec-horas';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:3000;';
  ov.innerHTML = `<div style="background:#fff;border-radius:10px;max-width:480px;width:92%;padding:20px 22px;box-shadow:0 10px 30px rgba(0,0,0,.25);">
    <div style="font-size:16px;font-weight:700;margin-bottom:6px;">Recalcular horas</div>
    <div style="font-size:14px;color:var(--texto2);margin-bottom:12px;">Vuelve a calcular las horas y la jornada de todas las marcaciones guardadas del mes, con la colación del contrato de cada trabajador. No se borra ni se agrega ninguna marcación. Los meses cerrados se omiten.</div>
    <div class="plan-mes" style="justify-content:center;margin-bottom:14px;">
      <button type="button" class="btn btn-secondary btn-sm" onclick="_recHorasMover(-1)" aria-label="Mes anterior">‹</button>
      <b id="rec-horas-mes" style="min-width:150px;text-align:center;"></b>
      <button type="button" class="btn btn-secondary btn-sm" onclick="_recHorasMover(1)" aria-label="Mes siguiente">›</button>
    </div>
    <div id="rec-horas-resultado" style="font-size:14px;"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px;">
      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modal-rec-horas').remove()">Cerrar</button>
      <button class="btn btn-primary btn-sm" id="rec-horas-btn" onclick="recalcularHorasRango(_recHorasMes)"><i class="ti ti-calculator"></i> Recalcular</button>
    </div></div>`;
  document.body.appendChild(ov);
  _recHorasMover(0);
}
function _recHorasMover(n){
  const [y, m] = _recHorasMes.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  _recHorasMes = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  const el = document.getElementById('rec-horas-mes');
  if(el) el.textContent = _capitalizar(new Date(d.getUTCFullYear(), d.getUTCMonth(), 1).toLocaleDateString('es-CL', { month:'long', year:'numeric' }));
  const r = document.getElementById('rec-horas-resultado'); if(r) r.innerHTML = '';
}

function recalcularHorasRango(periodo){
  let desde, hasta;
  if(periodo){
    const [y, m] = periodo.split('-').map(Number);
    desde = `${periodo}-01`;
    hasta = `${periodo}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`;
    if(hasta > hoyISO()) hasta = hoyISO();
  } else {
    desde = document.getElementById('asist-fecha-desde')?.value;
    hasta = document.getElementById('asist-fecha-hasta')?.value;
    if(!desde || !hasta){ toast('⚠️ Selecciona un rango de fechas primero', 'error'); return; }
  }
  const fechas = _fechasEnRango(desde, hasta);

  let corregidas = 0;
  let revisadas  = 0;
  let omitidas   = 0; // ✅ Nuevo — marcaciones de meses cerrados, que no se tocan

  fechas.forEach(fecha => {
    const clave = 'asistencia_' + fecha;
    const data  = Datos.leer(clave, []);
    if(!data.length) return;

    let cambioEnEsteDia = false;
    data.forEach(m => {
      if(!m.hora_entrada || !m.hora_salida) return;

      // ✅ Nuevo — un mes cerrado no se modifica. Como el rango puede mezclar
      // meses abiertos y cerrados, se omiten solo las de meses cerrados y se
      // informa cuántas fueron (en vez de bloquear toda la acción).
      const tRec = trabajadores.find(x => x.rut === m.rut);
      if(typeof esMesCerrado === 'function' && esMesCerrado(fecha.slice(0,7), tRec?.empresa_propia_id)){ omitidas++; return; }

      revisadas++;

      const colMin = _colacionMinutosTrabajador(m.rut, fecha);
      const horasNuevas = calcularHoras(m.hora_entrada, m.hora_salida, colMin);
      const { jornada, valor } = calcularJornada(horasNuevas, m.rut, fecha);

      if(horasNuevas !== m.horas_trabajadas){
        m.horas_trabajadas = horasNuevas;
        m.jornada          = jornada;
        m.jornada_valor    = valor;
        cambioEnEsteDia    = true;
        corregidas++;
      }
    });

    if(cambioEnEsteDia) Datos.guardar(clave, data);
  });

  const msg = `✅ ${corregidas} de ${revisadas} marcaciones corregidas` + (omitidas ? ` · ${omitidas} omitida${omitidas!==1?'s':''} por mes cerrado` : '');
  toast(msg, 'exito');
  // ✅ dic 2026 — horas extra aprobadas desde Asistencia que ya no calzan con su marca
  const desc = (typeof _heDescalces === 'function') ? _heDescalces(desde, hasta) : [];
  const res = document.getElementById('rec-horas-resultado');
  if(res){
    res.innerHTML = `<div style="padding:9px 12px;background:var(--t-ok-sua);border:1px solid #B7DCC6;border-radius:8px;color:var(--t-ok);">${msg}</div>`
      + (desc.length ? `<div style="margin-top:8px;padding:9px 12px;background:var(--t-aviso-sua);border:1px solid #F0D29A;border-radius:8px;color:var(--t-aviso);">
          <strong>⚠️ ${desc.length} hora${desc.length !== 1 ? 's' : ''} extra aprobada${desc.length !== 1 ? 's' : ''} no calza${desc.length !== 1 ? 'n' : ''} con su marca:</strong>
          <ul style="margin:4px 0 0 18px;">${desc.map(x => `<li>${x.nombre} ${fmtFecha(x.fecha).slice(0, 5)} (${String(x.aprobadas).replace('.', ',')} → ${String(x.marca).replace('.', ',')} h)</li>`).join('')}</ul>
          <button class="btn btn-secondary btn-sm" style="margin-top:6px;" onclick="document.getElementById('modal-rec-horas').remove(); irA('bonos');">Ir a Bonos y Horas Extras</button></div>` : '');
  }
  cargarAsistencia();
}

/* Cerrar turno: registra la HORA DE SALIDA de los trabajadores marcados (solo
   un día — no tiene relación con el cierre de mes). Como la App solo marca el
   ingreso y la salida es manual, esta es la forma de cerrar a toda una
   cuadrilla de una vez, en lugar de fila por fila con "Corregir".
   ✅ Nuevo — pide la hora de salida (por defecto la actual, editable): antes
   usaba siempre la hora del reloj al apretar el botón, lo que daba horas de
   más si se cerraba tarde, y no servía para cerrar un día anterior. */
let _cierreTurnoRuts = [];
let _cierreTurnoFecha = '';

function cierreMasivoTurno(){
  const checks = [...document.querySelectorAll('.asist-check:checked')];
  if(!checks.length){ toast('⚠️ Selecciona trabajadores primero', 'error'); return; }

  const fecha = document.getElementById('asist-fecha-desde').value;
  const ruts  = checks.map(cb => cb.dataset.rut);

  // ✅ Nuevo — mes cerrado: si alguno del lote cae en un mes cerrado, se bloquea
  // todo el lote y se avisa quién (mismo criterio que Anexos y EPP masivo).
  if(typeof esMesCerrado === 'function'){
    const periodo = (fecha||'').slice(0,7);
    const bloqueados = ruts.map(r => trabajadores.find(t => t.rut === r))
      .filter(t => t && esMesCerrado(periodo, t.empresa_propia_id));
    if(bloqueados.length){
      alert(`⚠️ No se puede cerrar el turno — ${getNombreMes(periodo)} ya está cerrado para: ${bloqueados.map(t=>t.nombre).join(', ')}.\n\nUsa la "Corrección" de Libro de Remuneraciones para esos casos.`);
      return;
    }
  }

  _cierreTurnoRuts  = ruts;
  _cierreTurnoFecha = fecha;
  document.getElementById('cierre-turno-resumen').textContent =
    `${ruts.length} trabajador${ruts.length!==1?'es':''} · ${fmtFecha(fecha)}`;
  // Propone la hora de término del contrato de ese día (si todos coinciden); si no, la hora actual.
  const fines = [...new Set(ruts.map(r => _horarioContratoDia(r, fecha)?.fin).filter(Boolean))];
  document.getElementById('cierre-turno-hora').value = fines.length === 1 ? fines[0] : new Date().toTimeString().slice(0,5);
  document.getElementById('modal-cierre-turno').style.display = 'flex';
}

function cancelarCierreTurno(){
  document.getElementById('modal-cierre-turno').style.display = 'none';
  _cierreTurnoRuts = [];
}

function confirmarCierreTurno(){
  const hora = document.getElementById('cierre-turno-hora').value;
  if(!hora){ toast('⚠️ Ingresa la hora de salida', 'error'); return; }

  const fecha = _cierreTurnoFecha;
  const clave = 'asistencia_' + fecha;
  const data  = Datos.leer(clave, []);

  const registradoPor = _nombreRegistrador(); // ✅ Seguridad S8 — firma con el usuario real

  // Calcular primero, para poder avisar antes de escribir si la hora elegida
  // dejaría jornadas de más de 12 h (típico error de tipeo: 05:30 en vez de 17:30).
  const calculos = _cierreTurnoRuts.map(rut => {
    const idx = data.findIndex(x => x.rut === rut);
    if(idx < 0) return null;
    const entrada = data[idx].hora_entrada;
    const colMin  = _colacionMinutosTrabajador(rut, fecha);
    const horas   = calcularHoras(entrada, hora, colMin);
    const { jornada, alerta, valor } = calcularJornada(horas, rut, fecha);
    return { rut, idx, entrada, horas, jornada, valor, alerta };
  }).filter(Boolean);

  const aRevisar = calculos.filter(c => c.alerta).length;
  if(aRevisar && !confirm(`Con salida a las ${hora}, ${aRevisar} trabajador${aRevisar!==1?'es':''} quedaría${aRevisar!==1?'n':''} con más de 12 horas (⚠️ Revisar).\n\n¿Continuar de todas formas?`)) return;

  calculos.forEach(c => {
    // ✅ Se mezcla con el registro existente (no se reemplaza): así no se pierde
    // hora_entrada_real, la hora real del escaneo que guarda la App.
    data[c.idx] = { ...data[c.idx],
      hora_entrada:     c.entrada,
      hora_salida:      hora,
      horas_trabajadas: c.horas,
      jornada_valor:    c.valor,
      jornada:          c.jornada,
      registrado_por:   registradoPor,
    };
  });

  Datos.guardar(clave, data);
  document.getElementById('modal-cierre-turno').style.display = 'none';
  _cierreTurnoRuts = [];
  toast(`✅ Turno cerrado a las ${hora} — ${calculos.length} trabajador${calculos.length!==1?'es':''}` + (aRevisar ? ` · ${aRevisar} a revisar` : ''), 'exito');
  cargarAsistencia();
}

function seleccionarTodosAsist(checked){
  document.querySelectorAll('.asist-check:not(:disabled)').forEach(c => c.checked = checked);
}

/* ── EXPORTAR PDF (Asistencia del Día) — mismo patrón de ventana de impresión
   que ya usamos en Contratos y QR, sin agregar librerías nuevas ── */
function exportarAsistenciaPDF(){
  const fecha  = document.getElementById('asist-fecha-desde').value;
  const lista  = _filasDiaAsistencia(fecha);
  if(!lista.length){ toast('⚠️ Sin trabajadores para exportar', 'error'); return; }

  const ESTADO = { sinmarcar:'Sin marcar', encurso:'En curso', cerrado:'Cerrado' };
  const filasHTML = lista.map(({ t, registro: r, jor, estado }) => {
    const horasTxt = r?.horas_trabajadas != null ? String(r.horas_trabajadas.toFixed(1)).replace('.', ',')+' h' : '—';
    const jTxt = jor.jornada === '⚠️ Revisar' ? 'Revisar (+12 h)' : (jor.jornada || '—');
    return `<tr>
      <td>${t.nombre||'—'}</td><td class="rut-mono">${t.rut}</td>
      <td>${r?.hora_entrada||'—'}</td><td>${r?.hora_salida||'—'}</td>
      <td>${horasTxt}</td><td>${jTxt}</td><td>${ESTADO[estado]}</td>
    </tr>`;
  }).join('');

  const win = window.open('', '_blank');
  win.document.write(`
    <!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>Asistencia del Día — ${fmtFecha(fecha)}</title>
    <style>
      body{margin:0;padding:20px;font-family:'Segoe UI',sans-serif;color:#1E293B}
      h2{font-size:16px;color:#0f2942;margin-bottom:4px}
      p{font-size:12px;color:#64748B;margin-bottom:16px}
      table{width:100%;border-collapse:collapse;font-size:12px}
      th,td{border:1px solid #E2E8F0;padding:6px 8px;text-align:left}
      th{background:#F1F5F9;}
    </style></head><body>
    <h2>Asistencia del Día</h2>
    <p>${fmtFecha(fecha)} · ${lista.length} trabajador${lista.length!==1?'es':''}</p>
    <table><thead><tr>
      <th>Trabajador</th><th>RUT</th><th>Ingreso</th><th>Salida</th><th>Total Horas</th><th>Jornada</th><th>Estado</th>
    </tr></thead><tbody>${filasHTML}</tbody></table>
    <script>setTimeout(()=>window.print(),300);<\/script>
    </body></html>`);
  win.document.close();
}

/* ══════════════════════════════════════════
   REGISTRO MANUAL (contingencia — sin app)
   Individual + Carga Masiva (para cuando no hay
   ningún teléfono disponible ese día — a diferencia
   del modo offline de la App, que solo cubre la falta
   de internet, no la falta del dispositivo en sí).
   ══════════════════════════════════════════ */
let _manualRutSeleccionado = null;

function cambiarModoManualAsistencia(modo){
  const esIndividual = modo === 'individual';
  document.getElementById('btn-manual-modo-individual').className = 'btn btn-sm ' + (esIndividual ? 'btn-primary' : 'btn-secondary');
  document.getElementById('btn-manual-modo-masivo').className     = 'btn btn-sm ' + (esIndividual ? 'btn-secondary' : 'btn-primary');
  document.getElementById('bloque-manual-individual').style.display = esIndividual ? '' : 'none';
  document.getElementById('bloque-manual-masivo').style.display     = esIndividual ? 'none' : '';
  if(esIndividual) _renderListaManualTrabajador();
}

function _renderListaManualTrabajador(){
  const empId  = document.getElementById('manual-empresa')?.value || '';
  const buscar = (document.getElementById('manual-buscar')?.value || '').toLowerCase().trim();
  const cont   = document.getElementById('manual-lista-trabajador');
  if(!cont) return;

  const q = typeof _normBusqTrab === 'function' ? _normBusqTrab(buscar) : buscar;
  const qRut = q.replace(/[.\-\s]/g, '');
  let lista = trabajadores.filter(t => t.estado === 'activo');
  if(empId) lista = lista.filter(t => t.empresa_propia_id === empId);
  if(q) lista = lista.filter(t => (typeof _normBusqTrab === 'function' ? _normBusqTrab(t.nombre) : (t.nombre||'').toLowerCase()).includes(q)
    || (/^[0-9k]+$/.test(qRut) && String(t.rut || '').replace(/[.\-\s]/g, '').toLowerCase().includes(qRut)));
  lista.sort((a,b) => a.nombre?.localeCompare(b.nombre));

  if(!lista.length){
    cont.innerHTML = `<div style="padding:18px;text-align:center;color:var(--texto3);font-size:14.5px;">Sin trabajadores para mostrar</div>`;
    return;
  }

  cont.innerHTML = lista.map(t => {
    const seleccionado = _manualRutSeleccionado === t.rut;
    return `<div onclick="seleccionarTrabajadorManual('${t.rut}')"
        style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;
        border-bottom:1px solid var(--borde);background:${seleccionado?'var(--t-acento-sua)':'#fff'};"
        onmouseover="this.style.background='${seleccionado?'var(--t-acento-sua)':'#F5F8F9'}'"
        onmouseout="this.style.background='${seleccionado?'var(--t-acento-sua)':'#fff'}'">
      <div style="flex:1;min-width:0;">
        <div style="font-size:14.5px;font-weight:500;">${t.nombre}</div>
        <div style="font-size:14.5px;color:var(--texto3);">${t.funcion_cargo||'—'}</div>
      </div>
      <span class="rut-mono">${t.rut}</span>
    </div>`;
  }).join('');
}

function seleccionarTrabajadorManual(rut){
  _manualRutSeleccionado = rut;
  _renderListaManualTrabajador();
  _cargarFormularioManual();
}

/* Carga en el formulario la marcación existente (si hay) del trabajador
   seleccionado para la fecha elegida — se usa al seleccionar y al cambiar fecha. */
function _cargarFormularioManual(){
  const rut = _manualRutSeleccionado;
  if(!rut) return;
  const t = trabajadores.find(x => x.rut === rut);
  if(!t) return;

  const fecha = document.getElementById('manual-fecha').value || hoyISO();
  const data  = Datos.leer('asistencia_' + fecha, []);
  const r     = data.find(x => x.rut === rut);

  document.getElementById('manual-trabajador-nombre').textContent = `${t.nombre} · ${t.rut}`;
  const horario = _horarioContratoDia(rut, fecha);
  document.getElementById('manual-hora-entrada').value = r ? (r.hora_entrada || '') : (horario?.inicio || '');
  document.getElementById('manual-hora-salida').value  = r ? (r.hora_salida  || '') : (horario?.fin || '');
  document.getElementById('manual-form-horas').style.display = 'block';
}

function _manualFechaCambio(){
  if(_manualRutSeleccionado) _cargarFormularioManual();
}

/* Botón Cancelar: limpia la selección/formulario sin guardar ni eliminar */
function cancelarFormularioManual(){
  _manualRutSeleccionado = null;
  document.getElementById('manual-form-horas').style.display = 'none';
  document.getElementById('manual-hora-entrada').value = '';
  document.getElementById('manual-hora-salida').value  = '';
  _renderListaManualTrabajador();
}

function guardarMarcacionManual(){
  const rut = _manualRutSeleccionado;
  if(!rut){ toast('⚠️ Busca y selecciona un trabajador', 'error'); return; }
  const fecha = document.getElementById('manual-fecha').value;
  if(!fecha){ toast('⚠️ Selecciona una fecha', 'error'); return; }
  const entrada = document.getElementById('manual-hora-entrada').value;
  const salida  = document.getElementById('manual-hora-salida').value;
  // Mismas reglas que Asistencia del Día: validaciones, motivo e historial.
  _guardarMarcacionComun(rut, fecha, entrada, salida, () => {
    if(document.getElementById('asist-fecha-desde').value === fecha &&
       document.getElementById('asist-fecha-hasta').value === fecha) cargarAsistencia();
  });
}

/* "Anular" (antes Eliminar): pide motivo y queda en el historial, igual
   que en Asistencia del Día; la marcación sale del día. */
function eliminarMarcacionManual(){
  const rut = _manualRutSeleccionado;
  if(!rut) return;
  const fecha = document.getElementById('manual-fecha').value;
  _anularMarcacionComun(rut, fecha, () => {
    document.getElementById('manual-hora-entrada').value = '';
    document.getElementById('manual-hora-salida').value  = '';
    if(document.getElementById('asist-fecha-desde').value === fecha &&
       document.getElementById('asist-fecha-hasta').value === fecha) cargarAsistencia();
  });
}

/* ══════════════════════════════════════════
   CARGA MASIVA DE MARCACIONES (contingencia)
   Columnas: RUT · Fecha · Hora Entrada · Hora Salida (opcional)
   ══════════════════════════════════════════ */
let _datosExcelAsist = [];
let _erroresExcelAsist = [];
let _avisosExcelAsist = [];   // se cargan igual, pero conviene revisarlos

function _clickZonaDropExcelAsist(){
  document.getElementById('archivo-excel-asist').click();
}

function procesarExcelAsistencia(event){
  const file = event.target.files[0];
  if(!file) return;

  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const wb   = XLSX.read(e.target.result, {type:'binary', cellDates:true});
      const ws   = hojaDeDatosExcel(wb, 'RUT');
      const rows = XLSX.utils.sheet_to_json(ws, {defval:''})
        .filter(r => Object.values(r).some(v => String(v).trim() !== ''));   // filas vacías se ignoran

      if(!rows.length){ toast('⚠️ El archivo está vacío', 'error'); return; }

      // ✅ Corregido — antes cualquier texto en la columna Fecha pasaba como
      // válido: una fecha escrita como "10-08-2026" (día-mes-año) se guardaba
      // bajo una clave que nada lee ("asistencia_10-08-2026") y la marca se
      // perdía sin ningún aviso. Ahora se aceptan AAAA-MM-DD, DD-MM-AAAA y
      // DD/MM/AAAA (mismo criterio que la importación de trabajadores; el año
      // siempre trae 4 dígitos, así que no hay ambigüedad), todo se convierte
      // al formato interno, y cualquier otra cosa queda como error. También
      // se descartan fechas que no existen en el calendario (31-02, mes 13).
      const leerFechaCelda = v => {
        if(v === undefined || v === null || v === '') return { vacia: true };
        let iso = null, crudo = '';
        if(v instanceof Date){
          crudo = iso = fechaDesdeDate(v);
        } else {
          crudo = v.toString().trim();
          if(!crudo) return { vacia: true };
          let m;
          if((m = crudo.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)))              iso = `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
          else if((m = crudo.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)))    iso = `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
        }
        if(iso){
          const [y, mo, d] = iso.split('-').map(Number);
          const chk = new Date(Date.UTC(y, mo - 1, d));
          if(chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) iso = null;
        }
        return { iso, crudo };
      };
      // ✅ 19-12-2026 — acepta 8:00, 08:00, 8:00:00, 8.00 y celdas con formato
      // de hora de Excel. Antes "8:00" dejaba las horas en blanco sin avisar.
      // Devuelve 'HH:MM', '' si está vacía, o null si no es una hora válida.
      const fmtHora = v => {
        if(v === undefined || v === null || v === '') return '';
        let h, m;
        if(v instanceof Date){ h = v.getHours(); m = v.getMinutes(); }
        else if(typeof v === 'number'){ const min = Math.round((v % 1) * 24 * 60); h = Math.floor(min / 60) % 24; m = min % 60; }
        else {
          const t = v.toString().trim();
          if(!t) return '';
          const mm = t.match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?$/);
          if(!mm) return null;
          h = +mm[1]; m = +mm[2];
        }
        if(!(h >= 0 && h <= 23 && m >= 0 && m <= 59)) return null;
        return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
      };
      const hoyISO = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })();
      const esOperador = typeof sesionActiva !== 'undefined' && sesionActiva?.rol === 'operador';

      _datosExcelAsist = [];
      _erroresExcelAsist = [];
      _avisosExcelAsist = [];

      rows.forEach((row, i) => {
        const fila    = i + 2;
        const rut     = (row['RUT'] || row['Rut'] || row['rut'] || '').toString().trim();
        const celdaFecha = leerFechaCelda(row['Fecha'] || row['fecha']);
        const fecha   = celdaFecha.iso || null;
        const entrada = fmtHora(row['Hora Entrada'] || row['hora_entrada']);
        const salida  = fmtHora(row['Hora Salida'] || row['hora_salida']);

        if(!rut){ _erroresExcelAsist.push({ fila, mensaje:'Falta el RUT' }); return; }
        const t = trabajadores.find(x => x.rut === rut);
        if(!t){ _erroresExcelAsist.push({ fila, rut, mensaje:`RUT "${rut}" no encontrado en el sistema` }); return; }
        if(celdaFecha.vacia){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:'Falta la Fecha (formato AAAA-MM-DD o DD-MM-AAAA)' }); return; }
        if(!fecha){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:`Fecha inválida ("${celdaFecha.crudo}") — usa AAAA-MM-DD o DD-MM-AAAA` }); return; }
        if(fecha > hoyISO){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:`La fecha ${fmtFecha(fecha)} es futura — no se carga` }); return; }
        if(esOperador && sesionActiva.mandante_id && t.mandante_id !== sesionActiva.mandante_id){
          _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:'Este trabajador no pertenece a tu empresa mandante — no se carga' }); return;
        }
        if(entrada === null){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:`Hora Entrada inválida ("${row['Hora Entrada'] || row['hora_entrada']}") — usa por ejemplo 8:00 o 08:00` }); return; }
        if(!entrada){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:'Falta la Hora Entrada' }); return; }
        if(salida === null){ _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:`Hora Salida inválida ("${row['Hora Salida'] || row['hora_salida']}") — usa por ejemplo 17:00, o déjala vacía` }); return; }
        if(!t.mandante_id) _avisosExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:'Aún sin contrato (sin empresa mandante): se carga, pero no aparecerá en la Planilla del mes hasta tener contrato' });

        // ✅ Nuevo — una fila cuya fecha cae en un mes cerrado no se carga: queda
        // como error en la vista previa (la carga masiva es la única de estas
        // acciones que puede cambiar un sueldo, porque agrega marcas que evitan
        // el descuento por "día sin clasificar").
        if(typeof esMesCerrado === 'function' && esMesCerrado(fecha.slice(0,7), t.empresa_propia_id)){
          _erroresExcelAsist.push({ fila, rut, nombre:t.nombre, mensaje:`🔒 ${getNombreMes(fecha.slice(0,7))} ya está cerrado para esta empresa — no se carga` });
          return;
        }

        const clave = 'asistencia_' + fecha;
        const data  = Datos.leer(clave, []);
        const yaExiste = data.some(x => x.rut === rut);

        _datosExcelAsist.push({ fila, rut, nombre:t.nombre, fecha, entrada, salida, sobrescribe: yaExiste });
      });

      _renderPreviewExcelAsistencia();
    } catch(err){
      toast('❌ No se pudo leer el archivo — revisa que sea un Excel válido', 'error');
    }
  };
  reader.readAsBinaryString(file);
  event.target.value = '';
}

function _renderPreviewExcelAsistencia(){
  const seccion = document.getElementById('seccion-preview-asist');
  const cuerpo  = document.querySelector('#tabla-excel-asist tbody');
  const conteo  = document.getElementById('preview-count-asist');
  const avisos  = document.getElementById('preview-avisos-asist');
  const btn     = document.getElementById('btn-subir-masivo-asist');

  seccion.style.display = 'block';
  conteo.textContent = `${_datosExcelAsist.length} marcación${_datosExcelAsist.length!==1?'es':''} lista${_datosExcelAsist.length!==1?'s':''} para cargar` +
    (_erroresExcelAsist.length ? ` · ${_erroresExcelAsist.length} fila${_erroresExcelAsist.length!==1?'s':''} con error` : '');

  avisos.innerHTML = (_erroresExcelAsist.length
    ? `<div style="background:var(--t-peligro-sua);border:1px solid #F1B5AE;border-radius:8px;padding:10px 12px;font-size:13.5px;color:var(--t-peligro);margin-bottom:8px;">
        <b>No se cargan:</b><br>${_erroresExcelAsist.map(e => `Fila ${e.fila}${e.nombre?` (${e.nombre})`:''}: ${e.mensaje}`).join('<br>')}
       </div>`
    : '') + (_avisosExcelAsist.length
    ? `<div style="background:var(--t-aviso-sua);border:1px solid #F0D29A;border-radius:8px;padding:10px 12px;font-size:13.5px;color:var(--t-aviso);">
        <b>Se cargan, pero revisa:</b><br>${_avisosExcelAsist.map(e => `Fila ${e.fila} (${e.nombre}): ${e.mensaje}`).join('<br>')}
       </div>`
    : '');

  cuerpo.innerHTML = _datosExcelAsist.map(d => `<tr>
    <td class="rut-mono">${d.rut}</td>
    <td>${d.nombre}</td>
    <td>${fmtFecha(d.fecha)}</td>
    <td>${d.entrada}</td>
    <td>${d.salida || '—'}</td>
    <td>${d.sobrescribe ? '<span class="badge badge-amarillo" title="La marcación anterior queda en el historial">Reemplaza la existente</span>' : '<span class="badge badge-verde">Nueva</span>'}</td>
  </tr>`).join('') || `<tr><td colspan="6" style="text-align:center;padding:16px;color:var(--texto3);">Sin filas válidas para cargar</td></tr>`;

  btn.disabled = !_datosExcelAsist.length;
}

function cancelarCargaMasivaAsistencia(){
  _datosExcelAsist = [];
  _erroresExcelAsist = [];
  _avisosExcelAsist = [];
  document.getElementById('seccion-preview-asist').style.display = 'none';
  document.getElementById('archivo-excel-asist').value = '';
}

function subirMasivoAsistencia(){
  if(!_datosExcelAsist.length){ toast('⚠️ No hay marcaciones para cargar', 'error'); return; }
  // ✅ Nuevo — revalidación al subir (red de seguridad: el estado de los meses
  // pudo cambiar entre que se armó la vista previa y se confirmó).
  if(typeof esMesCerrado === 'function'){
    const cerradas = _datosExcelAsist.filter(d => {
      const tt = trabajadores.find(x => x.rut === d.rut);
      return esMesCerrado(d.fecha.slice(0,7), tt?.empresa_propia_id);
    });
    if(cerradas.length){
      alert(`⚠️ No se puede cargar — ${cerradas.length} fila${cerradas.length!==1?'s':''} cae${cerradas.length!==1?'n':''} en un mes ya cerrado:\n${cerradas.slice(0,8).map(d=>`${d.nombre} · ${fmtFecha(d.fecha)}`).join('\n')}${cerradas.length>8?'\n…':''}`);
      return;
    }
  }

  if(!confirm(`Se cargarán ${_datosExcelAsist.length} marcación${_datosExcelAsist.length!==1?'es':''}. ¿Continuar?`)) return;

  const registradoPor = _nombreRegistrador() + ' (carga masiva)'; // ✅ Seguridad S8

  // Agrupar por fecha para tocar cada clave de localStorage una sola vez
  const porFecha = {};
  _datosExcelAsist.forEach(d => {
    (porFecha[d.fecha] = porFecha[d.fecha] || []).push(d);
  });

  Object.keys(porFecha).forEach(fecha => {
    const clave = 'asistencia_' + fecha;
    const data  = Datos.leer(clave, []);

    porFecha[fecha].forEach(d => {
      const colMin = _colacionMinutosTrabajador(d.rut, fecha);
      const horas = d.salida ? calcularHoras(d.entrada, d.salida, colMin) : null;
      const { jornada, valor } = calcularJornada(horas, d.rut, fecha);
      const tMan = trabajadores.find(x => x.rut === d.rut);

      const marcacion = {
        mandante_id: _mandanteTrabEnFecha(tMan, fecha) || undefined,
        rut: d.rut, fecha,
        hora_entrada: d.entrada,
        hora_salida: d.salida || null,
        horas_trabajadas: horas,
        jornada: d.salida ? jornada : null,
        jornada_valor: d.salida ? valor : null,
        registrado_por: registradoPor,
      };

      const idx = data.findIndex(x => x.rut === d.rut);
      // ✅ Paso D — si sobrescribe una marcación distinta, queda en el historial
      if(idx >= 0) data[idx] = _conHistorial(data[idx], marcacion, 'Carga masiva por Excel', registradoPor); else data.push(marcacion);
    });

    Datos.guardar(clave, data);
  });

  toast(`✅ ${_datosExcelAsist.length} marcación${_datosExcelAsist.length!==1?'es':''} cargada${_datosExcelAsist.length!==1?'s':''}`, 'exito');
  cancelarCargaMasivaAsistencia();
  cargarAsistencia();
}


/* ════════════════════════════════════════════════════════
   ✅ Paso C (18-12-2026) — REGISTRADOS EN TERRENO SIN FICHA
   La App de terreno ahora registra igual a quien escanea su fotocheck
   (Hortifrut) o carnet y no está en el sistema, con el RUT y el nombre
   del QR. Aquí se listan para crear su ficha con un clic. No cuentan en
   horas ni liquidaciones hasta que tengan ficha y contrato.
   ════════════════════════════════════════════════════════ */
function _renderSinFichaAsistencia(data, filtro){
  const card = document.getElementById('tbody-asistencia')?.closest('.card');
  if(!card) return;
  let box = document.getElementById('asist-sin-ficha');
  if(!box){
    box = document.createElement('div');
    box.id = 'asist-sin-ficha';
    card.parentNode.insertBefore(box, card);
  }
  const norm = r => String(r||'').replace(/[^0-9kK]/g,'').toUpperCase();
  const conFicha = new Set(trabajadores.map(t => norm(t.rut)));
  const lista = (data || []).filter(r => !conFicha.has(norm(r.rut)) && !r.anulado
    && (!filtro || !r.mandante_id || r.mandante_id === filtro));
  if(!lista.length){ box.innerHTML = ''; return; }
  const esc = v => String(v||'').replace(/'/g, "\\'").replace(/"/g,'&quot;');
  box.innerHTML = `
    <div class="card" style="margin-bottom:14px;border:1px solid var(--t-linea);background:var(--t-acento-sua);">
      <div class="card-title" style="color:var(--t-acento-osc);"><i class="ti ti-user-question"></i> Registrados en terreno sin ficha (${lista.length})</div>
      <div style="font-size:13.5px;color:var(--t-acento-osc);margin-bottom:10px;">
        Escanearon su fotocheck o carnet en la App y no están en el sistema. Crea su ficha para que su asistencia cuente.
      </div>
      ${lista.map(r => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--t-acento-sua);font-size:14.5px;">
          <span><strong>${r.nombre_qr || 'Sin nombre'}</strong> <span class="rut-mono">${r.rut}</span>
            <span style="color:var(--texto3);font-size:13.5px;"> · entrada ${r.hora_entrada || '—'}${r.registrado_por ? ' · ' + r.registrado_por : ''}</span></span>
          <button class="btn btn-secondary btn-sm" onclick="crearFichaDesdeAsistencia('${esc(r.rut)}','${esc(r.nombre_qr)}')"><i class="ti ti-user-plus"></i> Crear ficha</button>
        </div>`).join('')}
    </div>`;
}

/* Abre Registro Personal con el RUT y el nombre del QR ya escritos.
   El fotocheck trae "APELLIDOS NOMBRES": se reordena a "Nombres Apellidos"
   (las 2 primeras palabras son los apellidos). */
function crearFichaDesdeAsistencia(rut, nombreQR){
  const p = String(nombreQR||'').trim().split(/\s+/).filter(Boolean)
    .map(x => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase());
  const nombre = p.length >= 3 ? [...p.slice(2), ...p.slice(0,2)].join(' ') : p.join(' ');
  irA('registro');
  setTimeout(() => {
    if(typeof switchTabRegistro === 'function') switchTabRegistro('individual');
    const r = document.getElementById('m-rut');    if(r) r.value = rut;
    const n = document.getElementById('m-nombre'); if(n) n.value = nombre;
    // ✅ 20-12-2026 — la ficha pide nombres y apellidos por separado
    const set = (id, v) => { const el = document.getElementById(id); if(el) el.value = v; };
    if(p.length >= 3){ set('m-ap-paterno', p[0]); set('m-ap-materno', p[1]); set('m-nombres', p.slice(2).join(' ')); }
    else if(p.length === 2){ set('m-ap-paterno', p[0]); set('m-nombres', p[1]); }
    else set('m-nombres', p.join(' '));
    if(typeof toast === 'function') toast('ℹ️ Revisa el nombre y completa los demás datos de la ficha', 'exito');
  }, 60);
}
