/* ════════════════════════════════════════════════════════
   VARIABLES.JS — Construcción de variables de remuneración
   Base legal: Art. 44, 55 CT · Dictamen DT 5308/230
   Divisor siempre 30 (mes comercial) independiente del mes
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

const DIVISOR_MES = 30; // Art. 44 CT + Dictamen DT 5308/230 — FIJO, no cambia

/* ════════════════════════════════════════════════════════
   FUNCIÓN PRINCIPAL — construye las variables de un
   trabajador para un período determinado
   Retorna objeto listo para calculo.js
   ════════════════════════════════════════════════════════ */
function construirVariablesRemuneracion(rut, periodo){
  const t = trabajadores.find(x => x.rut === rut);
  if(!t) return { error: `Trabajador ${rut} no encontrado` };

  // ── 1. Contrato vigente ──────────────────────────────
  const contrato = _getContratoVigente(rut, periodo);
  if(!contrato) return { error: `Sin contrato vigente para ${rut} en período ${periodo}` };

  // ── 2. Sueldo base — contrato o último anexo de remuneración ──
  const sueldoInfo = _getSueldoBase(rut, periodo);
  if(!sueldoInfo) return { error: `Sin sueldo base definido para ${rut}` };

  // ✅ H7 — sueldo del mes prorrateado si hay un anexo a mitad de mes
  const sueldo_base = sueldoInfo.monto_mes ?? sueldoInfo.monto;
  const sueldo_fuente = sueldoInfo.fuente;
  const sueldo_tramos = sueldoInfo.tramos || null;

  if(sueldo_base <= 0) return { error: `Sueldo base inválido para ${rut} — revisa el contrato o anexo` };

  // ── 2. Tipo de contrato → tasa AFC ──────────────────
  const tipo_contrato = _normalizarTipoContrato(contrato.tipo_contrato || contrato.tipo);
  const antiguedad_anios = _calcularAntiguedad(contrato.fecha_inicio || t.fecha_ingreso, periodo);

  const [anio_p, mes_p] = periodo.split('-').map(Number);

  // ── 3. Valor día (Art. 44 CT + Dictamen DT 5308/230) ─
  const valor_dia = Math.round(sueldo_base / DIVISOR_MES);

  // ── 4. Días trabajados y ausencias desde Asistencia ──
  const asistencia = _leerAsistenciaMes(rut, periodo);
  const dias_sin_clasificar = asistencia.dias_sin_clasificar || 0;

  // ── 5. Novedades del período desde Gestión Laboral ───
  const novedades_periodo = getNovedadesPorRut(rut, periodo);

  // Clasificar ausencias por tipo
  const dias_licencia_cal        = _contarDiasNovedad(novedades_periodo, 'licencia_medica'); // días corridos dentro del mes
  const dias_permiso_con_goce    = _contarDiasNovedad(novedades_periodo, 'permiso_goce');
  const dias_permiso_sin_goce    = _contarDiasNovedad(novedades_periodo, 'permiso_sin_goce');
  const dias_ausencia_injust     = _contarDiasNovedad(novedades_periodo, 'ausencia_injustificada');
  const dias_vacaciones          = _contarDiasNovedad(novedades_periodo, 'vacaciones');
  // ✅ Paso 4 (A3) — registros antiguos "Otro": se descuentan como día sin
  // clasificar (en días de su jornada) hasta que se reclasifiquen.
  const dias_otro_reclasificar   = _contarDiasNovedad(novedades_periodo, 'otro');

  // ✅ H2 (auditoría Liquidaciones, 04-10-2026) — la licencia médica SÍ
  // descuenta del sueldo. Durante la licencia el contrato se suspende: el
  // empleador no remunera esos días (doctrina DT, basada en el Art. 7 CT)
  // y el trabajador recibe el subsidio (SIL) de Fonasa/COMPIN/Isapre.
  // Antes se pagaba el sueldo completo + subsidio, y además la base AFP
  // incluía esos días mientras la RIMA los volvía a cotizar (SIS doble).
  // Mes comercial de 30 días (Art. 44 CT): si la licencia cubre TODO el
  // mes calendario (28, 29, 30 o 31 días) cuenta como 30 → sueldo $0.
  const diasMesCal = new Date(anio_p, mes_p, 0).getDate();
  const dias_licencia_medica = dias_licencia_cal >= diasMesCal ? DIVISOR_MES : Math.min(dias_licencia_cal, DIVISOR_MES);

  // Días que descuentan del sueldo base: sin goce + injustificadas + sin
  // clasificar + licencia médica. Vacaciones NO descuentan — se pagan con
  // remuneración íntegra (Art. 71 CT). Permiso con goce NO descuenta —
  // es de cargo del empleador. Los "sin clasificar" (sin marca de
  // Asistencia y sin novedad) se tratan igual que una falta
  // injustificada por defecto — ver _leerAsistenciaMes() más abajo.
  // Tope: nunca más de 30 días (mes comercial).
  // ✅ H3 (auditoría Finiquitos, 29-10-2026) — días del mes fuera del
  // contrato (ingreso o término a mitad de mes). Antes se pagaba el mes
  // completo: ingreso 17-08 → $600.000 en vez de $300.000. Base de 30
  // días (Art. 44 CT), convención acordada con el usuario: ver
  // _diasContratoEnMes. Los días fuera del contrato se descuentan
  // primero; así "días trabajados" (30 − días a descontar) queda bien en
  // la liquidación, el Libro y PreviRed sin tocarlos.
  const dias_contrato_mes   = _diasContratoEnMes(contrato, periodo);
  const dias_fuera_contrato = DIVISOR_MES - dias_contrato_mes;
  const dias_ausencia     = Math.min(dias_contrato_mes, dias_permiso_sin_goce + dias_ausencia_injust + dias_sin_clasificar + dias_otro_reclasificar);
  const dias_a_descontar  = Math.min(DIVISOR_MES, dias_fuera_contrato + dias_ausencia + dias_licencia_medica);
  // Días de licencia que efectivamente entran al descuento (si ausencias
  // + licencia superan 30, la licencia se recorta para no pasar el tope).
  const dias_licencia_descontados = dias_a_descontar - dias_ausencia - dias_fuera_contrato;

  // ── 6. Sueldo proporcional ───────────────────────────
  // Mes completo descontado → $0 exacto (sin residuo por redondeo del
  // valor día). Si no, sueldo − días × valor día. Se separa en dos
  // líneas visibles en la liquidación: ausencias y licencia médica.
  const sueldo_por_dias = dias_a_descontar >= DIVISOR_MES
    ? 0
    : Math.max(0, sueldo_base - dias_a_descontar * valor_dia);
  // ✅ dic 2026 — permiso por horas SIN goce: se descuentan esas horas al
  // valor de la hora ordinaria (sueldo ÷ 30 × 28 ÷ (4 × jornada semanal)).
  const horas_permiso_sin_goce = novedades_periodo
    .filter(n => n.tipo === 'permiso_horas' && n.goce === false)
    .reduce((s, n) => s + (parseFloat(n.horas) || 0), 0);
  const hsSem = parseFloat(contrato?.horas_semanales) || 42;
  const valor_hora_ordinaria = sueldo_base / DIVISOR_MES * 28 / (4 * hsSem);
  const descuento_permiso_horas = Math.min(sueldo_por_dias, Math.round(horas_permiso_sin_goce * valor_hora_ordinaria));
  const sueldo_proporcional = sueldo_por_dias - descuento_permiso_horas;
  const descuento_fuera_contrato = Math.min(sueldo_base, dias_fuera_contrato * valor_dia);
  const descuento_ausencias = Math.min(sueldo_base - descuento_fuera_contrato, dias_ausencia * valor_dia);
  const descuento_licencia  = (sueldo_base - sueldo_por_dias) - descuento_fuera_contrato - descuento_ausencias;

  // ── 7. Haberes variables desde Gestión Laboral ───────
  const haberes_raw = getHaberesPorRut(rut, periodo);
  const haberes_clasificados = _clasificarHaberes(haberes_raw);

  // ── 8. Horas extra (Art. 32 CT — recargo 50% o 100%) ─
  const jornada_raw    = getJornadaEspecialPorRut(rut, periodo);
  const horas_extra    = _calcularHorasExtra(jornada_raw, sueldo_base, contrato, periodo, rut);

  // ── 8b. Gratificación legal (opcional) ───────────────
  // ✅ Auditoría Remuneraciones (19-11-2026) — solo si el contrato la
  // pacta como "Art. 50 mensual" (decisión del usuario: la mayoría de
  // los contratistas no la paga; no va por defecto). Art. 50 CT: 25% de
  // lo devengado en el mes (sueldo + bonos imponibles + horas extra),
  // con tope de 4,75 ingresos mínimos mensuales al año → tope mensual
  // 4,75 × IMM ÷ 12, proporcional a los días pagados del mes.
  let gratificacion = 0, gratificacion_tope = 0;
  if(contrato.gratificacion === 'art50'){
    const indG = getIndicadoresPorPeriodo(periodo);
    const imm = indG?.renta_minima || indG?.imm || 0;
    const baseG = sueldo_proporcional
      + haberes_clasificados.imponibles.reduce((s,h) => s + (parseFloat(h.monto)||0), 0)
      + horas_extra.total_imponible;
    const diasPag = Math.max(0, DIVISOR_MES - dias_a_descontar);
    gratificacion_tope = Math.round(4.75 * imm / 12 * diasPag / DIVISOR_MES);
    gratificacion = Math.round(Math.min(baseG * 0.25, gratificacion_tope || Infinity));
    if(!imm) gratificacion = Math.round(baseG * 0.25);
  }
  // ✅ dic 2026 — gratificación proporcional al término (Art. 52 CT),
  // solo si el finiquito la marca ("Pagar gratificación proporcional") y
  // el contrato no la pagaba mensual. Es remuneración imponible: se paga
  // en la liquidación del mes de término (cotiza y va a PreviRed y al
  // Libro), como el sueldo de esos días.
  let gratificacion_art52 = false;
  if(contrato.gratificacion !== 'art50' && _finiquitoPagaGratificacion(rut, periodo)){
    const indG = getIndicadoresPorPeriodo(periodo);
    const imm = indG?.renta_minima || indG?.imm || 0;
    const baseMes = sueldo_proporcional
      + haberes_clasificados.imponibles.reduce((s,h) => s + (parseFloat(h.monto)||0), 0)
      + horas_extra.total_imponible;
    const g = _gratificacionProporcionalArt52(rut, periodo, contrato, baseMes, dias_contrato_mes, imm);
    gratificacion = g.monto; gratificacion_tope = g.tope; gratificacion_art52 = true;
  }

  // ── 9. Totales ───────────────────────────────────────
  const total_imponible = _calcularTotalImponible(
    sueldo_proporcional,
    haberes_clasificados.imponibles,
    horas_extra.total_imponible
  ) + gratificacion;
  // ── 9b. Asignación familiar (DFL 150, art. 12) ───────
  // Monto del tramo × cargas (las de invalidez cuentan doble). Mes de 30
  // días: completa con 25 o más días pagados; si no, proporcional a los
  // días pagados. No imponible; la empresa la recupera en PreviRed.
  const af = _asignacionFamiliar(t, periodo, Math.max(0, DIVISOR_MES - dias_a_descontar));
  const total_no_imponible = haberes_clasificados.no_imponibles_total + af.monto;
  const total_haberes = total_imponible + total_no_imponible;

  // ── 10. Ajustes de meses cerrados ("Corrección de emergencia") ──
  // No cotizan (no son remuneración imponible nueva, son la corrección
  // de un cálculo ya cerrado) — se aplican directo al líquido final,
  // como una línea aparte y visible, sin mezclarse en el cálculo
  // normal de haberes/descuentos legales.
  const ajustesPeriodo = (typeof ajustes !== 'undefined' ? ajustes : [])
    .filter(a => a.trabajador_rut === rut && a.periodo_aplicado === periodo);
  const total_ajustes = ajustesPeriodo.reduce((s,a) => s + (parseFloat(a.monto)||0), 0);

  return {
    // Identificación
    rut,
    nombre:          t.nombre,
    periodo,
    afp:             (t.afiliacion_afp || '').toLowerCase(),
    // Isapre: si la ficha dice "Isapre" genérica, se usa el nombre completado en Previred
    sistema_salud:   (t.sistema_salud === 'Isapre' && t.isapre_nombre) ? t.isapre_nombre : (t.sistema_salud || 'Fonasa'),
    plan_isapre_uf:  String(t.sistema_salud || '').toLowerCase().includes('isapre') ? (parseFloat(t.plan_isapre_uf) || 0) : 0,
    // ✅ dic 2026 — Isapre según la ficha (antes se deducía del nombre: si
    // decía solo "Colmena", no se cobraba el adicional del plan)
    es_isapre:       /isapre/i.test(String(t.sistema_salud || '')) || /isapre/i.test(String(t.isapre_nombre || '')),
    pensionado_invalidez_parcial: !!t.pensionado_invalidez_parcial,

    // Contrato
    tipo_contrato,
    empresa_propia_id: contrato.empresa_propia_id || t.empresa_propia_id || '', // ✅ L1 — para la tasa de Mutual
    antiguedad_anios,
    fecha_inicio_contrato: contrato.fecha_inicio || t.fecha_ingreso,
    horas_semanales_contrato: parseFloat(contrato.horas_semanales) || null, // lo que dice el papel
    horas_semanales: _jornadaEfectiva(contrato.horas_semanales, periodo),   // con la que se calcula (tope legal del período)
    jornada_maxima_legal: _jornadaMaximaLegal(periodo),

    // Sueldo base
    sueldo_base,
    sueldo_fuente,         // 'Contrato' o 'Anexo cambio remuneración...'
    valor_dia,             // sueldo_base / 30
    sueldo_tramos,         // ✅ H7 — tramos del mes si hubo anexo de sueldo a mitad de mes
    gratificacion,         // ✅ Art. 50 mensual (opcional) o Art. 52 al término
    gratificacion_art52,
    gratificacion_tope,

    // Asistencia
    dias_trabajados:        asistencia.dias_trabajados,
    dias_sin_clasificar,     // ✅ nuevo — sin marca de Asistencia y sin novedad (se descuenta por defecto)
    fechas_sin_clasificar:  asistencia.fechas_sin_clasificar || [],
    dias_licencia_medica,           // días de licencia del mes (tope 30, mes completo = 30)
    dias_licencia_calendario: dias_licencia_cal,
    dias_licencia_descontados,
    dias_ausencia,                  // sin goce + injustificadas + sin clasificar (tope 30)
    dias_permiso_con_goce,
    dias_permiso_sin_goce,
    dias_ausencia_injust,
    dias_vacaciones,
    dias_otro_reclasificar,
    dias_a_descontar,
    dias_contrato_mes,              // ✅ H3 — días del mes con contrato (base 30)
    dias_fuera_contrato,

    // Sueldo proporcional
    descuento_fuera_contrato,       // ✅ H3 — días antes del ingreso / después del término
    descuento_ausencias,   // solo ausencias (sin goce / injustificadas / sin clasificar)
    descuento_licencia,    // ✅ H2 — días de licencia médica
    sueldo_proporcional,   // base real para cotizaciones
    horas_permiso_sin_goce,       // ✅ dic 2026 — permiso por horas sin goce
    descuento_permiso_horas,

    // Haberes variables
    haberes_imponibles:     haberes_clasificados.imponibles,
    haberes_no_imponibles:  haberes_clasificados.no_imponibles,
    total_haberes_imponibles:    haberes_clasificados.imponibles_total,
    total_haberes_no_imponibles: haberes_clasificados.no_imponibles_total,

    // Horas extra
    horas_extra:            horas_extra.detalle,
    total_horas_extra_imponible: horas_extra.total_imponible,

    // Asignación familiar (dic 2026)
    asignacion_familiar:    af.monto,
    asignacion_familiar_detalle: af,

    // Totales para calculo.js
    total_imponible,       // base AFP + salud + AFC + SIS
    total_no_imponible,    // colación + movilización (no cotizan)
    total_haberes,         // total bruto antes de descuentos legales

    // Ajustes de meses cerrados (Corrección de emergencia)
    total_ajustes,
    detalle_ajustes: ajustesPeriodo,
  };
}

/* ════════════════════════════════════════════════════════
   FUNCIONES AUXILIARES
   ════════════════════════════════════════════════════════ */

/* ── Sueldo base: contrato vigente + último anexo cambio_remuneracion ── */
/* ✅ H7 (auditoría Remuneraciones, 19-11-2026) — Anexos de cambio de
   remuneración del CONTRATO VIGENTE (vigencia desde su inicio; antes un
   anexo de un contrato anterior seguía mandando sobre el contrato
   nuevo), por RUT o por ID del trabajador, ordenados por fecha. */
/* ✅ dic 2026 — ¿El finiquito de este mes paga gratificación
   proporcional? (o la vista previa del finiquito la está calculando) */
let _finGratVistaPrevia = null; // { rut, periodo } mientras se calcula la vista previa
function _finiquitoPagaGratificacion(rut, periodo){
  if(_finGratVistaPrevia && _finGratVistaPrevia.rut === rut && _finGratVistaPrevia.periodo === periodo) return true;
  const lista = (typeof finiquitos_guardados !== 'undefined' && finiquitos_guardados.length) ? finiquitos_guardados
    : (typeof Datos !== 'undefined' ? (Datos.leer('agro_finiquitos', null) || []) : []);
  return lista.some(f => f.rut === rut && f.pagar_gratificacion && (f.fecha_termino || '').slice(0,7) === periodo);
}

/* Art. 52 CT — 25% de lo devengado en el año (desde el 1 de enero o el
   inicio del contrato hasta el término), con tope de 4,75 IMM ÷ 12 por
   mes trabajado (meses de 30 días con contrato). Toma las liquidaciones
   guardadas de los meses anteriores del mismo contrato y año. */
function _gratificacionProporcionalArt52(rut, periodo, contrato, baseMes, diasContratoMes, imm){
  const anio = periodo.slice(0,4);
  const desde = (contrato?.fecha_inicio || '').slice(0,7);
  const ant = (typeof liquidaciones_guardadas !== 'undefined' ? liquidaciones_guardadas : [])
    .filter(l => l.rut === rut && l.periodo < periodo && l.periodo.slice(0,4) === anio && (!desde || l.periodo >= desde));
  const base = baseMes + ant.reduce((s,l) => s + Math.max(0, (l.total_haberes_imponibles || 0) - (l.gratificacion || 0)), 0);
  const meses = (diasContratoMes + ant.reduce((s,l) => s + (l.dias_contrato_mes ?? DIVISOR_MES), 0)) / DIVISOR_MES;
  const tope = imm ? Math.round(4.75 * imm / 12 * meses) : 0;
  const monto = Math.round(tope ? Math.min(base * 0.25, tope) : base * 0.25);
  return { monto, tope, base: Math.round(base), meses: +meses.toFixed(2) };
}

/* ✅ dic 2026 — Días laborables seguidos sin marca de un trabajador,
   contando hacia atrás desde `hasta` (por defecto, el último día en que
   alguien marcó, hasta ayer). Los días en que nadie marcó, los feriados
   y los días que no le tocaban no cuentan ni cortan la racha; una marca
   suya o una ausencia justificada (vacaciones, licencia, permiso) la
   cortan. Una ausencia injustificada registrada sí cuenta. Devuelve
   { dias, desde, hasta, ultima_marca }. */
function _diasSeguidosSinMarca(rut, hasta, cache = {}){ // `cache`: compartir entre trabajadores de una misma pantalla
  const leer = f => { try{ return Datos.leer('asistencia_' + f, []) || []; }catch{ return []; } };
  const marcasDe = f => (cache[f] ??= leer(f));
  const anterior = f => { const d = new Date(Date.UTC(+f.slice(0,4), +f.slice(5,7)-1, +f.slice(8,10) - 1)); return d.toISOString().slice(0,10); };
  const hoy = (typeof hoyISO === 'function') ? hoyISO() : new Date().toISOString().slice(0,10);
  let f = hasta || anterior(hoy);
  if(!hasta){ for(let i = 0; i < 20 && !marcasDe(f).length; i++) f = anterior(f); }
  const c = _getContratoVigente(rut, f.slice(0,7)) || _getContratoVigente(rut, anterior(f.slice(0,7) + '-01').slice(0,7));
  const ini = (c?.fecha_inicio || '').slice(0,10), ter = (c?.fecha_termino || '').slice(0,10);
  if(ter && ter < f) f = ter;
  const nov = (typeof novedades !== 'undefined' ? novedades : []).filter(n => n.trabajador_rut === rut && n.aprobado !== false);
  let dias = 0, desde = '', hastaR = '';
  for(let i = 0; i < 70 && (!ini || f >= ini); i++, f = anterior(f)){
    const m = marcasDe(f);
    if(m.some(x => x.rut === rut)) return { dias, desde, hasta: hastaR, ultima_marca: f };
    if(!m.length) continue;
    if(typeof esFeriado === 'function' && esFeriado(f)) continue;
    if(!_esDiaLaboral(rut, f)) continue;
    const n = nov.find(n => n.fecha_inicio && f >= n.fecha_inicio && f <= (n.fecha_fin || n.fecha_inicio));
    if(n && n.tipo !== 'ausencia_injustificada') return { dias, desde, hasta: hastaR, ultima_marca: '' };
    dias++; desde = f; if(!hastaR) hastaR = f;
  }
  return { dias, desde, hasta: hastaR, ultima_marca: '' };
}

function _anexosSueldo(rut, contrato){
  const tid = trabajadores.find(t => t.rut === rut)?.id;
  const ini = (contrato?.fecha_inicio || '').slice(0,10);
  return (anexos || [])
    .filter(a => (a.trabajador_rut === rut || (tid && a.trabajador_id === tid)) &&
                 a.tipo === 'cambio_remuneracion' && a.nuevo_sueldo > 0 && a.fecha_vigencia &&
                 (!ini || a.fecha_vigencia.slice(0,10) >= ini))
    .sort((a,b) => a.fecha_vigencia.localeCompare(b.fecha_vigencia));
}

/* ✅ dic 2026 — Sueldo mínimo legal del período para un contrato:
   ingreso mínimo de Indicadores del mes (o el último cargado antes),
   según la edad, proporcional a la jornada pactada. null si no hay dato. */
function _minimoLegalContrato(rut, contrato, periodo){
  let ind = typeof getIndicadoresPorPeriodo === 'function' ? getIndicadoresPorPeriodo(periodo) : null;
  if(!ind || !ind.renta_minima){
    const lista = (typeof indicadores !== 'undefined' && Array.isArray(indicadores) && indicadores.length) ? indicadores : (Datos.leer('agro_indicadores', []) || []);
    ind = [...lista].filter(i => i.periodo <= periodo && i.renta_minima).sort((a, b) => b.periodo.localeCompare(a.periodo))[0] || null;
  }
  if(!ind) return null;
  const t = (trabajadores || []).find(x => x.rut === rut);
  const edad = typeof _edadEnPeriodo === 'function' ? _edadEnPeriodo(t?.fecha_nacimiento, periodo) : null;
  const base = (edad !== null && (edad < 18 || edad >= 65) && ind.renta_menor18) ? ind.renta_menor18 : ind.renta_minima;
  const ref = _jornadaMaximaLegal(periodo);
  const hs = parseFloat(contrato?.horas_semanales) || ref;
  return Math.round(base * Math.min(hs, ref) / ref);
}
/* Sueldo del contrato para el período: el mínimo vigente si es "sueldo
   mínimo legal"; si no, el pactado (y nunca bajo el mínimo, Art. 44). */
function _sueldoContratoPeriodo(rut, contrato, periodo){
  const pactado = parseFloat(contrato?.sueldo_monto) || 0;
  if(contrato?.tipo_remuneracion === 'diaria') return { monto: pactado, ajustado: false };
  const min = _minimoLegalContrato(rut, contrato, periodo);
  if(contrato?.sueldo_minimo_legal && min) return { monto: min, ajustado: false, minimo: true };
  if(min && pactado > 0 && pactado < min) return { monto: min, ajustado: true };
  return { monto: pactado, ajustado: false };
}

/* Sueldo vigente en una fecha (contrato o último anexo vigente a esa fecha). */
function _sueldoEnFecha(rut, fecha){
  const contrato = _getContratoVigente(rut, fecha.slice(0,7));
  if(!contrato) return null;
  const an = _anexosSueldo(rut, contrato).filter(a => a.fecha_vigencia.slice(0,10) <= fecha.slice(0,10)).pop();
  return an ? +an.nuevo_sueldo : _sueldoContratoPeriodo(rut, contrato, fecha.slice(0,7)).monto;
}

/* Sueldo base del período.
   · monto: sueldo vigente el día 1 del mes (como antes; lo usan otros
     módulos como referencia).
   · monto_mes: ✅ H7 — sueldo del mes PRORRATEADO cuando un anexo entra
     a regir a mitad de mes (base 30): días antes del anexo con el sueldo
     anterior (máx. 29) y el resto con el nuevo. Ej.: anexo a $900.000
     desde el 15-09 con sueldo $600.000 → 14 × $20.000 + 16 × $30.000 =
     $760.000 (antes $600.000).
   · tramos: detalle para la liquidación. */
function _getSueldoBase(rut, periodo){
  const contrato = _getContratoVigente(rut, periodo);
  if(!contrato) return null;

  const sc = _sueldoContratoPeriodo(rut, contrato, periodo);
  const sueldoContrato = sc.monto;
  const primero = `${periodo}-01`;
  const lista = _anexosSueldo(rut, contrato);
  const previos = lista.filter(a => a.fecha_vigencia.slice(0,10) <= primero);
  const anexoRem = previos[previos.length - 1];
  const montoDia1 = anexoRem ? +anexoRem.nuevo_sueldo : sueldoContrato;
  const fuente = anexoRem
    ? `Anexo cambio remuneración vigente desde ${fmtFecha(anexoRem.fecha_vigencia.slice(0,10))}`
    : (sc.minimo ? 'Contrato de trabajo (sueldo mínimo legal del mes)' : sc.ajustado ? 'Contrato de trabajo (ajustado al ingreso mínimo vigente, Art. 44)' : 'Contrato de trabajo');

  // Anexos que entran a regir DENTRO del mes (después del día 1)
  const enMes = lista.filter(a => a.fecha_vigencia.slice(0,7) === periodo && a.fecha_vigencia.slice(0,10) > primero);
  if(!enMes.length) return { monto: montoDia1, monto_mes: montoDia1, fuente, tramos: null };

  const tramos = [];
  let desdeDia = 1, monto = montoDia1;
  enMes.forEach(a => {
    const dia = +a.fecha_vigencia.slice(8,10);
    tramos.push({ desde: desdeDia, hasta: dia - 1, monto });
    desdeDia = dia; monto = +a.nuevo_sueldo;
  });
  tramos.push({ desde: desdeDia, hasta: null, monto });
  // Días en base 30: cada tramo cuenta sus días reales, salvo el último,
  // que completa 30 (un mes de 31 o de 28 días también suma 30).
  let usados = 0;
  tramos.forEach((t, i) => {
    t.dias = i < tramos.length - 1 ? Math.min(t.hasta - t.desde + 1, 29 - usados) : DIVISOR_MES - usados;
    t.dias = Math.max(0, t.dias); usados += t.dias;
  });
  const monto_mes = Math.round(tramos.reduce((s, t) => s + t.monto * t.dias / DIVISOR_MES, 0));
  const ult = enMes[enMes.length - 1];
  return {
    monto: montoDia1, monto_mes, tramos,
    fuente: `Anexo cambio remuneración desde ${fmtFecha(ult.fecha_vigencia.slice(0,10))} (mes prorrateado)`,
  };
}

/* ✅ H3 — Días del mes cubiertos por el contrato, en base 30 (Art. 44 CT).
   Convención acordada con el usuario (29-10-2026, igual que Buk):
   · Mes completo → 30 (también febrero).
   · Ingreso a mitad de mes → desde el ingreso hasta fin de mes, máx. 30
     (17-08 → 15; 17-02 → 12; 02-08 → 30).
   · Término a mitad de mes → desde el día 1 hasta el término (10-09 → 10).
     Término el último día del mes → 30 (31-08 → 30; 28-02 → 30).
   · Ingreso y término el mismo mes → días entre ambas fechas (24 al 28 → 5).
   · Contrato que no toca el mes → 0.
   Comparación de fechas como texto ISO (sin zona horaria). */
function _diasContratoEnMes(contrato, periodo){
  if(!contrato) return DIVISOR_MES;
  const [a, m] = periodo.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const primero = `${periodo}-01`;
  const ultimo  = `${periodo}-${String(ultimoDia).padStart(2,'0')}`;
  const ini = (contrato.fecha_inicio  || '').slice(0,10);
  const ter = (contrato.fecha_termino || '').slice(0,10);
  const desde = ini && ini > primero ? ini : primero;
  const hasta = ter && ter < ultimo  ? ter : ultimo;
  if(hasta < desde) return 0;
  const dDesde = +desde.slice(8,10), dHasta = +hasta.slice(8,10);
  if(desde === primero && hasta === ultimo) return DIVISOR_MES;
  if(desde === primero) return Math.min(DIVISOR_MES, dHasta);
  if(hasta === ultimo)  return Math.min(DIVISOR_MES, ultimoDia - dDesde + 1);
  return Math.min(DIVISOR_MES, dHasta - dDesde + 1);
}

/* ✅ H6 — Trabajadores a liquidar en un período: los activos (como
   antes) más los ya finiquitados (inactivos) cuyo contrato tuvo días en
   ese mes. Antes, al ratificar el finiquito el trabajador quedaba fuera
   y su último mes no tenía liquidación (ni PreviRed ni Libro). */
function _trabajadoresDelPeriodo(empresaId, periodo){
  return trabajadores.filter(t => {
    if(empresaId && t.empresa_propia_id !== empresaId) return false;
    // ✅ dic 2026 — un activo cuenta solo si tuvo contrato con días en ese
    // mes (antes contaba en cualquier mes: quien ingresó el 27-12 aparecía
    // en noviembre "sin liquidación" y bloqueaba el cierre).
    if(t.estado === 'activo'){
      const cs = (contratos || []).filter(c => c.trabajador_rut === t.rut || (c.trabajador_id && c.trabajador_id === t.id));
      if(!cs.length) return !t.fecha_ingreso || t.fecha_ingreso.slice(0, 7) <= periodo;
      return cs.some(c => _diasContratoEnMes(c, periodo) > 0);
    }
    const c = _getContratoVigente(t.rut, periodo);
    if(!c || !c.fecha_termino) return false;
    return _diasContratoEnMes(c, periodo) > 0;
  });
}

/* ── Contrato vigente para el período ──────────────────── */
function _getContratoVigente(rut, periodo){
  // ✅ Blindado — antes, si tanto el contrato como el trabajador no
  // tenían id (undefined === undefined), la comparación por
  // trabajador_id daba "true" por accidente y mezclaba el contrato de
  // OTRO trabajador. Ahora solo compara por id si el contrato
  // realmente tiene uno.
  const lista = (contratos || []).filter(c =>
    c.trabajador_rut === rut || (c.trabajador_id && c.trabajador_id === trabajadores.find(t=>t.rut===rut)?.id)
  );
  if(!lista.length) return null;

  // Ordenar por fecha de firma descendente → tomar el más reciente vigente
  const ordenados = [...lista].sort((a,b) =>
    new Date(b.fecha_firma||b.fecha_inicio||0) - new Date(a.fecha_firma||a.fecha_inicio||0)
  );

  const [anio, mes] = periodo.split('-').map(Number);
  // ✅ Corregido — antes fechaPeriodo se anclaba a medianoche mientras
  // fechaLocal() (usada abajo para inicio/fin) ancla a mediodía. Ese
  // desfase de 12 horas podía hacer fallar la comparación justo cuando
  // un contrato empezaba el día 1 exacto del período — y como el
  // fallback de más abajo devuelve "el más reciente" en silencio, el
  // error quedaba escondido en vez de notarse. Ahora ambas fechas usan
  // el mismo ancla de mediodía.
  const fechaPeriodo = new Date(anio, mes-1, 1, 12);

  // Buscar contrato cuya fecha de inicio ≤ período y sin término o término ≥ período
  const vigente = ordenados.find(c => {
    const inicio = c.fecha_inicio ? fechaLocal(c.fecha_inicio) : null;
    const fin    = c.fecha_termino ? fechaLocal(c.fecha_termino) : null;
    const inicia = !inicio || inicio <= fechaPeriodo;
    const termina= !fin || fin >= fechaPeriodo;
    return inicia && termina;
  });

  if(vigente) return vigente;

  // ✅ BL-067 — antes, si ningún contrato calzaba con el período (`vigente`
  // vacío), el fallback devolvía sin más "el contrato más reciente" —
  // que es exactamente el peligro que ya reconocía el comentario de
  // arriba. Esto se vuelve un problema real con el reingreso (BL-062):
  // `contratos[]` solo guarda el contrato VIGENTE, así que al iniciar un
  // ciclo nuevo se pisa el ciclo anterior — si después alguien recalcula
  // una liquidación (u otro cálculo) de un período que pertenece a ese
  // ciclo anterior YA FINIQUITADO, el fallback devolvía por error los
  // datos del ciclo nuevo (otro sueldo, otra faena), sin ningún aviso.
  //
  // Blindaje: el fallback "el más reciente" solo tiene sentido si el
  // período pedido es POSTERIOR al inicio de ese contrato (ej. quedó sin
  // fecha_termino y el período cae después, caso normal). Si el período
  // es ANTERIOR al inicio del contrato más reciente, es señal clara de
  // que pertenece a un ciclo anterior ya reemplazado — no hay datos
  // confiables para ese período, así que hay que devolver null (cada
  // llamador ya maneja este caso con su propio mensaje de error) en vez
  // de adivinar con datos de otro ciclo.
  //
  // 🐛 CORRECCIÓN — la primera versión de este blindaje comparaba contra
  // el DÍA exacto de inicio del contrato, no contra el mes. Un contrato
  // que arranca, por ejemplo, el 2 de julio quedaba "después" del 1° de
  // julio (ancla del período) y el sistema decía por error "sin contrato"
  // para julio — el mes correcto del propio contrato. La comparación
  // debe ser por MES: si el contrato empezó en ese mismo mes (cualquier
  // día) o antes, es válido; solo si empezó en un mes POSTERIOR al del
  // período pedido corresponde devolver null.
  const masReciente = ordenados[0];
  if(masReciente.fecha_inicio){
    const inicioMasReciente = fechaLocal(masReciente.fecha_inicio);
    const inicioMesContrato = new Date(inicioMasReciente.getFullYear(), inicioMasReciente.getMonth(), 1, 12);
    if(fechaPeriodo < inicioMesContrato){
      return null;
    }
  }

  return masReciente;
}

/* ✅ Helper compartido (Hallazgo Grande #13) — reemplaza a leer
   t.faena_obra directo (campo eliminado del trabajador). Busca la
   Faena en el Contrato vigente de la persona para el período dado
   (o el mes actual si no se especifica). Usado por anexos.js,
   exportar.js, liquidaciones.js, previred.js y trabajadores.js. */
function _faenaVigente(rut, periodo){
  const p = periodo || (() => {
    const h = new Date();
    return `${h.getFullYear()}-${String(h.getMonth()+1).padStart(2,'0')}`;
  })();
  const cont = typeof _getContratoVigente === 'function' ? _getContratoVigente(rut, p) : null;
  return cont?.nombre_faena || '';
}

/* ── Normalizar tipo de contrato → clave AFC ────────────── */
function _normalizarTipoContrato(tipo){
  if(!tipo) return 'indefinido';
  const t = tipo.toLowerCase();
  if(t.includes('temporada') || t.includes('plazo') || t.includes('fijo')) return 'fijo';
  if(t.includes('indefinido')) return 'indefinido';
  return 'indefinido';
}

/* ── Antigüedad en años (para AFC 11+ años) ─────────────── */
function _calcularAntiguedad(fechaInicio, periodo){
  if(!fechaInicio) return 0;
  const inicio = fechaLocal(fechaInicio);
  const [anio, mes] = periodo.split('-').map(Number);
  const fin = new Date(anio, mes, 0); // último día del mes (constructor numérico, seguro)
  const anios = (fin - inicio) / (1000 * 60 * 60 * 24 * 365.25);
  return Math.max(0, anios);
}

/* ── Leer asistencia del mes desde localStorage ─────────── */
/* ✅ Reactivada — cuenta, para este trabajador+período, los días
   hábiles SIN marcación de asistencia (QR o manual) Y sin ninguna
   novedad que los cubra. Estos días se tratan como falta injustificada
   por defecto (acordado con el usuario, sesión 18-08-2026) — antes, un
   día sin ninguna acción humana se pagaba completo en silencio.
   Mismo resguardo que _leerAusenciasAsistencia (gestion-laboral.js):
   solo cuenta un día si el módulo de Asistencia tuvo actividad real
   ese día (alguien marcó algo, de cualquier trabajador) — así un mes
   futuro, o una empresa que no usa Asistencia, no generan faltas
   fantasma. Los caminos manuales de siempre (marcar asistencia a mano,
   cargar una novedad) resuelven el día exactamente igual que antes —
   esto solo cambia qué pasa cuando NADIE hizo ninguna de las dos cosas. */
/* ✅ Paso 2c (A7 + A2, auditoría Ausencias y Permisos, 06-10-2026)
   ¿Era este un día de trabajo para este trabajador?
     1. Un feriado (calendario de Remuneraciones → Indicadores) nunca es
        día laboral → nunca se cuenta como falta.
     2. Si no, manda la jornada vigente en esa fecha: anexo de Cambio de
        Jornada si existe, si no el contrato (_jornadaVigenteTrabajador).
        Así se distingue quien trabaja de lunes a viernes de quien
        trabaja de lunes a sábado (ambas legales, Art. 28).
     3. Respaldo: si no hay jornada registrada (contratos antiguos sin
        días marcados), lunes a viernes — el criterio que había antes.
   Lo usan la liquidación (_leerAsistenciaMes), Faltas y Permisos
   (_leerAusenciasAsistencia) y el conteo de faltas injustificadas. */
const _NOMBRE_DIA_POR_GETDAY = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];

function _esDiaLaboral(rut, fecha){
  if(typeof esFeriado === 'function' && esFeriado(fecha)) return false;
  const dow = new Date(fecha + 'T12:00:00').getDay();
  const jornada = (typeof _jornadaVigenteTrabajador === 'function') ? _jornadaVigenteTrabajador(rut, fecha) : null;
  const tieneDias = jornada && DIAS_JORNADA.some(d => jornada[d]?.activo);
  if(!tieneDias) return dow !== 0 && dow !== 6;
  return !!jornada[_NOMBRE_DIA_POR_GETDAY[dow]]?.activo;
}

/* Día siguiente en texto ISO, con aritmética UTC pura (no depende de la
   zona horaria del equipo — ver A5). */
function _diaSiguienteISO(f){
  const [y, m, d] = f.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/* Cuántos días laborales del trabajador hay entre dos fechas (inclusive). */
function _diasLaboralesEnRango(rut, desde, hasta){
  let n = 0;
  for(let f = desde; f <= hasta; f = _diaSiguienteISO(f)){
    if(_esDiaLaboral(rut, f)) n++;
  }
  return n;
}

/* ✅ Paso 2d (A1) — días hábiles para el FERIADO ANUAL (vacaciones).
   Regla distinta a la de faltas: el Art. 69 CT dice que, para el
   feriado, el sábado es SIEMPRE inhábil, aunque la jornada del
   trabajador incluya el sábado. Tampoco cuentan domingos ni feriados
   legales (Art. 67: 15 días hábiles). Por eso no depende de la jornada:
   solo de lunes a viernes que no sean feriado. */
function _diasHabilesFeriado(desde, hasta){
  let n = 0;
  for(let f = desde; f <= hasta; f = _diaSiguienteISO(f)){
    const dow = new Date(f + 'T12:00:00').getDay();
    if(dow === 0 || dow === 6) continue;
    if(typeof esFeriado === 'function' && esFeriado(f)) continue;
    n++;
  }
  return n;
}


/* Tipos de novedad que se cuentan solo en días de la jornada (no días
   corridos). Una falta injustificada registrada de viernes a lunes a
   alguien que trabaja de lunes a viernes son 2 faltas, no 4: el sábado y
   el domingo no tenía obligación de trabajar. El permiso sin goce sigue
   la misma regla (criterio del usuario, 06-10-2026: se descuentan solo
   los días que debía trabajar según su contrato, L-V o L-S). La licencia
   médica sigue en días corridos (es un subsidio por días calendario). */
const TIPOS_NOVEDAD_DIAS_LABORALES = ['ausencia_injustificada', 'permiso_sin_goce', 'otro'];

function _leerAsistenciaMes(rut, periodo){
  const [anio, mes] = periodo.split('-').map(Number);
  const diasMes = new Date(anio, mes, 0).getDate();
  const novedadesRut = (typeof getNovedadesPorRut === 'function') ? getNovedadesPorRut(rut, periodo) : [];

  // 🐛 Corregido — no se puede contar como "falta" un día en el que el
  // trabajador todavía no tenía contrato vigente (antes de fecha_inicio)
  // o ya había terminado (después de fecha_termino). Sin este límite, un
  // trabajador contratado a mitad de mes aparecía con "faltas" en los
  // días previos a su propia contratación, solo porque OTRO trabajador
  // de la misma empresa sí marcó asistencia esos días.
  const contrato = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, periodo) : null;
  const primerDiaPeriodo = `${anio}-${String(mes).padStart(2,'0')}-01`;
  const ultimoDiaPeriodo = `${anio}-${String(mes).padStart(2,'0')}-${String(diasMes).padStart(2,'0')}`;
  const inicioContrato = (contrato?.fecha_inicio && contrato.fecha_inicio > primerDiaPeriodo) ? contrato.fecha_inicio : primerDiaPeriodo;
  const finContrato    = (contrato?.fecha_termino && contrato.fecha_termino < ultimoDiaPeriodo) ? contrato.fecha_termino : ultimoDiaPeriodo;

  const cubiertoPorNovedad = (fecha) => novedadesRut.some(n => {
    const ini = n.fecha_inicio, fin = n.fecha_fin || n.fecha_inicio;
    return ini && fecha >= ini && fecha <= fin;
  });

  let dias_sin_clasificar = 0;
  const fechas_sin_clasificar = [];

  for(let d = 1; d <= diasMes; d++){
    const fecha = `${anio}-${String(mes).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    if(fecha < inicioContrato || fecha > finContrato) continue; // fuera del rango real del contrato

    // ✅ Paso 2c — antes: siempre se saltaba sábado y domingo. Ahora se
    // mira la jornada del trabajador y el calendario de feriados.
    if(!_esDiaLaboral(rut, fecha)) continue;

    let data = [];
    try{ data = Datos.leer('asistencia_' + fecha, []); }catch{ data = []; }
    // ✅ 19-12-2026 — "nadie marcó" se mira POR EMPRESA MANDANTE (antes: todas
    // juntas, y una cuadrilla de otra mandante que no usó la app quedaba con
    // faltas). Un día sin ninguna marca de su mandante no se asume falta,
    // salvo que en la Planilla del mes se haya resuelto "Todos faltaron".
    const tMd = (trabajadores || []).find(x => x.rut === rut);
    const mandanteT = (typeof _mandanteTrabEnFecha === 'function' ? _mandanteTrabEnFecha(tMd, fecha) : tMd?.mandante_id) || '';
    const delMandante = (mandanteT && typeof _mandanteDeMarca === 'function')
      ? data.filter(m => _mandanteDeMarca(m) === mandanteT) : data;
    if(!delMandante.length){
      const res = (typeof _resolucionDiaSinMarca === 'function') ? _resolucionDiaSinMarca(mandanteT, fecha) : null;
      if(res !== 'falta') continue; // sin actividad de su mandante ese día — no se asume nada
    }

    const marcacion = data.find(x => x.rut === rut);
    if(marcacion) continue; // sí tiene marca (QR o manual)

    if(cubiertoPorNovedad(fecha)) continue; // ya está clasificado (permiso, licencia, etc.)

    dias_sin_clasificar++;
    fechas_sin_clasificar.push(fecha);
  }

  return { dias_sin_clasificar, fechas_sin_clasificar };
}

/* ── Asignación familiar ───────────────────────────────────
   Tramo y cargas desde la ficha; monto del tramo desde Indicadores
   (sección F). Tramo D o sin cargas → $0. */
function _asignacionFamiliar(t, periodo, diasPagados){
  const simples = parseInt(t?.cargas_simples) || 0, maternales = parseInt(t?.cargas_maternales) || 0, invalidez = parseInt(t?.cargas_invalidez) || 0;
  const tramo = t?.tramo_asig_familiar || '';
  const res = { monto: 0, tramo, simples, maternales, invalidez, monto_por_carga: 0, completa: diasPagados >= 25, dias: diasPagados };
  const causantes = simples + maternales + 2 * invalidez;
  if(!causantes || !tramo || tramo === 'D' || diasPagados <= 0) return res;
  const ind = typeof getIndicadoresPorPeriodo === 'function' ? getIndicadoresPorPeriodo(periodo) : null;
  const dato = (ind?.asignacion_familiar || []).find(a => a.tramo === tramo);
  const porCarga = parseFloat(dato?.monto) || 0;
  res.monto_por_carga = porCarga;
  const mensual = porCarga * causantes;
  res.monto = Math.round(diasPagados >= 25 ? mensual : mensual * diasPagados / 30);
  return res;
}

/* ── Contar días de un tipo de novedad ──────────────────── */
function _contarDiasNovedad(novedades, tipo){
  return novedades
    .filter(n => n.tipo === tipo && n.aprobado)
    .reduce((sum, n) => sum + (parseInt(n.dias) || 1), 0);
}

/* ── Clasificar haberes variables (imponibles vs no) ────── */
// Según Art. 41 CT:
// NO imponibles: colación, movilización, viáticos (asignaciones de gastos)
// IMPONIBLES: bonos de producción, responsabilidad, puntualidad, asistencia
function _clasificarHaberes(haberes){
  const NO_IMPONIBLES = ['colacion','movilizacion','viatico'];

  const imponibles    = [];
  const no_imponibles = [];

  haberes.forEach(h => {
    const esNoImp = NO_IMPONIBLES.some(tipo => h.tipo?.toLowerCase().includes(tipo));
    if(esNoImp){
      no_imponibles.push({ ...h, imponible: false });
    } else {
      imponibles.push({ ...h, imponible: true });
    }
  });

  return {
    imponibles,
    no_imponibles,
    imponibles_total:    imponibles.reduce((s,h)    => s + (parseFloat(h.monto)||0), 0),
    no_imponibles_total: no_imponibles.reduce((s,h) => s + (parseFloat(h.monto)||0), 0),
  };
}

/* ── Calcular horas extra con recargo legal ─────────────── */
/* ✅ H1 (auditoría Liquidaciones, 04-10-2026) — fórmula oficial de la
   Dirección del Trabajo para trabajadores con sueldo mensual (Art. 32 CT;
   Oficio Circular DT N° 4/1987; consulta DT "¿Cómo se calcula el valor de
   la hora extraordinaria...?"):
       hora ordinaria = sueldo ÷ 30 × 28 ÷ (4 × jornada semanal)
   El "× 28" convierte el sueldo a 4 semanas completas (7 días cada una,
   porque el valor día ÷30 ya incluye los días de descanso).
   Antes se usaba (sueldo ÷ 30) ÷ (jornada ÷ 5): suponía semana de 5 días
   y pagaba la hora extra un 28,6% por debajo de lo legal (verificado:
   $600.000 y 45h → $3.333 la hora extra en vez de $4.667).
   Factores de control DT (sueldo × factor = 1 hora extra al 50%):
   45h → 0,0077777 · 44h → 0,0079545 · 42h → 0,0083333.
   Se redondea solo el monto final (no la hora ordinaria) para no
   arrastrar error. Compartida con gestion-laboral.js (_montoHoraExtra),
   así la pantalla de Horas Extras y la liquidación dan siempre lo mismo. */
/* ✅ H1 + H10 (auditoría Liquidaciones, 04-10-2026) — jornada máxima
   legal según la fecha (Ley 21.561, reducción gradual a 40 horas):
     45h hasta el 25-04-2024 · 44h desde el 26-04-2024 ·
     42h desde el 26-04-2026 · 40h desde el 26-04-2028
   Regla acordada con el usuario para el mes del cambio (abril): se usa
   la jornada vigente el DÍA 1 del período (abril 2026 → 44h; mayo 2026
   en adelante → 42h). El paso a 40h en 2028 queda automático.
   Un contrato con más horas que el máximo legal del período (ej. un
   contrato antiguo que dice 45h) rige igual con el máximo legal — la
   reducción opera por ley, aunque el papel no se haya actualizado. */
const JORNADA_LEGAL_TRAMOS = [
  { desde: '2028-04-26', horas: 40 },
  { desde: '2026-04-26', horas: 42 },
  { desde: '2024-04-26', horas: 44 },
  { desde: '0000-01-01', horas: 45 },
];

/* Recibe 'AAAA-MM' (período → se evalúa el día 1) o 'AAAA-MM-DD'.
   Sin argumento: hoy (hora local). Comparación de texto ISO — sin Date,
   sin riesgo de zona horaria. */
function _jornadaMaximaLegal(fechaOPeriodo){
  const f = !fechaOPeriodo ? hoyISO()
    : (fechaOPeriodo.length === 7 ? fechaOPeriodo + '-01' : fechaOPeriodo);
  return JORNADA_LEGAL_TRAMOS.find(t => f >= t.desde).horas;
}

/* ✅ A9 (auditoría Ausencias y Permisos, 06-10-2026) — validación de la
   distribución de la jornada (Art. 28 CT, modificado por Ley 21.561;
   Dictamen DT Ord. 81/02 de 01-02-2024):
     · días por semana: entre 5 y 6 hasta el 25-04-2028; entre 4 y 6
       desde el 26-04-2028 (la opción de 4 días requiere acuerdo).
     · máximo 10 horas ordinarias por día.
     · total semanal: no más que la jornada máxima legal de la fecha
       (_jornadaMaximaLegal: 44/42/40h).
   Devuelve la lista de problemas (vacía = distribución legal). Solo
   AVISA, no bloquea: existen regímenes especiales (jornadas agrícolas
   por temporada, excepciones del Art. 38, sistemas excepcionales
   autorizados por la DT) que el sistema no puede conocer. */
const JORNADA_DIAS_MIN_TRAMOS = [
  { desde: '2028-04-26', min: 4 },
  { desde: '0000-01-01', min: 5 },
];
const JORNADA_DIAS_MAX     = 6;
const JORNADA_MAX_DIARIA_H = 10;

function _validarDistribucionJornada(jornada_dias, colacionMin, fecha){
  const f = fecha || hoyISO();
  const problemas = [];
  const j = jornada_dias || {};
  const activos = DIAS_JORNADA.filter(d => j[d]?.activo);
  if(!activos.length){
    problemas.push('No hay días de trabajo marcados. Para contar faltas, el sistema usará lunes a viernes por defecto.');
    return problemas;
  }
  const min = JORNADA_DIAS_MIN_TRAMOS.find(t => f >= t.desde).min;
  if(activos.length < min || activos.length > JORNADA_DIAS_MAX){
    problemas.push(`La jornada está repartida en ${activos.length} día${activos.length!==1?'s':''}. La ley permite entre ${min} y ${JORNADA_DIAS_MAX} días por semana (Art. 28).`);
  }
  const sinHorario = activos.filter(d => !j[d].inicio || !j[d].fin);
  if(sinHorario.length){
    problemas.push(`Día${sinHorario.length>1?'s':''} sin horario de entrada o salida: ${sinHorario.join(', ')}.`);
  }
  const largos = activos
    .filter(d => j[d].inicio && j[d].fin)
    .map(d => ({ d, h: calcularHoras(j[d].inicio, j[d].fin, colacionMin) }))
    .filter(x => x.h > JORNADA_MAX_DIARIA_H);
  if(largos.length){
    problemas.push(`Supera las ${JORNADA_MAX_DIARIA_H} horas ordinarias diarias (Art. 28): ${largos.map(x => `${x.d} ${String(x.h).replace('.',',')}h`).join(', ')}.`);
  }
  const total = activos
    .filter(d => j[d].inicio && j[d].fin)
    .reduce((s, d) => s + (calcularHoras(j[d].inicio, j[d].fin, colacionMin) || 0), 0);
  const maxLegal = _jornadaMaximaLegal(f);
  if(Math.round(total*10)/10 > maxLegal){
    problemas.push(`Suma ${String(Math.round(total*10)/10).replace('.',',')} horas semanales. La jornada máxima legal vigente es de ${maxLegal} horas (Ley 21.561).`);
  }
  return problemas;
}

/* Muestra los problemas y pide confirmación explícita (mismo criterio que
   el aviso de sueldo mínimo). true = seguir guardando. */
function _confirmarJornadaLegal(problemas, contexto){
  if(!problemas || !problemas.length) return true;
  // Sobre el máximo legal semanal o diario: no se puede guardar (decisión de Carlos, 23-12-2026)
  const bloq = problemas.filter(p => /horas semanales\. La jornada máxima legal|horas ordinarias diarias/.test(p));
  if(bloq.length){
    toast(`⛔ No se puede guardar${contexto ? ' el ' + contexto : ''}: ${bloq.join(' ')}`, 'error');
    return false;
  }
  return confirm(`⚠️ Revisa la jornada${contexto ? ' — ' + contexto : ''}:\n\n• ${problemas.join('\n• ')}\n\nSi corresponde a un régimen especial autorizado, puedes continuar. ¿Guardar igual?`);
}

/* Jornada con la que se calcula: la pactada en el contrato, con tope en
   la máxima legal del período. Si el contrato no trae jornada, se usa la
   máxima legal (antes: 45h fijas). */
function _jornadaEfectiva(horasContrato, fechaOPeriodo){
  const max = _jornadaMaximaLegal(fechaOPeriodo);
  const h   = parseFloat(horasContrato);
  return h > 0 ? Math.min(h, max) : max;
}

/* Recibe la jornada YA efectiva (ver _jornadaEfectiva). */
function _valorHoraOrdinaria(sueldo_base, horas_semanales){
  return (sueldo_base / DIVISOR_MES) * 28 / (4 * horas_semanales);
}

function _factorRecargoHE(recargo){
  return parseFloat(recargo) === 100 ? 2.0 : 1.5; // 100% o 50% (mínimo legal)
}

function _montoHorasExtra(sueldo_base, horas_semanales, horas, recargo){
  return Math.round(_valorHoraOrdinaria(sueldo_base, horas_semanales) * _factorRecargoHE(recargo) * (parseFloat(horas) || 0));
}

/* ✅ B4 / H8 (auditoría Bonos y Horas Extras) — jornada semanal pactada
   VIGENTE en una fecha: si hay un anexo de Cambio de Jornada vigente
   (el más reciente con fecha_vigencia ≤ fecha), se suman las horas de
   sus días descontando la colación del contrato (el anexo solo cambia
   horarios, la colación sigue siendo la pactada). Si no hay anexo, la
   del contrato. Luego se aplica el tope legal del período
   (_jornadaEfectiva). Antes las horas extra usaban siempre la del
   contrato: con un anexo que bajaba la jornada a 30h, la hora extra se
   pagaba con 42h (≈30% menos). */
function _horasSemanalesVigentes(rut, fecha, contrato){
  const t = (trabajadores || []).find(x => x.rut === rut);
  const anexo = (typeof anexos !== 'undefined' ? anexos : [])
    .filter(a => a.tipo === 'cambio_jornada' && a.jornada_dias && a.fecha_vigencia && a.fecha_vigencia <= fecha &&
      ((a.trabajador_id && t?.id && a.trabajador_id === t.id) || (!a.trabajador_id && a.trabajador_rut === rut)))
    .sort((a,b) => b.fecha_vigencia.localeCompare(a.fecha_vigencia))[0];
  let horas = parseFloat(contrato?.horas_semanales) || 0;
  if(anexo && typeof calcularHoras === 'function'){
    const colMin = (typeof _colacionMinutosContrato === 'function') ? _colacionMinutosContrato(contrato) : 0;
    const total = DIAS_JORNADA
      .filter(d => anexo.jornada_dias[d]?.activo && anexo.jornada_dias[d].inicio && anexo.jornada_dias[d].fin)
      .reduce((sum, d) => sum + (calcularHoras(anexo.jornada_dias[d].inicio, anexo.jornada_dias[d].fin, colMin) || 0), 0);
    if(total > 0) horas = Math.round(total * 10) / 10;
  }
  return _jornadaEfectiva(horas, fecha);
}

function _calcularHorasExtra(jornada, sueldo_base, contrato, periodo, rut){
  const rutTrab = jornada[0]?.trabajador_rut || rut;

  const detalle = jornada
    .filter(j => j.tipo === 'hora_extra')
    .map(j => {
      // ✅ B4 — jornada vigente en la fecha de ESA hora extra (un anexo
      // puede entrar a regir a mitad de mes).
      const horas_semanales = (j.fecha && rutTrab)
        ? _horasSemanalesVigentes(rutTrab, j.fecha, contrato)
        : _jornadaEfectiva(contrato?.horas_semanales, periodo);
      // ✅ H7 — sueldo vigente en la fecha de ESA hora extra (anexo a mitad de mes)
      const sueldoHE = (j.fecha && rutTrab && typeof _sueldoEnFecha === 'function') ? (_sueldoEnFecha(rutTrab, j.fecha) || sueldo_base) : sueldo_base;
      const valor_hora_ord = _valorHoraOrdinaria(sueldoHE, horas_semanales);
      const recargo     = _factorRecargoHE(j.recargo);
      const horas       = parseFloat(j.horas) || 0;
      const monto       = _montoHorasExtra(sueldoHE, horas_semanales, horas, j.recargo);
      return {
        fecha:   j.fecha,
        horas,
        recargo: recargo === 2.0 ? '100%' : '50%',
        valor_hora_extra: Math.round(valor_hora_ord * recargo),
        monto_imponible: monto,
        observacion: j.observacion || '',
      };
    });

  return {
    detalle,
    total_imponible: detalle.reduce((s,h) => s + h.monto_imponible, 0),
  };
}

/* ── Total imponible (base para AFP + salud + AFC + SIS) ── */
function _calcularTotalImponible(sueldo_prop, haberes_imp, total_hex_imp){
  const base_haberes = haberes_imp.reduce((s,h) => s + (parseFloat(h.monto)||0), 0);
  return sueldo_prop + base_haberes + total_hex_imp;
}

/* ════════════════════════════════════════════════════════
   FUNCIONES DE ACCESO PARA OTROS MÓDULOS
   ════════════════════════════════════════════════════════ */

/* ✅ Limpieza — se sacaron construirVariablesPeriodo() y
   construirVariablesMandante(): solo las llamaba generarLiquidacionesMasivas()
   en liquidaciones.js, que también se sacó (reemplazada por la tabla-reporte
   con checkboxes de la pestaña "Generar Liquidaciones", que recorre
   trabajadores.filter() directamente en liquidaciones.js). */

/* ✅ Limpieza — se sacó resumenVariablesPeriodo(), nunca llamada desde
   ningún lado (misma limpieza que las 3 funciones análogas en
   calculo.js). construirVariablesPeriodo() sigue existiendo — sí se usa,
   desde liquidaciones.js. */
