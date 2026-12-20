// Real screenplay templates — industry-standard structures with guided beats.
// Each template produces scaffold blocks the writer fills in inside the editor.

export interface TemplateBlockDraft {
  type: 'slugline' | 'action' | 'character' | 'dialogue' | 'parenthetical' | 'transition';
  content: string;
}

export interface ScriptTemplate {
  id: string;
  name: string;
  description: string;
  pages: string;
  genre: string;
  icon: string;
  blocks: TemplateBlockDraft[];
}

export const SCRIPT_TEMPLATES: ScriptTemplate[] = [
  {
    id: 'blank',
    name: 'Standard Screenplay',
    description: 'Clean slate with correct formatting — just start writing.',
    pages: 'Any',
    genre: 'Drama',
    icon: 'FileText',
    blocks: [
      { type: 'transition', content: 'FADE IN:' },
      { type: 'slugline', content: 'EXT. LOCATION - DAY' },
      { type: 'action', content: 'Your story begins here...' },
    ],
  },
  {
    id: 'feature',
    name: 'Feature Film',
    description: 'Full 3-act structure (90-120 pages) with Save the Cat beat guide.',
    pages: '90-120',
    genre: 'Drama',
    icon: 'Film',
    blocks: [
      { type: 'transition', content: 'FADE IN:' },

      // ACT ONE
      { type: 'slugline', content: 'INT. PROTAGONIST\u2019S WORLD - MORNING' },
      { type: 'action', content: 'ACT ONE — OPENING IMAGE: A glimpse of your protagonist\u2019s ordinary world before everything changes. One vivid, visual moment.' },
      { type: 'action', content: 'THEME STATED: Someone close to the protagonist unknowingly states the theme of the film.' },
      { type: 'action', content: 'SETUP: Meet the protagonist and their status quo — relationships, flaws, and what they believe about themselves.' },
      { type: 'slugline', content: 'EXT. NEW TERRITORY - DAY' },
      { type: 'action', content: 'CATALYST: The inciting incident. The event that disrupts the ordinary world forever.' },
      { type: 'action', content: 'DEBATE: The protagonist resists the call. Stakes are clear, but the cost of action feels too high.' },
      { type: 'action', content: 'BREAK INTO TWO: A conscious choice. The protagonist commits to the journey and leaves the old world behind.' },

      // ACT TWO
      { type: 'slugline', content: 'INT. THE NEW WORLD - DAY' },
      { type: 'action', content: 'ACT TWO — FUN AND GAMES: The premise promise. This is the footage that goes in the trailer — the heart of what your film is about.' },
      { type: 'action', content: 'B STORY: The relationship that carries the theme — a love interest, partner, or mentor.' },
      { type: 'slugline', content: 'EXT. NEW TERRITORY - LATER' },
      { type: 'action', content: 'MIDPOINT: A false victory or false defeat. The stakes flip — there is no going back now.' },
      { type: 'action', content: 'BAD GUYS CLOSE IN: Forces of antagonism tighten. Internal team fractures, external pressure mounts.' },
      { type: 'slugline', content: 'INT. THE NEW WORLD - NIGHT' },
      { type: 'action', content: 'ALL IS LOST: The lowest point. Something (or someone) dies — literally or metaphorically. The old way of life is gone.' },
      { type: 'action', content: 'DARK NIGHT OF THE SOUL: The protagonist processes the loss, dug into rock bottom — and finds the final piece of the puzzle.' },

      // ACT THREE
      { type: 'slugline', content: 'INT. THE FINAL CONFLICT - DAY' },
      { type: 'action', content: 'ACT THREE — BREAK INTO THREE: The solution arrives, born from the theme. A and B stories fuse.' },
      { type: 'action', content: 'FINALE: The protagonist faces the antagonist one last time, proving internal change through external action.' },
      { type: 'slugline', content: 'EXT. THE NEW ORDINARY - SUNSET' },
      { type: 'action', content: 'FINAL IMAGE: The mirror of the opening image — proof of how far the protagonist has come.' },
      { type: 'transition', content: 'FADE OUT.' },
      { type: 'action', content: 'THE END' },
    ],
  },
  {
    id: 'short',
    name: 'Short Film',
    description: '10-30 pages. One conflict, one turn, one resolution.',
    pages: '10-30',
    genre: 'Drama',
    icon: 'Clapperboard',
    blocks: [
      { type: 'transition', content: 'FADE IN:' },
      { type: 'slugline', content: 'EXT. LOCATION - DAY' },
      { type: 'action', content: 'OPENING: Introduce the protagonist and the world in a single, economical scene. Every second counts in a short.' },
      { type: 'slugline', content: 'INT. LOCATION - CONTINUOUS' },
      { type: 'action', content: 'INCITING INCIDENT: The problem arrives fast. Shorts have no room for long setup — hit it within the first 2-3 pages.' },
      { type: 'action', content: 'ESCALATION: The protagonist tries to fix it and makes it worse. Each attempt raises the stakes.' },
      { type: 'slugline', content: 'EXT. LOCATION - LATER' },
      { type: 'action', content: 'THE TURN: The moment of change. The protagonist sees the truth — or the truth sees them.' },
      { type: 'action', content: 'RESOLUTION: The aftermath. Leave the audience with a question, an image, or a feeling that lingers.' },
      { type: 'transition', content: 'FADE OUT.' },
    ],
  },
  {
    id: 'tv-hour',
    name: 'TV Pilot — Hour Drama',
    description: '60-page pilot with teaser and five acts. Series-hook ready.',
    pages: '55-65',
    genre: 'Thriller',
    icon: 'Tv',
    blocks: [
      { type: 'action', content: 'TEASER' },
      { type: 'slugline', content: 'EXT. CITY SKYLINE - NIGHT' },
      { type: 'action', content: 'COLD OPEN: A self-contained hook scene that grabs the audience before the title card. End on a question or a bang.' },
      { type: 'transition', content: 'CUT TO:' },
      { type: 'action', content: 'MAIN TITLES' },

      { type: 'action', content: 'ACT ONE' },
      { type: 'slugline', content: 'INT. PROTAGONIST\u2019S WORLD - DAY' },
      { type: 'action', content: 'Meet the series protagonist in their status quo. By the end of Act One, the engine of the series ignites — the case, the crime, the secret.' },

      { type: 'action', content: 'ACT TWO' },
      { type: 'slugline', content: 'INT. WORKPLACE / INVESTIGATION - DAY' },
      { type: 'action', content: 'The world expands. Introduce the ensemble cast and the rules of the series. First major complication.' },
      { type: 'transition', content: 'END OF ACT TWO' },

      { type: 'action', content: 'ACT THREE' },
      { type: 'slugline', content: 'EXT. NEW LEAD - DAY' },
      { type: 'action', content: 'The investigation deepens. Personal and professional lives collide. A revelation reframes everything.' },
      { type: 'transition', content: 'END OF ACT THREE' },

      { type: 'action', content: 'ACT FOUR' },
      { type: 'slugline', content: 'INT. CONFRONTATION - NIGHT' },
      { type: 'action', content: 'Mid-season promise: tease the season arc villain or mystery. The protagonist crosses a line they can\u2019t uncross.' },
      { type: 'transition', content: 'END OF ACT FOUR' },

      { type: 'action', content: 'ACT FIVE' },
      { type: 'slugline', content: 'INT. RESOLUTION SPACE - NIGHT' },
      { type: 'action', content: 'The case of the week resolves — but the series question deepens. Final image establishes the show\u2019s promise: "this, every week, forever."' },
      { type: 'transition', content: 'END OF EPISODE' },
    ],
  },
  {
    id: 'tv-half',
    name: 'TV Pilot — Half-Hour Comedy',
    description: '30-page comedy pilot with cold open, three acts, and a tag.',
    pages: '25-35',
    genre: 'Comedy',
    icon: 'Tv',
    blocks: [
      { type: 'action', content: 'COLD OPEN' },
      { type: 'slugline', content: 'INT. LOCATION - DAY' },
      { type: 'action', content: 'A quick, funny scene that sets up the world or the joke of the episode. 1-2 pages max. Hard cut to:' },
      { type: 'transition', content: 'SMASH CUT TO:' },
      { type: 'action', content: 'MAIN TITLES' },

      { type: 'action', content: 'ACT ONE' },
      { type: 'slugline', content: 'INT. PROTAGONIST\u2019S WORLD - MORNING' },
      { type: 'action', content: 'Establish the comedy engine: who is the protagonist, what do they want, and what ridiculous obstacle stands in the way? End the act on the plan going sideways.' },

      { type: 'action', content: 'ACT TWO' },
      { type: 'slugline', content: 'INT. THE PLAN UNFOLDS - DAY' },
      { type: 'action', content: 'The plan escalates. Side characters get their moments. Everything that can go wrong does — in the funniest way possible.' },

      { type: 'action', content: 'ACT THREE' },
      { type: 'slugline', content: 'INT. AFTERMATH - DAY' },
      { type: 'action', content: 'The dust settles. The protagonist learns (or refuses to learn) the lesson. Button on a final joke that echoes the cold open.' },

      { type: 'action', content: 'TAG' },
      { type: 'slugline', content: 'INT. LOCATION - LATER' },
      { type: 'action', content: 'One last comedic button after the credits moment.' },
      { type: 'transition', content: 'FADE OUT.' },
    ],
  },
  {
    id: 'web',
    name: 'Web Series Episode',
    description: '8-12 minute episode built for digital — fast open, cliffhanger end.',
    pages: '8-12 min',
    genre: 'Drama',
    icon: 'Sparkles',
    blocks: [
      { type: 'action', content: 'EPISODE TITLE CARD' },
      { type: 'slugline', content: 'EXT. LOCATION - DAY' },
      { type: 'action', content: 'HARD OPEN (0:00-0:30): No room for slow burns. Start mid-action or mid-conversation. Hook before the first scroll-away.' },
      { type: 'slugline', content: 'INT. LOCATION - CONTINUOUS' },
      { type: 'action', content: 'SETUP (0:30-3:00): Context in dialogue, never exposition dumps. Keep scenes under 90 seconds.' },
      { type: 'slugline', content: 'EXT. NEW LOCATION - DAY' },
      { type: 'action', content: 'ESCALATION (3:00-8:00): The episode conflict. Visual, kinetic, and personal. Plant the series-arc breadcrumb.' },
      { type: 'slugline', content: 'INT. FINAL BEAT - DAY' },
      { type: 'action', content: 'CLIFFHANGER (8:00-10:00): End on a turn, a reveal, or a question. Drive to the next episode.' },
      { type: 'transition', content: 'HARD CUT TO BLACK.' },
    ],
  },
  {
    id: 'docu',
    name: 'Documentary Treatment',
    description: 'Treatment structure with interview and vérité scene scaffolds.',
    pages: 'Treatment',
    genre: 'Drama',
    icon: 'BrainCircuit',
    blocks: [
      { type: 'action', content: 'LOGLINE: One sentence that captures the film\u2019s subject, conflict, and stakes.' },
      { type: 'action', content: 'SYNOPSIS: One paragraph overview of the documentary\u2019s arc — beginning, middle, and end.' },
      { type: 'slugline', content: 'INT. INTERVIEW SETTING - DAY' },
      { type: 'action', content: 'SEQUENCE ONE — THE WORLD: Primary interview subject introduces the story. What is at stake, and why now?' },
      { type: 'character', content: 'SUBJECT' },
      { type: 'dialogue', content: '[Interview response — the personal, emotional entry point into the story.]' },
      { type: 'slugline', content: 'EXT. LOCATION - DAY (VERITE)' },
      { type: 'action', content: 'SEQUENCE ONE — OBSERVED LIFE: Verite coverage that shows, never tells. The audience meets the subject in their element.' },
      { type: 'slugline', content: 'INT. INTERVIEW SETTING - DAY' },
      { type: 'action', content: 'SEQUENCE TWO — THE CONFLICT: The complication. New voices, counter-perspectives, archival material.' },
      { type: 'slugline', content: 'EXT. LOCATION - DAY (VERITE)' },
      { type: 'action', content: 'SEQUENCE THREE — THE TURN: The moment the story shifts. Observation + testimony combine.' },
      { type: 'slugline', content: 'INT. INTERVIEW SETTING - DAY' },
      { type: 'action', content: 'SEQUENCE FOUR — REFLECTION: What it means now. The subject (and audience) sees the world differently.' },
      { type: 'action', content: 'CLOSING IMAGE: The single frame the audience carries out of the theater.' },
    ],
  },
  {
    id: 'african',
    name: 'African Storytelling',
    description: 'Oral tradition structure — griot framing, proverbs, and community resolution.',
    pages: 'Any',
    genre: 'Drama',
    icon: 'Feather',
    blocks: [
      { type: 'transition', content: 'FADE IN:' },
      { type: 'slugline', content: 'EXT. VILLAGE COMPOUND - SUNSET' },
      { type: 'action', content: 'THE GREETING: The griot summons the community. Fire crackles. Faces gather. Storytime has begun.' },
      { type: 'character', content: 'GRIOT' },
      { type: 'parenthetical', content: '(raising a calabash)' },
      { type: 'dialogue', content: 'Blessings upon this gathering. Long ago, when the world was younger than it is now... [open with the call to story — invite the audience in.]' },
      { type: 'action', content: 'THE PROVERB SPEAKS: A proverb frames the theme of the tale. The audience already knows what the story is about — now they watch it unfold.' },
      { type: 'slugline', content: 'INT. HUT / COMPOUND - DAY (THE TALE)' },
      { type: 'action', content: 'THE TALE UNFOLDS: The protagonist\u2019s world. Family, land, tradition, ambition — establish what is sacred and what is at risk.' },
      { type: 'slugline', content: 'EXT. CROSSROADS - DAY' },
      { type: 'action', content: 'THE CRISIS: The disruption arrives — greed, drought, a stranger, a forbidden love, a broken custom. The community trembles.' },
      { type: 'slugline', content: 'INT. ELDER\u2019S HUT - NIGHT' },
      { type: 'character', content: 'ELDER' },
      { type: 'dialogue', content: '[The council weighs wisdom against urgency. Tradition speaks — but can it answer a new world?]' },
      { type: 'slugline', content: 'EXT. VILLAGE COMPOUND - SUNSET' },
      { type: 'action', content: 'RESOLUTION: The community acts — together, or irreparably divided. The cost is paid in the currency of belonging.' },
      { type: 'character', content: 'GRIOT' },
      { type: 'dialogue', content: '[Close the circle. The proverb returns, transformed. The story belongs to everyone who heard it.]' },
      { type: 'transition', content: 'FADE OUT.' },
    ],
  },
  {
    id: 'stage',
    name: 'Stage Play',
    description: 'Classical act structure with entrances, stage directions, and scene breaks.',
    pages: 'Any',
    genre: 'Drama',
    icon: 'Scroll',
    blocks: [
      { type: 'action', content: 'ACT I' },
      { type: 'action', content: 'SCENE 1' },
      { type: 'slugline', content: 'INT. ROOM - NIGHT' },
      { type: 'action', content: '(Lights up on [setting]. Describe the set once — this is the audience\u2019s entire world for the next two hours.)' },
      { type: 'action', content: '(ENTER [CHARACTER], [age/description]. Establish the first relationship of the play.)' },
      { type: 'character', content: 'CHARACTER ONE' },
      { type: 'dialogue', content: '[First line — establish voice. Every character should sound like no one else on stage.]' },
      { type: 'action', content: '(The conflict of the scene: [what each character wants from the other].)' },
      { type: 'action', content: 'END OF SCENE' },
      { type: 'action', content: 'SCENE 2' },
      { type: 'slugline', content: 'INT. SAME ROOM - LATER' },
      { type: 'action', content: '(Lights up. Time has passed. [What has changed offstage].)' },
      { type: 'action', content: 'END OF ACT I' },
      { type: 'action', content: 'ACT II' },
      { type: 'action', content: 'SCENE 1' },
      { type: 'action', content: '(The complication deepens. Midpoint reversal goes here.)' },
      { type: 'action', content: 'END OF ACT II' },
      { type: 'action', content: 'ACT III' },
      { type: 'action', content: 'SCENE 1' },
      { type: 'action', content: '(The reckoning. Final confrontation and resolution.)' },
      { type: 'action', content: '(Lights fade slowly to black.)' },
      { type: 'action', content: 'END OF PLAY' },
    ],
  },
];

export function getTemplate(id: string): ScriptTemplate {
  return SCRIPT_TEMPLATES.find((t) => t.id === id) || SCRIPT_TEMPLATES[0];
}

let blockCounter = 0;

export function buildTemplateBlocks(id: string): { id: string; type: string; content: string }[] {
  const template = getTemplate(id);
  const stamp = Date.now();
  return template.blocks.map((block) => ({
    id: `tpl_${stamp}_${blockCounter++}`,
    type: block.type,
    content: block.content,
  }));
}
