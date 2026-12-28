import type { BuildingType, LaborGroup, MenuGroup } from '../data/buildings';
import type { Good } from '../data/goods';
import type { Need } from '../data/housing';
import type { ScenarioId } from '../data/scenarios';
import type { Refusal } from '../sim/commands';
import type { LedgerKey, WalkerKind } from '../sim/types';

type P = Record<string, string | number>;

const number = new Intl.NumberFormat('fr-FR');
/** Nombre écrit à la française, avec une espace fine entre les milliers. */
export const n = (v: number | string): string => (typeof v === 'number' ? number.format(v) : v);
export const plural = (v: number, one: string, many: string): string => `${n(v)} ${Math.abs(v) < 2 ? one : many}`;

export const TITLE = 'Terre Noire';
export const SUBTITLE = 'Bâtir une cité au rythme du Nil';

export const SEASONS = { flood: 'Crue', sowing: 'Semailles', harvest: 'Moisson' } as const;

export const BUILDING_TEXT: Record<BuildingType, { name: string; role: string; hint?: string }> = {
  house: { name: 'Maison', role: 'Un terrain où une famille vient s’installer.', hint: 'Glissez pour en placer plusieurs. À 2 cases d’une route au plus.' },
  well: { name: 'Puits', role: 'Donne de l’eau aux maisons, à 4 cases à la ronde.' },
  farm: { name: 'Ferme', role: 'Une récolte par an. Sa taille dépend du limon et des bras.', hint: 'Sur la plaine seulement, au bord d’une route.' },
  fishery: { name: 'Pêcherie', role: 'Du poisson toute l’année, un second aliment.', hint: 'Au bord du fleuve.' },
  granary: { name: 'Grenier', role: 'Garde la nourriture d’une récolte à l’autre.', hint: 'Au bord d’une route.' },
  market: { name: 'Marché', role: 'Un marchand porte la nourriture de porte en porte.', hint: 'Sert les maisons à 24 pas de route.' },
  claypit: { name: 'Glaisière', role: 'Extrait l’argile des berges.', hint: 'À 3 cases du fleuve au plus.' },
  potter: { name: 'Potier', role: 'Transforme l’argile en poterie.' },
  papermaker: { name: 'Papetier', role: 'Fait du papyrus avec les roseaux.', hint: 'À 2 cases des roseaux au plus.' },
  quarry: { name: 'Carrière', role: 'Taille des blocs de pierre.', hint: 'Contre la roche.' },
  warehouse: { name: 'Entrepôt', role: 'Garde les biens et accueille les caravanes.' },
  temple: { name: 'Temple', role: 'Un prêtre visite les maisons. Les dieux apprécient.' },
  taxoffice: { name: 'Maison du scribe', role: 'Un scribe lève l’impôt de porte en porte.' },
  firehouse: { name: 'Garde du feu', role: 'Une ronde qui prévient et éteint les incendies.' },
  clinic: { name: 'Dispensaire', role: 'Un médecin visite les maisons et freine les maladies.' },
  garden: { name: 'Jardin', role: 'Embellit les alentours.' },
  statue: { name: 'Statue', role: 'Embellit beaucoup les alentours.' },
  pyramid: { name: 'Pyramide à degrés', role: 'Le grand chantier de la cité, étage par étage.' },
  ruin: { name: 'Ruines', role: 'Les restes d’un bâtiment brûlé.' },
};

export const MENU_TEXT: Record<MenuGroup, string> = {
  housing: 'Habitat',
  food: 'Nourriture',
  crafts: 'Artisanat',
  services: 'Services',
  works: 'Chantier',
};

export const LABOR_TEXT: Record<LaborGroup, string> = {
  food: 'Nourriture',
  services: 'Services',
  crafts: 'Artisanat',
  works: 'Chantier',
};

export const HOUSE_NAMES = [
  'Terrain à bâtir', 'Abri de roseaux', 'Hutte de torchis', 'Maison de briques', 'Maison blanchie', 'Maison à étage', 'Belle demeure', 'Villa',
] as const;

export const GOOD_TEXT: Record<Good, string> = {
  grain: 'Grain', fish: 'Poisson', clay: 'Argile', pottery: 'Poterie', stone: 'Pierre', papyrus: 'Papyrus',
};

export const NEED_TEXT: Record<Need, string> = {
  water: 'Eau', food: 'Nourriture', religion: 'Prêtre', pottery: 'Poterie', health: 'Médecin', variety: 'Deux aliments', beauty: 'Cadre de vie', papyrus: 'Papyrus',
};

/** État d'un besoin, dans la fiche d'une maison. */
export const REASON_TEXT: Record<string, (p: P) => string> = {
  'water.ok': () => 'Un puits est à portée.',
  'water.none': (p) => `Aucun puits à moins de ${p.radius} cases.`,
  'food.ok': (p) => `De quoi manger pendant ${n(p.months!)} mois.`,
  'road.none': (p) => `Aucune route à moins de ${p.reach} cases : personne ne peut passer.`,
  'food.noMarket': () => 'La ville n’a pas de marché.',
  'food.farMarket': (p) => `Aucun marché à moins de ${p.range} pas de route.`,
  'food.pausedMarket': () => 'Le marché le plus proche est suspendu.',
  'food.idleMarket': () => 'Le marché le plus proche n’a pas de bras.',
  'food.waiting': () => 'Le marchand n’est pas encore passé.',
  'food.slowMarket': (p) => `Dernier passage il y a ${p.days} jours. Le marché a trop de maisons à servir.`,
  'food.noGranary': () => 'La ville n’a pas de grenier.',
  'food.empty': () => 'Les greniers sont vides.',
  'food.onTheWay': () => 'Le marché attend sa livraison.',
};

export const REFUSAL_TEXT: Record<Refusal, string> = {
  outside: 'Hors de la carte.',
  occupied: 'La place est prise.',
  locked: 'Pas disponible dans cette mission.',
  money: 'Le trésor ne suit plus.',
  needDry: 'Il faut un sol sec et libre.',
  needPlain: 'Une ferme se place sur la plaine.',
  needRiver: 'Il faut être au bord du fleuve.',
  needRock: 'Il faut être contre la roche.',
  needReeds: 'Il faut des roseaux tout près.',
  nearPlain: 'Il faut être près de la plaine.',
  royalRoad: 'La route royale appartient au palais.',
  nothing: 'Rien à faire ici.',
  granary: 'Il faut un grenier ouvert avec de la place.',
  noGrain: 'Il faut 400 grains dans un même grenier.',
  busy: 'La caravane du palais est déjà en route.',
  invalid: 'Ordre incompris.',
};

export const LOG_TEXT: Record<string, (p: P) => string> = {
  'flood.forecast': (p) => `Les prêtres attendent une crue de ${p.min} à ${p.max} coudées.`,
  'flood.good': (p) => `Crue de ${p.height} coudées : le limon couvre ${p.share} % de la plaine.`,
  'flood.weak': (p) => `Crue faible, ${p.height} coudées : ${p.share} % de la plaine seulement reçoit du limon.`,
  'flood.destructive': (p) => `Crue violente, ${p.height} coudées ! Les fermes basses sont noyées : demi-récolte pour elles.`,
  'harvest.done': (p) => `Moisson : ${n(p.total!)} grains dans ${plural(Number(p.farms), 'ferme', 'fermes')}.`,
  'harvest.lost': (p) => `L’eau emporte ${n(p.lost!)} grains restés aux champs, faute de place dans les greniers.`,
  'house.decay.water': () => 'Des maisons déclinent : elles n’ont plus d’eau.',
  'house.decay.food': () => 'Des maisons déclinent : elles n’ont plus rien à manger.',
  'house.unreachable': () => 'Des arrivants ne trouvent pas de chemin jusqu’à une maison.',
  'city.leaving': () => 'Le moral est si bas que des familles quittent la ville.',
  'gift.sent': (p) => `Premier grenier ouvert : le palais vous offre ${n(p.amount!)} grains, la caravane arrive.`,
  'gift.done': (p) => `La caravane du palais livre ${n(p.amount!)} grains offerts.`,
  'palaceSells.sent': (p) => `Le palais envoie ${n(p.amount!)} grains par la route royale.`,
  'palaceSells.done': (p) => `La caravane du palais livre ${n(p.amount!)} grains.`,
  'palaceBuys.sent': (p) => `Une caravane du palais vient chercher ${n(p.amount!)} grains.`,
  'palaceBuys.done': (p) => `Le palais emporte ${n(p.amount!)} grains et paie ${n(p.price!)} debens.`,
  'debt.start': () => 'Le trésor est vide. Après un an de dette, le palais vous remplacera.',
  'debt.half': () => 'Six mois de dette. Le palais perd patience.',
};

export const OUTCOME_TEXT: Record<string, { title: string; text: string }> = {
  won: { title: 'Mission accomplie', text: 'Le palais est satisfait de votre travail.' },
  'lost.debt': { title: 'Le palais vous remplace', text: 'La ville est restée endettée une année entière.' },
  'lost.empty': { title: 'La ville est déserte', text: 'Les derniers habitants sont partis.' },
  'lost.time': { title: 'Trop tard', text: 'Le délai accordé par le palais est écoulé.' },
};

export const MORALE_TEXT: Record<string, string> = {
  base: 'Humeur habituelle', water: 'Accès à l’eau', food: 'Assiettes pleines', jobs: 'Bras sans travail', debt: 'Trésor vide',
};

export const LEDGER_TEXT: Record<LedgerKey, string> = {
  grant: 'Dotation du palais', taxes: 'Impôts', exports: 'Exportations', refunds: 'Démolitions', building: 'Constructions', upkeep: 'Entretien',
  imports: 'Importations', relief: 'Grain du palais', feasts: 'Fêtes',
};

export const WALKER_TEXT: Record<WalkerKind, { name: string; line: string }> = {
  settler: { name: 'Nouveaux venus', line: 'On nous a promis une maison par ici.' },
  leaver: { name: 'Famille sur le départ', line: 'Il n’y a plus de place pour nous. On s’en va.' },
  porter: { name: 'Porteur', line: 'Attention, c’est lourd !' },
  buyer: { name: 'Acheteuse du marché', line: 'Je remplis les étals, je reviens vite.' },
  seller: { name: 'Marchand', line: 'Du grain ! Du bon grain !' },
  priest: { name: 'Prêtre', line: 'Que Hâpy vous soit favorable.' },
  healer: { name: 'Médecin', line: 'Buvez de l’eau propre et reposez-vous.' },
  scribe: { name: 'Scribe du trésor', line: 'Tout est noté sur le papyrus.' },
  warden: { name: 'Garde du feu', line: 'Rien ne brûle par ici. Pas encore.' },
  merchant: { name: 'Caravane', line: 'La route est longue depuis le palais.' },
  stroller: { name: 'Habitant', line: 'Belle journée au bord du fleuve.' },
};

export const SCENARIO_TEXT: Record<ScenarioId, { name: string; place: string; brief: string[] }> = {
  furrow: {
    name: 'Le premier sillon',
    place: 'La boucle du fleuve',
    brief: [
      'Le palais vous confie une plaine vide et une bourse. Faites-en un village capable de se nourrir seul.',
      'La récolte vient une fois par an. Avant elle, il faut des maisons, donc des bras. Après elle, il faut des greniers.',
    ],
  },
};
