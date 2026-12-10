import { getAuthHeaders, getSesion } from './app.js?v=6';

let chartConsumoInstance = null;
let chartLatenciaInstance = null;
let ultimosEndpointsSoporte = null;

window.addEventListener('somnolencia:themechange', () => {
  if (ultimosEndpointsSoporte) {
    renderizarGraficasSoporte(ultimosEndpointsSoporte);
  }
});

const elEstadoGlobal = document.getElementById('soporteEstadoGlobal');
const elEntornoTxt = document.getElementById('soporteEntornoTxt');
const elTotalPeticiones = document.getElementById('soporteTotalPeticiones');
const elDetalleCodigos = document.getElementById('soporteDetalleCodigos');
const elLatenciaGlobal = document.getElementById('soporteLatenciaGlobal');
const elLatenciaP95 = document.getElementById('soporteLatenciaP95');
const elMemoriaMb = document.getElementById('soporteMemoriaMb');
const elHilosRuntime = document.getElementById('soporteHilosRuntime');
const elUptime = document.getElementById('soporteUptime');
const elUltimaConsulta = document.getElementById('soporteUltimaConsulta');
const elSaludComponentes = document.getElementById('contenedorSaludComponentes');
const elTablaEndpoints = document.getElementById('tablaMetricasEndpoints');
const elTablaPoliticas = document.getElementById('tablaPoliticasHttp');
const btnActualizarSoporte = document.getElementById('btnActualizarSoporte');
const btnReiniciarMetricas = document.getElementById('btnReiniciarMetricas');

export function inicializarSoporte() {
  if (btnActualizarSoporte) {
    btnActualizarSoporte.addEventListener('click', () => cargarSoporteSistema());
  }
  if (btnReiniciarMetricas) {
    btnReiniciarMetricas.addEventListener('click', async () => {
      const sesion = getSesion();
      if (!sesion || sesion.rol !== 'Administrador') return;
      try {
        const resp = await fetch('/api/v1/admin/soporte/reiniciar-metricas', {
          method: 'POST',
          headers: getAuthHeaders()
        });
        if (resp.ok) {
          await cargarSoporteSistema();
        }
      } catch {}
    });
  }
}

export async function cargarSoporteSistema() {
  const sesion = getSesion();
  if (!sesion || sesion.rol !== 'Administrador') return;

  try {
    const resp = await fetch('/api/v1/admin/soporte/estadisticas', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const data = await resp.json();
    ultimosEndpointsSoporte = data.endpoints || [];
    renderizarResumen(data);
    renderizarSalud(data.saludComponentes || []);
    renderizarTablaEndpoints(ultimosEndpointsSoporte);
    renderizarPoliticas(data.politicasProteccion || []);
    renderizarGraficasSoporte(ultimosEndpointsSoporte);
  } catch {}
}

function renderizarResumen(data) {
  const estado = data.estadoSaludGeneral || 'Unknown';
  if (elEstadoGlobal) {
    elEstadoGlobal.textContent = estado;
    elEstadoGlobal.className = `badge ${obtenerClaseEstado(estado)}`;
  }

  if (elEntornoTxt && data.recursos) {
    elEntornoTxt.textContent = `Entorno: ${data.recursos.entorno}`;
  }

  if (elTotalPeticiones) elTotalPeticiones.textContent = data.totalPeticiones ?? 0;
  if (elDetalleCodigos) {
    elDetalleCodigos.textContent = `2xx: ${data.totalExitosas ?? 0} | 4xx: ${data.totalErrores4xx ?? 0} | 5xx: ${data.totalErrores5xx ?? 0}`;
  }

  if (elLatenciaGlobal) elLatenciaGlobal.textContent = `${data.latenciaPromedioGlobalMs ?? 0} ms`;
  if (elLatenciaP95) elLatenciaP95.textContent = `P95 Global: ${data.latenciaP95GlobalMs ?? 0} ms`;

  if (data.recursos) {
    if (elMemoriaMb) elMemoriaMb.textContent = `${data.recursos.memoriaUsadaMb} MB`;
    if (elHilosRuntime) elHilosRuntime.textContent = `Hilos: ${data.recursos.hilosActivos} | .NET ${data.recursos.versionRuntime}`;
    if (elUptime) elUptime.textContent = formatearUptime(data.recursos.tiempoActivoSegundos);
  }

  if (elUltimaConsulta && data.fechaConsultaUtc) {
    elUltimaConsulta.textContent = `Actualizado: ${new Date(data.fechaConsultaUtc).toLocaleTimeString()}`;
  }
}

function renderizarSalud(componentes) {
  if (!elSaludComponentes) return;
  if (componentes.length === 0) {
    elSaludComponentes.innerHTML = '<div class="col-12 text-muted small">Sin componentes registrados.</div>';
    return;
  }

  elSaludComponentes.innerHTML = componentes.map(c => `
    <div class="col-md-6 col-xl-3">
      <div class="stat-card h-100">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="fw-semibold small text-uppercase">${c.nombre}</span>
          <span class="badge ${obtenerClaseEstado(c.estado)}">${c.estado}</span>
        </div>
        <div class="small text-muted">${c.descripcion}</div>
        <div class="small fw-semibold mt-2">${c.duracionMs} ms</div>
      </div>
    </div>
  `).join('');
}

function renderizarTablaEndpoints(endpoints) {
  if (!elTablaEndpoints) return;
  if (endpoints.length === 0) {
    elTablaEndpoints.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-3">Sin peticiones registradas aún.</td></tr>';
    return;
  }

  elTablaEndpoints.innerHTML = endpoints.map(e => `
    <tr>
      <td><span class="badge ${obtenerClaseMetodo(e.metodo)}">${e.metodo}</span></td>
      <td class="font-monospace small">${e.ruta}</td>
      <td class="fw-semibold">${e.totalPeticiones}</td>
      <td class="text-success">${e.exitosas2xx}</td>
      <td class="text-warning">${e.erroresCliente4xx}</td>
      <td class="text-danger">${e.erroresServidor5xx}</td>
      <td>${e.latenciaPromedioMs} ms</td>
      <td>${e.latenciaP95Ms} ms</td>
      <td>${e.latenciaMaximaMs} ms</td>
    </tr>
  `).join('');
}

function renderizarPoliticas(politicas) {
  if (!elTablaPoliticas) return;
  elTablaPoliticas.innerHTML = politicas.map(p => `
    <tr>
      <td class="fw-semibold">${p.nombre}</td>
      <td><span class="badge bg-success">${p.estado}</span></td>
      <td class="small text-muted">${p.detalle}</td>
    </tr>
  `).join('');
}

function renderizarGraficasSoporte(endpoints) {
  const canvasConsumo = document.getElementById('chartConsumoEndpoints');
  const canvasLatencia = document.getElementById('chartLatenciaEndpoints');
  if (!canvasConsumo || !canvasLatencia || typeof Chart === 'undefined') return;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#EDEFF0' : '#242D32';
  const gridColor = isDark ? 'rgba(237, 239, 240, 0.14)' : 'rgba(36, 45, 50, 0.12)';

  const topEndpoints = endpoints.slice(0, 8);
  const etiquetas = topEndpoints.map(e => `${e.metodo} ${e.ruta}`);

  if (chartConsumoInstance) chartConsumoInstance.destroy();
  chartConsumoInstance = new Chart(canvasConsumo.getContext('2d'), {
    type: 'bar',
    data: {
      labels: etiquetas,
      datasets: [{
        label: 'Peticiones',
        data: topEndpoints.map(e => e.totalPeticiones),
        backgroundColor: '#2F6B87',
        borderColor: '#24556C',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      scales: {
        x: { beginAtZero: true, ticks: { color: textColor, precision: 0 }, grid: { color: gridColor } },
        y: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor } }
      },
      plugins: { legend: { labels: { color: textColor, boxWidth: 12 } } }
    }
  });

  if (chartLatenciaInstance) chartLatenciaInstance.destroy();
  chartLatenciaInstance = new Chart(canvasLatencia.getContext('2d'), {
    type: 'bar',
    data: {
      labels: etiquetas,
      datasets: [
        {
          label: 'Promedio (ms)',
          data: topEndpoints.map(e => e.latenciaPromedioMs),
          backgroundColor: '#5C8B7D',
          borderRadius: 4
        },
        {
          label: 'P95 (ms)',
          data: topEndpoints.map(e => e.latenciaP95Ms),
          backgroundColor: '#A7B0B4',
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      scales: {
        x: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } },
        y: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor } }
      },
      plugins: { legend: { labels: { color: textColor, boxWidth: 12 } } }
    }
  });
}

function obtenerClaseEstado(estado) {
  if (estado === 'Healthy') return 'bg-success';
  if (estado === 'Degraded') return 'bg-warning text-dark';
  return 'bg-danger';
}

function obtenerClaseMetodo(metodo) {
  if (metodo === 'GET') return 'bg-secondary';
  if (metodo === 'POST') return 'bg-primary';
  if (metodo === 'DELETE') return 'bg-danger';
  return 'bg-info text-dark';
}

function formatearUptime(segundosTotales) {
  const s = Math.max(0, Number(segundosTotales) || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  if (h > 0) return `${h}h ${m}m ${seg}s`;
  if (m > 0) return `${m}m ${seg}s`;
  return `${seg}s`;
}
