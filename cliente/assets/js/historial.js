import { getAuthHeaders, getSesion } from './app.js?v=6';
import { cargarDashboardAdmin } from './dashboard.js?v=6';

const tablaPersonal = document.getElementById('tablaHistorialPersonal');
const tablaGlobal = document.getElementById('tablaHistorialGlobal');
const inputFiltroConductor = document.getElementById('inputFiltroConductor');
const selectFiltroSeveridad = document.getElementById('selectFiltroSeveridad');
const btnBuscarGlobal = document.getElementById('btnBuscarGlobal');
const btnFiltroMadrugada = document.getElementById('btnFiltroMadrugada');
const btnLimpiarFiltros = document.getElementById('btnLimpiarFiltros');
const txtTotalIncidentesPersonal = document.getElementById('txtTotalIncidentesPersonal');

let eventoAEliminarId = null;
const modalEliminarEl = document.getElementById('modalEliminarRegistro');
let modalEliminarInstance = null;

function obtenerSeveridadBadge(severidad) {
  if (severidad.includes('CRITICO') || severidad.includes('CERRADO')) {
    return `<span class="badge-severity-critical">${severidad}</span>`;
  }
  if (severidad.includes('NIVEL_1') || severidad.includes('BOSTEZO')) {
    return `<span class="badge-severity-level1">${severidad}</span>`;
  }
  return `<span class="badge-severity-normal">${severidad}</span>`;
}

export async function cargarHistorialPersonal() {
  const sesion = getSesion();
  if (!sesion) return;

  try {
    const resp = await fetch('/api/v1/monitoreo/historial/mio', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const data = await resp.json();
    txtTotalIncidentesPersonal.textContent = data.length.toString();

    if (data.length === 0) {
      tablaPersonal.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No se registran eventos de somnolencia.</td></tr>';
      return;
    }

    tablaPersonal.innerHTML = data.map(item => `
      <tr>
        <td>${new Date(item.fechaRegistro).toLocaleString()}</td>
        <td>${obtenerSeveridadBadge(item.nivelSeveridad)}</td>
        <td>${item.duracionCierreMs} ms</td>
        <td>${item.valorEar.toFixed(2)} / ${item.valorMar.toFixed(2)}</td>
        <td>${item.puntajeSomnolencia}</td>
      </tr>
    `).join('');
  } catch {}
}

export async function cargarHistorialAdmin(conductor = '', severidad = '', horaIni = null, horaFin = null) {
  const sesion = getSesion();
  if (!sesion || sesion.rol !== 'Administrador') return;

  const params = new URLSearchParams();
  if (conductor) params.append('conductor', conductor);
  if (severidad) params.append('severidad', severidad);
  if (horaIni !== null) params.append('horaInicio', horaIni);
  if (horaFin !== null) params.append('horaFin', horaFin);

  try {
    const resp = await fetch(`/api/v1/admin/historial?${params.toString()}`, {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const lista = await resp.json();

    if (lista.length === 0) {
      tablaGlobal.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">No se encontraron registros con los filtros indicados.</td></tr>';
      return;
    }

    tablaGlobal.innerHTML = lista.map(item => `
      <tr>
        <td class="fw-semibold">${item.nombreConductor}</td>
        <td>${new Date(item.fechaRegistro).toLocaleString()}</td>
        <td>${obtenerSeveridadBadge(item.nivelSeveridad)}</td>
        <td>${item.duracionCierreMs} ms</td>
        <td>${item.valorEar.toFixed(2)} / ${item.valorMar.toFixed(2)}</td>
        <td>${item.puntajeSomnolencia}</td>
        <td class="text-end">
          <button class="btn btn-outline-danger btn-sm py-1 px-2" data-eliminar-id="${item.eventoId}" aria-label="Eliminar evento de ${item.nombreConductor}">
            <i class="bi bi-trash" aria-hidden="true"></i>
          </button>
        </td>
      </tr>
    `).join('');

    tablaGlobal.querySelectorAll('[data-eliminar-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        eventoAEliminarId = btn.getAttribute('data-eliminar-id');
        if (!modalEliminarInstance && window.bootstrap) {
          modalEliminarInstance = new window.bootstrap.Modal(modalEliminarEl);
        }
        modalEliminarInstance?.show();
      });
    });
  } catch {}
}

export function inicializarFiltrosAdmin() {
  btnBuscarGlobal?.addEventListener('click', () => {
    cargarHistorialAdmin(inputFiltroConductor.value.trim(), selectFiltroSeveridad.value, null, null);
  });

  btnFiltroMadrugada?.addEventListener('click', () => {
    cargarHistorialAdmin(inputFiltroConductor.value.trim(), selectFiltroSeveridad.value, 22, 6);
  });

  btnLimpiarFiltros?.addEventListener('click', () => {
    inputFiltroConductor.value = '';
    selectFiltroSeveridad.value = '';
    cargarHistorialAdmin('', '', null, null);
  });

  const btnConfirmarEliminar = document.getElementById('btnConfirmarEliminar');
  btnConfirmarEliminar?.addEventListener('click', async () => {
    if (!eventoAEliminarId) return;

    try {
      const resp = await fetch(`/api/v1/admin/historial/${eventoAEliminarId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });

      if (resp.ok) {
        modalEliminarInstance?.hide();
        eventoAEliminarId = null;
        await cargarHistorialAdmin(inputFiltroConductor.value.trim(), selectFiltroSeveridad.value, null, null);
        await cargarDashboardAdmin();
      }
    } catch {}
  });
}
