import { HandLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
import { getTheme } from './themes.js';

const video      = document.getElementById('video');
const canvas     = document.getElementById('canvas');
const ctx        = canvas.getContext('2d');
const fpsEl      = document.getElementById('fps');
const handCountEl= document.getElementById('hand-count');
const pointCountEl = document.getElementById('point-count');
const openHandEl = document.getElementById('open-hand');
const statusEl   = document.getElementById('status');

let handLandmarker = null;
let currentTheme   = 'cyberpunk';
let lastVideoTime  = -1;
let results        = null;

let frameCount  = 0;
let fpsLastTime = performance.now();

const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],         // thumb
  [0,5],[5,6],[6,7],[7,8],         // index
  [5,9],[9,10],[10,11],[11,12],    // middle
  [9,13],[13,14],[14,15],[15,16],  // ring
  [13,17],[0,17],[17,18],[18,19],[19,20], // pinky + palm edge
];
const FINGERTIPS = [4, 8, 12, 16, 20];
const MCP_JOINTS = [5, 9, 13, 17];

async function init() {
  try {
    statusEl.textContent = 'Loading AI model…';
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );
    handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath:
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
    });

    statusEl.textContent = 'Starting camera…';
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false,
    });
    video.srcObject = stream;
    await new Promise((r) => video.addEventListener('loadeddata', r, { once: true }));
    await video.play();

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    statusEl.classList.add('hidden');

    requestAnimationFrame(renderLoop);
  } catch (err) {
    statusEl.textContent = 'Error: ' + (err?.message || err);
    statusEl.style.color = '#ff5577';
    console.error(err);
  }
}

function resizeCanvas() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}

// Convert normalized landmark (0..1 of video frame) to canvas pixel coords,
// accounting for the mirrored `object-fit: cover` video display.
function projectLandmark(lm) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const cw = canvas.width,     ch = canvas.height;
  const videoAspect  = vw / vh;
  const canvasAspect = cw / ch;
  let dw, dh, ox, oy;
  if (videoAspect > canvasAspect) {
    dh = ch;
    dw = ch * videoAspect;
    ox = (cw - dw) / 2;
    oy = 0;
  } else {
    dw = cw;
    dh = cw / videoAspect;
    ox = 0;
    oy = (ch - dh) / 2;
  }
  return { x: ox + (1 - lm.x) * dw, y: oy + lm.y * dh };
}

function renderLoop() {
  const now = performance.now();

  if (handLandmarker && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    results = handLandmarker.detectForVideo(video, now);
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (results?.landmarks?.length) {
    const theme = getTheme(currentTheme);
    drawHands(results.landmarks, theme, now);

    handCountEl.textContent  = results.landmarks.length;
    pointCountEl.textContent = results.landmarks.length * 21;
    openHandEl.textContent   = Math.round(averageOpenness(results.landmarks) * 100) + '%';
  } else {
    handCountEl.textContent  = 0;
    pointCountEl.textContent = 0;
    openHandEl.textContent   = '0%';
  }

  frameCount++;
  if (now - fpsLastTime >= 500) {
    fpsEl.textContent = Math.round((frameCount * 1000) / (now - fpsLastTime));
    frameCount   = 0;
    fpsLastTime  = now;
  }

  requestAnimationFrame(renderLoop);
}

function drawHands(hands, theme, now) {
  hands.forEach((lms, handIdx) => {
    const pts       = lms.map(projectLandmark);
    const primary   = theme.primary(handIdx, now);
    const secondary = theme.secondary(handIdx, now);
    const accent    = theme.accent(handIdx, now);

    drawLasers(pts, primary, secondary);

    HAND_CONNECTIONS.forEach(([a, b], i) => {
      neonLine(pts[a].x, pts[a].y, pts[b].x, pts[b].y, i % 2 === 0 ? primary : secondary, 2.5, 1, accent);
    });

    for (let i = 0; i < FINGERTIPS.length; i++) {
      for (let j = i + 1; j < FINGERTIPS.length; j++) {
        const a = pts[FINGERTIPS[i]], b = pts[FINGERTIPS[j]];
        neonLine(a.x, a.y, b.x, b.y, secondary, 1, 0.35, accent);
      }
    }
    FINGERTIPS.forEach((tip) => {
      MCP_JOINTS.forEach((mcp) => {
        const a = pts[tip], b = pts[mcp];
        neonLine(a.x, a.y, b.x, b.y, primary, 1, 0.2, accent);
      });
    });

    pts.forEach((p, i) => {
      const isTip = FINGERTIPS.includes(i);
      neonDot(p.x, p.y, i % 2 === 0 ? primary : secondary, isTip ? 5 : 3.5, accent);
    });
  });

  if (hands.length === 2) {
    const a = projectLandmark(hands[0][9]);
    const b = projectLandmark(hands[1][9]);
    drawEnergyArc(a.x, a.y, b.x, b.y, theme.primary(0, now), theme.secondary(1, now));
  }
}

function neonLine(x1, y1, x2, y2, color, width, alpha = 1, coreColor = '#ffffff') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  ctx.shadowBlur   = 22;
  ctx.shadowColor  = color;
  ctx.strokeStyle  = color;
  ctx.globalAlpha  = 0.5 * alpha;
  ctx.lineWidth    = width * 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.shadowBlur   = 10;
  ctx.strokeStyle  = coreColor;
  ctx.globalAlpha  = Math.min(1, alpha + 0.1);
  ctx.lineWidth    = Math.max(0.8, width * 0.6);
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.restore();
}

function neonDot(x, y, color, r, coreColor = '#ffffff') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowBlur  = 24;
  ctx.shadowColor = color;
  ctx.fillStyle   = color;
  ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur  = 8;
  ctx.fillStyle   = coreColor;
  ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawLasers(pts, primary, secondary) {
  const wrist = pts[0];
  const mid   = pts[9];
  const dx = mid.x - wrist.x, dy = mid.y - wrist.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len, uy = dy / len;
  const perpX = -uy,  perpY = ux;
  const beamLen = Math.max(canvas.width, canvas.height) * 1.2;
  const handSpan = len * 1.8;

  for (let i = -1; i <= 1; i++) {
    const offset = i * handSpan * 0.35;
    const sx = wrist.x + perpX * offset;
    const sy = wrist.y + perpY * offset;
    const ex = sx + ux * beamLen;
    const ey = sy + uy * beamLen;
    const color = i === 0 ? primary : secondary;
    neonLine(sx, sy, ex, ey, color, 2, 0.45);
  }
}

function drawEnergyArc(x1, y1, x2, y2, c1, c2) {
  const segs = 28;
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const jitter = Math.min(40, dist * 0.08);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let pass = 0; pass < 2; pass++) {
    const color = pass === 0 ? c1 : c2;
    ctx.shadowBlur  = 28;
    ctx.shadowColor = color;
    ctx.strokeStyle = color;
    ctx.lineWidth   = pass === 0 ? 3 : 1.5;
    ctx.globalAlpha = pass === 0 ? 0.55 : 0.9;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
      const y = y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function averageOpenness(hands) {
  let total = 0;
  hands.forEach((lm) => {
    const wrist = lm[0];
    const mcp9  = lm[9];
    const scale = Math.hypot(mcp9.x - wrist.x, mcp9.y - wrist.y) || 1e-3;
    let d = 0;
    for (const t of [8, 12, 16, 20]) {
      d += Math.hypot(lm[t].x - wrist.x, lm[t].y - wrist.y) / scale;
    }
    d /= 4;
    total += Math.max(0, Math.min(1, (d - 1.65) / 1.8));
  });
  return total / hands.length;
}

document.querySelectorAll('#themes button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#themes button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentTheme = btn.dataset.theme;
  });
});

init();
