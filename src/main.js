import { inject } from '@vercel/analytics';
import {
  createInitialState,
  cloneState,
  getLegalMoves,
  applyMove,
  chooseAIMove,
  chooseBestMoveForPlayer,
} from './game/adjiRules.js';
import { AdjiScene3D } from './game/scene3d.js';
import { audio } from './game/audio.js';
import { MAPS, BOARDS, resolveChoice } from './game/themes.js';
import { OnlineRoom } from './game/online.js';
import {
  CHALLENGES,
  TROPHIES,
  STORY_CHAPTERS,
  HAND_ITEMS,
  loadProfile,
  saveProfile,
  getLevelInfo,
} from './game/progression.js';

// Enable Vercel Web Analytics for real-time visitor tracking
try { inject(); } catch {}

const STORAGE_KEY = 'adji_benin_3d_stats_v1';
const STRATEGY_ADVISOR_ID = 'skill_strategic_advisor';

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        wins: parsed.wins || 0,
        streak: parsed.streak || 0,
        bestCapture: parsed.bestCapture || 0,
        played: parsed.played || 0,
        coins: typeof parsed.coins === 'number' ? parsed.coins : 100,
      };
    }
  } catch {}
  return { wins: 0, streak: 0, bestCapture: 0, played: 0, coins: 100 };
}

function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

// DOM refs
const canvas = document.getElementById('game-canvas');
const pitLabelsEl = document.getElementById('pit-labels');
const hud = document.getElementById('hud');
const menuOverlay = document.getElementById('menu-overlay');
const rulesOverlay = document.getElementById('rules-overlay');
const victoryOverlay = document.getElementById('victory-overlay');
const comboToast = document.getElementById('combo-toast');
const comboTitle = document.getElementById('combo-title');
const comboSub = document.getElementById('combo-sub');

const p0ScoreEl = document.getElementById('p0-score');
const p1ScoreEl = document.getElementById('p1-score');
const p0NameEl = document.getElementById('p0-name');
const p1NameEl = document.getElementById('p1-name');
const p0StatusEl = document.getElementById('p0-status');
const p1StatusEl = document.getElementById('p1-status');
const p0Card = document.getElementById('score-card-p0');
const p1Card = document.getElementById('score-card-p1');
const turnTextEl = document.getElementById('turn-text');
const turnTimerEl = document.getElementById('turn-timer');
const btnUndo = document.getElementById('btn-undo');
const btnStrategyAdvisor = document.getElementById('btn-strategy-advisor');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResumeSaved = document.getElementById('btn-resume-saved');

function initNewYearCountdown() {
  const banner = document.getElementById('new-year-banner');
  const message = document.getElementById('new-year-message');
  const clock = document.getElementById('new-year-clock');
  if (!banner || !message || !clock) return;

  const newYear = new Date(2027, 0, 1, 0, 0, 0, 0);
  const celebrationEnds = new Date(2027, 0, 2, 0, 0, 0, 0);
  const pad = (number) => String(number).padStart(2, '0');

  const update = () => {
    const now = new Date();
    const remaining = newYear.getTime() - now.getTime();

    if (remaining > 0) {
      const totalSeconds = Math.floor(remaining / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      message.textContent = 'Nouvel an 2027 dans';
      clock.textContent = days > 0
        ? `${days} j ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
        : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
      return true;
    }

    if (now < celebrationEnds) {
      banner.classList.add('is-celebrating');
      message.textContent = 'Bonne année 2027 !';
      clock.textContent = '✨';
      return true;
    }

    banner.hidden = true;
    return false;
  };

  if (!update()) return;
  const timer = window.setInterval(() => {
    if (!update()) window.clearInterval(timer);
  }, 1000);
}

initNewYearCountdown();

let chronoInterval = null;
let chronoFastInterval = null;
let chronoSeconds = 15;
let chronoAlt = false;

function stopChrono() {
  if (chronoInterval) {
    clearInterval(chronoInterval);
    chronoInterval = null;
  }
  if (chronoFastInterval) {
    clearInterval(chronoFastInterval);
    chronoFastInterval = null;
  }
  if (turnTimerEl) {
    turnTimerEl.classList.add('hidden');
    turnTimerEl.classList.remove('urgent');
  }
}

function startChronoIfNeeded() {
  stopChrono();
  if (gameMode !== 'chrono' || state.gameOver || isPaused || busy) return;

  chronoSeconds = 15;
  chronoAlt = false;
  if (turnTimerEl) {
    turnTimerEl.textContent = `⏱ ${chronoSeconds}s`;
    turnTimerEl.classList.remove('hidden', 'urgent');
  }
  audio.playClockTick(false, chronoAlt);

  chronoInterval = setInterval(() => {
    if (isPaused || state.gameOver || busy || gameMode !== 'chrono') {
      stopChrono();
      return;
    }
    chronoSeconds--;
    chronoAlt = !chronoAlt;
    const isUrgent = chronoSeconds <= 5 && chronoSeconds > 0;
    if (turnTimerEl) {
      turnTimerEl.textContent = `⏱ ${Math.max(0, chronoSeconds)}s`;
      turnTimerEl.classList.toggle('urgent', isUrgent);
    }
    if (isUrgent) {
      audio.playClockTick(true, chronoAlt);
      if (!chronoFastInterval) {
        // Accelerated extra mid-second tic-tac during final 5 seconds!
        chronoFastInterval = setInterval(() => {
          if (isPaused || state.gameOver || busy || chronoSeconds <= 0 || chronoSeconds > 5) {
            clearInterval(chronoFastInterval);
            chronoFastInterval = null;
            return;
          }
          setTimeout(() => {
            if (!isPaused && !state.gameOver && !busy && chronoSeconds > 0 && chronoSeconds <= 5) {
              audio.playClockTick(true, !chronoAlt);
            }
          }, 260);
        }, 1000);
      }
    } else if (chronoSeconds > 5) {
      audio.playClockTick(false, chronoAlt);
    }

    if (chronoSeconds <= 0) {
      stopChrono();
      if (state.turn === 0) {
        const legal = getLegalMoves(state, state.turn);
        if (legal.length > 0) {
          const autoPit = legal[Math.floor(Math.random() * legal.length)];
          showCombo('TEMPS ÉCOULÉ !', 'Coup joué automatiquement');
          executeMove(autoPit);
        }
      }
    }
  }, 1000);
}

// Create 12 reusable DOM badges for projected pit seed counters
const badgeEls = [];
for (let i = 0; i < 12; i++) {
  const el = document.createElement('div');
  el.className = 'pit-badge';
  el.textContent = '4';
  pitLabelsEl.appendChild(el);
  badgeEls.push(el);
}

// App State
let stats = loadStats();
let profile = loadProfile();
let gameMode = 'ai'; // 'ai' | 'pvp' | 'online'
let aiLevel = 'apprenti'; // 'apprenti' | 'ancien' | 'roi'
let onlineRole = null; // 'host' (player 0) | 'guest' (player 1)
let onlineConnected = false;
let onlineOpponentName = 'Adversaire';
let onlineMatchActive = false;
let onlineStartPending = false;
let selectedMapId = 'abomey'; // map id or 'random'
let selectedBoardId = 'iroko'; // board id or 'random'
let selectedTrophyMapId = 'abomey';
let activeMap = MAPS[0];
let activeBoard = BOARDS[0];
let state = createInitialState();
let historyStack = [];
let busy = false;
let isPaused = false;
let hasActiveMatch = false;
let advisorHintPit = -1;
let toastTimer = null;
let rewardNoticeTimer = null;
let rewardNoticeQueue = [];
let rewardNoticeActive = false;
let rewardNoticeEndAt = 0;
const REWARD_NOTICE_MS = 3200;

function levelLabel(level) {
  if (level === 'apprenti') return 'Apprenti';
  if (level === 'ancien') return 'Ancien';
  return "Roi d'Abomey";
}

function setOpponentAvatar(src, label) {
  const avatar = document.getElementById('p1-avatar');
  if (!avatar) return;
  if (avatar.getAttribute('src') !== src) avatar.src = src;
  avatar.alt = `Emblème du mode ${label}`;
}

function getLocalPlayerName() {
  return String(profile.name || '').trim().slice(0, 16) || 'Joueur';
}

function getPlayerNameForSide(playerIndex) {
  if (gameMode === 'ai') return playerIndex === 0 ? getLocalPlayerName() : levelLabel(aiLevel);
  if (gameMode === 'online') {
    const myPlayer = onlineRole === 'guest' ? 1 : 0;
    return playerIndex === myPlayer ? getLocalPlayerName() : onlineOpponentName;
  }
  return playerIndex === 0 ? getLocalPlayerName() : 'Joueur 2';
}

function getGameModeLabel() {
  if (gameMode === 'ai') return levelLabel(aiLevel);
  if (gameMode === 'online') return 'Duel en ligne';
  if (gameMode === 'chrono') return 'Chrono';
  return 'Duel local';
}

function updateStatsUI() {
  document.getElementById('stat-wins').textContent = stats.wins;
  document.getElementById('stat-streak').textContent = stats.streak;
  document.getElementById('stat-best').textContent = stats.bestCapture;
  const statCoins = document.getElementById('stat-coins');
  const hudCoins = document.getElementById('hud-coins-val');
  const headerCoins = document.getElementById('header-coins-val');
  if (statCoins) statCoins.textContent = stats.coins;
  if (hudCoins) hudCoins.textContent = stats.coins;
  if (headerCoins) headerCoins.textContent = stats.coins;
  const shopCoins = document.getElementById('shop-coins-badge');
  if (shopCoins) shopCoins.innerHTML = `<img class="cauri-icon" src="/cauri-token.svg" alt="" /> ${stats.coins} cauris`;
  renderProfileUI();
  renderShopUI();
}

function renderShopUI() {
  const list = document.getElementById('shop-list');
  if (!list) return;
  list.innerHTML = '';

  const ownedBoards = profile.ownedBoards || [];
  const ownedMaps = profile.ownedMaps || [];
  const ownedItems = profile.ownedItems || [];

  const catalog = [];
  BOARDS.filter((b) => b.shopPrice).forEach((b) => {
    catalog.push({
      type: 'board',
      id: b.id,
      icon: b.icon,
      title: `Plateau ${b.name}`,
      desc: 'Nouveau bois précieux pour votre plateau d’Adji',
      price: b.shopPrice,
      owned: ownedBoards.includes(b.id),
    });
  });
  MAPS.filter((m) => m.shopPrice).forEach((m) => {
    catalog.push({ type: 'map', id: m.id, icon: m.icon, title: m.name,
      desc: m.id === 'kpassè' ? 'Forêt ancienne, grands arbres et pierres moussues' : 'Cour en terre et symbole stylisé de Dan',
      price: m.shopPrice, owned: ownedMaps.includes(m.id) });
  });
  catalog.push({
    type: 'skill',
    uid: STRATEGY_ADVISOR_ID,
    icon: '🧠',
    title: 'Conseil stratégique',
    desc: 'Révèle un coup conseillé par l’algorithme en Ancien, Roi et Chrono.',
    price: 2000,
    owned: ownedItems.includes(STRATEGY_ADVISOR_ID),
  });
  [
    ['bracelet', HAND_ITEMS.bracelets, 'Bracelet'],
    ['ring', HAND_ITEMS.rings, 'Bague'],
    ['sleeve', HAND_ITEMS.sleeves, 'Pagne'],
    ['nail', HAND_ITEMS.nails, 'Vernis'],
  ].forEach(([catKey, items, label]) => {
    items.filter((i) => i.shopPrice).forEach((item) => {
      const uid = `${catKey}_${item.id}`;
      catalog.push({
        type: 'item',
        catKey,
        id: item.id,
        uid,
        icon: catKey === 'ring' ? '💍' : catKey === 'bracelet' ? '📿' : catKey === 'sleeve' ? '👘' : '✨',
        title: `${label} ${item.name}`,
        desc: 'Décoration exclusive pour votre main 3D',
        price: item.shopPrice,
        owned: ownedItems.includes(uid),
      });
    });
  });

  catalog.forEach((entry) => {
    const card = document.createElement('div');
    card.className = `shop-card ${entry.owned ? 'owned' : ''}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `shop-buy-btn ${entry.owned ? 'owned' : ''}`;
    if (entry.owned) {
      btn.textContent = '✓ Acheté';
      btn.disabled = true;
    } else {
      btn.innerHTML = `<img class="cauri-icon" src="/cauri-token.svg" alt="" /> ${entry.price} cauris`;
      btn.disabled = stats.coins < entry.price;
      btn.addEventListener('click', () => {
        if (stats.coins < entry.price) return;
        audio.playTap();
        stats.coins -= entry.price;
        if (entry.type === 'board') {
          profile.ownedBoards = [...(profile.ownedBoards || []), entry.id];
          selectedBoardId = entry.id;
          scene3D.applyBoardTheme(BOARDS.find((b) => b.id === entry.id));
        } else if (entry.type === 'map') {
          profile.ownedMaps = [...(profile.ownedMaps || []), entry.id];
          selectedMapId = entry.id;
          scene3D.applyMapTheme(MAPS.find((m) => m.id === entry.id));
          syncTrophiesForMap(entry.id);
        } else if (entry.type === 'skill') {
          profile.ownedItems = [...(profile.ownedItems || []), entry.uid];
        } else {
          profile.ownedItems = [...(profile.ownedItems || []), entry.uid];
          profile.handCustom[entry.catKey] = entry.id;
          applyHandCustomTo3D();
        }
        saveStats(stats);
        saveProfile(profile);
        syncChipUI();
        updateStatsUI();
        showCombo('ACHETÉ !', entry.type === 'skill' ? 'Conseil stratégique débloqué !' : `${entry.title} équipé !`);
      });
    }
    const subtitle = entry.type === 'board'
      ? 'Plateau royal'
      : entry.type === 'map'
      ? 'Nouvel environnement'
      : entry.type === 'skill'
      ? 'Compétence · Ancien · Roi · Chrono'
      : 'Main 3D';
    card.innerHTML = `<div class="shop-big-icon">${entry.icon}</div>
      <div class="shop-card-title">${entry.title}</div>
      <div class="shop-card-sub">${subtitle}</div>
      ${entry.type === 'skill' ? `<div class="shop-card-desc">${entry.desc}</div>` : ''}`;
    card.appendChild(btn);
    list.appendChild(card);
  });
}

function applyHandCustomTo3D() {
  const hc = profile.handCustom;
  scene3D.applyHandCustomization({
    gender: hc.gender,
    braceletItem: HAND_ITEMS.bracelets.find((x) => x.id === hc.bracelet) || HAND_ITEMS.bracelets[0],
    ringItem: HAND_ITEMS.rings.find((x) => x.id === hc.ring) || HAND_ITEMS.rings[0],
    sleeveItem: HAND_ITEMS.sleeves.find((x) => x.id === hc.sleeve) || HAND_ITEMS.sleeves[0],
    nailItem: HAND_ITEMS.nails.find((x) => x.id === hc.nail) || HAND_ITEMS.nails[0],
  });
}

function renderProfileUI() {
  const nameInput = document.getElementById('profile-name-input');
  const rankBadge = document.getElementById('profile-rank-badge');
  const rankTitle = document.getElementById('profile-rank-title');
  const xpFill = document.getElementById('profile-xp-fill');
  const xpText = document.getElementById('profile-xp-text');
  if (!rankBadge) return;

  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = profile.name || 'Joueur';
  }
  const lvl = getLevelInfo(profile.xp);
  rankBadge.textContent = `Niv. ${lvl.level}`;
  const headerRank = document.getElementById('header-rank-num');
  if (headerRank) headerRank.textContent = `Niv. ${lvl.level}`;
  rankTitle.textContent = lvl.title;
  xpFill.style.width = `${lvl.pct}%`;
  xpText.textContent = `${profile.xp} / ${lvl.nextXp} XP`;

  // Render Challenges
  const chList = document.getElementById('challenges-list');
  if (chList) {
    chList.innerHTML = '';
    CHALLENGES.forEach((ch) => {
      const val = Math.min(ch.goal, profile[ch.progressKey] || 0);
      const done = val >= ch.goal;
      const el = document.createElement('div');
      el.className = `prog-card ${done ? 'done' : ''}`;
      el.innerHTML = `<div class="prog-icon">${ch.icon}</div>
        <div class="prog-body">
          <div class="prog-title">${ch.title} ${done ? '✓' : `(${val}/${ch.goal})`}</div>
          <div class="prog-desc">${ch.desc}</div>
          <div class="prog-reward">+${ch.rewardCoins} 🪙  •  +${ch.rewardXp} XP</div>
        </div>`;
      chList.appendChild(el);
    });
  }

  // Render Trophies
  const trGrid = document.getElementById('trophies-grid');
  if (trGrid) {
    trGrid.innerHTML = '';
    TROPHIES.forEach((t) => {
      const ok = t.unlock(profile);
      const el = document.createElement('div');
      el.className = `trophy-tile ${ok ? 'unlocked' : ''}`;
      el.title = t.desc;
      el.innerHTML = `${ok ? `<span class="trophy-art trophy-art-card" data-trophy="${t.id}" role="img" aria-label="${t.title}"></span>` : '<span class="trophy-lock">🔒</span>'}<strong>${t.title}</strong>`;
      trGrid.appendChild(el);
    });
  }
  renderTrophyDecorationUI();

  // Render True Story Chapters
  const stList = document.getElementById('story-list');
  if (stList) {
    stList.innerHTML = '';
    STORY_CHAPTERS.forEach((ch) => {
      const ok = ch.unlock(profile);
      const el = document.createElement('div');
      el.className = `prog-card ${ok ? '' : 'locked'}`;
      el.innerHTML = `<div class="prog-icon">${ok ? '📜' : '🔒'}</div>
        <div class="prog-body">
          <div class="prog-title">${ch.title}</div>
          <div class="prog-desc">${ok ? ch.text : `Condition : ${ch.req}`}</div>
        </div>`;
      stList.appendChild(el);
    });
  }

  // Render Hand Customization (Homme/Femme + earned accessories)
  const btnHomme = document.getElementById('btn-hand-homme');
  const btnFemme = document.getElementById('btn-hand-femme');
  btnHomme?.classList.toggle('active', profile.handCustom.gender === 'homme');
  btnFemme?.classList.toggle('active', profile.handCustom.gender === 'femme');

  const hList = document.getElementById('hand-custom-list');
  if (hList) {
    hList.innerHTML = '';
    const cats = [
      { key: 'bracelet', label: 'Bracelets', items: HAND_ITEMS.bracelets },
      { key: 'ring', label: 'Bagues', items: HAND_ITEMS.rings },
      { key: 'sleeve', label: 'Pagnes / Manches', items: HAND_ITEMS.sleeves },
      ...(profile.handCustom.gender === 'femme'
        ? [{ key: 'nail', label: 'Ongles / Vernis', items: HAND_ITEMS.nails }]
        : []),
    ];
    cats.forEach((cat) => {
      const h = document.createElement('div');
      h.className = 'custom-cat-title';
      h.textContent = cat.label;
      hList.appendChild(h);

      const row = document.createElement('div');
      row.className = 'custom-chip-row';
      cat.items.forEach((item) => {
        const unlocked = item.unlock(profile);
        const selected = profile.handCustom[cat.key] === item.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `custom-item-btn ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
        btn.innerHTML = `${unlocked ? '' : '🔒 '}${item.name}<small>${unlocked ? (selected ? 'Équipé' : 'Toucher pour équiper') : item.reqText}</small>`;
        btn.addEventListener('click', () => {
          if (!unlocked) return;
          audio.playTap();
          profile.handCustom[cat.key] = item.id;
          saveProfile(profile);
          applyHandCustomTo3D();
          renderProfileUI();
        });
        row.appendChild(btn);
      });
      hList.appendChild(row);
    });
  }
}

function renderTrophyDecorationUI() {
  const mapSelect = document.getElementById('trophy-decor-map');
  const list = document.getElementById('trophy-decor-list');
  if (!mapSelect || !list) return;

  mapSelect.innerHTML = MAPS.map((map) =>
    `<option value="${map.id}">${map.icon} ${map.name}</option>`
  ).join('');
  if (!MAPS.some((map) => map.id === selectedTrophyMapId)) selectedTrophyMapId = MAPS[0].id;
  mapSelect.value = selectedTrophyMapId;

  const placed = Array.isArray(profile.trophyDecorations?.[selectedTrophyMapId])
    ? profile.trophyDecorations[selectedTrophyMapId]
    : [];
  list.innerHTML = '';
  TROPHIES.forEach((t) => {
    const unlocked = t.unlock(profile);
    const isPlaced = placed.includes(t.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `trophy-decor-btn ${isPlaced ? 'placed' : ''} ${unlocked ? '' : 'locked'}`;
    btn.disabled = !unlocked;
    btn.setAttribute('aria-pressed', String(isPlaced));
    btn.innerHTML = `${unlocked ? `<span class="trophy-art trophy-art-picker" data-trophy="${t.id}" role="img" aria-label="${t.title}"></span>` : '<span class="trophy-lock">🔒</span>'}<span>${t.title}</span><small>${unlocked ? (isPlaced ? 'Retirer du décor' : 'Placer sur cette carte') : t.desc}</small>`;
    btn.addEventListener('click', () => {
      if (!unlocked) return;
      const next = new Set(placed);
      if (next.has(t.id)) next.delete(t.id);
      else next.add(t.id);
      profile.trophyDecorations = { ...(profile.trophyDecorations || {}), [selectedTrophyMapId]: [...next] };
      saveProfile(profile);
      scene3D.setTrophyDecorations(selectedTrophyMapId, [...next]);
      renderTrophyDecorationUI();
    });
    list.appendChild(btn);
  });
  scene3D.setTrophyDecorations(selectedTrophyMapId, placed);
}

function syncTrophiesForMap(mapId) {
  scene3D.setTrophyDecorations(mapId, profile.trophyDecorations?.[mapId] || []);
}

function recordProgressionMatch(wonByP0, isDraw) {
  const prevLvl = getLevelInfo(profile.xp).level;
  const unlockedBefore = new Set(TROPHIES.filter((t) => t.unlock(profile)).map((t) => t.id));
  const rewardNotices = [];
  profile.played += 1;
  profile.xp += 35;

  if (state.maxCapture[0] > profile.bestCapture) {
    profile.bestCapture = state.maxCapture[0];
  }
  if (state.maxCapture[0] >= 4) {
    profile.rafles4 += 1;
  }

  if (wonByP0) {
    profile.wins += 1;
    profile.streak += 1;
    if (profile.streak > profile.bestStreak) profile.bestStreak = profile.streak;
    profile.xp += aiLevel === 'roi' ? 140 : aiLevel === 'ancien' ? 90 : 55;
    if (activeMap.id === 'amazone') profile.winsAmazone += 1;
    if (activeMap.id === 'pendjari') profile.winsPendjari += 1;
    if (gameMode === 'ai' && aiLevel === 'ancien') profile.winsAncien += 1;
    if (gameMode === 'ai' && aiLevel === 'roi') profile.winsRoi += 1;
  } else if (!isDraw) {
    profile.streak = 0;
  }

  // Check & automatically claim newly completed challenges!
  CHALLENGES.forEach((ch) => {
    if (
      !profile.claimedChallenges.includes(ch.id) &&
      (profile[ch.progressKey] || 0) >= ch.goal
    ) {
      profile.claimedChallenges.push(ch.id);
      stats.coins += ch.rewardCoins;
      profile.xp += ch.rewardXp;
      rewardNotices.push({ title: 'DÉFI ACCOMPLI !', sub: `${ch.title} · +${ch.rewardCoins} cauris · +${ch.rewardXp} XP`, icon: '🎁' });
    }
  });

  const newLvl = getLevelInfo(profile.xp).level;
  if (newLvl > prevLvl) {
    rewardNotices.unshift({ title: `NIVEAU ${newLvl} !`, sub: getLevelInfo(profile.xp).title, icon: '⭐' });
  }
  TROPHIES.filter((t) => !unlockedBefore.has(t.id) && t.unlock(profile)).forEach((t) => {
    rewardNotices.push({ title: 'TROPHÉE DÉBLOQUÉ !', sub: t.title, trophyId: t.id, icon: t.icon });
  });
  saveProfile(profile);
  saveStats(stats);
  renderProfileUI();
  queueRewardNotices(rewardNotices);
}

function addCoins(amount) {
  if (amount <= 0) return;
  stats.coins += amount;
  saveStats(stats);
  updateStatsUI();
}

function showCombo(title, sub, duration = 1550) {
  clearTimeout(toastTimer);
  comboTitle.textContent = title;
  comboSub.textContent = sub;
  comboToast.classList.remove('hidden');
  // Restart animation
  comboToast.style.animation = 'none';
  comboToast.offsetHeight;
  comboToast.style.animation = '';
  toastTimer = setTimeout(() => {
    comboToast.classList.add('hidden');
  }, duration);
}

function queueRewardNotices(notices) {
  rewardNoticeQueue.push(...notices);
  if (rewardNoticeActive || !rewardNoticeQueue.length) return;
  showNextRewardNotice();
}

function showNextRewardNotice() {
  const banner = document.getElementById('reward-banner');
  const art = document.getElementById('reward-art');
  const next = rewardNoticeQueue.shift();
  if (!next) {
    banner?.classList.add('hidden');
    rewardNoticeActive = false;
    rewardNoticeTimer = null;
    updateHUD();
    return;
  }

  rewardNoticeActive = true;
  rewardNoticeEndAt = Date.now() + REWARD_NOTICE_MS;
  document.getElementById('reward-title').textContent = next.title;
  document.getElementById('reward-sub').textContent = next.sub;
  if (art) {
    art.className = next.trophyId ? 'reward-art trophy-art' : 'reward-art';
    if (next.trophyId) art.dataset.trophy = next.trophyId;
    else delete art.dataset.trophy;
    art.textContent = next.trophyId ? '' : next.icon || '🏆';
  }
  banner?.classList.remove('hidden');
  updateHUD();
  rewardNoticeTimer = setTimeout(showNextRewardNotice, REWARD_NOTICE_MS);
}

function getRewardNoticeRemainingMs() {
  if (!rewardNoticeActive) return 0;
  return Math.max(0, rewardNoticeEndAt - Date.now()) + rewardNoticeQueue.length * REWARD_NOTICE_MS;
}

// Initialize 3D Scene
function haptic(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {}
}

const scene3D = new AdjiScene3D(canvas, {
  onPitClick: (pitIndex) => {
    haptic(14);
    handleHumanMove(pitIndex);
  },
  onSeedDrop: () => {
    audio.playSeedDrop();
    haptic(6);
  },
  onSeedPickup: () => {
    audio.playSeedPickup();
    haptic(10);
  },
  onCaptureBurst: (count, player) => {
    audio.playCapture(count);
    const label =
      count >= 7
        ? 'RAFLE ROYALE !'
        : count >= 5
        ? 'GRANDE PRISE !'
        : count >= 4
        ? 'RAFLE !'
        : 'PRISE !';
    const bonusCoins = player === 0 || gameMode === 'pvp' ? (count >= 4 ? 15 : 5) : 0;
    if (bonusCoins > 0) addCoins(bonusCoins);
    const who =
      gameMode === 'ai'
        ? player === 0
          ? `+${count} graines  •  +${bonusCoins} 🪙`
          : `+${count} graines pour ${levelLabel(aiLevel)}`
        : `+${count} graines pour Joueur ${player + 1}`;
    showCombo(label, who);
    if (player === 0 && count >= 5 && profile.bestCapture < 5) {
      profile.bestCapture = count;
      saveProfile(profile);
      renderProfileUI();
      queueRewardNotices([{ title: 'TROPHÉE DÉBLOQUÉ !', sub: 'Main d’Or', trophyId: 't_rafle', icon: '✨' }]);
    }
  },
  onLabelsUpdate: (projected) => {
    const show = !hud.classList.contains('hidden');
    for (const item of projected) {
      const el = badgeEls[item.index];
      el.style.display = show ? 'flex' : 'none';
      el.style.left = `${item.x}px`;
      el.style.top = `${item.y}px`;
      el.innerHTML =
        item.capHint > 0
          ? `${item.count}<span class="pit-cap-tag">+${item.capHint}</span>`
          : `${item.count}`;
      el.classList.toggle('empty', item.count === 0);
      el.classList.toggle('legal', item.legal);
      el.classList.toggle('has-cap', item.capHint > 0);
      el.classList.toggle('hovered', item.hovered && item.legal);
    }
  },
});

scene3D.syncState(state);

function updateHUD() {
  p0ScoreEl.textContent = state.stores[0];
  p1ScoreEl.textContent = state.stores[1];

  const isP0Turn = state.turn === 0;
  p0Card.classList.toggle('active', isP0Turn && !state.gameOver);
  p1Card.classList.toggle('active', !isP0Turn && !state.gameOver);

  if (gameMode === 'ai') {
    p0NameEl.textContent = getLocalPlayerName();
    p1NameEl.textContent = levelLabel(aiLevel);
    setOpponentAvatar(`/mode-${aiLevel}-emblem.jpg`, levelLabel(aiLevel));
    p0StatusEl.textContent = isP0Turn ? 'Votre tour' : 'En attente';
    p1StatusEl.textContent = !isP0Turn ? 'Réfléchit…' : 'En attente';
    turnTextEl.textContent = isP0Turn ? 'À vous de jouer' : `${levelLabel(aiLevel)} joue…`;
  } else if (gameMode === 'online') {
    const myPlayer = onlineRole === 'guest' ? 1 : 0;
    const isMyTurn = state.turn === myPlayer;
    p0NameEl.textContent = getPlayerNameForSide(0);
    p1NameEl.textContent = getPlayerNameForSide(1);
    setOpponentAvatar('/mode-online-emblem.svg', 'En ligne');
    p0StatusEl.textContent = isP0Turn ? 'Joue…' : 'En attente';
    p1StatusEl.textContent = !isP0Turn ? 'Joue…' : 'En attente';
    turnTextEl.textContent = isMyTurn ? 'À vous de jouer !' : 'Tour de l’adversaire…';
  } else {
    p0NameEl.textContent = getLocalPlayerName();
    p1NameEl.textContent = 'Joueur 2';
    setOpponentAvatar(gameMode === 'chrono' ? '/mode-chrono-emblem.svg' : '/mode-duel-emblem.svg', gameMode === 'chrono' ? 'Chrono' : 'Duel local');
    p0StatusEl.textContent = isP0Turn ? 'Rangée du bas' : 'En attente';
    p1StatusEl.textContent = !isP0Turn ? 'Rangée du haut' : 'En attente';
    turnTextEl.textContent = isP0Turn ? 'Tour : Joueur 1' : 'Tour : Joueur 2';
  }

  btnUndo.classList.toggle(
    'hidden',
    historyStack.length === 0 || busy || rewardNoticeActive || state.gameOver || gameMode === 'online'
  );

  const myPlayer = gameMode === 'online' ? (onlineRole === 'guest' ? 1 : 0) : state.turn;
  const isHumanInputAllowed =
    !state.gameOver &&
    !busy &&
    !isPaused &&
    !rewardNoticeActive &&
    (gameMode === 'pvp' ||
      ((gameMode === 'ai' || gameMode === 'chrono') && state.turn === 0) ||
      (gameMode === 'online' && onlineConnected && state.turn === myPlayer));
  const legal = isHumanInputAllowed ? getLegalMoves(state, state.turn) : [];
  const apprenticeAssist = gameMode === 'ai' && aiLevel === 'apprenti';
  const advisorEligible =
    (gameMode === 'ai' && (aiLevel === 'ancien' || aiLevel === 'roi')) || gameMode === 'chrono';
  const advisorOwned = (profile.ownedItems || []).includes(STRATEGY_ADVISOR_ID);
  btnStrategyAdvisor?.classList.toggle('hidden', !advisorOwned || !advisorEligible || state.gameOver);
  if (btnStrategyAdvisor) {
    btnStrategyAdvisor.disabled = busy || isPaused || rewardNoticeActive || state.turn !== 0;
    btnStrategyAdvisor.textContent = advisorHintPit >= 0 ? '✦ Masquer conseil' : '✦ Conseil';
  }
  scene3D.setTurnContext(
    state.turn,
    legal,
    isHumanInputAllowed,
    apprenticeAssist || advisorHintPit >= 0,
    advisorHintPit
  );
  startChronoIfNeeded();
}

function applySelectedThemes() {
  activeMap = resolveChoice(MAPS, selectedMapId);
  activeBoard = resolveChoice(BOARDS, selectedBoardId);
  scene3D.applyMapTheme(activeMap);
  syncTrophiesForMap(activeMap.id);
  scene3D.applyBoardTheme(activeBoard);
}

const introHud = document.getElementById('intro-hud');
const introMapNameEl = document.getElementById('intro-map-name');
const introMatchupEl = document.getElementById('intro-matchup');
const btnSkipIntro = document.getElementById('btn-skip-intro');

btnSkipIntro?.addEventListener('click', () => {
  audio.playTap();
  scene3D.skipIntro();
});

async function startNewGame({ forceNew = false } = {}) {
  if (!forceNew && gameMode === 'online' && !onlineMatchActive) {
    if (!onlineConnected) {
      onlineStatusEl.textContent = onlineRole
        ? 'En attente de la connexion de l’adversaire…'
        : 'Créez un salon ou rejoignez celui de votre adversaire avant de jouer en ligne.';
      return;
    }
    if (onlineRole === 'guest') {
      onlineStatusEl.textContent = 'Vous êtes connecté. En attente du lancement par l’hôte…';
      return;
    }
    beginOnlineMatch();
    return;
  }

  // A live online game survives menu visits and mode browsing. Starting from
  // the menu returns to that game; only an explicit new online connection or
  // a completed/forfeited match may create a fresh state.
  if (!forceNew && onlineMatchActive && onlineConnected && hasActiveMatch && !state.gameOver) {
    gameMode = 'online';
    document.querySelectorAll('.mode-btn').forEach((button) => {
      button.classList.toggle('active', button.dataset.mode === 'online');
    });
    onlinePanel.classList.remove('hidden');
    resumeMatch();
    return;
  }

  scene3D.setLocalPerspectivePlayer(gameMode === 'online' && onlineRole === 'guest' ? 1 : 0);
  audio.ensureContext();
  audio.playTap();
  audio.resumeMusic();
  applySelectedThemes();

  state = createInitialState();
  advisorHintPit = -1;
  historyStack = [];
  busy = true;
  isPaused = false;
  hasActiveMatch = true;
  onlineMatchActive = gameMode === 'online' && onlineConnected;
  btnResumeSaved?.classList.add('hidden');
  pauseOverlay?.classList.add('hidden');
  scene3D.syncState(state);
  menuOverlay.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  hud.classList.add('hidden');

  // Show unhurried cinematic introducing the chosen Beninese map space!
  if (introMapNameEl) introMapNameEl.textContent = `${activeMap.icon} ${activeMap.name}`;
  if (introMatchupEl) {
    introMatchupEl.textContent =
      gameMode === 'ai'
        ? `${getLocalPlayerName()}  vs  ${levelLabel(aiLevel)}`
        : gameMode === 'online'
        ? `${getPlayerNameForSide(0)}  vs  ${getPlayerNameForSide(1)}`
        : `${getLocalPlayerName()}  vs  Joueur 2`;
  }
  introHud?.classList.remove('hidden');

  await scene3D.playMatchIntro(10.5);

  introHud?.classList.add('hidden');
  hud.classList.remove('hidden');
  busy = false;
  scene3D.triggerCoinFlip();
  updateHUD();
}

function handleGameOver() {
  const p0 = state.stores[0];
  const p1 = state.stores[1];
  const wonByP0 = state.winner === 0;
  const isDraw = state.winner === 'draw';
  const coinsBeforeRewards = stats.coins;

  if (gameMode === 'ai' || gameMode === 'online' || gameMode === 'chrono') {
    const myIdx = gameMode === 'online' && onlineRole === 'guest' ? 1 : 0;
    const iWon = state.winner === myIdx;
    const myMaxCap = state.maxCapture[myIdx];

    stats.played += 1;
    if (iWon) {
      stats.wins += 1;
      stats.streak += 1;
      const winBonus =
        gameMode === 'online' ? 120 : gameMode === 'chrono' ? 130 : aiLevel === 'roi' ? 200 : aiLevel === 'ancien' ? 100 : 50;
      stats.coins += winBonus + Math.min(stats.streak * 10, 50);
    } else if (!isDraw) {
      stats.streak = 0;
      stats.coins += 10; // Participation coin reward
    }
    if (myMaxCap > stats.bestCapture) {
      stats.bestCapture = myMaxCap;
    }
    saveStats(stats);
    recordProgressionMatch(iWon, isDraw);
    const coinsEarned = stats.coins - coinsBeforeRewards;
    if (coinsEarned > 0) {
      queueRewardNotices([{ title: 'CAURIS GAGNÉS !', sub: `+${coinsEarned} cauris ajoutés`, icon: '🪙' }]);
    }
    updateStatsUI();
  }

  audio.playVictory(gameMode === 'pvp' ? true : wonByP0);

  document.getElementById('victory-icon').textContent = isDraw ? '🤝' : wonByP0 ? '👑' : '🥁';
  document.getElementById('victory-title').textContent = isDraw
    ? 'ÉGALITÉ PARFAITE !'
    : gameMode === 'pvp'
    ? `JOUEUR ${state.winner + 1} GAGNE !`
    : wonByP0
    ? 'VICTOIRE ROYALE !'
    : 'DÉFAITE HONORABLE';
  document.getElementById('victory-subtitle').textContent = isDraw
    ? 'Deux grands stratèges se neutralisent.'
    : gameMode === 'pvp'
    ? "Quelle maîtrise de l'Adji !"
    : wonByP0
    ? `Vous avez vaincu ${levelLabel(aiLevel)} !`
    : `${levelLabel(aiLevel)} remporte la manche. Prenez votre revanche !`;

  document.getElementById('final-p0-name').textContent = getPlayerNameForSide(0);
  document.getElementById('final-p1-name').textContent = getPlayerNameForSide(1);
  document.getElementById('final-p0-score').textContent = p0;
  document.getElementById('final-p1-score').textContent = p1;
  document.getElementById('v-moves').textContent = state.moveCount;
  document.getElementById('v-maxcap').textContent = Math.max(
    state.maxCapture[0],
    state.maxCapture[1]
  );
  document.getElementById('v-streak').textContent = stats.streak;
  document.getElementById('share-feedback').classList.add('hidden');

  setTimeout(() => {
    victoryOverlay.classList.remove('hidden');
  }, Math.max(550, getRewardNoticeRemainingMs() + 120));
}

async function executeMove(pitIndex) {
  advisorHintPit = -1;
  const player = state.turn;
  const result = applyMove(state, pitIndex);
  if (!result) return;

  busy = true;
  updateHUD();

  await scene3D.animateMove(player, pitIndex, result.sim, result.nextState);
  state = result.nextState;
  busy = false;
  updateHUD();

  if (state.gameOver) {
    hasActiveMatch = false;
    onlineMatchActive = false;
    isPaused = false;
    btnResumeSaved?.classList.add('hidden');
    handleGameOver();
    return;
  }

  // Trigger AI turn smoothly (unless game is paused)
  if ((gameMode === 'ai' || gameMode === 'chrono') && state.turn === 1 && !isPaused) {
    busy = true;
    updateHUD();
    setTimeout(continueAITurnWhenReady, 520);
  }
}

function continueAITurnWhenReady() {
  if (isPaused || state.gameOver || state.turn !== 1) {
    busy = false;
    updateHUD();
    return;
  }
  if (rewardNoticeActive) {
    setTimeout(continueAITurnWhenReady, 160);
    return;
  }
  const aiPit = chooseAIMove(state, aiLevel);
  if (aiPit === null) {
    busy = false;
    updateHUD();
    return;
  }
  void executeMove(aiPit);
}

async function handleHumanMove(pitIndex) {
  if (busy || rewardNoticeActive || state.gameOver) return;
  if (gameMode === 'online') {
    if (!onlineConnected) return;
    onlineRoom.sendMove(pitIndex);
  } else {
    historyStack.push(cloneState(state));
    if (historyStack.length > 10) historyStack.shift();
  }
  await executeMove(pitIndex);
}

// Online P2P Multiplayer Controller
const onlinePanel = document.getElementById('online-panel');
const onlineStatusEl = document.getElementById('online-status');
const inputRoomCode = document.getElementById('input-room-code');
const btnCreateRoom = document.getElementById('btn-create-room');
const btnJoinRoom = document.getElementById('btn-join-room');

const ONLINE_START_DELAY_MS = 2600;

function scheduleOnlineMatchStart(hostStartAt = Date.now() + ONLINE_START_DELAY_MS, guestOffsetMs = 0) {
  if (onlineStartPending || onlineMatchActive || !onlineConnected) return;
  onlineStartPending = true;
  onlineStatusEl.textContent = 'La partie démarre dans un instant…';
  const localStartAt = hostStartAt + guestOffsetMs;
  window.setTimeout(() => {
    onlineStartPending = false;
    if (!onlineConnected) return;
    onlineMatchActive = true;
    gameMode = 'online';
    startNewGame({ forceNew: true });
  }, Math.max(0, localStartAt - Date.now()));
}

async function beginOnlineMatch() {
  if (!onlineConnected || onlineRole !== 'host' || onlineStartPending || onlineMatchActive) return;
  onlineStartPending = true;
  onlineStatusEl.textContent = 'Synchronisation des deux appareils…';
  await onlineRoom.syncClock();
  if (!onlineConnected) {
    onlineStartPending = false;
    return;
  }
  const hostStartAt = Date.now() + ONLINE_START_DELAY_MS;
  onlineRoom.sendStart(hostStartAt);
  onlineStartPending = false;
  scheduleOnlineMatchStart(hostStartAt);
}

const onlineRoom = new OnlineRoom({
  onStatus: (msg) => {
    onlineStatusEl.textContent = msg;
  },
  onReady: (code) => {
    inputRoomCode.value = code;
    onlineStatusEl.textContent = `Salon prêt ! Partagez le code : ${code}`;
  },
  onConnected: (role) => {
    onlineRole = role;
    onlineConnected = true;
    onlineMatchActive = false;
    onlineStartPending = false;
    gameMode = 'online';
    onlineRoom.sendPlayerName(getLocalPlayerName());
    onlineStatusEl.textContent = role === 'host'
      ? 'Invité connecté ! Appuyez sur Jouer pour lancer la partie.'
      : 'Connecté au salon. En attente du lancement par l’hôte…';
    if (role === 'host') {
      onlineRoom.sendTheme(activeMap.id, activeBoard.id);
    }
    updateHUD();
  },
  onPlayerName: (name) => {
    onlineOpponentName = name;
    updateHUD();
  },
  onTheme: (mapId, boardId) => {
    if (!MAPS.some((map) => map.id === mapId) || !BOARDS.some((board) => board.id === boardId)) return;
    selectedMapId = mapId;
    selectedBoardId = boardId;
    syncChipUI();
    applySelectedThemes();
  },
  onMove: (pitIndex) => {
    if (onlineMatchActive) gameMode = 'online';
    const localPlayer = onlineRole === 'guest' ? 1 : 0;
    if (busy || state.gameOver || state.turn === localPlayer) return;
    if (!getLegalMoves(state, state.turn).includes(pitIndex)) return;
    executeMove(pitIndex);
  },
  onRematch: () => {
    if (onlineConnected && onlineRole === 'host') beginOnlineMatch();
  },
  onStart: (msg) => {
    if (onlineRole !== 'guest') return;
    scheduleOnlineMatchStart(msg.startAt, msg.clockOffsetMs || 0);
  },
  onDisconnect: () => {
    onlineConnected = false;
    if (onlineMatchActive && hasActiveMatch && !state.gameOver) {
      state.gameOver = true;
      state.winner = onlineRole === 'guest' ? 1 : 0;
      hasActiveMatch = false;
      onlineMatchActive = false;
      isPaused = false;
      btnResumeSaved?.classList.add('hidden');
      scene3D.setTurnContext(state.turn, [], false, false);
      showCombo('FORFAIT', 'L’adversaire a quitté le salon.');
    } else {
      showCombo('DÉCONNEXION', 'L’adversaire a quitté la partie');
    }
  },
  onError: (msg) => {
    onlineStatusEl.textContent = msg;
  },
});

function updateOnlineAvailability() {
  const isOnline = navigator.onLine;
  btnCreateRoom.disabled = !isOnline;
  btnJoinRoom.disabled = !isOnline;
  if (!isOnline) {
    onlineStatusEl.textContent = '📡 Hors connexion — Le mode En ligne nécessite Internet. Jouez en Solo ou 2 Joueurs local !';
  } else if (!onlineConnected && !onlineRoom.roomCode) {
    onlineStatusEl.textContent = 'Créez un salon ou entrez le code d’un ami.';
  }
}

window.addEventListener('online', updateOnlineAvailability);
window.addEventListener('offline', updateOnlineAvailability);
updateOnlineAvailability();

btnCreateRoom.addEventListener('click', () => {
  audio.playTap();
  if (!navigator.onLine) {
    updateOnlineAvailability();
    showCombo('HORS CONNEXION', 'Internet requis pour le mode En ligne');
    return;
  }
  onlineOpponentName = 'Adversaire';
  onlineRoom.createRoom();
});

btnJoinRoom.addEventListener('click', () => {
  audio.playTap();
  if (!navigator.onLine) {
    updateOnlineAvailability();
    showCombo('HORS CONNEXION', 'Internet requis pour le mode En ligne');
    return;
  }
  onlineOpponentName = 'Adversaire';
  onlineRoom.joinRoom(inputRoomCode.value);
});

// Hand / Calabash sowing style toggle
let sowingStyle = 'hand';
const btnStyleHand = document.getElementById('btn-style-hand');
const btnStyleCalabash = document.getElementById('btn-style-calabash');

function updateSummaryStrip() {
  const sumMap = document.getElementById('sum-map');
  const sumBoard = document.getElementById('sum-board');
  const sumStyle = document.getElementById('sum-style');
  if (!sumMap) return;

  if (selectedMapId === 'random') {
    sumMap.textContent = '🎲 Lieu aléatoire';
  } else {
    const m = MAPS.find((x) => x.id === selectedMapId) || MAPS[0];
    sumMap.textContent = `${m.icon} ${m.name.split(' ')[0]}`;
  }
  if (selectedBoardId === 'random') {
    sumBoard.textContent = '🎲 Plateau aléatoire';
  } else {
    const b = BOARDS.find((x) => x.id === selectedBoardId) || BOARDS[0];
    sumBoard.textContent = `${b.icon} ${b.name.split(' ')[0]}`;
  }
  sumStyle.textContent = sowingStyle === 'calabash' ? '🥣 Calebasse' : '✋ Main 3D';
}

// Pro Menu Tabs switching
document.querySelectorAll('.tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => {
    audio.playTap();
    const target = tab.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
    tab.classList.add('active');
    const pane = document.querySelector(`.tab-pane[data-pane="${target}"]`);
    if (pane) pane.classList.add('active');
    document.getElementById('btn-play-quick')?.classList.toggle('hidden', target === 'play');
  });
});

document.getElementById('btn-menu-rules')?.addEventListener('click', () => {
  audio.playTap();
  rulesOverlay.classList.remove('hidden');
});

btnStyleHand.addEventListener('click', () => {
  audio.playTap();
  sowingStyle = 'hand';
  btnStyleHand.classList.add('active');
  btnStyleCalabash.classList.remove('active');
  scene3D.setHandStyle('hand');
  updateSummaryStrip();
});
btnStyleCalabash.addEventListener('click', () => {
  audio.playTap();
  sowingStyle = 'calabash';
  btnStyleCalabash.classList.add('active');
  btnStyleHand.classList.remove('active');
  scene3D.setHandStyle('calabash');
  updateSummaryStrip();
});

// Mode selection buttons
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playTap();
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    gameMode = btn.dataset.mode;
    aiLevel = btn.dataset.level;
    onlinePanel.classList.toggle('hidden', gameMode !== 'online');
  });
});

// Build 6 Map & 6 Board selector chips with live 3D preview
const mapChipsEl = document.getElementById('map-chips');
const boardChipsEl = document.getElementById('board-chips');
const btnRandMap = document.getElementById('btn-rand-map');
const btnRandBoard = document.getElementById('btn-rand-board');

function syncChipUI() {
  mapChipsEl.querySelectorAll('.chip-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.id === selectedMapId);
  });
  btnRandMap.classList.toggle('active', selectedMapId === 'random');

  boardChipsEl.querySelectorAll('.chip-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.id === selectedBoardId);
  });
  btnRandBoard.classList.toggle('active', selectedBoardId === 'random');
  updateSummaryStrip();
}

MAPS.forEach((m) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip-btn';
  btn.dataset.id = m.id;
  btn.innerHTML = `<span>${m.icon}</span><span>${m.name.split(' ')[0]}</span>`;
  btn.title = m.name;
  btn.addEventListener('click', () => {
    audio.playTap();
    if (m.shopPrice && !(profile.ownedMaps || []).includes(m.id)) {
      showCombo('BOUTIQUE', `Débloquez ${m.name} (${m.shopPrice} cauris)`);
      document.querySelector('.tab-btn[data-tab="shop"]')?.click();
      return;
    }
    selectedMapId = m.id;
    syncChipUI();
    scene3D.applyMapTheme(m);
    syncTrophiesForMap(m.id);
  });
  mapChipsEl.appendChild(btn);
});

BOARDS.forEach((b) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chip-btn';
  btn.dataset.id = b.id;
  btn.innerHTML = `<span>${b.icon}</span><span>${b.name.split(' ')[0]}</span>`;
  btn.title = b.name;
  btn.addEventListener('click', () => {
    audio.playTap();
    if (b.shopPrice && !(profile.ownedBoards || []).includes(b.id)) {
      showCombo('BOUTIQUE', `Débloquez ${b.name} (${b.shopPrice} 🪙)`);
      document.querySelector('.tab-btn[data-tab="shop"]')?.click();
      return;
    }
    selectedBoardId = b.id;
    syncChipUI();
    scene3D.applyBoardTheme(b);
  });
  boardChipsEl.appendChild(btn);
});

btnRandMap.addEventListener('click', () => {
  audio.playTap();
  selectedMapId = 'random';
  syncChipUI();
  scene3D.applyMapTheme(resolveChoice(MAPS, 'random'));
  syncTrophiesForMap(scene3D.currentMapTheme.id);
});

btnRandBoard.addEventListener('click', () => {
  audio.playTap();
  selectedBoardId = 'random';
  syncChipUI();
  scene3D.applyBoardTheme(resolveChoice(BOARDS, 'random'));
});

syncChipUI();
applySelectedThemes();

// UI Buttons
document.getElementById('btn-play').addEventListener('click', startNewGame);
document.getElementById('btn-play-quick')?.addEventListener('click', startNewGame);
btnStrategyAdvisor?.addEventListener('click', () => {
  const advisorOwned = (profile.ownedItems || []).includes(STRATEGY_ADVISOR_ID);
  const advisorEligible =
    (gameMode === 'ai' && (aiLevel === 'ancien' || aiLevel === 'roi')) || gameMode === 'chrono';
  if (!advisorOwned || !advisorEligible || busy || isPaused || state.gameOver || state.turn !== 0) return;

  if (advisorHintPit >= 0) {
    advisorHintPit = -1;
    btnStrategyAdvisor.textContent = '✦ Conseil';
    const legal = getLegalMoves(state, state.turn);
    scene3D.setTurnContext(state.turn, legal, true, false, -1);
    return;
  }

  const level = gameMode === 'ai' ? aiLevel : 'ancien';
  advisorHintPit = chooseBestMoveForPlayer(state, state.turn, level);
  if (advisorHintPit === null || advisorHintPit < 0) {
    advisorHintPit = -1;
    return;
  }
  btnStrategyAdvisor.textContent = '✦ Masquer conseil';
  const legal = getLegalMoves(state, state.turn);
  scene3D.setTurnContext(state.turn, legal, true, true, advisorHintPit);
  audio.playTap();
  showCombo('CONSEIL STRATÉGIQUE', `L’algorithme conseille la case ${advisorHintPit + 1}.`);
});
document.getElementById('btn-rematch').addEventListener('click', () => {
  if (gameMode === 'online' && onlineConnected) {
    if (onlineRole === 'host') beginOnlineMatch();
    else onlineRoom.sendRematch();
    return;
  }
  startNewGame({ forceNew: true });
});
document.getElementById('btn-restart-mini').addEventListener('click', () => {
  if (gameMode === 'online' && onlineConnected) {
    if (onlineRole === 'host') beginOnlineMatch();
    else onlineRoom.sendRematch();
    return;
  }
  startNewGame({ forceNew: true });
});

function openPauseMenu() {
  if (state.gameOver || !hasActiveMatch) return;
  audio.playTap();
  audio.pauseMusic();
  isPaused = true;
  document.getElementById('pause-p0-name').textContent = getPlayerNameForSide(0);
  document.getElementById('pause-p1-name').textContent = getPlayerNameForSide(1);
  document.getElementById('pause-p0-score').textContent = state.stores[0];
  document.getElementById('pause-p1-score').textContent = state.stores[1];
  document.getElementById('btn-pause-restart').textContent =
    gameMode === 'online' && onlineConnected ? '↩ Retour au duel' : '↻ Recommencer';
  pauseOverlay?.classList.remove('hidden');
  scene3D.setTurnContext(state.turn, [], false, false);
}

function resumeMatch() {
  if (!hasActiveMatch || state.gameOver) return;
  if (onlineMatchActive && onlineConnected) {
    gameMode = 'online';
    document.querySelectorAll('.mode-btn').forEach((button) => {
      button.classList.toggle('active', button.dataset.mode === 'online');
    });
    onlinePanel.classList.remove('hidden');
  }
  audio.playTap();
  audio.resumeMusic();
  isPaused = false;
  pauseOverlay?.classList.add('hidden');
  menuOverlay.classList.add('hidden');
  hud.classList.remove('hidden');
  scene3D.syncState(state);
  updateHUD();
  if (gameMode === 'ai' && state.turn === 1 && !busy) {
    setTimeout(continueAITurnWhenReady, 420);
  }
}

document.getElementById('btn-pause')?.addEventListener('click', openPauseMenu);
document.getElementById('btn-resume')?.addEventListener('click', resumeMatch);
btnResumeSaved?.addEventListener('click', resumeMatch);

let resumeMusicAfterVisibility = false;
function pauseMusicWhenLeavingPage() {
  // Mobile browsers can keep Web Audio running while the page is backgrounded.
  // Remember whether it was actually playing so a manually paused game stays paused.
  if (!audio.musicPaused) {
    resumeMusicAfterVisibility = audio.enabled;
    if (resumeMusicAfterVisibility) audio.pauseMusic();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseMusicWhenLeavingPage();
  } else if (resumeMusicAfterVisibility && !isPaused) {
    resumeMusicAfterVisibility = false;
    audio.resumeMusic();
  } else {
    resumeMusicAfterVisibility = false;
  }
});

// Covers browser/app transitions where pagehide fires before visibilitychange.
window.addEventListener('pagehide', pauseMusicWhenLeavingPage);

document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
  if (onlineMatchActive && onlineConnected && hasActiveMatch && !state.gameOver) {
    resumeMatch();
    return;
  }
  pauseOverlay?.classList.add('hidden');
  isPaused = false;
  startNewGame({ forceNew: true });
});

document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
  audio.playTap();
  isPaused = true;
  pauseOverlay?.classList.add('hidden');
  hud.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  btnResumeSaved?.classList.toggle('hidden', !hasActiveMatch || state.gameOver);
  scene3D.setTurnContext(0, [], false);
});

document.getElementById('btn-menu').addEventListener('click', () => {
  audio.playTap();
  if (hasActiveMatch && !state.gameOver) {
    isPaused = true;
    audio.pauseMusic();
  }
  hud.classList.add('hidden');
  victoryOverlay.classList.add('hidden');
  pauseOverlay?.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  btnResumeSaved?.classList.toggle('hidden', !hasActiveMatch || state.gameOver);
  scene3D.setTurnContext(0, [], false);
});

document.getElementById('btn-victory-menu').addEventListener('click', () => {
  audio.playTap();
  victoryOverlay.classList.add('hidden');
  hud.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
  scene3D.setTurnContext(0, [], false);
});

document.getElementById('btn-camera').addEventListener('click', () => {
  audio.playTap();
  const res = scene3D.toggleCameraMode();
  showCombo('CAMÉRA', res.label);
});

const btnCamLock = document.getElementById('btn-cam-lock');
btnCamLock.addEventListener('click', () => {
  audio.playTap();
  const locked = scene3D.toggleCameraLock();
  btnCamLock.classList.toggle('active-lock', locked);
  document.getElementById('icon-unlocked').classList.toggle('hidden', locked);
  document.getElementById('icon-locked').classList.toggle('hidden', !locked);
  showCombo(
    locked ? 'CAMÉRA FIXE' : 'CAMÉRA LIBRE',
    locked ? 'Touchez les trous sans bouger la vue' : 'Glissez pour tourner le plateau'
  );
});

// Mobile Screen Rotation Button (Fullscreen + Landscape/Portrait lock)
let isLandscapeWanted = false;
document.getElementById('btn-rotate')?.addEventListener('click', async () => {
  audio.playTap();
  isLandscapeWanted = !isLandscapeWanted;
  const target = isLandscapeWanted ? 'landscape' : 'portrait';
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock(target);
      showCombo(
        isLandscapeWanted ? 'MODE PAYSAGE' : 'MODE PORTRAIT',
        'Écran verrouillé pour un meilleur confort'
      );
      setTimeout(() => scene3D.applyCameraPreset(scene3D.cameraMode, false), 180);
      return;
    }
  } catch {
    // Graceful fallback when browser blocks orientation lock (e.g. desktop / HTTP)
  }
  showCombo(
    'ROTATION ÉCRAN',
    isLandscapeWanted ? 'Activez la rotation auto et tournez le téléphone' : 'Repassez en mode portrait'
  );
});

document.getElementById('btn-sound').addEventListener('click', () => {
  const next = !audio.enabled;
  audio.setEnabled(next);
  document.getElementById('icon-sound-on').classList.toggle('hidden', !next);
  document.getElementById('icon-sound-off').classList.toggle('hidden', next);
  if (next) audio.playTap();
});

const musicVolume = document.getElementById('music-volume');
const musicVolumeValue = document.getElementById('music-volume-value');
if (musicVolume && musicVolumeValue) {
  musicVolume.value = String(Math.round(audio.musicVolume * 100));
  musicVolumeValue.textContent = `${musicVolume.value}%`;
  musicVolume.addEventListener('input', () => {
    audio.setMusicVolume(Number(musicVolume.value) / 100);
    musicVolumeValue.textContent = `${musicVolume.value}%`;
  });
}

document.getElementById('btn-rules').addEventListener('click', () => {
  audio.playTap();
  rulesOverlay.classList.remove('hidden');
});
document.getElementById('btn-close-rules').addEventListener('click', () => {
  rulesOverlay.classList.add('hidden');
});
document.getElementById('btn-rules-ok').addEventListener('click', () => {
  rulesOverlay.classList.add('hidden');
});

btnUndo.addEventListener('click', () => {
  if (busy || historyStack.length === 0 || state.gameOver) return;
  audio.playTap();
  state = historyStack.pop();
  scene3D.syncState(state);
  updateHUD();
});

// Save a branded victory poster to the device's normal downloads/photos flow.
document.getElementById('btn-save-victory-poster')?.addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const feedback = document.getElementById('share-feedback');
  button.disabled = true;
  try {
    const blob = await buildShareCardBlob(
      state.stores[0],
      state.stores[1],
      getPlayerNameForSide(0),
      getPlayerNameForSide(1),
      getGameModeLabel(),
      Math.max(state.maxCapture[0], state.maxCapture[1])
    );
    if (!blob) throw new Error('Poster PNG unavailable');

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `adji-affiche-victoire-${new Date().toISOString().slice(0, 10)}.png`;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    feedback.textContent = 'Affiche enregistrée dans les téléchargements de votre appareil.';
  } catch {
    feedback.textContent = 'Impossible de créer l’affiche. Réessayez.';
  } finally {
    button.disabled = false;
    feedback.classList.remove('hidden');
    window.setTimeout(() => feedback.classList.add('hidden'), 3200);
  }
});

// Viral Share Button (Generates a branded PNG card with live 3D board snapshot!)
async function buildShareCardBlob(p0, p1, p0Name, p1Name, modeLabel, maxCap) {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext('2d');

  // Rich ebony background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 1080);
  bg.addColorStop(0, '#2a180d');
  bg.addColorStop(1, '#120a05');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1080);

  // Benin flag bar at top
  ctx.fillStyle = '#008751';
  ctx.fillRect(0, 0, 360, 18);
  ctx.fillStyle = '#fcd116';
  ctx.fillRect(360, 0, 360, 18);
  ctx.fillStyle = '#e8112d';
  ctx.fillRect(720, 0, 360, 18);

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eab338';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('JEU TRADITIONNEL ROYAL • BÉNIN', 540, 86);
  ctx.fillStyle = '#f7eedc';
  ctx.font = '800 72px Georgia, serif';
  ctx.fillText('ADJI', 540, 166);

  // Embed live 3D board screenshot
  try {
    const dataUrl = scene3D.getSnapshotDataUrl();
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = dataUrl;
    });
    const boxX = 76;
    const boxY = 205;
    const boxW = 928;
    const boxH = 520;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 28);
    ctx.clip();
    const scale = Math.max(boxW / img.width, boxH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, boxX + (boxW - dw) * 0.5, boxY + (boxH - dh) * 0.5, dw, dh);
    ctx.restore();
    ctx.strokeStyle = 'rgba(234, 179, 56, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 28);
    ctx.stroke();
  } catch {}

  // Score panel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.roundRect(120, 760, 840, 180, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(234, 179, 56, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#eab338';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`MODE : ${modeLabel.toUpperCase()}`, 540, 795, 760);

  ctx.fillStyle = '#c8b699';
  ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(p0Name.toUpperCase(), 330, 842, 350);
  ctx.fillText(p1Name.toUpperCase(), 750, 842, 350);

  ctx.fillStyle = '#ffd96a';
  ctx.font = '800 72px Georgia, serif';
  ctx.fillText(`${p0}`, 330, 920);
  ctx.fillText(`${p1}`, 750, 920);
  ctx.fillStyle = '#c8b699';
  ctx.font = '700 40px sans-serif';
  ctx.fillText('—', 540, 910);

  // Footer CTA
  ctx.fillStyle = '#eab338';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Meilleure rafle : ${maxCap} graines  •  Qui peut me battre ?`, 540, 1012);

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

document.getElementById('btn-share').addEventListener('click', async () => {
  const p0 = state.stores[0];
  const p1 = state.stores[1];
  const p0Name = getPlayerNameForSide(0);
  const p1Name = getPlayerNameForSide(1);
  const modeLabel = getGameModeLabel();
  const maxCap = Math.max(state.maxCapture[0], state.maxCapture[1]);
  const text = `🇧🇯 Adji Bénin — ${p0Name} ${p0} - ${p1} ${p1Name} (${modeLabel}) ! Meilleure rafle : ${maxCap} graines. Viens jouer à l’Adji ! 👑`;

  const feedback = document.getElementById('share-feedback');
  try {
    const blob = await buildShareCardBlob(p0, p1, p0Name, p1Name, modeLabel, maxCap);
    if (blob) {
      const file = new File([blob], 'adji-benin-score.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Adji Bénin', text, files: [file] });
        return;
      }
      // Download the viral card automatically on desktop
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'adji-benin-score.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      feedback.textContent = 'Carte score PNG téléchargée !';
      feedback.classList.remove('hidden');
      setTimeout(() => feedback.classList.add('hidden'), 2800);
      return;
    }
  } catch {
    // Fall back to clipboard text
  }

  try {
    await navigator.clipboard.writeText(`${text} ${window.location.href}`);
    feedback.textContent = 'Copié dans le presse-papiers !';
    feedback.classList.remove('hidden');
    setTimeout(() => feedback.classList.add('hidden'), 2600);
  } catch {
    feedback.textContent = text;
    feedback.classList.remove('hidden');
  }
});

// Initial stats display & hand customization
applyHandCustomTo3D();
updateStatsUI();

// Profil sub-tabs, name editing & Homme/Femme hand toggle
document.querySelectorAll('.subtab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playTap();
    const target = btn.dataset.subtab;
    document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.subtab-pane').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.querySelector(`.subtab-pane[data-subpane="${target}"]`)?.classList.add('active');
  });
});

document.getElementById('trophy-decor-map')?.addEventListener('change', (event) => {
  selectedTrophyMapId = event.target.value;
  renderTrophyDecorationUI();
});

document.getElementById('profile-name-input')?.addEventListener('input', (e) => {
  profile.name = e.target.value.slice(0, 16);
  saveProfile(profile);
  if (onlineConnected) onlineRoom.sendPlayerName(getLocalPlayerName());
  if (hasActiveMatch) updateHUD();
});

document.getElementById('btn-hand-homme')?.addEventListener('click', () => {
  audio.playTap();
  profile.handCustom.gender = 'homme';
  profile.handCustom.nail = 'natural';
  saveProfile(profile);
  applyHandCustomTo3D();
  renderProfileUI();
});

document.getElementById('header-rank-pill')?.addEventListener('click', () => {
  audio.playTap();
  document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
  document.querySelector('.tab-btn[data-tab="stats"]')?.classList.add('active');
  document.querySelector('.tab-pane[data-pane="stats"]')?.classList.add('active');
  document.getElementById('btn-play-quick')?.classList.remove('hidden');
});

document.getElementById('btn-hand-femme')?.addEventListener('click', () => {
  audio.playTap();
  profile.handCustom.gender = 'femme';
  saveProfile(profile);
  applyHandCustomTo3D();
  renderProfileUI();
});

// Cinematic Splash Loading Sequence
(function runSplashSequence() {
  const splash = document.getElementById('splash-screen');
  const bar = document.getElementById('splash-bar');
  const status = document.getElementById('splash-status');
  if (!splash || !bar || !status) return;

  const steps = [
    { p: 24, msg: 'Sculpture du plateau royal…' },
    { p: 52, msg: 'Polissage des 48 graines d’Adji…' },
    { p: 80, msg: 'Préparation des 6 lieux du Bénin…' },
    { p: 100, msg: 'Prêt à jouer !' },
  ];

  let idx = 0;
  const tick = () => {
    const s = steps[idx++];
    bar.style.width = `${s.p}%`;
    status.textContent = s.msg;
    if (idx < steps.length) {
      setTimeout(tick, 440);
    } else {
      setTimeout(() => {
        splash.classList.add('fade-out');
        setTimeout(() => splash.remove(), 520);
      }, 360);
    }
  };
  setTimeout(tick, 220);
})();

// Register Offline Service Worker so Solo & 2 Joueurs work without Internet
if ('serviceWorker' in navigator) {
  // Start installation while the splash screen is loading, not after every
  // image and remote font has delayed the window load event.
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// PWA install prompt: use the native browser prompt when available, otherwise show browser steps.
(function setupInstallPrompt() {
  const banner = document.getElementById('install-banner');
  const btnInstall = document.getElementById('btn-install-app');
  const btnClose = document.getElementById('btn-install-close');
  const help = document.getElementById('install-help');
  const helpClose = document.getElementById('btn-install-help-close');
  const helpIntro = document.getElementById('install-help-intro');
  const helpSteps = document.getElementById('install-help-steps');
  if (!banner || !btnInstall || !btnClose || !help || !helpClose || !helpIntro || !helpSteps) return;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  if (isStandalone) return;

  // Always show install reminder when NOT running as installed standalone app
  let deferredPrompt = null;

  const getInstallInstructions = () => {
    const ua = navigator.userAgent;
    const isIOS = /iPhone|iPad|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    const isSamsungInternet = /SamsungBrowser/i.test(ua);
    const isEdge = /EdgA?\//i.test(ua) || /EdgiOS/i.test(ua);
    const isFirefox = /Firefox\//i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/Chrome|Chromium|CriOS|Edg\//i.test(ua);

    if (isIOS) return {
      intro: 'Sur iPhone ou iPad :',
      steps: ['Ouvrez le menu Partager ou le menu du navigateur.', 'Choisissez « Sur l’écran d’accueil », puis touchez « Ajouter ».'],
    };
    if (isSafari && !isIOS) return {
      intro: 'Dans Safari sur Mac :',
      steps: ['Ouvrez le menu « Fichier ».', 'Choisissez « Ajouter au Dock… » puis confirmez.'],
    };
    if (isAndroid && isFirefox) return {
      intro: 'Dans Firefox sur Android :',
      steps: ['Ouvrez le menu ⋮ de Firefox.', 'Touchez « Installer » ou « Ajouter à l’écran d’accueil ».'],
    };
    if (isAndroid && isSamsungInternet) return {
      intro: 'Dans Samsung Internet sur Android :',
      steps: ['Si une icône « + » apparaît dans la barre d’adresse, touchez-la puis confirmez l’installation.', 'Si elle n’apparaît pas, le menu → « Ajouter une page à » → « Écran d’accueil » crée un raccourci. Pour installer ADJI comme application, ouvrez la même adresse HTTPS dans Chrome et choisissez « Installer ».'],
    };
    if (isAndroid && isEdge) return {
      intro: 'Dans Microsoft Edge sur Android :',
      steps: ['Ouvrez le menu ⋯ en bas de l’écran.', 'Touchez « Ajouter au téléphone » ou « Installer l’application ».', 'Confirmez l’ajout sur l’écran d’accueil.'],
    };
    if (isAndroid) return {
      intro: 'Dans Chrome ou un navigateur Android compatible :',
      steps: ['Ouvrez le menu ⋮.', 'Touchez « Installer l’application » ou « Ajouter à l’écran d’accueil ».', 'Si l’option manque, essayez Chrome ou Samsung Internet et ouvrez ADJI depuis son adresse HTTPS.'],
    };
    if (isEdge) return {
      intro: 'Dans Microsoft Edge sur PC :',
      steps: ['Cliquez sur l’icône d’installation dans la barre d’adresse, si elle apparaît.', 'Sinon, ouvrez ⋯ → « Applications » → « Installer ce site en tant qu’application ».'],
    };
    if (isFirefox) return {
      intro: 'Firefox pour ordinateur ne propose pas l’installation PWA de ce site.',
      steps: ['Pour ajouter ADJI comme application sur PC, ouvrez cette adresse dans Microsoft Edge ou Google Chrome.', 'Dans Edge : ⋯ → « Applications » → « Installer ce site en tant qu’application ».', 'Dans Chrome : cliquez sur l’icône d’installation de la barre d’adresse, ou ⋮ → « Installer la page en tant qu’application ».'],
    };
    return {
      intro: 'Pour installer ADJI sur PC avec Chrome :',
      steps: ['Cliquez sur l’icône d’installation à droite de la barre d’adresse.', 'Si elle n’apparaît pas, ouvrez ⋮ → « Installer la page en tant qu’application ».'],
    };
  };

  const showInstallHelp = () => {
    const instructions = getInstallInstructions();
    helpIntro.textContent = instructions.intro;
    helpSteps.replaceChildren(...instructions.steps.map((step) => {
      const item = document.createElement('li');
      item.textContent = step;
      return item;
    }));
    help.classList.remove('hidden');
    helpClose.focus();
  };

  const hideInstallHelp = () => {
    help.classList.add('hidden');
    btnInstall.focus();
  };

  const showBanner = () => {
    if (!isStandalone) banner.classList.remove('hidden');
  };

  setTimeout(showBanner, 1800);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    showBanner();
  });

  btnInstall.addEventListener('click', async () => {
    audio.playTap();
    if (deferredPrompt) {
      banner.classList.add('hidden');
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          showCombo('INSTALLATION', 'ADJI est ajouté à votre appareil !');
        }
      } catch {
        showInstallHelp();
      }
      deferredPrompt = null;
      return;
    }
    showInstallHelp();
  });

  helpClose.addEventListener('click', hideInstallHelp);
  help.addEventListener('click', (event) => {
    if (event.target === help) hideInstallHelp();
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !help.classList.contains('hidden')) hideInstallHelp();
  });

  btnClose.addEventListener('click', () => {
    banner.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    banner.classList.add('hidden');
    showCombo('BIENVENUE !', 'ADJI est maintenant jouable hors connexion');
  });
})();
