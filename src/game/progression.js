/**
 * Player Progression, Traditional Challenges, Trophies, True Story Chapters,
 * and Unlockable 3D Hand Customization (Homme / Femme + earned accessories).
 */

export const PROGRESSION_KEY = 'adji_benin_progression_v1';

export const RANKS = [
  { level: 1, title: 'Apprenti du Village', xp: 0 },
  { level: 2, title: 'Initié d’Abomey', xp: 120 },
  { level: 3, title: 'Gardien des Graines', xp: 280 },
  { level: 4, title: 'Stratège du Royaume', xp: 500 },
  { level: 5, title: 'Ancien Respecté', xp: 800 },
  { level: 6, title: 'Ministre du Palais', xp: 1200 },
  { level: 7, title: 'Maître d’Adji', xp: 1750 },
  { level: 8, title: 'Roi d’Abomey', xp: 2500 },
];

export const CHALLENGES = [
  {
    id: 'first_rafle',
    icon: '🔥',
    title: 'Première Rafle',
    desc: 'Capturez 4 graines ou plus en un seul coup',
    goal: 1,
    rewardCoins: 40,
    rewardXp: 80,
    progressKey: 'rafles4',
  },
  {
    id: 'win_3',
    icon: '🥁',
    title: 'Champion de la Cour',
    desc: 'Remportez 3 parties',
    goal: 3,
    rewardCoins: 75,
    rewardXp: 120,
    progressKey: 'wins',
  },
  {
    id: 'win_amazone',
    icon: '🗽',
    title: 'Honneur de l’Amazone',
    desc: 'Gagnez une partie à la Place de l’Amazone',
    goal: 1,
    rewardCoins: 60,
    rewardXp: 100,
    progressKey: 'winsAmazone',
  },
  {
    id: 'win_pendjari',
    icon: '🦁',
    title: 'Esprit de la Savane',
    desc: 'Gagnez une partie à Savane Pendjari',
    goal: 1,
    rewardCoins: 60,
    rewardXp: 100,
    progressKey: 'winsPendjari',
  },
  {
    id: 'streak_2',
    icon: '⚡',
    title: 'Série Royale',
    desc: 'Enchaînez 2 victoires d’affilée',
    goal: 2,
    rewardCoins: 90,
    rewardXp: 140,
    progressKey: 'bestStreak',
  },
  {
    id: 'beat_ancien',
    icon: '🪵',
    title: 'Défier l’Ancien',
    desc: 'Battez l’IA niveau Ancien',
    goal: 1,
    rewardCoins: 110,
    rewardXp: 180,
    progressKey: 'winsAncien',
  },
  {
    id: 'beat_roi',
    icon: '👑',
    title: 'Couronne d’Abomey',
    desc: 'Battez l’IA niveau Roi',
    goal: 1,
    rewardCoins: 250,
    rewardXp: 350,
    progressKey: 'winsRoi',
  },
];

export const TROPHIES = [
  { id: 't_seed', icon: '🌰', title: 'Graine Sacrée', desc: 'Jouer votre première partie', unlock: (p) => p.played >= 1 },
  { id: 't_rafle', icon: '✨', title: 'Main d’Or', desc: 'Rafle de 5+ graines', unlock: (p) => p.bestCapture >= 5 },
  { id: 't_win', icon: '🥁', title: 'Tam-tam du Palais', desc: 'Remporter 1 victoire', unlock: (p) => p.wins >= 1 },
  { id: 't_amazone', icon: '🗽', title: 'Lance des Minos', desc: 'Vaincre à Place de l’Amazone', unlock: (p) => p.winsAmazone >= 1 },
  { id: 't_ancien', icon: '🪵', title: 'Sagesse de l’Ancien', desc: 'Battre l’Ancien', unlock: (p) => p.winsAncien >= 1 },
  { id: 't_roi', icon: '👑', title: 'Sceptre de Béhanzin', desc: 'Battre le Roi d’Abomey', unlock: (p) => p.winsRoi >= 1 },
];

export const STORY_CHAPTERS = [
  {
    id: 'ch1',
    title: 'Chapitre I — Le Jeu des Rois',
    req: 'Disponible dès le départ',
    unlock: () => true,
    text: 'Dans l’ancien Royaume du Dahomey, à Abomey, l’Adji n’était pas un simple passe-temps : c’était une école de stratégie, de patience et de prévoyance pratiquée sous les vérandas royales.',
  },
  {
    id: 'ch2',
    title: 'Chapitre II — Les Graines Sacrées',
    req: 'Jouer 1 partie',
    unlock: (p) => p.played >= 1,
    text: 'Les véritables graines d’Adji proviennent de l’arbuste Caesalpinia bonduc. Leur lissé gris-olive symbolise la nature durable et l’équilibre entre semer et récolter.',
  },
  {
    id: 'ch3',
    title: 'Chapitre III — La Règle du Respect',
    req: 'Remporter 1 victoire',
    unlock: (p) => p.wins >= 1,
    text: 'La tradition interdit de laisser son adversaire affamé : si son camp est vide, il faut lui donner des graines. Dans l’Adji, la victoire n’a de valeur que dans l’honneur.',
  },
  {
    id: 'ch4',
    title: 'Chapitre IV — Les Amazones (Minos)',
    req: 'Gagner à Place de l’Amazone',
    unlock: (p) => p.winsAmazone >= 1,
    text: 'Symbole de courage et de discipline à Cotonou, la statue de l’Amazone rappelle l’élite des guerrières du Dahomey. Comme elles, un maître d’Adji anticipe plusieurs coups d’avance.',
  },
  {
    id: 'ch5',
    title: 'Chapitre V — La Cour d’Abomey',
    req: 'Battre l’Ancien ou atteindre Niv. 3',
    unlock: (p) => p.winsAncien >= 1 || getLevelInfo(p.xp).level >= 3,
    text: 'Les plateaux royaux étaient sculptés dans le bois d’iroko massif et ornés de motifs en laiton racontant les hauts faits des rois Guézo, Glèlè et Béhanzin.',
  },
];

export const HAND_ITEMS = {
  bracelets: [
    { id: 'beads', name: 'Perles béninoises', colors: [0xfcd116, 0x008751, 0xe8112d], metal: 0xd9a841, reqText: 'Débloqué', unlock: () => true },
    { id: 'earth', name: 'Terre cuite', colors: [0xc46d3d, 0xe8c982, 0x6e3b1e], metal: 0xb87333, reqText: '1 partie jouée', unlock: (p) => p.played >= 1 },
    { id: 'brass', name: 'Laiton royal', colors: [0xe6b43e, 0xd49a2a, 0xf7d872], metal: 0xf0c44d, reqText: '1 victoire', unlock: (p) => p.wins >= 1 },
    { id: 'gold', name: 'Or d’Abomey', colors: [0xffdf6b, 0xffb703, 0xffffff], metal: 0xffd24a, reqText: 'Battre l’Ancien', unlock: (p) => p.winsAncien >= 1 },
    { id: 'shop_cowrie', name: 'Perles Cauris', colors: [0xf5ebd6, 0xd9a841, 0xffffff], metal: 0xf5d06c, reqText: 'Boutique 240 🪙', shopPrice: 240, unlock: (p) => (p.ownedItems || []).includes('bracelet_shop_cowrie') },
  ],
  rings: [
    { id: 'none', name: 'Aucune', color: null, reqText: 'Débloqué', unlock: () => true },
    { id: 'bronze', name: 'Bague bronze', color: 0xc98a3c, reqText: '1 victoire', unlock: (p) => p.wins >= 1 },
    { id: 'gold_royal', name: 'Chevalière or', color: 0xffd24a, reqText: 'Rafle 4+ graines', unlock: (p) => p.bestCapture >= 4 },
    { id: 'emerald', name: 'Émeraude Bénin', color: 0x10b981, reqText: 'Battre le Roi', unlock: (p) => p.winsRoi >= 1 },
    { id: 'shop_ruby', name: 'Rubis Dahomey', color: 0xe11d48, reqText: 'Boutique 320 🪙', shopPrice: 320, unlock: (p) => (p.ownedItems || []).includes('ring_shop_ruby') },
  ],
  sleeves: [
    { id: 'green', name: 'Pagne Vert', color: 0x0d5c38, reqText: 'Débloqué', unlock: () => true },
    { id: 'crimson', name: 'Rouge Abomey', color: 0x8a1c19, reqText: '1 victoire', unlock: (p) => p.wins >= 1 },
    { id: 'indigo', name: 'Indigo Ancien', color: 0x1e3557, reqText: 'Niv. 2', unlock: (p) => getLevelInfo(p.xp).level >= 2 },
    { id: 'royal_gold', name: 'Or Impérial', color: 0xb8860b, reqText: '3 victoires', unlock: (p) => p.wins >= 3 },
    { id: 'shop_kente', name: 'Pagne Kente', color: 0x7e22ce, reqText: 'Boutique 280 🪙', shopPrice: 280, unlock: (p) => (p.ownedItems || []).includes('sleeve_shop_kente') },
  ],
  nails: [
    { id: 'natural', name: 'Naturel', color: 0xecd2c2, reqText: 'Débloqué', unlock: () => true },
    { id: 'gold_tip', name: 'Doré royal', color: 0xf5d06c, reqText: '1 victoire', unlock: (p) => p.wins >= 1 },
    { id: 'ruby', name: 'Rouge Royal', color: 0xb91c1c, reqText: 'Rafle 4+ graines', unlock: (p) => p.bestCapture >= 4 },
    { id: 'emerald_n', name: 'Vert Bénin', color: 0x059669, reqText: 'Niv. 3', unlock: (p) => getLevelInfo(p.xp).level >= 3 },
    { id: 'shop_gold', name: 'Or Brillant', color: 0xffd700, reqText: 'Boutique 200 🪙', shopPrice: 200, unlock: (p) => (p.ownedItems || []).includes('nail_shop_gold') },
  ],
};

export function createDefaultProfile() {
  return {
    name: 'Joueur',
    xp: 0,
    played: 0,
    wins: 0,
    streak: 0,
    bestStreak: 0,
    bestCapture: 0,
    rafles4: 0,
    winsAmazone: 0,
    winsPendjari: 0,
    winsAncien: 0,
    winsRoi: 0,
    claimedChallenges: [],
    ownedBoards: [],
    ownedMaps: [],
    ownedItems: [],
    trophyDecorations: {},
    handCustom: {
      gender: 'homme', // 'homme' | 'femme'
      bracelet: 'beads',
      ring: 'none',
      sleeve: 'green',
      nail: 'natural',
    },
  };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROGRESSION_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const def = createDefaultProfile();
      return {
        ...def,
        ...p,
        handCustom: { ...def.handCustom, ...(p.handCustom || {}) },
        claimedChallenges: Array.isArray(p.claimedChallenges) ? p.claimedChallenges : [],
        trophyDecorations: p.trophyDecorations && typeof p.trophyDecorations === 'object' && !Array.isArray(p.trophyDecorations)
          ? p.trophyDecorations
          : {},
      };
    }
  } catch {}
  return createDefaultProfile();
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROGRESSION_KEY, JSON.stringify(profile));
  } catch {}
}

export function getLevelInfo(xp = 0) {
  let current = RANKS[0];
  let next = RANKS[1];
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].xp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const span = next ? next.xp - current.xp : 1;
  const pct = next ? Math.min(100, Math.round(((xp - current.xp) / span) * 100)) : 100;
  return { ...current, nextXp: next ? next.xp : current.xp, pct };
}
