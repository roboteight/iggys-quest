import { BOSSES, LEVELS } from '../game/levels';

/** A picture in a gallery: a concept sheet (765 x 1024) with what it is and what it does. */
export interface Sheet {
  file: string;
  name: string;
  text: string;
  alt: string;
  /** a small line above the name, such as the boss's level */
  where?: string;
}

/** A themed set of sheets shown as one gallery. */
export interface GalleryDef {
  id: string;
  title: string;
  tagline: string;
  items: Sheet[];
}

export const sheet = (file: string) => `art/${file}.webp`;

/** One accent colour per level look. */
export const ACCENT: Record<string, string> = {
  city: '#8fa1c4', hollow: '#b7a1e8', wastes: '#e08a45', drowned: '#4fd1a1', void: '#ff4fd8', spores: '#7dffc0', war: '#e0813a', ice: '#9fd8ff', dunes: '#e8c070', wind: '#86cdbb', locks: '#4fb39a', sky: '#8fc4ff', plant: '#ff6a2a', foundry: '#ffb347',
};

export const IGGY_ALT = 'Concept art sheet for Iggy: a lanky retro robot of dented cream and teal steel with a glass dome head, alien eyes and a coiled antenna with a light bulb on top, analogue dials on his chest and a raygun on his belt. Smaller drawings show his back, the raygun and the chest meter, labelled “low power design”.';
export const ARSENAL_ALT = 'Concept art sheet of Iggy’s arsenal: four retro rayguns in teal steel and brass. 1, the Blaster, with a spiral coil barrel and heat fins. 2, the Twin blaster, with two spiral barrels and a second handle. 3, the Spread gun, with a three-nozzle emitter, a pump fore-end and an external power cell. 4, the Rocket launcher, with a flared exhaust, a scope and a rocket loaded at the front.';

/** Iggy's suits in the order he earns them (SUITS in game/art.ts), each with its concept sheet. */
export const SUITS: (Sheet & { rings: string })[] = [
  { file: 'iggy', name: 'Rusty Original', rings: 'Where he starts',
    text: 'No special ability, and he is at his clumsiest: he trips, sheds bolts and puffs smoke. A hit in this suit costs a life.',
    alt: IGGY_ALT },
  { file: 'iggy-patchwork', name: 'Patchwork', rings: '10 secret boards',
    text: 'Takes a hit for him. Steadier on his feet, though he still trips and sheds parts now and then.',
    alt: 'Concept art sheet for Patchwork Iggy: mismatched welded armour plates and rusty copper patches over his old body, a reinforced dome cage with two antennae, a scrap battery pack and grapple tool, and hover-booster tread boots. Smaller drawings show his back, the pauldrons, his headlamp and the gauges.' },
  { file: 'iggy-steel-sentinel', name: 'Steel Sentinel', rings: '20 secret boards',
    text: 'Dash: press Shoot when he has no gun for a burst forward that smashes pylons, walls and enemies. Hardly rattles.',
    alt: 'Concept art sheet for Steel Sentinel Iggy: heavy riveted steel plating and bulky pauldrons, a caged dome, hydraulic shock absorbers on his legs and anchored stomping boots. Smaller drawings show his back, the heavy-duty Sentinel blaster and a boot.' },
  { file: 'iggy-night-guardian', name: 'Night Guardian', rings: '30 secret boards',
    text: 'Ground pound: press Duck in mid-air to slam straight down and smash everything nearby. No more tripping or smoke.',
    alt: 'Concept art sheet for Night Guardian Iggy: dark steel night-ops armour with amber lamps, night-vision sensors and a searchlight on the dome, a pneumatic claw and heavy weighted impact boots. Smaller drawings show his back, the upgraded night-ops blaster and a boot.' },
  { file: 'iggy-gold-circuit', name: 'Gold Circuit', rings: '40 secret boards',
    text: 'Fly: after a double jump, keep holding Jump to rise on jets for about three seconds, then glide down slowly. Landing refuels. Everything finally works, and nothing rattles.',
    alt: 'Concept art sheet for Gold Circuit Iggy: ornate gold and brass prestige armour with glowing circuit conduits, a gold dome cage with coiled antennae, a pneumatic claw and stabilising impact boots. Smaller drawings show his back, the heavy gold blaster and a boot.' },
];

export const GUNS = [
  { name: 'Blaster', text: 'One bolt at a time. Shots fly low when he ducks, so they hit crawlers.' },
  { name: 'Twin blaster', text: 'Two bolts side by side with every shot.' },
  { name: 'Spread gun', text: 'Three bolts in a fan, for flyers and anything above or below him.' },
  { name: 'Rocket launcher', text: 'A slower rocket that explodes, smashing everything around where it lands.' },
];

const E: Record<string, Sheet> = Object.fromEntries(([
  { file: 'skeleton-soldier', name: 'Skeleton soldiers', text: 'They patrol the rooftops and trenches. Land on their heads to stomp them, or shoot them.',
    alt: 'Concept art sheet for the Skeleton-Soldier: a mechanical skeleton in a dented soldier’s helmet with a glowing orange ribcage, carrying a retro rifle with a bayonet. Smaller drawings show its back, ribcage and knee joint.' },
  { file: 'crawler', name: 'Crawlers', text: 'Low, quick and sneaky. Duck to shoot them, because standing shots fly right over.',
    alt: 'Concept art sheet for the Crawler: a riveted, rusty mech tarantula with a cluster of glowing orange eyes, fangs, a gun under its mandibles and spiked, multi-jointed legs. Smaller drawings show its eyes, a spiked leg and the front pincers.' },
  { file: 'death-ray', name: 'Death-rays', text: 'Riveted metal manta rays that hover above the roofs and dive when they flash red. Stomp them or shoot them.',
    alt: 'Concept art sheet for the Death Ray: a riveted, weathered metal manta ray with glowing orange eyes, a segmented stinger tail and an under-mounted emitter dish. Smaller drawings show the emitter, the stinger and the wing plating.' },
  { file: 'rust-hound', name: 'Rust Hounds', text: 'Fast, low robot dogs that charge the moment they spot Iggy. Their springy legs coil when they land, so stomp them then.',
    alt: 'Concept art sheet for the Rust Hound: a low-slung robot dog of rusty, teal-patched scrap metal with a spiked back, a crushing jaw, a glowing orange eye and a chain-segmented tail. Smaller drawings show its charging pose, its skull and a coiled spring leg joint.' },
  { file: 'grenadier', name: 'Grenadiers', text: 'Armoured bombers with a lobber arm and an ammo hopper on their backs. They throw fused bombs in high arcs, and a bomb can be shot down in flight.',
    alt: 'Concept art sheet for the Grenadier: a heavily armoured skeleton-faced robot in a grate helmet with a spring-loaded lobber arm, a bandolier and a hopper of fuse-lit bombs on its back. Smaller drawings show its back and a single round bomb.' },
  { file: 'shield-guard', name: 'Shield Guards', text: 'They hide behind a huge round shield that bounces shots away. Jump on the flat head, or get round behind them to the exposed gears.',
    alt: 'Concept art sheet for the Shield Guard: a bulky, spiked robot in a flat-topped helmet behind a massive round riveted shield, with sparks bouncing off it. Smaller drawings show the shield, the exposed rear gears and the vulnerable head.' },
  { file: 'gearbat', name: 'Gearbats', text: 'Erratic flyers with spinning, gear-spoked wings and chain-segmented tails. They swoop in wild arcs, so wait for the gap.',
    alt: 'Concept art sheet for the Gearbat: a bat-like flying robot with a skull face, glowing orange eyes, ragged gear-spoked wings, small rocket vents and a chain-segmented tail. Smaller drawings show its wing, head, pincer claws and back view.' },
  { file: 'burrower', name: 'Burrowers', text: 'Drill-nosed digging mechs that burst up out of the ground ahead of Iggy. Watch the dirt move, then get clear.',
    alt: 'Concept art sheet for the Burrower: a hulking, riveted mech with a massive spiral drill nose, huge excavator claws and a turbine engine venting smoke, bursting out of rubble. Smaller drawings show the drill, a claw and a rear view.' },
  { file: 'gloop-tender', name: 'Gloop Tenders', text: 'Tracked tanks that spray puddles of glue across the roofs. Step in one and Iggy is stuck at half speed for a moment, so jump the puddles, then shoot the drum or stomp the tank.',
    alt: 'Concept art sheet for the Gloop Tender: a squat, riveted robot on tank tracks with a pressurised glue drum and copper pipes on its back, orange eyes, and a heavy nozzle arm dripping amber glue. Smaller drawings show the glue drum, sticky track prints, its rear exhaust and the nozzle.' },
  { file: 'rivet-zeppelin', name: 'Rivet Zeppelins', text: 'Patched airships that cross the sky now and then, dropping a line of fuse-lit bombs. Watch the gaps between the bombs, or shoot one down for big points.',
    alt: 'Concept art sheet for the Rivet Zeppelin: a patched, riveted metal gasbag over a sturdy gondola with a glowing window, twin smoking propeller engines and an open bomb bay dropping a round fuse-lit bomb. Smaller drawings show the bomb bay, a propeller and a bomb.' },
  { file: 'glitch-mite', name: 'Glitch Mites', text: 'Floating viral orbs that drift towards Iggy. A touch jams his gun and suit tricks for a few seconds. Stomp them, because a shot splits one into two smaller mites.',
    alt: 'Concept art sheet for the Glitch Mite: a faceted, riveted orb in teal patina with glowing neon-green circuit lines, a crackling green core, copper wiring and spiky data tendrils. Smaller drawings show it splitting in two, its rear thrusters and a tendril.' },
  { file: 'copycat-unit', name: 'Copycat Units', text: 'Faceless mannequin robots that wake as Iggy passes and follow his exact path a second behind him, until their battery runs flat and they fall apart. Keep moving and don’t double back.',
    alt: 'Concept art sheet for the Copycat Unit: a slender, jointed mannequin robot with a blank domed head, one glowing red eye and a draining battery gauge on its chest. Smaller drawings show its back, the collapsed robot after its battery dies, and the eye and gauge.' },
  { file: 'scrap-magnet', name: 'Scrap Magnets', text: 'Crane robots that stand at the edge of a gap. When their coils glow they pull Iggy towards them, and towards the drop. Jump while they are off, or shoot them.',
    alt: 'Concept art sheet for the Scrap Magnet: a riveted crane robot on four anchor legs with a hydraulic arm holding a huge horseshoe electromagnet, its copper coils glowing and sparking. Smaller drawings show the magnetic pull from above, the generator and the magnet poles.' },
  { file: 'pogo-trooper', name: 'Pogo Troopers', text: 'Skeleton soldiers riding a single giant spring, bouncing in high arcs. Stomp them only when the spring is squashed at the bottom of a bounce, or shoot them.',
    alt: 'Concept art sheet for the Pogo Trooper: a mechanical skeleton in a dented helmet with glowing orange eyes, a bandolier and a retro rifle with a bayonet, riding a single heavy coil spring. Smaller drawings show its back, the squashed and stretched spring and its landing foot.' },
  { file: 'rivet-rats', name: 'Rivet Rats', text: 'Little scrap rats that scurry along the edges of cliffs. Harmless on the roof, but if Iggy hangs from their edge they bite his fingers and he lets go, so climb up fast.',
    alt: 'Concept art sheet for the Rivet Rats: small rat-shaped robots of rusty scrap with plier jaws, glowing amber eyes and segmented wire tails, a pack of them on a roof edge beside a gloved hand hanging from it. Smaller drawings show the jaw, the eye sensors, the tail and pack tactics.' },
  { file: 'magpie-drone', name: 'Magpie Drones', text: 'Chattering bird drones that swoop in and steal breadboards before Iggy reaches them. They never hurt him; shoot one and everything it took comes back.',
    alt: 'Concept art sheet for the Magpie Drone: a bird-shaped robot with teal and brass feathered wings, a claw beak, a glowing amber eye and a cargo sack of stolen scrap slung under it. Smaller drawings show the beak, the eye sensor, its talons and its swooping flight path.' },
] as Sheet[]).map((s) => [s.file, s]));

/** The sixteen enemies, in four themed galleries. */
export const ENEMY_GALLERIES: GalleryDef[] = [
  { id: 'foot', title: 'The foot soldiers', tagline: 'Rifles, shields, springs and bombs: the old army never stopped marching.',
    items: ['skeleton-soldier', 'shield-guard', 'grenadier', 'pogo-trooper'].map((f) => E[f]) },
  { id: 'ground', title: 'Things that crawl', tagline: 'Low, fast and hungry. Watch the ground, the edges and the dirt.',
    items: ['crawler', 'rust-hound', 'burrower', 'rivet-rats'].map((f) => E[f]) },
  { id: 'sky', title: 'Out of the sky', tagline: 'Look up. Something is always diving, swooping or dropping bombs.',
    items: ['death-ray', 'gearbat', 'rivet-zeppelin', 'magpie-drone'].map((f) => E[f]) },
  { id: 'tricks', title: 'Dirty tricks', tagline: 'Glue, glitches, magnets and a mannequin that copies every step.',
    items: ['gloop-tender', 'glitch-mite', 'scrap-magnet', 'copycat-unit'].map((f) => E[f]) },
];

/** Which sheet belongs to which boss, by level look. */
const BOSS_SHEET: Record<string, string> = {
  city: 'enforcer-nine', hollow: 'grandfather-gloom', wastes: 'dust-scorpion', drowned: 'deep-diver', void: 'neon-warden', spores: 'spore-mother', war: 'iron-marshal', ice: 'icebreaker', dunes: 'dune-dredger', wind: 'gale-warden', locks: 'brass-kraken', sky: 'iron-albatross', plant: 'the-reclaimer', foundry: 'forgemaster',
};

/** Specific descriptions for sheets that have been looked at closely; the others fall back to the boss's one-line blurb. */
const BOSS_ALT: Record<string, string> = {
  foundry: 'Concept art sheet for the Forgemaster, the secret final boss: a hulking front-on foundry robot in rusted verdigris armour, with a crown of smoking, burning smokestacks, a small iron mask head with one glowing furnace eye, a round crucible belly glowing white-hot behind a grate with three golden circuit-board locks, a huge forge hammer in its right hand and a crane on its left shoulder swinging a ladle that pours molten metal.',
  plant: 'Concept art sheet for the Reclaimer, the final boss: a towering rusted smelting machine with twin smokestacks, a domed head studded with glowing orange eyes, a furnace mouth ringed with grinding iron teeth and fed by a conveyor belt, a hydraulic crane arm ending in a crushing claw, a winch swinging a wrecking ball on a chain, and heavy stamping legs.',
  spores: 'Concept art sheet for the Spore Mother: a towering riveted mech under a huge domed mushroom cap with gills, glowing orange eyes and a fanged mouth, standing on three heavy hydraulic legs. One arm is a spore emitter and the other a claw with a ground drill.',
};

/** Every boss, in level order. The secret level's boss is only shown once that level is open. */
export const BOSS_SHEETS = LEVELS.map((l) => ({
  level: l.id,
  file: BOSS_SHEET[l.style],
  name: BOSSES[l.style].name,
  text: BOSSES[l.style].blurb,
  where: `Level ${l.number}: ${l.name}`,
  alt: BOSS_ALT[l.style] ?? `Concept art sheet for ${BOSSES[l.style].name}, the boss of level ${l.number}: ${BOSSES[l.style].blurb}`,
}));

export const MODES = [
  { name: 'Story', text: 'Thirteen worlds in a row, a boss at the end of each, and the suit he earns carried from one to the next.', link: 'levels', cta: 'Choose a world' },
  { name: 'Daily challenge', text: 'One level, one layout, the same for everyone today, with its own high-score table.', link: '/daily', cta: 'Play today’s level' },
  { name: 'Portal Run', text: 'An endless run from world to world through portals. Each new world hides a bright green breadboard: find five and the way opens to the Collector, who builds a new suit from every world he loots.', link: '/portal', cta: 'Step through' },
  { name: 'Endless', text: 'No boss, no finish line. The pace creeps up until something gives.', link: 'levels', cta: 'Pick a world' },
  { name: 'Time attack', text: 'Race to the boss against the ghost of your best run.', link: 'levels', cta: 'Pick a world' },
];

export const FOR_EVERYONE = [
  { title: 'Any controller', text: 'Keyboard, gamepad or touch, and every key can be remapped.' },
  { title: 'Assist options', text: 'Extra lives, slower enemies and a longer grace period after a hit.' },
  { title: 'Calm motion', text: 'Reduced motion turns off shake, flashes and drifting backgrounds.' },
  { title: 'High contrast', text: 'A high-contrast look, and full support for forced colours.' },
  { title: 'Screen readers', text: 'Menus, scores and every in-game event are announced in words.' },
  { title: 'Works offline', text: 'Install it as an app and play anywhere, no connection needed.' },
];
