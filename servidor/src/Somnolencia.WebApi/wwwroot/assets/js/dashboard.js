import { getAuthHeaders, getSesion } from './app.js?v=6';

let chartHoraInstance = null;
let chartTrabajadorInstance = null;
let ultimosDatosDashboard = null;

const kpiTotalMicrosuenos = document.getElementById('kpiTotalMicrosuenos');
const kpiTrabajadorCritico = document.getElementById('kpiTrabajadorCritico');
const kpiDetalleTrabajador = document.getElementById('kpiDetalleTrabajador');
const kpiFranjaCritica = document.getElementById('kpiFranjaCritica');
const tablaRankingTrabajadores = document.getElementById('tablaRankingTrabajadores');

window.addEventListener('somnolencia:themechange', () => {
  if (ultimosDatosDashboard) {
    renderizarGraficas(ultimosDatosDashboard.somnolenciaPorHora, ultimosDatosDashboard.promedioPorTrabajador);
  }
});

export async function cargarDashboardAdmin() {
  const sesion = getSesion();
  if (!sesion || sesion.rol !== 'Administrador') return;

  try {
    const resp = await fetch('/api/v1/admin/dashboard', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const data = await resp.json();
    ultimosDatosDashboard = data;

    kpiTotalMicrosuenos.textContent = data.totalMicrosuenosRegistrados;
    kpiTrabajadorCritico.textContent = data.trabajadorConMasSomnolencia || 'Sin incidentes';
    kpiDetalleTrabajador.textContent = `${data.incidentesTrabajadorCritico} alertas registradas (Promedio: ${data.promedioMsTrabajadorCritico} ms)`;
    kpiFranjaCritica.textContent = data.franjaHorariaMasCritica || 'N/D';

    if (tablaRankingTrabajadores) {
      tablaRankingTrabajadores.innerHTML = data.promedioPorTrabajador.map(t => `
        <tr>
          <td class="fw-semibold">${t.nombreConductor}</td>
          <td>${t.totalIncidentes}</td>
          <td>${t.promedioDuracionMs} ms</td>
          <td>${t.maximoCierreMs} ms</td>
          <td>${t.promedioPuntaje}</td>
        </tr>
      `).join('');
    }

    renderizarGraficas(data.somnolenciaPorHora, data.promedioPorTrabajador);
  } catch {}
}

function renderizarGraficas(datosHora, datosTrabajador) {
  const canvasHora = document.getElementById('chartPorHora');
  const canvasTrabajador = document.getElementById('chartPorTrabajador');
  if (!canvasHora || !canvasTrabajador || typeof Chart === 'undefined') return;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#EDEFF0' : '#242D32';
  const gridColor = isDark ? 'rgba(237, 239, 240, 0.14)' : 'rgba(36, 45, 50, 0.12)';

  if (chartHoraInstance) chartHoraInstance.destroy();
  chartHoraInstance = new Chart(canvasHora.getContext('2d'), {
    type: 'bar',
    data: {
      labels: datosHora.map(h => h.etiquetaHora),
      datasets: [{
        label: 'Incidentes por hora',
        data: datosHora.map(h => h.cantidadIncidentes),
        backgroundColor: '#2F6B87',
        borderColor: '#24556C',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: textColor, precision: 0 },
          grid: { color: gridColor }
        },
        x: {
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      },
      plugins: {
        legend: {
          labels: { color: textColor, boxWidth: 12 }
        }
      }
    }
  });

  if (chartTrabajadorInstance) chartTrabajadorInstance.destroy();
  chartTrabajadorInstance = new Chart(canvasTrabajador.getContext('2d'), {
    type: 'bar',
    data: {
      labels: datosTrabajador.map(t => t.nombreConductor),
      datasets: [{
        label: 'Promedio duración (ms)',
        data: datosTrabajador.map(t => t.promedioDuracionMs),
        backgroundColor: '#5C8B7D',
        borderColor: '#4B7367',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: textColor },
          grid: { color: gridColor }
        },
        x: {
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      },
      plugins: {
        legend: {
          labels: { color: textColor, boxWidth: 12 }
        }
      }
    }
  });
}
