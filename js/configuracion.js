/* ════ CONFIGURACIÓN ════ */

function guardarConfig(){
  cfg.supabase_url=document.getElementById('config-url').value.trim();
  cfg.supabase_key=document.getElementById('config-key').value.trim();
  guardarCfg(); iniciarSupabase(); toast('✅ Configuración guardada','exito');
}

function guardarDatosAdmin(){
  cfg.admin_nombre=document.getElementById('config-admin-nombre').value.trim();
  cfg.faena=document.getElementById('config-faena').value.trim();

  guardarCfg();
  actualizarUI();

  toast('✅ Datos guardados','exito');
}

function cargarFormConfig(){
  document.getElementById('config-url').value=cfg.supabase_url||'';
  document.getElementById('config-key').value=cfg.supabase_key||'';
  document.getElementById('config-admin-nombre').value=cfg.admin_nombre||'';
  document.getElementById('config-faena').value=cfg.faena||'';
  cargarFormUsuarios();
  renderEstadoRespaldo();
}

/* ✅ Paso 1 Seguridad (23-11-2026) — S2: las contraseñas nunca se
   muestran (se guardan cifradas); el campo vacío mantiene la actual.
   S4: el operador se amarra al mandante por ID. S8: validaciones. */
function cargarFormUsuarios(){
  const u = cfg.usuarios || {};
  const el1 = document.getElementById('cfg-admin-user');
  const el2 = document.getElementById('cfg-admin-pass');
  const el3 = document.getElementById('cfg-admin-pass2');
  if(el1) el1.value = u.admin?.usuario || '';
  if(el2){ el2.value = ''; el2.placeholder = u.admin?.hash ? '•••••• (vacío = sin cambios)' : 'Mínimo 6 caracteres'; }
  if(el3) el3.value = '';
  // copia de trabajo: los cambios se aplican recién al "Guardar usuarios"
  _operadoresEdit = (u.operadores || []).map(op => ({ ...op, _nueva: '' }));
  renderOperadores();
}

let _operadoresEdit = [];

function renderOperadores(){
  const lista = document.getElementById('cfg-operadores-lista');
  if(!lista) return;
  if(!_operadoresEdit.length){
    lista.innerHTML = '<div style="font-size:12px;color:var(--texto3);text-align:center;padding:8px;">Sin operadores — usa "Agregar operador"</div>';
    return;
  }
  const esc = v => String(v||'').replace(/"/g,'&quot;');
  lista.innerHTML = _operadoresEdit.map((op, i) => `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:6px;align-items:center;margin-bottom:8px;">
      <input type="text" value="${esc(op.usuario)}" placeholder="Usuario"
        onchange="editarOperador(${i},'usuario',this.value)"
        style="padding:7px 9px;border-radius:7px;border:1px solid var(--borde);font-size:12px;">
      <input type="password" value="" autocomplete="new-password"
        placeholder="${op.hash ? '•••••• (vacío = sin cambios)' : 'Contraseña (mín. 6)'}"
        onchange="editarOperador(${i},'password',this.value)"
        style="padding:7px 9px;border-radius:7px;border:1px solid var(--borde);font-size:12px;">
      <select onchange="editarOperador(${i},'mandante_id',this.value)"
        style="padding:7px 9px;border-radius:7px;border:1px solid var(--borde);font-size:12px;">
        <option value="">— Mandante —</option>
        ${empresas.map(e => { const id = e.id || e.rut; return `<option value="${id}" ${op.mandante_id===id?'selected':''}>${e.nombre}</option>`; }).join('')}
      </select>
      <button onclick="eliminarOperador(${i})" class="btn btn-danger btn-sm" title="Eliminar">
        <i class="ti ti-trash"></i>
      </button>
    </div>`).join('');
}

function agregarOperador(){
  _operadoresEdit.push({ usuario:'', mandante_id:'', _nueva:'' });
  renderOperadores();
}

function editarOperador(i, campo, valor){
  const op = _operadoresEdit[i]; if(!op) return;
  if(campo === 'password') op._nueva = String(valor||'').trim();
  else if(campo === 'usuario') op.usuario = String(valor||'').trim().toLowerCase();
  else op[campo] = valor;
}

function eliminarOperador(i){
  _operadoresEdit.splice(i, 1);
  renderOperadores();
}

function guardarUsuarios(){
  const user  = (document.getElementById('cfg-admin-user')?.value || '').trim().toLowerCase();
  const pass  = (document.getElementById('cfg-admin-pass')?.value || '').trim();
  const pass2 = (document.getElementById('cfg-admin-pass2')?.value || '').trim();
  const u = cfg.usuarios || {};

  // ── Admin ──
  if(!user || /\s/.test(user)){ toast('⚠️ El usuario administrador no puede quedar vacío ni tener espacios','error'); return; }
  if(pass || pass2 || !u.admin?.hash){
    if(pass.length < 6){ toast('⚠️ La contraseña debe tener al menos 6 caracteres','error'); return; }
    if(pass !== pass2){ toast('⚠️ Las contraseñas del administrador no coinciden','error'); return; }
  }

  // ── Operadores ──
  const vistos = new Set([user]);
  for(const [i, op] of _operadoresEdit.entries()){
    const n = `Operador ${i+1}`;
    if(!op.usuario || /\s/.test(op.usuario)){ toast(`⚠️ ${n}: escribe un usuario, sin espacios`,'error'); return; }
    if(vistos.has(op.usuario)){ toast(`⚠️ El usuario "${op.usuario}" está repetido`,'error'); return; }
    vistos.add(op.usuario);
    if(!op.mandante_id){ toast(`⚠️ ${n} (${op.usuario}): elige su mandante`,'error'); return; }
    if(!op.hash && !op._nueva){ toast(`⚠️ ${n} (${op.usuario}): falta la contraseña`,'error'); return; }
    if(op._nueva && op._nueva.length < 6){ toast(`⚠️ ${n} (${op.usuario}): la contraseña debe tener al menos 6 caracteres`,'error'); return; }
  }

  // ── Aplicar ──
  if(!cfg.usuarios) cfg.usuarios = {};
  cfg.usuarios.admin = { usuario: user, hash: pass ? _hashClave(pass) : u.admin.hash };
  cfg.usuarios.operadores = _operadoresEdit.map(op => {
    const limpio = { usuario: op.usuario, mandante_id: op.mandante_id, hash: op._nueva ? _hashClave(op._nueva) : op.hash };
    if(op.nombre) limpio.nombre = op.nombre;
    return limpio;
  });
  guardarCfg();
  cargarFormUsuarios();
  toast('✅ Usuarios guardados','exito');
}


/* ════════════════════════════════════════════════════════
   ✅ Paso 2 Seguridad (23-11-2026) — S6: RESPALDO DE DATOS
   Todo el sistema vive en el navegador (localStorage): si se borran los
   datos del navegador, se cambia de computador o se daña el equipo, se
   pierde todo. El respaldo descarga UN archivo .json con todos los datos
   y permite restaurarlo (aquí o en otro computador). También servirá
   para cargar los datos a Supabase en la migración.
   Se respaldan TODAS las claves del sistema, excepto las de la sesión
   abierta y preferencias de pantalla.
   ════════════════════════════════════════════════════════ */
const RESPALDO_ULTIMO_KEY = 'agro_ultimo_respaldo';
const RESPALDO_EXCLUIR = ['agro_sesion','agro_sesion_app','agro_login_bloqueo','agro_sidebar_colapsado',
                          'rp_borrador_trabajador', RESPALDO_ULTIMO_KEY];
const RESPALDO_DIAS_AVISO = 7;

function _clavesRespaldables(){
  const out = [];
  for(let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i);
    if(k && !RESPALDO_EXCLUIR.includes(k)) out.push(k);
  }
  return out.sort();
}

function _resumenRespaldo(claves){
  const n = k => { try{ const v = JSON.parse(claves[k] || '[]'); return Array.isArray(v) ? v.length : 0; }catch{ return 0; } };
  const diasAsist = Object.keys(claves).filter(k => k.startsWith('asistencia_')).length;
  return { trabajadores: n('agro_trabajadores'), contratos: n('agro_contratos'), liquidaciones: n('agro_liquidaciones'),
           finiquitos: n('agro_finiquitos'), dias_asistencia: diasAsist };
}

function _textoResumen(r){
  return `${r.trabajadores} trabajadores · ${r.contratos} contratos · ${r.liquidaciones} liquidaciones · ${r.finiquitos} finiquitos · ${r.dias_asistencia} días de asistencia`;
}

function _descargarArchivoRespaldo(sufijo){
  const claves = {};
  _clavesRespaldables().forEach(k => { claves[k] = localStorage.getItem(k); });
  const ahora = new Date();
  const p2 = x => String(x).padStart(2,'0');
  const fecha = `${ahora.getFullYear()}-${p2(ahora.getMonth()+1)}-${p2(ahora.getDate())}`;
  const hora  = `${p2(ahora.getHours())}${p2(ahora.getMinutes())}`;
  const data = {
    app: 'AgroContratista', tipo: 'respaldo', version: 1,
    fecha: ahora.toISOString(),
    generado_por: (typeof sesionActiva !== 'undefined' && sesionActiva?.usuario) || '',
    resumen: _resumenRespaldo(claves),
    claves,
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `respaldo_agrocontratista_${fecha}_${hora}${sufijo||''}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  return data;
}

function descargarRespaldo(){
  const data = _descargarArchivoRespaldo('');
  localStorage.setItem(RESPALDO_ULTIMO_KEY, data.fecha);
  renderEstadoRespaldo();
  toast(`💾 Respaldo descargado — ${_textoResumen(data.resumen)}. Guárdalo fuera del computador (pendrive, Drive, correo).`, 'exito');
}

function elegirArchivoRespaldo(){
  document.getElementById('respaldo-archivo')?.click();
}

function restaurarRespaldo(input){
  const file = input?.files?.[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = e => { _aplicarRespaldo(String(e.target.result || ''), file.name); input.value = ''; };
  reader.readAsText(file);
}

function _aplicarRespaldo(texto, nombreArchivo){
  let data;
  try{ data = JSON.parse(texto); }catch{ toast('⚠️ El archivo no es un respaldo válido (no se pudo leer)', 'error'); return false; }
  if(!data || data.app !== 'AgroContratista' || data.tipo !== 'respaldo' || !data.claves || typeof data.claves !== 'object'){
    toast('⚠️ El archivo no es un respaldo de AgroContratista', 'error'); return false;
  }
  const r = data.resumen || _resumenRespaldo(data.claves);
  const fecha = data.fecha ? new Date(data.fecha).toLocaleString('es-CL') : 'fecha desconocida';
  const msg = `Restaurar respaldo "${nombreArchivo||''}" del ${fecha}:\n${_textoResumen(r)}\n\n`
    + `⚠️ Esto REEMPLAZA TODOS los datos actuales de este navegador.\n`
    + `Antes de restaurar se descargará automáticamente un respaldo de los datos actuales, por seguridad.\n\n¿Continuar?`;
  if(!confirm(msg)) return false;

  // Respaldo de seguridad de lo que hay ahora (por si se eligió el archivo equivocado)
  if(_clavesRespaldables().length) _descargarArchivoRespaldo('_antes_de_restaurar');

  _clavesRespaldables().forEach(k => localStorage.removeItem(k));
  Object.entries(data.claves).forEach(([k, v]) => {
    if(!RESPALDO_EXCLUIR.includes(k) && typeof v === 'string') localStorage.setItem(k, v);
  });
  localStorage.setItem(RESPALDO_ULTIMO_KEY, data.fecha || new Date().toISOString());
  // Los usuarios pueden ser otros: se cierra la sesión y se recarga.
  localStorage.removeItem('agro_sesion');
  toast('✅ Respaldo restaurado — el sistema se recargará', 'exito');
  setTimeout(() => location.reload(), 1200);
  return true;
}

function _diasDesdeRespaldo(){
  const f = localStorage.getItem(RESPALDO_ULTIMO_KEY);
  if(!f) return null;
  return Math.floor((Date.now() - new Date(f).getTime()) / 86400000);
}

function renderEstadoRespaldo(){
  const el = document.getElementById('respaldo-estado');
  if(!el) return;
  const dias = _diasDesdeRespaldo();
  const f = localStorage.getItem(RESPALDO_ULTIMO_KEY);
  const atrasado = dias === null || dias > RESPALDO_DIAS_AVISO;
  const texto = dias === null ? 'Nunca se ha descargado un respaldo en este navegador.'
    : `Último respaldo: ${new Date(f).toLocaleDateString('es-CL')} (${dias === 0 ? 'hoy' : dias === 1 ? 'hace 1 día' : `hace ${dias} días`}).`;
  el.innerHTML = `<i class="ti ${atrasado ? 'ti-alert-triangle' : 'ti-circle-check'}" style="font-size:16px;flex-shrink:0;"></i><span>${texto}${atrasado ? ' Te recomendamos respaldar al menos una vez por semana.' : ''}</span>`;
  el.style.background = atrasado ? '#FEF3C7' : '#ECFDF5';
  el.style.borderColor = atrasado ? '#FDE68A' : '#A7F3D0';
  el.style.color = atrasado ? '#92400E' : '#065F46';
}

/* Aviso al ingresar (solo admin y si hay datos): más de 7 días sin respaldo. */
function avisoRespaldoAlIngresar(){
  if(typeof sesionActiva === 'undefined' || sesionActiva?.rol !== 'admin') return;
  if(!(trabajadores || []).length) return;
  const dias = _diasDesdeRespaldo();
  if(dias !== null && dias <= RESPALDO_DIAS_AVISO) return;
  setTimeout(() => toast(dias === null
    ? '💾 Aún no has descargado un respaldo de tus datos — hazlo en Seguridad'
    : `💾 Han pasado ${dias} días desde el último respaldo — descárgalo en Seguridad`, 'error'), 2500);
}
