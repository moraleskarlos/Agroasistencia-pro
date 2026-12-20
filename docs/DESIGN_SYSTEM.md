# AgroContratista — Design System 2.0 "Alto contraste"

**Versión:** 2.0 · **Fecha:** 19-12-2026 · **Elegido por:** Carlos Morales (propuesta 4 de 4)
**Archivo fuente:** `base/tema.css`. Se carga al final de `css/estilos.css` y manda sobre todo lo anterior. Si se quita esa línea, el sistema vuelve al aspecto antiguo.

Este documento es la regla para todo lo que se agregue al sistema. Si una pantalla nueva no la sigue, se corrige antes de subirla.

---

## 1. Principios

1. **Legible en jornadas largas.** Fondo blanco, texto casi negro y letra grande. Nada de texto gris claro sobre gris.
2. **El color es solo para estados.** Verde significa bien, ámbar significa revisar, rojo significa problema y el azul petróleo marca la acción o lo que está seleccionado. No se usan colores para decorar: nada de barras de colores, avatares multicolor ni números de colores sin significado.
3. **Un solo acento.** El azul petróleo `#0F5E6E` es el único color de "marca". Se usa en botones principales, en la pestaña activa y en la opción activa del menú.
4. **Sin MAYÚSCULAS sostenidas.** Los títulos, etiquetas y encabezados de tabla van en minúscula normal, con negrita cuando hace falta jerarquía.
5. **Mismo componente, mismo aspecto.** Una pestaña se ve igual en todos los módulos, y lo mismo vale para un aviso o una tabla. Siempre se usan las clases de este documento, no estilos escritos a mano.
6. **Los documentos impresos son aparte.** Contratos, liquidaciones, finiquitos y cartas van en blanco y negro, con su propia letra (Arial o una letra tipo libro). No usan la paleta de pantalla.

---

## 2. Paleta

| Token | Color | Uso |
|---|---|---|
| `--t-tinta` | `#0B1218` | Texto principal (contraste 19:1) |
| `--t-tinta-2` | `#3A4650` | Texto secundario, subtítulos (9,9:1) |
| `--t-tinta-3` | `#55626E` | Texto de apoyo, placeholders (6,4:1) |
| `--t-acento` | `#0F5E6E` | Azul petróleo: botón principal, pestaña y menú activos (7,6:1) |
| `--t-acento-osc` | `#0A4651` | Acento al pasar el mouse |
| `--t-acento-sua` | `#E4F0F2` | Fondo suave del acento (selección, "en curso") |
| `--t-fondo` | `#FFFFFF` | Fondo de contenido y tarjetas |
| `--t-fondo-2` | `#F0F2F4` | Menú lateral, cabeceras de tabla, cajas neutras |
| `--t-linea` | `#D9DEE3` | Divisores |
| `--t-borde` | `#C9D0D6` | Contorno de tarjetas |
| `--t-campo` | `#6B7682` | Contorno de campos editables (4,6:1, cumple WCAG 1.4.11) |

**Estados** (siempre en par fuerte + suave):

| Estado | Fuerte | Suave | Cuándo |
|---|---|---|---|
| OK | `--t-ok` `#146C43` | `--t-ok-sua` `#E6F4EC` | Vigente, vino, liquidación lista, cerrado |
| Aviso | `--t-aviso` `#8A5300` | `--t-aviso-sua` `#FDF3E1` | Revisar, iniciar trámite, permiso, sin marcaciones |
| Peligro | `--t-peligro` `#B42318` | `--t-peligro-sua` `#FDECEA` | Faltó, vencido, error, datos cambiaron |
| En curso / selección | `--t-acento` | `--t-acento-sua` | Jornada activa, día seleccionado, vacaciones |

**Severidad de alertas:** crítica `#B42318` · importante `#B93815` (naranja) · preventiva `#8A5300` (ámbar).

> Los nombres antiguos (`--azul`, `--verde`, `--texto2`, `--color-primario`, etc.) siguen funcionando porque apuntan a estos tokens. En código nuevo se usan los `--t-*`.

---

## 3. Tipografía

- **Letra:** Atkinson Hyperlegible, diseñada para leerse bien; distingue el 0 de la O y el 1 de la l. Viene incluida en `/fonts`, con licencia OFL, y funciona sin internet.
- **Respaldo:** `'Segoe UI', system-ui, sans-serif`.
- **Pesos:** solo 400 (normal) y 700 (negrita).
- **Cifras alineadas** en RUT, montos y horas: `font-variant-numeric: tabular-nums`. No se usa Courier ni monospace.

| Elemento | Tamaño |
|---|---|
| Título de página (`.sec-title`) | 26 px |
| Título de tarjeta (`.card-title`) | 18 px |
| Título de sección de formulario (`.form-section`) | 16 px, con regla inferior de 2 px |
| Texto base, campos, botones | 15 px |
| Etiquetas de campo (`label`) | 14 px negrita |
| Texto de tabla | 14,5 px · encabezado 13,5 px negrita |
| **Mínimo absoluto** | **12 px**: nada más chico |

**App de asistencia (celular):** texto base de 16 px; nombres y horas en 16 px; botones y casillas más grandes, para usar al sol.

---

## 4. Componentes

### Botones
| Clase | Aspecto | Uso |
|---|---|---|
| `.btn.btn-primary` | Azul petróleo, texto blanco | La acción principal de la pantalla (una por zona) |
| `.btn.btn-secondary` | Blanco con borde `--t-campo` | Acciones secundarias, Cancelar, ✕ limpiar filtro |
| `.btn.btn-danger` | Blanco con borde y texto rojo; rojo lleno al pasar el mouse | Eliminar, Reabrir, Todos faltaron |
| `.btn-sm` | Versión chica | Barras de herramientas y filas de tabla |

Los botones nunca se pintan a mano. Un ✕ para limpiar un filtro es `btn btn-secondary btn-sm`, no verde.

### Pestañas
```html
<div class="tabs">
  <button class="tab activo">Uno</button>
  <button class="tab">Dos <span class="tab-badge">3</span></button>
</div>
```
- Se marcan con un subrayado azul petróleo de 3 px, nunca con un fondo relleno.
- En JavaScript solo se alterna la clase: `btn.classList.toggle('activo', esActiva)`. No se cambia `style`.
- Los contadores usan `.tab-badge`; para urgencias, `.tab-badge.urgente`, que va en rojo.

### Tarjetas
- `.card`: blanca, con borde de 1,5 px `--t-borde`, radio de 12 px y sin sombra.
- `.card-title`: título de 18 px en negrita. `.card-title-oscuro` queda como alias y ya no tiene barra de color.

### Formularios
- Campos con borde de 1,5 px `--t-campo`, radio de 8 px y 15 px de texto. Al enfocarse, borde azul petróleo y un halo suave.
- Las etiquetas van arriba del campo, en 14 px negrita, sin mayúsculas. Se asocian con `for="id"`.
- Las secciones de un formulario usan `.form-section`: título más una regla inferior de 2 px, sin fondo de color.

### Tablas
- `.tabla`: encabezado con fondo `--t-fondo-2` y línea inferior de 2 px en tinta; filas separadas por `--t-linea`; al pasar el mouse, `#F5F8F9`.
- Los encabezados no van en mayúsculas.
- Las tablas anchas van dentro de `.tabla-wrap`, que tiene desplazamiento horizontal.

### Estados en texto (pastillas)
| Clase | Uso |
|---|---|
| `.badge-verde` / `.pill-ok` | Correcto, vigente, lista |
| `.badge-amarillo` / `.pill-aviso` | Revisar |
| `.badge-rojo` / `.pill-mal` | Problema |
| `.badge-azul` | En curso (ej. "Activo" en asistencia) |
| `.badge-gris` / `.pill-cero` | Neutro, cerrado administrativamente |
| `.pill-pend` | Pendiente sin alarma: borde punteado (ej. "Por generar") |

**Regla:** un estado siempre lleva **texto**, no solo color ni emoji. Ejemplo: "✓ Liquidación lista", no 🟢 solo.

### Avisos
| Clase | Uso |
|---|---|
| `.aviso` | Información neutra (caja gris) |
| `.aviso.aviso-ok` | Confirmación (verde suave) |
| `.aviso-alerta` | Algo que hay que hacer: fondo ámbar suave con franja izquierda de 5 px |
| `.aviso-alerta.ok` | Lo mismo, cuando ya está al día (verde) |

### KPIs
- `.kpi`: borde de 1,5 px, etiqueta en 13,5 px negrita y valor grande.
- **Los valores de referencia van en tinta neutra** (totales, UF, UTM). Solo se pinta el valor cuando es un estado (ej. faltas en rojo, vencidos en rojo).

### Planilla del mes (grilla de asistencia)
Marcas `.ac` de 26×24 px:
- `.ac-ok` ✓ vino
- `.ac-mal` ✗ faltó; si tiene la clase `.clic`, se puede hacer clic para clasificar la ausencia
- `.ac-vac` V vacaciones
- `.ac-per` PE permiso
- `.ac-lic` L licencia
- `.ac-neu` F · – S, neutros
- `.ac-rev` ? sin marcaciones (borde punteado ámbar)

Las listas largas (más de 10 nombres) nunca van en la página: se muestra la cifra y la lista se abre en una **ventana flotante con buscador**.

### Ventanas flotantes
- `.modal-overlay`: fondo `rgba(11,18,24,.55)`.
- La caja es blanca, con radio de 12 px y un máximo de 80 % del alto de la pantalla, con desplazamiento interno.
- Se cierra con ✕, con la tecla Esc o con un clic afuera.

### Menú lateral y barra superior
- El menú es claro (`--t-fondo-2`). La opción activa va con fondo azul petróleo y texto blanco. Los títulos de grupo van en 12,5 px negrita, sin mayúsculas.
- La barra superior muestra la ruta: "Grupo › **Pantalla**".

---

## 5. Espaciado y forma

- Radio: 8 px en campos y botones, y 12 px en tarjetas y ventanas.
- Contenido de página: 26 px arriba y 30 px a los lados. Tarjetas: 22 px de relleno interior.
- Bordes de 1,5 px en lo que se toca o se lee como contenedor, y de 1 px en divisores.
- Sin sombras en tarjetas. Las sombras solo se usan en ventanas flotantes y avisos que flotan sobre la pantalla.

---

## 6. Accesibilidad

- El texto cumple contraste AA o mejor; todos los textos de la paleta superan 4,5:1 sobre blanco.
- El borde de los campos tiene un contraste de 4,6:1 (WCAG 1.4.11).
- El foco es visible: contorno azul petróleo de 3 px (`:focus-visible`).
- La información nunca depende solo del color: siempre hay texto o símbolo (✓ ✗ V PE…).
- Las etiquetas están asociadas a su campo con `for`, y las ventanas llevan `role="dialog"` y `aria-modal`.

---

## 7. Documentos impresos

- Van en blanco y negro, con Arial o la letra propia del documento. No usan Atkinson ni la paleta de pantalla.
- Los grises para recuadros (`#f1f2f4`) se imprimen limpios en una impresora en blanco y negro. No se usan lila, verde ni azul de fondo.
- Los avisos internos (ej. "tasa básica Mutual") se ven solo en pantalla y no salen impresos.
- Las barras de botones de las ventanas de impresión llevan `.no-print` y usan la paleta de pantalla.

---

## 8. Checklist para una pantalla nueva

- [ ] Usa `.tabs/.tab`, `.card`, `.btn-*`, `.tabla`, `.aviso*` y `.badge-*`, sin colores escritos a mano (`#hex`) en el HTML ni en el JS.
- [ ] Ningún texto de menos de 12 px ni en MAYÚSCULAS sostenidas.
- [ ] El color aparece solo donde hay un estado, y ese estado también tiene texto.
- [ ] Un solo botón primario por zona.
- [ ] Las listas largas van en una ventana flotante con buscador, no en la página.
- [ ] Funciona para el operador (ve solo su empresa mandante) cuando corresponde.
- [ ] Tiene su entrada en la Ayuda (`js/ayuda.js`) con el formato de 6 bloques.

---

## 9. Historial

| Fecha | Cambio |
|---|---|
| 18-12-2026 | Se elige la propuesta 4 "Alto contraste" entre 4 paletas |
| 18–19-12-2026 | Aplicación por grupos: base, Dashboard/Alertas, Gestión, Operaciones, Remuneraciones, Seguridad/Ayuda/ingreso, App de asistencia, documentos impresos |
| 19-12-2026 | Estado de liquidación en columna propia; Planilla del mes; Ayuda reescrita; plantilla Excel con menús desplegables |
