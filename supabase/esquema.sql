-- ════════════════════════════════════════════════════════════════════
--  AgroContratista — Esquema de base de datos para Supabase (Postgres)
--  Paso E1 · 18-12-2026 · BORRADOR PARA REVISIÓN — AÚN NO SE EJECUTA
--
--  Cómo está pensado (ver supabase/LEEME.md):
--  · Cada contratista que usa el sistema es una CUENTA. Todo dato lleva
--    cuenta_id y las reglas de seguridad (RLS) solo dejan ver lo de la
--    propia cuenta. Una cuenta puede tener varias empresas propias.
--  · Cada tabla guarda las columnas que se usan para buscar, filtrar o
--    relacionar (ids, RUT, fechas, montos clave) y el registro COMPLETO
--    en "datos" (jsonb). Así la migración desde el navegador no pierde
--    ningún campo y el sistema puede seguir creciendo sin cambiar tablas.
--  · Los ids son los mismos que hoy usa el sistema (texto), para que la
--    migración sea un copiar y pegar del archivo de respaldo.
--  · Se puede correr más de una vez sin borrar datos.
-- ════════════════════════════════════════════════════════════════════

-- ── 1. Cuentas y usuarios ───────────────────────────────────────────
create table if not exists cuentas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  creado_en   timestamptz not null default now()
);

-- Un usuario de Supabase Auth pertenece a una cuenta, con un rol.
-- admin = dueño/administración · operador = solo asistencia de su mandante.
create table if not exists usuarios (
  id           uuid primary key references auth.users(id) on delete cascade,
  cuenta_id    uuid not null references cuentas(id),
  rol          text not null check (rol in ('admin','operador')),
  nombre       text,
  mandante_id  text,                         -- solo operador
  creado_en    timestamptz not null default now()
);

-- Funciones de apoyo para las reglas de seguridad
create or replace function mi_cuenta() returns uuid
  language sql stable security definer set search_path = public as
  $$ select cuenta_id from usuarios where id = auth.uid() $$;
create or replace function es_admin() returns boolean
  language sql stable security definer set search_path = public as
  $$ select coalesce((select rol = 'admin' from usuarios where id = auth.uid()), false) $$;
create or replace function mi_mandante() returns text
  language sql stable security definer set search_path = public as
  $$ select mandante_id from usuarios where id = auth.uid() $$;

-- ── 2. Empresas ─────────────────────────────────────────────────────
create table if not exists empresas_propias (          -- agro_empresas_propias (+ agro_previred_cfg)
  id          text primary key,
  cuenta_id   uuid not null references cuentas(id) default mi_cuenta(),
  rut         text not null,
  razon_social text,
  datos       jsonb not null default '{}',             -- registro completo
  previred    jsonb not null default '{}',             -- mutual, tasa, sucursal, ccaf
  unique (cuenta_id, rut)
);

create table if not exists mandantes (                 -- agro_empresas
  id          text primary key,
  cuenta_id   uuid not null references cuentas(id) default mi_cuenta(),
  rut         text,
  nombre      text not null,
  datos       jsonb not null default '{}'              -- faenas, dirección, comuna, vigencia…
);

-- ── 3. Personas y contratos ─────────────────────────────────────────
create table if not exists trabajadores (              -- agro_trabajadores
  id                text primary key,
  cuenta_id         uuid not null references cuentas(id) default mi_cuenta(),
  rut               text not null,
  nombre            text not null,
  empresa_propia_id text references empresas_propias(id),
  mandante_id       text references mandantes(id),
  estado            text not null default 'activo',
  datos             jsonb not null default '{}',
  unique (cuenta_id, rut)
);

create table if not exists contratos (                 -- agro_contratos
  id                text primary key,
  cuenta_id         uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id     text not null references trabajadores(id),
  empresa_propia_id text references empresas_propias(id),
  mandante_id       text references mandantes(id),
  numero_contrato   text,
  tipo              text,                              -- temporada | plazo_fijo | indefinido
  fecha_inicio      date,
  fecha_termino     date,
  datos             jsonb not null default '{}'        -- cargo, labor, jornada, sueldo, EPP…
);

create table if not exists anexos (                    -- agro_anexos
  id             text primary key,
  cuenta_id      uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id  text not null references trabajadores(id),
  tipo           text not null,
  fecha_vigencia date,
  datos          jsonb not null default '{}'
);

create table if not exists carpeta_documentos (        -- agro_carpeta
  id                text primary key,
  cuenta_id         uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id     text references trabajadores(id),
  empresa_propia_id text references empresas_propias(id),
  tipo              text not null,                     -- contrato, anexo, liquidacion, finiquito, epp…
  folio             text,
  fecha             date,
  ref_id            text,
  datos             jsonb not null default '{}'
);

create table if not exists contadores (                -- contrato_numero_contador
  cuenta_id         uuid not null references cuentas(id) default mi_cuenta(),
  empresa_propia_id text not null,
  tipo              text not null default 'contrato',
  ultimo            integer not null default 0,
  primary key (cuenta_id, empresa_propia_id, tipo)
);

create table if not exists credenciales_qr (           -- credenciales_qr
  trabajador_id  text primary key references trabajadores(id),
  cuenta_id      uuid not null references cuentas(id) default mi_cuenta(),
  datos          jsonb not null default '{}'
);

-- ── 4. Asistencia ───────────────────────────────────────────────────
-- Una fila por persona y día (hoy: una clave asistencia_AAAA-MM-DD por día).
-- Las marcaciones no se borran: se anulan con motivo (Paso D).
create table if not exists asistencia (                -- asistencia_<fecha> + agro_asist_anuladas
  id               uuid primary key default gen_random_uuid(),
  cuenta_id        uuid not null references cuentas(id) default mi_cuenta(),
  fecha            date not null,
  trabajador_id    text references trabajadores(id),   -- null = registrado en terreno sin ficha
  rut              text not null,
  mandante_id      text references mandantes(id),
  hora_entrada     time,
  hora_salida      time,
  horas_trabajadas numeric(5,2),
  registrado_por   text,
  origen           text,                               -- qr | manual | excel
  pendiente_ficha  boolean not null default false,
  historial        jsonb not null default '[]',        -- correcciones con motivo
  anulado_el       timestamptz,
  anulado_por      text,
  motivo_anulacion text,
  datos            jsonb not null default '{}',
  creado_en        timestamptz not null default now()
);
create unique index if not exists asistencia_un_registro_por_dia
  on asistencia (cuenta_id, fecha, rut) where anulado_el is null;

-- ── 5. Novedades y movimientos del mes ──────────────────────────────
create table if not exists novedades (                 -- agro_novedades (faltas, permisos, licencias, vacaciones)
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  tipo          text not null,
  fecha_inicio  date not null,
  fecha_fin     date,
  aprobado      boolean not null default true,
  datos         jsonb not null default '{}'
);

create table if not exists haberes_variables (         -- agro_haberes_variables (bonos)
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  periodo       text not null,                         -- AAAA-MM
  tipo          text not null,
  monto         integer not null,
  datos         jsonb not null default '{}'
);

create table if not exists descuentos (                -- agro_descuentos
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  periodo       text not null,
  tipo          text not null,
  monto         integer not null,
  datos         jsonb not null default '{}'            -- cuotas, motivo…
);

create table if not exists horas_extra (               -- agro_jornada_especial
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  periodo       text not null,
  fecha         date,
  horas         numeric(5,2),
  datos         jsonb not null default '{}'
);

create table if not exists vacaciones_extra (          -- agro_vacaciones_extra
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text references trabajadores(id),
  datos         jsonb not null default '{}'
);

-- ── 6. Remuneraciones ───────────────────────────────────────────────
create table if not exists liquidaciones (             -- agro_liquidaciones
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  empresa_propia_id text references empresas_propias(id),
  periodo       text not null,
  folio         text,
  version       integer not null default 1,
  liquido       integer,
  datos         jsonb not null default '{}',           -- cálculo completo e historial de versiones
  unique (cuenta_id, trabajador_id, periodo)
);

create table if not exists finiquitos (                -- agro_finiquitos
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text not null references trabajadores(id),
  contrato_id   text references contratos(id),
  fecha_termino date not null,
  causal        text,
  total_a_pagar integer,
  datos         jsonb not null default '{}'
);

create table if not exists ajustes (                   -- agro_ajustes (correcciones de meses cerrados)
  id            text primary key,
  cuenta_id     uuid not null references cuentas(id) default mi_cuenta(),
  trabajador_id text references trabajadores(id),
  periodo       text,
  datos         jsonb not null default '{}'
);

create table if not exists meses_cerrados (            -- agro_meses_cerrados
  cuenta_id         uuid not null references cuentas(id) default mi_cuenta(),
  empresa_propia_id text not null,
  periodo           text not null,
  datos             jsonb not null default '{}',
  primary key (cuenta_id, empresa_propia_id, periodo)
);

-- ── 7. Parámetros ───────────────────────────────────────────────────
create table if not exists indicadores (               -- agro_indicadores
  cuenta_id  uuid not null references cuentas(id) default mi_cuenta(),
  periodo    text not null,
  datos      jsonb not null default '{}',              -- UF, UTM, topes, tasas, reparto 7% CCAF…
  primary key (cuenta_id, periodo)
);

create table if not exists feriados (                  -- agro_feriados
  id         text primary key,
  cuenta_id  uuid not null references cuentas(id) default mi_cuenta(),
  fecha      date not null,
  nombre     text,
  ambito     text default 'nacional'
);

create table if not exists configuracion (             -- agro_plan_cuentas, agro_cfg (sin usuarios)
  cuenta_id  uuid not null references cuentas(id) default mi_cuenta(),
  clave      text not null,                            -- 'plan_cuentas', 'general'
  datos      jsonb not null default '{}',
  primary key (cuenta_id, clave)
);

create table if not exists alertas_leidas (            -- agro_alertas_leidas (por usuario)
  usuario_id uuid not null references usuarios(id) on delete cascade,
  alerta_id  text not null,
  leida_el   timestamptz not null default now(),
  primary key (usuario_id, alerta_id)
);

-- ── 8. Reglas de seguridad (RLS) ────────────────────────────────────
-- Admin: lee y escribe todo lo de su cuenta. Operador: solo lee los
-- trabajadores de su mandante y registra asistencia de ese mandante.
-- Nadie borra asistencia ni liquidaciones (solo se anulan / reabren).
do $$
declare t text;
begin
  foreach t in array array['empresas_propias','mandantes','contratos','anexos','carpeta_documentos',
    'contadores','credenciales_qr','novedades','haberes_variables','descuentos','horas_extra',
    'vacaciones_extra','liquidaciones','finiquitos','ajustes','meses_cerrados','indicadores',
    'feriados','configuracion']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists admin_cuenta on %I', t);
    execute format('create policy admin_cuenta on %I for all using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin())', t);
  end loop;
end $$;

alter table cuentas enable row level security;
drop policy if exists ver_mi_cuenta on cuentas;
create policy ver_mi_cuenta on cuentas for select using (id = mi_cuenta());

alter table usuarios enable row level security;
drop policy if exists ver_usuarios on usuarios;
create policy ver_usuarios on usuarios for select using (cuenta_id = mi_cuenta());
drop policy if exists admin_usuarios on usuarios;
create policy admin_usuarios on usuarios for all using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());

alter table trabajadores enable row level security;
drop policy if exists admin_trabajadores on trabajadores;
create policy admin_trabajadores on trabajadores for all using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());
drop policy if exists operador_ve_su_mandante on trabajadores;
create policy operador_ve_su_mandante on trabajadores for select using (cuenta_id = mi_cuenta() and mandante_id = mi_mandante());

alter table asistencia enable row level security;
drop policy if exists asistencia_leer on asistencia;
create policy asistencia_leer on asistencia for select
  using (cuenta_id = mi_cuenta() and (es_admin() or mandante_id = mi_mandante()));
drop policy if exists asistencia_registrar on asistencia;
create policy asistencia_registrar on asistencia for insert
  with check (cuenta_id = mi_cuenta() and (es_admin() or mandante_id = mi_mandante()));
drop policy if exists asistencia_corregir on asistencia;
create policy asistencia_corregir on asistencia for update
  using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());
-- sin política de DELETE: la asistencia no se borra, se anula.

alter table alertas_leidas enable row level security;
drop policy if exists mis_alertas on alertas_leidas;
create policy mis_alertas on alertas_leidas for all using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- Liquidaciones: tampoco se borran (se reabren con versión).
drop policy if exists admin_cuenta on liquidaciones;
drop policy if exists liq_leer on liquidaciones;
drop policy if exists liq_crear on liquidaciones;
drop policy if exists liq_reabrir on liquidaciones;
create policy liq_leer      on liquidaciones for select using (cuenta_id = mi_cuenta() and es_admin());
create policy liq_crear     on liquidaciones for insert with check (cuenta_id = mi_cuenta() and es_admin());
create policy liq_reabrir   on liquidaciones for update using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());

-- ── Fichas de ingreso por QR (20-12-2026) ───────────────────────────
-- El trabajador llena app/FichaIngreso.html SIN iniciar sesión. El QR lleva
-- un token de la cuenta; el formulario solo puede AGREGAR fichas mediante
-- enviar_ficha() — nunca leerlas. La dueña las ve y aprueba en el sistema.
create table if not exists enlaces_ficha (              -- un enlace (QR) por cuenta
  token       text primary key default replace(gen_random_uuid()::text, '-', ''),
  cuenta_id   uuid not null references cuentas(id) default mi_cuenta(),
  activo      boolean not null default true,
  creado_en   timestamptz not null default now()
);
create table if not exists fichas_recibidas (           -- agro_fichas_recibidas
  id             text primary key default gen_random_uuid()::text,
  cuenta_id      uuid not null references cuentas(id),
  recibida_el    timestamptz not null default now(),
  estado         text not null default 'pendiente' check (estado in ('pendiente','aprobada')),
  rut            text,
  datos          jsonb not null,                        -- ficha completa enviada por el trabajador
  trabajador_id  text,                                  -- se llena al aprobar
  aprobada_el    timestamptz
);
alter table enlaces_ficha enable row level security;
drop policy if exists admin_enlaces on enlaces_ficha;
create policy admin_enlaces on enlaces_ficha for all using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());
alter table fichas_recibidas enable row level security;
drop policy if exists admin_fichas on fichas_recibidas;
create policy admin_fichas on fichas_recibidas for all using (cuenta_id = mi_cuenta() and es_admin()) with check (cuenta_id = mi_cuenta() and es_admin());
-- (sin política para "anon": el público no puede leer ni modificar nada)

-- Única puerta para el formulario público: valida el token y agrega la ficha.
create or replace function enviar_ficha(p_token text, p_datos jsonb) returns text
  language plpgsql security definer set search_path = public as $$
declare v_cuenta uuid; v_id text;
begin
  select cuenta_id into v_cuenta from enlaces_ficha where token = p_token and activo;
  if v_cuenta is null then raise exception 'Enlace no válido'; end if;
  if jsonb_typeof(p_datos) <> 'object' or length(p_datos::text) > 20000 then raise exception 'Ficha no válida'; end if;
  insert into fichas_recibidas (cuenta_id, rut, datos) values (v_cuenta, p_datos->>'rut', p_datos)
  returning id into v_id;
  return v_id;
end $$;
revoke all on function enviar_ficha(text, jsonb) from public;
grant execute on function enviar_ficha(text, jsonb) to anon, authenticated;
