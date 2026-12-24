import type { ThemeId } from './themes';

export interface Dossier {
  id: ThemeId;
  name: string;
  mode: 'Dark' | 'Light';
  verdict: 'Default' | 'Ship' | 'Hold' | 'Discard';
  rank: number;
  line: string;
  philosophy: string;
  personality: string;
  type: string;
  surfaces: string;
  motion: string;
  strengths: string;
  risks: string;
  why: string;
  ruling: string;
}
/** Shown beside the palette, which is read from the live stylesheet so the two cannot disagree. */
export const DOSSIERS: Dossier[] = [
  {
    id: 'apparatus', name: 'Apparatus', mode: 'Dark', verdict: 'Default', rank: 1,
    line: 'A measuring instrument. Your reference, taken literally.',
    philosophy: 'Every line is structural and every mark can be read off. One colour is switched on, and it is always you.',
    personality: 'Exact, alert, confident.',
    type: 'Archivo, slightly widened, for headings and interface. Martian Mono for scores and labels. JetBrains Mono for code.',
    surfaces: 'Near-black to graphite in small steps, hairlines, square corners. Registration ticks and a grid only where something is measured.',
    motion: 'Fast and mechanical. Brackets lock on to a button when you point at it.',
    strengths: 'Strongest first impression of the dark themes. The lime strip is recognisable from across a room, and the dense duel room suits it.',
    risks: 'Lime on black is a crowded look among developer tools. It stays distinctive only if the strip and the blades carry it, not the colour.',
    why: 'Fencing is scored by an electrical apparatus that says who touched first. So is this.',
    ruling: 'It fits the audience, holds up in the densest screen, and is the closest to what you asked for.',
  },
  {
    id: 'enamel', name: 'Enamel', mode: 'Light', verdict: 'Ship', rank: 2,
    line: 'A desk unit with lit windows.',
    philosophy: 'Reading happens on a pale, quiet body. Anything live happens behind glass.',
    personality: 'Friendly, tactile, dependable.',
    type: 'Instrument Sans for everything you read. DM Mono for scores and code.',
    surfaces: 'Enamelled grey-green with crisp moulded edges. Dark display windows with ghosted, unlit segments.',
    motion: 'Real key travel: buttons have a side wall and go down when pressed.',
    strengths: 'The best buttons of the six, and the clearest split between what is live and what is not.',
    risks: 'Physical depth dates faster than flat surfaces, and the opponent changes from pale to teal between the windows and the body.',
    why: 'Two people, one clock, one display between them: the product already behaves like a device.',
    ruling: 'The light default. People whose system is set to light should land here.',
  },
  {
    id: 'treatise', name: 'Treatise', mode: 'Light', verdict: 'Ship', rank: 3,
    line: 'A 17th-century fencing manual that compiles.',
    philosophy: 'Everything is drawn with line. Hatching does the work that fills and shadows do elsewhere.',
    personality: 'Scholarly, dry, a little eccentric.',
    type: 'Newsreader throughout, using its optical sizes. IBM Plex Mono for code and figures.',
    surfaces: 'Cream paper, double rules, engraved hatching, a geometric plate behind the blades.',
    motion: 'Lines draw themselves in. Nothing bounces.',
    strengths: 'Nothing in this category looks like it, and problem statements read better in it than anywhere else.',
    risks: 'A serif interface is a matter of taste, and it takes more room, so less fits on dense screens. Oxblood sits near the colour for a wrong answer.',
    why: 'Your tiers are Foil, Épée, Sabre, Maître. The problems are about armouries and salles. This is the world they come from.',
    ruling: 'The one people will take screenshots of. It costs little to maintain because it is mostly line and type.',
  },
  {
    id: 'overprint', name: 'Overprint', mode: 'Light', verdict: 'Hold', rank: 4,
    line: 'Two inks. Where they meet, a third colour.',
    philosophy: 'You are one ink, your opponent is the other. Tests you have both passed are literally printed twice.',
    personality: 'Loud, playful, competitive.',
    type: 'Bricolage Grotesque at poster sizes. Schibsted Grotesk for interface. Spline Sans Mono for code.',
    surfaces: 'Bare paper, blocks of ink and halftone instead of borders and shadows.',
    motion: 'Buttons slip out of register when you point and snap back in when you press.',
    strengths: 'The most ownable idea here. The overlap needs no legend.',
    risks: 'Loud for daily use. Coral means both you and the main action, and it sits close to the colour for a wrong answer. A close duel turns the strip mostly dark.',
    why: 'The strip is already two layers on one line. Printing explains it without words.',
    ruling: 'Brilliant poster, tiring workplace. I would use it for share images and the launch, then decide.',
  },
  {
    id: 'grandstand', name: 'Grandstand', mode: 'Dark', verdict: 'Hold', rank: 5,
    line: 'The board everyone in the ground can read.',
    philosophy: 'The score is the picture. Numbers hang on plates and somebody turns them over.',
    personality: 'Public, sporting, generous.',
    type: 'Barlow Condensed in capitals for names and numbers. Barlow for reading. Chivo Mono for code.',
    surfaces: 'Deep board green everywhere, painted rows, dark number plates with a seam.',
    motion: 'Plates flip when a score changes and tip when you point at them.',
    strengths: 'The best live numbers and the best ladder. Made for watching.',
    risks: 'The green never lets up over a long session, and condensed lettering tires in small sizes.',
    why: 'Duels have spectators, seasons and a ladder. That is a sport.',
    ruling: 'Wrong for coding, right for watching. Its number plates would suit a spectator view.',
  },
  {
    id: 'undertone', name: 'Undertone', mode: 'Dark', verdict: 'Discard', rank: 6,
    line: 'The quiet one, for hour four.',
    philosophy: 'No lines at all. The part you are working in is a little brighter than the rest.',
    personality: 'Calm, warm, discreet.',
    type: 'Hanken Grotesk in light weights. Geist Mono, which you already ship, for code.',
    surfaces: 'Warm charcoal in close tonal steps, soft corners, no borders.',
    motion: 'Slow changes of tone. Nothing moves unless the score does.',
    strengths: 'The most comfortable for a long session, and the easiest to extend to the admin pages.',
    risks: 'The least memorable. Soft dark panels are what everyone else ships.',
    why: 'Practising alone takes far longer than a duel and needs less drama.',
    ruling: 'Pleasant and competent, but it is the only one you could mistake for another product.',
  },
];
