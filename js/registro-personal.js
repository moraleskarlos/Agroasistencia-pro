/* ════ REGISTRO PERSONAL ════ */

/* ════════════════════════════════════════════════════════
   TABS — Registro Individual / Registro Masivo
   Antes convivían en 2 columnas siempre visibles (.g2); separados
   en sub-tabs (mismo patrón que Contratos) para ganar pantalla y
   evitar que el usuario confunda un flujo con el otro.
   ════════════════════════════════════════════════════════ */
function switchTabRegistro(tab){
  const tabs = { individual:'tab-reg-individual', masivo:'tab-reg-masivo', fichas:'tab-reg-fichas' };
  const subs = { individual:'sub-tab-reg-individual', masivo:'sub-tab-reg-masivo', fichas:'sub-tab-reg-fichas' };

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
  if(tab === 'fichas' && typeof renderFichasRecibidas === 'function') renderFichasRecibidas();
}

/* ════════════════════════════════════════════════════════
   CARGO Y ESTADO CIVIL SEGÚN SEXO (Hallazgo Grande #9)
   Antes: una sola lista mezclada, solo Cosechero/Cosechera tenía
   ambas formas, el resto solo masculino. Ahora: pares completos,
   se muestra la forma correcta automáticamente según el Sexo
   elegido — antes de elegir Sexo, se muestra la forma masculina
   por defecto (no bloquea poder seguir llenando el resto).
   ════════════════════════════════════════════════════════ */
/* ✅ Paso A (18-12-2026) — CATÁLOGO ÚNICO DE CARGOS con su labor.
   Fuente única para Registro, Contratos (individual y masivo) y Anexos.
   - m / f: forma masculina y femenina del cargo.
   - labor: labores principales; va en la cláusula "Funciones del cargo"
     ("…cuyas labores principales son <labor>").
   - alias: nombres antiguos que se reconocen (fichas existentes no se
     modifican: Fumigador → Aplicador de Agroquímicos, Regador →
     Operador de Riego, Supervisor → Supervisor de Campo). */
const CATALOGO_CARGOS = [
  { m:'Operario Agrícola', f:'Operaria Agrícola',
    labor:'labores agrícolas generales del predio, tales como cosecha, poda, raleo, amarra, desbrote, deshoje, plantación, control manual de malezas, instalación de mulch y apoyo en las labores de riego, conforme a las instrucciones de su jefatura' },
  { m:'Cosechero', f:'Cosechera',
    labor:'cosecha manual de fruta, selección y embalaje en terreno, y traslado de bandejas o envases al punto de acopio, conforme a los estándares de calidad e inocuidad del mandante' },
  { m:'Podador', f:'Podadora',
    labor:'poda de formación, producción y limpieza de plantas y árboles frutales, raleo, amarra y conducción de plantas, y retiro y picado de restos de poda' },
  { m:'Raleador', f:'Raleadora',
    labor:'raleo manual de flores, frutos y racimos según la carga y los estándares indicados, eliminación de brotes y frutos dañados o defectuosos, y apoyo en otras labores culturales del huerto' },
  { m:'Amarrador', f:'Amarradora',
    labor:'amarra y conducción de plantas, brotes, ramas y cargadores a los alambres y estructuras de soporte, instalación y recambio de amarras y tutores, y apoyo en labores de poda y desbrote' },
  { m:'Seleccionador', f:'Seleccionadora',
    labor:'selección y clasificación de fruta según calibre, color, madurez y defectos, en línea de proceso o en terreno, retirando la fruta que no cumple las normas de calidad del cliente' },
  { m:'Operario de Packing', f:'Operaria de Packing',
    labor:'recepción, vaciado, selección, embalaje, pesaje, etiquetado y paletizado de fruta en la central de packing, operando las máquinas y líneas de proceso conforme a las normas de calidad e inocuidad' },
  { m:'Operador de Riego', f:'Operadora de Riego', alias:['Regador','Regadora'],
    labor:'operación, control y mantención de los sistemas de riego y fertirriego, revisión de líneas, goteros, válvulas y filtros, reparación de fugas y registro de los parámetros de riego' },
  { m:'Aplicador de Agroquímicos', f:'Aplicadora de Agroquímicos', alias:['Fumigador','Fumigadora','Aplicador','Aplicadora'],
    labor:'aplicación de productos fitosanitarios y fertilizantes con equipos manuales o motorizados, preparación de mezclas según indicación técnica, uso de los elementos de protección personal específicos y registro de las aplicaciones realizadas' },
  { m:'Tractorista', f:'Tractorista',
    labor:'operación de tractor y maquinaria agrícola en labores de preparación de suelo, aplicaciones y traslado de fruta, insumos y materiales, y mantención básica diaria de los equipos a su cargo' },
  { m:'Jefe de Cuadrilla', f:'Jefa de Cuadrilla',
    labor:'dirección de una cuadrilla de trabajadores en terreno, distribución diaria de las tareas, control de la asistencia y del avance y calidad de las labores, e instrucción a los trabajadores, participando directamente en las faenas e informando a su supervisor' },
  { m:'Supervisor de Campo', f:'Supervisora de Campo', alias:['Supervisor','Supervisora'],
    labor:'supervisión y coordinación de cuadrillas de trabajadores en terreno, distribución de tareas, control de la calidad y el rendimiento de las labores, y verificación del cumplimiento de las normas de seguridad e inocuidad' },
  { m:'Anotador', f:'Anotadora',
    labor:'registro y control de la asistencia del personal, de la producción y rendimientos (kilos, bandejas y tratos) y de las labores realizadas, mediante planillas o dispositivos electrónicos, entregando diariamente la información a su jefatura' },
  { m:'Encargado de Bodega', f:'Encargada de Bodega',
    labor:'recepción, almacenamiento, orden y despacho de insumos, materiales, herramientas, envases y elementos de protección personal, control de inventario y registro de entradas y salidas, manteniendo la bodega ordenada, limpia y segura' },
  { m:'Estibador', f:'Estibadora',
    labor:'carga, descarga, apilado y traslado de bandejas, bins, envases, insumos y fruta en el predio, packing o centros de acopio, en forma manual o con equipos, respetando los límites legales de manejo manual de carga' },
  { m:'Chofer', f:'Chofer',
    labor:'conducción de vehículos de la empresa para el traslado de personal, fruta, insumos y materiales, cumpliendo la normativa de tránsito y la clase de licencia que corresponda, y revisión y mantención básica diaria del vehículo a su cargo' },
  { m:'Soldador', f:'Soldadora',
    labor:'soldadura, corte y armado de estructuras metálicas, y mantención y reparación de equipos, implementos agrícolas e infraestructura del predio' },
  { m:'Auxiliar de Aseo', f:'Auxiliar de Aseo',
    labor:'aseo y mantención de servicios higiénicos, comedores, salas de colación, bodegas y áreas comunes de la faena, y retiro y disposición de residuos' },
  { m:'Instalador de Infraestructura', f:'Instaladora de Infraestructura',
    labor:'instalación, mantención y retiro de infraestructura agrícola, tales como macrotúneles, mallas, plásticos, postes, alambrados, mulch y sistemas de conducción' },
];
// Compatibilidad: el resto del sistema sigue usando los pares [m, f].
const CARGOS_PARES = CATALOGO_CARGOS.map(c => [c.m, c.f]);

function _normCargo(s){
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
/* Busca un cargo del catálogo por cualquiera de sus nombres (m, f o alias). */
function cargoDelCatalogo(nombre){
  const n = _normCargo(nombre);
  if(!n) return null;
  return CATALOGO_CARGOS.find(c => [c.m, c.f, ...(c.alias || [])].some(x => _normCargo(x) === n)) || null;
}
/* Labor principal de un cargo ('' si no está en el catálogo, ej. "Otro"). */
function laborDeCargo(nombre){ return cargoDelCatalogo(nombre)?.labor || ''; }

/* Llena el selector de cargo del lote masivo (Registro → Excel) desde el
   catálogo — antes era una lista fija en index.html. */
function _poblarCargosLote(){
  const sel = document.getElementById('lote-cargo');
  if(!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">— Seleccionar cargo —</option>'
    + CATALOGO_CARGOS.map(c => c.m === c.f
        ? `<option value="${c.m}">${c.m}</option>`
        : `<option value="${c.m}">${c.m}</option><option value="${c.f}">${c.f}</option>`).join('')
    + '<option value="otro">Otro (especificar)</option>';
  if(val) sel.value = val;
}
const ESTADO_CIVIL_PARES = [
  ['Soltero','Soltera'],
  ['Casado','Casada'],
  ['Divorciado','Divorciada'],
  ['Viudo','Viuda'],
  ['Conviviente','Conviviente'],
];
const NACIONALIDAD_PARES = [
  ['Chileno','Chilena'],
  ['Haitiano','Haitiana'],
  ['Colombiano','Colombiana'],
  ['Venezolano','Venezolana'],
  ['Peruano','Peruana'],
  ['Boliviano','Boliviana'],
  ['Argentino','Argentina'],
  ['Paraguayo','Paraguaya'],
];

function _actualizarListasPorSexo(){
  const sexo   = document.getElementById('m-sexo')?.value || '';
  const colIdx = sexo === 'Mujer' ? 1 : 0; // por defecto (sin elegir aún) muestra la forma masculina

  // --- Cargo ---
  const selCargo = document.getElementById('m-cargo');
  if(selCargo){
    const valorPrevio = selCargo.value;
    // Encontrar en qué fila estaba el valor previamente elegido, para
    // mantener la misma selección en la forma de género correcta.
    const filaPrevia = CARGOS_PARES.find(p => p.includes(valorPrevio));
    selCargo.innerHTML = '<option value="">— Seleccionar cargo —</option>'
      + CARGOS_PARES.map(p => `<option value="${p[colIdx]}">${p[colIdx]}</option>`).join('')
      + '<option value="otro">Otro (especificar)</option>';
    if(valorPrevio === 'otro') selCargo.value = 'otro';
    else if(filaPrevia) selCargo.value = filaPrevia[colIdx];
  }

  // --- Estado civil ---
  const selCivil = document.getElementById('m-estado-civil');
  if(selCivil){
    const valorPrevio = selCivil.value;
    const filaPrevia = ESTADO_CIVIL_PARES.find(p => p.includes(valorPrevio));
    selCivil.innerHTML = '<option value="">— Seleccionar —</option>'
      + ESTADO_CIVIL_PARES.map(p => `<option value="${p[colIdx]}">${p[colIdx]}</option>`).join('');
    if(filaPrevia) selCivil.value = filaPrevia[colIdx];
  }

  // --- Nacionalidad ---
  // ✅ Mismo patrón que Cargo/Estado Civil. La opción "otro" se mantiene
  // igual en ambas formas (no tiene par masculino/femenino, es texto libre).
  const selNac = document.getElementById('m-nacionalidad');
  if(selNac){
    const valorPrevio = selNac.value;
    const filaPrevia = NACIONALIDAD_PARES.find(p => p.includes(valorPrevio));
    selNac.innerHTML = NACIONALIDAD_PARES.map(p => `<option value="${p[colIdx]}">${p[colIdx]}</option>`).join('')
      + '<option value="otro">Otro...</option>';
    if(valorPrevio === 'otro') selNac.value = 'otro';
    else if(filaPrevia) selNac.value = filaPrevia[colIdx];
  }
}

/* ✅ Cálculo de edad — un solo lugar para los dos usos (registro
   individual y carga masiva), en vez de la misma cuenta duplicada dos
   veces (mismo riesgo de desincronización ya visto en Empresas). Ancla
   la fecha de nacimiento al mediodía — mismo bug de zona horaria que
   ya se corrigió en Alertas y Empresas: sin el ancla, new Date(fecha)
   se interpreta como UTC medianoche, que en Chile cae en el día
   ANTERIOR — alguien que cumple 18 años mañana quedaba tratado como si
   ya los hubiera cumplido hoy, saltándose la validación legal de menor
   de edad un día antes de tiempo. */
function _calcularEdadDesde(fechaNacimiento){
  const hoy  = new Date();
  const fnac = new Date(fechaNacimiento+'T12:00:00');
  let edad = hoy.getFullYear() - fnac.getFullYear();
  const mDiff = hoy.getMonth() - fnac.getMonth();
  if(mDiff < 0 || (mDiff === 0 && hoy.getDate() < fnac.getDate())) edad--;
  return edad;
}

/* ───────── RP-006: Validación centralizada ─────────
   Devuelve { ok:true } o { ok:false, mensaje } — nunca lanza excepción. */
function validarFormularioTrabajador(datos, idOriginal){
  if(!datos.rut)    return { ok:false, mensaje:'Ingresa el RUT del trabajador' };
  if(!validarRUT(datos.rut)){
    return { ok:false, mensaje:`El RUT "${datos.rut}" no es válido (revisa el dígito verificador)` };
  }
  // RP-001/002: RUT duplicado — solo se permite si estamos editando ESE mismo trabajador
  const existente = trabajadores.find(t => t.rut === datos.rut);
  if(existente && existente.id !== idOriginal){
    if(existente.estado === 'inactivo'){
      return { ok:false, mensaje:`${existente.nombre} ya existe en el sistema (finiquitado) — usa el aviso de reingreso que aparece arriba del RUT para reactivarlo, en vez de completar este formulario.` };
    }
    return { ok:false, mensaje:`Ya existe un trabajador registrado con el RUT ${datos.rut} (${existente.nombre}). Ve al módulo "Trabajadores" y usa "Editar ficha" en vez de crear uno nuevo.` };
  }

  if(!datos.nombres) return { ok:false, mensaje:'Ingresa los nombres del trabajador' };
  // ✅ 20-12-2026 — nombres y apellidos solo con letras
  if([datos.nombres, datos.apellido_paterno, datos.apellido_materno].some(nombreConCaracteresInvalidos))
    return { ok:false, mensaje:'Los nombres y apellidos solo pueden tener letras (sin números ni símbolos)' };
  if(!datos.apellido_paterno) return { ok:false, mensaje:'Ingresa el apellido paterno del trabajador' };
  if(datos.sistema_salud === 'Isapre') return { ok:false, mensaje:'Elige el nombre de la Isapre en "Sistema de salud" (Previred y el LRE lo exigen)' };
  if(!datos.nombre) return { ok:false, mensaje:'Ingresa el nombre del trabajador' };
  // ✅ 20-12-2026 — Ley 21.327: el contrato lleva el correo del trabajador "si lo tuviere".
  if(!datos.correo_electronico && !datos.sin_correo) return { ok:false, mensaje:'Ingresa el correo del trabajador, o marca "El trabajador no tiene correo"' };
  if(datos.correo_electronico && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(datos.correo_electronico)) return { ok:false, mensaje:'El correo no tiene un formato válido (ej: nombre@gmail.com)' };

  // RP-004: fecha de nacimiento válida y con año de 4 dígitos, no futura, no absurda
  if(!datos.fecha_nacimiento) return { ok:false, mensaje:'Ingresa la fecha de nacimiento' };
  const anioNac = parseInt((datos.fecha_nacimiento||'').split('-')[0], 10);
  const anioActual = new Date().getFullYear();
  if(!anioNac || String(anioNac).length !== 4 || anioNac < 1900 || anioNac > anioActual){
    return { ok:false, mensaje:'La fecha de nacimiento no es válida (año fuera de rango)' };
  }
  // ✅ Corregido — mismo bug de zona horaria, ancla al mediodía.
  if(new Date(datos.fecha_nacimiento+'T12:00:00') > new Date()){
    return { ok:false, mensaje:'La fecha de nacimiento no puede ser futura' };
  }

  // ✅ NUEVO — Restricción de edad (Hallazgo Grande #10). Antes el sistema
  // no validaba nada más allá del rango de año, dejando registrar tanto a
  // menores de edad como a personas de 100+ años sin ningún aviso.
  const edad = _calcularEdadDesde(datos.fecha_nacimiento);

  if(edad < 15){
    // Art. 13 Código del Trabajo: prohibido el trabajo de menores de 15
    // años, salvo excepciones muy puntuales que este sistema no cubre —
    // se bloquea directamente, sin opción de continuar.
    return { ok:false, mensaje:`No se puede registrar: el trabajador tiene ${edad} años. El Código del Trabajo (Art. 13) prohíbe el trabajo de menores de 15 años.` };
  }
  if(edad < 18){
    // Art. 13-16 Código del Trabajo: entre 15 y 17 años se permite solo
    // con autorización expresa de los padres/tutor y límites de horario y
    // tipo de trabajo — se pide confirmar que esa autorización existe,
    // en vez de bloquear directamente (puede ser un caso legítimo).
    const ok = confirm(
      `El trabajador tiene ${edad} años (menor de edad).\n\n`+
      `El Código del Trabajo exige autorización expresa de los padres o tutor legal, además de límites de horario y tipo de trabajo permitido, para contratar a un menor entre 15 y 17 años.\n\n`+
      `¿Confirmas que cuentas con esa autorización y quieres continuar con el registro?`
    );
    if(!ok) return { ok:false, mensaje:'Registro cancelado — se requiere autorización para contratar a un menor de edad.' };
  } else if(edad > 80){
    // Sin problema legal de fondo — solo un dato poco realista que vale
    // la pena confirmar antes de guardar, para descartar un error de
    // tipeo en la fecha de nacimiento.
    const ok = confirm(`El trabajador tendría ${edad} años según la fecha ingresada. ¿Es correcto, o fue un error al escribir la fecha de nacimiento?`);
    if(!ok) return { ok:false, mensaje:'Revisa la fecha de nacimiento antes de continuar.' };
  }

  // RP-005b: Sexo obligatorio (Hallazgo Grande #8)
  if(!datos.sexo) return { ok:false, mensaje:'Selecciona el Sexo del trabajador' };

  // RP-005: campos obligatorios
  if(!datos.empresa_propia_id) return { ok:false, mensaje:'Selecciona la Empresa Contratista' };
  // Mandante eliminado de aquí — ahora se define en Contratos (Hallazgo
  // Grande de Mandante, mismo criterio que Faena/Hallazgo #13). Igual
  // que Faena, el Mandante es un dato del vínculo contractual, no de
  // la persona; se fija recién al generar su primer Contrato.
  if(!datos.funcion_cargo)     return { ok:false, mensaje:'Ingresa el Cargo' };
  if(!datos.fecha_ingreso)     return { ok:false, mensaje:'Ingresa la Fecha de Ingreso' };

  // Validaciones migratorias — solo si corresponde según el tipo de situación migratoria
  if(esNacionalidadExtranjera(datos.nacionalidad)){
    if(!datos.tipo_doc_migratorio){
      return { ok:false, mensaje:'Selecciona la Situación Migratoria del trabajador extranjero' };
    }
    if(_fechaVencMigratorioObligatoria(datos.tipo_doc_migratorio) && !datos.fecha_venc_migratorio){
      return { ok:false, mensaje:'Ingresa la fecha de vencimiento del documento migratorio' };
    }
    // ✅ 20-12-2026 — documento vencido: no se registra así. Al editar una ficha
    // antigua solo bloquea si se está ingresando esa fecha (no por tocar otro dato).
    const anterior = idOriginal ? trabajadores.find(t => t.id === idOriginal) : null;
    if(datos.fecha_venc_migratorio && datos.tipo_doc_migratorio !== 'Documento en trámite'
       && datos.fecha_venc_migratorio < hoyISO()
       && (!anterior || anterior.fecha_venc_migratorio !== datos.fecha_venc_migratorio || anterior.tipo_doc_migratorio !== datos.tipo_doc_migratorio)){
      return { ok:false, mensaje:`El documento migratorio venció el ${datos.fecha_venc_migratorio.split('-').reverse().join('-')}. Si está renovando, elige "Documento en trámite" y escribe el N° del comprobante; si ya lo renovó, pon la nueva fecha.` };
    }
  }

  return { ok:true };
}

/* RP-009: la fecha de vencimiento solo es obligatoria para estas situaciones */
function _fechaVencMigratorioObligatoria(tipo){
  return tipo === 'Residencia Temporal' || tipo === 'Prórroga / Ampliación de Residencia (180 días)';
}

/* RP-008: estado automático del documento migratorio, calculado desde la fecha de vencimiento */
/* RP-008: estado del documento migratorio. Delega en _calcularSemaforo() (trabajadores.js)
   para que Registro Personal, Trabajadores y Alertas usen siempre el mismo criterio. */
function estadoDocumentoMigratorio(fecha){
  if(!fecha) return { texto:'Sin fecha', color:'var(--texto3)', emoji:'⚪' };
  const sem = _calcularSemaforo(fecha);
  const txt = new Date(fecha+'T12:00:00').toLocaleDateString('es-CL');
  const map = {
    negro:    { texto:`${txt} · Vencido`,               color:'#dc2626', emoji:'⚫' },
    rojo:     { texto:`${txt} · Vence pronto`,          color:'#dc2626', emoji:'🔴' },
    amarillo: { texto:`${txt} · Vigente (iniciar trámite)`, color:'#d97706', emoji:'🟡' },
    verde:    { texto:`${txt} · Vigente`,               color:'#16a34a', emoji:'🟢' },
  };
  return map[sem] || map.verde;
}

// buscarPorRUT() eliminada (Hallazgo Grande #7) — perdió utilidad al
// existir ya "Editar ficha" en Trabajadores, que hace exactamente lo
// mismo desde el lugar correcto.

/* ✅ 20-12-2026 — Nombre en 3 campos. El nombre completo (t.nombre) se arma
   solo y lo siguen usando contratos, liquidaciones, finiquitos y la App. */
function _componerNombreFicha(){
  const v = id => (document.getElementById(id)?.value || '').trim().replace(/\s+/g, ' ');
  const n = document.getElementById('m-nombre');
  if(n) n.value = [v('m-nombres'), v('m-ap-paterno'), v('m-ap-materno')].filter(Boolean).join(' ');
}

/* Nombres y apellidos de una ficha: los guardados, o separados desde el
   nombre completo (fichas antiguas). sugerido=true si se separaron solos. */
function partesNombreTrabajador(t){
  if((t?.apellido_paterno || '').trim()){
    let nombres = (t.nombres || '').trim();
    if(!nombres && typeof _nombresPrevired === 'function') nombres = _nombresPrevired(t);
    return { nombres, paterno: t.apellido_paterno.trim(), materno: (t.apellido_materno || '').trim(), sugerido: false };
  }
  const p = String(t?.nombre || '').trim().split(/\s+/).filter(Boolean);
  if(p.length >= 3) return { nombres: p.slice(0, -2).join(' '), paterno: p[p.length-2], materno: p[p.length-1], sugerido: true };
  if(p.length === 2) return { nombres: p[0], paterno: p[1], materno: '', sugerido: true };
  return { nombres: p.join(' '), paterno: '', materno: '', sugerido: !!p.length };
}

/* Opciones de Salud: Fonasa + cada isapre por su nombre (Previred y el LRE
   necesitan el nombre). */
function _poblarSaludFicha(){
  const sel = document.getElementById('m-salud');
  if(!sel || sel.dataset.isapres) return;
  const isapres = (typeof PREVIRED_ISAPRES !== 'undefined') ? PREVIRED_ISAPRES : [];
  isapres.forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
  sel.dataset.isapres = '1';
}
const esIsapre = v => String(v || '').toLowerCase().includes('isapre');

function cargarEnFormulario(t){
  const set = (id,v) => { const el=document.getElementById(id); if(el) el.value=v||''; };
  set('m-rut',           t.rut);
  const pn = partesNombreTrabajador(t);
  set('m-nombres', pn.nombres); set('m-ap-paterno', pn.paterno); set('m-ap-materno', pn.materno);
  _componerNombreFicha();
  const avisoAp = document.getElementById('aviso-apellidos-sugeridos');
  if(avisoAp) avisoAp.style.display = pn.sugerido ? '' : 'none';
  set('m-fecha-nac',     t.fecha_nacimiento);

  // ✅ Sexo primero, y regenerar las listas de Cargo/Estado Civil según
  // corresponda ANTES de fijar sus valores — si no hay sexo guardado
  // (registros de antes de este cambio), quedan en forma masculina por
  // defecto, igual que el resto del sistema.
  set('m-sexo', t.sexo);
  _actualizarListasPorSexo();

  // RP-015: trabajadores importados/creados antes de este cambio pueden
  // traer el Estado Civil en formato viejo con "/a" (ej. "Soltero/a") —
  // se normaliza a la forma correcta según el Sexo ya cargado arriba.
  const mapCivilLegacy = {'Soltero/a':'Soltero','Casado/a':'Casado','Divorciado/a':'Divorciado','Viudo/a':'Viudo'};
  const civilBase = mapCivilLegacy[t.estado_civil] || t.estado_civil;
  const filaCivil = ESTADO_CIVIL_PARES.find(p => p.includes(civilBase));
  set('m-estado-civil', filaCivil ? filaCivil[t.sexo === 'Mujer' ? 1 : 0] : civilBase);

  set('m-correo',        t.correo_electronico);
  const chkSinCorreo = document.getElementById('m-sin-correo');
  if(chkSinCorreo){ chkSinCorreo.checked = !!t.sin_correo && !t.correo_electronico; _onSinCorreo(); }
  { const pd = typeof partesDomicilio === 'function' ? partesDomicilio(t) : { calle: t.domicilio || '' };
    set('m-dom-calle', pd.calle); set('m-dom-numero', pd.numero); set('m-dom-comuna', pd.comuna); }
  set('m-afp',           typeof nombreAfp === 'function' ? nombreAfp(t.afiliacion_afp) : t.afiliacion_afp);
  // Salud: fichas antiguas con "Isapre" genérica → se usa el nombre guardado
  // en Previred (isapre_nombre) o queda una opción temporal para elegir cuál.
  _poblarSaludFicha();
  const selSalud = document.getElementById('m-salud');
  let salud = t.sistema_salud || '';
  if(salud === 'Isapre' && t.isapre_nombre) salud = t.isapre_nombre;
  if(selSalud && salud && ![...selSalud.options].some(o => o.value === salud)){
    const o = document.createElement('option'); o.value = salud; o.dataset.temporal = '1';
    o.textContent = salud === 'Isapre' ? 'Isapre (elige cuál)' : salud;
    selSalud.appendChild(o);
  }
  set('m-salud', salud);
  set('m-plan-isapre', t.plan_isapre_uf ? String(t.plan_isapre_uf).replace('.', ',') : '');
  const chkPensionado = document.getElementById('m-pensionado-invalidez');
  if(chkPensionado) chkPensionado.checked = !!t.pensionado_invalidez_parcial;
  set('m-cargas-simples', t.cargas_simples || '');
  set('m-cargas-maternales', t.cargas_maternales || '');
  set('m-cargas-invalidez', t.cargas_invalidez || '');
  set('m-tramo-af', t.tramo_asig_familiar || '');
  set('m-fecha-ingreso', t.fecha_ingreso);

  // Nacionalidad — verificar si es una opción del select o valor libre
  const nacSelect = document.getElementById('m-nacionalidad');
  if(nacSelect){
    const opciones = [...nacSelect.options].map(o => o.value);
    if(t.nacionalidad && opciones.includes(t.nacionalidad)){
      nacSelect.value = t.nacionalidad;
      // Limpiar campo "otro"
      const otroCampo = document.getElementById('m-otra-nac');
      if(otroCampo) otroCampo.value = '';
    } else if(t.nacionalidad){
      // Nacionalidad no está en las opciones — usar "otro"
      nacSelect.value = 'otro';
      const otroCampo = document.getElementById('m-otra-nac');
      if(otroCampo) otroCampo.value = t.nacionalidad;
    }
  }

  // Cargo
  const cargoSel = document.getElementById('m-cargo');
  if(cargoSel){
    const opciones = [...cargoSel.options].map(o => o.value);
    if(t.funcion_cargo && !opciones.includes(t.funcion_cargo)){
      cargoSel.value = 'otro';
      const otroInput = document.getElementById('cargo-otro');
      if(otroInput) otroInput.value = t.funcion_cargo;
    } else {
      cargoSel.value = t.funcion_cargo || '';
    }
  }

  // Empresa contratista (empresa propia empleadora)
  const cont = document.getElementById('m-empresa-contratista');
  if(cont) cont.value = t.empresa_propia_id || '';

  // Mandante eliminado de este formulario — vive en Contrato (ver
  // findMandante() en core.js, que ahora resuelve desde el Contrato
  // vigente vía la sincronización que hace contratos.js al guardar).

  // Campos migratorios — cargar ANTES de llamar mostrarCamposMigratorios
  const selTipoDoc = document.getElementById('m-tipo-doc-mig');
  if(selTipoDoc) selTipoDoc.value = t.tipo_doc_migratorio || '';
  const numDoc = document.getElementById('m-num-doc-mig');
  if(numDoc) numDoc.value = t.num_doc_migratorio || '';
  const fechaVenc = document.getElementById('m-fecha-venc-mig');
  if(fechaVenc) fechaVenc.value = t.fecha_venc_migratorio || '';

  // Disparar manualmente las funciones de visibilidad
  evaluarCampos();
  mostrarCamposMigratorios(); // muestra/oculta bloque migratorio según nacionalidad
  onCambioTipoDocMig();       // muestra/oculta fecha de vencimiento según tipo doc

  // RP-001/002: marcar que estamos EDITANDO este trabajador (por ID, no por RUT)
  const idField = document.getElementById('m-rut-original');
  if(idField) idField.value = t.id;

  document.getElementById('btn-guardar-txt').textContent = 'Actualizar trabajador';
  _actualizarFichaPreviewRegistro();
}

/* Casilla "no tiene correo": deshabilita y vacía el campo correo. */
function _onSinCorreo(){
  const chk = document.getElementById('m-sin-correo'), inp = document.getElementById('m-correo');
  if(!chk || !inp) return;
  if(chk.checked) inp.value = '';
  inp.disabled = chk.checked;
  inp.placeholder = chk.checked ? 'Sin correo' : 'correo@ejemplo.com';
}

function limpiarFormulario(){
  document.getElementById('form-trabajador').reset();
  if(typeof _onSinCorreo === 'function') _onSinCorreo();
  const fichaRec = document.getElementById('m-ficha-recibida'); if(fichaRec) fichaRec.value = '';
  const bannerRec = document.getElementById('banner-ficha-recibida'); if(bannerRec) bannerRec.style.display = 'none';
  const avisoAp = document.getElementById('aviso-apellidos-sugeridos'); if(avisoAp) avisoAp.style.display = 'none';
  document.querySelectorAll('#m-salud option[data-temporal]').forEach(o => o.remove());
  const nOcu = document.getElementById('m-nombre'); if(nOcu) nOcu.value = '';
  const idField = document.getElementById('m-rut-original');
  if(idField) idField.value='';
  document.getElementById('btn-guardar-txt').textContent='Registrar trabajador';
  // ✅ Corregido — el select de Estado Civil (y Cargo/Nacionalidad) trae
  // hardcodeadas solo las formas masculinas en el HTML; las femeninas
  // recién se generan al tocar "Sexo" (_actualizarListasPorSexo). Si el
  // usuario completaba el formulario sin ese orden exacto (ej. elegía
  // Estado Civil antes que Sexo), "Soltera" ni siquiera existía todavía
  // como opción — y al elegir Sexo después, la lista se reconstruía sin
  // nada que conservar, quedando vacía para siempre sin ningún aviso.
  // Ahora se regenera apenas se abre/limpia el formulario, para que
  // esté sincronizada desde el arranque sin depender del orden de
  // llenado.
  _actualizarListasPorSexo();
  evaluarCampos();
  _borrarBorrador();
  _actualizarFichaPreviewRegistro();
}

function evaluarCampos(){

  // ✅ Nacionalidad — campo "otro"
  const nacOtro = document.getElementById('nac-otro');
  const nacSelect = document.getElementById('m-nacionalidad');
  if(nacOtro && nacSelect){
    nacOtro.style.display = nacSelect.value === 'otro' ? 'block' : 'none';
  }

  // ✅ Bloque migratorio — siempre sincronizado con nacionalidad
  mostrarCamposMigratorios();

  // ✅ Cargo
  const cargoOtro = document.getElementById('cargo-otro');
  const cargoSelect = document.getElementById('m-cargo');
  if(cargoOtro && cargoSelect){
    cargoOtro.style.display = cargoSelect.value === 'otro' ? 'block' : 'none';
  }

  // ✅ ISAPRE
  const isapreGrupo = document.getElementById('isapre-grupo');
  const saludSelect = document.getElementById('m-salud');
  if(isapreGrupo && saludSelect){
    isapreGrupo.style.display = esIsapre(saludSelect.value) ? 'block' : 'none';
  }
}

function _leerDatosFormularioRegistro(){
  // Formato de textos también al guardar (por si no se salió del campo)
  ['m-nombres','m-ap-paterno','m-ap-materno','m-correo'].forEach(id => { const el = document.getElementById(id); if(el) formatearCampoTexto(el); });
  if(typeof _componerNombreFicha === 'function') _componerNombreFicha();
  let nac=document.getElementById('m-nacionalidad').value;
  if(nac==='otro')nac=document.getElementById('m-otra-nac').value.trim();

  let cargo = document.getElementById('m-cargo').value;
  if(cargo === 'otro') cargo = document.getElementById('cargo-otro').value.trim();

  return {
    rut:               document.getElementById('m-rut').value.trim(),
    nombre:            document.getElementById('m-nombre').value.trim(),
    nombres:           (document.getElementById('m-nombres')?.value || '').trim().replace(/\s+/g, ' '),
    apellido_paterno:  (document.getElementById('m-ap-paterno')?.value || '').trim(),
    apellido_materno:  (document.getElementById('m-ap-materno')?.value || '').trim(),
    nacionalidad:      nac,
    fecha_nacimiento:  document.getElementById('m-fecha-nac').value||null,
    sexo:              document.getElementById('m-sexo')?.value || '',
    estado_civil:      document.getElementById('m-estado-civil').value,
    correo_electronico:document.getElementById('m-sin-correo')?.checked ? null : (document.getElementById('m-correo').value.trim()||null),
    sin_correo:        !!document.getElementById('m-sin-correo')?.checked,
    // ✅ dic 2026 — domicilio en partes; el texto completo lo usan los documentos
    domicilio_calle:   document.getElementById('m-dom-calle').value.trim(),
    domicilio_numero:  document.getElementById('m-dom-numero').value.trim(),
    domicilio_comuna:  (typeof comunaOficial === 'function' && comunaOficial(document.getElementById('m-dom-comuna').value)) || document.getElementById('m-dom-comuna').value.trim(),
    domicilio:         armarDomicilio(document.getElementById('m-dom-calle').value, document.getElementById('m-dom-numero').value, (typeof comunaOficial === 'function' && comunaOficial(document.getElementById('m-dom-comuna').value)) || document.getElementById('m-dom-comuna').value),
    afiliacion_afp:    document.getElementById('m-afp').value,
    sistema_salud:     document.getElementById('m-salud').value,
    isapre_nombre:     esIsapre(document.getElementById('m-salud').value) && document.getElementById('m-salud').value !== 'Isapre' ? document.getElementById('m-salud').value : null,
    plan_isapre_uf:    esIsapre(document.getElementById('m-salud').value) ? ordenarPlanUF(document.getElementById('m-plan-isapre')?.value) : null,
    pensionado_invalidez_parcial: document.getElementById('m-pensionado-invalidez')?.checked || false,
    // ✅ dic 2026 — cargas familiares (asignación familiar)
    cargas_simples:    Math.max(0, parseInt(document.getElementById('m-cargas-simples')?.value) || 0),
    cargas_maternales: Math.max(0, parseInt(document.getElementById('m-cargas-maternales')?.value) || 0),
    cargas_invalidez:  Math.max(0, parseInt(document.getElementById('m-cargas-invalidez')?.value) || 0),
    tramo_asig_familiar: document.getElementById('m-tramo-af')?.value || '',
    empresa_propia_id: document.getElementById('m-empresa-contratista')?.value || '',
    // Mandante eliminado de Registro Personal — se fija al generar el
    // Contrato (contratos.js sincroniza mandante_id — un solo campo,
    // hacia el trabajador cuando corresponda).
    funcion_cargo:     cargo || '',
    fecha_ingreso:     document.getElementById('m-fecha-ingreso')?.value || null,
    estado:            'activo',
    // Campos migratorios
    tipo_doc_migratorio:   document.getElementById('m-tipo-doc-mig')?.value || null,
    num_doc_migratorio:    document.getElementById('m-num-doc-mig')?.value.trim() || null,
    fecha_venc_migratorio: document.getElementById('m-fecha-venc-mig')?.value || null,
  };
}

/* Se dispara al escribir el RUT en Registro Individual. Si ese RUT ya
   existe en el sistema y está inactivo (finiquitado), muestra un aviso
   para reactivarlo en vez de dejar que el usuario intente crear una
   ficha duplicada — el bloqueo de más abajo (validarFormularioTrabajador)
   ya no deja completar el formulario en ese caso de todos modos. */
function detectarReingreso(rutValue){
  const banner = document.getElementById('banner-reingreso');
  if(!banner) return;

  if(!validarRUT(rutValue)){
    banner.style.display = 'none';
    banner.innerHTML = '';
    return;
  }

  const idOriginal = document.getElementById('m-rut-original')?.value || '';
  const existente = trabajadores.find(t => t.rut === rutValue && t.id !== idOriginal);
  if(!existente || existente.estado !== 'inactivo'){
    banner.style.display = 'none';
    banner.innerHTML = '';
    return;
  }

  // Último contrato y último finiquito, para mostrar en qué empresa
  // trabajó y cuándo se finiquitó — sin necesidad de abrir su ficha.
  const ultimoContrato = (contratos||[])
    .filter(c => c.trabajador_rut === rutValue)
    .sort((a,b) => (b.fecha_inicio||'').localeCompare(a.fecha_inicio||''))[0];
  const empresaAnterior = (empresas_propias||[]).find(e => e.id === ultimoContrato?.empresa_propia_id);
  const ultimoFiniquito = (finiquitos_guardados||[])
    .filter(f => f.rut === rutValue)
    .sort((a,b) => (b.fecha_ratificacion||b.fecha_emision||'').localeCompare(a.fecha_ratificacion||a.fecha_emision||''))[0];

  const opcionesEmpresa = (empresas_propias||[])
    .map(e => `<option value="${e.id}" ${e.id===ultimoContrato?.empresa_propia_id?'selected':''}>${e.nombre||e.razon_social}</option>`)
    .join('');

  banner.style.display = 'block';
  banner.innerHTML = `
    <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;padding:12px 14px;margin-bottom:12px;">
      <div style="font-size:13px;color:#1E40AF;margin-bottom:10px;">
        <i class="ti ti-info-circle"></i> <strong>${existente.nombre}</strong> ya existe en el sistema — finiquitado${ultimoFiniquito?.fecha_ratificacion ? ' el '+_fmtFecha(ultimoFiniquito.fecha_ratificacion) : ''}${empresaAnterior ? ' en '+(empresaAnterior.nombre||empresaAnterior.razon_social) : ''}.
      </div>
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;">
        <div class="form-group" style="margin:0;">
          <label style="font-size:11px;">Reingresa con la empresa</label>
          <select id="reingreso-empresa-nueva" style="padding:6px 10px;font-size:13px;">${opcionesEmpresa}</select>
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="reactivarTrabajadorReingreso('${existente.id}')">
          <i class="ti ti-refresh"></i> Reactivar con sus datos
        </button>
      </div>
    </div>`;
}

/* Reactiva a un trabajador ya existente conservando TODOS sus datos —
   no crea una ficha nueva. Actualiza empresa_propia_id a la elegida en
   el banner (puede ser la misma de antes, o una nueva) — sin esto, el
   trabajador quedaba reactivado pero invisible en la lista de
   "pendientes de contrato" de Contratos, porque ese filtro exige que
   empresa_propia_id ya coincida con la empresa elegida ahí. El
   contrato en sí se sigue generando aparte, en Contratos. */
function reactivarTrabajadorReingreso(id){
  const t = trabajadores.find(x => x.id === id);
  if(!t) return;
  const empresaNueva = document.getElementById('reingreso-empresa-nueva')?.value || t.empresa_propia_id;
  const nombreEmpresa = (empresas_propias||[]).find(e => e.id === empresaNueva)?.nombre || '—';
  if(!confirm(`¿Reactivar a ${t.nombre} con ${nombreEmpresa}? Se van a conservar todos sus datos personales — después andá a Contratos para generarle el contrato nuevo.`)) return;

  t.estado = 'activo';
  t.empresa_propia_id = empresaNueva;
  guardarLocal();

  const banner = document.getElementById('banner-reingreso');
  if(banner){ banner.style.display = 'none'; banner.innerHTML = ''; }
  limpiarFormulario();

  toast(`✅ ${t.nombre} reactivado — ahora andá a Contratos para generarle el contrato nuevo`, 'exito');
}

async function guardarTrabajador(e){
  e.preventDefault();
  const idOriginal = document.getElementById('m-rut-original')?.value || '';
  const datos = _leerDatosFormularioRegistro();

  const validacion = validarFormularioTrabajador(datos, idOriginal);
  if(!validacion.ok){ toast(`⚠️ ${validacion.mensaje}`,'error'); return; }

  if(!supabaseClient){
    if(idOriginal){
      // Modo edición: actualizar por ID, nunca por RUT
      const idx = trabajadores.findIndex(t => t.id === idOriginal);
      if(idx >= 0){
        // ✅ Nuevo — si cambia el documento migratorio (tipo, fecha de
        // vencimiento o número) al editar, se registra la renovación
        // como un documento nuevo en la Carpeta Laboral ANTES de pisar
        // el dato en la ficha — mismo problema que ya resolvimos con el
        // EPP: sin esto, cada renovación pisaba la anterior sin dejar
        // ningún rastro de que existió un documento previo. La ficha
        // sigue actualizándose igual que siempre (el semáforo y las
        // alertas la necesitan), esto solo AGREGA el historial.
        const anterior = trabajadores[idx];
        const cambioMigratorio =
          (anterior.fecha_venc_migratorio || anterior.tipo_doc_migratorio || anterior.num_doc_migratorio) &&
          (anterior.fecha_venc_migratorio !== datos.fecha_venc_migratorio ||
           anterior.tipo_doc_migratorio   !== datos.tipo_doc_migratorio   ||
           anterior.num_doc_migratorio    !== datos.num_doc_migratorio);

        if(cambioMigratorio && typeof registrarDocumentoCarpeta === 'function'){
          const fmtMig = v => v ? new Date(v+'T12:00:00').toLocaleDateString('es-CL') : 'sin fecha';
          registrarDocumentoCarpeta({
            trabajador_id:  anterior.id,
            trabajador_rut: datos.rut || anterior.rut,
            empresa_propia_id: datos.empresa_propia_id || anterior.empresa_propia_id || '',
            tipo:           'migratorio',
            subtipo:        'renovacion',
            folio:          'MIG-' + Date.now().toString(36).toUpperCase(),
            fecha_firma:    datos.fecha_venc_migratorio || '',
            descripcion:    `Renovación de documento migratorio — ${anterior.tipo_doc_migratorio||'—'} (vencía ${fmtMig(anterior.fecha_venc_migratorio)}) → ${datos.tipo_doc_migratorio||'—'} (vence ${fmtMig(datos.fecha_venc_migratorio)})`,
          });
        }

        const rutAnterior = trabajadores[idx].rut;
        trabajadores[idx] = {...trabajadores[idx], ...datos};
        // ✅ Paso E3 — si se corrigió el RUT, se actualiza en todos sus
        // registros (contratos, asistencia, bonos, liquidaciones, finiquitos…)
        if(datos.rut && rutAnterior && datos.rut !== rutAnterior && typeof _propagarCambioRut === 'function'){
          guardarLocal();
          const n = _propagarCambioRut(trabajadores[idx].id, rutAnterior, datos.rut);
          if(n) setTimeout(() => toast(`ℹ️ RUT corregido también en ${n} registro${n!==1?'s':''} del trabajador`, 'exito'), 1600);
        }
      }
      // ✅ Fecha de registro (Punto 2 del reporte de Contratos): timestamp
      // automático de cuándo se creó el trabajador, no editable. Solo se
      // fija al crear — nunca se sobreescribe en una edición.
      else trabajadores.push({id: idOriginal, creado_en: new Date().toISOString(), ...datos}); // por si el id venía de un borrador recuperado
    } else {
      // Modo registro nuevo: ya validamos que el RUT no existe, se crea con ID propio
      const nuevoId = crypto.randomUUID();
      // ✅ 20-12-2026 — si viene de una ficha recibida por QR, queda enlazada y aprobada
      const fichaRecId = document.getElementById('m-ficha-recibida')?.value || '';
      trabajadores.push({id: nuevoId, creado_en: new Date().toISOString(), ...datos, ...(fichaRecId ? { origen:'ficha_qr', ficha_recibida_id: fichaRecId } : {})});
      if(fichaRecId && typeof marcarFichaRecibidaAprobada === 'function') marcarFichaRecibidaAprobada(fichaRecId, nuevoId);
    }
    guardarLocal(); limpiarFormulario();
    _cerrarModalEditarTrabajadorSiAbierto();

    const btn = document.getElementById('btn-guardar-trabajador');
    const txt = document.getElementById('btn-guardar-txt');
    if(btn && txt){
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-success');
      txt.textContent = 'Guardado ✅';
      setTimeout(() => {
        btn.classList.remove('btn-success');
        btn.classList.add('btn-primary');
        txt.textContent = 'Registrar trabajador';
      }, 1500);
    }
    toast(`✅ ${datos.nombre} guardado localmente`,'exito'); return;
  }
  try{
    let err;
    if(idOriginal)({error:err}=await supabaseClient.from('trabajadores').update(datos).eq('id',idOriginal));
    else({error:err}=await supabaseClient.from('trabajadores').insert([{id: crypto.randomUUID(), creado_en: new Date().toISOString(), ...datos}]));
    if(err)throw err;
    await cargarDatos(); limpiarFormulario();
    _cerrarModalEditarTrabajadorSiAbierto();
    toast(`✅ ${datos.nombre} ${idOriginal?'actualizado':'registrado'} en la nube`,'exito');
  }catch(err){toast(`❌ Error: ${err.message}`,'error')}
}

/* ════════════════════════════════════════════════════════
   ENCABEZADO DE LA CUADRILLA — Empresa Propia / Cargo
   Mandante eliminado de aquí (Bypass de Mandante) — se elige
   recién al generar el Contrato de cada persona.
   Se elige DESPUÉS de validar el Excel (Opción B) y se confirma
   con el resumen antes de importar de verdad (ver
   abrirConfirmacionRegistroMasivo / confirmarImportacionMasiva).
   ════════════════════════════════════════════════════════ */
let _loteDesdeArchivo = false;   // la plantilla trae Empresa y Cargo por fila
function _loteCompleto(){
  if(_loteDesdeArchivo) return true;
  const ep     = document.getElementById('lote-empresa-propia')?.value || '';
  let   cargo  = document.getElementById('lote-cargo')?.value || '';
  if(cargo === 'otro') cargo = document.getElementById('lote-cargo-otro')?.value.trim() || '';
  return !!(ep && cargo);
}

function _onCambioCargoLote(){
  const sel  = document.getElementById('lote-cargo');
  const otro = document.getElementById('lote-cargo-otro');
  if(otro) otro.style.display = sel?.value === 'otro' ? 'block' : 'none';
  _actualizarEstadoLote();
}

function _actualizarEstadoLote(){
  const btn = document.getElementById('btn-subir-masivo');
  if(btn) btn.disabled = !(_loteCompleto() && datosExcel.length && !(errores || []).length && !(advertencias || []).length);
}

function _clickZonaDropExcel(){
  document.getElementById('archivo-excel').click();
}

/* ✅ 20-12-2026 — todas las filas del archivo con su estado (ok / adv / error),
   para la tabla de vista previa y la "planilla con errores". */
let _filasPreviewExcel = [];
let _nombreArchivoExcel = '';

/* ✅ 20-12-2026 — Validación de TODAS las filas (antes vivía dentro de
   procesarExcel). Se vuelve a correr cada vez que se corrige, confirma o
   quita una fila desde la vista previa, así las reglas son siempre las mismas. */
let _rowsExcelCrudos = [];
let _avisosConfirmados = new Set();
function _validarFilasExcel(){
  const rows = _rowsExcelCrudos;
  const _empresasActivas = (empresas_propias || []).filter(e => e.estado !== 'inactivo');
  const _buscarEmpresaPropia = txt => {
    const v = String(txt || '').trim().toLowerCase();
    if(!v) return null;
    return _empresasActivas.find(e => {
      const rut = (e.rut || '').toLowerCase();
      return (rut && v.includes(rut)) || [e.nombre, e.razon_social].filter(Boolean).some(n => n.toLowerCase() === v || v.startsWith(n.toLowerCase() + ' ·'));
    }) || null;
  };

  // ✅ Opción B (carga masiva): el Excel se valida completo ANTES de
  // pedir Empresa Contratista y Cargo — ese encabezado se pide recién
  // al final, dentro de la previsualización (ver subirMasivo()).
  // Mandante eliminado del encabezado — se define en Contratos.

  const norm = v => (v||'').toString().trim()
    .toLowerCase().replace(/^\w/, c => c.toUpperCase());

  const mapNac   = {'chilena':'Chileno','haitiana':'Haitiano','colombiana':'Colombiano','venezolana':'Venezolano','peruana':'Peruano','boliviana':'Boliviano','argentina':'Argentino','ecuatoriana':'Ecuatoriano','paraguaya':'Paraguayo','paraguayo':'Paraguayo','otra':'Otro','chileno':'Chileno','colombiano':'Colombiano','peruano':'Peruano','boliviano':'Boliviano','venezolano':'Venezolano','ecuatoriano':'Ecuatoriano','haitiano':'Haitiano','argentino':'Argentino','otro':'Otro'};
  const mapCivil = {'soltero':'Soltero','soltera':'Soltera','casado':'Casado','casada':'Casada','divorciado':'Divorciado','divorciada':'Divorciada','viudo':'Viudo','viuda':'Viuda','conviviente':'Conviviente'};
  const mapSexo  = {'hombre':'Hombre','masculino':'Hombre','m':'Hombre','mujer':'Mujer','femenino':'Mujer','f':'Mujer'};
  const mapAfp   = {'habitat':'Habitat','provida':'Provida','capital':'Capital','cuprum':'Cuprum','planvital':'Planvital','modelo':'Modelo','uno':'Uno','no cotiza':'No cotiza'};
  const mapSalud = {'fonasa':'Fonasa','banmedica':'Isapre Banm\u00e9dica','cruz blanca':'Isapre Cruz Blanca','colmena':'Isapre Colmena','consalud':'Isapre Consalud','esencial':'Isapre Esencial','vida tres':'Isapre Vida Tres','isapre banmedica':'Isapre Banm\u00e9dica','isapre cruz blanca':'Isapre Cruz Blanca','isapre colmena':'Isapre Colmena','isapre consalud':'Isapre Consalud'};

  (typeof PREVIRED_ISAPRES !== 'undefined' ? PREVIRED_ISAPRES : []).forEach(n => { mapSalud[n.toLowerCase()] = n; mapSalud[n.toLowerCase().replace(/^isapre /,'')] = n; });

  const normalizar = (val, mapa) => {
    const key = (val||'').toString().trim().toLowerCase();
    return mapa[key] || norm(val);
  };

  const fmtFecha = v => {
    if(!v) return null;
    if(v instanceof Date) return fechaDesdeDate(v);
    const str = v.toString().trim();
    if(!str) return null;
    // ✅ NUEVO — acepta también DD-MM-AAAA / DD/MM/AAAA (el formato
    // que se usa día a día en Chile), sin ambigüedad posible: el
    // año siempre tiene 4 dígitos, y ni el día ni el mes llegan
    // nunca a 4 — así que no hay forma de confundirlos, sea cual
    // sea el orden en que vengan. Si ya viene en AAAA-MM-DD (el
    // formato esperado) se deja igual, sin tocar nada.
    if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(str)) return str;
    const ddmmaaaa = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if(ddmmaaaa){
      const [, dd, mm, aaaa] = ddmmaaaa;
      return `${aaaa}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
    }
    return str; // formato no reconocido — queda igual, la validación de abajo lo rechaza con su mensaje de siempre
  };

  datosExcel = [];
  errores = [];
  advertencias = [];
  const rutsVistosEnArchivo = new Set();
  const trabPorFila = {};

  rows.forEach((row, i) => {
    const fila   = i + 2;
    if(row.__quitada) return;   // quitada desde la vista previa
    const rut    = (row['RUT'] || row['Rut'] || row['rut'] || '').toString().trim();
    // ✅ 20-12-2026 — plantilla nueva: Nombres / Apellido Paterno / Apellido Materno.
    // Plantilla antigua: un solo "Nombre" → los apellidos se separan solos (con aviso).
    const txt = k => (row[k] || '').toString().trim().replace(/\s+/g, ' ');
    let partes;
    if(txt('Nombres') || txt('Apellido Paterno')){
      partes = { nombres: txt('Nombres'), paterno: txt('Apellido Paterno'), materno: txt('Apellido Materno'), sugerido: false };
    } else {
      partes = partesNombreTrabajador({ nombre: txt('Nombre') || txt('NOMBRE') });
    }
    // ✅ 20-12-2026 — "JUAN PÉREZ" o "juan pérez" → "Juan Pérez"
    partes.nombres = formatoNombrePropio(partes.nombres);
    partes.paterno = formatoNombrePropio(partes.paterno);
    partes.materno = formatoNombrePropio(partes.materno);
    const nombre = [partes.nombres, partes.paterno, partes.materno].filter(Boolean).join(' ');

    if(!rut || !nombre){
      errores.push({ fila, nombre: nombre||'(sin nombre)', mensaje:`Falta ${!rut&&!nombre?'RUT y Nombre':!rut?'el RUT':'el Nombre'}`, correccion:'Completa ambas columnas — son obligatorias para poder crear el registro.' });
      return;
    }
    if(!validarRUT(rut)){
      errores.push({ fila, nombre, mensaje:`RUT "${rut}" inválido`, correccion:'Revisa el dígito verificador (después del guion). Ej: 12.345.678-5.' });
      return;
    }
    const yaExiste = trabajadores.find(t => t.rut === rut);
    if(yaExiste){
      errores.push({ fila, nombre, mensaje:`El RUT "${rut}" ya está registrado (${yaExiste.nombre})`, correccion:'Esta fila no se importará para evitar sobrescribir al trabajador existente. Si necesitas actualizar sus datos, hazlo desde "Trabajadores" → "Editar ficha".' });
      return;
    }
    if(rutsVistosEnArchivo.has(rut)){
      errores.push({ fila, nombre, mensaje:`El RUT "${rut}" está repetido dentro de este mismo archivo`, correccion:'Deja una sola fila por trabajador en el Excel y vuelve a subirlo.' });
      return;
    }
    rutsVistosEnArchivo.add(rut);
    if(!partes.nombres || !partes.paterno){
      errores.push({ fila, nombre, mensaje: !partes.nombres ? 'Faltan los Nombres' : 'Falta el Apellido Paterno', correccion:'Completa las columnas Nombres y Apellido Paterno (el materno es opcional).' });
      return;
    }
    // ✅ 20-12-2026 — solo letras en nombres y apellidos; aviso si un campo trae dos apellidos
    if([partes.nombres, partes.paterno, partes.materno].some(nombreConCaracteresInvalidos)){
      errores.push({ fila, nombre, mensaje:'Nombres o apellidos con números o símbolos', correccion:'Deja solo letras en Nombres, Apellido Paterno y Apellido Materno.' });
      return;
    }
    if(!partes.sugerido && pareceDosApellidos(partes.paterno))
      advertencias.push({ fila, nombre, mensaje:`El Apellido Paterno trae dos palabras ("${partes.paterno}")`, correccion:'Si son los dos apellidos, pon el materno en su columna. Si es un apellido compuesto, está bien.' });
    if(!partes.sugerido && pareceDosApellidos(partes.materno))
      advertencias.push({ fila, nombre, mensaje:`El Apellido Materno trae dos palabras ("${partes.materno}")`, correccion:'Revisa que sea solo el apellido materno.' });
    if(txt('Nombres').split(/\s+/).filter(Boolean).length >= 4)
      advertencias.push({ fila, nombre, mensaje:`Nombres con 4 o más palabras ("${partes.nombres}")`, correccion:'Revisa que no incluya los apellidos: van en sus propias columnas.' });
    if(partes.sugerido) advertencias.push({ fila, nombre, mensaje:`Apellidos separados automáticamente: ${partes.paterno}${partes.materno ? ' ' + partes.materno : ''}`, correccion:'Revísalos en la ficha del trabajador. La plantilla nueva trae columnas separadas para Nombres y Apellidos.' });

    const fecha_nacimiento = fmtFecha(row['Fecha Nacimiento'] || row['fecha_nacimiento']);
    if(!fecha_nacimiento){
      errores.push({ fila, nombre, mensaje:'Falta la Fecha de Nacimiento', correccion:'Completa la columna "Fecha Nacimiento" como día-mes-año (ej. 15-05-1990) — es obligatoria.' });
      return;
    }
    const anioNac = parseInt(fecha_nacimiento.split('-')[0], 10);
    if(String(anioNac).length !== 4 || anioNac < 1900 || anioNac > new Date().getFullYear()){
      errores.push({ fila, nombre, mensaje:`Fecha de Nacimiento inválida ("${fecha_nacimiento}")`, correccion:'Revisa que el año tenga 4 dígitos y esté dentro de un rango válido (1900–hoy).' });
      return;
    }

    // ✅ NUEVO — Restricción de edad (Hallazgo Grande #10), adaptada al
    // import masivo: sin confirm() por fila (sería inmanejable con
    // muchos trabajadores), en su lugar bloquea directo bajo 15 años,
    // y deja advertencia (no bloquea) para 15-17 y mayores de 80.
    // ✅ Corregido — reusa _calcularEdadDesde() (mismo bug de zona
    // horaria que el registro individual, ya arreglado ahí).
    const _edadBulk = _calcularEdadDesde(fecha_nacimiento);
    if(_edadBulk < 15){
      errores.push({ fila, nombre, mensaje:`El trabajador tendría ${_edadBulk} años — el Código del Trabajo (Art. 13) prohíbe contratar menores de 15 años`, correccion:'Verifica la Fecha de Nacimiento; si es correcta, esta persona no puede registrarse.' });
      return;
    }
    if(_edadBulk < 18){
      advertencias.push({ fila, nombre, mensaje:`Es menor de edad (${_edadBulk} años)`, correccion:'Requiere autorización expresa de padres/tutor y límites de horario según el Código del Trabajo (Art. 13-16) — verifícalo antes de asignarle contrato.' });
    } else if(_edadBulk > 80){
      advertencias.push({ fila, nombre, mensaje:`Tendría ${_edadBulk} años según la fecha ingresada`, correccion:'Verifica que la Fecha de Nacimiento no tenga un error de tipeo.' });
    }

    const fecha_ingreso = fmtFecha(row['Fecha Ingreso'] || row['fecha_ingreso']);
    if(!fecha_ingreso){
      errores.push({ fila, nombre, mensaje:'Falta la Fecha de Ingreso', correccion:'Completa la columna "Fecha Ingreso" como día-mes-año (ej. 02-11-2026) — es obligatoria.' });
      return;
    }

    const nacionalidad = normalizar(row['Nacionalidad'] || row['NACIONALIDAD'], mapNac);
    const tipo_doc_migratorio   = (row['Situación Migratoria'] || row['Tipo Doc. Migratorio'] || row['tipo_doc_migratorio'] || '').toString().trim();
    // N° de pasaporte o comprobante: solo cuenta en "Documento en trámite" u "Otro" (19-12-2026)
    const num_doc_crudo         = (row['N° Pasaporte o Comprobante'] || row['N° Doc. Migratorio'] || row['num_doc_migratorio'] || '').toString().trim();
    const num_doc_migratorio    = docMigratorioPideNumero(tipo_doc_migratorio) ? num_doc_crudo : '';
    const fecha_venc_migratorio = fmtFecha(row['Fecha Venc. Documento'] || row['fecha_venc_migratorio']);

    if(esNacionalidadExtranjera(nacionalidad)){
      // ✅ 20-12-2026 — documento vencido: no se puede registrar así
      if(fecha_venc_migratorio && tipo_doc_migratorio !== 'Documento en trámite' && /^\d{4}-\d{2}-\d{2}$/.test(fecha_venc_migratorio) && fecha_venc_migratorio < hoyISO()){
        errores.push({ fila, nombre, mensaje:`Documento migratorio vencido el ${fecha_venc_migratorio.split('-').reverse().join('-')}`, correccion:'Si está renovando, elige "Documento en trámite" y escribe el N° del comprobante. Si ya lo renovó, pon la nueva fecha de vencimiento.' });
        return;
      }
      if(_fechaVencMigratorioObligatoria(tipo_doc_migratorio) && !fecha_venc_migratorio){
        errores.push({ fila, nombre, mensaje:`Falta la fecha de vencimiento (obligatoria para "${tipo_doc_migratorio}")`, correccion:'Completa la columna "Fecha Venc. Documento" como día-mes-año (ej. 30-09-2027), o cambia la Situación Migratoria si no corresponde.' });
        return;
      }
      if(!tipo_doc_migratorio){
        advertencias.push({ fila, nombre, mensaje:'Trabajador extranjero sin Situación Migratoria indicada', correccion:'Completa la columna "Tipo Doc. Migratorio" cuando la tengas — mientras tanto se importará sin esa información.' });
      } else if(_fechaVencMigratorioObligatoria(tipo_doc_migratorio) && !fecha_venc_migratorio){
        // ✅ Corregido — antes avisaba "sin fecha de vencimiento" para
        // CUALQUIER extranjero sin esa fecha, incluida Residencia
        // Definitiva, que por diseño NO la necesita (ver
        // _fechaVencMigratorioObligatoria) — generaba una advertencia
        // confusa para un caso perfectamente correcto.
        advertencias.push({ fila, nombre, mensaje:'Trabajador extranjero sin fecha de vencimiento de documento', correccion:'Agrega la fecha en la columna "Fecha Venc. Documento" — mientras falte, el semáforo de vencimiento no mostrará alertas para esta persona.' });
      }
    }

    // RP-014: correo con formato inválido no bloquea la fila — se importa
    // el trabajador igual, pero sin el correo, y queda como advertencia.
    const correoRaw = (row['Correo'] || row['correo_electronico'] || '').toString().trim();
    const correoValido = c => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(c);
    let correo_electronico = formatoCorreo(correoRaw);
    if(correoRaw && !correoValido(correoRaw)){
      advertencias.push({ fila, nombre, mensaje:`Correo "${correoRaw}" con formato inválido`, correccion:'No se importó ese correo (probablemente tiene tildes, ñ o espacios) — agrégalo manualmente después desde el formulario individual.' });
      correo_electronico = '';
    }
    // ✅ 20-12-2026 — columna "No tiene correo" (Sí/No). Con la plantilla nueva el
    // correo es obligatorio salvo "Sí"; con plantillas antiguas (sin la columna) solo avisa.
    const tieneColSinCorreo = Object.prototype.hasOwnProperty.call(row, 'No tiene correo');
    const sin_correo = !correo_electronico && /^s[ií]/i.test(String(row['No tiene correo'] || '').trim());
    if(!correo_electronico && !sin_correo && !correoRaw){
      if(tieneColSinCorreo){
        errores.push({ fila, nombre, mensaje:'Falta el Correo', correccion:'Escribe el correo del trabajador, o elige "Sí" en la columna "No tiene correo".' });
        return;
      }
      advertencias.push({ fila, nombre, mensaje:'Sin correo', correccion:'Agrégalo después en su ficha, o marca "El trabajador no tiene correo".' });
    }

    const sexoRaw = (row['Sexo'] || row['sexo'] || '').toString().trim().toLowerCase();
    const sexo = mapSexo[sexoRaw] || '';
    if(!sexo){
      errores.push({ fila, nombre, mensaje:'Falta el Sexo (Hombre/Mujer)', correccion:'Completa la columna "Sexo" — es obligatoria.' });
      return;
    }

    const civilBase = normalizar(row['Estado Civil'] || row['estado_civil'], mapCivil);
    const filaCivil = ESTADO_CIVIL_PARES.find(p => p.includes(civilBase));
    const estado_civil = filaCivil ? filaCivil[sexo === 'Mujer' ? 1 : 0] : civilBase;

    const trabajador = {
      id:                crypto.randomUUID(),
      rut, nombre,
      nombres:           partes.nombres,
      apellido_paterno:  partes.paterno,
      apellido_materno:  partes.materno,
      nacionalidad,
      fecha_nacimiento,
      sexo,
      estado_civil,
      ...(() => {   // ✅ dic 2026 — Dirección / Número / Comuna (o la columna antigua Domicilio)
        const calle = (row['Dirección'] || row['Direccion'] || '').toString().trim();
        const num   = (row['Número'] || row['Numero'] || '').toString().trim();
        const comRaw= (row['Comuna'] || '').toString().trim();
        const com   = (typeof comunaOficial === 'function' && comunaOficial(comRaw)) || comRaw;
        if(calle || num || com) return { domicilio_calle: calle, domicilio_numero: num, domicilio_comuna: com, domicilio: armarDomicilio(calle, num, com) };
        const viejo = (row['Domicilio'] || '').toString().trim();
        const p = separarDomicilio(viejo);
        return { domicilio_calle: p.calle, domicilio_numero: p.numero, domicilio_comuna: p.comuna, domicilio: viejo };
      })(),
      correo_electronico:correo_electronico || null,
      sin_correo,
      afiliacion_afp:    (typeof nombreAfp === 'function' ? nombreAfp(row['AFP'] || row['afp']) : '') || normalizar(row['AFP']  || row['afp'],   mapAfp),
      sistema_salud:     normalizar(row['Salud']|| row['salud'], mapSalud),
      plan_isapre_uf:    ordenarPlanUF(row['Plan Isapre (UF)']),
      // Si es chileno, lo que venga en las columnas migratorias se ignora
      tipo_doc_migratorio:   esNacionalidadExtranjera(nacionalidad) ? (tipo_doc_migratorio || null) : null,
      num_doc_migratorio:    esNacionalidadExtranjera(nacionalidad) ? (num_doc_migratorio || null) : null,
      fecha_venc_migratorio: esNacionalidadExtranjera(nacionalidad) ? (fecha_venc_migratorio || null) : null,
      // ✅ Empresa Propia y Cargo ya NO se leen aquí — se piden al
      // final, en subirMasivo(), después de validar todo el Excel
      // (Opción B). Mandante y Faena tampoco existen aquí: ambos se
      // definen recién al generar el Contrato de cada persona.
      fecha_ingreso,
      estado:            'activo'
    };

    if(!String(trabajador.sistema_salud||'').toLowerCase().includes('isapre')) trabajador.plan_isapre_uf = null;
    else trabajador.isapre_nombre = trabajador.sistema_salud !== 'Isapre' ? trabajador.sistema_salud : null;
    if(trabajador.sistema_salud === 'Isapre') advertencias.push({ fila, nombre, mensaje:'Dice "Isapre" sin el nombre', correccion:'Elige la Isapre en la ficha del trabajador: Previred y el LRE la exigen.' });

    if(_loteDesdeArchivo){
      const ep = _buscarEmpresaPropia(row['Empresa Contratista']);
      if(!ep){
        errores.push({ fila, nombre, mensaje: row['Empresa Contratista'] ? `La empresa "${row['Empresa Contratista']}" no está registrada en Mis Empresas` : 'Falta la Empresa Contratista', correccion:'Elígela del menú desplegable de la plantilla (descarga una plantilla nueva si registraste la empresa después).' });
        return;
      }
      const cargoTxt = (row['Cargo'] || '').toString().trim();
      if(!cargoTxt){
        errores.push({ fila, nombre, mensaje:'Falta el Cargo', correccion:'Elígelo del menú desplegable de la plantilla.' });
        return;
      }
      const cat = cargoDelCatalogo(cargoTxt);
      if(!cat) advertencias.push({ fila, nombre, mensaje:`El cargo "${cargoTxt}" no está en la lista`, correccion:'Se importa igual, pero sin descripción de labores para el contrato. Si es un error de tipeo, corrígelo en la ficha.' });
      trabajador.empresa_propia_id = ep.id;
      trabajador.funcion_cargo     = cat ? (sexo === 'Mujer' ? cat.f : cat.m) : cargoTxt;
    }

    datosExcel.push(trabajador);
    trabPorFila[fila] = trabajador;
  });

  // Avisos confirmados en la ventana "Corregir" ya no bloquean
  advertencias = advertencias.filter(a => !_avisosConfirmados.has(a.fila));
  _filasPreviewExcel = rows.map((row, i) => ({ row, i })).filter(x => !x.row.__quitada).map(({ row, i }) => {
    const fila = i + 2;
    const errs = errores.filter(e => e.fila === fila), advs = advertencias.filter(a => a.fila === fila);
    return { fila, indice: i, crudo: row, trabajador: trabPorFila[fila] || null, confirmada: _avisosConfirmados.has(fila),
             estado: errs.length ? 'error' : advs.length ? 'adv' : 'ok', mensajes: [...errs, ...advs] };
  });
  _renderPreviewExcel();
}

function procesarExcel(event){
  const file = event.target.files[0];
  if(!file) return;
  _nombreArchivoExcel = file.name || '';

  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const wb   = XLSX.read(e.target.result, {type:'binary', cellDates:true});
      const ws   = hojaDeDatosExcel(wb, 'RUT');
      const rows = XLSX.utils.sheet_to_json(ws, {defval:''})
        // filas sin RUT ni Nombre se ignoran (la plantilla trae la Empresa precargada en 500 filas)
        .filter(r => String(r['RUT'] || r['Rut'] || r['rut'] || '').trim() || String(r['Nombre'] || r['NOMBRE'] || r['Nombres'] || r['Apellido Paterno'] || '').trim());

      if(!rows.length){ toast('\u26a0\ufe0f El archivo est\u00e1 vac\u00edo','error'); return; }

      // ✅ 19-12-2026 — Plantilla nueva: Empresa Contratista y Cargo POR FILA.
      // Si el archivo no trae esas columnas (plantilla antigua), se eligen
      // en pantalla como antes.
      const cabecera = Object.keys(rows[0] || {});
      _loteDesdeArchivo = cabecera.includes('Empresa Contratista') && cabecera.includes('Cargo');
      _rowsExcelCrudos = rows;
      _avisosConfirmados = new Set();
      _validarFilasExcel();

    } catch(err){
      toast('\u274c Error al leer el archivo Excel','error');
      console.error(err);
    }
  };
  reader.readAsBinaryString(file);
}

/* Vista previa: todas las filas, con su estado; bloquea la importación si hay errores. */
let _filtroPreviewExcel = 'todas';
function filtrarPreviewExcel(f){ _filtroPreviewExcel = f; _renderPreviewExcel(); }

function _renderPreviewExcel(){
  const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmt = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') ? f.split('-').reverse().join('-') : (f || '—');
  const crudo = v => v instanceof Date ? fechaDesdeDate(v).split('-').reverse().join('-') : (String(v ?? '').trim() || '—');
  const thead = document.querySelector('#tabla-excel thead');
  const tbody = document.querySelector('#tabla-excel tbody');
  thead.innerHTML = `<tr>
    <th>Fila</th><th>Estado</th><th>RUT</th><th>Nombre</th><th>Nacionalidad</th><th>F. Nacimiento</th><th>Sexo</th><th>Estado Civil</th>
    <th>Domicilio</th><th>Correo</th><th>AFP</th><th>Salud</th><th>Plan (UF)</th><th>F. Ingreso</th>
    ${_loteDesdeArchivo ? '<th>Empresa</th><th>Cargo</th>' : ''}
    <th>Situación Mig.</th><th>N° Pasaporte / Comprob.</th><th>Venc. Doc. Mig.</th>
  </tr>`;
  const visibles = _filtroPreviewExcel === 'problemas' ? _filasPreviewExcel.filter(f => f.estado !== 'ok') : _filasPreviewExcel;
  tbody.innerHTML = visibles.map(f => {
    const t = f.trabajador, c = f.crudo;
    const pill = (f.estado === 'error' ? '<span class="pill-mal">✕ Error</span>' : f.estado === 'adv' ? '<span class="pill-aviso">⚠ Revisar</span>' : `<span class="pill-ok">✓ ${f.confirmada ? 'Confirmada' : 'Lista'}</span>`)
      + (f.estado !== 'ok' ? `<div><button class="btn btn-secondary btn-sm prev-btn-corregir" onclick="abrirCorreccionFilaExcel(${f.indice})"><i class="ti ti-pencil"></i> Corregir</button></div>` : '');
    const notas = f.mensajes.map(m => `<div class="prev-nota ${errores.includes(m) ? 'mal' : 'adv'}">${esc(m.mensaje)}</div>`).join('');
    if(t){
      const estMig = t.fecha_venc_migratorio ? estadoDocumentoMigratorio(t.fecha_venc_migratorio) : null;
      return `<tr class="prev-${f.estado}"${f.estado !== 'ok' ? ` ondblclick="abrirCorreccionFilaExcel(${f.indice})"` : ''}>
        <td>${f.fila}</td><td>${pill}</td>
        <td class="rut-mono">${esc(t.rut)}</td><td><strong>${esc(t.nombre)}</strong>${notas}</td><td>${esc(t.nacionalidad||'—')}</td>
        <td>${fmt(t.fecha_nacimiento)}</td><td>${esc(t.sexo||'—')}</td><td>${esc(t.estado_civil||'—')}</td>
        <td>${esc(t.domicilio||'—')}</td><td>${t.correo_electronico ? esc(t.correo_electronico) : (t.sin_correo ? 'No tiene' : '—')}</td>
        <td>${esc(t.afiliacion_afp||'—')}</td><td>${esc(t.sistema_salud||'—')}</td><td>${t.plan_isapre_uf ? String(t.plan_isapre_uf).replace('.', ',') : '—'}</td>
        <td>${fmt(t.fecha_ingreso)}</td>
        ${_loteDesdeArchivo ? `<td>${esc((empresas_propias.find(e => e.id === t.empresa_propia_id) || {}).nombre || '—')}</td><td>${esc(t.funcion_cargo || '—')}</td>` : ''}
        <td>${esc(t.tipo_doc_migratorio||'—')}</td><td>${esc(t.num_doc_migratorio||'—')}</td>
        <td>${estMig ? `<span style="color:${estMig.color};font-weight:700;">${estMig.texto}</span>` : '—'}</td>
      </tr>`;
    }
    const nom = [c['Nombres'] || c['Nombre'], c['Apellido Paterno'], c['Apellido Materno']].filter(Boolean).join(' ');
    return `<tr class="prev-error" ondblclick="abrirCorreccionFilaExcel(${f.indice})">
      <td>${f.fila}</td><td>${pill}</td>
      <td class="rut-mono">${esc(crudo(c['RUT'] || c['Rut']))}</td><td><strong>${esc(nom || '—')}</strong>${notas}</td><td>${esc(crudo(c['Nacionalidad']))}</td>
      <td>${esc(crudo(c['Fecha Nacimiento']))}</td><td>${esc(crudo(c['Sexo']))}</td><td>${esc(crudo(c['Estado Civil']))}</td>
      <td>${esc(crudo(c['Domicilio'] || armarDomicilio(c['Dirección'], c['Número'], c['Comuna'])))}</td><td>${esc(crudo(c['Correo']))}</td><td>${esc(crudo(c['AFP']))}</td><td>${esc(crudo(c['Salud']))}</td><td>${esc(crudo(c['Plan Isapre (UF)']))}</td>
      <td>${esc(crudo(c['Fecha Ingreso']))}</td>
      ${_loteDesdeArchivo ? `<td>${esc(crudo(String(c['Empresa Contratista'] || '').split(' · ')[0]))}</td><td>${esc(crudo(c['Cargo']))}</td>` : ''}
      <td>${esc(crudo(c['Situación Migratoria']))}</td><td>${esc(crudo(c['N° Pasaporte o Comprobante']))}</td><td>${esc(crudo(c['Fecha Venc. Documento']))}</td>
    </tr>`;
  }).join('');

  const nOk = _filasPreviewExcel.filter(f => f.estado === 'ok').length, nErr = new Set(errores.map(e => e.fila)).size, nAdv = new Set(advertencias.map(a => a.fila)).size;
  const sinProblemas = !nErr && !nAdv;
  document.getElementById('preview-count').innerHTML = `<strong>${nOk}</strong> trabajador${nOk!==1?'es':''} listo${nOk!==1?'s':''}`
    + (nErr ? ` · <span style="color:var(--t-peligro);font-weight:700;">${nErr} con error</span>` : '')
    + (nAdv ? ` · <span style="color:var(--t-aviso);font-weight:700;">${nAdv} aviso${nAdv!==1?'s':''}</span>` : '')
    + (sinProblemas ? ' · <span style="color:var(--t-ok);font-weight:700;">todo listo para importar</span>' : ' — corrígelos para poder importar');
  document.getElementById('seccion-preview').style.display = 'block';
  _renderAvisosImportacion([], []);   // la lista de arriba ya no se usa: cada fila muestra su problema
  const bloqueLote = document.getElementById('bloque-lote-encabezado');
  if(bloqueLote) bloqueLote.style.display = _loteDesdeArchivo ? 'none' : '';
  const bloqueo = document.getElementById('masivo-bloqueo');
  if(bloqueo){
    bloqueo.style.display = sinProblemas ? 'none' : 'flex';
    ['todas','problemas'].forEach(k => document.getElementById(`prev-filtro-${k}`)?.classList.toggle('activo', k === _filtroPreviewExcel));
  }
  // El recuadro de carga se oculta: queda una barra con el archivo y "Cambiar archivo"
  const carga = document.getElementById('masivo-carga'), barra = document.getElementById('masivo-archivo-barra');
  if(carga) carga.style.display = 'none';
  if(barra){ barra.style.display = 'flex'; const n = document.getElementById('masivo-archivo-nombre'); if(n) n.textContent = _nombreArchivoExcel || 'archivo'; }
  _actualizarEstadoLote();
}

/* Vuelve a mostrar el recuadro de carga (Cancelar, Cambiar archivo o después de importar). */
function _mostrarCargaMasiva(){
  _filtroPreviewExcel = 'todas';
  const carga = document.getElementById('masivo-carga'), barra = document.getElementById('masivo-archivo-barra');
  if(carga) carga.style.display = '';
  if(barra) barra.style.display = 'none';
  const bloqueo = document.getElementById('masivo-bloqueo'); if(bloqueo) bloqueo.style.display = 'none';
  _filasPreviewExcel = [];
}
function cambiarArchivoMasivo(){
  cancelarMasivo();
  document.getElementById('archivo-excel')?.click();
}

function _renderAvisosImportacion(errores, advertencias){
  const cont = document.getElementById('preview-avisos');
  if(!cont) return;

  if(!errores.length && !advertencias.length){ cont.innerHTML = ''; return; }

  // ✅ 20-12-2026 — estilo suave: fondo blanco, línea de color a la izquierda; solo la fila y el error en color.
  const bloque = (lista, tipo, titulo) => `<div class="prev-avisos prev-avisos-${tipo}">
      <div class="prev-avisos-tit">${titulo}</div>
      ${lista.map(e => `<div class="prev-aviso-item"><span class="prev-aviso-fila">Fila ${e.fila}${e.nombre ? ` · ${e.nombre}` : ''}:</span> <span class="prev-aviso-msj">${e.mensaje}</span><div class="prev-aviso-corr">${e.correccion}</div></div>`).join('')}
    </div>`;
  let html = '';
  if(errores.length) html += bloque(errores, 'error', `<i class="ti ti-alert-triangle"></i> ${errores.length} fila${errores.length!==1?'s':''} con error`);
  if(advertencias.length) html += bloque(advertencias, 'adv', `<i class="ti ti-info-circle"></i> ${advertencias.length} aviso${advertencias.length!==1?'s':''} — no impiden importar, pero revísalo`);
  cont.innerHTML = html;
}

let _ultimosRutsImportadosMasivo = [];

let _loteEmpresaPropiaPendiente = '';
let _loteCargoPendiente = '';

function subirMasivo(){
  if(!datosExcel.length){ toast('\u26a0\ufe0f No hay datos para importar','error'); return; }

  // ✅ Opción B — el encabezado (Empresa Contratista + Cargo) se valida
  // recién aquí, al confirmar la importación, no antes de subir el Excel.
  if(!_loteCompleto()){
    toast('⚠️ Completa Empresa Contratista y Cargo antes de importar', 'error');
    return;
  }
  const loteEmpresaPropia = _loteDesdeArchivo ? '' : document.getElementById('lote-empresa-propia').value;
  let   loteCargo         = _loteDesdeArchivo ? '' : document.getElementById('lote-cargo').value;
  if(loteCargo === 'otro') loteCargo = document.getElementById('lote-cargo-otro').value.trim();

  // ✅ 20-12-2026 — con errores no se importa nada (antes permitía una importación parcial)
  if((errores||[]).length || (advertencias||[]).length){
    toast('⚠️ Hay filas con error o aviso: corrígelas (botón "Corregir" en cada fila) antes de importar', 'error');
    return;
  }

  // Guardamos el encabezado validado para usarlo al confirmar — los
  // selects podrían limpiarse/cambiar mientras el modal está abierto.
  _loteEmpresaPropiaPendiente = loteEmpresaPropia;
  _loteCargoPendiente = loteCargo;
  abrirConfirmacionRegistroMasivo();
}

/* ✅ Pantalla de confirmación — mismo criterio que Contrato Masivo:
   revisar el resumen (Empresa/Cargo/Trabajadores) antes de confirmar,
   para pescar un encabezado mal elegido antes de importar de verdad. */
function abrirConfirmacionRegistroMasivo(){
  const epObj = empresas_propias.find(e => e.id === _loteEmpresaPropiaPendiente);
  const total = datosExcel.length;

  if(_loteDesdeArchivo){
    // Resumen por empresa y por cargo (vienen fila a fila en el Excel)
    const contar = f => { const m = {}; datosExcel.forEach(t => { const k = f(t); m[k] = (m[k] || 0) + 1; });
      return Object.entries(m).map(([k, n]) => `${k} (${n})`).join(' · '); };
    document.getElementById('conf-reg-masivo-empresa').textContent = contar(t => { const e = empresas_propias.find(x => x.id === t.empresa_propia_id); return e?.nombre || e?.razon_social || '—'; });
    document.getElementById('conf-reg-masivo-cargo').textContent   = contar(t => t.funcion_cargo || '—');
    // Detalle por empresa: cuántos y con qué cargos
    const porEmp = {};
    datosExcel.forEach(t => { (porEmp[t.empresa_propia_id] = porEmp[t.empresa_propia_id] || []).push(t); });
    document.getElementById('conf-reg-masivo-detalle').innerHTML = `<table class="tabla" style="font-size:15px;min-width:0;"><thead><tr><th>Empresa contratista</th><th style="text-align:center;">Trabajadores</th><th>Cargos</th></tr></thead><tbody>${
      Object.entries(porEmp).map(([id, lista]) => {
        const e = empresas_propias.find(x => x.id === id);
        const cargos = {}; lista.forEach(t => { const c = t.funcion_cargo || '—'; cargos[c] = (cargos[c] || 0) + 1; });
        return `<tr><td><strong>${e?.nombre || e?.razon_social || '—'}</strong></td><td style="text-align:center;font-weight:700;">${lista.length}</td><td style="white-space:normal;">${
          Object.entries(cargos).sort((a, b) => b[1] - a[1]).map(([c, n]) => `<span class="pill-cero" style="display:inline-block;margin:2px 4px 2px 0;white-space:nowrap;color:var(--t-tinta);">${c} · ${n}</span>`).join('')}</td></tr>`;
      }).join('')}</tbody></table>`;
    document.getElementById('conf-reg-masivo-detalle').style.display = '';
    document.getElementById('conf-reg-masivo-resumen').style.display = 'none';
    document.getElementById('conf-reg-masivo-frase').textContent   = 'Cada trabajador queda con la empresa y el cargo indicados en su fila del Excel.';
  } else {
    document.getElementById('conf-reg-masivo-detalle').style.display = 'none';
    document.getElementById('conf-reg-masivo-resumen').style.display = '';
    document.getElementById('conf-reg-masivo-empresa').textContent = epObj?.nombre || epObj?.razon_social || '—';
    document.getElementById('conf-reg-masivo-cargo').textContent   = _loteCargoPendiente || '—';
    document.getElementById('conf-reg-masivo-frase').textContent   =
      `Los ${total} trabajador${total!==1?'es':''} ser${total!==1?'án':'á'} contratado${total!==1?'s':''} con este mismo cargo y las mismas condiciones.`;
  }
  document.getElementById('conf-reg-masivo-total').textContent   = total;

  document.getElementById('modal-confirmacion-registro-masivo').style.display = 'flex';
}

function cerrarModalConfirmacionRegistroMasivo(){
  document.getElementById('modal-confirmacion-registro-masivo').style.display = 'none';
}

/* Importación real — recién ocurre al confirmar en el modal de arriba. */
function confirmarImportacionMasiva(){
  const loteEmpresaPropia = _loteEmpresaPropiaPendiente;
  const loteCargo = _loteCargoPendiente;

  let importados = 0;

  let omitidos = 0;
  const rutsImportados = [];
  datosExcel.forEach(trabajador => {
    // Defensa de última hora: si entre la previsualización y ahora alguien ya
    // registró ese RUT (ej. por otra pestaña), no lo sobrescribimos.
    const yaExiste = trabajadores.find(t => t.rut === trabajador.rut);
    if(yaExiste){ omitidos++; return; }
    // Empresa Propia y Cargo recién se aplican ahora, con el encabezado
    // elegido al final (Opción B).
    if(!_loteDesdeArchivo){
      trabajador.empresa_propia_id = loteEmpresaPropia;
      trabajador.funcion_cargo     = loteCargo;
    }
    // ✅ Fecha de registro (Punto 2 del reporte de Contratos) — mismo
    // criterio que el alta individual.
    trabajador.creado_en         = new Date().toISOString();
    trabajadores.push(trabajador);
    rutsImportados.push(trabajador.rut);
    importados++;
  });

  guardarLocal(); poblarSelects();

  cerrarModalConfirmacionRegistroMasivo();

  // ✅ Ya no se abre el modal de "Asignación Masiva" — todo el lote ya
  // quedó asignado desde el encabezado elegido antes de subir. Se deja
  // un "Deshacer" simple como red de seguridad por si la cuadrilla se
  // configuró mal, en vez del modal completo de antes.
  _ultimosRutsImportadosMasivo = rutsImportados;
  let msg = `\u2705 ${importados} trabajador${importados!==1?'es':''} importado${importados!==1?'s':''}`;
  if(omitidos) msg += ` · ${omitidos} omitido${omitidos!==1?'s':''} (RUT ya existente)`;
  toast(msg, 'exito');

  const avisoDeshacer = document.getElementById('lote-aviso-deshacer');
  if(avisoDeshacer && rutsImportados.length){
    avisoDeshacer.style.display = 'flex';
    // ✅ Corregido — el mensaje no decía en qué cargo quedaron, y la
    // pregunta ("¿la cuadrilla quedó mal configurada?") sonaba a que
    // algo estaba mal por defecto, generando dudas incluso cuando la
    // carga salió perfecta. Ahora nombra el cargo, y la pregunta es
    // neutral con dos botones explícitos en vez de una sola salida
    // ("Deshacer") sin forma de decir "está todo bien".
    document.getElementById('lote-aviso-texto').textContent =
      `${rutsImportados.length} trabajador${rutsImportados.length!==1?'es':''} importado${rutsImportados.length!==1?'s':''} ${_loteDesdeArchivo ? 'con la empresa y el cargo de su fila' : 'como ' + loteCargo} — ¿quedó todo correcto?`;
  }

  datosExcel = [];
  errores = [];
  advertencias = [];
  document.getElementById('seccion-preview').style.display = 'none';
  document.getElementById('archivo-excel').value = '';
  const avisos = document.getElementById('preview-avisos');
  if(avisos) avisos.innerHTML = '';
  _mostrarCargaMasiva();
  // Limpiar el encabezado para el próximo archivo, evita arrastrar por
  // error la Empresa/Cargo de un lote anterior a uno nuevo.
  const selEp = document.getElementById('lote-empresa-propia');
  const selCargo = document.getElementById('lote-cargo');
  const otroCargo = document.getElementById('lote-cargo-otro');
  if(selEp) selEp.value = '';
  if(selCargo) selCargo.value = '';
  if(otroCargo){ otroCargo.value = ''; otroCargo.style.display = 'none'; }

  if(typeof cargarTrabajadores === 'function') cargarTrabajadores();
  if(typeof renderContratistas === 'function') renderContratistas();
}

/* ✅ Nuevo — "Sí, está bien": simplemente cierra el aviso, sin tocar
   ningún dato (ya estaban guardados desde que se confirmó el modal de
   importación). Le da al aviso una salida clara además de "Deshacer",
   para que dejar de verlo no dependa de irse del módulo o ignorarlo. */
function confirmarCuadrillaOk(){
  const avisoDeshacer = document.getElementById('lote-aviso-deshacer');
  if(avisoDeshacer) avisoDeshacer.style.display = 'none';
  _ultimosRutsImportadosMasivo = [];
}

/* Deshace la última importación masiva (borra a los recién importados).
   Reemplaza al "Deshacer importación" del modal anterior — mismo
   propósito, versión simplificada acorde al nuevo flujo. */
function deshacerUltimaImportacionMasiva(){
  if(!_ultimosRutsImportadosMasivo.length) return;
  const n = _ultimosRutsImportadosMasivo.length;
  if(!confirm(`¿Deshacer la última importación? Se eliminarán los ${n} trabajador${n!==1?'es':''} recién importado${n!==1?'s':''}. Esta acción no se puede deshacer.`)) return;

  trabajadores = trabajadores.filter(t => !_ultimosRutsImportadosMasivo.includes(t.rut));
  guardarLocal();
  toast(`🗑️ ${n} trabajador${n!==1?'es':''} eliminado${n!==1?'s':''} — importación deshecha`, 'exito');

  _ultimosRutsImportadosMasivo = [];
  const avisoDeshacer = document.getElementById('lote-aviso-deshacer');
  if(avisoDeshacer) avisoDeshacer.style.display = 'none';

  if(typeof cargarTrabajadores === 'function') cargarTrabajadores();
  if(typeof renderContratistas === 'function') renderContratistas();
}

function cancelarMasivo(){
  _mostrarCargaMasiva();
  datosExcel = [];
  errores = [];
  advertencias = [];
  document.getElementById('seccion-preview').style.display = 'none';
  document.getElementById('archivo-excel').value = '';
  const avisos = document.getElementById('preview-avisos');
  if(avisos) avisos.innerHTML = '';
  const selEp = document.getElementById('lote-empresa-propia');
  const selCargo = document.getElementById('lote-cargo');
  const otroCargo = document.getElementById('lote-cargo-otro');
  if(selEp) selEp.value = '';
  if(selCargo) selCargo.value = '';
  if(otroCargo){ otroCargo.value = ''; otroCargo.style.display = 'none'; }
}


// onCambioMandanteRegistro() eliminada — Faena ya no vive en Registro
// Personal (Hallazgo Grande #13). El campo se define recién en Contratos.

/* ── CAMPOS MIGRATORIOS ─────────────────────────────────── */
function mostrarCamposMigratorios(){
  const nac    = document.getElementById('m-nacionalidad')?.value || '';
  const bloque = document.getElementById('bloque-migratorio');
  if(!bloque) return;
  const esExtranjero = esNacionalidadExtranjera(nac);
  bloque.style.display = esExtranjero ? 'block' : 'none';
  onCambioTipoDocMig();
}

function onCambioTipoDocMig(){
  const tipo  = document.getElementById('m-tipo-doc-mig')?.value || '';
  const grupo = document.getElementById('grupo-fecha-venc-mig');
  const nota  = document.getElementById('nota-res-definitiva');
  const lbl   = document.getElementById('lbl-fecha-venc-mig');
  const input = document.getElementById('m-fecha-venc-mig');
  if(!grupo) return;

  grupo.style.display = tipo ? 'block' : 'none';
  // N° de pasaporte/comprobante: solo "Documento en trámite" u "Otro". Si se
  // oculta, el valor que ya tenía la ficha se conserva (no se borra).
  const grupoNum = document.getElementById('grupo-num-doc-mig');
  if(grupoNum) grupoNum.style.display = docMigratorioPideNumero(tipo) ? '' : 'none';
  if(nota) nota.style.display = tipo === 'Residencia Definitiva' ? 'block' : 'none';

  const obligatoria = _fechaVencMigratorioObligatoria(tipo);
  if(input) input.required = obligatoria;
  if(lbl){
    lbl.textContent = tipo === 'Residencia Definitiva'
      ? 'Vencimiento cédula de identidad (opcional)'
      : `Fecha de vencimiento${obligatoria ? ' *' : ' (opcional)'}`;
  }
  _actualizarSemaforoMigratorio();
}

/* RP-008: semáforo en vivo junto al campo, mientras se completa el formulario */
function _actualizarSemaforoMigratorio(){
  const fecha = document.getElementById('m-fecha-venc-mig')?.value;
  const badge = document.getElementById('semaforo-venc-mig');
  if(!badge) return;
  if(!fecha){ badge.innerHTML = ''; return; }
  const est = estadoDocumentoMigratorio(fecha);
  badge.innerHTML = `<span style="color:${est.color};font-weight:600;font-size:12px;">${est.emoji} ${est.texto}</span>`;
}

/* Las funciones del modal "Asignación Masiva" (abrirModalAsignacionMasiva,
   onCambioMandanteAsignacionMasiva, toggleSeleccionarTodosMasivo,
   onCambioCargoAsignacionMasiva, aplicarAsignacionMasiva,
   deshacerImportacionMasiva, cerrarModalAsignacionMasiva) se eliminaron
   por completo — reemplazadas por el encabezado del lote antes de subir
   el Excel (ver _actualizarEstadoLote, _loteCompleto más arriba, y
   deshacerUltimaImportacionMasiva junto a subirMasivo). Hallazgo #12/#13.

/* ════════════════════════════════════════════════════════
   RP-003 — BORRADOR AUTOMÁTICO DEL FORMULARIO
   Guarda el progreso en localStorage mientras se completa el
   formulario, y ofrece recuperarlo si la página se recarga o
   se abandona antes de guardar.
   ════════════════════════════════════════════════════════ */
const _BORRADOR_KEY = 'rp_borrador_trabajador';
const _CAMPOS_BORRADOR = [
  'm-rut','m-nombre','m-nombres','m-ap-paterno','m-ap-materno','m-plan-isapre','m-nacionalidad','m-otra-nac','m-fecha-nac','m-sexo','m-estado-civil',
  'm-correo','m-sin-correo','m-dom-calle','m-dom-numero','m-dom-comuna','m-afp','m-salud','m-pensionado-invalidez','m-empresa-contratista',
  'm-cargas-simples','m-cargas-maternales','m-cargas-invalidez','m-tramo-af',
  'm-cargo','cargo-otro','m-fecha-ingreso',
  'm-tipo-doc-mig','m-num-doc-mig','m-fecha-venc-mig','m-rut-original',
];

function _autoguardarBorrador(){
  // No guardamos borrador mientras se está EDITANDO un trabajador existente —
  // solo protege el registro de uno nuevo, para no mezclar flujos.
  const idOriginal = document.getElementById('m-rut-original')?.value;
  if(idOriginal) return;

  const campos = {};
  let tieneContenido = false;
  _CAMPOS_BORRADOR.forEach(id => {
    const el = document.getElementById(id);
    if(!el) return;
    campos[id] = el.type === 'checkbox' ? el.checked : el.value;
    if(el.type === 'checkbox' ? el.checked : (el.value && id !== 'm-rut-original')) tieneContenido = true;
  });

  if(!tieneContenido){ _borrarBorrador(); return; }

  try{
    Datos.guardar(_BORRADOR_KEY, { campos, ts: Date.now() });
  }catch(e){ /* localStorage lleno o bloqueado — no es crítico, se ignora */ }
}

function _borrarBorrador(){
  try{ Datos.borrar(_BORRADOR_KEY); }catch(e){}
  const banner = document.getElementById('rp-banner-borrador');
  if(banner) banner.remove();
}

function _verificarBorradorPendiente(){
  let guardado;
  try{ guardado = Datos.leer(_BORRADOR_KEY, null); }catch(e){ guardado = null; }
  if(!guardado || !guardado.campos) return;

  const form = document.getElementById('form-trabajador');
  if(!form || document.getElementById('rp-banner-borrador')) return;

  const fecha = new Date(guardado.ts).toLocaleString('es-CL', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
  const nombre = guardado.campos['m-nombre'] || '(sin nombre)';

  const banner = document.createElement('div');
  banner.id = 'rp-banner-borrador';
  banner.style.cssText = 'background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:12px 14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;';
  banner.innerHTML = `
    <div style="font-size:13px;color:#92400E;">
      <i class="ti ti-alert-triangle"></i>
      Tienes un formulario sin guardar (<strong>${nombre}</strong>) del ${fecha}.
    </div>
    <div style="display:flex;gap:8px;">
      <button type="button" class="btn btn-primary btn-sm" onclick="_recuperarBorrador()">Recuperar</button>
      <button type="button" class="btn btn-secondary btn-sm" onclick="_descartarBorrador()">Descartar</button>
    </div>`;
  form.parentNode.insertBefore(banner, form);
}

function _recuperarBorrador(){
  let guardado;
  try{ guardado = Datos.leer(_BORRADOR_KEY, null); }catch(e){ guardado = null; }
  if(!guardado || !guardado.campos) return;

  Object.entries(guardado.campos).forEach(([id, valor]) => {
    const el = document.getElementById(id);
    if(!el) return;
    if(el.type === 'checkbox') el.checked = !!valor;
    else el.value = valor;
  });
  if(typeof _onSinCorreo === 'function') _onSinCorreo();

  // Cargo y Estado Civil dependen del Sexo — se reconstruyen según el
  // Sexo recién restaurado, y se reaplica el valor guardado del borrador
  // (el forEach de arriba pudo no aplicarlo si esa opción todavía no
  // existía en la lista por defecto antes de conocer el Sexo).
  _actualizarListasPorSexo();
  if(guardado.campos['m-cargo']){
    const selCargo = document.getElementById('m-cargo');
    if(selCargo && [...selCargo.options].some(o => o.value === guardado.campos['m-cargo'])){
      selCargo.value = guardado.campos['m-cargo'];
    }
  }
  if(guardado.campos['m-estado-civil']){
    const selCivil = document.getElementById('m-estado-civil');
    if(selCivil && [...selCivil.options].some(o => o.value === guardado.campos['m-estado-civil'])){
      selCivil.value = guardado.campos['m-estado-civil'];
    }
  }

  evaluarCampos();
  mostrarCamposMigratorios();
  onCambioTipoDocMig();
  _actualizarFichaPreviewRegistro();

  const banner = document.getElementById('rp-banner-borrador');
  if(banner) banner.remove();
  toast('✅ Borrador recuperado', 'exito');
}

function _descartarBorrador(){
  if(!confirm('¿Descartar el formulario sin guardar? Esta acción no se puede deshacer.')) return;
  _borrarBorrador();
  toast('🗑️ Borrador descartado', 'exito');
}

function _initBorradorAutosave(){
  const form = document.getElementById('form-trabajador');
  if(!form || form.dataset.borradorInit) return;
  form.dataset.borradorInit = '1';
  form.addEventListener('input', _autoguardarBorrador);
  form.addEventListener('change', _autoguardarBorrador);
  form.addEventListener('input', _actualizarFichaPreviewRegistro);
  form.addEventListener('change', _actualizarFichaPreviewRegistro);
  document.getElementById('m-fecha-venc-mig')?.addEventListener('input', _actualizarSemaforoMigratorio);

  // RP-004: la fecha de nacimiento nunca puede ser futura
  const fechaNac = document.getElementById('m-fecha-nac');
  if(fechaNac) fechaNac.max = hoyISO();

  // ✅ Corregido — mismo motivo que en limpiarFormulario(): en el primer
  // arranque de la página (antes de tocar cualquier botón), el select
  // de Estado Civil todavía tenía solo las opciones masculinas
  // hardcodeadas del HTML. Se sincroniza acá también, para cubrir el
  // primer render, no solo cuando se limpia el formulario después.
  _actualizarListasPorSexo();
  _poblarSaludFicha();

  _verificarBorradorPendiente();
  _actualizarFichaPreviewRegistro(); // primer render (formulario vacío o borrador recuperado)
}

/* Ficha en vivo — reutiliza _renderDatosPersonalesPerfil() (trabajadores.js)
   con los datos que se van completando en el formulario, sin guardar. */
function _actualizarFichaPreviewRegistro(){
  if(typeof _renderDatosPersonalesPerfil !== 'function') return;
  const datos = _leerDatosFormularioRegistro();
  _renderDatosPersonalesPerfil(datos, 'registro-ficha-preview');
}

if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', _initBorradorAutosave);
} else {
  _initBorradorAutosave();
}


// Selectores de cargo desde el catálogo al cargar (Paso A).
try{ _poblarCargosLote(); _actualizarListasPorSexo(); }catch(e){}

/* ════════════════════════════════════════════════════════
   ✅ 20-12-2026 — CORREGIR UNA FILA DEL EXCEL EN PANTALLA
   Ventana flotante con los datos de la fila (mismos menús de la plantilla).
   Al guardar se vuelve a validar el archivo completo con las mismas reglas.
   Avisos: se pueden confirmar ("Confirmo que está bien"). Errores: hay que
   corregirlos o quitar la fila.
   ════════════════════════════════════════════════════════ */
let _filaExcelEnCorreccion = null;

function _isoDesdeCeldaExcel(v){
  if(!v) return '';
  if(v instanceof Date) return fechaDesdeDate(v);
  const t = String(v).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = t.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` : '';
}

function abrirCorreccionFilaExcel(indice){
  const row = _rowsExcelCrudos[indice];
  const f = _filasPreviewExcel.find(x => x.indice === indice);
  if(!row || !f) return;
  _filaExcelEnCorreccion = indice;
  const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const v = k => row[k] instanceof Date ? '' : String(row[k] ?? '').trim();
  const sel = (id, opciones, valor) => {
    const lista = [...opciones];
    if(valor && !lista.includes(valor)) lista.unshift(valor);
    return `<select id="${id}"><option value="">— Elegir —</option>${lista.map(o => `<option${o === valor ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  };
  const eps = (empresas_propias || []).filter(e => e.estado !== 'inactivo');
  const textoEp = e => (typeof _textoEmpresaPlantilla === 'function') ? _textoEmpresaPlantilla(e) : `${e.nombre} · ${e.rut}`;
  const epActual = eps.find(e => { const t = v('Empresa Contratista').toLowerCase(); return t && ((e.rut && t.includes(e.rut.toLowerCase())) || t === String(e.nombre || '').toLowerCase()); });
  const cargos = (typeof CATALOGO_CARGOS !== 'undefined' ? CATALOGO_CARGOS : []).flatMap(c => c.m === c.f ? [c.m] : [c.m, c.f]);
  const civiles = (typeof ESTADO_CIVIL_PARES !== 'undefined' ? ESTADO_CIVIL_PARES.flat() : []).filter((x, i, a) => a.indexOf(x) === i);
  const soloAvisos = f.estado === 'adv';
  const campo = (label, html, ancho) => `<div class="form-group"${ancho ? ` style="grid-column:span ${ancho};"` : ''}><label>${label}</label>${html}</div>`;
  const inp = (id, val, extra = '') => `<input type="text" id="${id}" value="${esc(val)}" ${extra}>`;
  const fecha = (id, val) => `<input type="date" id="${id}" value="${_isoDesdeCeldaExcel(val)}">`;

  let m = document.getElementById('modal-corregir-fila');
  if(!m){
    m = document.createElement('div');
    m.id = 'modal-corregir-fila'; m.className = 'modal-overlay';
    m.onclick = e => { if(e.target === m) cerrarCorreccionFilaExcel(); };
    document.body.appendChild(m);
  }
  m.innerHTML = `<div class="corr-fila-caja">
    <div class="corr-fila-cab">
      <div style="font-size:17px;font-weight:700;">Corregir fila ${f.fila}</div>
      <button class="btn btn-secondary btn-sm" onclick="cerrarCorreccionFilaExcel()"><i class="ti ti-x"></i></button>
    </div>
    <div class="corr-fila-problemas">${f.mensajes.map(x => `<div class="${errores.includes(x) ? 'mal' : 'adv'}"><strong>${esc(x.mensaje)}</strong><div>${esc(x.correccion)}</div></div>`).join('')}</div>
    <div class="corr-fila-grid">
      ${campo('RUT *', inp('cf-rut', v('RUT') || v('Rut')))}
      ${campo('Nombres *', inp('cf-nombres', v('Nombres') || v('Nombre')))}
      ${campo('Apellido paterno *', inp('cf-paterno', v('Apellido Paterno')))}
      ${campo('Apellido materno', inp('cf-materno', v('Apellido Materno')))}
      ${campo('Nacionalidad *', sel('cf-nac', typeof NACIONALIDADES_PLANTILLA !== 'undefined' ? NACIONALIDADES_PLANTILLA : [], v('Nacionalidad')))}
      ${campo('Fecha nacimiento *', fecha('cf-fnac', row['Fecha Nacimiento']))}
      ${campo('Sexo *', sel('cf-sexo', ['Hombre','Mujer'], v('Sexo')))}
      ${campo('Estado civil *', sel('cf-civil', civiles, v('Estado Civil')))}
      ${(() => { const p = v('Dirección') || v('Número') || v('Comuna') ? { calle: v('Dirección'), numero: v('Número'), comuna: v('Comuna') } : separarDomicilio(v('Domicilio'));
        return campo('Dirección', inp('cf-dom-calle', p.calle)) + campo('Número', inp('cf-dom-num', p.numero)) + campo('Comuna', inp('cf-dom-com', p.comuna, 'data-fmt="comuna"')); })()}
      ${campo('Correo', inp('cf-correo', v('Correo')))}
      ${campo('&nbsp;', `<label class="corr-chk"><input type="checkbox" id="cf-sin-correo"${/^s[ií]/i.test(v('No tiene correo')) ? ' checked' : ''}> No tiene correo</label>`)}
      ${campo('AFP *', sel('cf-afp', typeof AFP_PLANTILLA !== 'undefined' ? AFP_PLANTILLA : [], v('AFP')))}
      ${campo('Salud *', sel('cf-salud', typeof SALUD_PLANTILLA === 'function' ? SALUD_PLANTILLA() : ['Fonasa'], v('Salud')))}
      ${campo('Plan Isapre (UF)', inp('cf-plan', String(v('Plan Isapre (UF)')).replace('.', ','), 'inputmode="decimal"'))}
      ${campo('Fecha ingreso *', fecha('cf-fing', row['Fecha Ingreso']))}
      ${campo('Empresa contratista *', sel('cf-emp', eps.map(textoEp), epActual ? textoEp(epActual) : v('Empresa Contratista')), 2)}
      ${campo('Cargo *', sel('cf-cargo', cargos, v('Cargo')), 2)}
      ${campo('Situación migratoria', sel('cf-mig', typeof SITUACION_MIG_PLANTILLA !== 'undefined' ? SITUACION_MIG_PLANTILLA : [], v('Situación Migratoria')), 2)}
      ${campo('N° pasaporte o comprobante', inp('cf-numdoc', v('N° Pasaporte o Comprobante')))}
      ${campo('Vencimiento documento', fecha('cf-venc', row['Fecha Venc. Documento']))}
    </div>
    ${soloAvisos ? `<label class="corr-chk corr-confirmar"><input type="checkbox" id="cf-confirmo"> <span><strong>Confirmo que está bien</strong> — el dato es correcto (por ejemplo, un apellido compuesto) y se importa tal cual.</span></label>` : ''}
    <div class="corr-fila-pie">
      <button class="btn btn-danger btn-sm" onclick="quitarFilaExcel()"><i class="ti ti-trash"></i> Quitar fila</button>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-secondary btn-sm" onclick="cerrarCorreccionFilaExcel()">Cancelar</button>
        <button class="btn btn-primary btn-sm" onclick="guardarCorreccionFilaExcel()"><i class="ti ti-check"></i> Guardar y revisar</button>
      </div>
    </div>
  </div>`;
  m.style.display = 'flex';
}

function cerrarCorreccionFilaExcel(){
  const m = document.getElementById('modal-corregir-fila');
  if(m) m.style.display = 'none';
  _filaExcelEnCorreccion = null;
}

function guardarCorreccionFilaExcel(){
  const i = _filaExcelEnCorreccion;
  const row = _rowsExcelCrudos[i];
  if(!row) return;
  const g = id => (document.getElementById(id)?.value ?? '').trim();
  const fila = i + 2;
  Object.assign(row, {
    'RUT': g('cf-rut'), 'Nombres': g('cf-nombres'), 'Apellido Paterno': g('cf-paterno'), 'Apellido Materno': g('cf-materno'),
    'Nacionalidad': g('cf-nac'), 'Fecha Nacimiento': g('cf-fnac'), 'Sexo': g('cf-sexo'), 'Estado Civil': g('cf-civil'),
    'Domicilio': '', 'Dirección': g('cf-dom-calle'), 'Número': g('cf-dom-num'), 'Comuna': g('cf-dom-com'), 'Correo': document.getElementById('cf-sin-correo')?.checked ? '' : g('cf-correo'),
    'No tiene correo': document.getElementById('cf-sin-correo')?.checked ? 'Sí' : '',
    'AFP': g('cf-afp'), 'Salud': g('cf-salud'), 'Plan Isapre (UF)': g('cf-plan'), 'Fecha Ingreso': g('cf-fing'),
    'Empresa Contratista': g('cf-emp'), 'Cargo': g('cf-cargo'),
    'Situación Migratoria': g('cf-mig'), 'N° Pasaporte o Comprobante': g('cf-numdoc'), 'Fecha Venc. Documento': g('cf-venc'),
  });
  if('Nombre' in row) row['Nombre'] = '';   // plantilla antigua: ya vienen separados
  if(document.getElementById('cf-confirmo')?.checked) _avisosConfirmados.add(fila);
  else _avisosConfirmados.delete(fila);
  _validarFilasExcel();
  cerrarCorreccionFilaExcel();
  const f = _filasPreviewExcel.find(x => x.indice === i);
  if(f && f.estado === 'ok') toast(`✅ Fila ${fila} corregida`, 'exito');
  else if(f) toast(`⚠️ La fila ${fila} todavía tiene un problema: ${f.mensajes[0]?.mensaje || ''}`, 'error');
}

function quitarFilaExcel(){
  const i = _filaExcelEnCorreccion;
  const row = _rowsExcelCrudos[i];
  if(!row) return;
  if(!confirm(`¿Quitar la fila ${i + 2} de esta carga? Ese trabajador no se importará.`)) return;
  row.__quitada = true;
  _validarFilasExcel();
  cerrarCorreccionFilaExcel();
  toast(`Fila ${i + 2} quitada de la carga`);
}
