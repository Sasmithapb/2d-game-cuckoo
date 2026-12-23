/* ==========================================================================
   CUCKOO TACHOMETER — 2D Action-Puzzle Game Engine
   Pure HTML5 Canvas + Vanilla JavaScript + Web Audio API Synthesis
   ========================================================================== */

(() => {
  'use strict';

  // Safe roundRect fallback for older Chromium builds
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      this.beginPath();
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  // ------------------------------------------------------------------------
  // 1. LEVEL DEFINITIONS
  // ------------------------------------------------------------------------
  const LEVELS = [
    {
      id: 1,
      name: 'Clockwork Basics',
      subtitle: 'Two-Node Pendulum Regulation',
      duration: 30,
      redlineSpeed: 100,
      baseAccel: 8.2,
      surgeAmp: 3.8,
      surgeFreq: 0.55,
      couplingFactor: 0.36,
      pendulumFreq: 2.55,
      frictionEnabled: false,
      cuckooCount: 0,
      description:
        'Learn the two-node tachometer system. Switch between Flywheel 1 and 2, and strike the pendulum chime in the golden arc to keep both below redline.',
      tags: ['2 Coupled Flywheels', 'Pendulum Chime', 'Tutorial']
    },
    {
      id: 2,
      name: 'The Friction Chamber',
      subtitle: 'Thermal Brake & Zero-Friction Control',
      duration: 40,
      redlineSpeed: 100,
      baseAccel: 11.4,
      surgeAmp: 5.8,
      surgeFreq: 0.72,
      couplingFactor: 0.42,
      pendulumFreq: 2.8,
      frictionEnabled: true,
      cuckooCount: 0,
      description:
        'Toggle High Friction to damp surges and Zero Friction to cool the brake pads and earn 2x chime points.',
      tags: ['Friction Switch [F]', 'Brake Heat', 'Faster Surges']
    },
    {
      id: 3,
      name: 'Cuckoo Chaos',
      subtitle: 'Unsynchronized Mechanical Weights',
      duration: 45,
      redlineSpeed: 100,
      baseAccel: 10.8,
      surgeAmp: 5.5,
      surgeFreq: 0.85,
      couplingFactor: 0.46,
      pendulumFreq: 3.0,
      frictionEnabled: true,
      cuckooCount: 2,
      description:
        'Rogue cuckoo weights descend along chain tracks, blocking node escapements and tugging the drive gears. React fast and switch nodes!',
      tags: ['2 Cuckoo Weights', 'Obstacle Collisions', 'Friction + Chime']
    },
    {
      id: 4,
      name: 'The Grand Clock',
      subtitle: 'Midnight Convergence',
      duration: 60,
      redlineSpeed: 100,
      baseAccel: 11.4,
      surgeAmp: 6.4,
      surgeFreq: 0.98,
      couplingFactor: 0.52,
      pendulumFreq: 3.25,
      frictionEnabled: true,
      cuckooCount: 3,
      description:
        'All attic mechanisms awaken through four escalating chime phases. Master nodes, pendulum rhythm, friction heat, and three cuckoo weights.',
      tags: ['4 Escalating Phases', '3 Cuckoo Weights', 'Final Challenge']
    }
  ];

  // ------------------------------------------------------------------------
  // 2. PROCEDURAL WEB AUDIO ENGINE (No external audio assets needed)
  // ------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.lastTickSide = 0;
      this.lastRedlineBeep = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => { });
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    playTone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playChime(quality) {
      if (quality === 'PERFECT') {
        this.playTone(784, 0.55, 'triangle', 0.18, 0);
        this.playTone(1174.66, 0.45, 'sine', 0.12, 0.02);
        this.playTone(1568, 0.35, 'sine', 0.07, 0.04);
      } else if (quality === 'GOOD') {
        this.playTone(587.33, 0.35, 'triangle', 0.14, 0);
        this.playTone(880, 0.25, 'sine', 0.08, 0.02);
      } else if (quality === 'BLOCKED') {
        this.playTone(130, 0.18, 'sawtooth', 0.16, 0);
        this.playTone(92, 0.22, 'square', 0.12, 0.04);
      } else {
        // MISS rattle
        this.playTone(190, 0.2, 'sawtooth', 0.11, 0);
        this.playTone(155, 0.18, 'triangle', 0.1, 0.05);
      }
    }

    playTick(side) {
      if (!this.enabled || this.lastTickSide === side) return;
      this.lastTickSide = side;
      this.playTone(side > 0 ? 920 : 760, 0.035, 'square', 0.02, 0);
    }

    playNodeSwitch(nodeIndex) {
      this.playTone(nodeIndex === 0 ? 440 : 523.25, 0.09, 'triangle', 0.09, 0);
    }

    playUiClick() {
      this.playTone(620, 0.055, 'triangle', 0.06, 0);
    }

    playFrictionToggle(state) {
      if (state === 'HIGH') {
        this.playTone(220, 0.16, 'sawtooth', 0.09, 0);
        this.playTone(165, 0.2, 'triangle', 0.09, 0.04);
      } else {
        this.playTone(340, 0.14, 'sine', 0.09, 0);
        this.playTone(510, 0.18, 'sine', 0.08, 0.04);
      }
    }

    playCuckoo() {
      this.playTone(698.46, 0.11, 'sine', 0.09, 0);
      this.playTone(523.25, 0.16, 'sine', 0.09, 0.13);
    }

    playOverheat() {
      this.playTone(310, 0.25, 'sawtooth', 0.14, 0);
      this.playTone(210, 0.32, 'sawtooth', 0.12, 0.08);
    }

    playRedlineAlert(nowSec) {
      if (nowSec - this.lastRedlineBeep < 0.42) return;
      this.lastRedlineBeep = nowSec;
      this.playTone(880, 0.09, 'square', 0.065, 0);
    }

    playLevelComplete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.4, 'triangle', 0.13, i * 0.09);
      });
    }

    playGameOver() {
      [280, 230, 185, 130].forEach((f, i) => {
        this.playTone(f, 0.34, 'sawtooth', 0.12, i * 0.11);
      });
    }
  }

  const sound = new SoundEngine();

  // ------------------------------------------------------------------------
  // 3. PERSISTENT PROGRESS STORAGE
  // ------------------------------------------------------------------------
  const STORAGE_KEY = 'cuckoo_tachometer_save_v1';

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) { }
    return { bestScores: {}, bestStars: {}, completed: {} };
  }

  function saveLevelResult(levelId, levelScore, stars) {
    const data = loadProgress();
    data.completed[levelId] = true;
    data.bestScores[levelId] = Math.max(data.bestScores[levelId] || 0, Math.round(levelScore));
    data.bestStars[levelId] = Math.max(data.bestStars[levelId] || 0, stars);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) { }
  }

  // ------------------------------------------------------------------------
  // 4. GAME STATE & CORE MECHANICS VARIABLES
  // ------------------------------------------------------------------------
  const CANVAS_W = 1200;
  const CANVAS_H = 620;

  // Geometry constants for canvas interactive zones & rendering
  const NODE_POS = [
    { x: 285, y: 275, r: 106, escX: 285, escY: 180, escR: 48 },
    { x: 915, y: 275, r: 106, escX: 915, escY: 180, escR: 48 }
  ];
  const PENDULUM_PIVOT = { x: 600, y: 120, length: 325 };
  const CHIME_BTN_ZONE = { x: 600, y: 545, w: 230, h: 52 };
  const FRICTION_LEVER_ZONE = { x: 135, y: 515, r: 62 };

  // Explicitly tracked core game variables (as specified)
  let gameState = 'MENU'; // MENU | HOW_TO_PLAY | LEVEL_SELECT | PLAYING | PAUSED | LEVEL_COMPLETE | GAME_OVER | VICTORY
  let currentLevel = 1;
  let score = 0;
  let remainingTime = 30;
  let redlineSpeed = 100;
  let frictionState = 'STANDARD'; // STANDARD | HIGH | ZERO
  let frictionHeat = 0; // 0..100
  let overheatLockTimer = 0;

  let pendulumPhase = 0;
  let pendulumAngle = 0;
  let pendulumTrail = [];
  let pendulumTiming = 'ALIGNING'; // PERFECT | GOOD | MISS | BLOCKED | ALIGNING
  let chimeCooldown = 0;
  let lastChimeFeedback = { text: '', color: '#ffd97d', timer: 0 };

  let activeNode = 0; // 0 => Node 1, 1 => Node 2

  // Flywheel state objects + flywheelSpeed convenience mirror
  let flywheels = [
    { id: 1, speed: 28, angle: 0, surgeFlash: 0, peakSpeed: 28 },
    { id: 2, speed: 24, angle: 0, surgeFlash: 0, peakSpeed: 24 }
  ];
  let flywheelSpeed = [28, 24];

  // Moving cuckoo weight obstacles
  let cuckooWeights = [];
  let cuckooWeightPositions = [];

  // Visual particles, floating popups, screen shake, stats
  let particles = [];
  let floatingTexts = [];
  let backgroundGears = [];
  let dustMotes = [];
  let shakeTimer = 0;
  let shakeIntensity = 0;
  let levelElapsed = 0;
  let lastGrandPhase = 1;
  let perfectChimesCount = 0;
  let totalChimesCount = 0;
  let comboStreak = 0;
  let maxComboStreak = 0;
  let tutorialStep = 0;
  let hasSwitchedNode = false;
  let hasStruckChime = false;
  let hasToggledFriction = false;
  let redlineCause = '';
  let sessionScoreByLevel = {};

  // ------------------------------------------------------------------------
  // 5. DOM REFERENCES
  // ------------------------------------------------------------------------
  const screens = {
    MENU: document.getElementById('screen-menu'),
    HOW_TO_PLAY: document.getElementById('screen-howto'),
    LEVEL_SELECT: document.getElementById('screen-levels'),
    PLAYING: document.getElementById('screen-gameplay'),
    PAUSED: document.getElementById('screen-pause'),
    LEVEL_COMPLETE: document.getElementById('screen-complete'),
    GAME_OVER: document.getElementById('screen-gameover'),
    VICTORY: document.getElementById('screen-victory')
  };

  const bgCanvas = document.getElementById('bgCanvas');
  const bgCtx = bgCanvas.getContext('2d');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HUD elements
  const hudLevelTitle = document.getElementById('hud-level-title');
  const hudSpeed1 = document.getElementById('hud-speed-1');
  const hudSpeed2 = document.getElementById('hud-speed-2');
  const hudBar1 = document.getElementById('hud-bar-1');
  const hudBar2 = document.getElementById('hud-bar-2');
  const hudPeak1 = document.getElementById('hud-peak-1');
  const hudPeak2 = document.getElementById('hud-peak-2');
  const hudNode1Tag = document.getElementById('hud-node1-tag');
  const hudNode2Tag = document.getElementById('hud-node2-tag');
  const redlineLamp = document.getElementById('redline-lamp');
  const redlineStatusText = document.getElementById('redline-status-text');
  const hudScore = document.getElementById('hud-score');
  const hudComboBadge = document.getElementById('hud-combo-badge');
  const hudTimer = document.getElementById('hud-timer');
  const hudPendulumTiming = document.getElementById('hud-pendulum-timing');
  const hudFrictionLabel = document.getElementById('hud-friction-label');
  const hudHeatBar = document.getElementById('hud-heat-bar');
  const tutorialBanner = document.getElementById('tutorial-banner');
  const tutorialText = document.getElementById('tutorial-text');

  const btnNode1 = document.getElementById('btn-node-1');
  const btnNode2 = document.getElementById('btn-node-2');
  const btnChime = document.getElementById('btn-chime');
  const btnFriction = document.getElementById('btn-friction');
  const btnHudSound = document.getElementById('btn-hud-sound');
  const soundMenuLabels = document.querySelectorAll('.sound-state-label');

  // ------------------------------------------------------------------------
  // 6. SCREEN NAVIGATION & LEVEL CARDS
  // ------------------------------------------------------------------------
  function setScreen(nextState) {
    gameState = nextState;

    // Gameplay screen remains visible underneath modal overlays (PAUSED, LEVEL_COMPLETE, GAME_OVER, VICTORY)
    const isOverlay = ['PAUSED', 'LEVEL_COMPLETE', 'GAME_OVER', 'VICTORY'].includes(nextState);

    Object.entries(screens).forEach(([key, el]) => {
      if (!el) return;
      if (key === nextState) {
        el.classList.add('active');
      } else if (isOverlay && key === 'PLAYING') {
        el.classList.add('active');
      } else {
        el.classList.remove('active');
      }
    });

    if (nextState === 'LEVEL_SELECT') {
      renderLevelCards();
    }
  }

  function renderLevelCards() {
    const container = document.getElementById('level-cards-container');
    const progress = loadProgress();
    container.innerHTML = '';

    LEVELS.forEach((lvl) => {
      const bestScore = progress.bestScores[lvl.id] || 0;
      const stars = progress.bestStars[lvl.id] || 0;
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);

      const card = document.createElement('div');
      card.className = 'level-card';
      card.innerHTML = `
        <div>
          <div class="level-card-top">
            <div>
              <div class="level-num">CHAMBER 0${lvl.id} &bull; ${lvl.duration}s SHIFT</div>
              <h3>${lvl.name}</h3>
            </div>
            <div class="level-stars" title="Best Rating">${starStr}</div>
          </div>
          <p class="level-desc">${lvl.description}</p>
        </div>
        <div>
          <div class="level-tags">
            ${lvl.tags.map((t) => `<span class="level-tag">${t}</span>`).join('')}
          </div>
          <div class="level-card-bottom">
            <span>Best Score: <strong>${bestScore}</strong></span>
            <button class="brass-btn primary-btn small-btn" data-start-level="${lvl.id}">
              Launch Level ${lvl.id} &rarr;
            </button>
          </div>
        </div>
      `;
      container.appendChild(card);
    });

    container.querySelectorAll('[data-start-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.getAttribute('data-start-level'));
        startLevel(id);
      });
    });
  }

  // ------------------------------------------------------------------------
  // 7. LEVEL INITIALIZATION & RESTART
  // ------------------------------------------------------------------------
  function createCuckooWeights(levelCfg) {
    const list = [];
    if (levelCfg.cuckooCount >= 1) {
      list.push({
        id: 1,
        label: 'CUCKOO I',
        trackX: NODE_POS[0].escX,
        topY: 64,
        bottomY: 312,
        y: 80,
        x: NODE_POS[0].escX,
        radius: 24,
        phase: 0.3,
        freq: levelCfg.id === 4 ? 1.45 : 1.15,
        chirpCooldown: 0,
        pullingGear: false,
        blockingNode: -1,
        doorOpen: 0
      });
    }
    if (levelCfg.cuckooCount >= 2) {
      list.push({
        id: 2,
        label: 'CUCKOO II',
        trackX: NODE_POS[1].escX,
        topY: 64,
        bottomY: 312,
        y: 165,
        x: NODE_POS[1].escX,
        radius: 24,
        phase: 2.8, // Unsynchronized offset
        freq: levelCfg.id === 4 ? 1.65 : 1.35,
        chirpCooldown: 0,
        pullingGear: false,
        blockingNode: -1,
        doorOpen: 0
      });
    }
    if (levelCfg.cuckooCount >= 3) {
      // Third weight sweeps across the central pendulum chime path!
      list.push({
        id: 3,
        label: 'GRAND CUCKOO',
        trackX: 600,
        topY: 220,
        bottomY: 462,
        x: 600,
        y: 230,
        radius: 25,
        phase: 1.0,
        freq: 1.24,
        chirpCooldown: 0,
        pullingGear: false,
        blockingNode: -1,
        blockingPendulum: false,
        doorOpen: 0,
        isPendulumObstacle: true
      });
    }
    return list;
  }

  function startLevel(levelId) {
    sound.init();
    const cfg = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    currentLevel = cfg.id;
    redlineSpeed = cfg.redlineSpeed;
    remainingTime = cfg.duration;
    score = 0;
    levelElapsed = 0;
    lastGrandPhase = 1;
    perfectChimesCount = 0;
    totalChimesCount = 0;
    comboStreak = 0;
    maxComboStreak = 0;
    hasSwitchedNode = false;
    hasStruckChime = false;
    hasToggledFriction = false;
    tutorialStep = 0;
    redlineCause = '';

    flywheels = [
      { id: 1, speed: 26, angle: 0, surgeFlash: 0, peakSpeed: 26 },
      { id: 2, speed: 22, angle: 0.5, surgeFlash: 0, peakSpeed: 22 }
    ];
    flywheelSpeed = [26, 22];

    activeNode = 0;
    pendulumPhase = -0.9;
    pendulumAngle = Math.sin(pendulumPhase) * 0.72;
    pendulumTrail = [];
    chimeCooldown = 0;
    lastChimeFeedback = { text: '', color: '#ffd97d', timer: 0 };

    frictionHeat = 0;
    overheatLockTimer = 0;
    frictionState = cfg.frictionEnabled ? 'ZERO' : 'STANDARD';

    cuckooWeights = createCuckooWeights(cfg);
    cuckooWeightPositions = cuckooWeights.map((w) => ({ x: w.x, y: w.y }));

    particles = [];
    floatingTexts = [];
    shakeTimer = 0;
    shakeIntensity = 0;

    updateHudStatic(cfg);
    updateHudDynamic();
    setScreen('PLAYING');
  }

  function restartCurrentLevel() {
    startLevel(currentLevel);
  }

  // ------------------------------------------------------------------------
  // 8. PLAYER ACTIONS (Keyboard & Mouse unified)
  // ------------------------------------------------------------------------
  function selectNode(index) {
    if (gameState !== 'PLAYING') return;
    if (activeNode !== index) {
      activeNode = index;
      hasSwitchedNode = true;
      sound.playNodeSwitch(index);
      const pos = NODE_POS[index];
      addFloatingText(pos.x, pos.y - 125, `NODE ${index + 1} LINKED`, '#ffd97d');
      updateHudDynamic();
    }
  }

  function toggleFriction() {
    if (gameState !== 'PLAYING') return;
    const cfg = LEVELS[currentLevel - 1];
    if (!cfg.frictionEnabled) {
      addFloatingText(FRICTION_LEVER_ZONE.x + 30, FRICTION_LEVER_ZONE.y - 45, 'Friction Unlocks in Lv 2', '#b8a07a');
      return;
    }
    if (overheatLockTimer > 0) {
      addFloatingText(FRICTION_LEVER_ZONE.x + 25, FRICTION_LEVER_ZONE.y - 45, 'COOLING DOWN!', '#ff7666');
      sound.playChime('BLOCKED');
      return;
    }
    frictionState = frictionState === 'HIGH' ? 'ZERO' : 'HIGH';
    hasToggledFriction = true;
    sound.playFrictionToggle(frictionState);
    const label = frictionState === 'HIGH' ? 'HIGH FRICTION ENGAGED' : 'ZERO FRICTION (2x SCORE)';
    const col = frictionState === 'HIGH' ? '#f5b942' : '#5fd6e8';
    addFloatingText(600, 120, label, col);
    spawnSparks(FRICTION_LEVER_ZONE.x, FRICTION_LEVER_ZONE.y, col, 14);
    updateHudDynamic();
  }

  function getPendulumTimingQuality() {
    const absA = Math.abs(pendulumAngle);
    if (absA <= 0.21) return 'PERFECT';
    if (absA <= 0.44) return 'GOOD';
    return 'MISS';
  }

  function isNodeBlocked(nodeIdx) {
    return cuckooWeights.some((w) => w.blockingNode === nodeIdx);
  }

  function isPendulumObstructed() {
    return cuckooWeights.some((w) => w.blockingPendulum);
  }

  function activatePendulumChime() {
    if (gameState !== 'PLAYING') return;
    if (chimeCooldown > 0) return;

    chimeCooldown = 0.32;
    totalChimesCount++;
    hasStruckChime = true;

    const target = flywheels[activeNode];
    const other = flywheels[1 - activeNode];
    const targetPos = NODE_POS[activeNode];
    const bobPos = getPendulumBobPos();

      // Check cuckoo obstacle collision first!
    if (isNodeBlocked(activeNode) || isPendulumObstructed()) {
      comboStreak = 0;
      sound.playChime('BLOCKED');
      triggerShake(0.22, 7);
      target.speed = Math.min(redlineSpeed + 2, target.speed + 6.5);
      target.surgeFlash = 0.5;
      lastChimeFeedback = { text: 'BLOCKED BY CUCKOO!', color: '#ff5d4d', timer: 0.9 };
      addFloatingText(targetPos.x, targetPos.y - 115, 'CLANK! BLOCKED!', '#ff6b5b');
      spawnSparks(targetPos.escX, targetPos.escY, '#ff5d4d', 22);
      return;
    }

    const quality = getPendulumTimingQuality();
    const scoreMult = frictionState === 'ZERO' ? 2 : 1;

    if (quality === 'PERFECT') {
      perfectChimesCount++;
      comboStreak++;
      maxComboStreak = Math.max(maxComboStreak, comboStreak);
      const comboMult = Math.min(4, 1 + Math.floor((comboStreak - 1) / 2));
      const brakeAmount = currentLevel === 1 ? 23 : 21;
      target.speed = Math.max(8, target.speed - brakeAmount);
      // Slight calming transfer through the coupled shaft
      other.speed = Math.max(8, other.speed - 4.5);

      const pts = 150 * scoreMult * comboMult;
      score += pts;
      sound.playChime('PERFECT');
      const comboLabel = comboStreak >= 2 ? ` x${comboMult} STREAK!` : '';
      lastChimeFeedback = { text: `PERFECT CHIME! +${pts}${comboLabel}`, color: '#ffd97d', timer: 0.85 };
      addFloatingText(bobPos.x, bobPos.y - 36, `PERFECT! +${pts}${comboLabel}`, '#ffd97d');
      addFloatingText(targetPos.x, targetPos.y - 115, `-${brakeAmount} RPM`, '#58e28c');
      spawnSparks(bobPos.x, bobPos.y, '#ffd97d', 24);
      spawnSparks(targetPos.x, targetPos.y, '#58e28c', 12);
    } else if (quality === 'GOOD') {
      comboStreak = 0;
      const brakeAmount = 13;
      target.speed = Math.max(8, target.speed - brakeAmount);

      const pts = 75 * scoreMult;
      score += pts;
      sound.playChime('GOOD');
      lastChimeFeedback = { text: `GOOD CHIME +${pts}`, color: '#58e28c', timer: 0.7 };
      addFloatingText(bobPos.x, bobPos.y - 36, `GOOD +${pts}`, '#58e28c');
      addFloatingText(targetPos.x, targetPos.y - 115, `-${brakeAmount} RPM`, '#8cefa8');
      spawnSparks(bobPos.x, bobPos.y, '#58e28c', 14);
    } else {
      comboStreak = 0;
      // Off-beat strike rattles the coupling shaft and kicks the other flywheel!
      target.speed = Math.max(8, target.speed - 3);
      other.speed += 9.5;
      other.surgeFlash = 0.45;

      sound.playChime('MISS');
      triggerShake(0.16, 4.5);
      lastChimeFeedback = { text: 'OFF-BEAT! SHAFT RATTLE', color: '#ff8f5e', timer: 0.8 };
      addFloatingText(bobPos.x, bobPos.y - 36, 'OFF-BEAT!', '#ff8f5e');
      addFloatingText(NODE_POS[1 - activeNode].x, NODE_POS[1 - activeNode].y - 115, '+9.5 RPM SURGE', '#ff6b5b');
      spawnSparks(600, 275, '#ff8f5e', 16);
    }
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      const cfg = LEVELS[currentLevel - 1];
      document.getElementById('pause-level-info').textContent = `Level ${cfg.id} — ${cfg.name}`;
      setScreen('PAUSED');
    } else if (gameState === 'PAUSED') {
      setScreen('PLAYING');
    }
  }

  // ------------------------------------------------------------------------
  // 9. PHYSICS & SIMULATION UPDATE
  // ------------------------------------------------------------------------
  function getGrandClockPhaseMultiplier(elapsed) {
    if (currentLevel !== 4) return 1.0;
    // Four escalating quarter-hour phases over 60 seconds
    if (elapsed < 15) return 1.0;
    if (elapsed < 30) return 1.12;
    if (elapsed < 45) return 1.24;
    return 1.36;
  }

  function updateSimulation(dt) {
    const cfg = LEVELS[currentLevel - 1];
    levelElapsed += dt;
    remainingTime = Math.max(0, remainingTime - dt);

    if (chimeCooldown > 0) chimeCooldown = Math.max(0, chimeCooldown - dt);
    if (lastChimeFeedback.timer > 0) lastChimeFeedback.timer = Math.max(0, lastChimeFeedback.timer - dt);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (overheatLockTimer > 0) overheatLockTimer = Math.max(0, overheatLockTimer - dt);

    // 1. Pendulum swing
    const phaseMult = currentLevel === 4 ? 1 + Math.floor(levelElapsed / 15) * 0.06 : 1;
    pendulumPhase += cfg.pendulumFreq * phaseMult * dt;
    const prevAngle = pendulumAngle;
    pendulumAngle = Math.sin(pendulumPhase) * 0.72;
    const trailBob = getPendulumBobPos();
    pendulumTrail.push({ x: trailBob.x, y: trailBob.y });
    if (pendulumTrail.length > 9) pendulumTrail.shift();
    if ((prevAngle < 0 && pendulumAngle >= 0) || (prevAngle > 0 && pendulumAngle <= 0)) {
      sound.playTick(pendulumAngle >= 0 ? 1 : -1);
    }

    // Update live pendulum timing indicator
    if (isNodeBlocked(activeNode) || isPendulumObstructed()) {
      pendulumTiming = 'BLOCKED';
    } else {
      pendulumTiming = getPendulumTimingQuality();
    }

    // 2. Friction chamber thermal state
    let torqueMultiplier = 1.0;
    let frictionDrag = 0;

    if (cfg.frictionEnabled) {
      if (frictionState === 'HIGH') {
        torqueMultiplier = 0.44;
        frictionDrag = 5.4;
        frictionHeat = Math.min(100, frictionHeat + 23 * dt);

        // Emit subtle brake friction sparks on rims
        if (Math.random() < 0.35) {
          spawnSparks(NODE_POS[0].x, NODE_POS[0].y + 104, '#f5b942', 1);
          spawnSparks(NODE_POS[1].x, NODE_POS[1].y + 104, '#f5b942', 1);
        }
        // Rising heat haze steam when brake pads grow hot
        if (frictionHeat > 55 && Math.random() < 0.22) {
          spawnSteam(NODE_POS[0].x, NODE_POS[0].y + 98, 1);
          spawnSteam(NODE_POS[1].x, NODE_POS[1].y + 98, 1);
        }

        if (frictionHeat >= 100) {
          // Overheat forces cooldown!
          frictionState = 'ZERO';
          overheatLockTimer = 2.6;
          flywheels[0].speed += 6.5;
          flywheels[1].speed += 6.5;
          sound.playOverheat();
          triggerShake(0.28, 6);
          addFloatingText(600, 145, 'BRAKE OVERHEAT! VENTING STEAM!', '#ff6b5b');
          spawnSteam(NODE_POS[0].x, NODE_POS[0].y + 90, 12);
          spawnSteam(NODE_POS[1].x, NODE_POS[1].y + 90, 12);
        }
      } else {
        // ZERO friction
        torqueMultiplier = 1.32;
        frictionDrag = 0.4;
        frictionHeat = Math.max(0, frictionHeat - 30 * dt);
      }
    }

    // 3. Cuckoo Weights Movement & Collision Detection
    const bobPos = getPendulumBobPos();
    cuckooWeights.forEach((w) => {
      w.phase += w.freq * phaseMult * dt;
      const t = (Math.sin(w.phase) + 1) * 0.5; // 0..1 smooth oscillation along chain track
      w.y = w.topY + t * (w.bottomY - w.topY);
      w.x = w.trackX;

      if (w.chirpCooldown > 0) w.chirpCooldown = Math.max(0, w.chirpCooldown - dt);
      w.doorOpen = Math.max(0, w.doorOpen - dt * 1.4);

      // Trigger cuckoo chirp right before reaching peak descent
      if (t > 0.32 && t < 0.38 && Math.cos(w.phase) > 0 && w.chirpCooldown <= 0) {
        w.chirpCooldown = 2.2;
        w.doorOpen = 1.0;
        sound.playCuckoo();
      }

      // Collision with Node 1 & Node 2 escapement hitboxes
      w.blockingNode = -1;
      w.pullingGear = false;
      w.blockingPendulum = false;

      if (!w.isPendulumObstacle) {
        NODE_POS.forEach((np, idx) => {
          const dx = w.x - np.escX;
          const dy = w.y - np.escY;
          const dist = Math.hypot(dx, dy);
          if (dist < w.radius + 20) {
            w.blockingNode = idx;
          }
        });

        // When weight enters the lower drive gear zone while descending, tug the flywheel
        if (w.y > 245 && Math.cos(w.phase) > 0.15) {
          w.pullingGear = true;
          const targetIdx = w.id === 1 ? 0 : 1;
          flywheels[targetIdx].speed += 6.2 * torqueMultiplier * dt;
          flywheels[targetIdx].surgeFlash = Math.max(flywheels[targetIdx].surgeFlash, 0.15);
        }
      } else {
        // Central Grand Cuckoo checks collision with pendulum bob
        const dx = w.x - bobPos.x;
        const dy = w.y - bobPos.y;
        if (Math.hypot(dx, dy) < w.radius + 28) {
          w.blockingPendulum = true;
        }
      }
    });
    cuckooWeightPositions = cuckooWeights.map((w) => ({ x: w.x, y: w.y }));

    // 4. Coupled Flywheel Speed Dynamics
    const grandMult = getGrandClockPhaseMultiplier(levelElapsed);
    if (currentLevel === 4) {
      const currentPhase = Math.min(4, Math.floor(levelElapsed / 15) + 1);
      if (currentPhase > lastGrandPhase) {
        lastGrandPhase = currentPhase;
        sound.playTone(261.63, 0.55, 'triangle', 0.16, 0);
        sound.playTone(392.0, 0.5, 'sine', 0.12, 0.05);
        addFloatingText(600, 145, `GRAND CLOCK PHASE ${currentPhase}!`, '#ffd97d');
        triggerShake(0.2, 5);
      }
    }
    const wave1 = Math.sin(levelElapsed * cfg.surgeFreq);
    const wave2 = Math.cos(levelElapsed * cfg.surgeFreq * 1.27 + 0.8);

    const torque0 = Math.max(1.5, cfg.baseAccel * grandMult + wave1 * cfg.surgeAmp);
    const torque1 = Math.max(1.5, cfg.baseAccel * grandMult + wave2 * cfg.surgeAmp);

    // Mechanical coupling between Node 1 and Node 2
    const diff01 = flywheels[1].speed - flywheels[0].speed;
    const coupling0 = diff01 * cfg.couplingFactor;
    const coupling1 = -diff01 * cfg.couplingFactor;

    const netAccel0 = torque0 * torqueMultiplier + coupling0 - frictionDrag;
    const netAccel1 = torque1 * torqueMultiplier + coupling1 - frictionDrag;

    flywheels[0].speed = Math.max(6, flywheels[0].speed + netAccel0 * dt);
    flywheels[1].speed = Math.max(6, flywheels[1].speed + netAccel1 * dt);

    flywheels.forEach((fw, i) => {
      fw.angle += (fw.speed * 0.095) * dt;
      fw.peakSpeed = Math.max(fw.peakSpeed, fw.speed);
      if (fw.surgeFlash > 0) fw.surgeFlash = Math.max(0, fw.surgeFlash - dt);
      flywheelSpeed[i] = fw.speed;
    });

    // Steady survival score accumulation
    score += (18 + (frictionState === 'ZERO' ? 8 : 0)) * dt;

    // Redline sound warning when >= 85 RPM
    const maxSpd = Math.max(flywheels[0].speed, flywheels[1].speed);
    if (maxSpd >= 85) {
      sound.playRedlineAlert(levelElapsed);
    }

    // 5. Particles & Floating Text
    updateEffects(dt);

    // 6. Tutorial Hint Progression (Level 1 & intros)
    updateTutorialBanner();

    // 7. Win / Lose Checks
    if (flywheels[0].speed >= redlineSpeed || flywheels[1].speed >= redlineSpeed) {
      const culprit = flywheels[0].speed >= redlineSpeed && flywheels[1].speed >= redlineSpeed
        ? 'Both Flywheels'
        : flywheels[0].speed >= redlineSpeed
          ? 'Flywheel 1'
          : 'Flywheel 2';
      triggerGameOver(`${culprit} exceeded the ${redlineSpeed} RPM redline limit!`);
      return;
    }

    if (remainingTime <= 0) {
      triggerLevelComplete();
    }
  }

  function updateTutorialBanner() {
    if (currentLevel === 1) {
      tutorialBanner.classList.remove('hidden');
      if (!hasStruckChime) {
        tutorialText.innerHTML =
          'Wait for the pendulum to swing into the <strong>Golden Chime Arc</strong>, then press <kbd>SPACE</kbd> (or click <em>Strike Chime</em>) to slow Flywheel 1.';
      } else if (!hasSwitchedNode) {
        tutorialText.innerHTML =
          'Great! Now press <kbd>2</kbd> (or click <strong>Flywheel 2</strong>) to link the escapement to the right flywheel.';
      } else {
        tutorialText.innerHTML =
          'Keep <strong>both flywheels below 100 RPM</strong> until the shift timer reaches 0.0s! Watch the coupling balance between them.';
      }
    } else if (currentLevel === 2 && !hasToggledFriction && levelElapsed < 14) {
      tutorialBanner.classList.remove('hidden');
      tutorialText.innerHTML =
        'Press <kbd>F</kbd> (or click the <strong>Friction Lever</strong>) to engage High Friction when speeds climb, then switch back to Zero Friction to cool down!';
    } else if (currentLevel === 3 && levelElapsed < 10) {
      tutorialBanner.classList.remove('hidden');
      tutorialText.innerHTML =
        'Watch the descending <strong>Cuckoo Weights</strong>! Switch away from blocked nodes using <kbd>1</kbd> / <kbd>2</kbd> and tame gear surges with <kbd>F</kbd>.';
    } else if (currentLevel === 4 && levelElapsed < 9) {
      tutorialBanner.classList.remove('hidden');
      tutorialText.innerHTML =
        'The Grand Clock escalates every 15 seconds. Watch the <strong>3rd Central Cuckoo</strong> crossing the pendulum path!';
    } else {
      tutorialBanner.classList.add('hidden');
    }
  }

  function triggerGameOver(reason) {
    redlineCause = reason;
    sound.playGameOver();
    triggerShake(0.45, 11);
    document.getElementById('gameover-reason').textContent = reason;
    document.getElementById('gameover-score').textContent = Math.round(score).toString();
    document.getElementById('gameover-time').textContent = `${remainingTime.toFixed(1)}s`;
    setScreen('GAME_OVER');
  }

  function triggerLevelComplete() {
    sound.playLevelComplete();
    spawnSparks(NODE_POS[0].x, NODE_POS[0].y, '#ffd97d', 28);
    spawnSparks(NODE_POS[1].x, NODE_POS[1].y, '#ffd97d', 28);
    spawnSparks(600, 300, '#58e28c', 22);
    const peak = Math.max(flywheels[0].peakSpeed, flywheels[1].peakSpeed);
    const finalScore = Math.round(score + (100 - peak) * 8);
    score = finalScore;
    sessionScoreByLevel[currentLevel] = finalScore;

    // 1 to 3 stars based on peak control & perfect chimes
    let stars = 1;
    if (perfectChimesCount >= 4 && peak < 94) stars = 2;
    if (perfectChimesCount >= 7 && peak < 88) stars = 3;

    saveLevelResult(currentLevel, finalScore, stars);

    if (currentLevel >= LEVELS.length) {
      // Final Victory!
      const progress = loadProgress();
      let total = 0;
      let totalStars = 0;
      LEVELS.forEach((l) => {
        total += sessionScoreByLevel[l.id] || progress.bestScores[l.id] || 0;
        totalStars += progress.bestStars[l.id] || 0;
      });
      document.getElementById('victory-total-score').textContent = total.toString();
      const starsEl = document.getElementById('victory-total-stars');
      if (starsEl) starsEl.textContent = `${totalStars} / ${LEVELS.length * 3} ★`;
      const rank = total >= 12000 ? 'GRANDMASTER HOROLOGIST' : total >= 8000 ? 'MASTER CLOCKMAKER' : 'JOURNEYMAN REGULATOR';
      document.getElementById('victory-rank').textContent = rank;
      setScreen('VICTORY');
      return;
    }

    const cfg = LEVELS[currentLevel - 1];
    document.getElementById('complete-title').textContent = `${cfg.name.toUpperCase()} STABILIZED!`;
    document.getElementById('complete-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('complete-score').textContent = finalScore.toString();
    document.getElementById('complete-perfects').textContent = `${perfectChimesCount} / ${totalChimesCount}`;
    const accuracy = totalChimesCount > 0 ? Math.round((perfectChimesCount / totalChimesCount) * 100) : 100;
    const accEl = document.getElementById('complete-accuracy');
    if (accEl) accEl.textContent = `${accuracy}%`;
    document.getElementById('complete-peak').textContent = `${Math.round(peak)} RPM`;
    setScreen('LEVEL_COMPLETE');
  }

  // ------------------------------------------------------------------------
  // 10. VISUAL EFFECTS (Sparks, Steam, Floating Text)
  // ------------------------------------------------------------------------
  const MAX_PARTICLES = 180;

  function spawnSparks(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 190;
      particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2 + Math.random() * 2.8,
        color
      });
    }
  }

  function spawnSteam(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      particles.push({
        kind: 'steam',
        x: x + (Math.random() - 0.5) * 32,
        y,
        vx: (Math.random() - 0.5) * 40,
        vy: -35 - Math.random() * 55,
        life: 0.65 + Math.random() * 0.5,
        maxLife: 1.15,
        size: 9 + Math.random() * 12,
        color: 'rgba(235, 225, 210, 0.45)'
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function triggerShake(duration, intensity) {
    shakeTimer = Math.max(shakeTimer, duration);
    shakeIntensity = Math.max(shakeIntensity, intensity);
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vy += 280 * dt; // gravity
      } else {
        p.size += 14 * dt;
      }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 34 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------------
  // 11. HUD SYNCHRONIZATION
  // ------------------------------------------------------------------------
  function getSpeedClass(spd) {
    if (spd >= 88) return 'danger';
    if (spd >= 65) return 'warn';
    return 'safe';
  }

  function updateHudStatic(cfg) {
    hudLevelTitle.textContent = `LV ${cfg.id}: ${cfg.name.toUpperCase()}`;
  }

  function updateHudDynamic() {
    const s1 = flywheels[0].speed;
    const s2 = flywheels[1].speed;

    hudSpeed1.textContent = `${Math.round(s1)} RPM`;
    hudSpeed2.textContent = `${Math.round(s2)} RPM`;

    const c1 = getSpeedClass(s1);
    const c2 = getSpeedClass(s2);

    hudBar1.style.width = `${Math.min(100, s1)}%`;
    hudBar1.className = `meter-fill ${c1}`;

    hudBar2.style.width = `${Math.min(100, s2)}%`;
    hudBar2.className = `meter-fill ${c2}`;

    if (hudPeak1) hudPeak1.style.left = `${Math.min(99, flywheels[0].peakSpeed)}%`;
    if (hudPeak2) hudPeak2.style.left = `${Math.min(99, flywheels[1].peakSpeed)}%`;

    // Redline central warning lamp
    const maxS = Math.max(s1, s2);
    const overallClass = getSpeedClass(maxS);
    redlineLamp.className = `warning-lamp ${overallClass}`;
    redlineStatusText.textContent =
      overallClass === 'danger' ? 'REDLINE DANGER!' : overallClass === 'warn' ? 'HIGH RPM' : 'NOMINAL';

    // Node selection indicators
    btnNode1.classList.toggle('selected', activeNode === 0);
    btnNode2.classList.toggle('selected', activeNode === 1);
    hudNode1Tag.classList.toggle('hidden', activeNode !== 0);
    hudNode2Tag.classList.toggle('hidden', activeNode !== 1);

    // Score & Timer
    hudScore.textContent = Math.round(score).toString();
    if (hudComboBadge) {
      if (comboStreak >= 2) {
        const mult = Math.min(4, 1 + Math.floor((comboStreak - 1) / 2));
        hudComboBadge.textContent = `x${mult} (${comboStreak})`;
        hudComboBadge.classList.remove('hidden');
      } else {
        hudComboBadge.classList.add('hidden');
      }
    }
    hudTimer.textContent = `${remainingTime.toFixed(1)}s`;
    hudTimer.style.color = remainingTime <= 8 ? '#ff8b7d' : '#f7ead1';

    // Pendulum timing label
    if (pendulumTiming === 'PERFECT') {
      hudPendulumTiming.textContent = 'PERFECT ARC!';
      hudPendulumTiming.className = 'timing-readout perfect';
    } else if (pendulumTiming === 'GOOD') {
      hudPendulumTiming.textContent = 'GOOD ZONE';
      hudPendulumTiming.className = 'timing-readout good';
    } else if (pendulumTiming === 'BLOCKED') {
      hudPendulumTiming.textContent = 'CUCKOO BLOCKED!';
      hudPendulumTiming.className = 'timing-readout blocked';
    } else {
      hudPendulumTiming.textContent = 'SWINGING...';
      hudPendulumTiming.className = 'timing-readout';
    }

    // Friction mode button & heat bar
    const cfg = LEVELS[currentLevel - 1];
    hudHeatBar.style.width = `${Math.round(frictionHeat)}%`;
    btnFriction.classList.remove('state-high', 'state-zero');

    if (!cfg.frictionEnabled) {
      hudFrictionLabel.textContent = 'STANDARD (Lv 2+)';
      btnFriction.disabled = true;
    } else {
      btnFriction.disabled = false;
      if (overheatLockTimer > 0) {
        hudFrictionLabel.textContent = `COOLING (${overheatLockTimer.toFixed(1)}s)`;
        btnFriction.classList.add('state-zero');
      } else if (frictionState === 'HIGH') {
        hudFrictionLabel.textContent = 'HIGH FRICTION';
        btnFriction.classList.add('state-high');
      } else {
        hudFrictionLabel.textContent = 'ZERO FRICTION (2x)';
        btnFriction.classList.add('state-zero');
      }
    }
  }

  // ------------------------------------------------------------------------
  // 12. CANVAS RENDERING (Steampunk Attic, Gears, Flywheels, Pendulum, Cuckoos)
  // ------------------------------------------------------------------------
  function getPendulumBobPos() {
    const px = PENDULUM_PIVOT.x + Math.sin(pendulumAngle) * PENDULUM_PIVOT.length;
    const py = PENDULUM_PIVOT.y + Math.cos(pendulumAngle) * PENDULUM_PIVOT.length;
    return { x: px, y: py };
  }

  function initBackgroundGears() {
    backgroundGears = [
      { x: 145, y: 120, r: 72, teeth: 14, speed: 0.25, color: '#5c3c1b' },
      { x: 245, y: 165, r: 44, teeth: 10, speed: -0.42, color: '#4d2b16' },
      { x: 1055, y: 125, r: 68, teeth: 14, speed: -0.26, color: '#5c3c1b' },
      { x: 960, y: 175, r: 42, teeth: 10, speed: 0.44, color: '#4d2b16' },
      { x: 600, y: 265, r: 86, teeth: 16, speed: 0.3, color: '#462a14' }
    ];
    dustMotes = Array.from({ length: 28 }, () => ({
      x: Math.random() * CANVAS_W,
      y: Math.random() * 490,
      r: 1 + Math.random() * 2.2,
      vx: -6 + Math.random() * 12,
      vy: 4 + Math.random() * 10,
      alpha: 0.12 + Math.random() * 0.28
    }));
  }

  function drawGear(c, x, y, radius, teeth, angle, fill, stroke, hubColor = '#2a180d') {
    c.save();
    c.translate(x, y);
    c.rotate(angle);

    const outerR = radius + 9;
    const step = (Math.PI * 2) / teeth;

    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.45;
      const a3 = a0 + step * 0.67;
      if (i === 0) c.moveTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
      c.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      c.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      c.lineTo(Math.cos(a3) * radius, Math.sin(a3) * radius);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = stroke;
    c.stroke();

    // Cutout spokes
    c.fillStyle = hubColor;
    c.beginPath();
    c.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = fill;
    c.lineWidth = Math.max(4, radius * 0.12);
    for (let s = 0; s < 4; s++) {
      const sa = (s * Math.PI) / 2;
      c.beginPath();
      c.moveTo(Math.cos(sa) * radius * 0.66, Math.sin(sa) * radius * 0.66);
      c.lineTo(-Math.cos(sa) * radius * 0.66, -Math.sin(sa) * radius * 0.66);
      c.stroke();
    }

    // Center rivet
    c.beginPath();
    c.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    c.fillStyle = stroke;
    c.fill();
    c.restore();
  }

  function drawAtticBackground() {
    // Rich wooden attic backdrop
    const grad = ctx.createRadialGradient(600, 240, 80, 600, 310, 740);
    if (frictionState === 'ZERO' && LEVELS[currentLevel - 1].frictionEnabled) {
      grad.addColorStop(0, '#1e2830');
      grad.addColorStop(0.55, '#1d1410');
      grad.addColorStop(1, '#0e0805');
    } else if (frictionState === 'HIGH') {
      grad.addColorStop(0, '#361f10');
      grad.addColorStop(0.6, '#20120a');
      grad.addColorStop(1, '#100804');
    } else {
      grad.addColorStop(0, '#2e1b10');
      grad.addColorStop(0.6, '#1c1009');
      grad.addColorStop(1, '#0d0704');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Horizontal wood wall planks
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let y = 48; y < CANVAS_H; y += 52) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }

    // Arched attic window behind center mechanism
    ctx.save();
    ctx.beginPath();
    ctx.arc(600, 175, 115, Math.PI, 0);
    ctx.lineTo(715, 340);
    ctx.lineTo(485, 340);
    ctx.closePath();
    const winGrad = ctx.createLinearGradient(600, 60, 600, 340);
    winGrad.addColorStop(0, 'rgba(92, 132, 168, 0.22)');
    winGrad.addColorStop(1, 'rgba(24, 16, 12, 0.08)');
    ctx.fillStyle = winGrad;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3c2313';
    ctx.stroke();
    // Window mullions
    ctx.beginPath();
    ctx.moveTo(600, 60);
    ctx.lineTo(600, 340);
    ctx.moveTo(485, 195);
    ctx.lineTo(715, 195);
    ctx.stroke();
    ctx.restore();

    // Diagonal wooden attic rafters
    ctx.fillStyle = '#24140a';
    ctx.strokeStyle = '#3f2514';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 150);
    ctx.lineTo(290, 0);
    ctx.lineTo(345, 0);
    ctx.lineTo(0, 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(CANVAS_W, 150);
    ctx.lineTo(910, 0);
    ctx.lineTo(855, 0);
    ctx.lineTo(CANVAS_W, 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top structural timber beam
    ctx.fillStyle = '#2d190d';
    ctx.fillRect(0, 0, CANVAS_W, 38);
    ctx.strokeStyle = '#6b471b';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, CANVAS_W, 38);

    // Bottom wooden workbench / platform
    const benchGrad = ctx.createLinearGradient(0, 495, 0, CANVAS_H);
    benchGrad.addColorStop(0, '#3e2414');
    benchGrad.addColorStop(1, '#1a0e07');
    ctx.fillStyle = benchGrad;
    ctx.fillRect(0, 500, CANVAS_W, 120);
    ctx.strokeStyle = '#8b5d24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 500);
    ctx.lineTo(CANVAS_W, 500);
    ctx.stroke();

    // Background decorative gears
    const t = performance.now() * 0.001;
    backgroundGears.forEach((g) => {
      drawGear(ctx, g.x, g.y, g.r, g.teeth, t * g.speed, g.color, '#7a5223', '#1d1109');
    });

    // Ambient floating attic dust motes
    dustMotes.forEach((m) => {
      const mx = ((m.x + t * m.vx) % CANVAS_W + CANVAS_W) % CANVAS_W;
      const my = ((m.y + t * m.vy) % 490 + 490) % 490;
      ctx.fillStyle = `rgba(255, 228, 170, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawCouplingShaft() {
    const x1 = NODE_POS[0].x;
    const x2 = NODE_POS[1].x;
    const y = NODE_POS[0].y;

    // Steel/copper connecting rod
    const rodGrad = ctx.createLinearGradient(0, y - 12, 0, y + 12);
    rodGrad.addColorStop(0, '#5a2c15');
    rodGrad.addColorStop(0.5, '#d6824b');
    rodGrad.addColorStop(1, '#4b210d');
    ctx.fillStyle = rodGrad;
    ctx.fillRect(x1, y - 10, x2 - x1, 20);
    ctx.strokeStyle = '#ffd285';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x1, y - 10, x2 - x1, 20);

    // Energy transfer pulses showing mechanical coupling direction
    const diff = flywheels[1].speed - flywheels[0].speed;
    if (Math.abs(diff) > 3) {
      const dir = diff > 0 ? -1 : 1; // torque flows from faster to slower
      const pulseX = 600 + (((performance.now() * 0.22 * dir) % 240 + 240) % 240 - 120);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pulseX, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 217, 125, 0.85)';
      ctx.shadowColor = '#ffd97d';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.restore();
    }

    // Central differential coupling gear
    const avgAngle = (flywheels[0].angle + flywheels[1].angle) * 0.7;
    drawGear(ctx, 600, y, 42, 12, avgAngle, '#b87d2e', '#ffd97d', '#24140a');

    // Escapement linkage arm pointing from center toward active node
    ctx.save();
    const target = NODE_POS[activeNode];
    ctx.beginPath();
    ctx.moveTo(600, PENDULUM_PIVOT.y + 15);
    ctx.lineTo(target.escX, target.escY);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffd97d';
    ctx.shadowColor = 'rgba(255, 217, 125, 0.55)';
    ctx.shadowBlur = 10;
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5c3410';
    ctx.stroke();
    ctx.restore();
  }

  function drawFlywheel(idx) {
    const fw = flywheels[idx];
    const pos = NODE_POS[idx];
    const isSelected = activeNode === idx;
    const blocked = isNodeBlocked(idx);
    const speedRatio = Math.min(1.08, fw.speed / redlineSpeed);

    // Status color
    let statusColor = '#38c172';
    if (fw.speed >= 88) statusColor = '#ff4d3d';
    else if (fw.speed >= 65) statusColor = '#f5b942';

    // Outer glow if selected or surging
    ctx.save();
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r + 22, 0, Math.PI * 2);
      ctx.strokeStyle = blocked ? 'rgba(255, 77, 61, 0.85)' : 'rgba(255, 217, 125, 0.65)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (fw.surgeFlash > 0) {
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pos.r + 16, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 80, 60, ${fw.surgeFlash * 0.45})`;
      ctx.fill();
    }

    // Tachometer Gauge Arc behind/above flywheel
    const arcR = pos.r + 30;
    const startA = Math.PI * 0.85;
    const endA = Math.PI * 2.15;
    const totalSpan = endA - startA;

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, arcR, startA, endA);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(15, 9, 5, 0.88)';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Colored fill along tachometer arc
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, arcR, startA, startA + totalSpan * Math.min(1, speedRatio));
    ctx.lineWidth = 8;
    ctx.strokeStyle = statusColor;
    ctx.stroke();

    // Redline danger zone marker on arc (88% to 100%)
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, arcR + 9, startA + totalSpan * 0.88, endA);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff4d3d';
    ctx.stroke();

    // Rotating Flywheel Body
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(fw.angle);

    // Outer heavy brass ring
    const rimGrad = ctx.createRadialGradient(-25, -25, 20, 0, 0, pos.r);
    rimGrad.addColorStop(0, '#ffe394');
    rimGrad.addColorStop(0.65, '#c78c32');
    rimGrad.addColorStop(1, '#633e11');
    ctx.beginPath();
    ctx.arc(0, 0, pos.r, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#351f08';
    ctx.stroke();

    // Inner hollow well
    ctx.beginPath();
    ctx.arc(0, 0, pos.r - 20, 0, Math.PI * 2);
    ctx.fillStyle = '#190f09';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#8b5d21';
    ctx.stroke();

    // 6 Copper Spokes
    for (let s = 0; s < 6; s++) {
      const a = (s * Math.PI) / 3;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = '#b95f33';
      ctx.fillRect(-7, -(pos.r - 19), 14, (pos.r - 19) * 2);
      ctx.strokeStyle = '#471e0b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -(pos.r - 19), 14, (pos.r - 19) * 2);
      ctx.restore();
    }

    // Counterweight bolts on rim
    for (let b = 0; b < 12; b++) {
      const ba = (b * Math.PI) / 6;
      ctx.beginPath();
      ctx.arc(Math.cos(ba) * (pos.r - 10), Math.sin(ba) * (pos.r - 10), 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe6a3';
      ctx.fill();
    }

    // High-RPM rotational motion blur arcs inside flywheel well
    if (fw.speed >= 65) {
      const blurAlpha = Math.min(0.45, ((fw.speed - 65) / 35) * 0.45);
      ctx.save();
      ctx.strokeStyle = fw.speed >= 88 ? `rgba(255, 90, 70, ${blurAlpha})` : `rgba(255, 217, 125, ${blurAlpha})`;
      ctx.lineWidth = 4;
      for (let m = 0; m < 3; m++) {
        const ma = m * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(0, 0, pos.r - 36, ma, ma + 0.65);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#d19438';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2d1a08';
    ctx.stroke();
    ctx.restore();

    // Friction Brake Calipers (clamped when HIGH friction active)
    if (LEVELS[currentLevel - 1].frictionEnabled) {
      const clampOffset = frictionState === 'HIGH' ? 0 : 16;
      ctx.save();
      ctx.fillStyle = frictionState === 'HIGH' ? '#f5b942' : '#4a5a63';
      ctx.strokeStyle = '#1b1008';
      ctx.lineWidth = 2;
      ctx.fillRect(pos.x - 32, pos.y + pos.r - 4 + clampOffset, 64, 16);
      ctx.strokeRect(pos.x - 32, pos.y + pos.r - 4 + clampOffset, 64, 16);
      ctx.restore();
    }

    // Escapement Connection Socket above flywheel
    if (blocked) {
      const pulseR = 24 + Math.sin(performance.now() * 0.018) * 5;
      ctx.beginPath();
      ctx.arc(pos.escX, pos.escY, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 82, 66, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(pos.escX, pos.escY, 17, 0, Math.PI * 2);
    ctx.fillStyle = blocked ? '#7a1912' : isSelected ? '#ffd97d' : '#4e3117';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = blocked ? '#ff5c4d' : '#c99038';
    ctx.stroke();

    // Central RPM Readout Badge
    ctx.fillStyle = 'rgba(18, 10, 6, 0.9)';
    ctx.beginPath();
    ctx.roundRect(pos.x - 56, pos.y + 42, 112, 38, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = statusColor;
    ctx.stroke();

    ctx.font = 'bold 17px Consolas, monospace';
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(fw.speed)} RPM`, pos.x, pos.y + 61);

    // Node Title Plaque below
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillStyle = isSelected ? '#ffd97d' : '#cdb58e';
    ctx.fillText(
      blocked ? `NODE ${idx + 1} [BLOCKED]` : isSelected ? `NODE ${idx + 1} [ACTIVE]` : `NODE ${idx + 1} [CLICK/${idx + 1}]`,
      pos.x,
      pos.y + pos.r + 36
    );
    ctx.restore();
  }

  function drawPendulumSystem() {
    const piv = PENDULUM_PIVOT;
    const bob = getPendulumBobPos();
    const timing = getPendulumTimingQuality();
    const obstructed = isPendulumObstructed();

    // Swing Guide Arc & Sweet-Spot Chime Zone
    ctx.save();
    const arcY = piv.y;
    const r = piv.length;

    // Full swing rail
    ctx.beginPath();
    ctx.arc(piv.x, arcY, r, Math.PI * 0.5 - 0.78, Math.PI * 0.5 + 0.78);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 12, 7, 0.85)';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Good timing arc
    ctx.beginPath();
    ctx.arc(piv.x, arcY, r, Math.PI * 0.5 - 0.44, Math.PI * 0.5 + 0.44);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(56, 193, 114, 0.42)';
    ctx.stroke();

    // Golden PERFECT sweet spot arc
    ctx.beginPath();
    ctx.arc(piv.x, arcY, r, Math.PI * 0.5 - 0.21, Math.PI * 0.5 + 0.21);
    ctx.lineWidth = 11;
    ctx.strokeStyle = obstructed ? 'rgba(255, 77, 61, 0.75)' : 'rgba(255, 217, 125, 0.85)';
    ctx.shadowColor = obstructed ? '#ff4d3d' : '#ffd97d';
    ctx.shadowBlur = timing === 'PERFECT' ? 18 : 6;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Flanking Brass Chime Bells
    [-74, 74].forEach((dx) => {
      const bx = piv.x + dx;
      const by = piv.y + r - 10;
      ctx.beginPath();
      ctx.arc(bx, by, 14, Math.PI, 0);
      ctx.lineTo(bx + 18, by + 10);
      ctx.lineTo(bx - 18, by + 10);
      ctx.closePath();
      ctx.fillStyle = timing === 'PERFECT' ? '#ffe28f' : '#c68a32';
      ctx.fill();
      ctx.strokeStyle = '#3b2109';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Pendulum Rod
    ctx.beginPath();
    ctx.moveTo(piv.x, piv.y);
    ctx.lineTo(bob.x, bob.y);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#b96436';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd59e';
    ctx.stroke();

    // Pivot Cap
    ctx.beginPath();
    ctx.arc(piv.x, piv.y, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#d4983a';
    ctx.fill();
    ctx.strokeStyle = '#2d1a08';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Pendulum motion trail for timing readability
    for (let i = 0; i < pendulumTrail.length; i++) {
      const tp = pendulumTrail[i];
      const frac = (i + 1) / pendulumTrail.length;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 18 * frac, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 217, 125, ${frac * 0.16})`;
      ctx.fill();
    }

    // Pendulum Bob
    const bobGrad = ctx.createRadialGradient(bob.x - 8, bob.y - 8, 4, bob.x, bob.y, 28);
    bobGrad.addColorStop(0, '#fff2bc');
    bobGrad.addColorStop(0.55, timing === 'PERFECT' ? '#ffd257' : '#c98c31');
    bobGrad.addColorStop(1, '#5d390f');
    ctx.beginPath();
    ctx.arc(bob.x, bob.y, 27, 0, Math.PI * 2);
    ctx.fillStyle = bobGrad;
    if (timing === 'PERFECT' && !obstructed) {
      ctx.shadowColor = '#ffd97d';
      ctx.shadowBlur = 22;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2c1707';
    ctx.stroke();

    // Clickable Canvas Strike Chime Plaque
    const bx = CHIME_BTN_ZONE.x - CHIME_BTN_ZONE.w / 2;
    const by = CHIME_BTN_ZONE.y - CHIME_BTN_ZONE.h / 2;
    const btnReady = chimeCooldown <= 0;
    ctx.beginPath();
    ctx.roundRect(bx, by, CHIME_BTN_ZONE.w, CHIME_BTN_ZONE.h, 10);
    ctx.fillStyle = obstructed
      ? '#6b1c15'
      : timing === 'PERFECT'
        ? '#c78c28'
        : '#3c2312';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = obstructed ? '#ff5c4d' : timing === 'PERFECT' ? '#ffe699' : '#c78f34';
    ctx.stroke();

    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = timing === 'PERFECT' && !obstructed ? '#1b0f05' : '#f7ead1';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      obstructed ? 'PATH OBSTRUCTED!' : btnReady ? 'STRIKE CHIME [SPACE]' : 'RECOVERING...',
      CHIME_BTN_ZONE.x,
      CHIME_BTN_ZONE.y
    );

    if (lastChimeFeedback.timer > 0) {
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.fillStyle = lastChimeFeedback.color;
      ctx.fillText(lastChimeFeedback.text, 600, 502);
    }

    ctx.restore();
  }

  function drawFrictionConsoleAndGrandDial() {
    const cfg = LEVELS[currentLevel - 1];

    // Left Console: Friction Lever
    ctx.save();
    const fx = FRICTION_LEVER_ZONE.x;
    const fy = FRICTION_LEVER_ZONE.y;

    ctx.beginPath();
    ctx.roundRect(fx - 76, fy - 42, 152, 92, 10);
    ctx.fillStyle = '#24140a';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = !cfg.frictionEnabled
      ? '#5b4528'
      : frictionState === 'HIGH'
        ? '#f5b942'
        : '#5fd6e8';
    ctx.stroke();

    // Lever arm angle
    const leverAng = !cfg.frictionEnabled ? 0 : frictionState === 'HIGH' ? -0.48 : 0.48;
    ctx.save();
    ctx.translate(fx, fy + 10);
    ctx.rotate(leverAng);
    ctx.fillStyle = '#c88c32';
    ctx.fillRect(-5, -42, 10, 42);
    ctx.beginPath();
    ctx.arc(0, -44, 11, 0, Math.PI * 2);
    ctx.fillStyle = !cfg.frictionEnabled ? '#7c684f' : frictionState === 'HIGH' ? '#f5b942' : '#5fd6e8';
    ctx.fill();
    ctx.strokeStyle = '#1e1007';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = !cfg.frictionEnabled ? '#8f7b62' : frictionState === 'HIGH' ? '#ffe08a' : '#9ff0ff';
    ctx.fillText(
      !cfg.frictionEnabled ? 'FRICTION: LOCKED' : overheatLockTimer > 0 ? 'OVERHEATED!' : `${frictionState} FRICTION [F]`,
      fx,
      fy + 34
    );
    ctx.restore();

    // Right Console: Shift Progress & Thermal Dial
    ctx.save();
    const rx = 1065;
    const ry = 548;
    ctx.beginPath();
    ctx.roundRect(rx - 95, ry - 36, 190, 74, 10);
    ctx.fillStyle = '#24140a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#9c6c25';
    ctx.stroke();

    const pct = 1 - remainingTime / cfg.duration;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97d';
    ctx.fillText(
      currentLevel === 4 ? `GRAND PHASE ${Math.min(4, Math.floor(levelElapsed / 15) + 1)}/4` : 'SHIFT PROGRESS',
      rx,
      ry - 16
    );

    ctx.fillStyle = '#120a05';
    ctx.fillRect(rx - 74, ry - 2, 148, 12);
    ctx.fillStyle = '#38c172';
    ctx.fillRect(rx - 74, ry - 2, 148 * pct, 12);
    ctx.strokeStyle = '#734d1d';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx - 74, ry - 2, 148, 12);

    ctx.fillStyle = '#d9c5a2';
    ctx.fillText(`${Math.round(pct * 100)}% COMPLETE`, rx, ry + 24);
    ctx.restore();
  }

  function drawCuckooHousesAndWeights() {
    // Decorative Cuckoo Clock Houses mounted on top timber beam
    const houseXs = currentLevel === 4 ? [NODE_POS[0].escX, 600, NODE_POS[1].escX] : [NODE_POS[0].escX, NODE_POS[1].escX];
    houseXs.forEach((hx, idx) => {
      ctx.save();
      ctx.translate(hx, 38);
      // Chalet roof
      ctx.beginPath();
      ctx.moveTo(-42, 16);
      ctx.lineTo(0, -18);
      ctx.lineTo(42, 16);
      ctx.closePath();
      ctx.fillStyle = '#5a2e16';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#c88d32';
      ctx.stroke();

      // Chalet body
      ctx.fillStyle = '#361c0e';
      ctx.fillRect(-30, 14, 60, 38);
      ctx.strokeRect(-30, 14, 60, 38);

      // Small cuckoo hatch door
      const weight = cuckooWeights[idx];
      const doorOpen = weight ? weight.doorOpen : 0;
      ctx.fillStyle = '#140a05';
      ctx.fillRect(-10, 22, 20, 20);
      if (doorOpen > 0.1) {
        // Cuckoo bird peeking out!
        ctx.beginPath();
        ctx.arc(0, 32, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#f2c14e';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(6, 31);
        ctx.lineTo(14, 33);
        ctx.lineTo(6, 36);
        ctx.fillStyle = '#ff6b3d';
        ctx.fill();
      }
      ctx.restore();
    });

    // Draw active moving cuckoo weights & chains
    cuckooWeights.forEach((w) => {
      ctx.save();

      // Mechanical Guide Track Rail
      ctx.beginPath();
      ctx.moveTo(w.trackX, w.topY - 12);
      ctx.lineTo(w.trackX, w.bottomY + 12);
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(40, 25, 14, 0.85)';
      ctx.stroke();

      // Chain links from chalet down to weight
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.moveTo(w.x, 78);
      ctx.lineTo(w.x, w.y - w.radius);
      ctx.lineWidth = 3;
      ctx.strokeStyle = w.pullingGear ? '#ff8b4d' : '#c99748';
      ctx.stroke();
      ctx.setLineDash([]);

      // Danger aura when blocking a node or pendulum
      if (w.blockingNode >= 0 || w.blockingPendulum) {
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.radius + 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 77, 61, 0.25)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ff5242';
        ctx.stroke();
      }

      // Heavy Brass Pinecone Cuckoo Weight
      const wGrad = ctx.createLinearGradient(w.x - 18, w.y - 26, w.x + 18, w.y + 26);
      wGrad.addColorStop(0, '#ffe396');
      wGrad.addColorStop(0.5, '#b87624');
      wGrad.addColorStop(1, '#54300a');

      ctx.beginPath();
      ctx.moveTo(w.x, w.y - w.radius);
      ctx.quadraticCurveTo(w.x + w.radius, w.y - 4, w.x + 12, w.y + w.radius);
      ctx.lineTo(w.x - 12, w.y + w.radius);
      ctx.quadraticCurveTo(w.x - w.radius, w.y - 4, w.x, w.y - w.radius);
      ctx.closePath();
      ctx.fillStyle = wGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = w.blockingNode >= 0 || w.blockingPendulum ? '#ff5242' : '#2a1606';
      ctx.stroke();

      // Pinecone scale lines
      ctx.strokeStyle = 'rgba(42, 22, 6, 0.55)';
      ctx.lineWidth = 1.5;
      for (let sy = -12; sy <= 14; sy += 9) {
        ctx.beginPath();
        ctx.moveTo(w.x - 13, w.y + sy);
        ctx.lineTo(w.x + 13, w.y + sy);
        ctx.stroke();
      }

      // Label tag
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = w.blockingNode >= 0 || w.blockingPendulum ? '#ff8b7d' : '#ffd97d';
      ctx.fillText(w.blockingNode >= 0 || w.blockingPendulum ? 'BLOCKING!' : w.pullingGear ? 'SURGE PULL!' : w.label, w.x, w.y - w.radius - 10);

      ctx.restore();
    });
  }

  function drawEffects() {
    particles.forEach((p) => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    floatingTexts.forEach((ft) => {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f0804';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  function renderGameCanvas() {
    ctx.save();
    if (shakeTimer > 0) {
      const dx = (Math.random() - 0.5) * shakeIntensity * 2;
      const dy = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.translate(dx, dy);
    }

    drawAtticBackground();
    drawCouplingShaft();
    drawPendulumSystem();
    drawFlywheel(0);
    drawFlywheel(1);
    drawCuckooHousesAndWeights();
    drawFrictionConsoleAndGrandDial();
    drawEffects();

    // Brief level intro title flash during first 2.2 seconds
    if (levelElapsed < 2.2 && gameState === 'PLAYING') {
      const cfg = LEVELS[currentLevel - 1];
      const alpha = levelElapsed < 0.4 ? levelElapsed / 0.4 : Math.max(0, 1 - (levelElapsed - 0.9) / 1.3);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(20, 12, 6, 0.78)';
      ctx.beginPath();
      ctx.roundRect(350, 226, 500, 74, 12);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffd97d';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px Consolas, monospace';
      ctx.fillStyle = '#c9933b';
      ctx.fillText(`CHAMBER 0${cfg.id}`, 600, 250);
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillStyle = '#ffd97d';
      ctx.fillText(cfg.name.toUpperCase(), 600, 280);
      ctx.restore();
    }

    // Pulsing crimson vignette when either flywheel nears redline
    const maxRpm = Math.max(flywheels[0].speed, flywheels[1].speed);
    if (maxRpm >= 88 && gameState === 'PLAYING') {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012);
      const strength = Math.min(0.45, ((maxRpm - 88) / 12) * 0.35 + pulse * 0.14);
      const vGrad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 260, CANVAS_W / 2, CANVAS_H / 2, 700);
      vGrad.addColorStop(0, 'rgba(255, 45, 30, 0)');
      vGrad.addColorStop(1, `rgba(220, 35, 25, ${strength})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    ctx.restore();
  }

  // Decorative background canvas for menus
  function renderMenuBackdrop(nowSec) {
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    bgCtx.clearRect(0, 0, w, h);

    const g = bgCtx.createRadialGradient(w * 0.5, h * 0.4, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    g.addColorStop(0, '#2a180e');
    g.addColorStop(1, '#0c0603');
    bgCtx.fillStyle = g;
    bgCtx.fillRect(0, 0, w, h);

    const decor = [
      { x: w * 0.14, y: h * 0.22, r: 105, t: 16, spd: 0.18 },
      { x: w * 0.24, y: h * 0.36, r: 62, t: 12, spd: -0.3 },
      { x: w * 0.85, y: h * 0.26, r: 118, t: 18, spd: -0.15 },
      { x: w * 0.76, y: h * 0.72, r: 85, t: 14, spd: 0.22 },
      { x: w * 0.18, y: h * 0.78, r: 92, t: 15, spd: -0.2 }
    ];
    decor.forEach((d) => {
      drawGear(bgCtx, d.x, d.y, d.r, d.t, nowSec * d.spd, 'rgba(130, 86, 34, 0.22)', 'rgba(199, 143, 52, 0.35)', 'rgba(18, 10, 6, 0.65)');
    });
  }

  // ------------------------------------------------------------------------
  // 13. INPUT HANDLING (Keyboard + Accurate Canvas Mouse Hit-Testing)
  // ------------------------------------------------------------------------
  function getCanvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / CANVAS_W, rect.height / CANVAS_H);
    const renderedW = CANVAS_W * scale;
    const renderedH = CANVAS_H * scale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;
    return {
      x: (evt.clientX - rect.left - offsetX) / scale,
      y: (evt.clientY - rect.top - offsetY) / scale
    };
  }

  // Update cursor to pointer when hovering interactive canvas controls
  canvas.addEventListener('mousemove', (evt) => {
    if (gameState !== 'PLAYING') {
      canvas.style.cursor = 'default';
      return;
    }
    const pt = getCanvasCoords(evt);
    let overInteractive = false;
    for (let i = 0; i < 2; i++) {
      const np = NODE_POS[i];
      if (Math.hypot(pt.x - np.x, pt.y - np.y) <= np.r + 24) {
        overInteractive = true;
        break;
      }
    }
    if (!overInteractive && Math.hypot(pt.x - FRICTION_LEVER_ZONE.x, pt.y - FRICTION_LEVER_ZONE.y) <= FRICTION_LEVER_ZONE.r + 16) {
      overInteractive = true;
    }
    if (!overInteractive) {
      const bob = getPendulumBobPos();
      const inChimeBtn =
        pt.x >= CHIME_BTN_ZONE.x - CHIME_BTN_ZONE.w / 2 &&
        pt.x <= CHIME_BTN_ZONE.x + CHIME_BTN_ZONE.w / 2 &&
        pt.y >= CHIME_BTN_ZONE.y - CHIME_BTN_ZONE.h / 2 &&
        pt.y <= CHIME_BTN_ZONE.y + CHIME_BTN_ZONE.h / 2;
      const nearBob = Math.hypot(pt.x - bob.x, pt.y - bob.y) <= 55;
      const nearChimeArc = Math.hypot(pt.x - 600, pt.y - 440) <= 130;
      if (inChimeBtn || nearBob || nearChimeArc) overInteractive = true;
    }
    canvas.style.cursor = overInteractive ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (evt) => {
    if (gameState !== 'PLAYING') return;
    sound.init();
    const pt = getCanvasCoords(evt);

    // 1. Check Node 1 / Node 2 flywheels
    for (let i = 0; i < 2; i++) {
      const np = NODE_POS[i];
      if (Math.hypot(pt.x - np.x, pt.y - np.y) <= np.r + 24) {
        selectNode(i);
        return;
      }
    }

    // 2. Check Friction Lever Console
    if (Math.hypot(pt.x - FRICTION_LEVER_ZONE.x, pt.y - FRICTION_LEVER_ZONE.y) <= FRICTION_LEVER_ZONE.r + 16) {
      toggleFriction();
      return;
    }

    // 3. Check Pendulum Strike Button, Pendulum Bob, or Center Chime Arc
    const bob = getPendulumBobPos();
    const inChimeBtn =
      pt.x >= CHIME_BTN_ZONE.x - CHIME_BTN_ZONE.w / 2 &&
      pt.x <= CHIME_BTN_ZONE.x + CHIME_BTN_ZONE.w / 2 &&
      pt.y >= CHIME_BTN_ZONE.y - CHIME_BTN_ZONE.h / 2 &&
      pt.y <= CHIME_BTN_ZONE.y + CHIME_BTN_ZONE.h / 2;
    const nearBob = Math.hypot(pt.x - bob.x, pt.y - bob.y) <= 55;
    const nearChimeArc = Math.hypot(pt.x - 600, pt.y - 440) <= 130;

    if (inChimeBtn || nearBob || nearChimeArc) {
      activatePendulumChime();
    }
  });

  window.addEventListener('keydown', (evt) => {
    const code = evt.code;
    const key = evt.key.toLowerCase();

    if (code === 'Escape') {
      if (gameState === 'PLAYING' || gameState === 'PAUSED') {
        evt.preventDefault();
        togglePause();
      }
      return;
    }

    if (key === 'r') {
      if (['PLAYING', 'PAUSED', 'GAME_OVER', 'LEVEL_COMPLETE'].includes(gameState)) {
        evt.preventDefault();
        restartCurrentLevel();
      }
      return;
    }

    if (gameState !== 'PLAYING') return;

    if (key === '1') {
      selectNode(0);
    } else if (key === '2') {
      selectNode(1);
    } else if (key === 'f') {
      toggleFriction();
    } else if (key === 'm') {
      sound.toggle();
      syncSoundLabels();
    } else if (code === 'Space') {
      evt.preventDefault();
      activatePendulumChime();
    }
  });

  // ------------------------------------------------------------------------
  // 14. UI BUTTON WIRING
  // ------------------------------------------------------------------------
  function syncSoundLabels() {
    const label = sound.enabled ? 'ON' : 'OFF';
    soundMenuLabels.forEach((el) => {
      el.textContent = label;
    });
    btnHudSound.innerHTML = sound.enabled ? '&#128266;' : '&#128263;';
  }

  document.getElementById('btn-play-now').addEventListener('click', () => startLevel(1));
  document.getElementById('btn-level-select').addEventListener('click', () => {
    sound.playUiClick();
    setScreen('LEVEL_SELECT');
  });
  document.getElementById('btn-how-to-play').addEventListener('click', () => {
    sound.playUiClick();
    setScreen('HOW_TO_PLAY');
  });
  document.getElementById('btn-sound-menu').addEventListener('click', () => {
    sound.toggle();
    syncSoundLabels();
  });

  document.getElementById('btn-howto-back').addEventListener('click', () => setScreen('MENU'));
  document.getElementById('btn-howto-play').addEventListener('click', () => startLevel(1));
  document.getElementById('btn-levels-back').addEventListener('click', () => setScreen('MENU'));
  const btnResetProgress = document.getElementById('btn-reset-progress');
  if (btnResetProgress) {
    btnResetProgress.addEventListener('click', () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {}
      sessionScoreByLevel = {};
      sound.playUiClick();
      renderLevelCards();
    });
  }

  // Gameplay HUD buttons (blur after click so SPACE doesn't re-trigger focused buttons)
  const blurWrap = (fn) => (e) => {
    if (e.currentTarget && e.currentTarget.blur) e.currentTarget.blur();
    fn(e);
  };
  btnNode1.addEventListener('click', blurWrap(() => selectNode(0)));
  btnNode2.addEventListener('click', blurWrap(() => selectNode(1)));
  btnChime.addEventListener('click', blurWrap(() => activatePendulumChime()));
  btnFriction.addEventListener('click', blurWrap(() => toggleFriction()));
  document.getElementById('btn-hud-pause').addEventListener('click', blurWrap(() => togglePause()));
  document.getElementById('btn-hud-restart').addEventListener('click', blurWrap(() => restartCurrentLevel()));
  btnHudSound.addEventListener('click', blurWrap(() => {
    sound.toggle();
    syncSoundLabels();
  }));

  // Pause overlay buttons
  document.getElementById('btn-resume').addEventListener('click', () => togglePause());
  document.getElementById('btn-pause-restart').addEventListener('click', () => restartCurrentLevel());
  document.getElementById('btn-pause-levels').addEventListener('click', () => setScreen('LEVEL_SELECT'));
  document.getElementById('btn-pause-menu').addEventListener('click', () => setScreen('MENU'));

  // Level Complete buttons
  document.getElementById('btn-next-level').addEventListener('click', () => startLevel(currentLevel + 1));
  document.getElementById('btn-complete-replay').addEventListener('click', () => restartCurrentLevel());
  document.getElementById('btn-complete-levels').addEventListener('click', () => setScreen('LEVEL_SELECT'));

  // Game Over buttons
  document.getElementById('btn-gameover-retry').addEventListener('click', () => restartCurrentLevel());
  document.getElementById('btn-gameover-levels').addEventListener('click', () => setScreen('LEVEL_SELECT'));
  document.getElementById('btn-gameover-menu').addEventListener('click', () => setScreen('MENU'));

  // Victory buttons
  document.getElementById('btn-victory-replay').addEventListener('click', () => startLevel(1));
  document.getElementById('btn-victory-levels').addEventListener('click', () => setScreen('LEVEL_SELECT'));
  document.getElementById('btn-victory-menu').addEventListener('click', () => setScreen('MENU'));

  // ------------------------------------------------------------------------
  // 15. MAIN ANIMATION LOOP (requestAnimationFrame)
  // ------------------------------------------------------------------------
  function resizeBgCanvas() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeBgCanvas);
  resizeBgCanvas();
  initBackgroundGears();
  syncSoundLabels();

  let lastFrameTime = performance.now();

  function mainLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (gameState === 'PLAYING') {
      updateSimulation(dt);
      updateHudDynamic();
      renderGameCanvas();
    } else if (['PAUSED', 'LEVEL_COMPLETE', 'GAME_OVER', 'VICTORY'].includes(gameState)) {
      renderGameCanvas();
    } else {
      renderMenuBackdrop(now * 0.001);
    }

    requestAnimationFrame(mainLoop);
  }

  requestAnimationFrame(mainLoop);
})();
