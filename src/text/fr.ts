import { PALACE } from '../data/balance';
import type { BuildingType, LaborGroup, MenuGroup } from '../data/buildings';
import { EVENTS, type EventId } from '../data/events';
import type { Good } from '../data/goods';
import type { Need } from '../data/housing';
import type { ScenarioId } from '../data/scenarios';
import type { PartnerId } from '../data/trade';
import type { LessonId } from '../data/tutorial';
import type { LoadProblem } from '../sim/save';
import type { Refusal } from '../sim/commands';
import type { LedgerKey, WalkerKind } from '../sim/types';

type P = Record<string, string | number>;

const number = new Intl.NumberFormat('fr-FR');
/** Nombre écrit à la française, avec une espace fine entre les milliers. */
export const n = (v: number | string): string => (typeof v === 'number' ? number.format(v) : v);
export const plural = (v: number, one: string, many: string): string => `${n(v)} ${Math.abs(v) < 2 ? one : many}`;

/** Durée en mois de jeu : « 2 ans et 4 mois ». */
export function duration(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years ? plural(years, 'an', 'ans') : '', rest ? `${n(rest)} mois` : ''].filter(Boolean).join(' et ') || 'moins d’un mois';
}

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

/** Raccourcis, pour le menu. Les lettres de déplacement suivent la position des touches. */
export const SHORTCUTS: readonly (readonly [keys: string, what: string])[] = [
  ['Espace', 'pause'],
  ['1  2  3', 'vitesse'],
  ['R', 'route'],
  ['X', 'démolir'],
  ['C', 'conseillers'],
  ['H', 'masquer l’interface'],
  ['Échap', 'ranger l’outil, fermer'],
  ['Z Q S D, flèches', 'déplacer la carte'],
  ['+  −', 'zoom'],
  ['Ctrl ou Cmd + S', 'enregistrer'],
];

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
  'food.slowMarket': (p) => `Dernier passage il y a ${p.days} jours. Le marché a trop de maisons à servir : il en faut un autre.`,
  'food.noGranary': () => 'La ville n’a pas de grenier.',
  'food.empty': () => 'Les greniers sont vides.',
  'food.onTheWay': () => 'Le marché attend sa livraison. Si cela dure, il en faut un second.',
  'food.farGranary': (p) => `Le marché attend sa livraison : le grenier est à ${p.steps} pas. Bâtissez un grenier plus proche, ou un second marché.`,
  'food.cutMarket': () => 'Aucune route ne relie le marché à un grenier.',
  'religion.ok': (p) => `Un prêtre est passé il y a ${p.days} jours.`,
  'religion.building': () => 'La ville n’a pas de temple.',
  'religion.far': (p) => `Aucun temple à moins de ${p.range} pas de route.`,
  'religion.idle': () => 'Le temple le plus proche n’a pas de bras.',
  'religion.waiting': () => 'Le prêtre n’est pas encore passé.',
  'religion.slow': (p) => `Dernier passage il y a ${p.days} jours. Le temple a trop de maisons à visiter.`,
  'health.ok': (p) => `Un médecin est passé il y a ${p.days} jours.`,
  'health.building': () => 'La ville n’a pas de dispensaire.',
  'health.far': (p) => `Aucun dispensaire à moins de ${p.range} pas de route.`,
  'health.idle': () => 'Le dispensaire le plus proche n’a pas de bras.',
  'health.waiting': () => 'Le médecin n’est pas encore passé.',
  'health.slow': (p) => `Dernier passage il y a ${p.days} jours. Le dispensaire a trop de maisons à visiter.`,
  'pottery.ok': () => 'Il reste de la vaisselle.',
  'pottery.stock': () => 'Aucun entrepôt n’a de poterie.',
  'pottery.market': () => 'Le marchand n’en a pas encore apporté.',
  'pottery.short': (p) => `La ville en use ${p.use} par mois et n’en fabrique que ${p.make}.`,
  'papyrus.ok': () => 'Il reste du papyrus.',
  'papyrus.stock': () => 'Aucun entrepôt n’a de papyrus.',
  'papyrus.market': () => 'Le marchand n’en a pas encore apporté.',
  'papyrus.short': (p) => `La ville en use ${p.use} par mois et n’en fabrique que ${p.make}.`,
  'variety.ok': () => 'Du grain et du poisson.',
  'variety.grain': () => 'Il manque du grain.',
  'variety.fish': () => 'Il manque du poisson : il vient des pêcheries.',
  'beauty.ok': (p) => `Quartier agréable (${p.now}).`,
  'beauty.none': (p) => `Quartier trop quelconque : ${p.now} sur ${p.goal}. Jardins, statues et temples aident, les ateliers nuisent.`,
};

/** Ce qu'une démolition fait perdre, en clair. Vide si rien d'important. */
export function lossText(loss: { people: number; food: number; goods: number; works: boolean }): string[] {
  const list: string[] = [];
  if (loss.people > 0) list.push(plural(loss.people, 'habitant délogé', 'habitants délogés'));
  if (loss.food > 0) list.push(`${n(loss.food)} de nourriture ${loss.food > 1 ? 'perdus' : 'perdu'}`);
  if (loss.goods > 0) list.push(plural(loss.goods, 'marchandise perdue', 'marchandises perdues'));
  if (loss.works) list.push('le chantier de la pyramide abandonné');
  return list;
}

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
  noGrain: 'Il n’y a pas assez de grain en réserve.',
  noRoom: 'Il n’y a plus de place dans les maisons.',
  noYard: 'Aucun entrepôt ne peut recevoir cette pierre.',
  fullLoad: `Il faut ${PALACE.amount} grains dans un même grenier.`,
  busy: 'La caravane du palais est déjà en route.',
  wait: 'Il faut laisser passer un peu de temps.',
  open: 'Cette route est déjà ouverte.',
  invalid: 'Ordre incompris.',
};

export const LOG_TEXT: Record<string, (p: P) => string> = {
  'flood.forecast': (p) => `Les prêtres attendent une crue de ${p.min} à ${p.max} coudées.`,
  'flood.good': (p) => `Crue de ${p.height} coudées : le limon couvre ${p.share} % de la plaine.`,
  'flood.weak': (p) => `Crue faible, ${p.height} coudées : ${p.share} % de la plaine seulement reçoit du limon.`,
  'flood.destructive': (p) => `Crue violente, ${p.height} coudées ! Les fermes basses sont noyées : demi-récolte pour elles.`,
  'harvest.done': (p) => `Moisson : ${n(p.total!)} grains dans ${plural(Number(p.farms), 'ferme', 'fermes')}.`,
  'harvest.noRoom': (p) => `Les greniers n’ont de place que pour ${n(p.room!)} grains. Le reste, ${n(p.extra!)}, sera perdu à la crue : bâtissez un grenier ou vendez du grain.`,
  'harvest.lost': (p) => `L’eau emporte ${n(p.lost!)} grains restés aux champs, faute de place dans les greniers.`,
  'food.soon': (p) => `Dans ${plural(Number(p.months), 'mois', 'mois')}, les greniers seront vides${Number(p.wait) > 0 ? `, et la moisson n’arrive que dans ${p.wait}` : ''}. Achetez du grain ou cessez de grandir.`,
  'house.decay.water': () => 'Des maisons déclinent : elles n’ont plus d’eau.',
  'house.decay.food': () => 'Des maisons déclinent : elles n’ont plus rien à manger.',
  'house.decay.religion': () => 'Des maisons déclinent : aucun prêtre ne passe plus.',
  'house.decay.pottery': () => 'Des maisons déclinent : elles n’ont plus de poterie.',
  'house.decay.health': () => 'Des maisons déclinent : aucun médecin ne passe plus.',
  'house.decay.variety': () => 'Des maisons déclinent : elles n’ont plus qu’un seul aliment.',
  'house.decay.beauty': () => 'Des maisons déclinent : leur quartier s’est enlaidi.',
  'house.decay.papyrus': () => 'Des maisons déclinent : elles n’ont plus de papyrus.',
  'fire.start': (p) => `Au feu ! ${BUILDING_TEXT[p.type as BuildingType].name} en flammes.`,
  'fire.out': (p) => `Le feu est éteint à temps (${BUILDING_TEXT[p.type as BuildingType].name.toLowerCase()}).`,
  'fire.ruin': (p) => `${BUILDING_TEXT[p.type as BuildingType].name} : il ne reste que des ruines.`,
  'illness.start': () => 'Une maladie se déclare. Le médecin doit passer.',
  'favor.low': () => 'Les dieux se détournent : leurs crues seront trop faibles ou trop fortes. Un temple ou une fête les apaise.',
  'favor.feast': (p) => `La ville est en fête : ${p.gain} points de faveur divine.`,
  'trade.open': (p) => `Route commerciale ouverte avec ${PARTNER_TEXT[p.partner as PartnerId].name}.`,
  'trade.done': (p) => `Caravane de ${PARTNER_TEXT[p.partner as PartnerId].name} : ${[p.earned ? `${n(p.earned)} debens reçus` : '', p.spent ? `${n(p.spent)} debens payés` : ''].filter(Boolean).join(', ')}.`,
  'trade.nothing': (p) => `La caravane de ${PARTNER_TEXT[p.partner as PartnerId].name} repart sans rien échanger.`,
  'trade.noWarehouse': (p) => `La caravane de ${PARTNER_TEXT[p.partner as PartnerId].name} ne trouve pas d’entrepôt ouvert.`,
  'site.stage': (p) => `Pyramide : étage ${p.stage} sur ${p.stages} terminé.`,
  'site.done': () => 'La pyramide est achevée. Sa pointe d’or brille au-dessus du fleuve.',
  'event.nomads': () => 'Des nomades s’arrêtent aux portes de la ville.',
  'event.nomads.yes': (p) => `${plural(Number(p.people), 'nomade s’installe', 'nomades s’installent')} en ville.`,
  'event.locusts': () => 'Un nuage de sauterelles approche des champs.',
  'event.locusts.yes': () => 'La fumée a détourné les sauterelles.',
  'event.locusts.hit': (p) => `Les sauterelles ont mangé ${p.loss} % des épis.`,
  'event.locusts.miss': () => 'Le vent a tourné. Les sauterelles sont passées plus loin.',
  'event.levy': () => 'Un messager du palais demande du grain.',
  'event.levy.yes': (p) => `Le palais vous remercie et paie ${n(p.pay!)} debens.`,
  'event.levy.no': () => 'Le messager repart les mains vides. Les prêtres l’ont entendu.',
  'event.master': () => 'Un maître artisan est de passage.',
  'event.master.yes': (p) => `Potiers et papetiers produisent ${p.bonus} % de plus pendant un an.`,
  'event.bull': () => 'Un veau tacheté est né près du temple.',
  'event.bull.yes': (p) => `La ville fête le veau sacré : ${p.favor} points de faveur.`,
  'event.bull.no': (p) => `Le veau est vendu ${n(p.sale!)} debens. Les prêtres font la grimace.`,
  'event.barge': () => 'Une barge chargée de pierre s’est échouée.',
  'event.barge.yes': (p) => `${p.stone} blocs de pierre rejoignent l’entrepôt.`,
  'event.fever': () => 'Une fièvre monte des marais.',
  'event.fever.yes': () => 'Les remèdes ont été distribués à temps.',
  'event.fever.no': () => 'La fièvre se répand dans les maisons.',
  'house.unreachable': () => 'Une maison est inaccessible : l’eau, la roche ou d’autres bâtiments barrent le passage.',
  'city.leaving': () => 'Le moral est si bas que des familles quittent la ville.',
  'gift.sent': (p) => `Premier grenier ouvert : le palais vous offre ${n(p.amount!)} grains, la caravane arrive.`,
  'gift.done': (p) => `La caravane du palais livre ${n(p.amount!)} grains offerts.`,
  'palaceSells.sent': (p) => `Le palais envoie ${n(p.amount!)} grains par la route royale.`,
  'palaceSells.lost': (p) => `Plus de grenier où livrer : le palais reprend son grain et rend ${n(p.price!)} debens.`,
  'palaceSells.done': (p) => `La caravane du palais livre ${n(p.amount!)} grains.`,
  'palaceBuys.sent': (p) => `Une caravane du palais vient chercher ${n(p.amount!)} grains.`,
  'palaceBuys.done': (p) => `Le palais emporte ${n(p.amount!)} grains et paie ${n(p.price!)} debens.`,
  'debt.start': () => 'Le trésor est vide. Après un an de dette, le palais vous remplacera.',
  'debt.half': () => 'Six mois de dette. Le palais perd patience.',
};

/** Rencontres : contexte et réponses. Chaque réponse annonce son prix et son effet. */
export const EVENT_TEXT: Record<EventId, { title: string; text: string; answers: readonly [{ label: string; effect: string }, { label: string; effect: string }] }> = {
  nomads: {
    title: 'Des nomades aux portes',
    text: 'Quatre familles du désert demandent l’hospitalité. Elles ont faim et savent travailler.',
    answers: [
      { label: 'Les accueillir', effect: `${EVENTS.nomads.grain} grains, jusqu’à ${EVENTS.nomads.groups * 5} habitants de plus` },
      { label: 'Les renvoyer', effect: `faveur des dieux −${EVENTS.nomads.snubFavor}` },
    ],
  },
  locusts: {
    title: 'Des sauterelles',
    text: 'Un nuage sombre vient du sud. Il sera bientôt au-dessus des blés.',
    answers: [
      { label: 'Enfumer les champs', effect: `${EVENTS.locusts.cost} debens, récolte sauvée` },
      { label: 'Attendre', effect: `une chance sur deux de perdre ${EVENTS.locusts.loss} % des épis` },
    ],
  },
  levy: {
    title: 'Le palais demande du grain',
    text: 'Une cité voisine a faim. Le palais compte sur vos greniers.',
    answers: [
      { label: 'Envoyer le grain', effect: `${EVENTS.levy.grain} grains contre ${EVENTS.levy.pay} debens` },
      { label: 'Refuser', effect: `faveur des dieux −${EVENTS.levy.snubFavor}` },
    ],
  },
  master: {
    title: 'Un maître artisan',
    text: 'Il connaît des secrets de four et de colle. Il resterait bien quelque temps, contre un bon salaire.',
    answers: [
      { label: 'L’engager', effect: `${EVENTS.master.cost} debens, poterie et papyrus +${EVENTS.master.bonus} % pendant un an` },
      { label: 'Le laisser partir', effect: 'aucun effet' },
    ],
  },
  bull: {
    title: 'Un veau sacré',
    text: 'Il porte une lune blanche au front. Les prêtres y voient un signe. Un marchand y voit un bon prix.',
    answers: [
      { label: 'L’offrir au temple', effect: `${EVENTS.bull.cost} debens, faveur des dieux +${EVENTS.bull.favor}` },
      { label: 'Le vendre', effect: `+${EVENTS.bull.sale} debens, faveur −${EVENTS.bull.saleFavor}` },
    ],
  },
  barge: {
    title: 'Une barge échouée',
    text: 'Son capitaine cède la cargaison de pierre avant que le fleuve ne la prenne.',
    answers: [
      { label: 'Racheter la pierre', effect: `${EVENTS.barge.cost} debens, ${EVENTS.barge.stone} blocs à l’entrepôt` },
      { label: 'Passer son chemin', effect: 'aucun effet' },
    ],
  },
  fever: {
    title: 'La fièvre des marais',
    text: 'Après la crue, l’air est lourd et les enfants toussent. Les médecins demandent des remèdes.',
    answers: [
      { label: 'Payer les remèdes', effect: `${EVENTS.fever.cost} debens, risque de maladie en forte baisse` },
      { label: 'Laisser passer', effect: 'risque de maladie en hausse partout' },
    ],
  },
};

/** Points à surveiller, dans le conseil de la ville. */
const LACK_TEXT = { religion: 'prêtre', pottery: 'poterie', health: 'médecin', variety: 'second aliment', beauty: 'cadre agréable', papyrus: 'papyrus' } as const;

export const ISSUE_TEXT: Record<string, (p: P) => string> = {
  burning: (p) => `${plural(Number(p.count), 'bâtiment brûle', 'bâtiments brûlent')}.`,
  sick: (p) => `${plural(Number(p.count), 'maison malade', 'maisons malades')} : un médecin doit y passer.`,
  hungry: (p) => `${plural(Number(p.count), 'maison n’a', 'maisons n’ont')} plus rien à manger. ${REASON_TEXT[p.why!]?.(p) ?? ''}`,
  ...Object.fromEntries((['religion', 'pottery', 'health', 'variety', 'beauty', 'papyrus'] as const).map((need) => [
    `lack.${need}`, (p: P) => `${plural(Number(p.count), 'maison va', 'maisons vont')} décliner, faute de ${LACK_TEXT[need]}. ${REASON_TEXT[p.why!]?.(p) ?? ''}`,
  ])),
  shortage: (p) => (Number(p.months) < 1 ? `Les greniers sont presque vides et la moisson est dans ${p.wait} mois.` : `Il reste ${p.months} mois de nourriture, la moisson est dans ${p.wait} mois.`),
  debt: (p) => `Trésor en dette depuis ${plural(Number(p.days), 'jour', 'jours')}. Au bout d’un an, le palais vous remplace.`,
  noRoad: (p) => `${plural(Number(p.count), 'bâtiment n’est relié', 'bâtiments ne sont reliés')} à aucune route.`,
  cutOff: (p) => `${plural(Number(p.count), 'bâtiment ne peut rien livrer : aucune route ne le relie', 'bâtiments ne peuvent rien livrer : aucune route ne les relie')} à un grenier ou à un entrepôt.`,
  noTaker: (p) => `${plural(Number(p.count), 'bâtiment n’a', 'bâtiments n’ont')} nulle part où livrer : il manque un grenier ou un entrepôt.`,
  shutIn: (p) => `${plural(Number(p.count), 'maison est inaccessible', 'maisons sont inaccessibles')} : l’eau, la roche ou d’autres bâtiments barrent le passage.`,
  houseNoRoad: (p) => `${plural(Number(p.count), 'maison est', 'maisons sont')} à plus de 2 cases d’une route.`,
  noWater: (p) => `${plural(Number(p.count), 'maison n’a pas', 'maisons n’ont pas')} de puits à portée.`,
  idle: (p) => `${plural(Number(p.count), 'bâtiment est vide', 'bâtiments sont vides')}, faute de bras.`,
  jobs: (p) => `Il manque ${plural(Number(p.count), 'travailleur', 'travailleurs')}.`,
  granaryRoom: (p) => `Les greniers seront trop petits : ${n(p.extra!)} grains de la prochaine moisson resteraient dehors.`,
  fireRisk: (p) => `Risque de feu dans ${plural(Number(p.count), 'bâtiment', 'bâtiments')} : aucune ronde n’y passe.`,
  noClay: (p) => `${plural(Number(p.count), 'potier attend', 'potiers attendent')} de l’argile.`,
  bayFull: (p) => `${plural(Number(p.count), 'entrepôt a', 'entrepôts ont')} une réserve pleine : exportez, ou bâtissez-en un autre.`,
  favor: () => 'Les dieux se détournent de la ville : les crues à venir en souffriront. Un temple ou une fête les apaise.',
};

export const DELIVERY_TEXT = {
  ok: '',
  none: { food: 'La ville n’a pas de grenier où livrer.', goods: 'La ville n’a pas d’entrepôt où livrer.' },
  cut: { food: 'Aucune route ne relie ce bâtiment à un grenier. La récolte sera perdue.', goods: 'Aucune route ne relie ce bâtiment à un entrepôt ou à un atelier.' },
  full: { food: 'Tous les greniers reliés sont pleins ou fermés.', goods: 'Tous les entrepôts reliés sont pleins ou fermés.' },
} as const;

export const OVERLAY_TEXT = {
  none: { name: 'Vue normale', low: '', high: '' },
  water: { name: 'Eau', low: 'à sec', high: 'servie' },
  food: { name: 'Nourriture', low: 'vide', high: 'garde-manger plein' },
  fertility: { name: 'Terres et crue', low: 'haute : forte crue nécessaire', high: 'basse : sûre par faible crue' },
  fire: { name: 'Feu', low: 'danger', high: 'sûr' },
  health: { name: 'Santé', low: 'malade', high: 'en bonne santé' },
  religion: { name: 'Prêtres', low: 'jamais vus', high: 'vus récemment' },
  tax: { name: 'Impôts', low: 'ne paie pas', high: 'paie' },
  beauty: { name: 'Cadre de vie', low: 'laid', high: 'agréable' },
} as const;

/** Ce qui retarde la pyramide, et quoi faire. */
export const BRAKE_TEXT = {
  stone: 'La pierre est le frein : une autre carrière, ou de la pierre achetée aux caravanes, irait plus vite.',
  quarry: 'La pierre est le frein : les carrières manquent de bras. Montez les chantiers dans l’ordre d’embauche, ou logez plus de monde.',
  hands: 'Les bras sont le frein : montez les chantiers dans l’ordre d’embauche, ou logez plus de monde.',
} as const;

/** Fin de la dernière mission. */
export const EPILOGUE = 'La pyramide se dresse au bord du désert, et votre nom est gravé à sa base. Vous avez rempli les trois missions du palais. Le fleuve, lui, montera encore l’an prochain.';

export const OUTCOME_TEXT: Record<string, { title: string; text: string }> = {
  won: { title: 'Mission accomplie', text: 'Le palais est satisfait de votre travail.' },
  'lost.debt': { title: 'Le palais vous remplace', text: 'La ville est restée endettée une année entière.' },
  'lost.empty': { title: 'La ville est déserte', text: 'Les derniers habitants sont partis.' },
  'lost.time': { title: 'Trop tard', text: 'Le délai accordé par le palais est écoulé.' },
};

export const PARTNER_TEXT: Record<PartnerId, { name: string; about: string }> = {
  gebal: { name: 'Gebal', about: 'Port de la côte. Ses scribes manquent toujours de papyrus.' },
  abou: { name: 'Abou', about: 'Ville des cataractes. Sa pierre descend le fleuve.' },
  oasis: { name: 'l’Oasis', about: 'Marché du désert, à dix jours de marche.' },
};

export const MORALE_TEXT: Record<string, string> = {
  base: 'Humeur habituelle', water: 'Accès à l’eau', food: 'Assiettes pleines', jobs: 'Bras sans travail', debt: 'Trésor vide', taxes: 'Impôts', favor: 'Faveur des dieux', feast: 'Souvenir de la fête', sick: 'Maladie',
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

export const LESSON_TEXT: Record<LessonId, { title: string; text: string; tip?: string }> = {
  look: { title: 'Regarder', text: 'Faites glisser la carte pour vous déplacer, puis changez le zoom avec la molette.', tip: 'Les flèches et la carte réduite marchent aussi.' },
  houses: { title: 'Loger', text: 'Choisissez « Maison » dans Habitat et posez-en six au bord de la route royale, sur les cases claires.', tip: 'Une maison doit être à 2 cases d’une route au plus.' },
  well: { title: 'Donner à boire', text: 'Posez un puits au milieu des maisons. La zone bleue montre celles qu’il sert.' },
  time: { title: 'Lancer le temps', text: 'Le jeu est en pause. Appuyez sur espace, ou sur le bouton de vitesse, et regardez arriver les premières familles.', tip: 'Les touches 1, 2 et 3 changent la vitesse.' },
  road: { title: 'Rejoindre la terre noire', text: 'Avec l’outil Route, tracez un chemin de la route royale jusqu’à la plaine sombre.', tip: 'Un clic, on glisse, on relâche.' },
  farm: { title: 'Labourer', text: 'Dans Nourriture, posez une ferme sur la plaine, contre la route. La bulle annonce sa récolte.', tip: 'Près du fleuve, la terre reçoit du limon même par faible crue.' },
  granary: { title: 'Garder', text: 'Posez un grenier au bord de la route. Dès qu’il ouvre, le palais vous offre un premier chargement de grain.' },
  market: { title: 'Distribuer', text: 'Posez un marché près des maisons. Son marchand suit les routes et sert les maisons colorées.' },
  inspect: { title: 'Comprendre', text: 'Cliquez sur une maison. Sa fiche dit ce qui la fait vivre et ce qu’il lui manque pour grandir.' },
  grow: { title: 'Grandir', text: 'Laissez passer le temps. Avec de l’eau et de la nourriture, les huttes deviennent des maisons de briques et logent plus de monde.' },
  advice: { title: 'Prévoir', text: 'Cliquez sur le blé dans la barre du haut. La maîtresse des greniers montre si la réserve tiendra jusqu’à la moisson.', tip: 'Le temps s’arrête pendant le conseil.' },
  harvest: { title: 'Moissonner', text: 'La moisson arrive au mois 10. Accélérez le temps et regardez les porteurs remplir le grenier.', tip: 'Ensuite, le fleuve monte et prépare la récolte suivante.' },
  done: { title: 'Vous savez l’essentiel', text: 'Une moisson par an, des bras pour la faire, des greniers pour la garder. Le palais vous attend pour votre première mission.' },
};

export const PROBLEM_TEXT: Record<LoadProblem, string> = {
  notJson: 'Ce fichier est illisible. Ce n’est pas une sauvegarde de Terre Noire.',
  notOurs: 'Ce fichier ne vient pas de Terre Noire.',
  tooNew: 'Cette sauvegarde vient d’une version plus récente du jeu. Mettez le jeu à jour pour l’ouvrir.',
  tooOld: 'Cette sauvegarde vient d’une version trop ancienne, que le jeu ne sait plus lire.',
  damaged: 'Cette sauvegarde est abîmée. Exportez-la de nouveau si vous avez encore l’original.',
  invalid: 'Cette sauvegarde contient des valeurs impossibles. Elle n’a pas été ouverte.',
};

export const SCENARIO_TEXT: Record<ScenarioId, { name: string; place: string; brief: string[] }> = {
  lesson: { name: 'Premiers pas', place: 'Tutoriel', brief: ['Treize courtes leçons pour bâtir un premier village.'] },
  furrow: {
    name: 'Le premier sillon',
    place: 'La boucle du fleuve',
    brief: [
      'Le palais vous confie une plaine vide et une bourse. Faites-en un village capable de se nourrir seul.',
      'La récolte vient une fois par an. Avant elle, il faut des maisons, donc des bras. Après elle, il faut des greniers.',
    ],
  },
  reeds: {
    name: 'Argile et papyrus',
    place: 'Les marais du sud',
    brief: [
      'La plaine est étroite, mais les berges donnent de l’argile et des roseaux. Faites-en de la poterie et du papyrus, et vendez-les aux caravanes.',
      'De belles maisons veulent un temple et de la vaisselle. Elles logent aussi plus de monde : prévoyez les fermes avant le temple. Gardez un œil sur le feu et les fièvres.',
    ],
  },
  eternity: {
    name: 'La demeure d’éternité',
    place: 'La falaise rouge',
    brief: [
      'Le roi veut une pyramide au pied de la falaise. La pierre est proche, la bonne terre est rare et la crue capricieuse.',
      'Le chantier avance surtout pendant la crue, quand les paysans sont libres. Les dieux doivent rester bien disposés.',
    ],
  },
  freeBend: { name: 'La boucle du fleuve', place: 'Bac à sable', brief: ['Une plaine large et sûre. Aucun objectif, aucun délai.'] },
  freeMarsh: { name: 'Les marais du sud', place: 'Bac à sable', brief: ['Roseaux et argile en abondance. Aucun objectif, aucun délai.'] },
  freeCliffs: { name: 'La falaise rouge', place: 'Bac à sable', brief: ['De la pierre partout, peu de terre noire. Aucun objectif, aucun délai.'] },
};
