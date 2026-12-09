import { initCamara, detenerCamara, setSesionCamara } from './camara.js';
import { cargarHistorialPersonal, cargarHistorialAdmin, inicializarFiltrosAdmin } from './historial.js';
import { cargarDashboardAdmin } from './dashboard.js';
import { inicializarGestionUsuarios } from './usuarios.js';
import { cargarAuditLogs, cargarMetricasModelo } from './auditoria.js';
import { cargarSoporteSistema, inicializarSoporte } from './soporte.js';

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

const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');

function aplicarTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
  localStorage.setItem('somnolencia_theme', tema);
  if (tema === 'dark') {
    themeIcon.className = 'bi bi-sun';
    themeLabel.textContent = 'Modo Claro';
  } else {
    themeIcon.className = 'bi bi-moon-stars';
    themeLabel.textContent = 'Modo Oscuro';
  }
}

const temaGuardado = localStorage.getItem('somnolencia_theme') || 'dark';
aplicarTema(temaGuardado);

themeToggleBtn.addEventListener('click', () => {
  const actual = document.documentElement.getAttribute('data-theme') || 'dark';
  aplicarTema(actual === 'dark' ? 'light' : 'dark');
});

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

function activarSesionUI(sesion) {
  sesionUsuario = sesion;
  setSesionCamara(sesion);
  sessionStorage.setItem('somnolencia_session', JSON.stringify(sesion));

  userNombreTxt.textContent = sesion.nombreCompleto;
  userRolTxt.textContent = sesion.rol;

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
      alertaLogin.classList.remove('d-none');
      return;
    }

    const data = await resp.json();
    inputPass.value = '';
    activarSesionUI(data);
  } catch (error) {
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
