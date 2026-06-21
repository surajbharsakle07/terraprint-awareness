/**
 * @file script.js
 * @description Frontend logic, 3D visualization, decision simulation, and profile synchronization.
 * Uses vanilla JS, Three.js, and Google Charts.
 */

// Global State Object
const state = {
  diet: 150,
  commute: 250,
  utilities: 200,
  totalScore: 600,
  climateState: 'warning', // healthy (0-400), warning (400-800), critical (800+)
  sessionId: '',
  globalMitigated: 0,
  leaderboard: []
};

// State Style Constants
const STATE_STYLES = {
  healthy: {
    color: '#10b981', // Mint Green
    colorRgb: '16, 185, 129',
    glow: 'rgba(16, 185, 129, 0.25)',
    hex: 0x10b981,
    amplitude: 0.15,
    frequency: 0.5,
    speed: 0.3,
    particleSpeed: 0.02,
    badgeClass: 'healthy',
    badgeText: 'Healthy State'
  },
  warning: {
    color: '#f59e0b', // Amber
    colorRgb: '245, 158, 11',
    glow: 'rgba(245, 158, 11, 0.25)',
    hex: 0xf59e0b,
    amplitude: 0.35,
    frequency: 0.8,
    speed: 0.7,
    particleSpeed: 0.05,
    badgeClass: 'warning',
    badgeText: 'Warning State'
  },
  critical: {
    color: '#ef4444', // Crimson Red
    colorRgb: '239, 68, 68',
    glow: 'rgba(239, 68, 68, 0.25)',
    hex: 0xef4444,
    amplitude: 0.6,
    frequency: 1.2,
    speed: 1.5,
    particleSpeed: 0.12,
    badgeClass: 'critical',
    badgeText: 'Critical State'
  }
};

// Nudge Database Choices
const NUDGE_CHOICES = {
  meal: {
    beef: {
      name: 'Beef Burger & Fries',
      co2: 6.5,
      nudge: 'Choosing a Beef Burger produces roughly 3.25x the carbon footprint of a Veggie Patty (~6.5kg vs ~2kg CO₂).',
      alternative: 'Vegetarian Curry or Vegan Salad (reduces diet emissions by up to 90%).'
    },
    pork: {
      name: 'Pork Chop with Potatoes',
      co2: 4.2,
      nudge: 'Pork produces ~4.2kg CO₂. Swapping to poultry or plant protein cuts dinner emissions by 40% to 80%.',
      alternative: 'Chicken Breast or Vegetarian options.'
    },
    chicken: {
      name: 'Chicken Breast & Rice',
      co2: 2.5,
      nudge: 'Chicken has ~2.5kg CO₂ footprint. While cleaner than red meat, plant protein halves this impact further.',
      alternative: 'Vegetarian Curry or Vegan Salad.'
    },
    veg: {
      name: 'Vegetarian Curry & Naan',
      co2: 1.8,
      nudge: 'Vegetarian Curry produces ~1.8kg CO₂. You save 72% compared to ordering a standard beef burger!',
      alternative: 'Vegan Salad for absolute minimum footprint.'
    },
    vegan: {
      name: 'Vegan Avocado Salad',
      co2: 0.6,
      nudge: 'Vegan Salad produces only ~0.6kg CO₂. You have unlocked the ecological gold standard of dining!',
      alternative: 'This is the ideal option!'
    }
  },
  commute: {
    suv: {
      name: 'Solo Drive (Large Petrol SUV)',
      co2: 12.5,
      nudge: 'A petrol SUV produces ~12.5kg CO₂ per trip. Public rail reduces this impact by over 90% (~1.2kg).',
      alternative: 'Public Train / Metro or Carpooling.'
    },
    hybrid: {
      name: 'Hybrid Carpool / Rideshare',
      co2: 4.0,
      nudge: 'Hybrid Carpool emits ~4.0kg CO₂. Splitting mileage is great, but transit or active transport is cleaner.',
      alternative: 'Public Train or Electric Scooter.'
    },
    train: {
      name: 'Public Train / Metro',
      co2: 1.2,
      nudge: 'Rail transit produces ~1.2kg CO₂. High-capacity transit is 10 times cleaner than solo SUV driving.',
      alternative: 'Walking or Bicycle for 100% emission-free travel.'
    },
    scooter: {
      name: 'Electric Scooter',
      co2: 0.3,
      nudge: 'Electric Scooters produce only ~0.3kg CO₂. Excellent micro-mobility solution for urban commutes.',
      alternative: 'Walking/Biking for zero footprint.'
    },
    walk: {
      name: 'Walking or Bicycle',
      co2: 0.0,
      nudge: 'Walking or biking emits 0.0kg CO₂. Zero impact on the environment, promoting personal health!',
      alternative: 'This is the ideal option!'
    }
  },
  utility: {
    'high-hvac': {
      name: 'High Heating & AC (Constant 20°C)',
      co2: 15.0,
      nudge: 'Constant high HVAC loads emit ~15.0kg CO₂/day. Smart scheduling reduces electricity demand by 30%+.',
      alternative: 'Smart Thermostat scheduling.'
    },
    'std-grid': {
      name: 'Standard Grid Mix (Moderate Settings)',
      co2: 8.5,
      nudge: 'Standard grid usage emits ~8.5kg CO₂/day. Transitioning to smart-thermo eco-modes cuts usage to ~5.0kg.',
      alternative: 'Smart Thermostat or Solar panels.'
    },
    'smart-thermo': {
      name: 'Smart Thermostat (Scheduled Eco Modes)',
      co2: 5.0,
      nudge: 'Smart thermostats limit heating waste to ~5.0kg CO₂/day. A solid step toward household sustainability!',
      alternative: 'LED Lighting & Solar Net-Metering.'
    },
    'solar-led': {
      name: 'LED Lighting & Solar Net-Metering',
      co2: 1.5,
      nudge: 'LEDs and Solar panels slash net emissions to ~1.5kg CO₂/day by generating clean power back to the grid.',
      alternative: 'Zero-Waste & Energy-Sparing Routine.'
    },
    'zero-waste': {
      name: 'Zero-Waste & Energy-Sparing Routine',
      co2: 0.2,
      nudge: 'Sparing routines emit only ~0.2kg CO₂/day. You are leading the charge in clean-energy household habits!',
      alternative: 'This is the ideal option!'
    }
  }
};

// --- SIMPLEX NOISE ALGORITHM FOR VERTEX DISPLACEMENT ---
// Standard 3D Simplex Noise generator class
class SimplexNoise {
  constructor() {
    this.grad3 = [
      [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
      [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
      [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
    ];
    this.p = new Uint8Array(256);
    // Fill with random bytes
    for (let i = 0; i < 256; i++) {
      this.p[i] = Math.floor(Math.random() * 256);
    }
    this.perm = new Uint8Array(512);
    this.permMod12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = this.p[i & 255];
      this.permMod12[i] = (this.perm[i] % 12);
    }
  }

  /**
   * Generates a 3D simplex noise value between -1.0 and 1.0
   * @param {number} xin - X input coordinate
   * @param {number} yin - Y input coordinate
   * @param {number} zin - Z input coordinate
   * @returns {number} Noise output
   */
  noise3D(xin, yin, zin) {
    let n0, n1, n2, n3;
    const F3 = 1.0 / 3.0;
    const G3 = 1.0 / 6.0;
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const X0 = i - t;
    const Y0 = j - t;
    const Z0 = k - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;
    const z0 = zin - Z0;

    let i1, j1, k1;
    let i2, j2, k2;

    if (x0 >= y0) {
      if (y0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
      } else if (x0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
      } else {
        i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
      }
    } else {
      if (y0 < z0) {
        i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
      } else if (x0 < z0) {
        i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
      } else {
        i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
      }
    }

    const x1 = x0 - i1 + G3;
    const y1 = y0 - j1 + G3;
    const z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2.0 * G3;
    const y2 = y0 - j2 + 2.0 * G3;
    const z2 = z0 - k2 + 2.0 * G3;
    const x3 = x0 - 1.0 + 3.0 * G3;
    const y3 = y0 - 1.0 + 3.0 * G3;
    const z3 = z0 - 1.0 + 3.0 * G3;

    const ii = i & 255;
    const jj = j & 255;
    const kk = k & 255;

    const gi0 = this.permMod12[ii + this.perm[jj + this.perm[kk]]];
    const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1 + this.perm[kk + k1]]];
    const gi2 = this.permMod12[ii + i2 + this.perm[jj + j2 + this.perm[kk + k2]]];
    const gi3 = this.permMod12[ii + 1 + this.perm[jj + 1 + this.perm[kk + 1]]];

    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 < 0) n0 = 0.0;
    else {
      t0 *= t0;
      n0 = t0 * t0 * (this.grad3[gi0][0] * x0 + this.grad3[gi0][1] * y0 + this.grad3[gi0][2] * z0);
    }

    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 < 0) n1 = 0.0;
    else {
      t1 *= t1;
      n1 = t1 * t1 * (this.grad3[gi1][0] * x1 + this.grad3[gi1][1] * y1 + this.grad3[gi1][2] * z1);
    }

    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 < 0) n2 = 0.0;
    else {
      t2 *= t2;
      n2 = t2 * t2 * (this.grad3[gi2][0] * x2 + this.grad3[gi2][1] * y2 + this.grad3[gi2][2] * z2);
    }

    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 < 0) n3 = 0.0;
    else {
      t3 *= t3;
      n3 = t3 * t3 * (this.grad3[gi3][0] * x3 + this.grad3[gi3][1] * y3 + this.grad3[gi3][2] * z3);
    }

    return 32.0 * (n0 + n1 + n2 + n3);
  }
}

// Instantiate Simplex Noise
const simplex = new SimplexNoise();

// --- DEBOUNCE HELPER ---
/**
 * Limits call rate of a function.
 * @param {Function} func - Function to execute
 * @param {number} wait - Wait duration in ms
 * @returns {Function} Debounced function
 */
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// --- SECURE TEXT SANITIZATION ---
/**
 * Sanitizes user input to prevent basic XSS scripts.
 * @param {string} rawString - Raw input
 * @returns {string} Sanitized output
 */
function sanitize(rawString) {
  if (!rawString) return '';
  return rawString
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

// --- SESSION STORAGE INITIALIZATION ---
/**
 * Resolves or initializes unique UUID session token.
 */
function initSession() {
  let sessionId = sessionStorage.getItem('terraprint_session_id');
  if (!sessionId) {
    if (typeof crypto.randomUUID === 'function') {
      sessionId = crypto.randomUUID();
    } else {
      sessionId = 'xxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    }
    sessionStorage.setItem('terraprint_session_id', sessionId);
  }
  state.sessionId = sessionId;
  document.getElementById('session-token-display').textContent = sessionId;
}

// --- THREE.JS ENVIRONMENT SETUP ---
let scene, camera, renderer, clock;
let particlesGeometry, particlesMaterial, particlesMesh;
let meshGroup, solidMesh, wireMesh;
const originalWirePositions = [];

// FPS Limit Throttling variables
const fpsLimit = 35;
const interval = 1000 / fpsLimit;
let lastUpdateTime = 0;

// Parallax tracking variables
let targetRotX = 0, targetRotY = 0;
let rotX = 0, rotY = 0;
let targetPosX = 0, targetPosY = 0;
let posX = 0, posY = 0;

/**
 * Initializes Three.js transparent background canvas
 */
function initThree() {
  const canvas = document.getElementById('three-canvas');
  scene = new THREE.Scene();
  clock = new THREE.Clock();

  // Camera settings
  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.z = 12;

  // Renderer setup
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Lights
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(5, 10, 7);
  scene.add(dirLight);

  // Group for central Earth meshes
  meshGroup = new THREE.Group();
  scene.add(meshGroup);

  // Central Solid Mesh (Eco sphere core)
  const solidGeo = new THREE.IcosahedronGeometry(1.6, 2);
  const solidMat = new THREE.MeshStandardMaterial({
    color: 0x051810,
    roughness: 0.8,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8
  });
  solidMesh = new THREE.Mesh(solidGeo, solidMat);
  meshGroup.add(solidMesh);

  // Central Wireframe Mesh (Displaced by simplex noise)
  const wireGeo = new THREE.IcosahedronGeometry(2.0, 4);
  
  // Store original positions of wireframe vertices
  const posAttr = wireGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    originalWirePositions.push(new THREE.Vector3(
      posAttr.getX(i),
      posAttr.getY(i),
      posAttr.getZ(i)
    ));
  }

  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: STATE_STYLES[state.climateState].hex,
    emissiveIntensity: 0.8,
    wireframe: true,
    transparent: true,
    opacity: 0.7
  });
  wireMesh = new THREE.Mesh(wireGeo, wireMat);
  meshGroup.add(wireMesh);

  // 600 Environmental Floating Particles
  const particleCount = 600;
  particlesGeometry = new THREE.BufferGeometry();
  const particlePositions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount * 3; i += 3) {
    // Random positions dispersed in space
    particlePositions[i] = (Math.random() - 0.5) * 16;     // X
    particlePositions[i + 1] = (Math.random() - 0.5) * 20; // Y
    particlePositions[i + 2] = (Math.random() - 0.5) * 10; // Z
  }

  particlesGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  particlesMaterial = new THREE.PointsMaterial({
    color: STATE_STYLES[state.climateState].hex,
    size: 0.08,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending
  });

  particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
  scene.add(particlesMesh);

  // Mouse move listener for parallax
  window.addEventListener('mousemove', handleMouseMove);

  // Resize listener
  window.addEventListener('resize', handleWindowResize);

  // Start animation loop
  animate();
}

/**
 * Capture mouse moves to feed target parallax values
 * @param {MouseEvent} event - Mouse event
 */
function handleMouseMove(event) {
  const nx = (event.clientX / window.innerWidth) * 2 - 1;
  const ny = -(event.clientY / window.innerHeight) * 2 + 1;

  targetRotX = ny * 0.25;
  targetRotY = nx * 0.25;
  targetPosX = nx * 1.2;
  targetPosY = ny * 1.2;
}

/**
 * Handle window resizing to adjust canvas aspect ratio
 */
function handleWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
}


/**
 * Three.js rendering animation loop with 35 FPS throttling cap
 * @param {number} timestamp - RequestAnimationFrame DOMHighResTimeStamp
 */
function animate(timestamp) {
  requestAnimationFrame(animate);

  if (!lastUpdateTime) lastUpdateTime = timestamp;
  const elapsed = timestamp - lastUpdateTime;

  if (elapsed >= interval) {
    const time = clock.getElapsedTime();
    const currentParams = STATE_STYLES[state.climateState];

    // Rotate meshes slowly
    meshGroup.rotation.y += 0.005;

    // Apply Simplex Noise Vertex Displacement to wireMesh
    const posAttr = wireMesh.geometry.attributes.position;
    const amp = currentParams.amplitude;
    const freq = currentParams.frequency;
    const speed = currentParams.speed;

    for (let i = 0; i < posAttr.count; i++) {
      const orig = originalWirePositions[i];
      // Project outwards using normal vector
      const normal = orig.clone().normalize();
      const n = simplex.noise3D(
        orig.x * freq + time * speed,
        orig.y * freq + time * speed,
        orig.z * freq + time * speed
      );
      const displacement = n * amp;
      
      // Scale mesh base radius gently based on state
      const baseRadius = state.climateState === 'healthy' ? 2.0 : (state.climateState === 'warning' ? 2.2 : 2.4);
      
      const newPos = normal.multiplyScalar(baseRadius + displacement);
      posAttr.setXYZ(i, newPos.x, newPos.y, newPos.z);
    }
    posAttr.needsUpdate = true;
    wireMesh.geometry.computeVertexNormals();

    // Organic pulsing mesh scale
    const pulseFactor = 1.0 + Math.sin(time * 2) * 0.03;
    meshGroup.scale.set(pulseFactor, pulseFactor, pulseFactor);

    // Floating particles drift upwards
    const positions = particlesGeometry.attributes.position.array;
    const len = positions.length;
    const pSpeed = currentParams.particleSpeed;

    for (let i = 1; i < len; i += 3) {
      positions[i] += pSpeed; // increment Y coordinate
      // Reset if it goes out of upper boundary
      if (positions[i] > 10) {
        positions[i] = -10;
        positions[i - 1] = (Math.random() - 0.5) * 16; // randomize X
        positions[i + 1] = (Math.random() - 0.5) * 10; // randomize Z
      }
    }
    particlesGeometry.attributes.position.needsUpdate = true;

    // Smoothly damp (lerp) parallax drift parameters
    rotX += (targetRotX - rotX) * 0.05;
    rotY += (targetRotY - rotY) * 0.05;
    posX += (targetPosX - posX) * 0.05;
    posY += (targetPosY - posY) * 0.05;

    // Apply parallax displacement away from cursor location
    meshGroup.position.x = -posX * 1.2;
    meshGroup.position.y = -posY * 1.2;
    meshGroup.rotation.x = -rotX;
    meshGroup.rotation.y = meshGroup.rotation.y + (targetRotY * 0.005); // combine spinning and drift

    particlesMesh.position.x = -posX * 0.6;
    particlesMesh.position.y = -posY * 0.6;

    renderer.render(scene, camera);

    // Adjust lastUpdateTime accounting for fractional frames
    lastUpdateTime = timestamp - (elapsed % interval);
  }
}


/**
 * Updates Three.js parameters instantly when carbon score changes state
 */
function updateThreeEnvironment() {
  if (!wireMesh || !particlesMaterial) return;
  const currentParams = STATE_STYLES[state.climateState];

  // Update wireframe emissive color
  wireMesh.material.emissive.setHex(currentParams.hex);

  // Update particles color
  particlesMaterial.color.setHex(currentParams.hex);
}

// --- GOOGLE CHARTS IMPLEMENTATION ---
let donutChart = null;
let barChart = null;

/**
 * Initial load callback for Google Charts
 */
function initCharts() {
  google.charts.load('current', { 'packages': ['corechart'] });
  google.charts.setOnLoadCallback(drawAllCharts);
}

/**
 * Redraws all dashboard Google charts
 */
function drawAllCharts() {
  drawDonutChart();
  drawBarChart();
}

/**
 * Render Donut Chart (Category carbon breakdown)
 */
function drawDonutChart() {
  const container = document.getElementById('donut-chart-container');
  if (!container) return;

  const data = google.visualization.arrayToDataTable([
    ['Category', 'CO₂ (kg)'],
    ['Diet', state.diet],
    ['Commute', state.commute],
    ['Utilities', state.utilities]
  ]);

  const currentParams = STATE_STYLES[state.climateState];

  const options = {
    backgroundColor: 'transparent',
    pieHole: 0.5,
    colors: [currentParams.color, '#38bdf8', '#818cf8'],
    legend: {
      position: 'right',
      textStyle: { color: '#cbd5e1', fontSize: 12, fontFamily: 'Inter' }
    },
    chartArea: { width: '90%', height: '80%' },
    pieSliceBorderColor: 'transparent',
    pieSliceText: 'none',
    tooltip: { textStyle: { fontFamily: 'Inter' } }
  };

  if (!donutChart) {
    donutChart = new google.visualization.PieChart(container);
  }
  donutChart.draw(data, options);
}

/**
 * Render Bar Chart (Comparing user vs national benchmark average)
 */
function drawBarChart() {
  const container = document.getElementById('bar-chart-container');
  if (!container) return;

  const currentParams = STATE_STYLES[state.climateState];

  const data = google.visualization.arrayToDataTable([
    ['Assessment', 'Monthly CO₂ (kg)', { role: 'style' }],
    ['Your Footprint', state.totalScore, currentParams.color],
    ['National Benchmark', 450, '#94a3b8']
  ]);

  const options = {
    backgroundColor: 'transparent',
    legend: { position: 'none' },
    chartArea: { width: '75%', height: '80%' },
    hAxis: {
      textStyle: { color: '#94a3b8', fontFamily: 'Inter', fontSize: 11 },
      gridlines: { color: 'rgba(255,255,255,0.06)' },
      baselineColor: 'rgba(255,255,255,0.1)'
    },
    vAxis: {
      textStyle: { color: '#94a3b8', fontFamily: 'Inter', fontSize: 11 }
    },
    tooltip: { textStyle: { fontFamily: 'Inter' } }
  };

  if (!barChart) {
    barChart = new google.visualization.BarChart(container);
  }
  barChart.draw(data, options);
}

// --- DECISION NUDGE ENGINE LOGIC ---
/**
 * Triggers card content update with scale-and-fade transition classes
 */
function updateNudges() {
  const mealVal = document.getElementById('select-meal').value;
  const commuteVal = document.getElementById('select-commute').value;
  const utilityVal = document.getElementById('select-utility').value;

  const container = document.getElementById('nudge-cards-container');
  if (!container) return;

  const dataNodes = [
    { type: 'Meal Selection', info: NUDGE_CHOICES.meal[mealVal] },
    { type: 'Transportation Choice', info: NUDGE_CHOICES.commute[commuteVal] },
    { type: 'Household Habit', info: NUDGE_CHOICES.utility[utilityVal] }
  ];

  while (container.firstChild) container.removeChild(container.firstChild);

  dataNodes.forEach(node => {
    const card = document.createElement('div');
    card.className = 'nudge-card pulse-update';

    const isIdeal = node.info.co2 === 0 || (node.type === 'Meal Selection' && node.info.co2 <= 0.6) || (node.type === 'Household Habit' && node.info.co2 <= 0.2);

    const cat = document.createElement('span');
    cat.className = 'nudge-category';
    cat.textContent = node.type;

    const p = document.createElement('p');
    p.className = 'nudge-text';
    p.textContent = sanitize(node.info.nudge);

    const idealWrap = document.createElement('div');
    idealWrap.className = 'nudge-ideal';

    const idealTag = document.createElement('span');
    idealTag.className = 'ideal-tag';
    idealTag.textContent = isIdeal ? 'Optimal Option' : 'Ideal Alternative';

    const idealText = document.createElement('span');
    idealText.textContent = isIdeal ? 'Keep it up!' : sanitize(node.info.alternative);

    idealWrap.appendChild(idealTag);
    idealWrap.appendChild(idealText);

    card.appendChild(cat);
    card.appendChild(p);
    card.appendChild(idealWrap);

    container.appendChild(card);
  });
}


// --- STATE MANAGEMENT & CALCULATIONS ---
/**
 * Recalculates total score, determines climate state, updates theme & typography
 */
function updateState() {
  state.totalScore = state.diet + state.commute + state.utilities;
  document.getElementById('total-score').textContent = state.totalScore;

  // Determine state threshold
  let newState = 'healthy';
  if (state.totalScore > 400 && state.totalScore <= 800) {
    newState = 'warning';
  } else if (state.totalScore > 800) {
    newState = 'critical';
  }

  // Update layout styles if state changes
  if (state.climateState !== newState) {
    state.climateState = newState;
    updateVideoBackground();
    updateThreeEnvironment();
  }

  // Update dynamic CSS variables
  const currentParams = STATE_STYLES[state.climateState];
  document.documentElement.style.setProperty('--state-color', currentParams.color);
  document.documentElement.style.setProperty('--state-color-rgb', currentParams.colorRgb);
  document.documentElement.style.setProperty('--state-glow', currentParams.glow);

  // Update slider displays
  document.getElementById('val-diet').textContent = state.diet;
  document.getElementById('val-commute').textContent = state.commute;
  document.getElementById('val-utilities').textContent = state.utilities;

  // Update Score Card badge text
  const badgeElement = document.getElementById('climate-state-indicator');
  const textElement = document.getElementById('climate-state-text');
  badgeElement.className = `state-badge ${currentParams.badgeClass}`;
  textElement.textContent = currentParams.badgeText;

  // Redraw charts
  if (typeof google !== 'undefined' && google.visualization) {
    drawAllCharts();
  }

  // Update grade & gamification progress
  updateRatingGrade();
  updateGamification();
  updateTerraAssistant();
}

/**
 * Rules-based AI assistant engine that audits slider metrics in real-time
 * and pushes context-aware lifestyle intervention recommendations.
 */
function updateTerraAssistant() {
  const terraText = document.getElementById('terra-message');
  if (!terraText) return;

  let recommendation = '';

  if (state.commute > 300) {
    recommendation = `I noticed your transit footprint is high (${state.commute} kg CO₂). Swapping 2 driving days for public transit will reduce your score by 14% and save $45/mo.`;
  } else if (state.diet > 180) {
    recommendation = `Your diet emissions are elevated (${state.diet} kg CO₂). Substituting red meat with plant-based options even 3 days a week will lower your footprint by 35%.`;
  } else if (state.utilities > 250) {
    recommendation = `Your utility consumption is at ${state.utilities} kg CO₂. Installing a smart thermostat and replacing incandescent bulbs with LEDs will cut heating/cooling waste by 25% and save $30/mo.`;
  } else {
    recommendation = `Hello! I am Terra. Your metrics are looking excellent! Keep minimizing single-passenger car travel and animal product intake to preserve our living canopy.`;
  }

  const safeRecommendation = sanitize(recommendation);

  if (terraText.textContent !== safeRecommendation) {
    terraText.style.opacity = '0';
    setTimeout(() => {
      terraText.textContent = safeRecommendation;
      terraText.style.opacity = '1';
    }, 150);
  }
}


/**
 * Calculates letter grade rating based on aggregate footprint score
 */
function updateRatingGrade() {
  const display = document.getElementById('grade-display');
  if (!display) return;

  const score = state.totalScore;
  let grade = 'F';

  if (score <= 150) grade = 'A+';
  else if (score <= 300) grade = 'A';
  else if (score <= 450) grade = 'B';
  else if (score <= 600) grade = 'C';
  else if (score <= 750) grade = 'D';
  else if (score <= 900) grade = 'E';

  display.textContent = grade;
  
  // Grade font size adjustment
  display.style.fontSize = grade.length > 1 ? '4.2rem' : '5rem';
}

/**
 * Cycles opacity active class on bg videos based on current climate state
 */
function updateVideoBackground() {
  const healthyVid = document.getElementById('video-healthy');
  const warningVid = document.getElementById('video-warning');
  const criticalVid = document.getElementById('video-critical');

  if (!healthyVid || !warningVid || !criticalVid) return;

  healthyVid.classList.remove('active');
  warningVid.classList.remove('active');
  criticalVid.classList.remove('active');

  if (state.climateState === 'healthy') {
    healthyVid.classList.add('active');
  } else if (state.climateState === 'warning') {
    warningVid.classList.add('active');
  } else if (state.climateState === 'critical') {
    criticalVid.classList.add('active');
  }
}

/**
 * Tracks gamification levels and badges threshold mapping
 */
function updateGamification() {
  const progressFill = document.getElementById('tier-progress');
  const tierText = document.getElementById('current-tier-text');
  if (!progressFill || !tierText) return;

  // Tiers and bounds
  let tier = 'Dormant Seedling';
  if (state.totalScore <= 250) {
    tier = 'Forest Guardian';
  } else if (state.totalScore <= 550) {
    tier = 'Eco Warrior';
  } else if (state.totalScore <= 850) {
    tier = 'Carbon Reducer';
  }
  tierText.textContent = tier;

  // Percentage logic: 0% at 1200 carbon, 100% at 0 carbon
  const pct = Math.max(0, Math.min(100, ((1200 - state.totalScore) / 1200) * 100));
  progressFill.style.width = `${pct}%`;

  // Badge thresholds
  const badgeDiet = document.getElementById('badge-low-diet');
  const badgeCommute = document.getElementById('badge-eco-commute');
  const badgeSolar = document.getElementById('badge-solar-power');
  const badgeHero = document.getElementById('badge-earth-hero');

  if (state.diet <= 100) badgeDiet.classList.remove('locked');
  else badgeDiet.classList.add('locked');

  if (state.commute <= 150) badgeCommute.classList.remove('locked');
  else badgeCommute.classList.add('locked');

  if (state.utilities <= 120) badgeSolar.classList.remove('locked');
  else badgeSolar.classList.add('locked');

  if (state.totalScore <= 350) badgeHero.classList.remove('locked');
  else badgeHero.classList.add('locked');
}

// --- PROFILE STORAGE SYNC API CALLS ---
/**
 * Pull and populate current leaderboard details from server database
 */
async function fetchLeaderboard() {
  try {
    const response = await fetch('/api/leaderboard');
    if (!response.ok) throw new Error('Failed to load leaderboard database');

    const data = await response.json();
    state.globalMitigated = data.globalMitigated;
    state.leaderboard = data.leaderboard;

    // Update global ticker
    document.getElementById('ticker-value').textContent = state.globalMitigated.toLocaleString();

    // Render leaderboard table rows
    const tbody = document.getElementById('leaderboard-body');
    if (!tbody) return;

    if (state.leaderboard.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="table-loading">No profile logs captured yet. Be the first!</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    state.leaderboard.forEach(record => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${record.rank}</strong></td>
        <td>${sanitize(record.username)}</td>
        <td>${record.totalScore} kg</td>
        <td><span class="state-badge ${record.ecoLevel === 'Forest Guardian' ? 'healthy' : (record.ecoLevel === 'Eco Warrior' ? 'warning' : 'critical')}" style="padding: 2px 10px; font-size: 0.75rem;">${sanitize(record.ecoLevel)}</span></td>
        <td>${record.badgesCount} / 4</td>
      `;
      tbody.appendChild(row);
    });
  } catch {
    const tbody = document.getElementById('leaderboard-body');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="5" class="table-loading" style="color:#ef4444;">Could not pull leaderboard data.</td></tr>';
    }
  }
}


/**
 * Serializes current profile state and persists to database JSON storage
 */
async function saveProfile() {
  const msgEl = document.getElementById('profile-message');
  msgEl.className = 'status-message';
  msgEl.textContent = 'Synchronizing snapshot...';

  // Extract unlocked badges list
  const badges = [];
  if (state.diet <= 100) badges.push('green-diner');
  if (state.commute <= 150) badges.push('transit-champion');
  if (state.utilities <= 120) badges.push('solar-vanguard');
  if (state.totalScore <= 350) badges.push('earth-hero');

  const tierText = document.getElementById('current-tier-text').textContent;

  const payload = {
    sessionId: state.sessionId,
    breakdown: {
      diet: state.diet,
      commute: state.commute,
      utilities: state.utilities
    },
    totalScore: state.totalScore,
    ecoLevel: tierText,
    badges
  };

  try {
    const response = await fetch('/api/save-profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error('API save operation failed');

    const data = await response.json();
    msgEl.className = 'status-message success';
    msgEl.textContent = 'Profile snapshot saved successfully!';
    
    // Refresh database details
    fetchLeaderboard();
  } catch {
    msgEl.className = 'status-message error';
    msgEl.textContent = 'Failed to persist profile data to cloud.';
  }
}


/**
 * Load historic user profile from server database using sessionId token
 */
async function loadProfile() {
  const inputEl = document.getElementById('input-session-token');
  const token = sanitize(inputEl.value.trim());
  const msgEl = document.getElementById('profile-message');

  msgEl.className = 'status-message';

  if (!token) {
    msgEl.className = 'status-message error';
    msgEl.textContent = 'Please enter a valid session token UUID.';
    return;
  }

  msgEl.textContent = 'Loading historical data...';

  try {
    const response = await fetch(`/api/load-profile/${token}`);
    if (response.status === 404) {
      msgEl.className = 'status-message error';
      msgEl.textContent = 'Profile token not found in records database.';
      return;
    }
    if (!response.ok) throw new Error('Failed to resolve profile record');

    const data = await response.json();
    const profile = data.profile;

    // Apply loaded state
    state.sessionId = profile.sessionId;
    state.diet = profile.breakdown.diet;
    state.commute = profile.breakdown.commute;
    state.utilities = profile.breakdown.utilities;

    sessionStorage.setItem('terraprint_session_id', profile.sessionId);
    document.getElementById('session-token-display').textContent = profile.sessionId;

    // Sync input sliders value and text
    document.getElementById('slider-diet').value = state.diet;
    document.getElementById('slider-commute').value = state.commute;
    document.getElementById('slider-utilities').value = state.utilities;

    // Re-trigger update
    updateState();

    msgEl.className = 'status-message success';
    msgEl.textContent = 'Profile successfully restored!';
    inputEl.value = ''; // clear

    // Refresh leaderboard
    fetchLeaderboard();
  } catch {
    msgEl.className = 'status-message error';
    msgEl.textContent = 'System error occurred while retrieving profile.';
  }
}


/**
 * Copy session token UUID to clipboard
 */
function copySessionToken() {
  const token = document.getElementById('session-token-display').textContent;
  const msgEl = document.getElementById('profile-message');
  
  navigator.clipboard.writeText(token).then(() => {
    msgEl.className = 'status-message success';
    msgEl.textContent = 'Session Token copied to clipboard!';
    setTimeout(() => {
      if (msgEl.textContent === 'Session Token copied to clipboard!') {
        msgEl.textContent = '';
      }
    }, 2500);
  }).catch(() => {});
}


// --- DOM READY EVENTS BINDING ---
document.addEventListener('DOMContentLoaded', () => {
  // Initialize unique session details
  initSession();

  // Initialize ThreeJS Background Canvas
  initThree();

  // Initialize Google Charts Layout
  initCharts();

  // Inputs Debounced event listeners
  const sliderDiet = document.getElementById('slider-diet');
  const sliderCommute = document.getElementById('slider-commute');
  const sliderUtilities = document.getElementById('slider-utilities');

  const debouncedStateUpdate = debounce(updateState, 300);

  // Instantly reflect text value, but debounce heavy ThreeJS/Charts operations
  sliderDiet.addEventListener('input', (e) => {
    state.diet = parseInt(e.target.value);
    document.getElementById('val-diet').textContent = state.diet;
    debouncedStateUpdate();
  });

  sliderCommute.addEventListener('input', (e) => {
    state.commute = parseInt(e.target.value);
    document.getElementById('val-commute').textContent = state.commute;
    debouncedStateUpdate();
  });

  sliderUtilities.addEventListener('input', (e) => {
    state.utilities = parseInt(e.target.value);
    document.getElementById('val-utilities').textContent = state.utilities;
    debouncedStateUpdate();
  });

  // Decision Simulator dropdown events
  document.getElementById('select-meal').addEventListener('change', updateNudges);
  document.getElementById('select-commute').addEventListener('change', updateNudges);
  document.getElementById('select-utility').addEventListener('change', updateNudges);

  // Buttons Bindings
  document.getElementById('btn-save-profile').addEventListener('click', saveProfile);
  document.getElementById('btn-load-profile').addEventListener('click', loadProfile);
  document.getElementById('btn-copy-token').addEventListener('click', copySessionToken);

  // Trigger initial updates
  updateState();
  updateNudges();
  fetchLeaderboard();

  // Terra Assistant Minimize Toggle
  const terraWidget = document.getElementById('terra-assistant');
  const btnToggleTerra = document.getElementById('btn-toggle-terra');
  if (terraWidget && btnToggleTerra) {
    btnToggleTerra.addEventListener('click', () => {
      const isMinimized = terraWidget.classList.toggle('minimized');
      btnToggleTerra.innerHTML = isMinimized ? '&plus;' : '&minus;';
      btnToggleTerra.setAttribute('aria-label', isMinimized ? 'Expand AI Assistant' : 'Minimize AI Assistant');
    });
  }
});
