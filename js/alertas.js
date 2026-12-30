/* ════════════════════════════════════════════════════════
   ALERTAS.JS — Motor de alertas laborales
   No guarda alertas: se recalculan cada vez a partir de los
   datos reales de Trabajadores, Contratos, Remuneraciones,
   Finiquitos, Vacaciones, Empresas, Asistencia y Gestión Laboral.
   Solo se guarda qué alertas marcó el usuario como "leídas"
   (no afecta el conteo de la campana, que siempre refleja
   la realidad de los datos).
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

const LOCAL_ALERTAS_LEIDAS = 'agro_alertas_leidas';
let _alertasLeidas = [];
let _ultimasAlertas = [];
let _filtroAlertaActivo = 'todas';

function _cargarAlertasLeidas(){
  try{ _alertasLeidas = Datos.leer(LOCAL_ALERTAS_LEIDAS, null) || []; }
  catch{ _alertasLeidas = []; }
}
function _guardarAlertasLeidas(){
  Datos.guardar(LOCAL_ALERTAS_LEIDAS, _alertasLeidas);
}

function _alerta(severidad, modulo, id, titulo, detalle, accion){
  // ✅ dic 2026 — accion puede ser una función (botón "Revisar") o una
  // lista de botones: [{ texto, icono, fn }]
  return { id, severidad, modulo, titulo, detalle, accion, leida: _alertasLeidas.includes(id) };
}

/* ✅ dic 2026 — acciones directas desde las alertas de contrato */
function irAFiniquitarDesdeAlerta(rut, fecha){
  irA('finiquitos');
  setTimeout(() => { if(typeof abrirModalFiniquito === 'function') abrirModalFiniquito(rut, fecha || ''); }, 200);
}
function irAProrrogaDesdeAlerta(rut){
  const t = (trabajadores || []).find(x => x.rut === rut);
  irA('contratos');
  setTimeout(() => {
    if(typeof switchTabContratos === 'function') switchTabContratos('anexos');
    if(typeof cambiarModoAnexo === 'function') cambiarModoAnexo('individual');
    const emp = document.getElementById('anexo-empresa-propia');
    if(emp && emp.value && t && emp.value !== t.empresa_propia_id){ emp.value = ''; if(typeof onCambioEmpresaFiltroAnexo === 'function') onCambioEmpresaFiltroAnexo(); }
    const tipo = document.getElementById('anexo-tipo');
    if(tipo){ tipo.value = 'prorroga'; if(typeof onCambioTipoAnexo === 'function') onCambioTipoAnexo(); }
    if(t && typeof _seleccionarTrabajadorAnexoVisual === 'function') _seleccionarTrabajadorAnexoVisual(t.id);
  }, 200);
}
/* Contrato más reciente del trabajador (no el primero que aparezca) */
function _contratoActualAlerta(t){
  const lista = (typeof contratos !== 'undefined' ? contratos : [])
    .filter(c => c.trabajador_rut === t.rut || (c.trabajador_id && _mismoTrabajador(c.trabajador_id, t.id)));
  return lista.sort((a, b) => String(b.fecha_inicio || '').localeCompare(String(a.fecha_inicio || '')))[0] || null;
}
/* Días con marca de asistencia después de una fecha (hasta ayer) */
function _marcasDespuesDe(rut, fecha){
  const hoyStr = hoyISO(), dias = [];
  let f = fecha;
  for(let i = 0; i < 120; i++){
    const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + 1);
    f = d.toISOString().slice(0, 10);
    if(f > hoyStr) break;
    const m = (Datos.leer('asistencia_' + f, []) || []);
    if(m.some(x => x.rut === rut)) dias.push(f);
  }
  return dias;
}

/* ════════════════════════════════════════════════════════
   HELPERS DE ASISTENCIA (turnos abiertos / jornadas +12h)
   ════════════════════════════════════════════════════════ */
function _turnosAbiertos(ruts, hoy){
  const resultado = [];
  const hoyStr = hoyISO();
  for(const key of Datos.claves('asistencia_')){
    if(!key || !key.startsWith('asistencia_')) continue;
    const fecha = key.replace('asistencia_', '');
    if(fecha >= hoyStr) continue; // solo días anteriores a hoy
    let data;
    try{ data = Datos.leer(key, null) || []; } catch { continue; }
    data.forEach(m => {
      if(ruts.includes(m.rut) && m.hora_entrada && !m.hora_salida){
        const t = trabajadores.find(x => x.rut === m.rut);
        resultado.push({ rut: m.rut, nombre: t?.nombre || m.rut, fecha });
      }
    });
  }
  return resultado;
}

function _jornadasPorRevisar(ruts, periodoActual){
  const resultado = [];
  for(const key of Datos.claves('asistencia_')){
    if(!key || !key.startsWith('asistencia_' + periodoActual)) continue;
    const fecha = key.replace('asistencia_', '');
    let data;
    try{ data = Datos.leer(key, null) || []; } catch { continue; }
    data.forEach(m => {
      if(ruts.includes(m.rut) && m.jornada === '⚠️ Revisar'){
        const t = trabajadores.find(x => x.rut === m.rut);
        resultado.push({ rut: m.rut, nombre: t?.nombre || m.rut, fecha });
      }
    });
  }
  return resultado;
}

/* ════════════════════════════════════════════════════════
   MOTOR PRINCIPAL
   ════════════════════════════════════════════════════════ */
function calcularAlertas(){
  _cargarAlertasLeidas();
  cargarLocal();
  if(typeof cargarContratos === 'function') cargarContratos();
  if(typeof cargarLiquidaciones === 'function') cargarLiquidaciones();
  if(typeof cargarIndicadores === 'function') cargarIndicadores();
  if(typeof cargarFiniquitos === 'function') cargarFiniquitos();
  if(typeof cargarGestionLaboral === 'function') cargarGestionLaboral();
  if(typeof cargarVacacionesExtra === 'function') cargarVacacionesExtra();

  const hoy = new Date();
  const periodoActual = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}`;
  const alertas = [];
  const activos = (trabajadores || []).filter(t => t.estado === 'activo');
  const rutsActivos = activos.map(t => t.rut);

  /* ═══ CRÍTICAS ═══ */

  activos.forEach(t => {
    if(!t.empresa_propia_id){
      alertas.push(_alerta('critico','Trabajadores',`sin_empresa_propia_${t.rut}`,
        'Sin empresa contratista asignada', `${t.nombre} no tiene empresa contratista asignada`,
        () => verPerfilTrabajador(t.id)));
    }
    // Alerta "sin_mandante" eliminada — el Mandante ya no vive en el
    // trabajador (Registro Personal), sino que se fija al generar su
    // Contrato. La alerta "sin_contrato" (más abajo) cubre exactamente
    // el mismo caso: sin Contrato no hay Mandante, así que mantener
    // ambas alertas duplicaba el aviso para el mismo trabajador.
    if(!t.domicilio){
      alertas.push(_alerta('critico','Trabajadores',`sin_domicilio_${t.rut}`,
        'Sin domicilio registrado', `${t.nombre} no tiene domicilio registrado`,
        () => verPerfilTrabajador(t.id)));
    }
    if(!t.afiliacion_afp){
      alertas.push(_alerta('critico','Trabajadores',`sin_afp_${t.rut}`,
        'Sin AFP definida', `${t.nombre} no tiene AFP definida`,
        () => verPerfilTrabajador(t.id)));
    }
    if(!t.sistema_salud){
      alertas.push(_alerta('critico','Trabajadores',`sin_salud_${t.rut}`,
        'Sin sistema de salud definido', `${t.nombre} no tiene sistema de salud definido`,
        () => verPerfilTrabajador(t.id)));
    }
  });

  // Documento migratorio (usa el mismo semáforo que ya se ve en Trabajadores)
  activos.forEach(t => {
    if(esNacionalidadExtranjera(t.nacionalidad)){
      // Definitiva (no vence) y documento en trámite (aún sin fecha) no alertan.
      const sem = typeof _semaforoDocMig === 'function' ? _semaforoDocMig(t) : _calcularSemaforo(t.fecha_venc_migratorio);
      if(sem === 'gris'){
        alertas.push(_alerta('critico','Trabajadores',`mig_sin_fecha_${t.rut}`,
          'Documento migratorio sin fecha registrada', `${t.nombre} es extranjero y no tiene fecha de vencimiento registrada`,
          () => editarTrabajador(t.id)));
      } else if(sem === 'negro'){
        alertas.push(_alerta('critico','Trabajadores',`mig_vencido_${t.rut}`,
          'Documento migratorio vencido', `El documento de ${t.nombre} venció el ${fmtFecha(t.fecha_venc_migratorio)}. Si presentó uno nuevo o está en trámite, regístralo.`,
          [{ texto:'Registrar renovación', icono:'ti-refresh', fn: () => abrirRenovacionMigratoria(t.rut) }, { texto:'Ver ficha', icono:'ti-id', fn: () => editarTrabajador(t.id) }]));
      } else if(sem === 'rojo'){
        // ✅ dic 2026 — 30 a 8 días amarilla; 7 días o menos roja (vuelve aunque se haya leído)
        const dias = Math.round((new Date(t.fecha_venc_migratorio + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 86400000);
        const rojo = dias <= 7;
        const ctoM = typeof _contratoActualAlerta === 'function' ? _contratoActualAlerta(t) : null;
        const sigue = ctoM && ctoM.fecha_termino && ctoM.fecha_termino > t.fecha_venc_migratorio
          ? ` Su contrato sigue hasta el ${fmtFecha(ctoM.fecha_termino)}.` : (ctoM && !ctoM.fecha_termino ? ' Su contrato es indefinido.' : '');
        alertas.push(_alerta(rojo ? 'critico' : 'preventivo','Trabajadores',`mig_por_vencer_${t.rut}_${rojo ? 'rojo' : 'amarillo'}`,
          'Documento migratorio vence pronto',
          `El permiso de ${t.nombre} vence el ${fmtFecha(t.fecha_venc_migratorio)} (${dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : 'en ' + dias + ' días'}).${sigue} Si presentó su nuevo documento o está en trámite, regístralo.`,
          [{ texto:'Registrar renovación', icono:'ti-refresh', fn: () => abrirRenovacionMigratoria(t.rut) }, { texto:'Ver ficha', icono:'ti-id', fn: () => editarTrabajador(t.id) }]));
      } else if(sem === 'tramite' && t.fecha_solicitud_tramite){
        // ✅ dic 2026 — seguimiento del trámite: a los 90 días de la solicitud
        const dt = Math.round((new Date(hoyISO() + 'T12:00:00') - new Date(t.fecha_solicitud_tramite + 'T12:00:00')) / 86400000);
        if(dt >= 90) alertas.push(_alerta('importante','Trabajadores',`mig_tramite_${t.rut}_${t.fecha_solicitud_tramite}`,
          'Trámite migratorio sin resolver',
          `${t.nombre} tiene su documento en trámite desde el ${fmtFecha(t.fecha_solicitud_tramite)} (${dt} días)${t.num_doc_migratorio ? ', comprobante N° ' + t.num_doc_migratorio : ''}. ¿Ya se resolvió? Si le entregaron la residencia, regístrala.`,
          [{ texto:'Registrar renovación', icono:'ti-refresh', fn: () => abrirRenovacionMigratoria(t.rut) }]));
      }
    }
  });

  // Contrato: sin contrato / vencido / por vencer
  const _porVencer = {};   // ✅ dic 2026 — fecha → trabajadores (una alerta por fecha)
  activos.forEach(t => {
    const contrato = _contratoActualAlerta(t);
    if(!contrato){
      alertas.push(_alerta('critico','Contratos',`sin_contrato_${t.rut}`,
        'Sin contrato registrado', `${t.nombre} no tiene contrato registrado en el sistema`,
        () => { _rutPrecontratoTemp = t.rut; irA('contratos'); }));
      return;
    }
    if(contrato.tipo !== 'indefinido' && contrato.fecha_termino){
      // ✅ Corregido — usaba new Date(contrato.fecha_termino) directo, sin
      // el ancla de mediodía que ya usa el resto del sistema desde BL-052
      // (mismo criterio que _calcularSemaforo en trabajadores.js). Un
      // contrato que vencía "mañana" podía aparecer como "vencido" a
      // partir de las 20:00 hora de Chile en adelante.
      const dias = Math.round((new Date(contrato.fecha_termino+'T12:00:00') - new Date(hoyISO()+'T12:00:00')) / (1000*60*60*24)); // ✅ dic 2026 — días enteros de calendario (antes de noche contaba uno de más)
      // ✅ dic 2026 — si ya tiene finiquito de este contrato, no alerta
      const finiquitado = (typeof finiquitos_guardados !== 'undefined' ? finiquitos_guardados : [])
        .some(f => f.rut === t.rut && (f.fecha_termino || '') >= (contrato.fecha_inicio || ''));
      const fTer = typeof fmtFecha === 'function' ? fmtFecha(contrato.fecha_termino) : contrato.fecha_termino;
      if(finiquitado){
        // nada que hacer
      } else if(dias < 0){
        const despues = _marcasDespuesDe(t.rut, contrato.fecha_termino);
        if(despues.length){
          // Siguió trabajando: por ley el contrato pasó a indefinido (Art. 159 N°4)
          alertas.push(_alerta('critico','Contratos',`contrato_vencido_trabajando_${t.rut}`,
            'Sigue trabajando con el contrato vencido',
            `El contrato de ${t.nombre} venció el ${fTer} y tiene ${despues.length} día(s) con marca después. Por ley (Art. 159 N°4), si sigue trabajando con conocimiento del empleador, el contrato pasa a indefinido. Regularízalo con tu contador.`,
            [{ texto:'Ver asistencia', icono:'ti-clock', fn: () => irA('asistencia') },
             { texto:'Contratos', icono:'ti-file-text', fn: () => { _rutPrecontratoTemp = t.rut; irA('contratos'); } }]));
        } else {
          alertas.push(_alerta('critico','Contratos',`contrato_vencido_${t.rut}`,
            'Contrato vencido: falta el finiquito', `El contrato de ${t.nombre} venció hace ${Math.abs(dias)} día(s) (${fTer}) y no tiene finiquito`,
            [{ texto:'Finiquitar', icono:'ti-file-check', fn: () => irAFiniquitarDesdeAlerta(t.rut) }]));
        }
      } else if(dias <= 3){
        (_porVencer[contrato.fecha_termino] = _porVencer[contrato.fecha_termino] || { dias, lista: [] }).lista.push(t);
      }
    }
  });

  // Indicadores previsionales del período
  if(typeof getIndicadoresPorPeriodo === 'function' && !getIndicadoresPorPeriodo(periodoActual)){
    alertas.push(_alerta('critico','Indicadores del mes','indicadores_faltantes',
      'Indicadores previsionales no cargados',
      `Faltan los indicadores de ${typeof getNombreMes==='function' ? getNombreMes(periodoActual) : periodoActual}. Se pueden preparar solos: copia el mes anterior y trae UF, UTM y topes del Banco Central.`,
      [{ texto:'Preparar automáticamente', icono:'ti-wand', fn: () => { irA('indicadores'); setTimeout(() => { if(typeof prepararIndicadoresMes === 'function') prepararIndicadoresMes(periodoActual); }, 250); } },
       { texto:'Ir a Indicadores', icono:'ti-arrow-right', fn: () => irA('indicadores') }]));
  }
  // ✅ dic 2026 — indicadores guardados sin confirmar (mes actual o a liquidar)
  if(typeof getIndicadoresPorPeriodo === 'function'){
    [...new Set([typeof getPeriodoCerrado === 'function' ? getPeriodoCerrado() : '', periodoActual])].filter(Boolean).forEach(per => {
      const ind = getIndicadoresPorPeriodo(per);
      if(ind && ind.estado === 'borrador') alertas.push(_alerta('preventivo', 'Indicadores del mes', `ind_sin_confirmar_${per}`,
        (per === periodoActual && +hoyISO().slice(8, 10) <= 5) ? `Revisa los indicadores de ${getNombreMes(per)} contra el PDF de PreviRed` : `Indicadores de ${getNombreMes(per)} sin confirmar`,
        (() => { const f = typeof _indFaltantesConfirmar === 'function' ? _indFaltantesConfirmar(per, ind.origen) : [];
          return 'Revisa las tasas de AFP, el SIS y la asignación familiar contra el PDF de PreviRed y confirma. Se están usando para calcular.' + (f.length ? ' Todavía no se puede confirmar: ' + f.join('; ') + '.' : ''); })(),
        [{ texto:'Revisar', icono:'ti-eye-check', fn: () => { irA('indicadores'); setTimeout(() => { if(typeof editarIndicadorExistente === 'function') editarIndicadorExistente(per); }, 250); } }]));
    });
  }

  // ✅ 20-12-2026 — fichas con apellidos sin confirmar (nombre en un solo
  // campo) e Isapre sin nombre (Previred y LRE la exigen).
  {
    const activos = (trabajadores || []).filter(t => t.estado === 'activo');
    const sinAp = activos.filter(t => !(t.apellido_paterno || '').trim());
    if(sinAp.length) alertas.push(_alerta('preventivo', 'Trabajadores', `apellidos_sin_confirmar_${sinAp.length}`,
      `${sinAp.length} ficha${sinAp.length > 1 ? 's' : ''} con apellidos sin confirmar`,
      `Previred pide nombres y apellidos por separado. Abre la ficha de cada uno (Trabajadores → Editar), revisa la separación sugerida y guarda. Ej.: ${sinAp.slice(0, 3).map(t => t.nombre).join(', ')}${sinAp.length > 3 ? '…' : ''}.`,
      () => irA('trabajadores')));
    const sinIsapre = activos.filter(t => t.sistema_salud === 'Isapre' && !t.isapre_nombre);
    if(sinIsapre.length) alertas.push(_alerta('importante', 'Trabajadores', `isapre_sin_nombre_${sinIsapre.length}`,
      `${sinIsapre.length} trabajador${sinIsapre.length > 1 ? 'es' : ''} con Isapre sin nombre`,
      `Elige la Isapre en su ficha (Previred y el LRE la exigen): ${sinIsapre.slice(0, 3).map(t => t.nombre).join(', ')}${sinIsapre.length > 3 ? '…' : ''}.`,
      () => irA('trabajadores')));
  }

  // ✅ 19-12-2026 — días laborales en que NADIE de una empresa mandante marcó
  // (mes en curso, hasta ayer). No se cuentan como falta hasta resolverlos en
  // Asistencia → Planilla del mes (faena suspendida / cargar / todos faltaron).
  if(typeof diasSinMarcacionPendientes === 'function'){
    const ymHoy = _planHoyISO().slice(0, 7);
    (empresas || []).filter(e => e.estado !== 'inactivo').forEach(e => {
      const id = e.id || e.rut;
      const pend = diasSinMarcacionPendientes(id, ymHoy);
      if(!pend.length) return;
      alertas.push(_alerta('importante', 'Asistencia', `dias_sin_marca_${id}_${ymHoy}_${pend.length}`,
        `${e.nombre}: ${pend.length} día${pend.length > 1 ? 's' : ''} sin marcaciones`,
        `Nadie marcó asistencia en ${pend.map(f => fmtFecha(f).slice(0, 5)).join(', ')}. Resuélvelos en Asistencia → Planilla del mes (faena suspendida, cargar asistencia o todos faltaron).`,
        () => { irA('asistencia'); setTimeout(() => { switchTabAsistencia('planilla'); const s = document.getElementById('plan-mandante'); if(s){ s.value = id; }
          // ✅ dic 2026 — deja seleccionado el primer día pendiente
          if(typeof _planMes !== 'undefined') _planMes = pend[0].slice(0, 7);
          if(typeof _planDiaSel !== 'undefined') _planDiaSel = '';
          if(typeof seleccionarDiaPlanilla === 'function') seleccionarDiaPlanilla(pend[0]); else renderPlanillaAsistencia(); }, 150); }));
    });
  }

  // ✅ Paso 2b — feriados del año no cargados (sin ellos, un feriado se
  // contaría como falta). En diciembre avisa también por el año siguiente.
  if(typeof tieneFeriadosCargados === 'function'){
    const anioAct = Number(periodoActual.slice(0,4));
    const aniosRev = periodoActual.slice(5,7) === '12' ? [anioAct, anioAct + 1] : [anioAct];
    aniosRev.filter(a => !tieneFeriadosCargados(a)).forEach(a => {
      alertas.push(_alerta('importante','Feriados',`feriados_faltantes_${a}`,
        `Feriados ${a} no cargados`,
        (typeof FERIADOS_PRECARGA !== 'undefined' && FERIADOS_PRECARGA[a])
          ? `Sin ellos, un feriado se cuenta como falta. Entra aquí y presiona "Cargar los feriados nacionales ${a}" (un clic).`
          : `Sin ellos, un feriado se cuenta como falta. Entra aquí y agrégalos desde "Ver calendario de feriados" cuando se publique la lista.`,
        () => irAFeriados(a)));
      alertas[alertas.length - 1].fija = true;   // ✅ dic 2026 — no se puede marcar como leída
      alertas[alertas.length - 1].leida = false;
    });
  }

  // ✅ 20-12-2026 — fichas enviadas por QR que esperan revisión
  if(typeof FichasIngreso !== 'undefined'){
    const pendFichas = FichasIngreso.listar().filter(f => f.estado === 'pendiente').length;
    if(pendFichas){
      alertas.push(_alerta('preventivo','Registro Personal','fichas_qr_pendientes_' + pendFichas,
        `${pendFichas} ficha${pendFichas !== 1 ? 's' : ''} recibida${pendFichas !== 1 ? 's' : ''} por QR`,
        'Revísalas, elige empresa y cargo, y apruébalas para registrar a los trabajadores.',
        () => { irA('registro'); setTimeout(() => switchTabRegistro('fichas'), 120); }));
    }
  }

  // ✅ dic 2026 — cambio del ingreso mínimo y calendario de cambios legales
  if(typeof _cambioMinimoInfo === 'function'){
    let cm = null; try{ cm = _cambioMinimoInfo(); }catch(e){ cm = null; }
    if(cm){
      const $ = n => '$' + Math.round(n).toLocaleString('es-CL');
      alertas.push(_alerta(cm.bajo.length ? 'importante' : 'preventivo', 'Indicadores del mes', `imm_cambio_${cm.P.periodo}`,
        `Cambió el ingreso mínimo: ${$(cm.Q.renta_minima)} → ${$(cm.P.renta_minima)}`,
        `${cm.minimos.length} con sueldo mínimo legal se actualizan solos desde ${getNombreMes(cm.P.periodo)}.` + (cm.bajo.length ? ` ${cm.bajo.length} con sueldo pactado quedan bajo el mínimo (${cm.bajo.slice(0, 3).map(x => x.t.nombre.split(' ').slice(0, 2).join(' ')).join(', ')}${cm.bajo.length > 3 ? '…' : ''}): se les paga el mínimo.` : ''),
        [{ texto:'Ver', icono:'ti-chart-line', fn: () => irA('indicadores') }]));
    }
    try{
      _calendarioLegal().filter(x => x.fecha && !x.etiqueta).forEach(x => {
        const d = _calDias(x.fecha);
        if(d < 0 || d > 15) return;
        alertas.push(_alerta('preventivo', 'Indicadores del mes', `cal_legal_${x.id}`,
          `${d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : 'En ' + d + ' días'}: ${x.titulo}`,
          `${x.fecha.split('-').reverse().join('-')}${x.detalle ? ' · ' + x.detalle : ''}`,
          [{ texto:'Ver calendario', icono:'ti-calendar', fn: () => irA('indicadores') }]));
      });
    }catch(e){}
  }

  // ✅ dic 2026 — mes anterior sin cerrar: desde el día 13 del mes
  // siguiente (vencido el plazo de PreviRed), por empresa con liquidaciones.
  if(typeof esMesCerrado === 'function' && +hoyISO().slice(8, 10) >= 13){
    const pC = typeof getPeriodoCerrado === 'function' ? getPeriodoCerrado() : '';
    const liqs = typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : [];
    if(pC) (empresas_propias || []).forEach(e => {
      const tiene = liqs.some(l => l.periodo === pC && (l.empresa_propia_id === e.id || (typeof _empresaDelPeriodo === 'function' && _empresaDelPeriodo(l.rut, pC) === e.id)));
      if(!tiene || esMesCerrado(pC, e.id)) return;
      const nomMes = typeof getNombreMes === 'function' ? getNombreMes(pC) : pC;
      alertas.push(_alerta('importante', 'Libro de Remuneraciones', `mes_sin_cerrar_${pC}_${e.id}`,
        `${nomMes.charAt(0).toUpperCase() + nomMes.slice(1)} sin cerrar — ${e.nombre || e.razon_social}`,
        `Ya venció el plazo de PreviRed. Cierra el mes en el Libro para que nadie modifique sus liquidaciones; las correcciones posteriores van como ajuste en el mes siguiente.`,
        [{ texto:'Cerrar mes', icono:'ti-lock', fn: () => { irA('libro'); setTimeout(() => { const p = document.getElementById('libro-periodo-selector'); if(p) p.value = pC; const se = document.getElementById('libro-filtro-empresa'); if(se) se.value = e.id; if(typeof renderLibro === 'function') renderLibro(); }, 200); } }]));
    });
  }

  // Liquidación del período CERRADO (el mes anterior, no el actual — las
  // remuneraciones se procesan del mes ya terminado; con periodoActual
  // acá, esta alerta avisaba TODOS los días del mes que faltaba la
  // liquidación del mes que todavía está en curso — falsa alarma
  // constante, ver getPeriodoCerrado() en indicadores.js).
  const periodoCerrado = typeof getPeriodoCerrado === 'function' ? getPeriodoCerrado() : periodoActual;
  activos.forEach(t => {
    // ✅ dic 2026 — solo a quien tuvo contrato vigente en ese mes (no a quien ingresó después)
    const ctoP = typeof _getContratoVigente === 'function' ? _getContratoVigente(t.rut, periodoCerrado) : true;
    if(!ctoP) return;
    if(t.fecha_ingreso && t.fecha_ingreso.slice(0, 7) > periodoCerrado) return;
    const tieneLiq = (typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : [])
      .some(l => l.rut === t.rut && l.periodo === periodoCerrado);
    if(!tieneLiq){
      alertas.push(_alerta('critico','Remuneraciones',`sin_liquidacion_${t.rut}_${periodoCerrado}`,
        'Sin liquidación generada', `${t.nombre} no tiene liquidación generada del período ${typeof getNombreMes==='function' ? getNombreMes(periodoCerrado) : periodoCerrado}`,
        () => { irA('remuneraciones'); setTimeout(() => {
          const el = document.getElementById('liq-periodo-selector');
          if(el){ el.value = periodoCerrado; if(typeof renderListaLiquidaciones==='function') renderListaLiquidaciones(); }
        }, 150); }));
    }
  });

  // Ausencias sin clasificar (solo días ya transcurridos del período actual)
  if(typeof _leerAusenciasAsistencia === 'function'){
    const ausencias = _leerAusenciasAsistencia(periodoActual, rutsActivos)
      .filter(a => new Date(a.fecha+'T12:00:00') <= hoy);
    const todasNovedades = (typeof novedades !== 'undefined' ? novedades : []);
    ausencias.forEach(a => {
      // ✅ Corregido: revisa si el día cae dentro del RANGO completo
      // (fecha_inicio → fecha_fin) de cualquier novedad del trabajador,
      // no solo si coincide exactamente con el día de inicio. Antes, una
      // licencia médica de varios días solo "clasificaba" el primer día
      // — del día 2 en adelante seguía apareciendo esta alerta aunque ya
      // estuviera cubierto por un registro válido. Tampoco se restringe
      // por período, para cubrir novedades que cruzan de un mes a otro.
      const clasificada = todasNovedades.some(n =>
        n.trabajador_rut === a.rut && n.fecha_inicio <= a.fecha && n.fecha_fin >= a.fecha);
      if(!clasificada){
        const t = trabajadores.find(x => x.rut === a.rut);
        alertas.push(_alerta('critico','Ausencias y Permisos',`ausencia_sin_clasificar_${a.rut}_${a.fecha}`,
          'Ausencia por revisar', `${t?.nombre||a.rut} faltó el ${fmtFecha(a.fecha)} sin justificación registrada`,
          () => { irA('ausencias'); setTimeout(() => { if(typeof clasificarAusencia==='function') clasificarAusencia(a.rut, a.fecha); }, 150); }));
      }
    });
  }

  // ✅ Paso 3 (A8, auditoría Ausencias y Permisos, 06-10-2026) — posible
  // causal del Art. 160 N°3 CT: no concurrencia sin causa justificada
  // (a) dos días seguidos, (b) dos lunes en el mes o (c) tres días en
  // total en el mes. Solo AVISA: despedir es decisión del empleador y
  // requiere su propio procedimiento (carta, plazos, Inspección).
  // Cuenta como falta: faltas injustificadas registradas + días sin
  // clasificar (sin marca y sin novedad) — solo días ya transcurridos y
  // solo días laborales del trabajador (_esDiaLaboral: su jornada L-V o
  // L-S y los feriados, Paso 2c). "Seguidos" = días laborales
  // consecutivos de SU jornada: para quien trabaja L-V, viernes y lunes
  // son seguidos; para quien trabaja L-S, no. Se revisa también el mes
  // anterior para detectar dos días seguidos que cruzan de mes.
  if(typeof _esDiaLaboral === 'function' && typeof _diaSiguienteISO === 'function' && typeof _leerAusenciasAsistencia === 'function'){
    const hoyStr = (typeof hoyISO === 'function') ? hoyISO() : hoy.toISOString().slice(0,10);
    const [aA, mA] = periodoActual.split('-').map(Number);
    const periodoAnt = mA === 1 ? `${aA-1}-12` : `${aA}-${String(mA-1).padStart(2,'0')}`;
    const desdeVentana = periodoAnt + '-01';
    const novs = (typeof novedades !== 'undefined' ? novedades : []);
    // Sin marca en Asistencia, para todos los activos de una vez (2 meses)
    const sinMarca = {};
    [periodoAnt, periodoActual].forEach(p => _leerAusenciasAsistencia(p, rutsActivos).forEach(a => {
      (sinMarca[a.rut] = sinMarca[a.rut] || new Set()).add(a.fecha);
    }));
    activos.forEach(t => {
      const rut = t.rut;
      const novsRut = novs.filter(n => n.trabajador_rut === rut);
      const faltas = new Set();
      const laborales = [];
      for(let f = desdeVentana; f <= hoyStr; f = _diaSiguienteISO(f)){
        if(!_esDiaLaboral(rut, f)) continue;
        laborales.push(f);
        const cubre = novsRut.filter(n => n.fecha_inicio <= f && (n.fecha_fin || n.fecha_inicio) >= f);
        const injust = cubre.some(n => n.tipo === 'ausencia_injustificada' || n.tipo === 'otro');
        const sinClasificar = !cubre.length && sinMarca[rut]?.has(f);
        if(injust || sinClasificar) faltas.add(f);
      }
      if(!faltas.size) return;
      const motivos = [];
      // (a) dos días laborales consecutivos, el segundo dentro del mes actual
      for(let i = 1; i < laborales.length; i++){
        if(faltas.has(laborales[i-1]) && faltas.has(laborales[i]) && laborales[i].startsWith(periodoActual)){
          motivos.push(`dos días seguidos (${fmtFecha(laborales[i-1])} y ${fmtFecha(laborales[i])})`);
          break;
        }
      }
      const delMes = [...faltas].filter(f => f.startsWith(periodoActual)).sort();
      // (b) dos lunes en el mes
      const lunes = delMes.filter(f => new Date(f + 'T12:00:00').getDay() === 1);
      if(lunes.length >= 2) motivos.push(`${lunes.length} lunes en el mes (${lunes.map(fmtFecha).join(', ')})`);
      // (c) tres días en total en el mes
      if(delMes.length >= 3) motivos.push(`${delMes.length} días en el mes`);
      if(!motivos.length) return;
      alertas.push(_alerta('importante','Ausencias y Permisos',`art160_${rut}_${periodoActual}`,
        'Posible causal Art. 160 N°3',
        `${t.nombre}: faltas sin justificación — ${motivos.join('; ')}. Revisa antes de decidir; despedir requiere carta y plazos legales.`,
        () => irA('ausencias')));
    });
  }

  // ✅ Paso 4 (A3) — registros antiguos con motivo "Otro" pendientes de
  // reclasificar (se están descontando como día sin clasificar).
  (typeof novedades !== 'undefined' ? novedades : [])
    .filter(n => n.tipo === 'otro' && rutsActivos.includes(n.trabajador_rut))
    .forEach(n => {
      const t = trabajadores.find(x => x.rut === n.trabajador_rut);
      const rango = n.fecha_fin && n.fecha_fin !== n.fecha_inicio ? `${fmtFecha(n.fecha_inicio)} al ${fmtFecha(n.fecha_fin)}` : fmtFecha(n.fecha_inicio);
      alertas.push(_alerta('importante','Ausencias y Permisos',`otro_reclasificar_${n.id}`,
        'Ausencia "Otro" por reclasificar',
        `${t?.nombre||n.trabajador_rut} (${rango}): el motivo "Otro" ya no existe y se descuenta como día sin clasificar. Elimínala y regístrala con su motivo real.`,
        () => irA('ausencias')));
    });

  // Turnos de asistencia abiertos (días anteriores)
  _turnosAbiertos(rutsActivos, hoy).forEach(x => {
    alertas.push(_alerta('critico','Asistencia',`turno_abierto_${x.rut}_${x.fecha}`,
      'Turno de asistencia sin cerrar', `${x.nombre} marcó entrada el ${fmtFecha(x.fecha)} y no registró salida`,
      () => { irA('asistencia'); setTimeout(() => {
        // ✅ dic 2026 — abre el DÍA del turno, con la fila lista para agregar la salida
        if(typeof switchTabAsistencia === 'function') switchTabAsistencia('dia');
        const d = document.getElementById('asist-fecha-desde'), hh = document.getElementById('asist-fecha-hasta');
        if(d) d.value = x.fecha; if(hh) hh.value = x.fecha;
        const el = document.getElementById('asist-buscar');
        if(el) el.value = x.rut;
        if(typeof _filasSalidaAsist !== 'undefined'){ _filasSalidaAsist.clear(); _filasSalidaAsist.add(x.rut); }
        if(typeof cargarAsistencia === 'function') cargarAsistencia();
      }, 150); }));
  });

  /* ═══ IMPORTANTES ═══ */

  // ✅ Corregido — leía epp_entregados/irl_declarado directo del
  // trabajador, pero esos datos SIEMPRE se guardan en el contrato
  // (contratos.js), nunca en el trabajador — así que estas dos alertas
  // se disparaban para el 100% de los trabajadores activos, siempre,
  // sin importar si el contrato real sí tenía el EPP/IRL cargado. Mismo
  // patrón de búsqueda que ya usa "sin_contrato" más arriba. Si no hay
  // contrato, no se duplica el aviso — ya lo cubre esa alerta.
  activos.forEach(t => {
    const contratoEpp = (typeof contratos !== 'undefined' ? contratos : []).find(c => _mismoTrabajador(c.trabajador_id, t.id));
    if(!contratoEpp) return;

    if(!contratoEpp.epp_entregados || !contratoEpp.epp_entregados.length){
      alertas.push(_alerta('importante','Contratos',`sin_epp_${t.rut}`,
        'EPP no registrado', `${t.nombre} no tiene elementos de protección personal registrados`,
        () => { if(typeof irAContratoEpp==='function') irAContratoEpp(t.rut); else irA('contratos'); }));
    }
    if(!contratoEpp.irl_declarado){
      alertas.push(_alerta('importante','Contratos',`sin_irl_${t.rut}`,
        'RIOHS / IRL no declarado', `${t.nombre} no ha declarado haber recibido la inducción RIOHS/IRL`,
        () => { if(typeof irAContratoEpp==='function') irAContratoEpp(t.rut); else irA('contratos'); }));
    }
  });

  // ✅ dic 2026 — horas extra: sobre el máximo legal (rojo) y que no calzan con su marca (naranja)
  if(typeof _heSobreTopeMes === 'function' && typeof jornada_especial !== 'undefined'){
    const pAct = hoyISO().slice(0, 7);
    const dAnt = new Date(hoyISO() + 'T12:00:00'); dAnt.setDate(1); dAnt.setMonth(dAnt.getMonth() - 1);
    const pAnt = dAnt.toISOString().slice(0, 7);
    [pAnt, pAct].forEach(per => {
      let st = [];
      try{ st = _heSobreTopeMes(per).filter(x => !x.registrada); }catch(e){ st = []; }
      if(st.length){
        const txt = st.slice(0, 4).map(x => `${(trabajadores.find(t => t.rut === x.rut)?.nombre || x.rut).split(' ').slice(0, 2).join(' ')} ${fmtFecha(x.fecha).slice(0, 5)} (${String(x.exceso).replace('.', ',')} h)`).join(', ') + (st.length > 4 ? ` y ${st.length - 4} más` : '');
        alertas.push(_alerta('critico', 'Bonos y Horas Extras', `he_sobre_tope_${per}_${st.length}`,
          `Horas extra sobre el máximo legal (${st.length})`,
          `${txt}. Se pagan igual (Art. 32), pero exceder el máximo es infracción salvo Art. 29. Indica la causa en Bonos y Horas Extras.`,
          [{ texto:'Revisar', icono:'ti-clock-exclamation', fn: () => { irA('bonos'); setTimeout(() => { if(typeof switchTabBonos === 'function') switchTabBonos('gl-jornada'); const el = document.getElementById('bon-mes'); if(el){ el.value = per; } if(typeof _renderBonos === 'function') _renderBonos(); }, 150); } }]));
      }
      let dc = [];
      try{ const [yy, mm] = per.split('-').map(Number); dc = _heDescalces(`${per}-01`, `${per}-${String(new Date(Date.UTC(yy, mm, 0)).getUTCDate()).padStart(2, '0')}`); }catch(e){ dc = []; }
      if(dc.length){
        alertas.push(_alerta('importante', 'Bonos y Horas Extras', `he_descalce_${per}_${dc.length}`,
          `Horas extra que no calzan con su marca (${dc.length})`,
          dc.slice(0, 4).map(x => `${x.nombre.split(' ').slice(0, 2).join(' ')} ${fmtFecha(x.fecha).slice(0, 5)}: aprobadas ${String(x.aprobadas).replace('.', ',')} h, la marca da ${String(x.marca).replace('.', ',')} h`).join(' · ') + '. Usa "Actualizar" en Bonos y Horas Extras.',
          [{ texto:'Revisar', icono:'ti-clock', fn: () => { irA('bonos'); setTimeout(() => { if(typeof switchTabBonos === 'function') switchTabBonos('gl-jornada'); const el = document.getElementById('bon-mes'); if(el){ el.value = per; } if(typeof _renderBonos === 'function') _renderBonos(); }, 150); } }]));
      }
    });
  }

  // ✅ dic 2026 — Pactos de horas extras (Art. 32): horas extra del mes sin
  // pacto vigente (roja) y pactos que vencen en 7 días o menos (naranja).
  if(typeof _phSinPactoMes === 'function'){
    const irPactos = (filtro) => () => { irA('bonos'); setTimeout(() => { if(typeof switchTabBonos === 'function') switchTabBonos('gl-pactos'); if(filtro && typeof _bonTarjeta === 'function'){ _bonFiltro.pac = ''; _bonTarjeta('pac', filtro); } }, 150); };
    let sp = [];
    try{ sp = _phSinPactoMes(hoyISO().slice(0, 7)); }catch(e){ sp = []; }
    if(sp.length){
      const nom = sp.slice(0, 5).map(x => (trabajadores.find(t => t.rut === x.rut)?.nombre || x.rut).split(' ').slice(0, 2).join(' ')).join(', ') + (sp.length > 5 ? ` y ${sp.length - 5} más` : '');
      alertas.push(_alerta('critico', 'Bonos y Horas Extras', `he_sin_pacto_${hoyISO().slice(0, 7)}_${sp.length}`,
        `Horas extra sin pacto vigente (${sp.length})`,
        `${nom}. Las horas se pagan igual, pero el pacto debe constar por escrito (Art. 32). Genéralo en Pactos de horas extras.`,
        [{ texto: sp.length === 1 ? 'Generar pacto' : 'Generar pactos', icono:'ti-file-text', fn: () => { irPactos('sin')(); setTimeout(() => abrirPactoDesdeSinPacto(sp.map(x => x.rut), hoyISO().slice(0, 7)), 300); } }]));
    }
    let pv = [];
    try{ pv = _pactosHE().filter(p => _phEstado(p) === 'por_vencer' && Math.round((new Date(p.hasta + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 864e5) <= 7); }catch(e){ pv = []; }
    if(pv.length){
      alertas.push(_alerta('importante', 'Bonos y Horas Extras', `pacto_he_vence_${pv.map(p => p.id).join('_').slice(0, 60)}`,
        `Pactos de horas extras por vencer (${pv.length})`,
        pv.slice(0, 5).map(p => `${(trabajadores.find(t => t.rut === p.trabajador_rut)?.nombre || p.trabajador_rut).split(' ').slice(0, 2).join(' ')} ${fmtFecha(p.hasta).slice(0, 5)}`).join(', ') + (pv.length > 5 ? ` y ${pv.length - 5} más` : '') + '. Si siguen las horas extra, renuévalos por escrito.',
        [{ texto:'Renovar', icono:'ti-refresh', fn: pv.length === 1 ? () => { irPactos('por_vencer')(); setTimeout(() => renovarPactoHE(pv[0].id), 300); } : irPactos('por_vencer') }]));
    }
  }

  // ✅ dic 2026 — vencimientos agrupados por fecha: 3 días antes en amarillo,
  // 1 día antes o el mismo día en rojo (el id cambia de nivel: si se marcó
  // leída en amarillo, vuelve a aparecer en rojo).
  Object.entries(_porVencer).sort((a, b) => a[0].localeCompare(b[0])).forEach(([fecha, g]) => {
    const rojo = g.dias <= 1;
    const n = g.lista.length;
    const cuando = g.dias === 0 ? 'hoy' : g.dias === 1 ? 'mañana' : `en ${g.dias} días`;
    const fTxt = typeof fmtFecha === 'function' ? fmtFecha(fecha) : fecha;
    const nombres = g.lista.map(t => t.nombre).join(', ');
    const titulo = n === 1 ? `Contrato vence ${cuando}` : `${n} contratos vencen ${cuando}`;
    const detalle = n === 1
      ? `El contrato de ${nombres} vence el ${fTxt}. La prórroga se firma antes de esa fecha.`
      : `Vencen el ${fTxt}: ${nombres}. La prórroga se firma antes de esa fecha.`;
    const botones = n === 1
      ? [{ texto:'Prorrogar (anexo)', icono:'ti-paperclip', fn: () => irAProrrogaDesdeAlerta(g.lista[0].rut) },
         { texto:'Finiquitar', icono:'ti-file-check', fn: () => irAFiniquitarDesdeAlerta(g.lista[0].rut) }]
      : [{ texto:'Ver en Finiquitos', icono:'ti-list', fn: () => { irA('finiquitos'); setTimeout(() => { if(typeof _finFiltro !== 'undefined'){ _finFiltro = 'pronto'; renderListaFiniquitos(); } }, 150); } },
         { texto:'Prorrogar (anexo)', icono:'ti-paperclip', fn: () => irAProrrogaDesdeAlerta(null) }];
    alertas.push(_alerta(rojo ? 'critico' : 'preventivo', 'Contratos', `contrato_vence_${fecha}_${rojo ? 'rojo' : 'amarillo'}`, titulo, detalle, botones));
  });

  (typeof finiquitos_guardados !== 'undefined' ? finiquitos_guardados : []).forEach(f => {
    if(f.estado !== 'ratificado'){
      // ✅ dic 2026 — con 30 días o menos no hay ratificación (Art. 177): falta la firma
      const req = typeof _finRequiereRatif === 'function' ? _finRequiereRatif(f) : true;
      alertas.push(_alerta('importante','Finiquitos',`finiquito_sin_ratificar_${f.folio}`,
        req ? 'Finiquito sin ratificar' : 'Finiquito por firmar',
        req ? `El finiquito de ${f.nombre} (folio ${f.folio}) sigue pendiente de ratificación ante ministro de fe`
            : `El finiquito de ${f.nombre} (folio ${f.folio}) está pendiente de firma (no requiere ratificación: 30 días o menos). Cuando lo firme, márcalo como Firmado.`,
        () => { irA('finiquitos'); setTimeout(() => { if(typeof _resaltarYScroll==='function') _resaltarYScroll('fila-finiquito-'+f.folio); }, 150); }));
    }
  });

  (typeof empresas !== 'undefined' ? empresas : []).forEach(e => {
    if(typeof estadoVencimiento !== 'function') return;
    const est = estadoVencimiento(e.vigencia_contrato);
    if(est.dias !== null && est.dias <= 30){
      const empId = e.id || e.rut;
      alertas.push(_alerta('importante','Empresas',`mandante_vigencia_${empId}`,
        est.dias < 0 ? 'Vigencia con mandante vencida' : 'Vigencia con mandante próxima a vencer',
        `${e.nombre}: ${est.dias<0 ? 'vencida' : est.dias === 0 ? 'vence hoy' : 'vence en '+est.dias+' día(s)'}`,
        () => { irA('contratistas'); setTimeout(() => { if(typeof _resaltarYScroll==='function') _resaltarYScroll('fila-mandante-'+empId); }, 150); }));
    }
  });

  /* ═══ PREVENTIVAS ═══ */

  activos.forEach(t => {
    // ✅ 20-12-2026 — si se marcó "El trabajador no tiene correo", no es un dato pendiente
    if(!t.correo_electronico && !t.sin_correo){
      alertas.push(_alerta('preventivo','Trabajadores',`sin_correo_${t.rut}`,
        'Correo electrónico vacío', `${t.nombre} no tiene correo registrado. Agrégalo, o marca "El trabajador no tiene correo" en su ficha`,
        () => verPerfilTrabajador(t.id)));
    }
    if(typeof calcularSaldoVacaciones === 'function'){
      const vac = calcularSaldoVacaciones(t.rut);
      if(!vac.error && vac.dias_saldo > 20){
        alertas.push(_alerta('preventivo','Vacaciones',`vacaciones_alto_${t.rut}`,
          'Saldo de vacaciones alto', `${t.nombre} acumula ${vac.dias_saldo} días de vacaciones pendientes`,
          () => irA('vacaciones')));
      }
    }
  });

  _jornadasPorRevisar(rutsActivos, periodoActual).forEach(x => {
    alertas.push(_alerta('preventivo','Asistencia',`jornada_revisar_${x.rut}_${x.fecha}`,
      'Jornada por revisar (+12h)', `${x.nombre} registró más de 12 horas el ${fmtFecha(x.fecha)}`,
      () => { irA('asistencia'); setTimeout(() => {
        // ✅ dic 2026 — abre el DÍA del turno, con la fila lista para agregar la salida
        if(typeof switchTabAsistencia === 'function') switchTabAsistencia('dia');
        const d = document.getElementById('asist-fecha-desde'), hh = document.getElementById('asist-fecha-hasta');
        if(d) d.value = x.fecha; if(hh) hh.value = x.fecha;
        const el = document.getElementById('asist-buscar');
        if(el) el.value = x.rut;
        if(typeof _filasSalidaAsist !== 'undefined'){ _filasSalidaAsist.clear(); _filasSalidaAsist.add(x.rut); }
        if(typeof cargarAsistencia === 'function') cargarAsistencia();
      }, 150); }));
  });

  return alertas;
}

/* ════════════════════════════════════════════════════════
   CAMPANA (SIDEBAR) — siempre refleja el total real
   ════════════════════════════════════════════════════════ */
function actualizarBadgeAlertas(){
  const alertas = calcularAlertas();
  const badge = document.getElementById('badge-alertas');
  if(!badge) return alertas;

  // ✅ 20-12-2026 — el globo cuenta solo las NO leídas, igual que
  // "Total pendientes" (antes una alerta leída seguía sumando).
  const pend = alertas.filter(a => !a.leida);
  const criticas = pend.filter(a => a.severidad === 'critico').length;
  const importantes = pend.filter(a => a.severidad === 'importante').length;

  badge.textContent = pend.length;
  badge.style.display = pend.length ? 'inline-flex' : 'none';
  badge.style.background = criticas > 0 ? 'var(--t-sev-critico)' : (importantes > 0 ? 'var(--t-sev-importante)' : 'var(--t-sev-preventivo)');
  badge.style.color = '#fff';

  return alertas;
}

/* ════════════════════════════════════════════════════════
   SALUDO SEGÚN HORA + MODAL DE BIENVENIDA
   ════════════════════════════════════════════════════════ */
function _saludoHora(){
  const h = new Date().getHours();
  if(h < 12) return { emoji:'☀️', texto:'Buenos días' };
  if(h < 19) return { emoji:'🌤️', texto:'Buenas tardes' };
  return { emoji:'🌙', texto:'Buenas noches' };
}

function mostrarBienvenidaAlertas(){
  const modal = document.getElementById('modal-bienvenida-alertas');
  const cont  = document.getElementById('ba-contenido');
  if(!modal || !cont) return;

  const todas = actualizarBadgeAlertas().filter(a => !a.leida);
  // ✅ dic 2026 — la ventana aparece solo si hay alertas rojas (siempre) o
  // alertas nuevas que todavía no se habían mostrado (una sola vez).
  const LOCAL_MOSTRADAS = 'agro_alertas_mostradas';
  const mostradas = new Set(Datos.leer(LOCAL_MOSTRADAS, []) || []);
  const nuevas = todas.filter(a => a.severidad !== 'critico' && !mostradas.has(a.id));
  const rojas  = todas.filter(a => a.severidad === 'critico');
  if(!rojas.length && !nuevas.length) return;
  Datos.guardar(LOCAL_MOSTRADAS, [...new Set([...todas.map(a => a.id)])]);
  const alertas = [...rojas, ...nuevas];
  const nombre  = (typeof sesionActiva !== 'undefined' && sesionActiva?.nombre) ? sesionActiva.nombre.split(' ')[0] : '';
  const { emoji, texto } = _saludoHora();
  const fechaTxt = new Date().toLocaleDateString('es-CL', { day:'numeric', month:'long', year:'numeric' });

  const criticas    = alertas.filter(a => a.severidad === 'critico').length;
  const importantes = alertas.filter(a => a.severidad === 'importante').length;
  const preventivas = alertas.filter(a => a.severidad === 'preventivo').length;

  if(!alertas.length){
    cont.innerHTML = `
      <div style="font-size:34px;text-align:center;margin-bottom:8px;">${emoji}</div>
      <div style="font-size:19px;font-weight:700;text-align:center;margin-bottom:6px;">${texto}${nombre?', '+nombre:''}.</div>
      <div style="font-size:15px;color:var(--texto2);text-align:center;margin-bottom:22px;line-height:1.5;">
        Hoy, ${fechaTxt}, no se detectaron alertas pendientes.<br>Todo está al día.
      </div>
      <button class="btn btn-primary" style="width:100%;justify-content:center;" onclick="cerrarBienvenidaAlertas()">Continuar</button>`;
  } else {
    cont.innerHTML = `
      <div style="font-size:34px;text-align:center;margin-bottom:8px;">${emoji}</div>
      <div style="font-size:19px;font-weight:700;text-align:center;margin-bottom:6px;">${texto}${nombre?', '+nombre:''}.</div>
      <div style="font-size:15px;color:var(--texto2);text-align:center;margin-bottom:16px;">
        Hoy, ${fechaTxt}, el sistema detectó lo siguiente:
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:22px;">
        ${criticas ? `<div class="resumen-sev critico"><span>🔴 Críticas</span><strong>${criticas}</strong></div>` : ''}
        ${importantes ? `<div class="resumen-sev importante"><span>🟠 Importantes nuevas</span><strong>${importantes}</strong></div>` : ''}
        ${preventivas ? `<div class="resumen-sev preventivo"><span>🟡 Preventivas nuevas</span><strong>${preventivas}</strong></div>` : ''}
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-secondary" style="flex:1;justify-content:center;" onclick="cerrarBienvenidaAlertas()">Más tarde</button>
        <button class="btn btn-primary" style="flex:1;justify-content:center;" onclick="cerrarBienvenidaAlertas();irA('alertas');">Revisar Alertas</button>
      </div>`;
  }

  modal.style.display = 'flex';
}

function cerrarBienvenidaAlertas(){
  const modal = document.getElementById('modal-bienvenida-alertas');
  if(modal) modal.style.display = 'none';
}

/* ════════════════════════════════════════════════════════
   PÁGINA DE ALERTAS
   ════════════════════════════════════════════════════════ */
function initAlertas(){
  _cargarAlertasLeidas();
  _filtroAlertaActivo = 'todas';
  renderAlertas();
}

function filtrarAlertas(filtro){
  _filtroAlertaActivo = filtro;
  ['todas','criticas','importantes','preventivas','leidas'].forEach(f => {
    const btn = document.getElementById('btn-al-'+f);
    if(btn) btn.className = (f === filtro) ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  });
  renderAlertas();
}

function renderAlertas(){
  const alertas = actualizarBadgeAlertas();
  _ultimasAlertas = alertas;

  const setKPI = (id,v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
  setKPI('al-kpi-criticas', alertas.filter(a=>a.severidad==='critico' && !a.leida).length);
  setKPI('al-kpi-importantes', alertas.filter(a=>a.severidad==='importante' && !a.leida).length);
  setKPI('al-kpi-preventivas', alertas.filter(a=>a.severidad==='preventivo' && !a.leida).length);
  setKPI('al-kpi-total', alertas.filter(a=>!a.leida).length);

  let lista;
  if(_filtroAlertaActivo === 'criticas')        lista = alertas.filter(a => a.severidad==='critico' && !a.leida);
  else if(_filtroAlertaActivo === 'importantes')lista = alertas.filter(a => a.severidad==='importante' && !a.leida);
  else if(_filtroAlertaActivo === 'preventivas') lista = alertas.filter(a => a.severidad==='preventivo' && !a.leida);
  else if(_filtroAlertaActivo === 'leidas')      lista = alertas.filter(a => a.leida);
  else                                           lista = alertas.filter(a => !a.leida);

  const cont = document.getElementById('lista-alertas');
  if(!cont) return;

  if(!lista.length){
    cont.innerHTML = `<div class="card" style="text-align:center;padding:40px;color:var(--texto3);">
      ${_filtroAlertaActivo === 'leidas' ? 'Sin alertas marcadas como leídas' : '✅ Sin alertas pendientes en esta categoría'}
    </div>`;
    return;
  }

  const iconos  = { critico:'🔴', importante:'🟠', preventivo:'🟡' };

  cont.innerHTML = lista.map(a => `
    <div class="card alerta-item ${a.severidad}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
        <div style="flex:1;min-width:220px;">
          <div class="alerta-modulo">
            ${iconos[a.severidad]} ${a.modulo}
          </div>
          <div class="alerta-titulo">${a.titulo}</div>
          <div class="alerta-detalle">${a.detalle}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          ${Array.isArray(a.accion)
            ? a.accion.map((b, i) => `<button class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick='_ejecutarAccionAlerta("${a.id}", ${i})'><i class="ti ${b.icono || 'ti-arrow-right'}"></i> ${b.texto}</button>`).join('')
            : `<button class="btn btn-primary btn-sm" onclick='_ejecutarAccionAlerta("${a.id}")'><i class="ti ti-arrow-right"></i> Revisar</button>`}
          ${a.fija ? '<span style="font-size:12.5px;color:var(--texto3);align-self:center;">Se quita sola al resolverla</span>' : a.leida
            ? `<button class="btn btn-secondary btn-sm" onclick="marcarAlertaNoLeida('${a.id}')">Marcar como no leído</button>`
            : `<button class="btn btn-secondary btn-sm" onclick="marcarAlertaLeida('${a.id}')">Marcar como leído</button>`}
        </div>
      </div>
    </div>`).join('');
}

function _ejecutarAccionAlerta(id, i){
  const a = _ultimasAlertas.find(x => x.id === id);
  if(!a) return;
  if(Array.isArray(a.accion)){ const b = a.accion[i || 0]; if(b && typeof b.fn === 'function') b.fn(); }
  else if(typeof a.accion === 'function') a.accion();
}

function marcarAlertaLeida(id){
  if(!_alertasLeidas.includes(id)) _alertasLeidas.push(id);
  _guardarAlertasLeidas();
  renderAlertas();
}

function marcarAlertaNoLeida(id){
  _alertasLeidas = _alertasLeidas.filter(x => x !== id);
  _guardarAlertasLeidas();
  renderAlertas();
}
