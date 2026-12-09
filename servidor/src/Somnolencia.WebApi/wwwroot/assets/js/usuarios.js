import { getAuthHeaders, getSesion } from './app.js';
import { cargarDashboardAdmin } from './dashboard.js';

const formUsuario = document.getElementById('formUsuario');
const inputNuevoUser = document.getElementById('inputNuevoUser');
const inputNuevoNombre = document.getElementById('inputNuevoNombre');
const inputNuevoPass = document.getElementById('inputNuevoPass');
const selectNuevoRol = document.getElementById('selectNuevoRol');
const alertaUsuario = document.getElementById('alertaUsuario');

export function inicializarGestionUsuarios() {
  if (!formUsuario) return;

  formUsuario.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sesion = getSesion();
    if (!sesion || sesion.rol !== 'Administrador') return;

    alertaUsuario.classList.add('d-none');

    const payload = {
      username: inputNuevoUser.value.trim(),
      nombreCompleto: inputNuevoNombre.value.trim(),
      password: inputNuevoPass.value,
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
        alertaUsuario.textContent = `Usuario '${payload.username}' registrado correctamente en el sistema.`;
        formUsuario.reset();
        await cargarDashboardAdmin();
      } else {
        const error = await resp.json();
        alertaUsuario.className = 'alert alert-danger py-2 small';
        alertaUsuario.textContent = error.mensaje || 'Error al procesar el registro.';
      }
    } catch {
      alertaUsuario.className = 'alert alert-danger py-2 small';
      alertaUsuario.textContent = 'Error de conexión con el servidor.';
      alertaUsuario.classList.remove('d-none');
    }
  });
}
