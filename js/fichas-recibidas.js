/* ════════════════════════════════════════════════════════
   FICHAS RECIBIDAS POR QR — bandeja en Registro Personal (20-12-2026)
   El trabajador llena app/FichaIngreso.html desde su celular (un solo QR
   para toda la cuenta). Aquí la dueña las revisa: "Revisar y completar"
   carga la ficha en el Registro Individual con la fecha de ingreso = día
   en que se recibió; ella elige empresa contratista y cargo y guarda.
   Al guardar, la ficha queda "Aprobada" y enlazada al trabajador creado.
   Reglas (igual que el proyecto de contratos): solo las pendientes se
   pueden eliminar; las aprobadas quedan como registro.
   ════════════════════════════════════════════════════════ */
let _filtroFichasRec = 'pendiente';

const _rutPlano = r => String(r || '').replace(/[.\s]/g, '').toUpperCase();

function urlFormularioFicha(){
  return new URL('app/FichaIngreso.html', location.href).href;
}

function _fichaYaRegistrada(f){
  if(typeof trabajadores === 'undefined') return null;
  return trabajadores.find(t => _rutPlano(t.rut) === _rutPlano(f.datos?.rut)) || null;
}

function _fechaHoraFicha(iso){
  const d = new Date(iso);
  return { fecha: d.toLocaleDateString('es-CL'), hora: d.toLocaleTimeString('es-CL', { hour:'2-digit', minute:'2-digit', hour12:false }) };
}

function actualizarBadgeFichasRecibidas(){
  const n = FichasIngreso.listar().filter(f => f.estado === 'pendiente').length;
  const b = document.getElementById('badge-fichas-recibidas');
  if(b){ b.textContent = n; b.style.display = n ? '' : 'none'; }
  return n;
}

function filtrarFichasRecibidas(f){
  _filtroFichasRec = f;
  renderFichasRecibidas();
}

function renderFichasRecibidas(){
  actualizarBadgeFichasRecibidas();
  const cont = document.getElementById('fichas-rec-tabla');
  if(!cont) return;
  ['pendiente','aprobada','todas'].forEach(k => document.getElementById(`fr-filtro-${k}`)?.classList.toggle('activo', k === _filtroFichasRec));

  const todas = FichasIngreso.listar().sort((a, b) => b.recibida_el.localeCompare(a.recibida_el));
  const lista = _filtroFichasRec === 'todas' ? todas : todas.filter(f => f.estado === _filtroFichasRec);
  if(!lista.length){
    cont.innerHTML = `<div class="vacio" style="padding:26px;text-align:center;color:var(--t-tinta-2);">${
      _filtroFichasRec === 'pendiente' ? 'No hay fichas pendientes. Cuando un trabajador envíe su ficha por el QR, aparecerá aquí.' : 'No hay fichas en esta vista.'}</div>`;
    return;
  }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  cont.innerHTML = `<table class="tabla"><thead><tr>
      <th>Recibida</th><th>Trabajador</th><th>RUT</th><th>Nacionalidad</th><th>Observaciones</th><th>Estado</th><th style="text-align:right;">Acciones</th>
    </tr></thead><tbody>${lista.map(f => {
      const d = f.datos || {}, fh = _fechaHoraFicha(f.recibida_el);
      const ya = f.estado === 'pendiente' ? _fichaYaRegistrada(f) : null;
      const edad = (typeof _calcularEdadDesde === 'function' && d.fecha_nacimiento) ? _calcularEdadDesde(d.fecha_nacimiento) : null;
      const obs = [];
      if(ya) obs.push(`<span class="pill-mal">${ya.estado === 'inactivo' ? 'Reingreso (finiquitado)' : 'Ya está registrado'}</span>`);
      if(edad !== null && edad < 18) obs.push(`<span class="pill-aviso">Menor de edad (${edad})</span>`);
      if(d.sin_correo) obs.push('<span class="pill-cero">Sin correo</span>');
      if(f.escaneo_cedula) obs.push('<span class="pill-cero">Escaneó cédula</span>');
      const estado = f.estado === 'aprobada'
        ? `<span class="pill-ok">Aprobada</span><div class="estado-sub">${f.aprobada_el ? new Date(f.aprobada_el).toLocaleDateString('es-CL') : ''}</div>`
        : '<span class="pill-pend">Pendiente</span>';
      const acciones = f.estado === 'aprobada'
        ? (f.trabajador_id ? `<button class="btn btn-secondary btn-sm" onclick="verPerfilTrabajador('${f.trabajador_id}')"><i class="ti ti-id"></i> Ver ficha</button>` : '')
        : (ya
            ? `<button class="btn btn-secondary btn-sm" onclick="verPerfilTrabajador('${ya.id}')"><i class="ti ti-id"></i> Ver existente</button>`
            : `<button class="btn btn-primary btn-sm" onclick="revisarFichaRecibida('${f.id}')"><i class="ti ti-user-check"></i> Revisar y completar</button>`)
          + ` <button class="btn btn-danger btn-sm" onclick="eliminarFichaRecibida('${f.id}')" title="Eliminar ficha pendiente"><i class="ti ti-trash"></i></button>`;
      return `<tr>
        <td style="white-space:nowrap;"><strong>${fh.fecha}</strong><div class="estado-sub">${fh.hora}</div></td>
        <td><strong>${esc(d.nombre)}</strong><div class="estado-sub">${esc(d.correo_electronico || '')}</div></td>
        <td style="white-space:nowrap;">${esc(d.rut)}</td>
        <td>${esc(d.nacionalidad)}${d.tipo_doc_migratorio ? `<div class="estado-sub">${esc(d.tipo_doc_migratorio)}</div>` : ''}</td>
        <td><div style="display:flex;gap:4px;flex-wrap:wrap;">${obs.join('') || '—'}</div></td>
        <td>${estado}</td>
        <td style="text-align:right;white-space:nowrap;">${acciones}</td>
      </tr>`;
    }).join('')}</tbody></table>`;
}

/* Carga la ficha en el Registro Individual para completarla (empresa y cargo). */
function revisarFichaRecibida(id){
  const f = FichasIngreso.listar().find(x => x.id === id);
  if(!f) return;
  const ya = _fichaYaRegistrada(f);
  if(ya){ toast(`⚠️ El RUT ${f.datos.rut} ya está registrado (${ya.nombre})`, 'error'); return; }
  switchTabRegistro('individual');
  limpiarFormulario();
  const fechaIngreso = fechaDesdeDate(new Date(f.recibida_el));
  cargarEnFormulario({ ...f.datos, id: '', fecha_ingreso: fechaIngreso, funcion_cargo: '', empresa_propia_id: '' });
  // No es una edición: es un registro nuevo que viene de una ficha recibida
  document.getElementById('m-rut-original').value = '';
  document.getElementById('m-ficha-recibida').value = id;
  document.getElementById('btn-guardar-txt').textContent = 'Aprobar y registrar trabajador';
  // Si hay una sola empresa contratista, se elige sola
  const selEmp = document.getElementById('m-empresa-contratista');
  if(selEmp && !selEmp.value){
    const opts = [...selEmp.options].filter(o => o.value);
    if(opts.length === 1) selEmp.value = opts[0].value;
  }
  const fh = _fechaHoraFicha(f.recibida_el);
  const banner = document.getElementById('banner-ficha-recibida');
  if(banner){
    banner.style.display = '';
    banner.innerHTML = `<i class="ti ti-qrcode"></i><div><strong>Ficha recibida por QR</strong> el ${fh.fecha} a las ${fh.hora}. Revisa los datos, elige la <strong>empresa contratista</strong> y el <strong>cargo</strong>, y presiona "Aprobar y registrar trabajador". La fecha de ingreso es la del registro.</div>`;
  }
  if(typeof _actualizarFichaPreviewRegistro === 'function') _actualizarFichaPreviewRegistro();
  document.getElementById('form-trabajador')?.scrollIntoView({ behavior:'smooth', block:'start' });
}

/* Llamada desde guardarTrabajador() cuando el registro venía de una ficha recibida. */
function marcarFichaRecibidaAprobada(fichaId, trabajadorId){
  const lista = FichasIngreso.listar();
  const f = lista.find(x => x.id === fichaId);
  if(!f) return;
  f.estado = 'aprobada';
  f.trabajador_id = trabajadorId;
  f.aprobada_el = new Date().toISOString();
  f.aprobada_por = (typeof sesionActiva !== 'undefined' && sesionActiva?.nombre) || '';
  FichasIngreso.guardarTodas(lista);
  actualizarBadgeFichasRecibidas();
  setTimeout(() => toast('✅ Ficha recibida aprobada — el trabajador ya está en Trabajadores', 'exito'), 1700);
}

function eliminarFichaRecibida(id){
  const lista = FichasIngreso.listar();
  const f = lista.find(x => x.id === id);
  if(!f || f.estado !== 'pendiente'){ toast('⚠️ Solo se pueden eliminar fichas pendientes', 'error'); return; }
  if(!confirm(`¿Eliminar la ficha de ${f.datos?.nombre || 'este trabajador'}?\n\nSe borra definitivamente.`)) return;
  FichasIngreso.guardarTodas(lista.filter(x => x.id !== id));
  renderFichasRecibidas();
  toast('Ficha eliminada');
}

/* QR del formulario: se imprime y se pega en la faena, o se envía el enlace. */
function verQRFormularioFicha(){
  const url = urlFormularioFicha();
  let m = document.getElementById('modal-qr-ficha');
  if(!m){
    m = document.createElement('div');
    m.id = 'modal-qr-ficha';
    m.className = 'modal-overlay';
    m.onclick = e => { if(e.target === m) m.style.display = 'none'; };
    document.body.appendChild(m);
  }
  m.innerHTML = `<div style="background:#fff;border-radius:var(--radius-lg);padding:24px;width:100%;max-width:420px;text-align:center;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div style="font-size:17px;font-weight:700;">QR de la ficha de ingreso</div>
        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modal-qr-ficha').style.display='none'"><i class="ti ti-x"></i></button>
      </div>
      <div id="qr-ficha-imprimir">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(url)}" alt="QR" style="width:240px;height:240px;">
        <div style="font-size:15px;font-weight:700;margin-top:8px;">Escanea y completa tu ficha</div>
      </div>
      <div style="font-size:13px;color:var(--t-tinta-2);word-break:break-all;margin:10px 0 14px;">${url}</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        <button class="btn btn-secondary btn-sm" onclick="navigator.clipboard?.writeText('${url}').then(()=>toast('Enlace copiado'))"><i class="ti ti-copy"></i> Copiar enlace</button>
        <button class="btn btn-secondary btn-sm" onclick="imprimirQRFicha()"><i class="ti ti-printer"></i> Imprimir</button>
        <a class="btn btn-primary btn-sm" href="${url}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i> Abrir formulario</a>
      </div>
      <div class="aviso" style="display:block;margin-top:14px;text-align:left;font-size:13.5px;">Mientras el sistema no esté conectado a la nube, las fichas solo llegan si el formulario se abre <strong>en este mismo navegador</strong> (sirve para probar). Al conectar Supabase llegarán desde cualquier celular.</div>
    </div>`;
  m.style.display = 'flex';
}
function imprimirQRFicha(){
  const html = document.getElementById('qr-ficha-imprimir')?.innerHTML || '';
  const v = window.open('', '_blank');
  if(!v) return;
  v.document.write(`<html><head><title>QR ficha de ingreso</title></head><body style="font-family:sans-serif;text-align:center;padding-top:60px;">
    <h2 style="margin-bottom:20px;">Ficha de ingreso de trabajadores</h2>${html.replace('240x240','420x420').replace(/width:240px;height:240px/, 'width:420px;height:420px')}
    <p style="font-size:18px;margin-top:20px;">1. Abre la cámara del celular · 2. Apunta al código · 3. Completa tus datos</p>
    <script>setTimeout(()=>print(),600)<\/script></body></html>`);
  v.document.close();
}

/* Al cargar, y cuando el formulario (abierto en otra pestaña del mismo
   navegador) envía una ficha: se actualiza el contador y la lista. */
document.addEventListener('DOMContentLoaded', () => setTimeout(actualizarBadgeFichasRecibidas, 300));
window.addEventListener('storage', e => {
  if(e.key === FichasIngreso.CLAVE){
    actualizarBadgeFichasRecibidas();
    if(document.getElementById('sub-tab-reg-fichas')?.style.display !== 'none') renderFichasRecibidas();
  }
});
