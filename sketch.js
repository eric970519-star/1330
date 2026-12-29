// 英語單字大冒險：魔法森林廣場（p5.js WEBGL 3D 自由走動選關 - 已修正版）
// 操作：WASD / ↑↓←→ 自由走動（X/Z 平面）、拖曳滑鼠環視、靠近傳送門自動進入或按 E、1~4 作答、Space 提示

const QUESTIONS = [
  { id: 1, question: 'Which one is a fruit?（哪一個是水果？）', options: ['apple', 'chair', 'book', 'dog'], answer: 'apple', difficulty: 'easy', hint: '想想看，哪一個是可以吃、紅紅圓圓的？' },
  { id: 2, question: '"Cat" 的中文是什麼？', options: ['狗', '貓', '鳥', '魚'], answer: '貓', difficulty: 'easy', hint: '牠會「喵喵」叫喔！' },
  { id: 3, question: 'What color is the sky?', options: ['green', 'blue', 'red', 'yellow'], answer: 'blue', difficulty: 'easy', hint: '天氣好的時候，抬頭看天空是什麼顏色？' },
  { id: 4, question: 'I am hungry. I want to ____.', options: ['sleep', 'eat', 'jump', 'run'], answer: 'eat', difficulty: 'medium', hint: 'hungry 是「肚子餓」，餓了想做什麼呢？' },
  { id: 5, question: 'A ____ has a very long neck.', options: ['rabbit', 'giraffe', 'frog', 'cat'], answer: 'giraffe', difficulty: 'medium', hint: '這種動物脖子長長的，喜歡吃樹葉。' },
  { id: 6, question: 'Please ____ the door. It is cold outside.', options: ['open', 'close', 'swim', 'draw'], answer: 'close', difficulty: 'medium', hint: '外面很冷，我們要把門「關起來」喔！' },
  { id: 7, question: 'How many legs does a spider have?', options: ['four', 'six', 'eight', 'two'], answer: 'eight', difficulty: 'medium', hint: '蜘蛛比昆蟲多兩隻腳，是數字 8！' },
  { id: 8, question: 'My brother ____ soccer every Sunday.', options: ['plays', 'reads', 'drinks', 'sleeps'], answer: 'plays', difficulty: 'hard', hint: 'soccer 是足球，英文裡「踢球」要搭配哪個動詞？' },
  { id: 9, question: 'Can you ____ a bike?', options: ['ride', 'eat', 'fly', 'wash'], answer: 'ride', difficulty: 'hard', hint: '「騎」腳踏車的動詞，跟騎馬是同一個字！' },
  { id: 10, question: 'Look! The birds are ____ in the sky.', options: ['swimming', 'flying', 'cooking', 'reading'], answer: 'flying', difficulty: 'hard', hint: '小鳥有翅膀，牠們在天空中做什麼呢？' }
];

// 廣場式分佈（非一直線）：北、東南、西南三座遊戲傳送門
const GAME_BOOTHS = [
  { id: 0, title: '遊戲 1：蘑菇單字關', diff: 'easy',   x: 0,    z: -155, color: [116, 192, 252], count: 2 },
  { id: 1, title: '遊戲 2：溪谷動詞關', diff: 'medium', x: 155,  z: 95,   color: [255, 169, 77],  count: 2 },
  { id: 2, title: '遊戲 3：星光句型關', diff: 'hard',   x: -155, z: 95,   color: [177, 151, 252], count: 2 }
];

let mode = 'title'; // 'title', 'lobby', 'stage', 'quiz', 'win', 'lose'
let player = { x: 0, z: 25, yaw: 0, bob: 0 };
let booths = [];
let activeBooth = null;
let guardian = null;
let qIndex = 0;

let score = 0;
let hearts = 3;
let hintsLeft = 3;
let showingHint = false;
let lockedAnswer = false;

let camYaw = 0;
let lastPointerX = 0;
let isDragging = false;
let touchMove = { f: false, b: false, l: false, r: false };
let particles3D = [];
let ui = {};

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight, WEBGL);
  cnv.elt.style.display = 'block';
  cnv.elt.style.touchAction = 'manipulation';

  buildUI();
  resetAll();
  showOverlay('title');
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function pickQuestions(diff, count) {
  const pool = QUESTIONS.filter(q => q.difficulty === diff);
  shuffle(pool, true);
  return pool.slice(0, count);
}

function resetAll() {
  score = 0;
  hearts = 3;
  hintsLeft = 3;
  particles3D = [];
  activeBooth = null;
  guardian = null;

  booths = GAME_BOOTHS.map(cfg => ({
    ...cfg,
    cleared: false,
    questions: pickQuestions(cfg.diff, cfg.count)
  }));

  enterLobby();
}

function enterLobby() {
  mode = 'lobby';
  activeBooth = null;
  guardian = null;
  player.x = 0;
  player.z = 25;
  camYaw = 0;
  updateHUD();
  showOverlay('lobby');
}

function enterBooth(boothId) {
  const booth = booths[boothId];
  if (!booth) return;
  activeBooth = booth;
  guardian = {
    name: booth.title.split('：')[1] + '守護者',
    x: 165,
    z: 0,
    color: booth.color,
    questions: booth.questions.length ? booth.questions : pickQuestions(booth.diff, booth.count)
  };
  player.x = -90;
  player.z = 0;
  player.yaw = -HALF_PI;
  camYaw = 0;
  mode = 'stage';
  updateHUD();
  showOverlay('stage');
}

function draw() {
  const isNight = mode === 'stage' && activeBooth && activeBooth.id === 2;
  if (isNight) {
    background(26, 36, 74);
    ambientLight(115, 130, 175);
  } else {
    background(124, 200, 242);
    ambientLight(155, 180, 170);
  }
  directionalLight(255, 244, 210, 0.4, 0.9, -0.4);

  // 第三人稱自由視角攝影機
  const camDist = mode === 'lobby' ? 250 : 185;
  const camX = player.x + sin(camYaw) * camDist;
  const camZ = player.z + cos(camYaw) * camDist;
  camera(camX, -145, camZ, player.x, -26, player.z, 0, 1, 0);

  if (mode === 'lobby' || mode === 'stage') {
    updateFreeMove();
    updateHUD();
  }

  if (mode === 'lobby') {
    drawPlazaLobby(isNight);
    drawBoothPortals();
  } else if (mode === 'stage') {
    drawStageArena(isNight);
    drawStageGuardian();
  }

  drawPlayer3D();
  updateAndDrawParticles3D();
}

function updateFreeMove() {
  let forward = 0;
  let strafe = 0;

  if (keyIsDown(87) || keyIsDown(UP_ARROW) || touchMove.f) forward += 1;
  if (keyIsDown(83) || keyIsDown(DOWN_ARROW) || touchMove.b) forward -= 1;
  if (keyIsDown(65) || keyIsDown(LEFT_ARROW) || touchMove.l) strafe -= 1;
  if (keyIsDown(68) || keyIsDown(RIGHT_ARROW) || touchMove.r) strafe += 1;

  const moving = forward !== 0 || strafe !== 0;
  if (moving) {
    const forwardX = -sin(camYaw);
    const forwardZ = -cos(camYaw);
    const rightX = cos(camYaw);
    const rightZ = -sin(camYaw);

    let mx = forwardX * forward + rightX * strafe;
    let mz = forwardZ * forward + rightZ * strafe;
    // 修正：改用 Math.hypot 避免 ReferenceError
    const len = Math.hypot(mx, mz) || 1;
    mx = (mx / len) * 4.2;
    mz = (mz / len) * 4.2;

    player.x += mx;
    player.z += mz;
    player.yaw = atan2(mx, mz);
    player.bob = abs(sin(frameCount * 0.18)) * 5;
  } else {
    player.bob = 0;
  }

  // 邊界限制
  if (mode === 'lobby') {
    const r = Math.hypot(player.x, player.z);
    if (r > 265) {
      player.x = (player.x / r) * 265;
      player.z = (player.z / r) * 265;
    }

    let nearBooth = null;
    for (const b of booths) {
      const d = dist(player.x, player.z, b.x, b.z);
      if (d < 44) {
        enterBooth(b.id);
        return;
      }
      if (d < 82) nearBooth = b;
    }
    ui.prompt.html(nearBooth ? `靠近「${nearBooth.title}」— 走進光圈或按 E 進入` : '用 WASD / 方向鍵在廣場自由走動，靠近傳送門選遊戲');
    ui.prompt.elt.style.display = 'block';
  } else if (mode === 'stage' && guardian) {
    player.x = constrain(player.x, -180, 220);
    player.z = constrain(player.z, -110, 110);
    ui.prompt.elt.style.display = 'none';

    if (dist(player.x, player.z, guardian.x, guardian.z) < 42) {
      qIndex = 0;
      mode = 'quiz';
      openQuizUI();
    }
  }
}

function drawPlazaLobby(isNight) {
  noStroke();
  // 外圍草地
  push();
  translate(0, 6, 0);
  ambientMaterial(isNight ? 34 : 68, isNight ? 74 : 138, isNight ? 62 : 86);
  cylinder(440, 12, 36);
  pop();

  // 中央石板廣場
  push();
  translate(0, 1, 0);
  ambientMaterial(188, 176, 154);
  cylinder(250, 3, 36);
  pop();

  // 中心噴泉／地標柱
  push();
  translate(0, -14, 0);
  ambientMaterial(130, 145, 160);
  cylinder(20, 28, 16);
  push();
  translate(0, -22 + sin(frameCount * 0.05) * 3, 0);
  emissiveMaterial(255, 228, 125);
  sphere(9, 10, 10);
  pop();
  pop();

  // 環繞廣場的樹木
  for (let i = 0; i < 16; i++) {
    const ang = (TWO_PI / 16) * i;
    const tx = cos(ang) * 345;
    const tz = sin(ang) * 345;
    push();
    translate(tx, 0, tz);
    ambientMaterial(108, 72, 43);
    push(); translate(0, -22, 0); cylinder(6, 44, 6); pop();
    ambientMaterial(47, 125, 71);
    push(); translate(0, -58, 0); sphere(28, 7, 6); pop();
    pop();
  }
}

function drawBoothPortals() {
  for (const b of booths) {
    push();
    translate(b.x, 0, b.z);

    noStroke();
    ambientMaterial(92, 82, 74);
    push(); translate(0, -4, 0); cylinder(46, 8, 20); pop();

    push();
    translate(0, -42, 0);
    rotateY(frameCount * 0.02 + b.id);
    noFill();
    stroke(b.cleared ? color(105, 219, 124) : color(b.color[0], b.color[1], b.color[2]));
    strokeWeight(5);
    torus(26, 4, 12, 24);
    pop();

    push();
    translate(0, -42 + sin(frameCount * 0.06 + b.id) * 5, 0);
    noStroke();
    emissiveMaterial(b.cleared ? 105 : b.color[0], b.cleared ? 219 : b.color[1], b.cleared ? 124 : b.color[2]);
    box(14);
    pop();

    pop();
  }
}

function drawStageArena(isNight) {
  noStroke();
  push();
  translate(20, 4, 0);
  ambientMaterial(isNight ? 36 : 63, isNight ? 72 : 130, isNight ? 66 : 82);
  box(520, 8, 300);
  pop();

  push();
  translate(35, 0.5, 0);
  ambientMaterial(201, 166, 121);
  box(380, 2, 90);
  pop();
}

function drawStageGuardian() {
  if (!guardian) return;
  push();
  translate(guardian.x, sin(frameCount * 0.05) * 2, guardian.z);
  noStroke();
  ambientMaterial(guardian.color[0], guardian.color[1], guardian.color[2]);
  push(); translate(0, -16, 0); cylinder(11, 32, 8); pop();
  push(); translate(0, -39, 0); sphere(13, 10, 10); pop();
  push();
  translate(0, -1, 0);
  rotateX(HALF_PI);
  noFill();
  stroke(activeBooth.cleared ? color(105, 219, 124) : color(255, 224, 102));
  strokeWeight(3);
  ellipse(0, 0, 44, 44);
  pop();
  pop();
}

function drawPlayer3D() {
  push();
  translate(player.x, -player.bob, player.z);
  rotateY(player.yaw);
  noStroke();

  ambientMaterial(60, 163, 99);
  push(); translate(0, -16, 0); box(16, 22, 12); pop();
  ambientMaterial(255, 223, 184);
  push(); translate(0, -34, 0); sphere(10, 12, 12); pop();
  ambientMaterial(36, 120, 66);
  push(); translate(0, -47, 0); cone(13, 15, 6); pop();
  pop();
}

function spawnStars3D(x, y, z) {
  for (let i = 0; i < 18; i++) {
    particles3D.push({
      x, y, z,
      vx: random(-3, 3), vy: random(-5, -1.5), vz: random(-3, 3),
      life: 55
    });
  }
}

function updateAndDrawParticles3D() {
  noStroke();
  for (let i = particles3D.length - 1; i >= 0; i--) {
    const p = particles3D[i];
    p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy += 0.14; p.life--;
    if (p.life <= 0) { particles3D.splice(i, 1); continue; }
    push();
    translate(p.x, p.y, p.z);
    emissiveMaterial(255, 212, 59);
    box(5);
    pop();
  }
}

// ---------------- DOM 介面 ----------------
function buildUI() {
  const style = document.createElement('style');
  style.textContent = `
    body { margin:0; overflow:hidden; font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif; }
    .p5-hud { position:fixed; top:16px; left:16px; right:16px; display:flex; justify-content:space-between; align-items:center; gap:10px; pointer-events:none; z-index:10; }
    .p5-hud-group { display:flex; gap:10px; align-items:center; pointer-events:auto; }
    .p5-pill { background:rgba(15,25,20,.82); color:#fff; padding:10px 16px; border-radius:999px; font-size:15px; }
    .p5-small-btn { background:#f5b942; color:#2f2006; border:none; padding:10px 16px; border-radius:999px; font-size:14px; font-weight:700; cursor:pointer; }
    .p5-prompt { position:fixed; left:50%; bottom:110px; transform:translateX(-50%); background:rgba(15,25,20,.82); color:#fff3bf; padding:8px 18px; border-radius:999px; font-size:14px; pointer-events:none; z-index:10; display:none; }
    .p5-dpad { position:fixed; left:18px; bottom:18px; display:grid; grid-template-columns:repeat(3,48px); gap:6px; z-index:10; }
    .p5-dpad button { width:48px; height:48px; border-radius:12px; border:none; background:rgba(15,25,20,.82); color:#fff; font-size:18px; cursor:pointer; }
    .p5-overlay { position:fixed; inset:0; background:rgba(10,18,14,.74); display:none; justify-content:center; align-items:center; padding:16px; z-index:20; }
    .p5-overlay.active { display:flex; }
    .p5-card { width:min(680px,100%); background:#fffdf5; color:#1f2e24; border-radius:22px; padding:26px; border:4px solid #4d8f5b; text-align:center; }
    .p5-card h1 { margin:0 0 10px; color:#2b6b3c; font-size:30px; }
    .p5-btn { background:#3d9e59; color:#fff; border:none; padding:12px 30px; border-radius:999px; font-size:19px; font-weight:700; cursor:pointer; }
    .p5-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; margin:16px 0; }
    .p5-opt { padding:13px 16px; border-radius:14px; border:2px solid #7ab287; background:#edf6ee; font-size:18px; text-align:left; cursor:pointer; }
    .p5-footer { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
    .p5-hint-btn { background:#f5b942; color:#352205; border:none; padding:10px 18px; border-radius:999px; font-size:15px; font-weight:700; cursor:pointer; }
    .p5-hint-btn:disabled { background:#c8ceca; color:#666; }
    .p5-msg { padding:10px 14px; border-radius:12px; color:#fff; font-weight:700; flex:1; text-align:left; }
    .p5-hint-box { margin-top:12px; padding:12px 14px; border-radius:12px; background:#fff0c3; color:#5a3808; text-align:left; display:none; }
  `;
  document.head.appendChild(style);

  const hud = createDiv().class('p5-hud');
  const leftGrp = createDiv().parent(hud).class('p5-hud-group');
  ui.hudLeft = createDiv().parent(leftGrp).class('p5-pill');
  ui.hudZone = createDiv().parent(leftGrp).class('p5-pill');
  const rightGrp = createDiv().parent(hud).class('p5-hud-group');
  ui.backLobbyBtn = createButton('回廣場').parent(rightGrp).class('p5-small-btn');
  ui.backLobbyBtn.mousePressed(enterLobby);
  ui.hud = hud.elt;

  ui.prompt = createDiv().class('p5-prompt');

  const dpad = createDiv().class('p5-dpad');
  createSpan().parent(dpad);
  const bF = createButton('▲').parent(dpad);
  createSpan().parent(dpad);
  const bL = createButton('◀').parent(dpad);
  const bB = createButton('▼').parent(dpad);
  const bR = createButton('▶').parent(dpad);
  ui.dpad = dpad.elt;
  const bindHold = (btn, keyName) => {
    btn.elt.onpointerdown = () => touchMove[keyName] = true;
    btn.elt.onpointerup = btn.elt.onpointerleave = () => touchMove[keyName] = false;
  };
  bindHold(bF, 'f'); bindHold(bB, 'b'); bindHold(bL, 'l'); bindHold(bR, 'r');

  const titleOv = createDiv().class('p5-overlay');
  const titleCard = createDiv().parent(titleOv).class('p5-card');
  createElement('h1', '英語單字大冒險（3D 廣場大廳）').parent(titleCard);
  createP('廣場中央出發，用 WASD / 方向鍵自由走動到三座傳送門挑選關卡！').parent(titleCard);
  const startBtn = createButton('進入廣場').parent(titleCard).class('p5-btn');
  startBtn.mousePressed(() => { resetAll(); enterLobby(); });
  ui.titleOv = titleOv.elt;

  const quizOv = createDiv().class('p5-overlay');
  const quizCard = createDiv().parent(quizOv).class('p5-card');
  ui.quizMeta = createDiv().parent(quizCard).style('text-align:left;font-weight:700;color:#3c7a4c;');
  ui.quizQ = createDiv().parent(quizCard).style('text-align:left;font-size:22px;font-weight:700;margin-top:6px;');
  ui.optGrid = createDiv().parent(quizCard).class('p5-grid');
  const footer = createDiv().parent(quizCard).class('p5-footer');
  ui.feedback = createDiv().parent(footer).class('p5-msg').style('display:none');
  ui.hintBtn = createButton('🦉 提示').parent(footer).class('p5-hint-btn');
  ui.hintBtn.mousePressed(triggerHint);
  ui.hintBox = createDiv().parent(quizCard).class('p5-hint-box');
  ui.quizOv = quizOv.elt;

  const endOv = createDiv().class('p5-overlay');
  const endCard = createDiv().parent(endOv).class('p5-card');
  ui.endTitle = createElement('h1').parent(endCard);
  ui.endSummary = createP().parent(endCard);
  const retryBtn = createButton('回廣場重玩').parent(endCard).class('p5-btn');
  retryBtn.mousePressed(() => { resetAll(); enterLobby(); });
  ui.endOv = endOv.elt;
}

function showOverlay(nextMode) {
  ui.titleOv.classList.toggle('active', nextMode === 'title');
  ui.quizOv.classList.toggle('active', nextMode === 'quiz');
  ui.endOv.classList.toggle('active', nextMode === 'win' || nextMode === 'lose');
  const showHud = nextMode === 'lobby' || nextMode === 'stage' || nextMode === 'quiz';
  ui.hud.style.display = showHud ? 'flex' : 'none';
  ui.dpad.style.display = (nextMode === 'lobby' || nextMode === 'stage') ? 'grid' : 'none';
  ui.prompt.elt.style.display = nextMode === 'lobby' ? 'block' : 'none';
  ui.backLobbyBtn.elt.style.display = nextMode === 'stage' ? 'inline-block' : 'none';
}

function updateHUD() {
  const h = '❤️'.repeat(hearts) + '🤍'.repeat(3 - hearts);
  const clearedCount = booths.filter(b => b.cleared).length;
  ui.hudLeft.html(`${h}  分數: ${score}  完成: ${clearedCount}/3`);
  ui.hudZone.html(mode === 'lobby' ? '魔法森林廣場（自由走動）' : (activeBooth ? activeBooth.title : '廣場'));
}

function openQuizUI() {
  const q = guardian.questions[qIndex];
  lockedAnswer = false;
  showingHint = false;
  ui.quizMeta.html(`${guardian.name}（第 ${qIndex + 1} / ${guardian.questions.length} 題）`);
  ui.quizQ.html(q.question);
  ui.feedback.elt.style.display = 'none';
  ui.hintBox.elt.style.display = 'none';
  ui.hintBtn.elt.disabled = hintsLeft <= 0;
  ui.hintBtn.html(hintsLeft > 0 ? `🦉 提示 (剩 ${hintsLeft} 次)` : '🦉 提示已用完');

  ui.optGrid.html('');
  q.options.forEach((opt, idx) => {
    const b = createButton(`${idx + 1}. ${opt}`).parent(ui.optGrid).class('p5-opt');
    b.mousePressed(() => submitAnswer(idx));
  });
  showOverlay('quiz');
}

function submitAnswer(optIndex) {
  if (mode !== 'quiz' || lockedAnswer) return;
  lockedAnswer = true;
  const q = guardian.questions[qIndex];
  ui.feedback.elt.style.display = 'block';

  if (q.options[optIndex] === q.answer) {
    score += 10;
    ui.feedback.elt.style.background = '#32a555';
    ui.feedback.html('太棒了！答對 +10 分 ✨');
    spawnStars3D(player.x, -55, player.z);
  } else {
    hearts = max(0, hearts - 1);
    ui.feedback.elt.style.background = '#cd4141';
    ui.feedback.html(`答錯了，正確答案是：${q.answer}`);
  }
  updateHUD();

  setTimeout(() => {
    if (hearts <= 0) {
      mode = 'lose';
      ui.endTitle.html('能量耗盡，再試一次吧！');
      ui.endSummary.html(`最終分數：${score} 分 | 完成關卡：${booths.filter(b => b.cleared).length}/3`);
      showOverlay('lose');
      return;
    }

    qIndex++;
    if (qIndex < guardian.questions.length) {
      openQuizUI();
    } else {
      activeBooth.cleared = true;
      if (booths.every(b => b.cleared)) {
        mode = 'win';
        ui.endTitle.html('恭喜全破！點亮智慧之星！');
        ui.endSummary.html(`最終分數：${score} 分 | 剩餘愛心：${hearts}`);
        showOverlay('win');
      } else {
        enterLobby();
      }
    }
  }, 1250);
}

function triggerHint() {
  if (mode !== 'quiz' || lockedAnswer || showingHint || hintsLeft <= 0) return;
  hintsLeft--;
  showingHint = true;
  const q = guardian.questions[qIndex];
  ui.hintBox.html(`小貓頭鷹提示：${q.hint}`);
  ui.hintBox.elt.style.display = 'block';
  ui.hintBtn.elt.disabled = true;
  ui.hintBtn.html(hintsLeft > 0 ? `🦉 提示 (剩 ${hintsLeft} 次)` : '🦉 提示已用完');
}

function keyPressed() {
  if (mode === 'lobby' && (key === 'e' || key === 'E')) {
    for (const b of booths) {
      if (dist(player.x, player.z, b.x, b.z) < 88) {
        enterBooth(b.id);
        break;
      }
    }
  } else if (mode === 'quiz' && !lockedAnswer) {
    if (key === '1') submitAnswer(0);
    if (key === '2') submitAnswer(1);
    if (key === '3') submitAnswer(2);
    if (key === '4') submitAnswer(3);
    if (key === ' ') triggerHint();
  } else if (mode === 'title' && keyCode === ENTER) {
    resetAll();
    enterLobby();
  }
}

function mousePressed() {
  isDragging = true;
  lastPointerX = mouseX;
}

function mouseDragged() {
  if (!isDragging || (mode !== 'lobby' && mode !== 'stage')) return;
  camYaw -= (mouseX - lastPointerX) * 0.008;
  lastPointerX = mouseX;
}

function mouseReleased() {
  isDragging = false;
}
