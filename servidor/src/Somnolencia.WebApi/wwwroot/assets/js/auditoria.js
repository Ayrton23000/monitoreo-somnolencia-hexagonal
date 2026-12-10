import { getAuthHeaders, getSesion } from './app.js?v=6';

const tablaAuditLogs = document.getElementById('tablaAuditLogs');
const valAccuracy = document.getElementById('valAccuracy');
const valPrecision = document.getElementById('valPrecision');
const valRecall = document.getElementById('valRecall');
const valF1Score = document.getElementById('valF1Score');
const valTN = document.getElementById('valTN');
const valFP = document.getElementById('valFP');
const valFN = document.getElementById('valFN');
const valTP = document.getElementById('valTP');
const valTotalMuestras = document.getElementById('valTotalMuestras');

export async function cargarAuditLogs() {
  const sesion = getSesion();
  if (!sesion || sesion.rol !== 'Administrador' || !tablaAuditLogs) return;

  try {
    const resp = await fetch('/api/v1/admin/audit-logs', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const logs = await resp.json();

    if (logs.length === 0) {
      tablaAuditLogs.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No hay registros de auditoría almacenados.</td></tr>';
      return;
    }

    tablaAuditLogs.innerHTML = logs.map(l => `
      <tr>
        <td>${new Date(l.fechaEvento).toLocaleString()}</td>
        <td class="fw-semibold">${l.usuarioEjecutor}</td>
        <td><span class="badge bg-secondary">${l.rolEjecutor}</span></td>
        <td class="fw-semibold text-primary">${l.accion}</td>
        <td>${l.detalle}</td>
      </tr>
    `).join('');
  } catch {}
}

export async function cargarMetricasModelo() {
  const sesion = getSesion();
  if (!sesion || sesion.rol !== 'Administrador' || !valAccuracy) return;

  try {
    const resp = await fetch('/api/v2/admin/metricas-modelo', {
      headers: getAuthHeaders()
    });
    if (!resp.ok) return;

    const m = await resp.json();

    valAccuracy.textContent = `${m.accuracyPorcentaje}%`;
    valPrecision.textContent = `${m.precisionPorcentaje}%`;
    valRecall.textContent = `${m.recallPorcentaje}%`;
    valF1Score.textContent = `${m.f1ScorePorcentaje}%`;
    valTotalMuestras.textContent = m.totalMuestrasEvaluadas.toString();

    valTN.textContent = `${m.verdaderosNegativos} (TN)`;
    valFP.textContent = `${m.falsosPositivos} (FP)`;
    valFN.textContent = `${m.falsosNegativos} (FN)`;
    valTP.textContent = `${m.verdaderosPositivos} (TP)`;
  } catch {}
}
