import { getAuthHeaders, getSesion } from './app.js?v=6';
import { cargarDashboardAdmin } from './dashboard.js?v=6';

const formUsuario = document.getElementById('formUsuario');
const inputNuevoUser = document.getElementById('inputNuevoUser');
const inputNuevoNombre = document.getElementById('inputNuevoNombre');
const inputNuevaCedula = document.getElementById('inputNuevaCedula');
const inputNuevoPass = document.getElementById('inputNuevoPass');
const selectNuevoRol = document.getElementById('selectNuevoRol');
const alertaUsuario = document.getElementById('alertaUsuario');

function mostrarErrorUsuario(mensaje) {
  alertaUsuario.className = 'alert alert-danger py-2 small';
  alertaUsuario.textContent = mensaje;
  alertaUsuario.classList.remove('d-none');
}

export function inicializarGestionUsuarios() {
  if (!formUsuario) return;

  if (inputNuevaCedula) {
    inputNuevaCedula.addEventListener('input', () => {
      inputNuevaCedula.value = inputNuevaCedula.value.replace(/\D/g, '').slice(0, 10);
    });
  }

  formUsuario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sesion = getSesion();
    if (!sesion || sesion.rol !== 'Administrador') return;

    alertaUsuario.classList.add('d-none');

    const username = inputNuevoUser.value.trim();
    const nombreCompleto = inputNuevoNombre.value.trim();
    const cedula = inputNuevaCedula ? inputNuevaCedula.value.trim() : '';
    const password = inputNuevoPass.value;

    if (username.length < 4 || username.length > 30 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
      mostrarErrorUsuario('El nombre de usuario debe tener entre 4 y 30 caracteres válidos (letras, números, punto o guion).');
      return;
    }

    if (nombreCompleto.length < 5 || nombreCompleto.length > 100) {
      mostrarErrorUsuario('El nombre completo del trabajador debe tener entre 5 y 100 caracteres.');
      return;
    }

    if (!/^\d{10}$/.test(cedula)) {
      mostrarErrorUsuario('La cédula debe contener exactamente 10 dígitos numéricos.');
      return;
    }

    if (password.length < 6 || password.length > 64) {
      mostrarErrorUsuario('La contraseña inicial debe tener entre 6 y 64 caracteres.');
      return;
    }

    const payload = {
      username,
      nombreCompleto,
      cedula,
      password,
      rol: selectNuevoRol.value
    };

    try {
      const resp = await fetch('/api/v1/admin/usuarios', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload)
      });

      alertaUsuario.classList.remove('d-none');
      if (resp.ok) {
        alertaUsuario.className = 'alert alert-success py-2 small';
        alertaUsuario.textContent = `Usuario '${payload.username}' (Cédula: ${payload.cedula}) registrado correctamente.`;
        formUsuario.reset();
        await cargarDashboardAdmin();
      } else {
        const error = await resp.json().catch(() => ({}));
        mostrarErrorUsuario(error.mensaje || 'Error al procesar el registro.');
      }
    } catch {
      mostrarErrorUsuario('Error de conexión con el servidor.');
    }
  });
}
