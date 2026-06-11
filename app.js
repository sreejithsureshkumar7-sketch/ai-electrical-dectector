const startBtn = document.getElementById('startBtn');
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const warningPanel = document.getElementById('warningPanel');
const warningTitle = document.getElementById('warningTitle');
const warningText = document.getElementById('warningText');
const riskFill = document.getElementById('riskFill');
const riskLabel = document.getElementById('riskLabel');
const objectCount = document.getElementById('objectCount');
const confidenceScore = document.getElementById('confidenceScore');
const historyList = document.getElementById('historyList');

let model;
let scanning = false;
let history = [];

const electricalKeywords = [
  'tv', 'laptop', 'keyboard', 'mouse', 'cell phone', 'microwave',
  'oven', 'toaster', 'refrigerator', 'clock', 'hair drier', 'remote'
];

const customElectricalWords = [
  'wire', 'switch', 'socket', 'charger', 'adapter', 'plug', 'cable', 'transformer', 'electric pole'
];

function setStatus(active, text) {
  statusDot.classList.toggle('active', active);
  statusText.textContent = text;
}

function resizeCanvas() {
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
}

function getRisk(predictions) {
  const electricalObjects = predictions.filter(p => electricalKeywords.includes(p.class));
  if (electricalObjects.length === 0) return { risk: 10, maxConfidence: 0, items: [] };

  const maxConfidence = Math.max(...electricalObjects.map(p => p.score));
  const risk = Math.min(100, Math.round((maxConfidence * 75) + (electricalObjects.length * 8)));
  return { risk, maxConfidence, items: electricalObjects };
}

function drawPredictions(predictions) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 3;
  ctx.font = '18px Arial';

  predictions.forEach(prediction => {
    const [x, y, width, height] = prediction.bbox;
    const isElectrical = electricalKeywords.includes(prediction.class);

    ctx.strokeStyle = isElectrical ? '#ef4444' : '#38bdf8';
    ctx.fillStyle = isElectrical ? '#ef4444' : '#38bdf8';
    ctx.strokeRect(x, y, width, height);

    const label = `${prediction.class} ${Math.round(prediction.score * 100)}%`;
    ctx.fillRect(x, y > 24 ? y - 24 : y, ctx.measureText(label).width + 12, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 6, y > 24 ? y - 7 : y + 17);
  });
}

function updateDashboard(predictions) {
  const data = getRisk(predictions);
  riskFill.style.width = `${data.risk}%`;
  riskLabel.textContent = `Risk: ${data.risk}%`;
  objectCount.textContent = predictions.length;
  confidenceScore.textContent = `${Math.round(data.maxConfidence * 100)}%`;

  warningPanel.classList.remove('danger', 'safe');

  if (data.items.length > 0) {
    const names = data.items.map(item => item.class).join(', ');
    warningPanel.classList.add('danger');
    warningTitle.textContent = '⚠️ Possible Electrical Source Detected';
    warningText.textContent = `Detected: ${names}. Keep safe distance and check carefully.`;
    addHistory(names, data.risk);
  } else {
    warningPanel.classList.add('safe');
    warningTitle.textContent = '✅ No Electrical Object Detected';
    warningText.textContent = 'Camera is scanning. No possible electrical source found now.';
  }
}

function addHistory(name, risk) {
  const item = `${new Date().toLocaleTimeString()} - ${name} - Risk ${risk}%`;
  if (history[0] !== item) history.unshift(item);
  history = history.slice(0, 6);
  historyList.innerHTML = history.map(h => `<li>${h}</li>`).join('');
}

async function detectLoop() {
  if (!scanning) return;
  resizeCanvas();
  const predictions = await model.detect(video);
  drawPredictions(predictions);
  updateDashboard(predictions);
  requestAnimationFrame(detectLoop);
}

async function startApp() {
  try {
    startBtn.disabled = true;
    startBtn.textContent = 'Loading AI...';
    setStatus(false, 'Loading TensorFlow model...');

    model = await cocoSsd.load();

    setStatus(false, 'Opening camera...');
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false
    });

    video.srcObject = stream;
    await video.play();

    scanning = true;
    setStatus(true, 'Scanning live camera');
    startBtn.textContent = 'Scanning...';
    detectLoop();
  } catch (error) {
    console.error(error);
    startBtn.disabled = false;
    startBtn.textContent = 'Start Scan';
    setStatus(false, 'Camera/model error');
    warningTitle.textContent = 'Camera Permission Needed';
    warningText.textContent = 'Allow camera permission and open this project using HTTPS or localhost.';
  }
}

startBtn.addEventListener('click', startApp);
