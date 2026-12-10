import { initCamara, detenerCamara, setSesionCamara } from './camara.js?v=6';
import { cargarHistorialPersonal, cargarHistorialAdmin, inicializarFiltrosAdmin } from './historial.js?v=6';
import { cargarDashboardAdmin } from './dashboard.js?v=6';
import { inicializarGestionUsuarios } from './usuarios.js?v=6';
import { cargarAuditLogs, cargarMetricasModelo } from './auditoria.js?v=6';
import { cargarSoporteSistema, inicializarSoporte } from './soporte.js?v=6';

let sesionUsuario = null;

export function getSesion() {
  return sesionUsuario;
}

export function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (sesionUsuario && sesionUsuario.token) {
    headers['Authorization'] = `Bearer ${sesionUsuario.token}`;
  }
  return headers;
}

const btnTemaClaro = document.getElementById('btnTemaClaro');
const btnTemaOscuro = document.getElementById('btnTemaOscuro');
const selectTamanoFuente = document.getElementById('selectTamanoFuente');
const chkAltoContraste = document.getElementById('chkAltoContraste');
const chkReducirMovimiento = document.getElementById('chkReducirMovimiento');
const btnRestablecerAccesibilidad = document.getElementById('btnRestablecerAccesibilidad');

function aplicarTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
  document.documentElement.setAttribute('data-bs-theme', tema);
  localStorage.setItem('somnolencia_theme', tema);

  if (btnTemaClaro && btnTemaOscuro) {
    const esOscuro = tema === 'dark';
    btnTemaClaro.className = `btn ${esOscuro ? 'btn-outline-custom' : 'btn-primary-custom'} btn-sm`;
    btnTemaOscuro.className = `btn ${esOscuro ? 'btn-primary-custom' : 'btn-outline-custom'} btn-sm`;
    btnTemaClaro.setAttribute('aria-pressed', String(!esOscuro));
    btnTemaOscuro.setAttribute('aria-pressed', String(esOscuro));
  }

  window.dispatchEvent(new CustomEvent('somnolencia:themechange', { detail: { tema } }));
}

function aplicarAccesibilidad({ fontScale, highContrast, reducedMotion }) {
  const escalaValida = ['90%', '100%', '115%', '130%'].includes(fontScale) ? fontScale : '100%';
  const contraste = Boolean(highContrast);
  const sinAnimaciones = Boolean(reducedMotion);

  document.documentElement.style.fontSize = escalaValida;
  document.documentElement.setAttribute('data-contrast', contraste ? 'high' : 'normal');
  document.documentElement.setAttribute('data-reduced-motion', sinAnimaciones ? 'true' : 'false');

  localStorage.setItem('somnolencia_font_scale', escalaValida);
  localStorage.setItem('somnolencia_high_contrast', String(contraste));
  localStorage.setItem('somnolencia_reduced_motion', String(sinAnimaciones));

  if (selectTamanoFuente) selectTamanoFuente.value = escalaValida;
  if (chkAltoContraste) chkAltoContraste.checked = contraste;
  if (chkReducirMovimiento) chkReducirMovimiento.checked = sinAnimaciones;
}

const temaGuardado = localStorage.getItem('somnolencia_theme') || 'dark';
aplicarTema(temaGuardado);

aplicarAccesibilidad({
  fontScale: localStorage.getItem('somnolencia_font_scale') || '100%',
  highContrast: localStorage.getItem('somnolencia_high_contrast') === 'true',
  reducedMotion: localStorage.getItem('somnolencia_reduced_motion') === 'true'
});

if (btnTemaClaro) btnTemaClaro.addEventListener('click', () => aplicarTema('light'));
if (btnTemaOscuro) btnTemaOscuro.addEventListener('click', () => aplicarTema('dark'));

if (selectTamanoFuente) {
  selectTamanoFuente.addEventListener('change', () => {
    aplicarAccesibilidad({
      fontScale: selectTamanoFuente.value,
      highContrast: chkAltoContraste?.checked,
      reducedMotion: chkReducirMovimiento?.checked
    });
  });
}

if (chkAltoContraste) {
  chkAltoContraste.addEventListener('change', () => {
    aplicarAccesibilidad({
      fontScale: selectTamanoFuente?.value || '100%',
      highContrast: chkAltoContraste.checked,
      reducedMotion: chkReducirMovimiento?.checked
    });
  });
}

if (chkReducirMovimiento) {
  chkReducirMovimiento.addEventListener('change', () => {
    aplicarAccesibilidad({
      fontScale: selectTamanoFuente?.value || '100%',
      highContrast: chkAltoContraste?.checked,
      reducedMotion: chkReducirMovimiento.checked
    });
  });
}

if (btnRestablecerAccesibilidad) {
  btnRestablecerAccesibilidad.addEventListener('click', () => {
    aplicarAccesibilidad({ fontScale: '100%', highContrast: false, reducedMotion: false });
  });
}

const sidebar = document.getElementById('appSidebar');
const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
const sidebarBackdrop = document.getElementById('sidebarBackdrop');

sidebarToggleBtn.addEventListener('click', () => {
  sidebar.classList.toggle('show');
  sidebarBackdrop.classList.toggle('show');
});

sidebarBackdrop.addEventListener('click', () => {
  sidebar.classList.remove('show');
  sidebarBackdrop.classList.remove('show');
});

const navLinks = document.querySelectorAll('.sidebar-link[data-view]');
const menuViews = document.querySelectorAll('.menu-view');
const headerTitle = document.getElementById('headerTitle');

export function navegarA(viewId) {
  menuViews.forEach(v => {
    v.classList.remove('active');
    v.setAttribute('aria-hidden', 'true');
  });

  navLinks.forEach(l => {
    l.classList.remove('active');
    l.removeAttribute('aria-current');
  });

  const vistaDestino = document.getElementById(viewId);
  if (vistaDestino) {
    vistaDestino.classList.add('active');
    vistaDestino.setAttribute('aria-hidden', 'false');
  }

  const linkActivo = document.querySelector(`.sidebar-link[data-view="${viewId}"]`);
  if (linkActivo) {
    linkActivo.classList.add('active');
    linkActivo.setAttribute('aria-current', 'page');
    const label = linkActivo.querySelector('.link-text')?.textContent || 'Panel';
    headerTitle.textContent = label;
  }

  sidebar.classList.remove('show');
  sidebarBackdrop.classList.remove('show');

  if (viewId === 'vista-mi-historial') {
    cargarHistorialPersonal();
  } else if (viewId === 'vista-mi-perfil') {
    cargarMiPerfil();
  } else if (viewId === 'vista-dashboard') {
    cargarDashboardAdmin();
  } else if (viewId === 'vista-historial-global') {
    cargarHistorialAdmin();
  } else if (viewId === 'vista-auditoria') {
    cargarAuditLogs();
  } else if (viewId === 'vista-metricas') {
    cargarMetricasModelo();
  } else if (viewId === 'vista-soporte') {
    cargarSoporteSistema();
  }
}

navLinks.forEach(link => {
  link.addEventListener('click', () => {
    const viewId = link.getAttribute('data-view');
    navegarA(viewId);
  });
});

const formLogin = document.getElementById('formLogin');
const inputUser = document.getElementById('inputUser');
const inputPass = document.getElementById('inputPass');
const alertaLogin = document.getElementById('alertaLogin');
const contenedorLogin = document.getElementById('contenedorLogin');
const contenedorApp = document.getElementById('contenedorApp');
const btnCerrarSesion = document.getElementById('btnCerrarSesion');
const userNombreTxt = document.getElementById('userNombreTxt');
const userRolTxt = document.getElementById('userRolTxt');
const adminElements = document.querySelectorAll('.admin-only');
const perfilUsername = document.getElementById('perfilUsername');
const perfilNombreCompleto = document.getElementById('perfilNombreCompleto');
const perfilRol = document.getElementById('perfilRol');
const perfilCedulaActual = document.getElementById('perfilCedulaActual');
const formMiCedula = document.getElementById('formMiCedula');
const inputMiCedula = document.getElementById('inputMiCedula');
const alertaMiPerfil = document.getElementById('alertaMiPerfil');

function renderizarPerfilUI(perfil) {
  if (!perfil) return;
  if (perfilUsername) perfilUsername.textContent = perfil.username || '-';
  if (perfilNombreCompleto) perfilNombreCompleto.textContent = perfil.nombreCompleto || '-';
  if (perfilRol) perfilRol.textContent = perfil.rol || '-';
  if (perfilCedulaActual) perfilCedulaActual.textContent = perfil.cedula || 'Sin registrar';
  if (inputMiCedula) inputMiCedula.value = perfil.cedula || '';
}

async function cargarMiPerfil() {
  if (!sesionUsuario) return;
  renderizarPerfilUI(sesionUsuario);
  try {
    const resp = await fetch('/api/v1/perfil/mio', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;
    const perfil = await resp.json();
    sesionUsuario = {
      ...sesionUsuario,
      cedula: perfil.cedula,
      nombreCompleto: perfil.nombreCompleto
    };
    sessionStorage.setItem('somnolencia_session', JSON.stringify(sesionUsuario));
    renderizarPerfilUI(perfil);
  } catch {}
}

if (inputMiCedula) {
  inputMiCedula.addEventListener('input', () => {
    inputMiCedula.value = inputMiCedula.value.replace(/\D/g, '').slice(0, 10);
  });
}

if (formMiCedula) {
  formMiCedula.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!sesionUsuario || !alertaMiPerfil) return;

    alertaMiPerfil.classList.add('d-none');
    const nuevaCedula = inputMiCedula.value.trim();

    if (!/^\d{10}$/.test(nuevaCedula)) {
      alertaMiPerfil.className = 'alert alert-danger py-2 small';
      alertaMiPerfil.textContent = 'La cédula debe contener exactamente 10 dígitos numéricos.';
      alertaMiPerfil.classList.remove('d-none');
      return;
    }

    try {
      const resp = await fetch('/api/v1/perfil/cedula', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ cedula: nuevaCedula })
      });

      const data = await resp.json().catch(() => ({}));
      alertaMiPerfil.classList.remove('d-none');

      if (resp.ok) {
        sesionUsuario = { ...sesionUsuario, cedula: data.cedula || nuevaCedula };
        sessionStorage.setItem('somnolencia_session', JSON.stringify(sesionUsuario));
        renderizarPerfilUI(sesionUsuario);
        alertaMiPerfil.className = 'alert alert-success py-2 small';
        alertaMiPerfil.textContent = data.mensaje || 'Cédula actualizada correctamente.';
      } else {
        alertaMiPerfil.className = 'alert alert-danger py-2 small';
        alertaMiPerfil.textContent = data.mensaje || 'No se pudo actualizar la cédula.';
      }
    } catch {
      alertaMiPerfil.className = 'alert alert-danger py-2 small';
      alertaMiPerfil.textContent = 'Error de conexión con el servidor.';
      alertaMiPerfil.classList.remove('d-none');
    }
  });
}

function activarSesionUI(sesion) {
  sesionUsuario = sesion;
  setSesionCamara(sesion);
  sessionStorage.setItem('somnolencia_session', JSON.stringify(sesion));

  userNombreTxt.textContent = sesion.nombreCompleto;
  userRolTxt.textContent = sesion.rol;
  renderizarPerfilUI(sesion);

  contenedorLogin.classList.add('d-none');
  contenedorApp.classList.remove('d-none');

  if (sesion.rol === 'Administrador') {
    adminElements.forEach(el => el.classList.remove('d-none'));
    navegarA('vista-dashboard');
  } else {
    adminElements.forEach(el => el.classList.add('d-none'));
    navegarA('vista-monitoreo');
  }

  cargarHistorialPersonal();
}

formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  alertaLogin.classList.add('d-none');

  try {
    const resp = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: inputUser.value.trim(),
        password: inputPass.value
      })
    });

    if (!resp.ok) {
      if (resp.status === 429) {
        alertaLogin.textContent = 'Demasiados intentos de ingreso. Espere un minuto e intente nuevamente.';
      } else if (resp.status === 401) {
        alertaLogin.textContent = 'Usuario o contraseña incorrectos. Verifique sus credenciales.';
      } else {
        alertaLogin.textContent = `No se pudo iniciar sesión (código ${resp.status}).`;
      }
      alertaLogin.classList.remove('d-none');
      return;
    }

    const data = await resp.json();
    inputPass.value = '';
    activarSesionUI(data);
  } catch (error) {
    alertaLogin.textContent = 'No hay conexión con el servidor. Verifique que el sistema esté iniciado.';
    alertaLogin.classList.remove('d-none');
  }
});

btnCerrarSesion.addEventListener('click', () => {
  detenerCamara();
  sesionUsuario = null;
  setSesionCamara(null);
  sessionStorage.removeItem('somnolencia_session');
  contenedorApp.classList.add('d-none');
  contenedorLogin.classList.remove('d-none');
});

const sesionGuardada = sessionStorage.getItem('somnolencia_session');
if (sesionGuardada) {
  try {
    const sesionParseada = JSON.parse(sesionGuardada);
    if (sesionParseada && sesionParseada.token) {
      activarSesionUI(sesionParseada);
    }
  } catch {}
}

initCamara();
inicializarFiltrosAdmin();
inicializarGestionUsuarios();
inicializarSoporte();
