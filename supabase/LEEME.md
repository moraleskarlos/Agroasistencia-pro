# Migración a Supabase — diseño (Paso E)

> **Estado:** borrador para revisión. `esquema.sql` **aún no se ejecuta** en
> Supabase. El sistema sigue guardando todo en el navegador hasta que se
> decida migrar.

## Idea general

| Concepto | Hoy (navegador) | En Supabase |
|---|---|---|
| Quién usa el sistema | Un navegador | Una **cuenta** por contratista (puede tener varias empresas propias) |
| Usuarios | `agro_cfg.usuarios` (admin + operadores, clave cifrada) | **Supabase Auth** + tabla `usuarios` (rol `admin` u `operador`, mandante del operador) |
| Seguridad | Llave de la puerta (solo pantalla) | **Reglas por fila (RLS)**: cada cuenta ve solo lo suyo; el operador solo su mandante y solo asistencia |
| Datos | Un arreglo JSON por clave de `localStorage` | Una tabla por tipo de dato, con las columnas clave + el registro completo en `datos` (jsonb) |
| Asistencia | Una clave por día (`asistencia_AAAA-MM-DD`) | Una tabla `asistencia`, una fila por persona y día |
| Respaldo | Archivo `.json` manual (Seguridad → Respaldo) | Automático en Supabase; el archivo de respaldo sirve para **cargar los datos la primera vez** |

## De dónde sale cada tabla

| Clave en el navegador | Tabla |
|---|---|
| `agro_empresas_propias` + `agro_previred_cfg` | `empresas_propias` (columna `previred`) |
| `agro_empresas` | `mandantes` |
| `agro_trabajadores` | `trabajadores` |
| `agro_contratos` | `contratos` |
| `agro_anexos` | `anexos` |
| `agro_carpeta` | `carpeta_documentos` |
| `contrato_numero_contador` | `contadores` |
| `credenciales_qr` | `credenciales_qr` |
| `asistencia_<fecha>` + `agro_asist_anuladas` | `asistencia` (las anuladas con `anulado_el`) |
| `agro_novedades` | `novedades` |
| `agro_haberes_variables` | `haberes_variables` |
| `agro_descuentos` | `descuentos` |
| `agro_jornada_especial` | `horas_extra` |
| `agro_vacaciones_extra` | `vacaciones_extra` |
| `agro_liquidaciones` | `liquidaciones` |
| `agro_finiquitos` | `finiquitos` |
| `agro_ajustes` | `ajustes` |
| `agro_meses_cerrados` | `meses_cerrados` |
| `agro_indicadores` | `indicadores` |
| `agro_feriados` | `feriados` |
| `agro_plan_cuentas`, `agro_cfg` (sin usuarios) | `configuracion` |
| `agro_alertas_leidas` | `alertas_leidas` (por usuario) |
| `agro_fichas_recibidas` | `fichas_recibidas` (el formulario público las agrega con `enviar_ficha(token, datos)`; el QR lleva el token de `enlaces_ficha`) |
| `agro_sesion`, `agro_sesion_app`, `agro_login_bloqueo`, `agro_sidebar_colapsado`, `agro_ultimo_respaldo`, `rp_borrador_trabajador` | No se migran (son de la sesión o de la pantalla) |

## Reglas que garantiza la base de datos
- Cada cuenta ve **solo sus datos** (probado: otra cuenta ve 0 filas).
- El **operador**: lee solo los trabajadores de su mandante y registra
  asistencia solo de su mandante (incluye "registrados sin ficha").
- **Asistencia**: una sola marcación vigente por persona y día; no se
  puede borrar, solo anular con motivo.
- **Liquidaciones**: no se pueden borrar, solo reabrir (versión).

## Orden de la migración (cuando se decida)
1. Terminar en el sistema actual la capa de datos (`js/datos.js`) y el paso
   de RUT a ID en todos los módulos (Paso E2 y E3).
2. Crear el proyecto Supabase y correr `esquema.sql` (SQL Editor → Run).
3. Crear la cuenta y el usuario admin.
4. Descargar un **respaldo** desde Seguridad y cargarlo con un script de
   migración (lee el `.json` y llena las tablas).
5. Cambiar `js/datos.js` para que lea y escriba en Supabase.
6. Probar con la cuenta real y recién entonces dejar de usar el navegador.

## Verificación hecha (18-12-2026)
`esquema.sql` se ejecutó dos veces seguidas en un Postgres de prueba (sin
errores: se puede repetir) y se probaron las reglas: aislamiento entre
cuentas, operador limitado a su mandante, asistencia sin borrado y una
marcación vigente por persona y día.
