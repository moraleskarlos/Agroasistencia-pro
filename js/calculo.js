/* ════════════════════════════════════════════════════════
   CALCULO.JS — Motor de descuentos legales previsionales
   Base legal:
   · AFP:     Art. 17 DL 3500 — tasa según administradora
   · Salud:   Art. 84 DFL 1/2005 — 7% con tope AFP
   · AFC:     Art. 5 Ley 19728 — según tipo contrato
   · SIS:     Art. 59 DL 3500 — cargo empleador
   · IUSC:    Art. 42 N°1 LIR — tabla progresiva mensual
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

/* Retrocede un período "AAAA-MM" en uno — usado para la RIMA (Renta
   Imponible Mes Anterior a la Licencia), que se calcula sobre la base
   imponible del período INMEDIATAMENTE ANTERIOR al que se está declarando. */
function _periodoAnterior(periodo){
  const [y, m] = periodo.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function _baseImponibleMesAnterior(rut, periodo){
  const periodoAnt = _periodoAnterior(periodo);
  const lista = (typeof liquidaciones_guardadas !== 'undefined') ? liquidaciones_guardadas : [];
  const liqAnt = lista.find(l => l.rut === rut && l.periodo === periodoAnt);
  return liqAnt ? (liqAnt.base_afp || 0) : 0;
}

/* ════════════════════════════════════════════════════════
   FUNCIÓN PRINCIPAL — recibe variables de variables.js
   y retorna la liquidación completa calculada
   ════════════════════════════════════════════════════════ */
function calcularLiquidacion(vars, periodo){
  const ind = getIndicadoresPorPeriodo(periodo);
  if(!ind) return { error: `Sin indicadores previsionales para período ${periodo}` };

  const afpKey   = _normalizarAfpKey(vars.afp);
  const tasaAFP  = ind.afp?.[afpKey];
  if(!tasaAFP) return { error: `AFP "${vars.afp}" no encontrada en indicadores de ${periodo}` };

  // ── Tope imponible AFP (90 UF desde ago-2026, Ley 21.735) ───
  const tope_afp = ind.tope_imponible_afp || 0;
  const tope_afc = ind.tope_imponible_afc || 0;
  const base_afp = Math.min(vars.total_imponible, tope_afp);
  const base_afc = Math.min(vars.total_imponible, tope_afc);

  // ── AFP trabajador (Art. 17 DL 3500) ────────────────
  const pct_afp_trab   = (tasaAFP.trabajador || 0) / 100;
  const monto_afp      = Math.round(base_afp * pct_afp_trab);

  // ── Salud (Art. 84 DFL 1/2005) ──────────────────────
  // Fonasa: 7% sobre base AFP (con tope)
  // Isapre: mínimo 7% — el trabajador puede cotizar más según plan
  const es_isapre       = vars.es_isapre ?? vars.sistema_salud?.toLowerCase().includes('isapre');
  const pct_salud       = 0.07; // piso legal 7%
  const monto_salud     = Math.round(base_afp * pct_salud);
  // ✅ 20-12-2026 — Isapre con plan pactado (UF): se descuenta el mayor
  // entre el 7% legal y el plan. La diferencia es cotización ADICIONAL:
  // se descuenta al trabajador y se informa aparte (Previred campo 80,
  // LRE 3144), pero NO rebaja la base del impuesto único (solo el 7%).
  const plan_isapre_uf      = es_isapre ? (vars.plan_isapre_uf || 0) : 0;
  const monto_plan_isapre   = plan_isapre_uf > 0 ? Math.round(plan_isapre_uf * (ind.uf || 0)) : 0;
  const monto_salud_adicional = Math.max(0, monto_plan_isapre - monto_salud);

  // ── AFC trabajador (Art. 5 Ley 19728) ────────────────
  const monto_afc_trab = _calcularAFCTrabajador(vars, ind, base_afc);

  // ── Total descuentos previsionales trabajador ────────
  const total_prev_oblig = monto_afp + monto_salud + monto_afc_trab;
  const total_prev_trab = total_prev_oblig + monto_salud_adicional;

  // ── Renta imponible IUSC (base AFP menos prev) ───────
  // La base para el impuesto es el total imponible menos las cotizaciones
  // previsionales OBLIGATORIAS (la adicional de Isapre no rebaja impuesto).
  const base_iusc       = Math.max(0, vars.total_imponible - total_prev_oblig);
  const iusc            = _calcularIUSC(base_iusc, ind);

  // ── Descuentos adicionales (anticipos, cuotas, etc.) ─
  const descuentos_adicionales = getDescuentosPorRut(vars.rut, periodo);
  const total_desc_adicionales = descuentos_adicionales
    .reduce((s,d) => s + (parseFloat(d.monto)||0), 0);

  // ── Líquido a pagar ──────────────────────────────────
  const total_descuentos = total_prev_trab + iusc + total_desc_adicionales;
  // ✅ Ajustes de meses cerrados ("Corrección de emergencia") — se suman
  // directo al líquido, después de todos los descuentos legales. No
  // cotizan ni afectan ninguna base de cálculo, son la corrección de un
  // período ya cerrado, no remuneración nueva del mes actual.
  const total_ajustes    = vars.total_ajustes || 0;
  const liquido           = Math.max(0, vars.total_haberes - total_descuentos + total_ajustes);

  // ── Cargo empleador ──────────────────────────────────
  // RIMA (Renta Imponible Mes Anterior a la Licencia, Campo 92 Previred)
  // — solo aplica cuando hay días de licencia médica en el período
  // (Movimiento de Personal Cód. 3 o 6). Se calcula proporcional a la
  // base imponible del PERÍODO ANTERIOR, no del actual — porque en un
  // mes con licencia médica, la base de ESTE mes ya viene reducida.
  const dias_licencia_medica = vars.dias_licencia_medica || 0;
  const rima = dias_licencia_medica > 0
    ? Math.round((_baseImponibleMesAnterior(vars.rut, periodo) / 30) * dias_licencia_medica)
    : 0;

  // El SIS y la cotización de Expectativa de Vida no aplican a
  // trabajadores Pensionados por Invalidez Parcial (Tipo Trabajador
  // código 9) — sí aplica Rentabilidad Protegida.
  const esPensionadoInvalidezParcial = !!vars.pensionado_invalidez_parcial;

  const pct_afp_emp    = (tasaAFP.empleador || 0.1) / 100;
  const monto_afp_emp  = Math.round(base_afp * pct_afp_emp);

  // SIS (Campo 29) — días trabajados + RIMA. No aplica a Pensionado
  // por Invalidez Parcial.
  const pct_sis   = ind.sis || 0;
  const monto_sis = esPensionadoInvalidezParcial ? 0
    : Math.round(base_afp * (pct_sis/100)) + Math.round(rima * (pct_sis/100));

  // Expectativa de Vida (Campo 94) — días trabajados + RIMA. Aplica a
  // Activos y a Pensionados por Invalidez Parcial.
  const pct_exp_vida   = ind.exp_vida || 0;
  const monto_exp_vida = Math.round(base_afp * (pct_exp_vida/100)) + Math.round(rima * (pct_exp_vida/100));

  // Rentabilidad Protegida (Campo 95, NUEVO — agosto 2026) — solo sobre
  // días trabajados, SIN término RIMA (la licencia médica es de cargo
  // de la entidad pagadora de subsidio, no se cotiza sobre esos días).
  // Aplica a Activos y a Pensionados por Invalidez Parcial.
  const pct_rentabilidad_protegida = ind.rentabilidad_protegida || 0;
  const monto_rentabilidad_protegida = base_afp > 0
    ? Math.round(base_afp * (pct_rentabilidad_protegida/100))
    : 0;

  const monto_afc_emp  = _calcularAFCEmpleador(vars, ind, base_afc);

  // ✅ L1 (auditoría Libro, 23-11-2026) — Seguro de accidentes del
  // trabajo (Ley 16.744): tasa de la Mutual/ISL configurada por empresa
  // en Previsión (la misma que usa el archivo PreviRed, campo 97, sobre
  // la base imponible). Sin tasa configurada se usa la cotización básica
  // 0,93% y se marca para revisar.
  const mut = _tasaMutualEmpresa(vars.empresa_propia_id);
  const monto_mutual = Math.round(base_afp * mut.tasa / 100);

  // ✅ L1 — el aporte del empleador incluye también la reforma de
  // pensiones (expectativa de vida y rentabilidad protegida) y la
  // Mutual. Antes solo AFP empleador + SIS + AFC: con $600.000 faltaban
  // $6.000 de reforma y ~$5.580 de Mutual en el costo de la empresa.
  const total_cargo_emp = monto_afp_emp + monto_sis + monto_afc_emp
                        + monto_exp_vida + monto_rentabilidad_protegida + monto_mutual;

  // ── Costo total empresa ──────────────────────────────
  const costo_empresa  = vars.total_haberes + total_cargo_emp;

  return {
    // Identificación
    rut:             vars.rut,
    nombre:          vars.nombre,
    periodo,
    fecha_inicio_contrato:    vars.fecha_inicio_contrato,

    // Haberes
    sueldo_base:              vars.sueldo_base,
    descuento_ausencias:      vars.descuento_ausencias,
    horas_permiso_sin_goce:   vars.horas_permiso_sin_goce || 0,
    descuento_permiso_horas:  vars.descuento_permiso_horas || 0,
    descuento_licencia:       vars.descuento_licencia || 0,
    descuento_fuera_contrato: vars.descuento_fuera_contrato || 0, // ✅ H3
    sueldo_tramos:            vars.sueldo_tramos || null,         // ✅ H7
    gratificacion:            vars.gratificacion || 0,            // ✅ Art. 50
    gratificacion_tope:       vars.gratificacion_tope || 0,
    gratificacion_art52:      !!vars.gratificacion_art52,         // ✅ Art. 52 al término
    dias_contrato_mes:        vars.dias_contrato_mes,
    dias_fuera_contrato:      vars.dias_fuera_contrato || 0,
    dias_ausencia:            vars.dias_ausencia || 0,
    sueldo_proporcional:      vars.sueldo_proporcional,
    total_haberes_imponibles: vars.total_imponible,
    total_haberes_no_imponibles: vars.total_no_imponible,
    asignacion_familiar:      vars.asignacion_familiar || 0,        // ✅ dic 2026
    asignacion_familiar_detalle: vars.asignacion_familiar_detalle || null,
    total_haberes:            vars.total_haberes,
    dias_a_descontar:         vars.dias_a_descontar,
    dias_permiso_sin_goce:    vars.dias_permiso_sin_goce,
    dias_trabajados:          vars.dias_trabajados,
    dias_sin_clasificar:      vars.dias_sin_clasificar || 0,
    fechas_sin_clasificar:    vars.fechas_sin_clasificar || [],
    total_ajustes:            total_ajustes,
    detalle_ajustes:          vars.detalle_ajustes || [],
    dias_licencia_medica,
    pensionado_invalidez_parcial: esPensionadoInvalidezParcial,
    sistema_salud:            vars.sistema_salud,

    // Bases de cálculo
    base_afp,
    base_afc,
    base_iusc,

    // Descuentos trabajador
    monto_afp,
    pct_afp_trab:    tasaAFP.trabajador,
    monto_salud,
    monto_salud_adicional,
    plan_isapre_uf,
    monto_plan_isapre,
    es_isapre,
    monto_afc_trab,
    iusc,
    total_prev_trab,
    total_desc_adicionales,
    total_descuentos,

    // Cargo empleador
    monto_afp_emp,
    pct_afp_emp:     tasaAFP.empleador,
    rima,
    monto_sis,
    pct_sis,
    monto_exp_vida,
    pct_exp_vida,
    monto_rentabilidad_protegida,
    pct_rentabilidad_protegida,
    monto_afc_emp,
    monto_mutual,
    tasa_mutual: mut.tasa,
    tasa_mutual_configurada: mut.configurada,
    total_cargo_emp,

    // Resultado
    liquido,
    costo_empresa,

    // Referencias
    afp:             vars.afp,
    tipo_contrato:   vars.tipo_contrato,
    antiguedad_anios: vars.antiguedad_anios,
    descuentos_adicionales,
    haberes_variables: vars.haberes_imponibles.concat(vars.haberes_no_imponibles),
    horas_extra:     vars.horas_extra,
  };
}

/* ════════════════════════════════════════════════════════
   AFC — Seguro de Cesantía
   ════════════════════════════════════════════════════════ */
function _calcularAFCTrabajador(vars, ind, base_afc){
  // Solo cotiza el trabajador en contratos INDEFINIDOS (0,6%)
  // Indefinido 11+ años: solo empleador (0,8%), trabajador NO cotiza
  // Plazo fijo, temporada, casa particular: solo empleador
  if(vars.tipo_contrato !== 'indefinido') return 0;
  if(vars.antiguedad_anios >= 11) return 0; // 11+ años: tasa diferida, solo empleador
  const pct = (ind.afc?.indefinido?.trabajador || 0.6) / 100;
  return Math.round(base_afc * pct);
}

function _calcularAFCEmpleador(vars, ind, base_afc){
  let pct = 0;
  const afc = ind.afc || {};
  if(vars.tipo_contrato === 'fijo'){
    pct = (afc.fijo?.empleador || 3.0) / 100;
  } else if(vars.antiguedad_anios >= 11){
    pct = (afc.indefinido_11anios?.empleador || 0.8) / 100;
  } else {
    pct = (afc.indefinido?.empleador || 2.4) / 100;
  }
  return Math.round(base_afc * pct);
}

/* ════════════════════════════════════════════════════════
   IUSC — Impuesto Único de Segunda Categoría
   Art. 42 N°1 LIR — tabla progresiva mensual en UTM
   Tabla vigente a partir de 2025 (en UTM)
   ════════════════════════════════════════════════════════ */
function _calcularIUSC(base_mensual, ind){
  const utm = ind.utm || 0;
  if(!utm || base_mensual <= 0) return 0;

  // Tabla en UTM (Art. 43 N°1 LIR actualizada)
  // Tramos: [tope_utm, tasa, factor_deduccion_utm]
  const tabla = [
    { hasta: 13.5,  tasa: 0,     deduccion: 0      },
    { hasta: 30,    tasa: 0.04,  deduccion: 0.54   },
    { hasta: 50,    tasa: 0.08,  deduccion: 1.74   },
    { hasta: 70,    tasa: 0.135, deduccion: 4.49   },
    { hasta: 90,    tasa: 0.23,  deduccion: 11.14  },
    { hasta: 120,   tasa: 0.304, deduccion: 17.80  },
    { hasta: 310,   tasa: 0.35,  deduccion: 23.32  },
    { hasta: null,  tasa: 0.40,  deduccion: 38.82  },
  ];

  const base_utm = base_mensual / utm;
  let iusc = 0;

  for(const tramo of tabla){
    if(tramo.hasta === null || base_utm <= tramo.hasta){
      if(tramo.tasa === 0){
        iusc = 0;
      } else {
        iusc = Math.round((base_mensual * tramo.tasa) - (tramo.deduccion * utm));
      }
      break;
    }
  }

  return Math.max(0, iusc);
}

/* ── Normalizar clave AFP ───────────────────────────────── */
function _normalizarAfpKey(afp){
  if(!afp) return '';
  const a = afp.toLowerCase().trim();
  if(a.includes('capital'))   return 'capital';
  if(a.includes('cuprum'))    return 'cuprum';
  if(a.includes('habitat'))   return 'habitat';
  if(a.includes('planvital')) return 'planvital';
  if(a.includes('provida'))   return 'provida';
  if(a.includes('modelo'))    return 'modelo';
  if(a.includes('uno'))       return 'uno';
  return a;
}

/* ✅ Limpieza — se sacaron calcularLiquidacionesPeriodo(),
   calcularLiquidacionesMandante() y resumenLiquidacionesPeriodo(): una
   capa de resumen/preview que se armó pero nunca se conectó a la UI —
   liquidaciones.js usa su propio flujo (calcularYGuardarLiquidacion por
   trabajador) en paralelo, sin pasar por estas funciones. Si en el
   futuro hace falta un resumen de solo-lectura sin guardar, se puede
   reintroducir apuntando a dónde se va a usar. */


/* ✅ L1 — Tasa de cotización de accidentes del trabajo (Mutual / ISL)
   de la empresa empleadora, desde la configuración de Previsión. */
const TASA_MUTUAL_BASICA = 0.93;
function _tasaMutualEmpresa(empresaId){
  let cfg = (typeof previred_cfg !== 'undefined' && previred_cfg && Object.keys(previred_cfg).length) ? previred_cfg : null;
  if(!cfg){ try{ cfg = Datos.leer('agro_previred_cfg', null) || {}; }catch(e){ cfg = {}; } }
  const t = parseFloat(String(cfg?.[empresaId]?.tasa_mutual || '').replace(',', '.'));
  return (t > 0) ? { tasa: t, configurada: true } : { tasa: TASA_MUTUAL_BASICA, configurada: false };
}
