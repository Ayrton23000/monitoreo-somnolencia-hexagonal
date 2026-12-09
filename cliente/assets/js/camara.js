import { FilesetResolver, FaceLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
import { getAuthHeaders } from './app.js';
import { cargarHistorialPersonal } from './historial.js';

let sesionCamara = null;
let faceLandmarker = null;
let animationFrameId = null;
let timerMonitoreo = null;
const intervaloMs = 500;

let earPromedioActual = 0.25;
let marActual = 0.10;
let closedScore = 0;
let duracionBostezoMs = 0;
let rostroDetectado = false;

const indicesOjoIzq = [33, 133, 159, 145, 158, 153];
const indicesOjoDer = [362, 263, 386, 374, 385, 380];
const indicesBoca = [61, 291, 13, 14, 82, 87, 312, 317];

const video = document.getElementById('videoCamara');
const canvasOverlay = document.getElementById('canvasOverlay');
const ctxOverlay = canvasOverlay.getContext('2d');
const canvasCaptura = document.getElementById('canvasCaptura');
const ctxCaptura = canvasCaptura.getContext('2d');

const btnIniciar = document.getElementById('btnIniciar');
const btnDetener = document.getElementById('btnDetener');
const btnCalibrar = document.getElementById('btnCalibrar');
const selectCamara = document.getElementById('selectCamara');
const chkVisionNocturna = document.getElementById('chkVisionNocturna');
const chkAlarmaSonora = document.getElementById('chkAlarmaSonora');
const sliderSensibilidad = document.getElementById('sliderSensibilidad');
const txtSensibilidadValor = document.getElementById('txtSensibilidadValor');

const valEarActual = document.getElementById('valEarActual');
const valMarActual = document.getElementById('valMarActual');
const valScoreActual = document.getElementById('valScoreActual');
const valDuracionSueno = document.getElementById('valDuracionSueno');
const valDuracionBostezo = document.getElementById('valDuracionBostezo');
const bannerAlerta = document.getElementById('bannerAlerta');
const txtEstadoBanner = document.getElementById('txtEstadoBanner');
const txtDetalleBanner = document.getElementById('txtDetalleBanner');
const badgeConexion = document.getElementById('badgeConexion');

export function setSesionCamara(sesion) {
  sesionCamara = sesion;
}

function distancia(p1, p2) {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

function calcularEAR(lm) {
  const vIzq1 = distancia(lm[159], lm[145]);
  const vIzq2 = distancia(lm[158], lm[153]);
  const hIzq = distancia(lm[33], lm[133]);
  const earIzq = (vIzq1 + vIzq2) / (2.0 * hIzq);

  const vDer1 = distancia(lm[386], lm[374]);
  const vDer2 = distancia(lm[385], lm[380]);
  const hDer = distancia(lm[362], lm[263]);
  const earDer = (vDer1 + vDer2) / (2.0 * hDer);

  return (earIzq + earDer) / 2.0;
}

function calcularMAR(lm) {
  const v1 = distancia(lm[13], lm[14]);
  const v2 = distancia(lm[82], lm[87]);
  const v3 = distancia(lm[312], lm[317]);
  const h = distancia(lm[61], lm[291]);
  return (v1 + v2 + v3) / (3.0 * h);
}

function calcularCaja(puntos, indices, vw, vh, factor) {
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  for (const i of indices) {
    const p = puntos[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = ((minX + maxX) / 2.0) * vw;
  const cy = ((minY + maxY) / 2.0) * vh;
  const ancho = (maxX - minX) * vw;
  const alto = (maxY - minY) * vh;
  const lado = Math.max(ancho, alto) * factor;

  const sx = Math.max(0, cx - (lado / 2.0));
  const sy = Math.max(0, cy - (lado / 2.0));
  const sw = Math.min(vw - sx, lado);
  const sh = Math.min(vh - sy, lado);

  return { sx, sy, sw, sh };
}

async function inicializarMediaPipe() {
  if (faceLandmarker) return;
  try {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    try {
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numFaces: 1
      });
    } catch {
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numFaces: 1
      });
    }
    badgeConexion.className = 'status-indicator status-ok';
  } catch (e) {
    badgeConexion.className = 'status-indicator status-danger';
  }
}

function bucleSeguimiento() {
  if (video.readyState >= 2 && video.videoWidth > 0 && faceLandmarker) {
    canvasOverlay.width = video.videoWidth;
    canvasOverlay.height = video.videoHeight;
    ctxOverlay.clearRect(0, 0, canvasOverlay.width, canvasOverlay.height);

    const resultado = faceLandmarker.detectForVideo(video, performance.now());

    if (resultado.faceLandmarks && resultado.faceLandmarks.length > 0) {
      rostroDetectado = true;
      const lm = resultado.faceLandmarks[0];
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      earPromedioActual = calcularEAR(lm);
      marActual = calcularMAR(lm);

      valEarActual.textContent = earPromedioActual.toFixed(2);
      valMarActual.textContent = marActual.toFixed(2);

      const umbral = parseFloat(sliderSensibilidad.value);
      const ojosCerrados = earPromedioActual < umbral;
      const bostezando = marActual >= 0.60;

      const indicesTodos = lm.map((_, i) => i);
      const cajaRostro = calcularCaja(lm, indicesTodos, vw, vh, 1.15);
      const cajaIzq = calcularCaja(lm, indicesOjoIzq, vw, vh, 1.5);
      const cajaDer = calcularCaja(lm, indicesOjoDer, vw, vh, 1.5);
      const cajaBoca = calcularCaja(lm, indicesBoca, vw, vh, 1.3);

      ctxOverlay.strokeStyle = '#5C8B7D';
      ctxOverlay.lineWidth = 2;
      ctxOverlay.strokeRect(cajaRostro.sx, cajaRostro.sy, cajaRostro.sw, cajaRostro.sh);

      ctxOverlay.strokeStyle = ojosCerrados ? '#B23A48' : '#2F6B87';
      ctxOverlay.strokeRect(cajaIzq.sx, cajaIzq.sy, cajaIzq.sw, cajaIzq.sh);
      ctxOverlay.strokeRect(cajaDer.sx, cajaDer.sy, cajaDer.sw, cajaDer.sh);

      ctxOverlay.strokeStyle = bostezando ? '#C77700' : '#A7B0B4';
      ctxOverlay.beginPath();
      ctxOverlay.ellipse(
        cajaBoca.sx + cajaBoca.sw / 2,
        cajaBoca.sy + cajaBoca.sh / 2,
        cajaBoca.sw / 2,
        cajaBoca.sh / 2.5,
        0, 0, 2 * Math.PI
      );
      ctxOverlay.stroke();

      ctxCaptura.filter = chkVisionNocturna.checked ? 'brightness(1.35) contrast(1.2)' : 'none';
      ctxCaptura.drawImage(video, cajaRostro.sx, cajaRostro.sy, cajaRostro.sw, cajaRostro.sh, 0, 0, canvasCaptura.width, canvasCaptura.height);
    } else {
      rostroDetectado = false;
    }
  }
  animationFrameId = requestAnimationFrame(bucleSeguimiento);
}

function reproducirAlarma() {
  if (!chkAlarmaSonora.checked) return;
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.35);
  } catch {}
}

async function enviarEvaluacionFotograma() {
  if (!video.videoWidth || !video.videoHeight || !sesionCamara) return;

  if (!rostroDetectado && faceLandmarker) {
    bannerAlerta.className = 'alert alert-warning d-flex align-items-center gap-2 mb-0 py-2';
    txtEstadoBanner.textContent = 'Buscando rostro del conductor...';
    txtDetalleBanner.textContent = 'Ubíquese frente a la cámara con iluminación adecuada.';
    return;
  }

  const umbral = parseFloat(sliderSensibilidad.value);
  const ojosCerrados = earPromedioActual < umbral;
  const bostezoActivo = marActual >= 0.60;

  if (ojosCerrados || bostezoActivo) {
    closedScore += 5;
  } else {
    closedScore = Math.max(0, closedScore - 2);
  }

  if (bostezoActivo) {
    duracionBostezoMs += intervaloMs;
  } else {
    duracionBostezoMs = 0;
  }

  valScoreActual.textContent = closedScore;
  valDuracionBostezo.textContent = `${duracionBostezoMs} ms`;

  const estadoParpado = (ojosCerrados || duracionBostezoMs >= 2000)
    ? 'CERRADO_PARPADO'
    : 'ABIERTO_PARPADO';

  const base64 = canvasCaptura.toDataURL('image/jpeg', 0.85);

  const payload = {
    conductorId: sesionCamara.usuarioId,
    nombreConductor: sesionCamara.nombreCompleto,
    estadoOcularDetectado: estadoParpado,
    duracionCierreMs: intervaloMs,
    confianzaModeloLocal: earPromedioActual,
    valorEar: earPromedioActual,
    valorMar: marActual,
    puntajeSomnolencia: closedScore,
    fotogramaBase64: base64
  };

  try {
    const resp = await fetch('/api/v1/monitoreo/evaluar', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    if (!resp.ok) return;

    const data = await resp.json();
    const info = data.datos;

    valDuracionSueno.textContent = `${info.duracionCierreMs} ms`;

    if (info.duracionCierreMs >= 1500 || duracionBostezoMs >= 2000) {
      bannerAlerta.className = 'alert alert-danger d-flex align-items-center gap-2 mb-0 py-2';
      txtEstadoBanner.textContent = `Alerta Crítica: ${info.nivelSeveridad}`;
      txtDetalleBanner.textContent = info.diagnosticoGoogleAI || 'Peligro inminente de somnolencia al volante detectado.';
      reproducirAlarma();
      cargarHistorialPersonal();
    } else {
      bannerAlerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-0 py-2';
      txtEstadoBanner.textContent = 'Conducción Segura en Ruta';
      txtDetalleBanner.textContent = `Monitoreo continuo activo. EAR: ${earPromedioActual.toFixed(2)} | MAR: ${marActual.toFixed(2)}`;
    }
  } catch {}
}

async function listarCamaras() {
  if (!navigator.mediaDevices?.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter(d => d.kind === 'videoinput');
    selectCamara.innerHTML = '<option value="">Cámara Predeterminada</option>';
    videoInputs.forEach((cam, idx) => {
      const opt = document.createElement('option');
      opt.value = cam.deviceId;
      opt.textContent = cam.label || `Cámara ${idx + 1}`;
      selectCamara.appendChild(opt);
    });
  } catch {}
}

export function initCamara() {
  chkVisionNocturna.addEventListener('change', () => {
    video.classList.toggle('night-mode-filter', chkVisionNocturna.checked);
  });

  sliderSensibilidad.addEventListener('input', () => {
    txtSensibilidadValor.textContent = parseFloat(sliderSensibilidad.value).toFixed(2);
  });

  btnCalibrar.addEventListener('click', () => {
    if (earPromedioActual > 0.05) {
      const calibrado = Math.max(0.10, Math.min(0.30, +(earPromedioActual * 0.72).toFixed(2)));
      sliderSensibilidad.value = calibrado;
      txtSensibilidadValor.textContent = calibrado.toFixed(2);
      bannerAlerta.className = 'alert alert-info d-flex align-items-center gap-2 mb-0 py-2';
      txtEstadoBanner.textContent = 'Calibración Exitosa';
      txtDetalleBanner.textContent = `Apertura normal: ${earPromedioActual.toFixed(2)} | Nuevo umbral: ${calibrado.toFixed(2)}`;
    }
  });

  btnIniciar.addEventListener('click', async () => {
    try {
      if (video.srcObject) {
        video.srcObject.getTracks().forEach(t => t.stop());
      }

      const constraints = selectCamara.value
        ? { video: { deviceId: { exact: selectCamara.value } }, audio: false }
        : { video: { facingMode: 'user' }, audio: false };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      await video.play();
      await listarCamaras();

      btnIniciar.disabled = true;
      btnDetener.disabled = false;
      btnCalibrar.disabled = false;

      await inicializarMediaPipe();
      bucleSeguimiento();
      timerMonitoreo = setInterval(enviarEvaluacionFotograma, intervaloMs);
    } catch {
      bannerAlerta.className = 'alert alert-danger d-flex align-items-center gap-2 mb-0 py-2';
      txtEstadoBanner.textContent = 'Error de Acceso';
      txtDetalleBanner.textContent = 'No fue posible acceder a la cámara seleccionada.';
    }
  });

  btnDetener.addEventListener('click', detenerCamara);
  inicializarMediaPipe();
  listarCamaras();
}

export function detenerCamara() {
  clearInterval(timerMonitoreo);
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  if (video.srcObject) {
    video.srcObject.getTracks().forEach(t => t.stop());
  }
  ctxOverlay.clearRect(0, 0, canvasOverlay.width, canvasOverlay.height);
  btnIniciar.disabled = false;
  btnDetener.disabled = true;
  btnCalibrar.disabled = true;
  bannerAlerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-0 py-2';
  txtEstadoBanner.textContent = 'Monitoreo en Pausa';
  txtDetalleBanner.textContent = 'Presione Iniciar Cámara para reanudar el análisis.';
}
