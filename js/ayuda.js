/* ════════════════════════════════════════════════════════
   AYUDA.JS — Panel de ayuda contextual por módulo
   AgroContratista · Versión 1.0
   ════════════════════════════════════════════════════════ */

/* ── 1. CONTENIDO DE AYUDA POR MÓDULO ─────────────────── */
/* Diseño 2.0 (19-12-2026): contenido reescrito para los 18 módulos actuales. */
/* Diseño 2.0 (19-12-2026): contenido reescrito para los 18 módulos actuales. */
const AYUDA_CONTENIDO = {
  "dashboard": {
    "titulo": "📊 Dashboard",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Ver de un vistazo cómo va el día: cuántos trabajadores marcaron hoy, cuántos hay en total, cuántas empresas mandantes tienes y el porcentaje de asistencia del mes."
      },
      {
        "icono": "🧭",
        "titulo": "Cómo está ordenado el menú",
        "contenido": "El menú sigue la vida laboral del trabajador: <strong>Ingreso</strong> (registro, contratos, trabajadores y QR) → <strong>Día a día</strong> (asistencia, ausencias, vacaciones, bonos y descuentos) → <strong>Término</strong> (finiquitos) → <strong>Cierre del mes</strong> (remuneraciones, libro, PreviRed y centralización). Al final, <strong>Configuración</strong> reúne lo que se ajusta pocas veces: empresas, indicadores del mes, feriados y seguridad."
      },
      {
        "icono": "📋",
        "titulo": "Qué muestra",
        "contenido": "<ul><li><strong>Aviso de indicadores:</strong> te recuerda si falta ingresar los indicadores previsionales (UF, UTM, tasas) del mes a liquidar.</li><li><strong>Presentes hoy:</strong> se cuenta sobre quienes tienen contrato hoy (un trabajador con contrato terminado no baja el porcentaje mientras espera el finiquito).</li><li><strong>Asistencia por empresa mandante:</strong> una barra por mandante, con su color, que se llena según los presentes de hoy sobre los que tienen contrato.</li><li><strong>Últimas marcaciones:</strong> quién marcó entrada hoy y a qué hora.</li><li><strong>Asistencia semanal:</strong> presentes de cada día con su fecha y el número de semana; hoy aparece destacado. Usa ‹ › para ver semanas anteriores.</li><li><strong>Por empresa contratista:</strong> una tarjeta por empresa con el % de hoy y su semana en miniatura.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Empieza el día aquí. Si el aviso de indicadores aparece en ámbar, ingrésalos en Indicadores del mes antes de liquidar."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "App de asistencia y Asistencia (de ahí salen las marcaciones) · Indicadores del mes · Alertas."
      }
    ],
    "faq": [
      {
        "p": "¿Por qué \"Presentes hoy\" está en 0?",
        "r": "Nadie ha marcado todavía hoy, ni con la App ni a mano. Revisa Asistencia → Asistencia del Día."
      },
      {
        "p": "¿Cada cuánto se actualiza?",
        "r": "Cada vez que entras al Dashboard desde el menú."
      }
    ]
  },

  "alertas": {
    "titulo": "🔔 Alertas",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Reunir en un solo lugar lo que el sistema detecta y necesita tu atención: contratos por vencer o vencidos, finiquitos pendientes, turnos sin salida, días sin marcaciones, documentos por vencer, indicadores o feriados sin cargar, entre otros."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>Revisa primero las <strong>Críticas</strong>, luego las <strong>Importantes</strong> y al final las <strong>Preventivas</strong> (filtros arriba).</li><li>Usa el botón de cada alerta: te lleva directo a resolverla (por ejemplo <strong>Finiquitar</strong>, <strong>Prorrogar (anexo)</strong>, <strong>Ver asistencia</strong>). Muchas abren la pantalla con el trabajador o el día ya elegido.</li><li>Cuando la resuelves, la alerta desaparece sola. Si solo quieres sacarla de la vista, márcala como leída.</li></ol>"
      },
      {
        "icono": "🔎",
        "titulo": "Qué significa cada color",
        "contenido": "<ul><li><strong>Rojo — Crítica:</strong> hay que resolverla ya (ej. contrato que vence hoy o mañana, contrato vencido sin finiquito, trabajador que sigue marcando con el contrato vencido, documento vencido).</li><li><strong>Naranja — Importante:</strong> resuélvela antes de liquidar (ej. turno sin salida, días sin marcaciones, finiquito por firmar, feriados sin cargar).</li><li><strong>Amarillo — Preventiva:</strong> aviso con tiempo (ej. contrato que vence en 2 o 3 días, documento que vence en 90 días).</li></ul>"
      },
      {
        "icono": "📅",
        "titulo": "Contratos por vencer",
        "contenido": "Se avisa una sola vez por fecha, aunque venzan varios: <em>\"4 contratos vencen el 11-01\"</em>. A 3 días es amarilla y a 1 día (o el mismo día) roja. Si la marcaste como leída en amarillo, vuelve a aparecer en rojo. Para planificar con más tiempo usa la tarjeta <strong>Terminan en 30 días</strong> de Finiquitos."
      },
      {
        "icono": "👋",
        "titulo": "Ventana al ingresar",
        "contenido": "Al entrar al sistema aparece una ventana solo si hay alertas <strong>rojas</strong> (cada vez, mientras no se resuelvan) o alertas <strong>nuevas</strong> (una sola vez). Si no hay nada urgente ni nuevo, no aparece; el número junto a \"Alertas\" en el menú siempre muestra cuántas quedan."
      }
    ],
    "faq": [
      {
        "p": "¿Si marco una alerta como leída, el problema queda resuelto?",
        "r": "No. Solo deja de destacarse; el problema sigue ahí hasta que lo corrijas en su módulo."
      },
      {
        "p": "¿Por qué algunas alertas no se pueden marcar como leídas?",
        "r": "Porque afectan cálculos de todo el sistema (por ejemplo, los feriados del año siguiente sin cargar cambian faltas, vacaciones y plazos de finiquito). Dicen \"Se quita sola al resolverla\"."
      },
      {
        "p": "¿Por qué aparece \"días sin marcaciones\"?",
        "r": "Porque en un día laboral nadie de esa empresa mandante marcó asistencia. El botón abre la Planilla del mes con ese día elegido: márcalo como faena suspendida, carga la asistencia o indica que todos faltaron."
      }
    ]
  },

  "contratistas": {
    "titulo": "🏢 Empresas",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Registrar tus empresas y las de tus clientes. <strong>Mis Empresas</strong> son las que contratan y pagan a los trabajadores (empleadoras). <strong>Empresas Mandantes</strong> son las empresas donde trabaja tu gente (los campos o clientes)."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>En <strong>Mis Empresas</strong>, usa <strong>Nueva Empresa</strong> y completa razón social, RUT, representante legal, dirección y ciudad. Estos datos salen en contratos, liquidaciones y finiquitos.</li><li>En <strong>Empresas Mandantes</strong>, usa <strong>Nuevo Mandante</strong> para cada cliente donde trabajan tus cuadrillas.</li><li>Al registrar un trabajador eliges su empresa empleadora. La empresa mandante se le asigna al generar su contrato.</li></ol>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Revisa bien el RUT y el representante legal de tus empresas: aparecen en todos los documentos legales."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Registro de Personal · Contratos · Asistencia (cada mandante lleva su control por separado) · Seguridad (operadores por mandante)."
      }
    ],
    "faq": [
      {
        "p": "¿Puedo tener más de una empresa propia?",
        "r": "Sí. Cada trabajador queda asociado a la empresa que lo contrata, y las liquidaciones y Previred se separan por empresa."
      },
      {
        "p": "¿Qué pasa si una mandante deja de trabajar conmigo?",
        "r": "Márcala como inactiva. Su historial se conserva y deja de aparecer en las listas."
      }
    ]
  },

  "registro": {
    "titulo": "📝 Registro de Personal",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Ingresar trabajadores nuevos al sistema, uno por uno o una cuadrilla completa desde Excel."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Registro Individual:</strong> completa la ficha (datos personales, previsión, cargo y empresa contratista). A la derecha ves la <strong>Ficha en vivo</strong> para revisar antes de guardar. La empresa mandante se asigna después, al generar el contrato.</li><li><strong>Registro Masivo:</strong> usa <strong>Descargar plantilla Excel</strong>. La plantilla trae menús desplegables (empresa, cargo, nacionalidad, sexo, estado civil, AFP, salud y situación migratoria), así que no hay que escribir esos datos. Puedes mezclar empresas y cargos en un mismo archivo. Súbela, revisa la vista previa y confirma; si algo quedó mal, usa <strong>No, deshacer</strong>.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Cargos",
        "contenido": "El cargo se elige de una lista. Cada cargo trae su <strong>descripción de labores</strong>, que después se copia sola al contrato. Si eliges un nombre antiguo (ej. \"Fumigador\"), el sistema lo pasa a su nombre actual (\"Aplicador de Agroquímicos\")."
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Registra a los trabajadores extranjeros con su situación migratoria y la fecha de vencimiento del documento: el sistema te avisará antes de que venza. El N° de pasaporte o comprobante solo se pide cuando el documento está en trámite."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Trabajadores (ficha completa) · Contratos · Generar QR · Asistencia."
      }
    ],
    "faq": [
      {
        "p": "¿Qué pasa si registro dos veces el mismo RUT?",
        "r": "El sistema lo detecta y no deja duplicarlo."
      },
      {
        "p": "En la plantilla, ¿por qué algunas celdas se ven grises o amarillas?",
        "r": "Gris: no se llenan (por ejemplo, los datos migratorios de un trabajador chileno). Amarillo: falta un dato obligatorio para ese trabajador extranjero."
      },
      {
        "p": "¿Puedo corregir el RUT después?",
        "r": "Sí, desde la ficha del trabajador. El cambio se traspasa a sus contratos, asistencia y liquidaciones."
      },
      {
        "p": "¿Cómo funcionan las Fichas recibidas por QR?",
        "r": "En la pestaña <strong>Fichas recibidas</strong> usa <strong>Ver QR del formulario</strong> e imprímelo o envía el enlace. El trabajador lo abre en su celular, llena sus datos (puede escanear el reverso de su cédula para completar RUT, nombre y fecha de nacimiento) y lo envía. La ficha aparece aquí como <strong>Pendiente</strong>: presiona <strong>Revisar y completar</strong>, elige la empresa contratista y el cargo, y guarda. La fecha de ingreso es el día en que la envió. Solo las fichas pendientes se pueden eliminar."
      },
      {
        "p": "¿El trabajador debe tener correo?",
        "r": "La ley pide poner su correo en el contrato si lo tiene. Si no tiene, marca <strong>El trabajador no tiene correo</strong> y el contrato dirá \"sin correo electrónico\"."
      }
    ]
  },

  "trabajadores": {
    "titulo": "👥 Trabajadores",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Ver y buscar a todo tu personal, entrar a la ficha de cada uno y controlar los documentos de los trabajadores extranjeros."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Trabajadores:</strong> busca por nombre o RUT (con o sin puntos y guion, con o sin tildes) y filtra por empresa, mandante, mes o día de ingreso y estado. Usa <strong>Ficha</strong> para ver sus datos y su carpeta, o para darlo de baja.</li><li><strong>Extranjeros:</strong> el vencimiento del documento migratorio de cada trabajador extranjero, ordenado por urgencia. Las tarjetas de arriba cuentan solo activos y, al hacer clic, filtran la tabla.</li><li><strong>Descargar Excel:</strong> baja los datos de la ficha y del contrato vigente de los trabajadores que muestra la lista. Si marcas casillas, baja solo a los marcados.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Qué significa cada color (Extranjeros)",
        "contenido": "<ul><li><strong>Verde — Vigente:</strong> más de 90 días para vencer.</li><li><strong>Ámbar — Iniciar trámite:</strong> vence en 31 a 90 días.</li><li><strong>Rojo — Urgente o vencido:</strong> 30 días o menos, o ya vencido.</li><li><strong>Sin vencimiento:</strong> Residencia Definitiva (no vence) o documento en trámite (aún sin fecha); no generan alertas.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Revisa la pestaña Extranjeros cada semana. Con un documento vencido, la App de asistencia muestra un aviso en rojo al marcar."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Registro de Personal · Contratos · Asistencia · Remuneraciones."
      }
    ],
    "faq": [
      {
        "p": "¿Puedo eliminar un trabajador?",
        "r": "Solo si nunca tuvo movimientos (contratos, asistencia, liquidaciones): el botón Eliminar aparece en su ficha. Si ya trabajó, se da de baja: con contrato corresponde el finiquito, y al ratificarlo queda inactivo solo."
      },
      {
        "p": "¿Qué es el número rojo en la pestaña Extranjeros?",
        "r": "La cantidad de trabajadores con el documento por vencer en 30 días o menos, o ya vencido."
      }
    ]
  },

  "perfil-trabajador": {
    "titulo": "🪪 Ficha del trabajador",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Ver los datos de un trabajador, revisar su carpeta laboral y darlo de baja o reactivarlo."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Datos Personales:</strong> identificación, contacto, previsión, empresa, mandante, cargo, última entrega de EPP y RIOHS. Usa <strong>Editar</strong> para corregir.</li><li><strong>Carpeta Laboral:</strong> sus contratos, anexos, rectificaciones, entregas de EPP y otros documentos; <strong>Ver</strong> abre exactamente ese documento.</li><li><strong>Dar de baja:</strong> si tiene contrato, te lleva a Finiquitos; si no, pide la fecha y el motivo.</li><li>Usa <strong>Volver</strong> para regresar a la lista.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Mantén al día la AFP y el sistema de salud: los usa la liquidación y el archivo de Previred."
      }
    ],
    "faq": [
      {
        "p": "Si cambio la AFP, ¿se corrigen las liquidaciones anteriores?",
        "r": "No. Las liquidaciones ya generadas quedan como se emitieron; el cambio rige desde la próxima."
      }
    ]
  },

  "contratos": {
    "titulo": "📄 Contratos",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Generar contratos de trabajo, anexos y registros de entrega de EPP, uno por uno o para una cuadrilla completa."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Contrato Individual:</strong> elige al trabajador. Los datos de la empresa y del trabajador se precargan; completa tipo de contrato, fechas, jornada y sueldo. Revisa la <strong>Vista previa</strong> y usa <strong>Guardar contrato</strong> o <strong>Generar PDF</strong>.</li><li><strong>Contratos Masivos:</strong> selecciona varios trabajadores, define el cargo, la fecha de inicio y término y el horario, y genera todos los contratos de una vez.</li><li><strong>Contratos Emitidos:</strong> todos los contratos generados, para revisarlos, reimprimirlos o rectificarlos.</li><li><strong>Anexos:</strong> cambios al contrato (cargo, sueldo, jornada, prórroga), individuales o masivos.</li><li><strong>EPP:</strong> registro de entrega de elementos de protección personal.</li></ul>"
      },
      {
        "icono": "⏱️",
        "titulo": "Jornada y colación",
        "contenido": "<ul><li>Elige la <strong>colación</strong> (30, 45 o 60 minutos). El horario inicial ya suma <strong>42 horas</strong>: lunes y martes 9 h efectivas, miércoles a viernes 8 h. Si cambias la colación sin haber tocado el horario, se ajusta solo.</li><li>Bajo los días, la línea de control dice <strong>✅ Total 42 h semanales · máximo 9 h diarias</strong>. Si pasa de 42 h a la semana o de 10 h en un día, se pone en rojo y te dice dónde.</li><li>La colación se descuenta en los días de más de 5 horas (igual que en Asistencia).</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Datos personales",
        "contenido": "Los contratos incluyen una cláusula de <strong>protección de datos personales</strong> (Ley 21.719): para qué se usan los datos del trabajador y sus derechos."
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "En temporada usa Contratos Masivos: el horario de 42 horas, la ciudad y la fecha de firma ya vienen precargados; solo revisa las fechas y el cargo."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Registro de Personal · Empresas · Asistencia (horario y colación) · Remuneraciones (sueldo y jornada) · Finiquitos."
      }
    ],
    "faq": [
      {
        "p": "¿Cómo se completa la descripción de labores?",
        "r": "Sale del cargo elegido. Puedes ajustarla en el contrato antes de guardarlo."
      },
      {
        "p": "¿Puedo modificar un contrato ya emitido?",
        "r": "Para cambiar condiciones se hace un Anexo; así queda el respaldo de qué cambió y desde cuándo. Para corregir un error de escritura usa Rectificar en Contratos Emitidos."
      },
      {
        "p": "¿Por qué no me deja guardar un contrato de 45 horas?",
        "r": "Porque la jornada máxima legal vigente es de 42 horas semanales (Ley 21.561). Ajusta el horario hasta que la línea de control quede en verde."
      }
    ]
  },

  "qr": {
    "titulo": "🔳 Generar QR",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Crear las credenciales con código QR que los trabajadores muestran en la App de asistencia para marcar entrada y salida."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>Busca o filtra (empresa, mandante, Pendientes / Impresas) y marca a los trabajadores; la casilla del encabezado marca a todos los de la lista.</li><li>Usa <strong>Generar credenciales</strong> y revisa la vista previa.</li><li><strong>Imprimir</strong>: salen 8 por hoja carta, tamaño tarjeta (8,6 × 5,4 cm), con línea de corte. Quedan como <em>Impresa</em> con la fecha.</li></ol>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Plastifica las credenciales: duran toda la temporada y se leen mejor al sol. La App también lee el código de la cédula de identidad."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "App de asistencia · Asistencia."
      }
    ],
    "faq": [
      {
        "p": "¿Qué pasa si un trabajador pierde su credencial?",
        "r": "Genera una nueva. Mientras tanto, se puede marcar escribiendo el RUT en la App."
      },
      {
        "p": "¿Necesito internet para crear el QR?",
        "r": "No. El código se crea dentro del sistema y lleva solo el RUT y el nombre del trabajador. Las credenciales impresas antes siguen funcionando en la App."
      }
    ]
  },

  "ausencias": {
    "titulo": "🗓️ Ausencias y Permisos",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Registrar todo día en que el trabajador no vino y por qué: licencia, permiso, vacaciones o falta. Lo que registras aquí define qué descuenta la liquidación."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Faltas y Permisos:</strong> cambia de mes con ‹ ›. Por defecto ves solo a quienes tienen días <strong>por revisar</strong> (sin marca en Asistencia); quien ya no tiene pendientes muestra <strong>✅ Al día</strong>. Con <strong>Revisar</strong> los días seguidos aparecen en una sola fila y se clasifican de una vez.</li><li><strong>Registrar ausencia</strong> abre una ventana: busca al trabajador, elige el motivo y las fechas.</li><li>Las tarjetas de arriba y el desplegable <strong>Tipo</strong> filtran la lista por motivo (también cada permiso legal por separado).</li><li>Las vacaciones tienen su propio módulo en el menú: <strong>Vacaciones</strong>.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Tipos de ausencia",
        "contenido": "<ul><li><strong>Licencia médica:</strong> no se paga esos días (la paga el subsidio); puedes anotar el N° y el tipo de licencia.</li><li><strong>Permiso con goce:</strong> se paga normal.</li><li><strong>Permiso legal:</strong> fallecimiento de un familiar, nacimiento de un hijo o matrimonio/AUC; el sistema propone la fecha de término según los días que da la ley y se paga.</li><li><strong>Permiso por horas:</strong> para el día en que el trabajador se retira antes (tiene marca parcial); con goce se paga, sin goce se descuentan esas horas.</li><li><strong>Permiso sin goce:</strong> se descuenta el día.</li><li><strong>Vacaciones:</strong> se descuentan del saldo, no del sueldo.</li><li><strong>Ausencia injustificada:</strong> se descuenta el día.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Antes de liquidar, deja en cero la tarjeta Por revisar: un día sin marca ni ausencia registrada se descuenta como falta. Los días en que nadie de la mandante marcó (lluvia, faena suspendida) no aparecen aquí: se resuelven en Asistencia → Planilla del mes."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Asistencia (Planilla del mes) · Remuneraciones · Finiquitos (vacaciones proporcionales)."
      }
    ],
    "faq": [
      {
        "p": "¿Las faltas cuentan sábado y domingo?",
        "r": "No. Se cuentan solo los días que el trabajador debía trabajar según su contrato (L-V o L-S); los feriados tampoco cuentan."
      },
    ]
  },

  "vacaciones": {
    "titulo": "🏖️ Vacaciones",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Ver el saldo de feriado legal de cada trabajador (devengados, tomados y pendientes) y registrar las vacaciones que toma."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li>Busca por nombre o RUT, o filtra por empresa. Las tarjetas <strong>Con vacaciones este mes</strong> y <strong>Con saldo alto</strong> filtran la lista.</li><li><strong>Registrar vacaciones</strong> abre la ventana de registro con el motivo Vacaciones ya elegido. Si el trabajador tiene menos de 1 año de servicio, el sistema avisa que son <strong>anticipadas</strong> (de común acuerdo, Art. 67).</li><li><strong>Revisar</strong> muestra las vacaciones tomadas en el contrato (con botón para eliminar) y el ajuste de feriado progresivo (Art. 68).</li><li><strong>Certificado</strong> imprime el saldo; <strong>Descargar Excel</strong> exporta lo que ves en pantalla.</li></ul>"
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Ausencias y Permisos · Remuneraciones (Art. 71) · Finiquitos (feriado proporcional)."
      }
    ],
    "faq": [
      {
        "p": "¿Cómo se calcula el saldo de vacaciones?",
        "r": "1,25 días hábiles por mes trabajado (Art. 67 CT), más el feriado progresivo si corresponde (Art. 68)."
      }
    ]
  },

  "bonos": {
    "titulo": "💰 Bonos y Horas Extras",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Registrar lo que aumenta el pago del mes: bonos y asignaciones, y horas extraordinarias."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li>Elige el mes con las flechas ‹ ›. Las tarjetas de arriba filtran la lista.</li><li><strong>Bonificaciones:</strong> <strong>Registrar bonificación</strong> abre una ventana: marca uno o varios trabajadores (por ejemplo, el aguinaldo para todos), elige el tipo, el monto por trabajador y la fecha.</li><li><strong>Horas Extras:</strong> el bloque <strong>Detectadas en Asistencia</strong> propone las horas que pasan del horario del contrato: <strong>Aprobar</strong> las registra; <strong>Descartar</strong> las saca de la lista. También puedes usar <strong>Registrar horas extra</strong>.</li><li>Recargo: 50% (mínimo legal). Marca 100% solo si está pactado con el trabajador.</li><li><strong>Pactos de horas extras:</strong> <strong>Generar pacto</strong> crea el acuerdo escrito (uno o varios trabajadores): desde y hasta (máximo 3 meses; si el contrato termina antes, llega hasta esa fecha). El motivo es opcional: si no lo escribes, el pacto usa el texto general de necesidades temporales. Sale el PDF y queda en la carpeta del trabajador. <strong>Renovar</strong> crea el siguiente desde el día después del término. Las horas extra sin pacto vigente se marcan <strong>Sin pacto</strong>: se pagan igual, pero hay que regularizar.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Imponible o no",
        "contenido": "<ul><li><strong>Imponibles</strong> (bonos de producción, asistencia, aguinaldo, etc.): pagan cotizaciones.</li><li>Un <strong>bono de producción que se gana por día o por kilo</strong> genera semana corrida (Art. 45): márcalo al registrarlo.</li><li><strong>No imponibles</strong> (colación, movilización, viático): no pagan cotizaciones, siempre que sean montos razonables.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "<ul><li>Día de su jornada: máximo 2 h extra (Art. 31).</li><li>Sábado con jornada de lunes a viernes, domingo o feriado: hasta 8 h (la colación no cuenta), o 2 h si hizo horas extra todos los días de jornada de esa semana. Domingo y feriado dan derecho a un día de descanso compensatorio (Art. 38).</li><li>Siempre máximo 12 h extra por semana.</li><li>No se registran horas extra en un día con ausencia (Art. 32).</li></ul>"
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Remuneraciones · Libro de Remuneraciones."
      }
    ],
    "faq": [
      {
        "p": "¿Un bono con mes cerrado se puede agregar?",
        "r": "No en ese mes. Regístralo en el mes siguiente o usa la corrección del Libro de Remuneraciones."
      },
      {
        "p": "¿Qué pasa con los bonos y las vacaciones?",
        "r": "Si el trabajador tuvo vacaciones y recibe bonos variables, la liquidación avisa que corresponde pagar el promedio por esos días (Art. 71 CT)."
      }
    ]
  },

  "descuentos": {
    "titulo": "➖ Descuentos",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Registrar lo que se descuenta del pago del trabajador, además de las cotizaciones legales: anticipos, préstamos, caja de compensación, retenciones judiciales y otros."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>Elige el mes con las flechas ‹ › y usa <strong>Registrar descuento</strong>.</li><li>Marca al trabajador (en <strong>anticipos</strong> puedes marcar varios), elige el tipo, el monto, la fecha y el mes en que se descuenta.</li><li>Préstamo y otros pactados: indica las cuotas; se imprime el <strong>Acuerdo de descuento</strong> para firmar. Anticipo: elige el medio de pago (efectivo por defecto) y se imprime el <strong>Comprobante</strong>.</li><li>Caja de Compensación y retención judicial: monto mensual, todos los meses hasta el término del contrato.</li><li><strong>Ver cuotas</strong> muestra cada cuota y si ya se cobró (mes cerrado) o queda para el finiquito.</li></ol>"
      },
      {
        "icono": "🔎",
        "titulo": "Topes y prohibiciones",
        "contenido": "<ul><li>Préstamos, herramientas, casino y \"otros\" requieren <strong>acuerdo escrito</strong> y no pueden superar el <strong>15%</strong> de la remuneración del mes (Art. 58).</li><li>El total de descuentos no puede superar el <strong>45%</strong>.</li><li>Pérdida de herramientas: solo si el trabajador fue responsable y lo autoriza por escrito para ese caso. Los EPP nunca se descuentan.</li><li>Prohibido descontar arriendo, luz, agua, uso de herramientas, medicinas, atención médica, prestaciones en especie y multas que no estén en el Reglamento Interno.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Registra los anticipos el mismo día que los entregas, para que no se olviden al liquidar."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Remuneraciones · Finiquitos (los saldos pendientes se informan al término)."
      }
    ],
    "faq": [
      {
        "p": "¿La pensión de alimentos va aquí?",
        "r": "Sí, como retención judicial. En el finiquito se revisa aparte el Registro Nacional de Deudores de Pensiones."
      }
    ]
  },

  "remuneraciones": {
    "titulo": "💵 Remuneraciones",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Calcular y generar las liquidaciones de sueldo del mes con la asistencia, ausencias, bonos, horas extras y descuentos registrados."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>Elige el mes con las flechas ‹ ›. Por defecto se ven <strong>todas</strong> las empresas; filtra con el chip Empresa o busca por nombre o RUT. Las tarjetas <strong>Por generar</strong> y <strong>Generadas</strong> filtran la lista.</li><li>Revisa cada fila: <strong>días pagados</strong>, <strong>sueldo del mes</strong>, bonos y horas extra (incluye la asignación familiar), descuentos, líquido y la columna <strong>Avisos</strong>. Bajo el nombre va lo que tiene el mes (licencia, faltas, ingreso, término…).</li><li>Usa <strong>Ver</strong> para revisar la liquidación antes de generarla.</li><li>Marca a los trabajadores y usa <strong>Generar liquidaciones seleccionadas</strong>, o genera una por una.</li><li>En <strong>Liquidaciones Emitidas</strong> las ves, imprimes o descargas.</li></ol>"
      },
      {
        "icono": "🔎",
        "titulo": "Estado de liquidación",
        "contenido": "<ul><li><strong>✓ Liquidación lista:</strong> generada y bloqueada.</li><li><strong>Por generar:</strong> todavía no se genera.</li><li><strong>Datos cambiaron (rojo):</strong> después de generarla cambió algo (un bono, una falta); usa <strong>Reabrir</strong>, que pide el motivo y guarda el historial.</li><li><strong>Mes cerrado:</strong> ya no se puede modificar desde aquí.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Antes de generar, revisa la columna Avisos: \"Bajo el mínimo\", \"sin clasificar\" (faltas sin tipo) y \"Vacaciones Art. 71\" indican algo que conviene corregir primero."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Indicadores del mes · Asistencia y Ausencias · Bonos · Descuentos → Libro de Remuneraciones → PreviRed y Centralización."
      }
    ],
    "faq": [
      {
        "p": "¿Por qué no puedo generar?",
        "r": "Lo más común: faltan los indicadores previsionales del mes (ingrésalos en Indicadores del mes) o el trabajador no tiene contrato vigente en ese período."
      },
      {
        "p": "¿Cómo corrijo una liquidación de un mes cerrado?",
        "r": "En Libro de Remuneraciones, con el botón Corrección; el ajuste queda registrado."
      }
    ]
  },

  "libro": {
    "titulo": "📘 Libro de Remuneraciones",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Reunir las liquidaciones generadas del mes en el libro que exige la ley (Art. 62 CT), el resumen para el contador y el archivo LRE para la Dirección del Trabajo."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li>Elige el mes con <strong>‹ ›</strong> y la <strong>empresa empleadora</strong> (cada empresa tiene su libro).</li><li>Las <strong>tarjetas</strong> muestran trabajadores, total de haberes, total pagado en el mes (líquidos + finiquitos) y el estado del archivo LRE.</li><li>Pestaña <strong>Libro</strong>: una fila por trabajador; haz clic en la fila para ver el detalle. Imprime o exporta a Excel, y usa <strong>Descargar LRE</strong> para el archivo de la Dirección del Trabajo.</li><li>Pestaña <strong>Resumen para el contador</strong>: totales por AFP, salud, seguro de cesantía, finiquitos y costo empresa, con su Excel.</li><li>Cuando todo esté revisado, usa <strong>Cerrar mes</strong>: desde ahí ya no se pueden generar ni recalcular liquidaciones de ese período.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Si aparece el aviso de liquidaciones desactualizadas, recalcúlalas en Remuneraciones antes de cerrar el mes. Los archivos Excel llevan el nombre y RUT de la empresa para no confundirlos."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Remuneraciones · PreviRed · Centralización."
      }
    ],
    "faq": [
      {
        "p": "¿Dónde subo el LRE?",
        "r": "En el portal de la Dirección del Trabajo (dt.gob.cl), sección Libro de Remuneraciones Electrónico, dentro del plazo de cada mes."
      },
      {
        "p": "¿Qué es la nota de \"tasa básica Mutual\"?",
        "r": "Que la empresa no tiene configurada su tasa de Mutual o ISL y se usa la básica (0,93%). Configúrala en PreviRed. La nota solo se ve en pantalla; no sale impresa."
      }
    ]
  },

  "indicadores": {
    "titulo": "📈 Indicadores del mes",
    "secciones": [
      { "icono": "🎯", "titulo": "Para qué sirve", "contenido": "Mantener los valores que cambian cada mes (UF, UTM, sueldo mínimo, topes, tasas de AFP, SIS, reforma de pensiones y asignación familiar). Sin ellos no se pueden generar liquidaciones ni finiquitos." },
      { "icono": "📋", "titulo": "Paso a paso", "contenido": "<ol><li><strong>El día 1 de cada mes, al abrir el sistema, los indicadores del mes se preparan solos</strong>: se copia el mes anterior y se trae la <strong>UF y la UTM del Banco Central</strong>; los topes se calculan solos. El mes queda <strong>Sin confirmar</strong>, pero ya sirve para calcular. (También puedes usar <strong>Preparar automáticamente</strong>; no se pueden crear meses que todavía no empiezan.)</li><li>Abre <strong>Ver PDF de PreviRed</strong>: el PDF se muestra en una ventana flotante que puedes mover (desde la barra), agrandar (desde la esquina), minimizar, acercar o alejar y hacer transparente.</li><li>Revisa contra el PDF lo marcado <strong>(copiado)</strong> y sobre todo lo marcado en amarillo.</li><li>Usa <strong>Confirmar indicadores</strong>: queda registrado quién confirmó y cuándo. <strong>No se puede confirmar</strong> si el mes no ha empezado, si la UF es provisoria o si hay valores pendientes del decreto; el mensaje dice qué falta. Si el decreto no cambió un valor, usa <strong>✓ Revisado</strong> junto a él.</li></ol><p><strong>Actualizar UF y UTM</strong> vuelve a traer los valores en cualquier momento. <strong>Ingresar / editar valores</strong> sigue sirviendo para escribir todo a mano.</p>" },
      { "icono": "🔎", "titulo": "Qué significa cada marca", "contenido": "<ul><li><strong>✓ automático</strong>: traído del Banco Central (mindicador.cl).</li><li><strong>✓ calculado</strong>: sale de otro valor (topes de AFP y Cesantía = UF × cantidad de UF; UTA = UTM × 12).</li><li><strong>(copiado)</strong>: viene del mes anterior; compáralo con el PDF.</li><li><strong>⚠ pendiente del decreto</strong>: ese mes hay un reajuste del ingreso mínimo; corrígelo cuando se publique.</li><li><strong>UF provisoria</strong>: la UF del último día del mes aún no se publica (sale cerca del día 9). <strong>Se actualiza sola</strong> al abrir el sistema cuando ya está publicada; también puedes usar Actualizar UF y UTM.</li></ul><p>Si cambias un valor a mano, su marca desaparece y el mes vuelve a quedar sin confirmar.</p>" },
      { "icono": "📅", "titulo": "Calendario y cambio del ingreso mínimo", "contenido": "<ul><li>El <strong>Calendario de cambios legales</strong> muestra las fechas de reajustes y cambios (ingreso mínimo, jornada de 40 horas, etc.) y avisa en Alertas 15 días antes. Puedes agregar o quitar fechas.</li><li>Cuando cargas un mes con un <strong>ingreso mínimo distinto</strong>, aparece un aviso: los contratos con <strong>sueldo mínimo legal</strong> se actualizan solos y se listan los sueldos pactados que quedaron bajo el mínimo (se les paga el mínimo, Art. 44). Los meses anteriores no cambian.</li></ul>" },
      { "icono": "💡", "titulo": "Consejo", "contenido": "Prepara el mes apenas empiece (así los finiquitos de los primeros días no quedan bloqueados) y confírmalo cuando PreviRed publique su PDF." },
      { "icono": "🔗", "titulo": "Se conecta con", "contenido": "Remuneraciones · Libro · PreviRed · Finiquitos · Contratos (sueldo mínimo legal)." }
    ],
    "faq": [
      { "p": "¿De dónde salen la UF y la UTM?", "r": "De mindicador.cl, que publica los valores oficiales del Banco Central. Los topes se calculan con esa UF." },
      { "p": "¿Qué hago si no se actualizan?", "r": "Si no hay internet o la página no responde, el sistema avisa: escribe la UF y la UTM a mano desde el PDF de PreviRed y guarda como siempre." },
      { "p": "¿Se guarda el PDF?", "r": "No. Se ve mientras estás en la página; no entra al respaldo. Cárgalo de nuevo cuando lo necesites." },
      { "p": "¿Puedo liquidar con el mes sin confirmar?", "r": "Sí, los valores se usan igual. La alerta recuerda que falta revisarlos y confirmarlos (los primeros 5 días del mes dice \"Revisa los indicadores contra el PDF de PreviRed\")." },
      { "p": "¿Por qué no me deja confirmar?", "r": "Porque falta algo definitivo: el mes no ha empezado, la UF del último día aún no se publica o el ingreso mínimo está pendiente del decreto. Guarda sin confirmar y confirma cuando esté todo." },
      { "p": "¿Cambian las cantidades de UF de los topes?", "r": "Se ajustan una vez al año. Si cambian, edítalas en \"Topes en UF\" y los montos se recalculan." }
    ]
  },

  "previred": {
    "titulo": "🏛️ PreviRed",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Generar el archivo de cotizaciones del mes para subirlo y pagarlo en Previred, y ver cuánto se paga a cada institución."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li>Elige el mes con <strong>‹ ›</strong> y la empresa. Las tarjetas muestran trabajadores, cotizaciones de los trabajadores, aportes del empleador y el <strong>total a pagar</strong> con su vencimiento.</li><li>En <strong>Archivo Previred</strong> baja el <strong>Excel detallado</strong> (para revisar) y el <strong>Archivo TXT</strong> (para subir a Previred). Si falta algún dato, el TXT queda bloqueado y abajo se indica qué completar.</li><li>Revisa el <strong>Resumen de pago por institución</strong>: cada AFP, Fonasa e Isapres (7% + adicional del plan), Seguro Social (SIS y expectativa de vida), rentabilidad protegida, cesantía y Mutual o ISL. Abajo debe decir <strong>Cuadra con el Libro</strong>.</li><li>En la configuración de la empresa indica la Mutual (o ISL) con su tasa y la CCAF, si tiene.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Asignación familiar",
        "contenido": "La asignación familiar la paga la empresa en la liquidación y la recupera al pagar en Previred: aparece como <strong>Asignación familiar compensada</strong> (en negativo) y el total a pagar ya viene descontado."
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Genera los archivos después de recalcular las liquidaciones que cambiaron. Si cambias la Mutual o su tasa, recalcula las liquidaciones del mes: el monto queda guardado en cada liquidación."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Remuneraciones · Libro de Remuneraciones · Centralización."
      }
    ],
    "faq": [
      {
        "p": "¿Hasta cuándo se pagan las cotizaciones?",
        "r": "Hasta el día 13 del mes siguiente si se pagan por internet (el 10 si es en papel)."
      },
      {
        "p": "¿El archivo de Previred toma las liquidaciones no generadas?",
        "r": "No. Solo las liquidaciones generadas del período."
      },
      {
        "p": "¿Por qué el ingreso dice \"temporada / plazo fijo / obra (cód. 7)\"?",
        "r": "Porque Previred tiene un solo código para todos los contratos a plazo: el contrato de temporada se informa con el código 7, igual que el plazo fijo y el de obra o faena."
      }
    ]
  },

  "feriados": {
    "titulo": "📅 Feriados",
    "secciones": [
      { "icono": "🎯", "titulo": "Para qué sirve", "contenido": "Mantener los feriados legales de cada año. Un feriado no se cuenta como falta ni como día de vacaciones, y no cuenta como día hábil en los plazos de finiquito." },
      { "icono": "📋", "titulo": "Paso a paso", "contenido": "<ul><li>Elige el año. Si está vacío, usa <strong>Cargar los feriados nacionales</strong> (2026 y 2027 vienen verificados).</li><li>Agrega a mano los regionales solo si tus faenas están en esa zona.</li></ul>" },
      { "icono": "💡", "titulo": "Consejo", "contenido": "Carga el año siguiente antes de diciembre: los plazos de finiquito y las vacaciones de fin de año lo necesitan." },
      { "icono": "🔗", "titulo": "Se conecta con", "contenido": "Asistencia · Ausencias · Vacaciones · Horas Extras · Finiquitos." }
    ],
    "faq": []
  },

  "centralizacion": {
    "titulo": "🧾 Centralización",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Armar el asiento contable de las remuneraciones del mes (sueldos, cotizaciones, impuestos, finiquitos) para entregarlo a tu contador."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>Elige el mes con <strong>‹ ›</strong> y la empresa empleadora.</li><li>Revisa las tarjetas: el <strong>Estado</strong> debe decir <strong>✅ Cuadrado y cuadra con el Libro</strong>.</li><li>El asiento viene en dos bloques: <strong>Debe</strong> (gastos y cuentas por recuperar) y <strong>Haber</strong> (obligaciones).</li><li>Imprímelo o expórtalo a Excel para tu contador.</li></ol>"
      },
      {
        "icono": "🔎",
        "titulo": "Cuentas especiales",
        "contenido": "<ul><li><strong>Asignación familiar por recuperar:</strong> no es gasto de la empresa; se recupera al pagar las cotizaciones en Previred.</li><li><strong>Detalle por institución:</strong> marca la casilla para separar \"AFP por pagar\" y \"Salud por pagar\" en una línea por AFP, Fonasa e Isapre. En \"Plan de cuentas\" puedes poner un código para cada una (si lo dejas vacío usa el de la cuenta general).</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Ajusta los nombres y códigos en \"Plan de cuentas\" para que calcen con los que usa tu contador; se guardan para los meses siguientes."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Remuneraciones · Finiquitos · Libro de Remuneraciones · PreviRed."
      }
    ],
    "faq": [
      {
        "p": "¿Por qué no aparece nada?",
        "r": "Porque no hay liquidaciones generadas ni finiquitos en ese período para esa empresa."
      },
      {
        "p": "¿Qué hago si dice \"no cuadra con el Libro\"?",
        "r": "Recalcula las liquidaciones del mes en Remuneraciones y vuelve a revisar."
      }
    ]
  },

  "finiquitos": {
    "titulo": "🤝 Finiquitos",
    "secciones": [
      {
        "icono": "📦",
        "titulo": "Finiquitar varios (fin de temporada)",
        "contenido": "<ul><li>Usa <strong>Finiquitar varios</strong> (en \"Por finiquitar\") o el botón <strong>Finiquitar los N</strong> de la alerta de contratos que vencen.</li><li>Elige la <strong>fecha de término</strong>: aparecen los contratos a plazo que terminan ese día, todos marcados. Desmarca a quien vayas a prorrogar.</li><li>Cada fila muestra días, feriado proporcional, descuentos pendientes (por ejemplo, la cuota de un préstamo), la retención de alimentos (escríbela si corresponde) y el total.</li><li>Completa una sola vez la forma de pago y los datos de firma, marca la consulta al Registro de Deudores de Pensiones de Alimentos y genera. Cada finiquito queda igual que uno individual (folio, carpeta, liquidación del mes) y se imprimen juntos con su carta de término.</li><li>Solo para la causal <strong>vencimiento del plazo</strong> (Art. 159 N°4); las demás se hacen de a uno.</li></ul>"
      },
      {
        "icono": "✍️",
        "titulo": "Marcar firmado o ratificado",
        "contenido": "Al usar <strong>Firmado</strong> / <strong>Ratificado</strong> se pide la <strong>fecha real</strong> (no puede ser futura ni anterior al término) y, si requiere ratificación, ante quién. Esa fecha queda en el finiquito y en su documento. Para varios a la vez, márcalos en la lista y usa <strong>Marcar firmados</strong>."
      },
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Calcular y generar el finiquito al terminar una relación laboral, con la carta de aviso, la carta de renuncia, el acta de mutuo acuerdo o la citación a firma que correspondan."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ol><li>En <strong>Por finiquitar</strong> aparecen los contratos vencidos sin finiquito y quienes llevan 3 o más días seguidos sin marcar. Usa <strong>Finiquitar</strong> o <strong>Nuevo finiquito</strong>.</li><li>Elige la <strong>causal</strong>. La <strong>fecha de término</strong> se propone según la última marca de Asistencia (o el fin del contrato, en vencimiento del plazo).</li><li>Revisa el recuadro: tiempo de servicio, feriado, si requiere ratificación y los plazos.</li><li>Completa la <strong>Firma del finiquito</strong>: lugar, dirección, fecha y hora (no puede ser domingo ni feriado).</li><li>Usa <strong>Generar finiquito</strong>. En la lista imprimes el finiquito y las cartas. Mientras no esté firmado puedes <strong>Editar</strong> o <strong>Eliminar</strong>.</li><li>Cuando se firme, márcalo <strong>Firmado</strong> (30 días o menos) o <strong>Ratificado</strong> (más de 30 días, ante ministro de fe).</li></ol>"
      },
      {
        "icono": "🔎",
        "titulo": "Qué calcula",
        "contenido": "<ul><li><strong>Feriado proporcional</strong> exacto (días y valor día sin redondear). Con <strong>30 días de servicio o menos</strong> el feriado va incluido en la remuneración (Art. 44) y no se paga aparte.</li><li>Indemnizaciones, cuando la causal las exige (necesidades de la empresa), y la sustitutiva del aviso previo si se avisó con menos de 30 días.</li><li><strong>Gratificación proporcional</strong> (Art. 52), si marcas la casilla: se paga en la liquidación del mes de término.</li><li><strong>Plazos:</strong> 10 días hábiles para pagar el finiquito y 3 para la carta de aviso, contando de lunes a sábado sin feriados.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Antes de generar, consulta el Registro Nacional de Deudores de Pensiones de Alimentos (Ley 21.389) y marca la casilla: no retener cuando corresponde se multa con el doble. Ten cargados los feriados del año siguiente: los plazos de fin de año los necesitan."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "Contratos · Asistencia (última marca) · Vacaciones · Remuneraciones (el último mes) · Centralización · Alertas."
      }
    ],
    "faq": [
      {
        "p": "¿La remuneración del último mes va en el finiquito?",
        "r": "No. Se paga en la liquidación de sueldo de ese mes; el finiquito incluye lo que se debe por el término."
      },
      {
        "p": "¿Por qué no se paga feriado si trabajó 30 días o menos?",
        "r": "Porque la ley considera que en esos casos el feriado va incluido en la remuneración (Art. 44 inc. 4, criterio de la Dirección del Trabajo). Tampoco requiere ratificación ante ministro de fe; basta la firma."
      },
      {
        "p": "¿Cuándo se descuenta el seguro de cesantía?",
        "r": "Solo cuando se paga indemnización por años de servicio por necesidades de la empresa o desahucio (Art. 161): se rebaja lo que el empleador aportó a la cuenta individual. En contratos de temporada, plazo fijo u obra no corresponde."
      },
      {
        "p": "¿Puedo corregir un finiquito ya generado?",
        "r": "Sí, con Editar, mientras no esté Firmado o Ratificado. Conserva el mismo folio. Uno firmado ya no se modifica."
      },
      {
        "p": "¿Qué causales necesitan revisión de un abogado?",
        "r": "Los despidos del Art. 160 (hay que probar los hechos) y los casos con fuero laboral."
      }
    ]
  },

  "asistencia": {
    "titulo": "📅 Control de Asistencia",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Controlar quién vino a trabajar cada día, a qué hora entró y salió, y cuántas horas hizo. Lo que se registra aquí es lo que usa la liquidación para descontar faltas. La colación del contrato se descuenta solo en jornadas de más de 5 horas."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Asistencia del Día:</strong> usa ‹ › y <strong>Hoy</strong> para cambiar de día. Salen quienes tenían contrato ese día o marcaron. La entrada es la hora fija del contrato (debajo, en gris, la hora real del escaneo); la jornada se compara con el horario del contrato: Completa, Incompleta, Con horas extra o Revisar (+12 h). Las tarjetas de arriba filtran la tabla.<ul><li><strong>Agregar salida:</strong> en un turno \"En curso\", deja la entrada fija y pide solo la salida (propone la del contrato). No pide motivo y queda en el historial 🕘.</li><li><strong>Marcar</strong> registra a quien no marcó (propone el horario del contrato).</li><li><strong>Corregir</strong> y <strong>Anular</strong> piden el motivo y quedan en el historial 🕘.</li><li><strong>Cerrar turno</strong> pone la misma salida a varios a la vez.</li></ul></li><li><strong>Registro Manual:</strong> para cargar a un trabajador a mano (mismas reglas: no deja fechas futuras ni fuera del contrato, y avisa si tiene permiso o licencia ese día), o subir un Excel con varios cuando no se usó la App. Las horas se escriben como 8:00 o 08:00.</li><li><strong>Planilla del mes:</strong> elige la empresa mandante y revisa el mes completo. Busca por trabajador o por día; al hacer clic en un día ves cuántos vinieron y cuántos faltaron.</li></ul>"
      },
      {
        "icono": "🔎",
        "titulo": "Qué significa cada marca (Planilla del mes)",
        "contenido": "✓ vino · ✗ faltó · V vacaciones · PE permiso · L licencia · F feriado · · no le tocaba trabajar · – sin contrato ese día · S faena suspendida · <strong>?</strong> nadie de la empresa marcó ese día (hay que revisarlo)"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Antes de liquidar, revisa la Planilla del mes de cada empresa: clasifica cada ✗ (permiso, licencia o falta), resuelve los días con ? y cierra los turnos sin salida. Las alertas te llevan directo al día de cada caso."
      },
      {
        "icono": "🔗",
        "titulo": "Se conecta con",
        "contenido": "App de asistencia (QR en terreno) → Asistencia → Ausencias y Permisos → Bonos y Horas Extras → Remuneraciones."
      }
    ],
    "faq": [
      {
        "p": "¿Cómo cierro un turno que quedó sin salida?",
        "r": "Desde la alerta \"Turno sin cerrar\" (abre ese día) o yendo al día en Asistencia del Día: usa Agregar salida en la fila \"En curso\". La entrada no se toca."
      },
      {
        "p": "¿Por qué un día sale con \"?\" y no como falta?",
        "r": "Porque nadie de esa empresa marcó ese día: puede ser faena suspendida o que no se usó la App. Resuélvelo con \"Faena suspendida\", \"Cargar asistencia\" o \"Todos faltaron\"."
      },
      {
        "p": "¿Puedo corregir una marcación de otro día?",
        "r": "Sí. Elige la fecha en Asistencia del Día y usa Corregir; el cambio queda en el historial con su motivo."
      },
      {
        "p": "¿Qué pasa si borro una marcación?",
        "r": "No se borra: se anula con su motivo. Sale del día (no cuenta en horas ni faltas) y queda en el historial 🕘 como respaldo."
      },
      {
        "p": "¿Qué ve el operador de una empresa mandante?",
        "r": "Solo la asistencia de su empresa."
      }
    ]
  },

  "config": {
    "titulo": "🔐 Seguridad",
    "secciones": [
      {
        "icono": "🎯",
        "titulo": "Para qué sirve",
        "contenido": "Definir quién entra al sistema, respaldar la información y mantener tus datos de administrador."
      },
      {
        "icono": "📋",
        "titulo": "Paso a paso",
        "contenido": "<ul><li><strong>Usuarios del sistema:</strong> el <strong>administrador</strong> (tú) ve todo. Con <strong>Agregar operador</strong> creas un usuario por empresa mandante, que solo ve y registra la asistencia de esa empresa. Usa <strong>Guardar usuarios</strong>.</li><li><strong>Respaldo de datos:</strong> <strong>Descargar respaldo</strong> guarda una copia de todo en un archivo; <strong>Restaurar respaldo…</strong> la vuelve a cargar.</li><li><strong>Datos del administrador:</strong> tu nombre, que aparece en la bienvenida y en los registros que haces.</li></ul>"
      },
      {
        "icono": "💡",
        "titulo": "Consejo",
        "contenido": "Descarga un respaldo cada semana y guárdalo fuera del computador (pendrive, Google Drive o correo). Mientras el sistema funcione en el navegador, borrar el historial o cambiar de equipo borra los datos."
      },
      {
        "icono": "🔎",
        "titulo": "Contraseñas",
        "contenido": "Las contraseñas se guardan cifradas: nadie puede verlas, ni siquiera el administrador. Tras 5 intentos fallidos el ingreso se bloquea un minuto."
      }
    ],
    "faq": [
      {
        "p": "Olvidé la contraseña de un operador",
        "r": "Entra como administrador, escribe una contraseña nueva para ese operador y guarda."
      },
      {
        "p": "¿Restaurar un respaldo borra lo actual?",
        "r": "Sí, lo reemplaza. Por eso, antes de restaurar, el sistema descarga automáticamente un respaldo de lo que hay ahora."
      }
    ]
  }
};


/* ── 2. CREAR PANEL EN EL DOM ──────────────────────────── */
function initAyuda() {
  // Inyectar estilos
  const style = document.createElement('style');
  style.textContent = `
    /* ── Botón ayuda en topbar ── */
    #btn-ayuda-flotante {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      background: var(--azul, #2563EB);
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background .15s, transform .1s;
      white-space: nowrap;
    }
    #btn-ayuda-flotante:hover { background: var(--t-acento-osc, #0A4651); transform: translateY(-1px); }
    #btn-ayuda-flotante:active { transform: translateY(0); }

    /* ── Panel flotante ── */
    #panel-ayuda {
      position: fixed;
      top: 80px;
      right: 24px;
      width: 380px;
      max-height: 80vh;
      background: var(--fondo, #fff);
      border: 1px solid var(--borde, #e5e7eb);
      border-radius: 14px;
      box-shadow: 0 8px 40px rgba(0,0,0,.14), 0 2px 8px rgba(0,0,0,.08);
      z-index: 1200;
      display: none;
      flex-direction: column;
      overflow: hidden;
      user-select: none;
    }
    #panel-ayuda.visible { display: flex; }

    /* Header del panel */
    #ayuda-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px 12px;
      background: var(--t-fondo-2, #F0F2F4);
      color: var(--t-tinta, #0B1218);
      border-bottom: 1px solid var(--t-linea, #D9DEE3);
      border-radius: 14px 14px 0 0;
      cursor: grab;
      flex-shrink: 0;
    }
    #ayuda-header:active { cursor: grabbing; }
    #ayuda-titulo {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: -.2px;
    }
    #ayuda-header-btns {
      display: flex;
      gap: 4px;
    }
    .ayuda-hbtn {
      background: #fff;
      border: 1.5px solid var(--t-campo, #6B7682);
      color: var(--t-tinta, #0B1218);
      width: 28px;
      height: 28px;
      border-radius: 7px;
      cursor: pointer;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background .15s;
    }
    .ayuda-hbtn:hover { background: var(--t-linea, #D9DEE3); }

    /* Estado minimizado */
    #panel-ayuda.minimizado { max-height: 52px; }
    #panel-ayuda.minimizado #ayuda-body { display: none; }
    #panel-ayuda.minimizado { border-radius: 14px; }

    /* Body scrollable */
    #ayuda-body {
      overflow-y: auto;
      flex: 1;
      padding: 0 0 12px;
      scrollbar-width: thin;
      scrollbar-color: #d1d5db transparent;
    }

    /* Secciones */
    .ayuda-seccion {
      padding: 14px 16px 10px;
      border-bottom: 1px solid var(--borde, #f0f0f0);
    }
    .ayuda-seccion:last-child { border-bottom: none; }
    .ayuda-sec-titulo {
      font-size: 14px;
      font-weight: 700;
      color: var(--t-tinta, #0B1218);
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .ayuda-sec-cuerpo {
      font-size: 14.5px;
      color: var(--texto, #1f2937);
      line-height: 1.55;
    }
    .ayuda-sec-cuerpo ul, .ayuda-sec-cuerpo ol {
      margin: 4px 0 0 16px;
      padding: 0;
    }
    .ayuda-sec-cuerpo li { margin-bottom: 3px; }

    /* FAQ */
    #ayuda-faq { padding: 14px 16px 4px; }
    .ayuda-faq-titulo {
      font-size: 14px;
      font-weight: 700;
      color: var(--t-tinta, #0B1218);
      margin-bottom: 8px;
    }
    .ayuda-faq-item {
      margin-bottom: 10px;
    }
    .ayuda-faq-p {
      font-size: 14px;
      font-weight: 600;
      color: var(--texto, #1f2937);
      margin-bottom: 2px;
      cursor: pointer;
      display: flex;
      align-items: flex-start;
      gap: 6px;
    }
    .ayuda-faq-p::before { content: 'P'; font-size:12px; font-weight:800; color: var(--azul,#2563EB); flex-shrink:0; margin-top:1px; }
    .ayuda-faq-r {
      font-size: 14px;
      color: var(--texto2, #6b7280);
      line-height: 1.5;
      padding-left: 16px;
    }

    /* Consejo del día (highlight verde) */
    .ayuda-highlight {
      margin: 0 16px 12px;
      padding: 10px 12px;
      background: var(--t-fondo-2, #F0F2F4);
      border-left: 4px solid var(--t-acento, #0F5E6E);
      border-radius: 0 6px 6px 0;
      font-size: 14px;
      color: var(--t-tinta, #0B1218);
      line-height: 1.5;
    }

    /* Empty state */
    .ayuda-empty {
      padding: 32px 16px;
      text-align: center;
      color: var(--texto3, #9ca3af);
      font-size: 13px;
    }
  `;
  document.head.appendChild(style);

  // Crear panel
  const panel = document.createElement('div');
  panel.id = 'panel-ayuda';
  panel.innerHTML = `
    <div id="ayuda-header">
      <div id="ayuda-titulo">📖 Ayuda</div>
      <div id="ayuda-header-btns">
        <button class="ayuda-hbtn" id="ayuda-btn-min" title="Minimizar" onclick="toggleMinAyuda()">─</button>
        <button class="ayuda-hbtn" id="ayuda-btn-cerrar" title="Cerrar" onclick="cerrarAyuda()">✕</button>
      </div>
    </div>
    <div id="ayuda-body">
      <div class="ayuda-empty">Navega a un módulo para ver la ayuda</div>
    </div>
  `;
  document.body.appendChild(panel);

  // Crear botón en topbar
  const topActions = document.getElementById('top-actions');
  if (topActions) {
    // Botón Ayuda
    const btnAyuda = document.createElement('button');
    btnAyuda.id = 'btn-ayuda-flotante';
    btnAyuda.innerHTML = '📖 Ayuda';
    btnAyuda.onclick = toggleAyuda;
    // Insertar antes del indicador de conexión
    topActions.insertBefore(btnAyuda, topActions.firstChild);
  }

  // Hacer el panel movible (drag)
  _initDragAyuda();
}


/* ── 3. MOSTRAR CONTENIDO SEGÚN MÓDULO ─────────────────── */
let _moduloAyudaActual = null;

function actualizarAyuda(moduloId) {
  // Normalizar ID (quitar 'p-')
  const id = moduloId.replace(/^p-/, '');
  _moduloAyudaActual = id;

  const datos = AYUDA_CONTENIDO[id];
  const body  = document.getElementById('ayuda-body');
  const titulo = document.getElementById('ayuda-titulo');
  if (!body) return;

  if (!datos) {
    body.innerHTML = `<div class="ayuda-empty">No hay ayuda disponible<br>para este módulo aún.</div>`;
    if (titulo) titulo.textContent = '📖 Ayuda';
    return;
  }

  if (titulo) titulo.textContent = datos.titulo;

  // Construir secciones
  let html = '';
  datos.secciones.forEach(sec => {
    html += `
      <div class="ayuda-seccion">
        <div class="ayuda-sec-titulo">${sec.icono} ${sec.titulo}</div>
        <div class="ayuda-sec-cuerpo">${sec.contenido}</div>
      </div>`;
  });

  // FAQ
  if (datos.faq && datos.faq.length) {
    html += `<div id="ayuda-faq"><div class="ayuda-faq-titulo">❓ Preguntas frecuentes</div>`;
    datos.faq.forEach(item => {
      html += `
        <div class="ayuda-faq-item">
          <div class="ayuda-faq-p">${item.p}</div>
          <div class="ayuda-faq-r">${item.r}</div>
        </div>`;
    });
    html += `</div>`;
  }

  body.innerHTML = html;
  body.scrollTop = 0;
}


/* ── 4. TOGGLE / CERRAR / MINIMIZAR ────────────────────── */
function toggleAyuda() {
  const panel = document.getElementById('panel-ayuda');
  if (!panel) return;
  const abierto = panel.classList.contains('visible');
  if (abierto) {
    cerrarAyuda();
  } else {
    panel.classList.add('visible');
    panel.classList.remove('minimizado');
    // Cargar contenido del módulo activo si hay uno
    if (_moduloAyudaActual) {
      actualizarAyuda(_moduloAyudaActual);
    }
  }
}

function cerrarAyuda() {
  const panel = document.getElementById('panel-ayuda');
  if (panel) panel.classList.remove('visible', 'minimizado');
}

function toggleMinAyuda() {
  const panel = document.getElementById('panel-ayuda');
  const btn   = document.getElementById('ayuda-btn-min');
  if (!panel) return;
  const min = panel.classList.toggle('minimizado');
  if (btn) btn.textContent = min ? '□' : '─';
}


/* ── 5. DRAG (mover el panel) ──────────────────────────── */
function _initDragAyuda() {
  const panel  = document.getElementById('panel-ayuda');
  const header = document.getElementById('ayuda-header');
  if (!panel || !header) return;

  let dragging = false, startX, startY, origLeft, origTop;

  header.addEventListener('mousedown', e => {
    // Ignorar clicks en botones
    if (e.target.closest('.ayuda-hbtn')) return;
    dragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = panel.getBoundingClientRect();
    origLeft = rect.left;
    origTop  = rect.top;
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    let newLeft = origLeft + dx;
    let newTop  = origTop  + dy;
    // Mantener dentro del viewport
    newLeft = Math.max(0, Math.min(newLeft, window.innerWidth  - panel.offsetWidth));
    newTop  = Math.max(0, Math.min(newTop,  window.innerHeight - 60));
    panel.style.left  = newLeft + 'px';
    panel.style.right = 'auto';
    panel.style.top   = newTop  + 'px';
  });

  document.addEventListener('mouseup', () => {
    dragging = false;
    document.body.style.userSelect = '';
  });
}


/* ── 6. HOOK EN irA() ──────────────────────────────────── */
// Se llama desde irA() en core.js pasando el id del módulo
function onCambioModuloAyuda(idPagina) {
  _moduloAyudaActual = idPagina.replace(/^p-/, '');
  // Si el panel está abierto, actualizar contenido en tiempo real
  const panel = document.getElementById('panel-ayuda');
  if (panel && panel.classList.contains('visible')) {
    actualizarAyuda(_moduloAyudaActual);
  }
}
