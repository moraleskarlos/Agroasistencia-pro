/* INIT */
try {
  cargarConfig();
  cargarLocal();
  cargarGestionLaboral();
  cargarIndicadores();
  cargarLiquidaciones();
  cargarMesesCerrados();
  cargarAjustes();
  migrarIDs();
  _migrarCarpetaIDsRetroactivo(); // ✅ Paso 5 — antes de la de empresa (usa el ID)
  _migrarTrabajadorIdRegistros(); // ✅ Paso E3 — trabajador_id en novedades, bonos, liquidaciones, asistencia…
  cargarGestionLaboral(); cargarLiquidaciones(); cargarAjustes();
  _migrarEmpresaCarpetaRetroactivo();
  iniciarSupabase();
  poblarSelects();
  actualizarUI();
  renderDashboard();
  _restaurarSidebarColapsado();
  if(typeof _iniciarTooltipsMenu === 'function') _iniciarTooltipsMenu();
  setTimeout(() => { if(typeof indicadoresAlAbrir === 'function' && !window.__SIN_AUTO_INDICADORES) indicadoresAlAbrir(); }, 1200); // ✅ dic 2026
} catch(e) {
  console.error('Error en init:', e);
}

// Restaurar sesión persistida o mostrar login
try {
  if (!restaurarSesion()) mostrarLogin();
} catch(e) {
  // Si algo falla, mostrar login manualmente
  const el = document.getElementById('pantalla-login');
  if(el) el.style.display = 'flex';
}
