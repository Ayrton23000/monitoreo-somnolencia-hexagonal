import { FilesetResolver, FaceLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
import { getAuthHeaders } from './app.js?v=6';
import { cargarHistorialPersonal } from './historial.js?v=6';

let sesionCamara = null;
let faceLandmarker = null;
let animationFrameId = null;
let timerMonitoreo = null;
const intervaloMs = 500;
const toleranciaPerdidaRostroMs = 1200;
const claveTipoAlarmaStorage = 'somnolencia_tipo_alarma';

let earPromedioActual = 0.25;
let marActual = 0.10;
let closedScore = 0;
let duracionCierreLocalMs = 0;
let duracionBostezoMs = 0;
let rostroDetectado = false;
let ultimoRostroDetectadoMs = 0;
let enviandoEvaluacion = false;

let audioCtx = null;
let alarmaActiva = false;
let modoPruebaAlarma = false;
let timerAlarma = null;
let timerFinPrueba = null;
let nodosAlarmaContinua = null;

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
const chkAlarmaSonoraConfig = document.getElementById('chkAlarmaSonoraConfig');
const selectTipoAlarma = document.getElementById('selectTipoAlarma');
const sliderVolumenAlarma = document.getElementById('sliderVolumenAlarma');
const txtVolumenAlarma = document.getElementById('txtVolumenAlarma');
const btnProbarAlarma = document.getElementById('btnProbarAlarma');
const claveVolumenAlarmaStorage = 'somnolencia_volumen_alarma';
const claveAlarmaActivaStorage = 'somnolencia_alarma_activa';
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

function asegurarAudioContext() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  } catch {}
}

function obtenerFactorVolumen() {
  const pct = sliderVolumenAlarma ? parseFloat(sliderVolumenAlarma.value) : 75;
  return Math.max(0.05, Math.min(1.0, (Number.isNaN(pct) ? 75 : pct) / 100)) * 0.35;
}

function emitirTono(frecuenciaHz, duracionMs, retrasoSegundos = 0, multiplicador = 1.0, tipo = 'sawtooth') {
  if (!audioCtx) return;
  try {
    const volumen = Math.max(0.03, Math.min(0.45, obtenerFactorVolumen() * multiplicador));
    const inicio = audioCtx.currentTime + retrasoSegundos;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(frecuenciaHz, inicio);
    gain.gain.setValueAtTime(0.001, inicio);
    gain.gain.exponentialRampToValueAtTime(volumen, inicio + 0.015);
    gain.gain.setValueAtTime(volumen, inicio + (duracionMs / 1000) - 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, inicio + (duracionMs / 1000));
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(inicio);
    osc.stop(inicio + (duracionMs / 1000) + 0.01);
  } catch {}
}

function detenerNodosAlarmaContinua() {
  if (!nodosAlarmaContinua) return;
  try {
    nodosAlarmaContinua.osc.stop();
    nodosAlarmaContinua.lfo.stop();
    nodosAlarmaContinua.osc.disconnect();
    nodosAlarmaContinua.lfo.disconnect();
    nodosAlarmaContinua.gain.disconnect();
  } catch {}
  nodosAlarmaContinua = null;
}

function detenerAlarma() {
  alarmaActiva = false;
  modoPruebaAlarma = false;
  if (timerAlarma) {
    clearInterval(timerAlarma);
    timerAlarma = null;
  }
  if (timerFinPrueba) {
    clearTimeout(timerFinPrueba);
    timerFinPrueba = null;
  }
  detenerNodosAlarmaContinua();
}

function iniciarAlarmaContinua() {
  if (!audioCtx) return;
  detenerNodosAlarmaContinua();
  try {
    const osc = audioCtx.createOscillator();
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    const gain = audioCtx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(850, audioCtx.currentTime);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(3.0, audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(100, audioCtx.currentTime);

    gain.gain.setValueAtTime(obtenerFactorVolumen(), audioCtx.currentTime);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    lfo.start();
    nodosAlarmaContinua = { osc, lfo, gain };
  } catch {}
}

function activarPatronAlarma() {
  asegurarAudioContext();
  if (!audioCtx) return;

  const tipo = selectTipoAlarma?.value || 'pulsos_medios';

  if (tipo === 'continua') {
    iniciarAlarmaContinua();
    return;
  }

  const ejecutarCiclo = () => {
    if (!alarmaActiva) return;
    if (tipo === 'pulsos_rapidos') {
      emitirTono(880, 120, 0, 1.0);
    } else if (tipo === 'pulsos_lentos') {
      emitirTono(740, 280, 0, 1.1);
    } else if (tipo === 'doble_tic') {
      emitirTono(880, 110, 0, 1.0);
      emitirTono(980, 110, 0.23, 1.0);
    } else {
      emitirTono(820, 200, 0, 1.0);
    }
  };

  let intervaloCiclo = 500;
  if (tipo === 'pulsos_rapidos') intervaloCiclo = 250;
  else if (tipo === 'pulsos_lentos') intervaloCiclo = 1000;
  else if (tipo === 'doble_tic') intervaloCiclo = 900;

  ejecutarCiclo();
  timerAlarma = setInterval(ejecutarCiclo, intervaloCiclo);
}

function estaAlarmaHabilitada() {
  return chkAlarmaSonoraConfig ? chkAlarmaSonoraConfig.checked : true;
}

function iniciarAlarma() {
  if (!estaAlarmaHabilitada()) {
    detenerAlarma();
    return;
  }
  if (timerFinPrueba) {
    clearTimeout(timerFinPrueba);
    timerFinPrueba = null;
  }
  modoPruebaAlarma = false;

  if (alarmaActiva) return;
  alarmaActiva = true;
  activarPatronAlarma();
}

function reinicializarAlarmaSiActiva() {
  if (!alarmaActiva) return;
  const eraPrueba = modoPruebaAlarma;
  detenerAlarma();
  if (!estaAlarmaHabilitada()) return;
  alarmaActiva = true;
  modoPruebaAlarma = eraPrueba;
  activarPatronAlarma();
  if (eraPrueba) {
    timerFinPrueba = setTimeout(() => {
      if (modoPruebaAlarma) detenerAlarma();
    }, 1800);
  }
}

function sincronizarEstadoAlarma(activa) {
  if (chkAlarmaSonoraConfig) chkAlarmaSonoraConfig.checked = activa;
  localStorage.setItem(claveAlarmaActivaStorage, String(activa));
  if (!activa) {
    detenerAlarma();
  }
}

function probarAlarma() {
  asegurarAudioContext();
  detenerAlarma();
  sincronizarEstadoAlarma(true);
  alarmaActiva = true;
  modoPruebaAlarma = true;
  activarPatronAlarma();
  timerFinPrueba = setTimeout(() => {
    if (modoPruebaAlarma) detenerAlarma();
  }, 1800);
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
  } catch {
    badgeConexion.className = 'status-indicator status-danger';
  }
}

function bucleSeguimiento() {
  if (video.readyState >= 2 && video.videoWidth > 0 && faceLandmarker) {
    canvasOverlay.width = video.videoWidth;
    canvasOverlay.height = video.videoHeight;
    ctxOverlay.clearRect(0, 0, canvasOverlay.width, canvasOverlay.height);

    const ahora = performance.now();
    const resultado = faceLandmarker.detectForVideo(video, ahora);

    if (resultado.faceLandmarks && resultado.faceLandmarks.length > 0) {
      rostroDetectado = true;
      ultimoRostroDetectadoMs = ahora;

      if (txtEstadoBanner.textContent === 'Buscando rostro del conductor...' || txtEstadoBanner.textContent === 'Listo para Iniciar') {
        bannerAlerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-0 py-2';
        txtEstadoBanner.textContent = 'Conducción Segura en Ruta';
        txtDetalleBanner.textContent = 'Rostro detectado. Monitoreo continuo activo.';
      }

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
    } else if (ahora - ultimoRostroDetectadoMs > toleranciaPerdidaRostroMs) {
      rostroDetectado = false;
    }
  }
  animationFrameId = requestAnimationFrame(bucleSeguimiento);
}

async function enviarEvaluacionFotograma() {
  if (!video.videoWidth || !video.videoHeight || !sesionCamara) return;

  if (!rostroDetectado) {
    duracionCierreLocalMs = 0;
    duracionBostezoMs = 0;
    valDuracionSueno.textContent = '0 ms';
    valDuracionBostezo.textContent = '0 ms';
    if (!modoPruebaAlarma) detenerAlarma();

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

  duracionCierreLocalMs = ojosCerrados ? duracionCierreLocalMs + intervaloMs : 0;
  duracionBostezoMs = bostezoActivo ? duracionBostezoMs + intervaloMs : 0;

  valScoreActual.textContent = closedScore;
  valDuracionSueno.textContent = `${duracionCierreLocalMs} ms`;
  valDuracionBostezo.textContent = `${duracionBostezoMs} ms`;

  const cierreCritico = duracionCierreLocalMs >= 1500;
  const bostezoCritico = duracionBostezoMs >= 2000;
  const alertaCritica = cierreCritico || bostezoCritico;

  if (alertaCritica) {
    bannerAlerta.className = 'alert alert-danger d-flex align-items-center gap-2 mb-0 py-2';
    const motivos = [];
    if (cierreCritico) motivos.push(`Cierre ocular continuo (${duracionCierreLocalMs} ms)`);
    if (bostezoCritico) motivos.push(`Bostezo prolongado (${duracionBostezoMs} ms)`);
    txtEstadoBanner.textContent = 'Alerta Crítica de Somnolencia';
    txtDetalleBanner.textContent = `${motivos.join(' y ')}. EAR: ${earPromedioActual.toFixed(2)} | MAR: ${marActual.toFixed(2)}`;
    iniciarAlarma();
  } else if (ojosCerrados || bostezoActivo) {
    if (!modoPruebaAlarma) detenerAlarma();
    bannerAlerta.className = 'alert alert-warning d-flex align-items-center gap-2 mb-0 py-2';
    txtEstadoBanner.textContent = 'Precaución: Fatiga incipiente';
    txtDetalleBanner.textContent = `Cierre: ${duracionCierreLocalMs} ms | Bostezo: ${duracionBostezoMs} ms | EAR: ${earPromedioActual.toFixed(2)} | MAR: ${marActual.toFixed(2)}`;
  } else {
    if (!modoPruebaAlarma) detenerAlarma();
    bannerAlerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-0 py-2';
    txtEstadoBanner.textContent = 'Conducción Segura en Ruta';
    txtDetalleBanner.textContent = `Monitoreo continuo activo. EAR: ${earPromedioActual.toFixed(2)} | MAR: ${marActual.toFixed(2)}`;
  }

  if (enviandoEvaluacion) return;
  enviandoEvaluacion = true;

  const estadoParpado = (ojosCerrados || bostezoCritico)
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
    if (!info) return;

    if (ojosCerrados && info.duracionCierreMs > duracionCierreLocalMs) {
      valDuracionSueno.textContent = `${info.duracionCierreMs} ms`;
    }

    if (alertaCritica) {
      if (info.diagnosticoGoogleAI) {
        txtDetalleBanner.textContent = info.diagnosticoGoogleAI;
      }
      cargarHistorialPersonal();
    }
  } catch {
  } finally {
    enviandoEvaluacion = false;
  }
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
  const alarmaGuardada = localStorage.getItem(claveAlarmaActivaStorage);
  if (alarmaGuardada !== null) {
    sincronizarEstadoAlarma(alarmaGuardada === 'true');
  }

  if (selectTipoAlarma) {
    const guardado = localStorage.getItem(claveTipoAlarmaStorage);
    if (guardado && [...selectTipoAlarma.options].some(o => o.value === guardado)) {
      selectTipoAlarma.value = guardado;
    }
    selectTipoAlarma.addEventListener('change', () => {
      asegurarAudioContext();
      localStorage.setItem(claveTipoAlarmaStorage, selectTipoAlarma.value);
      reinicializarAlarmaSiActiva();
    });
  }

  if (sliderVolumenAlarma) {
    const volGuardado = localStorage.getItem(claveVolumenAlarmaStorage);
    if (volGuardado && !Number.isNaN(Number(volGuardado))) {
      sliderVolumenAlarma.value = volGuardado;
    }
    if (txtVolumenAlarma) txtVolumenAlarma.textContent = `${sliderVolumenAlarma.value}%`;

    sliderVolumenAlarma.addEventListener('input', () => {
      localStorage.setItem(claveVolumenAlarmaStorage, sliderVolumenAlarma.value);
      if (txtVolumenAlarma) txtVolumenAlarma.textContent = `${sliderVolumenAlarma.value}%`;
      if (nodosAlarmaContinua?.gain && audioCtx) {
        nodosAlarmaContinua.gain.gain.setValueAtTime(obtenerFactorVolumen(), audioCtx.currentTime);
      }
    });
  }

  if (btnProbarAlarma) {
    btnProbarAlarma.addEventListener('click', probarAlarma);
  }

  if (chkAlarmaSonoraConfig) {
    chkAlarmaSonoraConfig.addEventListener('change', () => {
      asegurarAudioContext();
      sincronizarEstadoAlarma(chkAlarmaSonoraConfig.checked);
    });
  }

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
    asegurarAudioContext();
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

      ultimoRostroDetectadoMs = performance.now();
      btnIniciar.disabled = true;
      btnDetener.disabled = false;
      btnCalibrar.disabled = false;

      await inicializarMediaPipe();
      bucleSeguimiento();
      clearInterval(timerMonitoreo);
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
  detenerAlarma();
  duracionCierreLocalMs = 0;
  duracionBostezoMs = 0;
  closedScore = 0;
  rostroDetectado = false;
  ultimoRostroDetectadoMs = 0;
  enviandoEvaluacion = false;

  valDuracionSueno.textContent = '0 ms';
  valDuracionBostezo.textContent = '0 ms';
  valScoreActual.textContent = '0';

  ctxOverlay.clearRect(0, 0, canvasOverlay.width, canvasOverlay.height);
  btnIniciar.disabled = false;
  btnDetener.disabled = true;
  btnCalibrar.disabled = true;
  bannerAlerta.className = 'alert alert-secondary d-flex align-items-center gap-2 mb-0 py-2';
  txtEstadoBanner.textContent = 'Monitoreo en Pausa';
  txtDetalleBanner.textContent = 'Presione Iniciar Cámara para reanudar el análisis.';
}
