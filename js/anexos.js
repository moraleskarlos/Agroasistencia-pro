/* ════ ANEXOS DE CONTRATO DE TRABAJO ════
   Arquitectura: Plantilla Base (fija) + Catálogo de tipos + Librería de segundas cláusulas.
   La plantilla base (PRIMERA, TERCERA, CUARTA, QUINTA + comparecencia + firmas) nunca cambia.
   Lo único que varía por tipo de anexo es: la materia modificada (PRIMERA), el título del
   documento, el formulario, y el cuerpo de la SEGUNDA cláusula.
*/

/* Cláusula del contrato de origen que cada materia modifica. Posiciones FIJAS dentro de
   contratos.js — idénticas en Temporada, Plazo Fijo e Indefinido, porque esas cláusulas se
   insertan siempre en el mismo orden antes de cualquier bifurcación por tipo de contrato:
     1a Funciones del cargo · 2a Lugar de prestación de servicios (faena/mandante)
     3a Jornada de trabajo · 4a Remuneración · 9a Vigencia/Plazo del contrato
   Por eso el número de cláusula se obtiene automáticamente, sin tabla por tipo de contrato. */
const FUENTE_CLAUSULA_CONTRATO = {
  // ordinal = respaldo; el número real se toma del contrato (ver _ordinalClausulaContrato)
  cargo:        { ordinal:'Primero', titulos:['Funciones del cargo'] },
  lugar:        { ordinal:'Segundo', titulos:['Lugar de prestación de servicios'] },
  jornada:      { ordinal:'Tercero', titulos:['Jornada de trabajo'] },
  remuneracion: { ordinal:'Quinto',  titulos:['Remuneración'] },
  vigencia:     { ordinal:'Noveno',  titulos:['Vigencia del contrato', 'Plazo y duración del contrato'] },
};

/* Número de la cláusula en el contrato del trabajador, buscándola por su
   nombre en el texto que genera Contratos. Así el anexo cita siempre la
   cláusula correcta aunque cambie el orden del contrato (ej. al agregar
   "Condiciones climáticas" la Remuneración pasó de Cuarta a Quinta). */
const _cacheOrdinalesContrato = {};
function _ordinalClausulaContrato(fuenteKey, tipoContrato){
  const fuente = FUENTE_CLAUSULA_CONTRATO[fuenteKey];
  if(!fuente) return '';
  const tipo = tipoContrato || 'temporada';
  if(!_cacheOrdinalesContrato[tipo] && typeof construirDocumentoContrato === 'function'){
    try {
      const html = construirDocumentoContrato({ nombre:'', rut:'' }, {}, null, { tipo, beneficios:[] }).htmlCompleto || '';
      const mapa = {};
      const re = /class="clausula-tit">([^<]+?) — ([^<]+?)</g;
      let m; while((m = re.exec(html))) mapa[m[2].trim()] = m[1].trim();
      _cacheOrdinalesContrato[tipo] = mapa;
    } catch(e){ _cacheOrdinalesContrato[tipo] = {}; }
  }
  const mapa = _cacheOrdinalesContrato[tipo] || {};
  for(const tit of fuente.titulos){ if(mapa[tit]) return mapa[tit]; }
  return fuente.ordinal;
}

/* Catálogo de Anexos. Cada entrada define:
   - materia:  texto para la PRIMERA ("...modificar exclusivamente las condiciones relativas a...")
   - fuente:   clave de FUENTE_CLAUSULA_CONTRATO (o null si no modifica una cláusula existente)
   - campos:   formulario específico de este anexo
   - detalle:  texto corto para historial/lista
   - segunda:  arma el cuerpo de la SEGUNDA cláusula (la única realmente variable) */
const ANX_CATALOG = {

  cambio_cargo: {
    materia: 'el cargo desempeñado por el Trabajador',
    fuente:  'cargo',
    campos: [
      // ✅ Corregido a pedido del usuario — antes texto libre, ahora
      // toma el mismo catálogo que ya usa Registro Personal
      // (CARGOS_PARES), para no terminar con el mismo cargo escrito de
      // formas distintas. Se listan ambas formas (masculino/femenino)
      // sin duplicar las que son iguales en los dos (ej. "Chofer").
      { id:'anx-nuevo-cargo', label:'Nuevo Cargo', tipo:'select',
        opciones: () => [...new Set((typeof CARGOS_PARES !== 'undefined' ? CARGOS_PARES : []).flat())]
          .sort().map(c => ({ value:c, label:c })) },
    ],
    detalle: v => `Nuevo cargo: ${v['anx-nuevo-cargo']||''}`,
    segunda: v => ({
      titulo: 'Modificación del cargo',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
        fecha <strong>${v.fechaContratoFmt}</strong>, relativa al cargo del Trabajador,
        estableciendo que, en lo sucesivo, desempeñará el cargo de
        <strong>${v['anx-nuevo-cargo'] || '___________'}</strong>.</p>
        ${(typeof laborDeCargo === 'function' && laborDeCargo(v['anx-nuevo-cargo']))
          ? `<p>Sus labores principales serán ${laborDeCargo(v['anx-nuevo-cargo'])}, además de aquellas
        que le sean encomendadas por el Empleador dentro del marco del contrato de trabajo y de
        la legislación laboral vigente.</p>`
          : `<p>Las funciones inherentes al nuevo cargo serán aquellas que correspondan a su
        naturaleza y que le sean encomendadas por el Empleador, dentro del marco del contrato
        de trabajo y de la legislación laboral vigente.</p>`}
        <p>La presente modificación sustituye únicamente el cargo pactado, manteniéndose
        inalteradas las demás condiciones contractuales vigentes, salvo aquellas que hayan
        sido modificadas expresamente mediante otro instrumento celebrado válidamente entre
        las partes.</p>`,
    }),
  },

  cambio_labor: {
    materia: 'la labor específica asignada al Trabajador dentro de su cargo',
    fuente:  'cargo',
    campos: [
      { id:'anx-nueva-labor', label:'Nueva Labor', tipo:'texto', ph:'Ej: Packing, Poda, Raleo...' },
    ],
    detalle: v => `Nueva labor: ${v['anx-nueva-labor']||''}`,
    segunda: v => ({
      titulo: 'Modificación de la labor específica',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, dentro del marco de las
        funciones propias del cargo del Trabajador, establecidas en la cláusula
        <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con fecha
        <strong>${v.fechaContratoFmt}</strong>, las partes acuerdan que éste desempeñará
        específicamente la labor de
        <strong>${v['anx-nueva-labor'] || '___________'}</strong>.</p>
        <p>Lo anterior no importa un cambio de cargo ni de las demás condiciones
        contractuales vigentes, tratándose únicamente de una precisión de la labor operativa
        a desarrollar, dentro de las funciones agrícolas afines que el contrato ya
        contempla.</p>`,
    }),
  },

  cambio_faena: {
    materia: 'la faena en la cual el Trabajador presta sus servicios',
    fuente:  'lugar',
    campos: [
      { id:'anx-nueva-faena',     label:'Nueva Faena',     tipo:'texto', ph:'Ej: Cosecha Arándanos Sector Norte' },
      { id:'anx-nueva-ubicacion', label:'Nueva Ubicación', tipo:'texto', ph:'Ej: Curicó, Maule' },
    ],
    detalle: v => `Nueva faena: ${v['anx-nueva-faena']||''} — Ubicación: ${v['anx-nueva-ubicacion']||''}`,
    segunda: v => ({
      titulo: 'Modificación de la faena',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
        fecha <strong>${v.fechaContratoFmt}</strong>, relativa a la faena en la cual el
        Trabajador presta sus servicios, estableciendo que, en lo sucesivo, éstos serán
        desarrollados en la faena denominada
        <strong>${v['anx-nueva-faena'] || '___________'}</strong>, ubicada en
        <strong>${v['anx-nueva-ubicacion'] || '___________'}</strong>, conforme a las labores
        propias de su cargo.</p>
        <p>La presente modificación no altera la calidad de empleador de
        <strong>${v.empresaNombre}</strong>, ni modifica el cargo, la jornada ordinaria, la
        remuneración, ni las demás condiciones pactadas en el contrato de trabajo y en sus
        anexos vigentes.</p>
        <p>La presente modificación sustituye únicamente la faena originalmente pactada,
        manteniéndose plenamente vigentes las demás estipulaciones contractuales, salvo
        aquellas que hayan sido modificadas expresamente mediante otro instrumento celebrado
        válidamente entre las partes.</p>`,
    }),
  },

  cambio_mandante: {
    materia: 'la empresa mandante para la cual el Trabajador presta servicios',
    fuente:  'lugar',
    campos: [
      { id:'anx-nuevo-mandante',     label:'Nuevo Mandante',      tipo:'texto', ph:'Ej: Agrícola Los Olivos' },
      { id:'anx-nuevo-mandante-rut', label:'RUT Nuevo Mandante',  tipo:'texto', ph:'Ej: 76.123.456-7' },
    ],
    detalle: v => `Nuevo mandante: ${v['anx-nuevo-mandante']||''} RUT ${v['anx-nuevo-mandante-rut']||''}`,
    segunda: v => ({
      titulo: 'Modificación de la empresa mandante',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
        fecha <strong>${v.fechaContratoFmt}</strong>, relativa a la empresa mandante en la
        cual el Trabajador prestará sus servicios, estableciendo que, en lo sucesivo, éstos
        serán desarrollados para la empresa mandante
        <strong>${v['anx-nuevo-mandante'] || '___________'}</strong>, RUT
        <strong>${v['anx-nuevo-mandante-rut'] || '___________'}</strong>, en la faena o
        instalación que ésta determine, conforme a las labores contratadas.</p>
        <p>La presente modificación no altera la calidad de empleador de
        <strong>${v.empresaNombre}</strong>, quien continuará siendo responsable del
        cumplimiento íntegro de todas las obligaciones laborales, previsionales y
        contractuales derivadas de la relación laboral.</p>
        <p>La presente modificación sustituye únicamente la empresa mandante originalmente
        pactada, manteniéndose plenamente vigentes las demás condiciones contractuales,
        salvo aquellas que hayan sido modificadas expresamente mediante otro instrumento
        celebrado válidamente entre las partes.</p>`,
    }),
  },

  cambio_domicilio: {
    materia: 'el domicilio o lugar de prestación de servicios del Trabajador',
    fuente:  'lugar',
    campos: [
      { id:'anx-nuevo-domicilio', label:'Nuevo Domicilio Laboral', tipo:'texto', ph:'Ej: Av. Principal 456, Talca' },
    ],
    detalle: v => `Nuevo domicilio laboral: ${v['anx-nuevo-domicilio']||''}`,
    segunda: v => ({
      titulo: 'Modificación del lugar de prestación de servicios',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
        fecha <strong>${v.fechaContratoFmt}</strong>, relativa al lugar de prestación de
        servicios del Trabajador, estableciendo que, en lo sucesivo, éste prestará sus
        servicios en <strong>${v['anx-nuevo-domicilio'] || '___________'}</strong>.</p>
        <p>El Trabajador desempeñará sus funciones en el lugar antes señalado, manteniéndose
        inalteradas las labores propias de su cargo, la jornada de trabajo, la remuneración y
        las demás condiciones pactadas en el contrato de trabajo y en sus anexos vigentes,
        salvo aquellas que hayan sido modificadas expresamente mediante otro instrumento
        celebrado válidamente entre las partes.</p>
        <p>La presente modificación sustituye únicamente el lugar de prestación de servicios
        originalmente pactado.</p>`,
    }),
  },

  /* ✅ Nuevo — fusiona Cambio de Faena + Cambio de Empresa Mandante +
     Cambio de Domicilio Laboral en un solo anexo, a pedido del
     usuario: si cambia el campo/lugar de trabajo, normalmente cambian
     juntas (y antes quedaban en 3 anexos sueltos, con riesgo de
     actualizar uno y olvidarse del resto). Los 3 campos son
     INDEPENDIENTES — se puede completar solo el que corresponda. Los 3
     tipos viejos (cambio_faena/cambio_mandante/cambio_domicilio) se
     mantienen arriba solo para que los anexos ya guardados con esos
     tipos sigan funcionando — ya no se ofrecen para anexos nuevos. */
  cambio_asignacion: {
    materia: 'la faena, la empresa mandante y/o el domicilio laboral del Trabajador',
    fuente:  'lugar',
    campos: [
      { id:'anx-nueva-faena-asig',   label:'Nueva Faena',          tipo:'texto', ph:'Ej: Cosecha Arándanos Sector Norte', opcional:true },
      { id:'anx-nuevo-mandante-id',  label:'Nuevo Mandante',       tipo:'select', opcional:true,
        opciones: () => (typeof empresas !== 'undefined' ? empresas : []).map(e => ({ value:e.id, label:e.nombre || e.razon_social || e.rut })) },
      { id:'anx-nuevo-domicilio-asig', label:'Nuevo Domicilio Laboral', tipo:'texto', ph:'Ej: Av. Principal 456, Talca', opcional:true },
    ],
    detalle: v => {
      const mandanteObj = v['anx-nuevo-mandante-id'] ? (typeof empresas !== 'undefined' ? empresas : []).find(e => e.id === v['anx-nuevo-mandante-id']) : null;
      const partes = [];
      if(v['anx-nueva-faena-asig'])    partes.push(`Nueva faena: ${v['anx-nueva-faena-asig']}`);
      if(mandanteObj)                  partes.push(`Nuevo mandante: ${mandanteObj.nombre || mandanteObj.razon_social}`);
      if(v['anx-nuevo-domicilio-asig'])partes.push(`Nuevo domicilio: ${v['anx-nuevo-domicilio-asig']}`);
      return partes.join(' — ');
    },
    segunda: v => {
      const mandanteObj = v['anx-nuevo-mandante-id'] ? (typeof empresas !== 'undefined' ? empresas : []).find(e => e.id === v['anx-nuevo-mandante-id']) : null;
      const cambia = {
        faena:     !!v['anx-nueva-faena-asig'],
        mandante:  !!mandanteObj,
        domicilio: !!v['anx-nuevo-domicilio-asig'],
      };
      const frases = [];
      if(cambia.faena) frases.push(`la faena en la cual el Trabajador presta sus servicios, estableciendo que, en lo sucesivo, éstos serán desarrollados en la faena denominada <strong>${v['anx-nueva-faena-asig']}</strong>`);
      if(cambia.mandante) frases.push(`la empresa mandante para la cual el Trabajador presta servicios, estableciendo que, en lo sucesivo, éstos serán desarrollados para la empresa mandante <strong>${mandanteObj?.nombre || mandanteObj?.razon_social || '___________'}</strong>, RUT <strong>${mandanteObj?.rut || '___________'}</strong>`);
      if(cambia.domicilio) frases.push(`el domicilio o lugar de prestación de servicios del Trabajador, estableciendo que, en lo sucesivo, éste prestará sus servicios en <strong>${v['anx-nuevo-domicilio-asig']}</strong>`);

      return {
        titulo: 'Modificación de la asignación laboral',
        html: `
          <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
          la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
          fecha <strong>${v.fechaContratoFmt}</strong>, relativa a ${frases.join('; y relativa a ')}.</p>
          <p>La presente modificación no altera la calidad de empleador de
          <strong>${v.empresaNombre}</strong>, ni modifica el cargo, la jornada ordinaria, la
          remuneración, ni las demás condiciones pactadas en el contrato de trabajo y en sus
          anexos vigentes, salvo lo expresamente señalado en la presente cláusula.</p>
          <p>La presente modificación sustituye únicamente lo señalado precedentemente,
          manteniéndose plenamente vigentes las demás estipulaciones contractuales, salvo
          aquellas que hayan sido modificadas expresamente mediante otro instrumento celebrado
          válidamente entre las partes.</p>`,
      };
    },
  },

  cambio_jornada: {
    materia: 'la jornada ordinaria de trabajo del Trabajador',
    fuente:  'jornada',
    campos: [], // formulario propio (día por día) — ver onCambioTipoAnexo/leerValoresAnexo
    esJornada: true,
    detalle: v => `Nueva jornada: ${v['anx-nueva-jornada']||''}`,
    segunda: v => ({
      titulo: 'Modificación de la jornada ordinaria de trabajo',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo suscrito con
        fecha <strong>${v.fechaContratoFmt}</strong>, relativa a la jornada ordinaria de
        trabajo del Trabajador, estableciendo que, en lo sucesivo, ésta será la siguiente:</p>
        <p><strong>${v['anx-nueva-jornada'] || '___________'}</strong></p>
        <p>La jornada antes señalada se distribuirá de conformidad con la legislación laboral
        vigente y con las necesidades operacionales de la empresa, respetando los límites
        legales aplicables, los períodos de descanso y demás derechos que correspondan al
        Trabajador.</p>
        <p>La presente modificación sustituye únicamente la jornada ordinaria de trabajo
        pactada, manteniéndose inalteradas las demás condiciones contractuales vigentes,
        salvo aquellas que hayan sido modificadas expresamente mediante otro instrumento
        celebrado válidamente entre las partes.</p>`,
    }),
  },

  cambio_remuneracion: {
    materia: 'el sueldo base del Trabajador',
    fuente:  'remuneracion',
    campos: [
      { id:'anx-nuevo-sueldo',          label:'Nuevo Monto ($)', tipo:'numero', ph:'Ej: 600000' },
      { id:'anx-nuevo-sueldo-escrito',  label:'En palabras',     tipo:'texto',  ph:'Se completa automáticamente', soloLectura:true },
    ],
    detalle: v => `Nuevo sueldo: $${parseInt(v['anx-nuevo-sueldo']||0).toLocaleString('es-CL')} (${v['anx-nuevo-sueldo-escrito']||''})`,
    segunda: v => {
      const monto  = parseInt(v['anx-nuevo-sueldo']||0) || 0;
      const letras = monto ? (numeroALetras(monto).trim() + ' pesos') : '_______________________________________________';
      return {
        titulo: 'Modificación de la remuneración',
        html: `
          <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan
          modificar la cláusula <strong>${v.fuenteOrdinal}</strong> del contrato de trabajo
          suscrito con fecha <strong>${v.fechaContratoFmt}</strong>, relativa al sueldo base
          del Trabajador, estableciendo que éste percibirá, en lo sucesivo, un sueldo base
          mensual ascendente a la suma de
          <strong>${monto ? '$'+monto.toLocaleString('es-CL') : '$___________'}</strong>
          (<strong>${letras}</strong>).</p>
          <p>La presente modificación sustituye únicamente el monto del sueldo base pactado,
          manteniéndose inalteradas todas las demás condiciones remuneracionales y
          estipulaciones contenidas en el contrato de trabajo y en los anexos anteriormente
          suscritos, salvo aquellas que hayan sido modificadas expresamente mediante otro
          instrumento celebrado válidamente entre las partes.</p>`,
      };
    },
  },

  prorroga: {
    materia: 'la vigencia o plazo del contrato de trabajo',
    fuente:  'vigencia',
    campos: [
      { id:'anx-nueva-fecha-termino', label:'Nueva Fecha de Término', tipo:'fecha' },
    ],
    // ✅ Corregido — ancla de mediodía (mismo bug de zona horaria de
    // siempre: sin ella, new Date(v) podía mostrar un día antes de la
    // fecha real elegida).
    detalle: v => `Nueva fecha de término: ${v['anx-nueva-fecha-termino'] ? new Date(v['anx-nueva-fecha-termino']+'T12:00:00').toLocaleDateString('es-CL') : '—'}`,
    segunda: v => {
      // ✅ Nuevo — texto legal distinto según el tipo de contrato de
      // origen. Antes citaba siempre el Art. 159 N°4 (solo una
      // renovación, la segunda te pasa a indefinido) — correcto para
      // Plazo Fijo, pero inexacto para Temporada: confirmado contra la
      // Guía de la DT sobre Trabajo Agrícola de Temporada, un contrato
      // de temporada no sigue esa regla — "la reiteración del contrato
      // de temporada no lo transforma en contrato indefinido".
      const esTemporada = v.contratoTipo === 'temporada';
      const parrafoLegal = esTemporada
        ? `<p>Se deja constancia de que la presente prórroga se circunscribe a la misma obra o
           faena que dio origen al contrato de trabajo de temporada, no implicando el inicio
           de una temporada distinta ni la celebración de un nuevo contrato.</p>`
        : `<p>Se deja constancia de que, conforme al artículo 159 N°4 del Código del Trabajo, el
           contrato a plazo fijo solo admite una renovación; una segunda renovación, o la
           continuación de los servicios una vez expirado el plazo prorrogado, transformará la
           relación laboral en un contrato de duración indefinida.</p>`;
      return {
        titulo: 'Prórroga del plazo del contrato',
        html: `
          <p>Las partes acuerdan prorrogar la vigencia del contrato de trabajo suscrito con
          fecha <strong>${v.fechaContratoFmt}</strong>, cuya duración se encuentra regulada en
          la cláusula <strong>${v.fuenteOrdinal}</strong> del mismo, estableciendo como nueva
          fecha de término el día
          <strong>${v['anx-nueva-fecha-termino'] ? new Date(v['anx-nueva-fecha-termino']+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'}) : '___________'}</strong>.</p>
          ${parrafoLegal}
          <p>La presente modificación sustituye únicamente la fecha de término pactada,
          manteniéndose inalteradas todas las demás condiciones contractuales vigentes.</p>`,
      };
    },
  },

  asignacion_especial: {
    materia: 'las condiciones especiales que se detallan en el presente instrumento',
    fuente:  null,
    campos: [
      { id:'anx-descripcion-especial', label:'Descripción de la Asignación', tipo:'texto', ph:'Describe la asignación especial' },
    ],
    detalle: v => v['anx-descripcion-especial'] || '',
    segunda: v => ({
      titulo: 'Asignación especial',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan
        establecer la siguiente asignación especial en favor del Trabajador:</p>
        <p><strong>${v['anx-descripcion-especial'] || '___________'}</strong></p>
        <p>La presente asignación no constituye derecho adquirido para el Trabajador ni
        forma parte de su remuneración fija, salvo que las partes expresamente así lo
        señalen, manteniéndose inalteradas todas las demás condiciones contractuales
        vigentes.</p>`,
    }),
  },

  otro: {
    materia: 'las condiciones que se detallan en el presente instrumento',
    fuente:  null,
    campos: [
      { id:'anx-detalle-otro', label:'Detalle de la modificación', tipo:'texto', ph:'Describe el cambio acordado' },
    ],
    detalle: v => v['anx-detalle-otro'] || '',
    segunda: v => ({
      titulo: 'Modificación acordada por las partes',
      html: `
        <p>A contar del día <strong>${v.fechaVigFmt}</strong>, las partes acuerdan modificar
        el contrato de trabajo suscrito con fecha <strong>${v.fechaContratoFmt}</strong> en
        los siguientes términos:</p>
        <p><strong>${v['anx-detalle-otro'] || '___________'}</strong></p>
        <p>La presente modificación sustituye únicamente lo señalado precedentemente,
        manteniéndose inalteradas todas las demás condiciones contractuales vigentes, salvo
        aquellas que hayan sido modificadas expresamente mediante otro instrumento celebrado
        válidamente entre las partes.</p>`,
    }),
  },
};

/* Jornada vigente de un trabajador para una fecha puntual: primero busca
   un anexo de Cambio de Jornada vigente (el más reciente con
   fecha_vigencia ≤ fecha) — si no hay ninguno, cae al jornada_dias del
   contrato vigente. La usa Asistencia para saber cuánto se esperaba
   trabajar ese día en particular. */
function _jornadaVigenteTrabajador(rut, fecha){
  // ✅ Corregido — RUT vs ID: se resuelve el id real del trabajador y se
  // filtra por ahí (_mismoTrabajador), no por RUT directo — si el RUT de
  // alguien cambia alguna vez (ej. RUT provisorio → definitivo), sus
  // anexos de jornada ya guardados no quedan huérfanos.
  const tJor = trabajadores.find(x => x.rut === rut);
  const anexosJornada = (anexos || [])
    .filter(a => _mismoTrabajador(a.trabajador_id, tJor?.id) && a.tipo === 'cambio_jornada' && a.jornada_dias && a.fecha_vigencia <= fecha)
    .sort((a,b) => b.fecha_vigencia.localeCompare(a.fecha_vigencia));

  if(anexosJornada.length) return anexosJornada[0].jornada_dias;

  const periodo   = (fecha||'').slice(0,7);
  const contrato  = (typeof _getContratoVigente === 'function') ? _getContratoVigente(rut, periodo) : null;
  return contrato?.jornada_dias || null;
}

/* ───────── Formulario dinámico según catálogo ───────── */

/* ───────── Modo Individual / Masivo ───────── */
let modoAnexoActual = 'individual';

function onCambioTipoAnexo(){
  const tipo = document.getElementById('anexo-tipo').value;
  const zona = document.getElementById('anexo-campos-variables');
  const def  = ANX_CATALOG[tipo];

  if(!tipo || !def){ zona.innerHTML=''; actualizarPreviaAnexo(); return; }

  const campoHTML = c => {
    let inputTag;
    if(c.tipo === 'fecha'){
      inputTag = `<input type="date" id="${c.id}" oninput="actualizarPreviaAnexo()"
          style="width:100%;padding:9px;border-radius:var(--radius);border:1px solid var(--borde);font-size:14.5px;margin-top:5px;">`;
    } else if(c.tipo === 'select'){
      // ✅ Nuevo — soporta una lista fija (array) o una función que la
      // calcula al momento de abrir el formulario (ej. CARGOS_PARES ya
      // existente, o la lista de mandantes reales desde "empresas").
      const opciones = typeof c.opciones === 'function' ? c.opciones() : (c.opciones || []);
      inputTag = `<select id="${c.id}" onchange="actualizarPreviaAnexo()"
          style="width:100%;padding:9px;border-radius:var(--radius);border:1px solid var(--borde);font-size:14.5px;margin-top:5px;">
          <option value="">— Seleccionar —</option>
          ${opciones.map(o => `<option value="${o.value}">${o.label}</option>`).join('')}
        </select>`;
    } else {
      inputTag = `<input type="${c.tipo === 'numero' ? 'number' : 'text'}" id="${c.id}" placeholder="${c.ph||''}"
          ${c.soloLectura ? 'readonly style="width:100%;padding:9px;border-radius:var(--radius);border:1px solid var(--borde);font-size:14.5px;margin-top:5px;background:#F5F8F9;color:var(--texto2);"' : `oninput="${c.tipo==='numero' ? 'onCambioMontoAnexo();' : ''}actualizarPreviaAnexo()" style="width:100%;padding:9px;border-radius:var(--radius);border:1px solid var(--borde);font-size:14.5px;margin-top:5px;"`}>`;
    }
    // ✅ Nuevo — campos marcados opcional:true (ej. los 3 de "Cambio de
    // Asignación") no llevan el asterisco de obligatorio.
    return `
      <div class="form-group" style="margin-bottom:12px;">
        <label style="font-size:13.5px;font-weight:600;color:var(--texto2);">${c.label}${c.opcional ? '' : ' *'}</label>
        ${inputTag}
      </div>`;
  };

  zona.innerHTML = `
    <div style="background:var(--t-acento-sua);border:1px solid var(--t-linea);border-radius:var(--radius);padding:14px;margin-bottom:14px;">
      <div style="font-size:14.5px;font-weight:700;color:var(--t-acento-osc);margin-bottom:10px;">
        <i class="ti ti-edit"></i> ${TIPOS_ANEXO[tipo]}
      </div>
      ${def.esJornada
        ? `<div id="anx-jornada-dias" style="border:1px solid var(--borde);border-radius:8px;overflow:hidden;background:#fff;"></div>`
        : def.campos.map(campoHTML).join('')}
    </div>`;
  if(def.esJornada && typeof _renderJornadaAnexo === 'function') _renderJornadaAnexo();
  actualizarPreviaAnexo();
}

/* El monto en número siempre manda; el campo "en palabras" es solo informativo/solo-lectura */
function onCambioMontoAnexo(){
  const montoEl = document.getElementById('anx-nuevo-sueldo');
  const letrasEl = document.getElementById('anx-nuevo-sueldo-escrito');
  if(!montoEl || !letrasEl) return;
  const monto = parseInt(montoEl.value||0) || 0;
  letrasEl.value = monto ? (numeroALetras(monto).trim() + ' pesos') : '';
}

/* Lee todos los valores de los campos del formulario activo, según el catálogo */
function leerValoresAnexo(tipo){
  const def = ANX_CATALOG[tipo];
  const v = {};
  if(!def) return v;

  if(def.esJornada && typeof _leerJornadaAnexo === 'function'){
    const { jornada } = _leerJornadaAnexo();
    const activos = DIAS_JORNADA.filter(d => jornada[d]?.activo);
    v['anx-nueva-jornada'] = activos.length
      ? activos.map(d => `${d} ${jornada[d].inicio}-${jornada[d].fin}`).join(', ')
      : '';
    v._jornada_dias = jornada; // estructurado, para guardarAnexo — no entra al documento tal cual
  } else {
    def.campos.forEach(c => { v[c.id] = document.getElementById(c.id)?.value?.trim() || ''; });
  }
  return v;
}

/* ───────── Constructor único del documento (usado en Vista Previa y en el PDF) ───────── */

function construirDocumentoAnexo({ t, emp, cont, tipo, valores, fechaVig, ciudad, obs, folioLinea }){
  const def = ANX_CATALOG[tipo];
  if(!def) return '';

  // ✅ Corregido — mismo bug de zona horaria de siempre: sin el ancla de
  // mediodía, new Date(v) interpreta la fecha como UTC medianoche, que
  // en Chile cae en el día anterior. Este es el formateador principal,
  // usado varias veces en el documento legal del Anexo (fecha de
  // vigencia y fecha del contrato de origen).
  const fmtFecha = v => v ? new Date(v+'T12:00:00').toLocaleDateString('es-CL',{day:'numeric',month:'long',year:'numeric'}) : '___________';
  const fechaContratoOrig = cont?.fecha_firma || t?.fecha_ingreso;

  const fuente = def.fuente ? FUENTE_CLAUSULA_CONTRATO[def.fuente] : null;

  const v = {
    ...valores,
    fechaVigFmt:     fmtFecha(fechaVig),
    fechaContratoFmt:fmtFecha(fechaContratoOrig),
    fuenteOrdinal:   fuente ? _ordinalClausulaContrato(def.fuente, cont?.tipo) : '',
    empresaNombre:   emp?.razon_social || '___________',
    contratoTipo:    cont?.tipo || null, // ✅ Nuevo — para que Prórroga sepa si es Temporada o Plazo Fijo
  };

  const segunda = def.segunda(v);
  const ciudadFinal = ciudad || emp?.ciudad || '___________';

  return `
${folioLinea ? `<div class="doc-folio">${folioLinea}</div>` : ''}
<h1>Anexo de Contrato de Trabajo</h1>
<h2>Por ${TIPOS_ANEXO[tipo] || ''}</h2>

<p>En <strong>${ciudadFinal}</strong>, a ${fmtFecha(fechaVig)}, entre
<strong>${emp?.razon_social || '___________'}</strong>,
RUT <strong>${emp?.rut || '___________'}</strong>,
representada legalmente por don(ña) <strong>${emp?.representante || '___________'}</strong>,
RUT <strong>${emp?.rut_representante || '___________'}</strong>,
en su calidad de <strong>${emp?.cargo_representante || 'Representante Legal'}</strong>,
domiciliada en <strong>${emp?.direccion || '______________'}</strong>,
en adelante <em>"el Empleador"</em>,
y don(ña) <strong>${t?.nombre || '___________'}</strong>,
RUT <strong>${t?.rut || '___________'}</strong>,
con domicilio en <strong>${t?.domicilio || '______________'}</strong>,
en adelante <em>"el Trabajador"</em>,
se acuerda celebrar el presente Anexo de Contrato de Trabajo, respecto del contrato
suscrito con fecha <strong>${fmtFecha(fechaContratoOrig)}</strong>, de acuerdo con las
siguientes cláusulas:</p>

<div class="clausula">
  <div class="clausula-head"><span class="clausula-badge">01</span><span class="clausula-tit">Primera — Antecedentes</span></div>
  <p>Las partes dejan constancia de que con fecha <strong>${fmtFecha(fechaContratoOrig)}</strong>
  suscribieron un contrato individual de trabajo, el cual se encuentra actualmente vigente.</p>
  <p>De común acuerdo, las partes han convenido modificar exclusivamente las condiciones
  relativas a <strong>${def.materia}</strong>, manteniéndose plenamente vigentes todas las
  demás estipulaciones contenidas en el contrato de trabajo y en sus anexos anteriores que
  no sean expresamente modificadas por el presente instrumento.</p>
</div>

<div class="clausula">
  <div class="clausula-head"><span class="clausula-badge">02</span><span class="clausula-tit">Segunda — ${segunda.titulo}</span></div>
  ${segunda.html}
  ${obs ? `<p><strong>Observaciones:</strong> ${obs}</p>` : ''}
</div>

<div class="clausula">
  <div class="clausula-head"><span class="clausula-badge">03</span><span class="clausula-tit">Tercera — Vigencia de la modificación</span></div>
  <p>Las partes acuerdan que la modificación establecida en el presente Anexo de Contrato de
  Trabajo comenzará a regir a contar del día <strong>${fmtFecha(fechaVig)}</strong>, fecha
  desde la cual la presente modificación producirá todos sus efectos legales y
  contractuales.</p>
</div>

<div class="clausula">
  <div class="clausula-head"><span class="clausula-badge">04</span><span class="clausula-tit">Cuarta — Ratificación del contrato</span></div>
  <p>Las partes declaran expresamente que el presente Anexo de Contrato de Trabajo modifica
  única y exclusivamente la estipulación señalada en la cláusula segunda del presente
  instrumento, manteniéndose plenamente vigentes e inalteradas todas las demás cláusulas,
  derechos y obligaciones contenidas en el contrato individual de trabajo suscrito con fecha
  <strong>${fmtFecha(fechaContratoOrig)}</strong>, así como aquellas establecidas en los
  anexos celebrados con anterioridad que no sean incompatibles con la presente
  modificación.</p>
</div>

<div class="firma-cierre">
<div class="clausula">
  <div class="clausula-head"><span class="clausula-badge">05</span><span class="clausula-tit">Quinta — Ejemplares y aceptación</span></div>
  <p>El presente Anexo de Contrato de Trabajo se extiende en dos ejemplares de un mismo
  tenor y fecha, declarando las partes haber leído íntegramente su contenido, comprender el
  alcance de las modificaciones que en él se establecen y manifestar su plena conformidad
  con cada una de sus cláusulas, firmando ambos ejemplares en señal de aceptación, quedando
  uno en poder del Empleador y otro en poder del Trabajador.</p>
  <p>El empleador se obliga a registrar el presente anexo en el sitio electrónico de la
  Dirección del Trabajo (www.direcciondeltrabajo.cl) dentro de los quince días hábiles
  siguientes a su celebración, conforme a lo dispuesto en el artículo 9 bis del Código del
  Trabajo.</p>
</div>

<div class="firma-grid">
  <div class="firma-box">
    <div class="firma-linea"></div>
    <div class="firma-nombre">${emp?.razon_social || '___________'}</div>
    <div class="firma-rol">Representante legal: ${emp?.representante || '___________'}</div>
    <div class="firma-rol">RUT: ${emp?.rut_representante || '___________'}</div>
  </div>
  <div class="firma-box">
    <div class="firma-linea"></div>
    <div class="firma-nombre">${t?.nombre || '___________'}</div>
    <div class="firma-rol">Trabajador(a)</div>
    <div class="firma-rol">RUT: ${t?.rut || '___________'}</div>
  </div>
</div>
</div>`;
}

const ANEXO_DOC_CSS = `
  :root{ --verde-doc:#111111; }  /* Diseño 2.0: títulos de cláusula en negro (antes verde #0F4C3A) */
  @page{ size:letter; margin:2.2cm 2.4cm; }
  *{ box-sizing:border-box; }
  body{ font-family:'Times New Roman',serif; font-size:11pt; line-height:1.75;
    margin:0; padding:0; color:#1a1a1a; }
  .doc-wrap{ max-width:76ch; margin:0 auto; }
  h1{ font-size:13pt; text-align:center; text-transform:uppercase;
    letter-spacing:1.2px; margin:0 0 4px; font-weight:bold; }
  h2{ font-size:11pt; text-align:center; text-transform:uppercase;
    letter-spacing:0.5px; margin:0 0 16px; font-weight:normal; color:#555; }
  p{ text-align:justify; margin:0 0 9px; orphans:3; widows:3; }
  .clausula{ margin-bottom:18px; }
  .clausula-head{ display:flex; align-items:center; gap:8px; margin-bottom:6px;
    page-break-after:avoid; break-after:avoid; }
  .clausula-badge{ font-family:Arial,Helvetica,sans-serif; background:var(--verde-doc);
    color:#fff; font-size:8pt; font-weight:bold; width:18px; height:18px; border-radius:4px;
    display:flex; align-items:center; justify-content:center; flex-shrink:0; }
  .clausula-tit{ font-family:Arial,Helvetica,sans-serif; font-size:10.5pt; font-weight:700;
    color:var(--verde-doc); letter-spacing:-0.01em; }
  .firma-grid{ display:grid; grid-template-columns:1fr 1fr; gap:50px; margin-top:28px; break-inside:avoid; page-break-inside:avoid; }
  .firma-cierre{ page-break-inside:avoid; break-inside:avoid; }
  .firma-box{ text-align:center; }
  .firma-linea{ border-top:1px solid #000; padding-top:6px; margin-top:28px; }
  .firma-nombre{ font-weight:bold; font-size:10pt; }
  .firma-rol{ font-size:9pt; color:#444; margin-top:1px; }
  .doc-folio{ font-family:Arial,Helvetica,sans-serif; font-size:6.5pt; color:#aaa;
    text-align:center; margin-bottom:8px; letter-spacing:0.2px; text-transform:uppercase; }
`;

function _folioAnexo(t){
  const base = (t?.rut||'').replace(/[^0-9kK]/g,'') + (t?.id||'') + new Date().toISOString().slice(0,10);
  let hash = 0;
  for(let i=0;i<base.length;i++){ hash = ((hash<<5)-hash + base.charCodeAt(i))|0; }
  return Math.abs(hash).toString(36).toUpperCase().slice(0,8);
}

/* Arma el contexto (trabajador/empresa/contrato) para un trabajador puntual, dado el
   tipo/valores/fecha/ciudad/obs ya leídos del formulario (compartidos en modo Masivo). */
function _construirContextoAnexoParaId(id, tipo, valores, fechaVig, ciudad, obs){
  if(!id || !tipo) return null;
  const t    = trabajadores.find(x => x.id === id);
  const epId = document.getElementById('anexo-empresa-propia')?.value || t?.empresa_propia_id || '';
  const emp  = getEmpresaEmpleadora(epId);
  const cont = contratos.find(c => _mismoTrabajador(c.trabajador_id, id) || c.trabajador_rut === t?.rut);
  return { t, emp, cont, tipo, valores, fechaVig, ciudad, obs };
}

/* Arma el contexto desde el formulario en vivo, para el trabajador seleccionado
   en modo Individual. */
function _contextoAnexoDesdeForm(){
  const id  = document.getElementById('anexo-trabajador-select')?.value;
  const tipo = document.getElementById('anexo-tipo')?.value;
  if(!id || !tipo) return null;

  return _construirContextoAnexoParaId(
    id, tipo, leerValoresAnexo(tipo),
    document.getElementById('anexo-fecha-vigencia')?.value,
    document.getElementById('anexo-ciudad')?.value?.trim(),
    document.getElementById('anexo-observaciones')?.value?.trim(),
  );
}

/* ───────── Vista previa en vivo ───────── */

function actualizarPreviaAnexo(){
  const p = document.getElementById('anexo-preview');
  if(!p) return;

  const ctx = (modoAnexoActual === 'masivo') ? _contextoAnexoMasivoRepresentativo() : _contextoAnexoDesdeForm();
  if(!ctx){
    p.innerHTML = `<div style="text-align:center;padding:24px;color:var(--texto3);font-size:14.5px;">
      ${modoAnexoActual === 'masivo' ? 'Selecciona el tipo de anexo y marca al menos un trabajador' : 'Selecciona trabajador y tipo de anexo'}
    </div>`;
    return;
  }

  const docHTML = construirDocumentoAnexo(ctx);
  const nota = (modoAnexoActual === 'masivo')
    ? `<div style="background:var(--t-aviso-sua);border-bottom:1px solid #F0D29A;color:var(--t-aviso);font-size:11.5px;padding:7px 12px;text-align:center;">
        Vista previa de <strong>${ctx.t?.nombre}</strong> (${_masivoPreviewIdx + 1} de ${_anexoSeleccionados().length} seleccionados) —
        el resto usa los mismos datos del anexo con su propia información personal y de contrato.
      </div>`
    : '';

  p.innerHTML = `
    <div style="background:var(--t-tinta);color:#fff;padding:9px 12px;border-radius:var(--radius) var(--radius) 0 0;font-size:13.5px;font-weight:600;text-align:center;">
      Vista previa del documento
    </div>
    ${nota}
    <div style="border:1px solid var(--borde);border-top:none;border-radius:0 0 var(--radius) var(--radius);
      max-height:520px;overflow-y:auto;background:#fff;padding:20px;">
      <style>#anexo-preview .doc-wrap{max-width:none;font-size:9.5pt;line-height:1.55;}</style>
      <div class="doc-wrap">${docHTML}</div>
    </div>`;
}

/* ───────── Guardar / Generar PDF / Historial ───────── */

function guardarAnexo(){
  const tipo         = document.getElementById('anexo-tipo').value;
  const fechaVig     = document.getElementById('anexo-fecha-vigencia').value;
  const trabajadorId = document.getElementById('anexo-trabajador-select')?.value
                    || document.getElementById('c-trabajador')?.value;

  if(!tipo)        { toast('⚠️ Selecciona el tipo de anexo','error'); return; }
  if(!fechaVig)    { toast('⚠️ Ingresa la fecha de vigencia','error'); return; }
  if(!trabajadorId){ toast('⚠️ Selecciona un trabajador primero','error'); return; }

  const t = trabajadores.find(x => x.id === trabajadorId);

  // ✅ Nuevo — ningún anexo chequeaba "mes cerrado". Mismo helper que ya
  // usan Gestión Laboral/Asistencia/Contratos.
  if(typeof _bloqueaPorMesCerrado === 'function' && _bloqueaPorMesCerrado(t?.rut, fechaVig)) return;

  const valores = leerValoresAnexo(tipo);
  const detalle = ANX_CATALOG[tipo].detalle(valores);
  if(!detalle){ toast('⚠️ Completa los campos del anexo','error'); return; }

  // ✅ A9 — el anexo de Cambio de Jornada pasa por la misma validación
  // legal que el contrato. La colación sale del contrato del trabajador
  // (el anexo solo cambia horarios).
  if(tipo === 'cambio_jornada' && typeof _validarDistribucionJornada === 'function'){
    const colMinJ = (typeof _colacionMinutosTrabajador === 'function') ? _colacionMinutosTrabajador(t?.rut, fechaVig) : 0;
    if(!_confirmarJornadaLegal(_validarDistribucionJornada(valores._jornada_dias, colMinJ, fechaVig), 'anexo de cambio de jornada')) return;
  }

  const nuevoAnexo = {
    id:             Date.now().toString(),
    trabajador_rut: t?.rut,
    trabajador_id:  trabajadorId,
    tipo,
    tipo_texto:     TIPOS_ANEXO[tipo],
    detalle,
    valores,          // valores crudos del formulario — permiten regenerar el documento exacto después
    fecha_vigencia: fechaVig,
    ciudad:         document.getElementById('anexo-ciudad')?.value.trim() || '',
    observaciones:  document.getElementById('anexo-observaciones')?.value.trim() || '',
    fecha_creacion: new Date().toISOString(),
    // Campo numérico para cambio_remuneracion — usado por variables.js
    nuevo_sueldo:   tipo === 'cambio_remuneracion'
      ? (parseFloat(valores['anx-nuevo-sueldo'] || 0) || null)
      : null,
    // Jornada estructurada para cambio_jornada — usada por asistencia.js
    jornada_dias:   tipo === 'cambio_jornada' ? (valores._jornada_dias || null) : null,
  };

  anexos.push(nuevoAnexo);
  guardarLocal();
  actualizarBadgesContratos();

  // ✅ Corregido — guardarAnexo() (Individual) nunca registraba en
  // Carpeta Laboral; eso solo pasaba al generar el PDF (_abrirVentanaAnexo),
  // una acción separada. Mismo patrón exacto que BUG 15 de Contratos —
  // generarAnexosMasivo() ya lo hacía bien, Individual no. Se registra
  // acá también, en el mismo momento de guardar.
  registrarDocumentoCarpeta({
    trabajador_id:  trabajadorId,
    trabajador_rut: t?.rut || '',
    empresa_propia_id: t?.empresa_propia_id || '',
    tipo:           'anexo',
    subtipo:        tipo,
    folio:          _folioAnexo(t),
    fecha_firma:    fechaVig,
    descripcion:    `Anexo — ${TIPOS_ANEXO[tipo] || tipo}`,
    ref_id:         'anexo:' + nuevoAnexo.id, // cada anexo es un documento propio (dos del mismo tipo y día no se pisan)
  });

  toast(`✅ Anexo "${TIPOS_ANEXO[tipo]}" guardado`, 'exito');
  renderHistorialAnexos(t?.rut);

  // Limpiar campos del formulario (no el trabajador)
  document.getElementById('anexo-tipo').value = '';
  document.getElementById('anexo-campos-variables').innerHTML = '';
  document.getElementById('anexo-fecha-vigencia').value = '';
  document.getElementById('anexo-observaciones').value = '';
  actualizarPreviaAnexo();
}

function renderHistorialAnexos(rut){
  if(!rut) return;
  const lista = document.getElementById('anexo-historial-lista');
  if(!lista) return;
  // ✅ Corregido — RUT vs ID: se resuelve el trabajador y se filtra por
  // id (_mismoTrabajador), no por RUT directo — mismo motivo que arriba.
  const tHist = trabajadores.find(x => x.rut === rut);
  const hist  = (anexos||[]).filter(a => _mismoTrabajador(a.trabajador_id, tHist?.id))
    .sort((a,b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));

  if(!hist.length){
    lista.innerHTML = '<div style="text-align:center;padding:20px;color:var(--texto3);font-size:14.5px;">Sin anexos registrados para este trabajador</div>';
    return;
  }

  lista.innerHTML = hist.map(a => `
    <div style="display:flex;justify-content:space-between;align-items:center;
      padding:10px 12px;border:1px solid var(--borde);border-radius:var(--radius);
      margin-bottom:6px;background:#fff;">
      <div>
        <div style="font-size:14.5px;font-weight:600;">
          <i class="ti ti-paperclip" style="color:var(--verde-dark);margin-right:4px;"></i>
          ${a.tipo_texto}
        </div>
        <div style="font-size:14.5px;color:var(--texto2);margin-top:2px;">${a.detalle}</div>
        <div style="font-size:14.5px;color:var(--texto3);margin-top:2px;">
          Vigente desde: ${fmtFecha(a.fecha_vigencia)}
        </div>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-secondary btn-sm" onclick="generarPDFAnexoPorId('${a.id}')">
          <i class="ti ti-file-type-pdf"></i> PDF
        </button>
        <button class="btn btn-secondary btn-sm" onclick="eliminarAnexo('${a.id}')"
          style="color:var(--danger);">
          <i class="ti ti-trash"></i>
        </button>
      </div>
    </div>`).join('');
}

function eliminarAnexo(id){
  if(!confirm('¿Eliminar este anexo?')) return;
  const a = (anexos||[]).find(x => x.id === id);
  anexos = (anexos||[]).filter(x => x.id !== id);
  guardarLocal();
  if(a) renderHistorialAnexos(a.trabajador_rut);
  toast('🗑️ Anexo eliminado','exito');
}

/* Abre el documento en una ventana nueva, listo para imprimir/guardar como PDF */
function _abrirVentanaAnexo(docHTML, tituloVentana, contexto){
  const win = window.open('','_blank');
  win.document.write(`<!DOCTYPE html><html lang="es"><head>
  <meta charset="UTF-8">
  <title>${tituloVentana}</title>
  <style>${ANEXO_DOC_CSS}
    .no-print{ margin-bottom:24px; }
    @media print{ .no-print{display:none !important;} }
  </style>
</head><body>
<div class="doc-wrap">
<div class="no-print" style="display:flex;gap:10px;align-items:center;">
  <button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;white-space:nowrap;
    border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">
    🖨️ Imprimir / Guardar PDF
  </button>
  <button onclick="window.close()" style="padding:10px 16px;background:#fff;white-space:nowrap;flex-shrink:0;
    border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;color:#0B1218;">
    Cerrar
  </button>
</div>
${docHTML}
</div>
</body></html>`);
  win.document.close();

  // Solo un anexo GUARDADO queda en la Carpeta (al guardarlo ya se registró;
  // reimprimirlo actualiza ese mismo documento). Un PDF de un anexo sin guardar no se registra.
  if(!contexto.anexoId){
    toast('ℹ️ Recuerda guardar el anexo para que quede en la Carpeta Laboral', 'info');
    return;
  }
  registrarDocumentoCarpeta({
    trabajador_id:  contexto.t?.id || '',
    trabajador_rut: contexto.t?.rut || '',
    empresa_propia_id: contexto.emp?.id || contexto.t?.empresa_propia_id || '',
    tipo:           'anexo',
    subtipo:        contexto.tipo,
    folio:          contexto.folio,
    fecha_firma:    contexto.fechaVig || '',
    descripcion:    `Anexo — ${TIPOS_ANEXO[contexto.tipo] || contexto.tipo}`,
    ref_id:         'anexo:' + contexto.anexoId,
  });
}

/* Genera el PDF desde el formulario que se está completando ahora mismo */
function generarPDFAnexo(){
  const ctx = _contextoAnexoDesdeForm();
  if(!ctx){ toast('⚠️ Selecciona un trabajador y un tipo de anexo','error'); return; }
  if(!ctx.fechaVig){ toast('⚠️ Ingresa la fecha de vigencia','error'); return; }

  const detalle = ANX_CATALOG[ctx.tipo].detalle(ctx.valores);
  if(!detalle){ toast('⚠️ Completa los campos del anexo','error'); return; }

  const folioDoc   = _folioAnexo(ctx.t);
  const folioLinea = `Doc. N° ${folioDoc} · ${ctx.t?.nombre||'—'} · RUT ${ctx.t?.rut||'—'} · Emitido el ${new Date().toLocaleDateString('es-CL')}`;
  const docHTML    = construirDocumentoAnexo({ ...ctx, folioLinea });

  _abrirVentanaAnexo(docHTML, `Anexo — ${TIPOS_ANEXO[ctx.tipo]} — ${ctx.t?.nombre}`, { ...ctx, folio: folioDoc });
}

/* Regenera el PDF de un anexo YA GUARDADO, directamente desde sus datos —
   no depende del estado actual del formulario en pantalla. */
function generarPDFAnexoPorId(id){
  const a = (anexos||[]).find(x => x.id === id);
  if(!a) return;

  // ✅ Corregido — RUT vs ID: busca primero por id (más confiable — si
  // el RUT del trabajador cambió desde que se creó este anexo, buscar
  // solo por RUT ya no lo encontraría), con el RUT como respaldo para
  // anexos muy viejos que solo tengan eso guardado.
  const t    = trabajadores.find(x => _mismoTrabajador(x.id, a.trabajador_id)) || trabajadores.find(x => x.rut === a.trabajador_rut);
  const epId = t?.empresa_propia_id || '';
  const emp  = getEmpresaEmpleadora(epId);
  const cont = contratos.find(c => _mismoTrabajador(c.trabajador_id, t?.id) || c.trabajador_rut === t?.rut);

  const ctx = {
    t, emp, cont,
    tipo:     a.tipo,
    valores:  a.valores || {},
    fechaVig: a.fecha_vigencia,
    ciudad:   a.ciudad,
    obs:      a.observaciones,
  };

  const folioLinea = `Doc. N° ${_folioAnexo(t)} · ${t?.nombre||'—'} · RUT ${t?.rut||'—'} · Emitido el ${new Date().toLocaleDateString('es-CL')}`;
  const docHTML    = construirDocumentoAnexo({ ...ctx, folioLinea });

  _abrirVentanaAnexo(docHTML, `Anexo — ${a.tipo_texto} — ${t?.nombre}`, { ...ctx, folio: a.folio || _folioAnexo(t), anexoId: a.id });
}

/* ───────── Modo Individual / Masivo ───────── */

function cambiarModoAnexo(modo){
  modoAnexoActual = modo;

  const btnInd = document.getElementById('btn-modo-anexo-individual');
  const btnMas = document.getElementById('btn-modo-anexo-masivo');
  if(btnInd) btnInd.className = 'btn btn-sm ' + (modo === 'individual' ? 'btn-primary' : 'btn-secondary');
  if(btnMas) btnMas.className = 'btn btn-sm ' + (modo === 'masivo' ? 'btn-primary' : 'btn-secondary');

  const ctrlMasivo = document.getElementById('anexo-controles-masivo');
  if(ctrlMasivo) ctrlMasivo.style.display = (modo === 'masivo') ? 'flex' : 'none';

  const botonesInd = document.getElementById('botones-anexo-individual');
  const botonesMas = document.getElementById('botones-anexo-masivo');
  if(botonesInd) botonesInd.style.display = (modo === 'individual') ? '' : 'none';
  if(botonesMas) botonesMas.style.display = (modo === 'masivo') ? 'flex' : 'none';

  const previewBtn = document.getElementById('anexo-preview-btn-pdf');
  if(previewBtn) previewBtn.style.display = (modo === 'individual') ? '' : 'none';

  _renderListaVisualTrabajadorAnexo();
  if(modo === 'masivo'){
    _masivoPreviewIdx = 0;
    _actualizarDatosPrecargadosMasivo();
  } else {
    const navMasivo = document.getElementById('anexo-masivo-nav');
    if(navMasivo) navMasivo.style.display = 'none';
    onSeleccionTrabajadorAnexo();
  }
}

/* Trabajadores actualmente marcados en modo Masivo */
function _anexoSeleccionados(){
  return Array.from(document.querySelectorAll('.am-check-trab:checked'))
    .map(chk => trabajadores.find(t => t.id === chk.value))
    .filter(Boolean);
}

/* BL-007 — índice de "a quién se le están mostrando los Datos precargados"
   dentro del conjunto de seleccionados en modo Masivo. Antes siempre era
   el primero (fijo); ahora se puede navegar con ◀▶ (ver BL-006, mismo
   patrón de paginado aplicado acá al formulario en vivo). */
let _masivoPreviewIdx = 0;

function _navMasivoPreviewAnexo(delta){
  const seleccionados = _anexoSeleccionados();
  if(!seleccionados.length) return;
  _masivoPreviewIdx = Math.max(0, Math.min(seleccionados.length - 1, _masivoPreviewIdx + delta));
  _actualizarDatosPrecargadosMasivo();
}

function _actualizarDatosPrecargadosMasivo(){
  const seleccionados = _anexoSeleccionados();
  const nav      = document.getElementById('anexo-masivo-nav');
  const contador = document.getElementById('anexo-masivo-nav-contador');

  if(!seleccionados.length){
    if(nav) nav.style.display = 'none';
    _limpiarDatosPrecargadosAnexo();
    actualizarPreviaAnexo();
    return;
  }

  if(_masivoPreviewIdx > seleccionados.length - 1) _masivoPreviewIdx = 0;
  if(nav) nav.style.display = 'flex';
  if(contador) contador.textContent = `${_masivoPreviewIdx + 1} de ${seleccionados.length}`;
  document.getElementById('nav-prev-anexo-masivo').disabled = _masivoPreviewIdx === 0;
  document.getElementById('nav-next-anexo-masivo').disabled = _masivoPreviewIdx === seleccionados.length - 1;

  _setDatosPrecargadosAnexo(seleccionados[_masivoPreviewIdx]);
  actualizarPreviaAnexo();
}

function _amActualizarContador(){
  const n = _anexoSeleccionados().length;
  const contador = document.getElementById('anexo-contador-masivo');
  if(contador) contador.textContent = n ? `${n} trabajador${n!==1?'es':''} seleccionado${n!==1?'s':''}` : '';
  _masivoPreviewIdx = 0;
  _actualizarDatosPrecargadosMasivo();
}

function _amSeleccionarTodos(val){
  document.querySelectorAll('.am-check-trab').forEach(c => c.checked = val);
  _amActualizarContador();
}

/* Contexto representativo para la Vista Previa en modo Masivo: el
   trabajador actualmente navegado (ver _masivoPreviewIdx, BL-007) */
function _contextoAnexoMasivoRepresentativo(){
  const tipo = document.getElementById('anexo-tipo')?.value;
  const seleccionados = _anexoSeleccionados();
  if(!tipo || !seleccionados.length) return null;
  const idx = Math.min(_masivoPreviewIdx, seleccionados.length - 1);

  return _construirContextoAnexoParaId(
    seleccionados[idx].id, tipo, leerValoresAnexo(tipo),
    document.getElementById('anexo-fecha-vigencia')?.value,
    document.getElementById('anexo-ciudad')?.value?.trim(),
    document.getElementById('anexo-observaciones')?.value?.trim(),
  );
}

/* Genera un anexo por cada trabajador marcado, con los mismos datos compartidos,
   y los combina en un solo documento imprimible con salto de página entre cada uno. */
function generarAnexosMasivo(){
  const tipo     = document.getElementById('anexo-tipo').value;
  const fechaVig = document.getElementById('anexo-fecha-vigencia').value;

  if(!tipo)    { toast('⚠️ Selecciona el tipo de anexo','error'); return; }
  if(!fechaVig){ toast('⚠️ Ingresa la fecha de vigencia','error'); return; }

  const seleccionados = _anexoSeleccionados();
  if(!seleccionados.length){ toast('⚠️ Selecciona al menos un trabajador','error'); return; }

  // ✅ Nuevo — mismo chequeo de mes cerrado que Individual, revisado
  // para cada trabajador del lote (pueden pertenecer a empresas
  // distintas). Si alguno cae en un mes cerrado, se bloquea TODO el
  // lote y se avisa quién — más seguro que generar solo para los que
  // pasan, dejando al usuario sin darse cuenta de a quién le faltó.
  if(typeof esMesCerrado === 'function'){
    const periodo = (fechaVig||'').slice(0,7);
    const bloqueados = seleccionados.filter(t => esMesCerrado(periodo, t.empresa_propia_id));
    if(bloqueados.length){
      alert(`⚠️ No se puede generar — el período de la fecha de vigencia ya está cerrado para: ${bloqueados.map(t=>t.nombre).join(', ')}.\n\nUsa la "Corrección" de Libro de Remuneraciones para esos casos.`);
      return;
    }
  }

  const valores = leerValoresAnexo(tipo);
  const detalle = ANX_CATALOG[tipo].detalle(valores);
  if(!detalle){ toast('⚠️ Completa los campos del anexo','error'); return; }

  // ✅ A9 — validación legal de la jornada para el lote. La colación
  // puede variar por contrato, así que se revisa trabajador por
  // trabajador y se juntan los avisos distintos en un solo mensaje.
  if(tipo === 'cambio_jornada' && typeof _validarDistribucionJornada === 'function'){
    const probJ = [...new Set(seleccionados.flatMap(t => _validarDistribucionJornada(
      valores._jornada_dias,
      (typeof _colacionMinutosTrabajador === 'function') ? _colacionMinutosTrabajador(t.rut, fechaVig) : 0,
      fechaVig)))];
    if(!_confirmarJornadaLegal(probJ, `anexo de cambio de jornada (${seleccionados.length} trabajador${seleccionados.length!==1?'es':''})`)) return;
  }

  const ciudad = document.getElementById('anexo-ciudad')?.value.trim() || '';
  const obs    = document.getElementById('anexo-observaciones')?.value.trim() || '';

  if(!confirm(`Se generará el anexo "${TIPOS_ANEXO[tipo]}" para ${seleccionados.length} trabajador${seleccionados.length!==1?'es':''}. ¿Continuar?`)) return;

  const contenidos = [];

  seleccionados.forEach(t => {
    const ctx = _construirContextoAnexoParaId(t.id, tipo, valores, fechaVig, ciudad, obs);

    const nuevoAnexo = {
      id:             Date.now().toString() + '_' + t.id,
      trabajador_rut: t.rut,
      trabajador_id:  t.id,
      tipo,
      tipo_texto:     TIPOS_ANEXO[tipo],
      detalle,
      valores,
      fecha_vigencia: fechaVig,
      ciudad,
      observaciones:  obs,
      fecha_creacion: new Date().toISOString(),
      nuevo_sueldo:   tipo === 'cambio_remuneracion' ? (parseFloat(valores['anx-nuevo-sueldo'] || 0) || null) : null,
      // ✅ A10 (auditoría Ausencias, 06-10-2026) — el masivo no guardaba
      // la jornada estructurada (el individual sí): Asistencia, horas
      // extra y el conteo de faltas seguían usando la del contrato.
      jornada_dias:   tipo === 'cambio_jornada' ? (valores._jornada_dias || null) : null,
    };
    anexos.push(nuevoAnexo);

    registrarDocumentoCarpeta({
      trabajador_id:  t.id,
      trabajador_rut: t.rut,
      empresa_propia_id: t.empresa_propia_id || '',
      tipo:           'anexo',
      subtipo:        tipo,
      folio:          _folioAnexo(t),
      fecha_firma:    fechaVig,
      descripcion:    `Anexo — ${TIPOS_ANEXO[tipo]}`,
      ref_id:         'anexo:' + nuevoAnexo.id,
    });

    const folioLinea = `Doc. N° ${_folioAnexo(t)} · ${t.nombre} · RUT ${t.rut} · Emitido el ${new Date().toLocaleDateString('es-CL')}`;
    contenidos.push(construirDocumentoAnexo({ ...ctx, folioLinea }));
  });

  guardarLocal();
  actualizarBadgesContratos();

  toast(`✅ ${seleccionados.length} anexo${seleccionados.length!==1?'s':''} generado${seleccionados.length!==1?'s':''}`, 'exito');

  _abrirVentanaAnexosMasivo(contenidos, tipo);

  document.querySelectorAll('.am-check-trab').forEach(c => c.checked = false);
  _amActualizarContador();
  _renderListaVisualTrabajadorAnexo();
}

function _abrirVentanaAnexosMasivo(contenidos, tipo){
  if(!contenidos.length) return;
  const nav = _bloqueNavegacionMasivo(contenidos.length);
  const cuerpo = contenidos.map(c => `<div class="doc-page">${c}</div>`).join('\n');

  const win = window.open('','_blank');
  win.document.write(`<!DOCTYPE html><html lang="es"><head>
  <meta charset="UTF-8">
  <title>Anexos masivos — ${TIPOS_ANEXO[tipo]} (${contenidos.length})</title>
  <style>${ANEXO_DOC_CSS}
    .no-print{ margin-bottom:24px; }
    @media print{ .no-print{display:none !important;} }
    ${nav.css}
  </style>
</head><body>
<div class="doc-wrap">
<div class="no-print" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
  <button onclick="window.print()" style="padding:10px 24px;background:#0F5E6E;color:#fff;white-space:nowrap;
    border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;">
    🖨️ Imprimir / Guardar PDF
  </button>
  <button onclick="window.close()" style="padding:10px 16px;background:#fff;white-space:nowrap;flex-shrink:0;
    border:1.5px solid #6B7682;border-radius:6px;cursor:pointer;font-size:14px;font-weight:700;color:#0B1218;">
    Cerrar
  </button>
  ${nav.toolbar}
</div>
${cuerpo}
</div>
${nav.script}
</body></html>`);
  win.document.close();
}

/* ───────── Selección de trabajador (lista visual) ───────── */

function poblarSelectAnexoTrabajador(){
  poblarSelectEmpresaAnexo();

  const sel = document.getElementById('anexo-trabajador-select');
  if(!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">— Seleccionar trabajador —</option>'
    + trabajadores.filter(t => t.estado === 'activo')
      .sort((a,b) => a.nombre?.localeCompare(b.nombre))
      .map(t => `<option value="${t.id}">${t.nombre} — ${t.rut}</option>`)
      .join('');
  if(val){ sel.value = val; onSeleccionTrabajadorAnexo(); }
  _renderListaVisualTrabajadorAnexo();
}

function poblarSelectEmpresaAnexo(){
  const sel = document.getElementById('anexo-empresa-propia');
  if(!sel) return;
  const val = sel.value;
  sel.innerHTML = '<option value="">— Todas las empresas —</option>'
    + (empresas_propias||[])
      .map(e => `<option value="${e.id}">${e.razon_social || e.nombre}</option>`)
      .join('');
  if(val) sel.value = val;
}

/* Al cambiar la Empresa Empleadora: refiltra la lista y, si el trabajador ya
   seleccionado no pertenece a la empresa recién elegida, limpia la selección. */
function onCambioEmpresaFiltroAnexo(){
  const epFiltro = document.getElementById('anexo-empresa-propia')?.value || '';
  const sel = document.getElementById('anexo-trabajador-select');
  const actual = trabajadores.find(t => t.id === sel?.value);

  if(epFiltro && actual && (actual.empresa_propia_id || '') !== epFiltro){
    sel.value = '';
    onSeleccionTrabajadorAnexo();
  }

  _renderListaVisualTrabajadorAnexo();
}

function _renderListaVisualTrabajadorAnexo(){
  const cont = document.getElementById('lista-visual-trabajador-anexo');
  if(!cont) return;

  const buscar    = (document.getElementById('anx-buscar-visual')?.value || '').toLowerCase().trim();
  const valActual = document.getElementById('anexo-trabajador-select')?.value || '';
  const epFiltro  = document.getElementById('anexo-empresa-propia')?.value || '';
  const marcados  = new Set(_anexoSeleccionados().map(t => t.id)); // conservar checks marcados al refiltrar

  let lista = trabajadores.filter(t => t.estado === 'activo');
  if(epFiltro){
    lista = lista.filter(t => (t.empresa_propia_id || '') === epFiltro);
  }
  if(buscar){
    lista = lista.filter(t => t.nombre?.toLowerCase().includes(buscar) || t.rut?.toLowerCase().includes(buscar));
  }
  lista.sort((a,b) => a.nombre?.localeCompare(b.nombre));

  if(!lista.length){
    cont.innerHTML = `<div style="padding:18px;text-align:center;color:var(--texto3);font-size:14.5px;">Sin resultados</div>`;
    return;
  }

  if(modoAnexoActual === 'masivo'){
    cont.innerHTML = lista.map(t => {
      const totalAnexos = (anexos||[]).filter(a => _mismoTrabajador(a.trabajador_id, t.id)).length; // ✅ RUT→ID
      const emp    = getEmpresaEmpleadora(t.empresa_propia_id)?.razon_social || '—';
      const cargo  = t.funcion_cargo || '—';
      const fecha  = t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'; // ✅ Corregido — ancla de mediodía
      return `<label style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;
          border-bottom:1px solid var(--borde);">
        <div style="flex:1;min-width:0;">
          <div style="font-size:14.5px;font-weight:500;">${t.nombre}</div>
          <div style="font-size:14.5px;color:var(--texto3);line-height:1.4;">${emp} · ${cargo} · Ingreso ${fecha}</div>
        </div>
        <span class="rut-mono">${t.rut}</span>
        <span style="font-size:14.5px;font-weight:600;color:${totalAnexos?'var(--t-ok)':'var(--texto3)'};white-space:nowrap;">${totalAnexos} anexo${totalAnexos!==1?'s':''}</span>
        <input type="checkbox" class="am-check-trab" value="${t.id}" ${marcados.has(t.id)?'checked':''}
          onchange="_amActualizarContador()" style="width:auto;flex-shrink:0;">
      </label>`;
    }).join('');
    _amActualizarContador();
    return;
  }

  cont.innerHTML = lista.map(t => {
    const totalAnexos  = (anexos||[]).filter(a => _mismoTrabajador(a.trabajador_id, t.id)).length; // ✅ RUT→ID
    const seleccionado = valActual === t.id;
    const emp    = getEmpresaEmpleadora(t.empresa_propia_id)?.razon_social || '—';
    const cargo  = t.funcion_cargo || '—';
    const fecha  = t.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : '—'; // ✅ Corregido — ancla de mediodía
    return `<div onclick="_seleccionarTrabajadorAnexoVisual('${t.id}')"
        style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;
        border-bottom:1px solid var(--borde);background:${seleccionado?'var(--t-acento-sua)':'#fff'};"
        onmouseover="this.style.background='${seleccionado?'var(--t-acento-sua)':'#F5F8F9'}'"
        onmouseout="this.style.background='${seleccionado?'var(--t-acento-sua)':'#fff'}'">
      <span style="width:18px;height:18px;border-radius:50%;flex-shrink:0;box-sizing:border-box;
        border:2px solid ${seleccionado?'var(--t-acento)':'var(--t-borde)'};background:${seleccionado?'var(--t-acento)':'#fff'};
        display:flex;align-items:center;justify-content:center;">
        ${seleccionado ? '<span style="width:6px;height:6px;border-radius:50%;background:#fff;"></span>' : ''}
      </span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:14.5px;font-weight:500;">${t.nombre}</div>
        <div style="font-size:14.5px;color:var(--texto3);line-height:1.4;">${emp} · ${cargo} · Ingreso ${fecha}</div>
      </div>
      <span class="rut-mono">${t.rut}</span>
      <span style="font-size:14.5px;font-weight:600;color:${totalAnexos?'var(--t-ok)':'var(--texto3)'};white-space:nowrap;">${totalAnexos} anexo${totalAnexos!==1?'s':''}</span>
    </div>`;
  }).join('');
}

function _seleccionarTrabajadorAnexoVisual(id){
  const sel = document.getElementById('anexo-trabajador-select');
  if(!sel) return;
  sel.value = id;
  onSeleccionTrabajadorAnexo();
  _renderListaVisualTrabajadorAnexo();
}

/* Llena la tarjeta "Datos precargados" para un trabajador dado — usado
   tanto por Individual (onSeleccionTrabajadorAnexo) como por Masivo
   (BL-007, _actualizarDatosPrecargadosMasivo). */
function _setDatosPrecargadosAnexo(t){
  const epId = document.getElementById('anexo-empresa-propia')?.value || t?.empresa_propia_id || '';
  const emp  = getEmpresaEmpleadora(epId);
  const man  = findMandante(t);
  const cont = contratos.find(c => _mismoTrabajador(c.trabajador_id, t?.id) || c.trabajador_rut === t?.rut);

  const set = (elId, val) => { const el=document.getElementById(elId); if(el) el.textContent = val||'—'; };
  set('anexo-pre-nombre',        t?.nombre);
  set('anexo-pre-rut',           t?.rut);
  set('anexo-pre-empresa',       emp.razon_social);
  set('anexo-pre-rep',           emp.representante);
  set('anexo-pre-mandante',      man?.nombre);
  set('anexo-pre-cargo',         cont?.funcion_cargo || t?.funcion_cargo);
  set('anexo-pre-faena',         cont?.nombre_faena  || '');
  // ✅ Corregido — ancla de mediodía, mismo bug de zona horaria de siempre.
  set('anexo-pre-fecha-contrato',
      cont?.fecha_firma ? fmtFecha(cont.fecha_firma)
      : t?.fecha_ingreso ? fmtFecha(t.fecha_ingreso) : null);

  // Ciudad desde cfg
  const ciudad = document.getElementById('anexo-ciudad');
  if(ciudad && !ciudad.value) ciudad.value = emp.ciudad || '';

  renderHistorialAnexos(t?.rut);
}

function _limpiarDatosPrecargadosAnexo(){
  ['nombre','rut','empresa','rep','mandante','cargo','faena','fecha-contrato']
    .forEach(k => { const el=document.getElementById('anexo-pre-'+k); if(el) el.textContent='—'; });
  document.getElementById('anexo-historial-lista').innerHTML =
    '<div style="text-align:center;padding:20px;color:var(--texto3);font-size:13px;">Selecciona un trabajador</div>';
}

function onSeleccionTrabajadorAnexo(){
  const id = document.getElementById('anexo-trabajador-select')?.value;
  if(!id){
    _limpiarDatosPrecargadosAnexo();
    actualizarPreviaAnexo();
    return;
  }
  const t = trabajadores.find(x => x.id === id);
  _setDatosPrecargadosAnexo(t);
  actualizarPreviaAnexo();
}

function limpiarFormAnexo(){
  document.getElementById('anexo-trabajador-select').value = '';
  document.getElementById('anexo-tipo').value = '';
  document.getElementById('anexo-campos-variables').innerHTML = '';
  document.getElementById('anexo-fecha-vigencia').value = '';
  document.getElementById('anexo-ciudad').value = '';
  document.getElementById('anexo-observaciones').value = '';
  ['nombre','rut','empresa','rep','mandante','cargo','faena','fecha-contrato']
    .forEach(k => { const el=document.getElementById('anexo-pre-'+k); if(el) el.textContent='—'; });
  document.getElementById('anexo-historial-lista').innerHTML =
    '<div style="text-align:center;padding:20px;color:var(--texto3);font-size:13px;">Selecciona un trabajador para ver su historial</div>';
  actualizarPreviaAnexo();
}

/* BL-004 resuelto — equivalente de limpiarFormAnexo() para el modo Masivo:
   desmarca todos los trabajadores seleccionados, limpia el tipo de anexo,
   los campos variables y comunes, y la búsqueda — para poder arrepentirse
   de una selección masiva sin tener que recargar la página. */
function limpiarSeleccionMasivaAnexo(){
  document.querySelectorAll('.am-check-trab').forEach(c => c.checked = false);
  document.getElementById('anexo-tipo').value = '';
  document.getElementById('anexo-campos-variables').innerHTML = '';
  document.getElementById('anexo-fecha-vigencia').value = '';
  document.getElementById('anexo-ciudad').value = '';
  document.getElementById('anexo-observaciones').value = '';
  const buscar = document.getElementById('anx-buscar-visual');
  if(buscar) buscar.value = '';
  _renderListaVisualTrabajadorAnexo();
  _amActualizarContador();
}
