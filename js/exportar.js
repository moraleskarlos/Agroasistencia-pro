/* ════════════════════════════════════════════════════════
   EXPORTAR.JS — Todas las funciones de exportación Excel
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

/* ── 1. NÓMINA DE TRABAJADORES ─────────────────────────── */
function exportarTrabajadoresExcel(){
  if(typeof cargarContratos === 'function') cargarContratos();
  // Lo que muestra la lista (con sus filtros); si hay marcados, solo esos.
  const base = typeof _listaTrabajadoresFiltrada === 'function' ? _listaTrabajadoresFiltrada() : trabajadores.slice();
  const marcados = typeof _idsMarcadosTrab === 'function' ? new Set(_idsMarcadosTrab()) : new Set();
  const lista = marcados.size ? base.filter(t => marcados.has(t.id)) : base;
  if(!lista.length){ toast('⚠️ No hay trabajadores para descargar con estos filtros', 'error'); return; }

  const hoy = hoyISO();
  const fmt = v => v ? fmtFecha(v) : '';
  const edad = f => {
    if(!f) return '';
    const [a, m, d] = f.split('-').map(Number); const [ha, hm, hd] = hoy.split('-').map(Number);
    return ha - a - ((hm < m || (hm === m && hd < d)) ? 1 : 0);
  };
  const TIPO = { temporada:'Temporada', plazo_fijo:'Plazo fijo', indefinido:'Indefinido', obra_faena:'Obra o faena' };
  const MEDIO = { efectivo:'Efectivo', transferencia:'Transferencia', cheque:'Cheque / vale vista' };
  const estadoContrato = c => {
    if(!c) return 'Sin contrato';
    if(c.tipo !== 'indefinido' && c.fecha_termino && c.fecha_termino < hoy) return 'Terminado';
    if(c.tipo !== 'indefinido' && c.fecha_termino){
      const en30 = new Date(hoy + 'T12:00:00'); en30.setDate(en30.getDate() + 30);
      if(c.fecha_termino <= en30.toISOString().slice(0,10)) return 'Por vencer';
    }
    return 'Vigente';
  };

  const data = lista.map(t => {
    const empEmpleadora = getEmpresaEmpleadora(t.empresa_propia_id);
    const c = typeof _contratoVigenteTrabajador === 'function' ? _contratoVigenteTrabajador(t.id) : null;
    const mandante = (c?.mandante_actual_id && (empresas || []).find(e => e.id === c.mandante_actual_id)) || findMandante(t);
    const partes = partesNombreTrabajador(t);
    const sueldo = c ? (c.sueldo_actual || c.sueldo_monto) : '';
    const ultEpp = (carpeta || []).filter(d => _mismoTrabajador(d.trabajador_id, t.id) && d.tipo === 'epp_riohs_irl' && d.subtipo === 'entrega')
      .sort((a, b) => (b.fecha_firma || '').localeCompare(a.fecha_firma || ''))[0];
    const extranjero = esNacionalidadExtranjera(t.nacionalidad);
    return {
      'Empresa Contratista':   empEmpleadora?.razon_social || empEmpleadora?.nombre || '',
      'RUT Empresa':           empEmpleadora?.rut || '',
      RUT:                     t.rut,
      'Nombre Completo':       t.nombre,
      Nombres:                 partes.nombres,
      'Apellido Paterno':      partes.paterno,
      'Apellido Materno':      partes.materno,
      Sexo:                    t.sexo || '',
      'Fecha Nacimiento':      fmt(t.fecha_nacimiento),
      Edad:                    edad(t.fecha_nacimiento),
      Nacionalidad:            t.nacionalidad || '',
      'Estado Civil':          t.estado_civil || '',
      Domicilio:               t.domicilio || '',
      Correo:                  t.correo_electronico || (t.sin_correo ? 'No tiene' : ''),
      AFP:                     t.afiliacion_afp || '',
      Salud:                   (t.sistema_salud === 'Isapre' && t.isapre_nombre) ? t.isapre_nombre : (t.sistema_salud || ''),
      'Plan Isapre (UF)':      t.plan_isapre_uf || '',
      Pensionado:              t.pensionado_invalidez_parcial ? 'Sí (invalidez parcial)' : 'No',
      'Tipo Doc. Migratorio':  extranjero ? (t.tipo_doc_migratorio || '') : '',
      'N° Doc. Migratorio':    extranjero ? (t.num_doc_migratorio || '') : '',
      'Vencimiento Doc.':      extranjero ? fmt(t.fecha_venc_migratorio) : '',
      'Empresa Mandante':      mandante?.nombre || '',
      'RUT Mandante':          mandante?.rut || '',
      Faena:                   c ? (c.faena_actual || c.nombre_faena || '') : '',
      Cargo:                   t.funcion_cargo || '',
      'Fecha Ingreso':         fmt(t.fecha_ingreso),
      Estado:                  t.estado === 'activo' ? 'Activo' : 'Inactivo',
      'Fecha de Baja':         fmt(t.fecha_baja),
      'Motivo de Baja':        t.motivo_baja || '',
      'N° Contrato':           c?.numero_contrato || '',
      'Tipo Contrato':         c ? (TIPO[c.tipo] || c.tipo || '') : '',
      'Inicio Contrato':       fmt(c?.fecha_inicio),
      'Término Contrato':      c ? (c.tipo === 'indefinido' ? 'Indefinido' : fmt(c.fecha_termino)) : '',
      'Estado Contrato':       estadoContrato(c),
      'Horas Semanales':       c?.horas_semanales || '',
      'Forma de Pago':         c ? ({ mensual:'Mensual', diaria:'Diaria (Jornal)' }[c.tipo_remuneracion] || c.tipo_remuneracion || '') : '',
      'Sueldo Actual':         sueldo ? '$' + parseInt(sueldo).toLocaleString('es-CL') : '',
      'Medio de Pago':         c ? (MEDIO[c.medio_pago] || 'Efectivo') : '',
      'Última Entrega EPP':    ultEpp ? `${fmt(ultEpp.fecha_firma)} — ${(ultEpp.descripcion || '').replace(/^Entrega de EPP — /, '')}` : '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = Object.keys(data[0]).map(key => {
    const maxLen = Math.max(key.length, ...data.map(row => String(row[key] ?? '').length));
    return { wch: Math.min(Math.max(maxLen + 2, 10), 40) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Trabajadores');
  XLSX.writeFile(wb, `Nomina_${fmtFecha(hoy)}.xlsx`);
  toast(`✅ Excel descargado con ${data.length} ${data.length === 1 ? 'trabajador' : 'trabajadores'}`, 'exito');
}

/* ── 1b. NÓMINA DE TRABAJADORES EXTRANJEROS ────────────── */
function exportarExtranjerosExcel(){
  // Lo que muestra la tabla de Extranjeros (con sus filtros y tarjeta elegida)
  if(typeof renderTablaExtranjeros === 'function') renderTablaExtranjeros();
  const extranjeros = (typeof _extListaActual !== 'undefined' && _extListaActual) ? _extListaActual : trabajadores.filter(t => esNacionalidadExtranjera(t.nacionalidad));
  if(!extranjeros.length){ toast('⚠️ No hay trabajadores extranjeros para descargar con estos filtros', 'error'); return; }

  const ESTADO = { verde:'Vigente', amarillo:'Iniciar trámite', rojo:'Urgente', negro:'Vencido', gris:'Falta la fecha', definitiva:'Definitiva (no vence)', tramite:'En trámite' };
  const data = extranjeros.map(t => {
    const mandante = findMandante(t);
    const empEmpleadora = getEmpresaEmpleadora(t.empresa_propia_id);
    const sem = typeof _semaforoDocMig === 'function' ? _semaforoDocMig(t) : _calcularSemaforo(t.fecha_venc_migratorio);
    const conFecha = t.fecha_venc_migratorio && !['definitiva','tramite'].includes(sem);
    const dias = conFecha && typeof _diasHastaFecha === 'function' ? _diasHastaFecha(t.fecha_venc_migratorio) : '';
    return {
      RUT:                     t.rut,
      'Nombre Completo':       t.nombre,
      Nacionalidad:            t.nacionalidad || '',
      'Situación Migratoria':  t.tipo_doc_migratorio || '',
      'N° Documento':          t.num_doc_migratorio || '',
      'Fecha Vencimiento':     conFecha ? fmtFecha(t.fecha_venc_migratorio) : '',
      'Días Restantes':        dias,
      'Estado Documento':      ESTADO[sem] || '',
      'Empresa Contratista':   empEmpleadora?.razon_social || empEmpleadora?.nombre || '',
      'Empresa Mandante':      mandante?.nombre || '',
      Faena:                   _faenaVigente(t.rut) || '',
      Cargo:                   t.funcion_cargo || '',
      Estado:                  t.estado === 'activo' ? 'Activo' : 'Inactivo',
    };
  });

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = Object.keys(data[0]).map(key => {
    const maxLen = Math.max(key.length, ...data.map(row => String(row[key] ?? '').length));
    return { wch: Math.min(Math.max(maxLen + 2, 10), 35) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Extranjeros');
  XLSX.writeFile(wb, `Extranjeros_${fmtFecha(hoyISO())}.xlsx`);
  toast(`✅ Excel descargado con ${data.length} ${data.length === 1 ? 'trabajador' : 'trabajadores'}`, 'exito');
}

/* ── 2. PLANTILLA EXCEL PARA CARGA MASIVA DE TRABAJADORES ──
   ✅ 19-12-2026 — Plantilla con MENÚS DESPLEGABLES (ExcelJS: la versión
   gratuita de SheetJS no escribe validaciones de datos). Empresa
   contratista y Cargo van POR FILA (se pueden mezclar en un archivo); si
   hay una sola empresa registrada, viene completa. Columnas migratorias:
   grises si es chileno, amarillas si falta un dato obligatorio. ExcelJS se
   descarga solo al pedir la plantilla; si no carga (sin internet), se
   entrega la plantilla simple de siempre. */
const PLANTILLA_FILAS = 500;
const NACIONALIDADES_PLANTILLA = ['Chileno','Haitiano','Colombiano','Venezolano','Peruano','Boliviano','Argentino','Paraguayo','Ecuatoriano','Otro'];  // mismos valores que la ficha
const AFP_PLANTILLA   = ['Capital','Cuprum','Habitat','Modelo','Planvital','Provida','Uno','No cotiza'];
const SALUD_PLANTILLA = () => ['Fonasa', ...(typeof PREVIRED_ISAPRES !== 'undefined' ? PREVIRED_ISAPRES : ['Isapre Banmédica','Isapre Colmena','Isapre Consalud','Isapre Cruz Blanca'])];  // con nombre de isapre (Previred lo exige)
const SITUACION_MIG_PLANTILLA = ['Residencia Temporal','Residencia Definitiva','Prórroga / Ampliación de Residencia (180 días)','Documento en trámite','Otro'];
const COLS_PLANTILLA = [
  ['RUT',14],['Nombres',22],['Apellido Paterno',18],['Apellido Materno',18],['Nacionalidad',14],['Fecha Nacimiento',16],['Sexo',10],['Estado Civil',14],
  ['Dirección',26],['Número',10],['Comuna',16],['Correo',26],['No tiene correo',12],['AFP',12],['Salud',20],['Plan Isapre (UF)',14],['Fecha Ingreso',14],
  ['Empresa Contratista',34],['Cargo',30],['Situación Migratoria',30],['N° Pasaporte o Comprobante',24],['Fecha Venc. Documento',20],
];

/* Texto de cada empresa propia en la lista: "Nombre · RUT" (el RUT evita confusiones). */
function _textoEmpresaPlantilla(ep){ return `${ep.nombre || ep.razon_social || 'Empresa'}${ep.rut ? ' · ' + ep.rut : ''}`; }

function _cargarExcelJS(){
  if(window.ExcelJS) return Promise.resolve(window.ExcelJS);
  return new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    s.onload = () => window.ExcelJS ? ok(window.ExcelJS) : mal(new Error('ExcelJS no disponible'));
    s.onerror = () => mal(new Error('ExcelJS no disponible'));
    document.head.appendChild(s);
  });
}

async function descargarPlantilla(){
  const eps = (typeof empresas_propias !== 'undefined' ? empresas_propias : []).filter(e => e.estado !== 'inactivo');
  if(!eps.length){ toast('⚠️ Primero registra tu empresa en Empresas → Mis Empresas', 'error'); return; }
  let ExcelJS;
  try{ ExcelJS = await _cargarExcelJS(); }
  catch{ toast('⚠️ Sin conexión para armar los menús desplegables — se descarga la plantilla simple', 'error'); return _descargarPlantillaSimple(eps); }
  const { wb } = _armarPlantillaTrabajadores(ExcelJS, eps);
  await _descargarLibroExcelJS(wb, 'Plantilla_Trabajadores.xlsx');
  toast('⬇️ Plantilla descargada — llena la hoja "Datos"', 'exito');
}

async function _descargarLibroExcelJS(wb, nombre){
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* Arma la plantilla (menús, colores, instrucciones). Con conCorregir agrega al
   inicio la columna "Corregir" (planilla con errores; el sistema la ignora al subir). */
function _armarPlantillaTrabajadores(ExcelJS, eps, opciones = {}){
  const COLS = opciones.conCorregir ? [['Corregir', 46], ...COLS_PLANTILLA] : COLS_PLANTILLA;
  const wb = new ExcelJS.Workbook();
  const cargos = (typeof CATALOGO_CARGOS !== 'undefined' ? CATALOGO_CARGOS : []).flatMap(c => c.m === c.f ? [c.m] : [c.m, c.f]);
  const civiles = (typeof ESTADO_CIVIL_PARES !== 'undefined' ? ESTADO_CIVIL_PARES.flat() : ['Soltero','Soltera','Casado','Casada','Divorciado','Divorciada','Viudo','Viuda']);
  const listas = {
    Nacionalidad: NACIONALIDADES_PLANTILLA, Sexo: ['Hombre','Mujer'], 'Estado Civil': civiles,
    'No tiene correo': ['Sí','No'],
    AFP: AFP_PLANTILLA, Salud: SALUD_PLANTILLA(), 'Empresa Contratista': eps.map(_textoEmpresaPlantilla),
    Cargo: cargos, 'Situación Migratoria': SITUACION_MIG_PLANTILLA,
  };

  // Hoja 1 — Datos (primera: es la que se llena y la que lee el sistema)
  const ws = wb.addWorksheet('Datos', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS.map(([h, w]) => ({ header: h, key: h, width: w }));
  const cab = ws.getRow(1);
  cab.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cab.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F5E6E' } };
  cab.alignment = { vertical: 'middle', wrapText: true }; cab.height = 32;
  const col = h => COLS.findIndex(c => c[0] === h) + 1;
  const letra = h => ws.getColumn(col(h)).letter;

  // Hoja oculta con las listas de los menús
  const wl = wb.addWorksheet('Listas', { state: 'veryHidden' });
  Object.entries(listas).forEach(([nombre, valores], i) => {
    const c = wl.getColumn(i + 1); c.values = [nombre, ...valores];
  });
  const rango = nombre => { const i = Object.keys(listas).indexOf(nombre) + 1; const L = wl.getColumn(i).letter;
    return `Listas!$${L}$2:$${L}$${listas[nombre].length + 1}`; };

  const ultima = PLANTILLA_FILAS + 1;
  for(let r = 2; r <= ultima; r++){
    Object.keys(listas).forEach(nombre => {
      ws.getCell(`${letra(nombre)}${r}`).dataValidation = {
        type: 'list', allowBlank: true, formulae: [rango(nombre)],
        showErrorMessage: true, errorStyle: 'stop', errorTitle: nombre,
        error: `Elige ${nombre === 'Cargo' ? 'un cargo' : 'un valor'} de la lista desplegable.`,
      };
    });
    ['Fecha Nacimiento','Fecha Ingreso','Fecha Venc. Documento'].forEach(h => { ws.getCell(`${letra(h)}${r}`).numFmt = 'dd-mm-yyyy'; });
    if(eps.length === 1) ws.getCell(`${letra('Empresa Contratista')}${r}`).value = listas['Empresa Contratista'][0];
  }

  // Colores automáticos de las columnas migratorias
  const N = letra('Nacionalidad'), S = letra('Situación Migratoria'), D = letra('N° Pasaporte o Comprobante'), V = letra('Fecha Venc. Documento');
  const gris = { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFE6E8EB' } };
  const amarillo = { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFDE68A' } };
  ws.addConditionalFormatting({ ref: `${S}2:${V}${ultima}`, rules: [
    { type: 'expression', priority: 1, formulae: [`$${N}2="Chileno"`], style: { fill: gris } } ] });
  ws.addConditionalFormatting({ ref: `${S}2:${S}${ultima}`, rules: [
    { type: 'expression', priority: 2, formulae: [`AND($${N}2<>"",$${N}2<>"Chileno",$${S}2="")`], style: { fill: amarillo } } ] });
  ws.addConditionalFormatting({ ref: `${D}2:${D}${ultima}`, rules: [
    { type: 'expression', priority: 3, formulae: [`AND($${N}2<>"",$${N}2<>"Chileno",$${S}2<>"Documento en trámite",$${S}2<>"Otro")`], style: { fill: gris } } ] });
  ws.addConditionalFormatting({ ref: `${V}2:${V}${ultima}`, rules: [
    { type: 'expression', priority: 4, formulae: [`AND($${N}2<>"Chileno",OR($${S}2="Residencia Temporal",$${S}2="Prórroga / Ampliación de Residencia (180 días)"),$${V}2="")`], style: { fill: amarillo } } ] });

  // Correo: gris si "No tiene correo" = Sí; amarillo si la fila tiene RUT y falta el correo
  const R = letra('RUT'), CO = letra('Correo'), NC = letra('No tiene correo');
  ws.addConditionalFormatting({ ref: `${CO}2:${CO}${ultima}`, rules: [
    { type: 'expression', priority: 6, formulae: [`$${NC}2="Sí"`], style: { fill: gris } },
    { type: 'expression', priority: 7, formulae: [`AND($${R}2<>"",$${CO}2="",$${NC}2<>"Sí")`], style: { fill: amarillo } } ] });

  // Plan Isapre: gris si es Fonasa; solo números (UF con decimales)
  const SA = letra('Salud'), PL = letra('Plan Isapre (UF)');
  ws.addConditionalFormatting({ ref: `${PL}2:${PL}${ultima}`, rules: [
    { type: 'expression', priority: 5, formulae: [`$${SA}2="Fonasa"`], style: { fill: gris } } ] });
  for(let r = 2; r <= ultima; r++){
    ws.getCell(`${PL}${r}`).dataValidation = { type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 50],
      showErrorMessage: true, errorTitle: 'Plan Isapre (UF)', error: 'Escribe el valor del plan en UF, por ejemplo 3,25.' };
  }

  // Hoja 2 — Instrucciones y ejemplo
  const wi = wb.addWorksheet('Instrucciones');
  wi.getColumn(1).width = 120;
  [
    ['Cómo llenar esta plantilla', true],
    ['1. Llena la hoja "Datos": una fila por trabajador. No cambies el nombre de las columnas.'],
    ['2. Las columnas con flecha ▾ tienen un menú desplegable: elige el valor de la lista (no se puede escribir otro).'],
    [eps.length === 1 ? '3. La Empresa Contratista ya viene completa con tu empresa.' : '3. Elige la Empresa Contratista de cada trabajador. Puedes mezclar empresas en un mismo archivo.'],
    ['4. Elige el Cargo de cada trabajador: el cargo trae su descripción de labores, que se copia al contrato. Puedes mezclar cargos.'],
    ['5. Fechas: escríbelas como 15-05-1990 (día-mes-año). Nombres y apellidos van en columnas separadas; el apellido materno es opcional.'],
    ['   Si el trabajador está en Isapre, elige cuál y, si su plan cuesta más que el 7%, escribe el valor del plan en UF (ej. 3,25).'],
    ['   Correo: es obligatorio (va en el contrato). Si el trabajador no tiene, deja Correo vacío y elige "Sí" en "No tiene correo" (la celda amarilla indica que falta).'],
    ['   Nombres y apellidos: solo letras. Si la persona tiene dos apellidos, el materno va en su propia columna.'],
    ['6. Trabajadores extranjeros: completa Situación Migratoria y, si es Residencia Temporal o Prórroga, la Fecha Venc. Documento (la celda se pinta amarilla si falta).'],
    ['   El N° de pasaporte o comprobante solo se pide si la situación es "Documento en trámite" u "Otro". Si es chileno, deja las columnas migratorias en blanco (se ven en gris).'],
    ['7. La Empresa Mandante no va aquí: se asigna al generar el contrato de cada trabajador.'],
    ['8. Guarda el archivo y súbelo en Registro de Personal → Registro Masivo. Verás una vista previa antes de confirmar.'],
    [''],
    ['Ejemplo de fila (no lo copies en la hoja Datos):', true],
    ['12.345.678-5 · Juan Carlos · Pérez · González · Chileno · 15-05-1990 · Hombre · Soltero · Av. Principal 123, Curicó · juan@gmail.com · (vacío) · Habitat · Fonasa · (vacío) · 10-01-2026 · ' + listas['Empresa Contratista'][0] + ' · Cosechero'],
  ].forEach(([t, negrita]) => { const r = wi.addRow([t]); if(negrita) r.font = { bold: true, size: 13 }; r.alignment = { wrapText: true }; });

  return { wb, ws, col, letra };
}

/* ✅ 20-12-2026 — Planilla con errores: la misma plantilla con TODAS las filas
   del archivo subido, la columna "Corregir" con lo que hay que arreglar y las
   filas con error en rojo suave (advertencias en amarillo). Se corrige ahí
   mismo y se vuelve a subir. */
async function descargarPlanillaConErrores(){
  const filas = (typeof _filasPreviewExcel !== 'undefined') ? _filasPreviewExcel : [];
  if(!filas.length){ toast('⚠️ Primero sube un archivo', 'error'); return; }
  const eps = (typeof empresas_propias !== 'undefined' ? empresas_propias : []).filter(e => e.estado !== 'inactivo');
  let ExcelJS;
  try{ ExcelJS = await _cargarExcelJS(); }
  catch{ toast('⚠️ Sin conexión: no se pudo armar la planilla. Revisa los errores en pantalla.', 'error'); return; }
  const { wb, ws, col } = _armarPlantillaTrabajadores(ExcelJS, eps, { conCorregir: true });
  const rojo = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECEA' } };
  const amar = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF3E1' } };
  const nCols = COLS_PLANTILLA.length + 1;
  filas.forEach((f, i) => {
    const r = ws.getRow(i + 2);
    COLS_PLANTILLA.forEach(([h]) => {
      let v = f.crudo[h];
      if(v === '' || v === undefined || v === null) return;
      if(v instanceof Date) v = new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), 12));
      r.getCell(col(h)).value = v;
    });
    const msgs = f.mensajes.map(m => `${m.mensaje} → ${m.correccion}`).join('\n');
    r.getCell(col('Corregir')).value = f.estado === 'ok' ? '✓ Sin problemas' : (f.estado === 'error' ? '✕ ' : '⚠ ') + msgs;
    r.getCell(col('Corregir')).alignment = { wrapText: true, vertical: 'top' };
    if(f.estado !== 'ok') for(let c = 1; c <= nCols; c++) r.getCell(c).fill = f.estado === 'error' ? rojo : amar;
    r.getCell(col('Corregir')).font = { bold: f.estado !== 'ok', color: { argb: f.estado === 'error' ? 'FFB42318' : f.estado === 'adv' ? 'FF8A5300' : 'FF146C43' } };
    r.commit();
  });
  const base = String(typeof _nombreArchivoExcel !== 'undefined' && _nombreArchivoExcel || 'Trabajadores').replace(/\.xlsx?$/i, '');
  await _descargarLibroExcelJS(wb, `${base}_corregir.xlsx`);
  toast('⬇️ Planilla descargada: corrige las filas en rojo y vuelve a subirla', 'exito');
}

/* Respaldo sin internet: misma estructura de columnas, sin menús. */
function _descargarPlantillaSimple(eps){
  const wb = XLSX.utils.book_new();
  const fila = {}; COLS_PLANTILLA.forEach(([h]) => fila[h] = '');
  if(eps.length === 1) fila['Empresa Contratista'] = _textoEmpresaPlantilla(eps[0]);
  const ws = XLSX.utils.json_to_sheet([fila]);
  ws['!cols'] = COLS_PLANTILLA.map(([, w]) => ({ wch: w }));
  XLSX.utils.book_append_sheet(wb, ws, 'Datos');
  const valores = [
    { Columna:'Nacionalidad', Valores: NACIONALIDADES_PLANTILLA.join(' · ') },
    { Columna:'Sexo', Valores:'Hombre · Mujer' },
    { Columna:'No tiene correo', Valores:'Sí (si no tiene correo) · No o vacío' },
    { Columna:'AFP', Valores: AFP_PLANTILLA.join(' · ') },
    { Columna:'Salud', Valores: SALUD_PLANTILLA().join(' · ') },
    { Columna:'Empresa Contratista', Valores: eps.map(_textoEmpresaPlantilla).join(' · ') },
    { Columna:'Cargo', Valores: (typeof CATALOGO_CARGOS !== 'undefined' ? CATALOGO_CARGOS.map(c => c.m).join(' · ') : '') },
    { Columna:'Situación Migratoria', Valores: SITUACION_MIG_PLANTILLA.join(' · ') + ' (solo extranjeros)' },
  ];
  const wv = XLSX.utils.json_to_sheet(valores); wv['!cols'] = [{wch:22},{wch:120}];
  XLSX.utils.book_append_sheet(wb, wv, 'Valores válidos');
  XLSX.writeFile(wb, 'Plantilla_Trabajadores.xlsx');
}

/* ── 2b. PLANTILLA EXCEL PARA CARGA MASIVA DE ASISTENCIA ── */
function descargarPlantillaAsistencia(){
  const wb = XLSX.utils.book_new();

  // ✅ 19-12-2026 — la hoja de datos va PRIMERO (antes iba la de
  // instrucciones y el sistema leía esa al subir el archivo).
  const ejemplo = [{ 'RUT': '', 'Fecha': '', 'Hora Entrada': '', 'Hora Salida': '' }];
  const ws1 = XLSX.utils.json_to_sheet(ejemplo);
  ws1['!cols'] = [{wch:14},{wch:14},{wch:14},{wch:14}];
  XLSX.utils.book_append_sheet(wb, ws1, 'Marcaciones');

  const instrucciones = [
    { ' ':'Usa esta plantilla para cargar la asistencia cuando no se marcó con la App (sin teléfono, sin señal, la contratista no usa la App, etc.).' },
    { ' ':'Llena la hoja "Marcaciones": una fila por trabajador y día. No cambies el nombre de las columnas.' },
    { ' ':'RUT: debe ser de un trabajador ya registrado en el sistema. Ejemplo: 12.345.678-5' },
    { ' ':'Fecha: 15-12-2026 (día-mes-año) o 2026-12-15. No se aceptan fechas futuras.' },
    { ' ':'Hora Entrada y Hora Salida: 8:00, 08:00 o 17:30 (formato 24 horas). La Hora Salida es opcional: si la dejas vacía, la jornada queda abierta.' },
    { ' ':'Si ese trabajador ya tenía una marcación ese día, se reemplaza y la anterior queda guardada en su historial.' },
    { ' ':'Al cargar un día que en la Planilla del mes estaba "Sin marcaciones — revisar", ese día se completa solo.' },
    { ' ':'El trabajador debe tener contrato (empresa mandante asignada) para aparecer en la Planilla del mes.' },
  ];
  const ws0 = XLSX.utils.json_to_sheet(instrucciones, {skipHeader:true});
  ws0['!cols'] = [{wch:120}];
  XLSX.utils.book_append_sheet(wb, ws0, 'Instrucciones');

  XLSX.writeFile(wb, 'Plantilla_Asistencia.xlsx');
  toast('⬇️ Plantilla descargada — llena la hoja "Marcaciones"','exito');
}

/* ── 3. ASISTENCIA EXCEL ───────────────────────────────── */
function exportarAsistenciaExcel(){
  const fecha = document.getElementById('asist-fecha-desde')?.value;
  if(!fecha){ toast('⚠️ Selecciona una fecha primero','error'); return; }
  // Lo que muestra la tabla del día (filtros), solo quienes tienen marcación
  const filas = (typeof _filasDiaAsistencia === 'function' ? _filasDiaAsistencia(fecha) : []).filter(f => f.registro);
  if(!filas.length){ toast('⚠️ Sin marcaciones para exportar','error'); return; }

  const rows = filas.map(({ t, registro: r, mandanteId, jor }) => {
    const emp = empresas.find(e => e.id === mandanteId || e.rut === mandanteId);
    return {
      Fecha:              fmtFecha(fecha),
      RUT:                r.rut,
      Nombre:             t?.nombre || '',
      Mandante:           emp?.nombre || '',
      'Registrado por':   r.registrado_por || '',
      'Hora Entrada':     r.hora_entrada || '',
      'Hora Escaneo':     r.hora_entrada_real || '',
      'Hora Salida':      r.hora_salida || '',
      'Total Horas':      r.horas_trabajadas != null ? Number(r.horas_trabajadas) : '',
      'Horas Esperadas':  jor.esperadas || '',
      Jornada:            jor.jornada === '⚠️ Revisar' ? 'Revisar (+12 h)' : (jor.jornada === '—' ? '' : jor.jornada || ''),
      Estado:             r.hora_salida ? 'Cerrado' : 'En curso',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{wch:12},{wch:14},{wch:28},{wch:22},{wch:16},{wch:12},{wch:12},{wch:12},{wch:11},{wch:14},{wch:16},{wch:10}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Asistencia');
  XLSX.writeFile(wb, `Asistencia_${fmtFecha(fecha)}.xlsx`);
  toast('⬇️ Asistencia exportada','exito');
}

/* ── 4. ASISTENCIA POR MANDANTE ────────────────────────── */
function exportarAsistenciaPorMandante(){
  const fecha = document.getElementById('asist-fecha-desde')?.value || new Date().toISOString().split('T')[0];
  const clave = 'asistencia_' + fecha;
  const data  = Datos.leer(clave, []);

  if(!data.length){ toast('⚠️ Sin marcaciones para exportar','error'); return; }
  if(!empresas.length){ toast('⚠️ Sin mandantes registrados','error'); return; }

  const wb = XLSX.utils.book_new();

  empresas.forEach(emp => {
    // Mandante guardado en cada marcación (las antiguas, por la ficha)
    const registros = data.filter(r => {
      const tR = trabajadores.find(x => x.rut === r.rut);
      if(!tR) return false;
      const mid = typeof _mandanteMarcaAsist === 'function' ? _mandanteMarcaAsist(r, tR) : tR.mandante_id;
      return mid === emp.id || mid === emp.rut;
    });

    if(!registros.length) return; // omitir mandantes sin marcaciones ese día

    const rows = registros.map(r => {
      const t      = trabajadores.find(x => x.rut === r.rut);
      const estado = !r.hora_entrada ? 'Sin marcar' : !r.hora_salida ? 'En curso' : 'Cerrado';
      const jorM = r.hora_salida && typeof calcularJornada === 'function' ? calcularJornada(r.horas_trabajadas, r.rut, fecha).jornada : '';
      return {
        RUT:              r.rut,
        Nombre:           t?.nombre || '',
        Cargo:            t?.funcion_cargo || '',
        Faena:            _faenaVigente(t?.rut, fecha.slice(0,7)) || '',
        'Hora Entrada':   r.hora_entrada || '',
        'Hora Salida':    r.hora_salida || '',
        'Total Horas':    r.horas_trabajadas != null ? Number(r.horas_trabajadas).toFixed(1) : '',
        Jornada:          jorM === '⚠️ Revisar' ? 'Revisar (+12 h)' : (jorM || ''),
        Estado:           estado,
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{wch:14},{wch:28},{wch:18},{wch:20},{wch:12},{wch:12},{wch:12},{wch:12},{wch:10}];
    // Nombre de hoja: máx 31 caracteres (límite Excel)
    const nombreHoja = emp.nombre.slice(0,31).replace(/[:\\\/\?\*\[\]]/g,'');
    XLSX.utils.book_append_sheet(wb, ws, nombreHoja);
  });

  if(!wb.SheetNames.length){
    toast('⚠️ Sin marcaciones por mandante para exportar','error');
    return;
  }

  XLSX.writeFile(wb, `Asistencia_por_mandante_${fecha}.xlsx`);
  toast(`⬇️ Exportado por mandante — ${wb.SheetNames.length} hoja${wb.SheetNames.length>1?'s':''}`, 'exito');
}

/* ── 5. EMPRESAS (PROPIAS + MANDANTES) ─────────────────── */
function exportarEmpresasExcel(){
  if(!empresas_propias.length && !empresas.length){
    toast('⚠️ Sin datos para exportar','error');
    return;
  }

  const wb = XLSX.utils.book_new();

  if(empresas_propias.length){
    const ws1 = XLSX.utils.json_to_sheet(empresas_propias.map(ep => ({
      'Razón Social':    ep.nombre,
      RUT:               ep.rut,
      Representante:     ep.nombre_representante || ep.representante || '',
      'RUT Rep.':        ep.rut_representante || '',
      Correo:            ep.correo || '',
      Teléfono:          ep.telefono || '',
      Ciudad:            ep.ciudad || '',
      Dirección:         ep.direccion || '',
      Trabajadores:      trabajadores.filter(t => t.empresa_propia_id === ep.id).length,
    })));
    ws1['!cols'] = [{wch:28},{wch:14},{wch:24},{wch:14},{wch:26},{wch:14},{wch:14},{wch:28},{wch:12}];
    XLSX.utils.book_append_sheet(wb, ws1, 'Mis Empresas');
  }

  if(empresas.length){
    const ws2 = XLSX.utils.json_to_sheet(empresas.map(e => ({
      Mandante:        e.nombre,
      RUT:             e.rut,
      Representante:   e.nombre_representante || '',
      'RUT Rep.':      e.rut_representante || '',
      Correo:          e.correo || '',
      Teléfono:        e.telefono || '',
      Dirección:       e.direccion || '',
      Comuna:          e.comuna || '',
      Región:          e.region || '',
      Vencimiento:     e.vigencia_contrato || '',
      Trabajadores:    trabajadores.filter(t => findMandante(t)?.id === e.id).length,
      Activos:         trabajadores.filter(t => findMandante(t)?.id === e.id && t.estado === 'activo').length,
    })));
    ws2['!cols'] = [{wch:28},{wch:14},{wch:24},{wch:14},{wch:26},{wch:14},{wch:28},{wch:16},{wch:20},{wch:14},{wch:13},{wch:9}];
    XLSX.utils.book_append_sheet(wb, ws2, 'Mandantes');
  }

  XLSX.writeFile(wb, `Empresas_${new Date().toLocaleDateString('es-CL').replace(/\//g,'-')}.xlsx`);
  toast('⬇️ Empresas exportadas correctamente','exito');
}
