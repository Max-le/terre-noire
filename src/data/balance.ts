/** Part de la population qui travaille, en centièmes. */
export const WORKER_SHARE = 35;

/** Une ferme pleine, sur une terre à 100 %, donne cette récolte. */
export const FARM_YIELD = 1000;

export const FLOOD = {
  /** Niveau du fleuve hors crue, en dixièmes de coudée. */
  low: 80,
  /** Hauteurs possibles, en coudées. */
  min: 10,
  max: 19,
  /** Hauteur vers laquelle la faveur divine attire la crue. */
  ideal: 15.5,
  /** À partir de cette hauteur, les terres basses sont noyées. */
  destructive: 18,
  /** Cases considérées comme basses (hauteur de case en coudées). */
  lowGround: 12,
  /** Fertilité perdue par une case que la crue n'atteint pas. */
  dryLoss: 40,
  /** Fertilité minimale d'une case de plaine. */
  floor: 10,
  /** Part de la croissance que perd une ferme noyée, en centièmes. */
  drownedPenalty: 50,
} as const;

export const MIGRATION = {
  /** Groupes déjà en route au début de la partie. */
  firstWave: 3,
  /** En dessous de ce moral, plus personne n'arrive. */
  arriveAbove: 30,
  /** En dessous de ce moral, des habitants partent. */
  leaveBelow: 22,
  /** Taille maximale d'un groupe. */
  group: 5,
} as const;

export const MONEY = {
  /** Le palais verse cette somme par mois pour 100 habitants. */
  grantPer100: 22,
  /** Dotation mensuelle minimale, même pour une ville vide. */
  grantBase: 8,
  /** Au-delà, une grande ville doit vivre de ses impôts et de son commerce. */
  grantMax: 62,
  /** Dette au-delà de laquelle on ne peut plus construire. */
  creditLimit: -200,
  /** Part du prix rendue lors d'une démolition, en centièmes. */
  refund: 50,
  /** Pendant ces jours, une démolition rend tout : c'est une erreur de placement. */
  regretDays: 10,
  /** Prix d'une case de route et du défrichage d'une case de roseaux. */
  road: 2,
  clearReeds: 6,
} as const;

/** Le palais achète et vend du grain par caravane. Vendre rapporte peu, racheter coûte cher. */
export const PALACE = {
  amount: 400,
  sellsAt: 200,
  buysAt: 80,
} as const;

export const TAX = {
  /** Taux possibles, en pour cent. Le taux normal ne change pas le moral. */
  min: 0,
  max: 20,
  normal: 10,
  /** Points de moral perdus ou gagnés par point d'écart au taux normal. */
  moralePerPoint: 1.4,
  /** Un scribe doit être passé depuis moins de jours que cela. */
  validDays: 90,
} as const;

export const FIRE = {
  /** Risque au-delà duquel un feu peut prendre. */
  danger: 45,
  /** Chaque jour, (risque - danger) chances sur `odds`. */
  odds: 9000,
  /** Durée d'un feu avant la ruine, en jours. */
  days: 34,
  /** Chances sur 1 000, par jour, de gagner un voisin. */
  spread: 8,
  /** Chances sur 1 000, par jour, que les voisins l'éteignent à coups de seaux. */
  buckets: 28,
} as const;

export const ILLNESS = {
  /** Variation du risque par jour, selon l'état de la maison. */
  base: 0.12,
  noWater: 0.4,
  hungry: 0.3,
  healed: 0.9,
  danger: 50,
  odds: 5000,
  /** Durée d'une maladie, en jours, et décès possibles sur 1 000 par jour. */
  days: 40,
  deaths: 45,
  contagion: 18,
} as const;

export const FAVOR = {
  start: 50,
  /** Faveur visée quand personne ne voit de prêtre, et quand tout le monde en voit. */
  neglected: 20,
  devoted: 85,
  /** Points par jour. Elle se gagne plus vite qu'elle ne se perd. */
  rise: 0.25,
  fall: 0.12,
  /** Les dieux ne regardent pas un hameau. */
  noticed: 60,
  angry: 30,
  feastBase: 60,
  feastPerPerson: 0.4,
  feastGain: 20,
  feastJoyDays: 90,
  feastWaitDays: 240,
} as const;

/** Taille des équipes et délais des marcheurs. */
export const WALKERS = {
  /** Ticks pour traverser une case. */
  ticksPerTile: 6,
  /** Même chose pour les voyageurs : arrivants, partants et caravanes. */
  travelerTicksPerTile: 4,
  /** Porteurs simultanés par bâtiment producteur, et acheteurs par marché. */
  porters: 2,
  buyers: 2,
  /** Jours entre deux tournées, à plein effectif. */
  restDays: 3,
  /** Pas maximum d'une tournée, en multiple de la portée. */
  budgetFactor: 3,
  /** Un marcheur sert les bâtiments à cette distance de la route. */
  reach: 2,
} as const;
