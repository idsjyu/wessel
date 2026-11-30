/**
 * WESSEL — central tuning configuration.
 *
 * Every number that shapes the simulation lives here: durations, stat changes, probabilities,
 * thresholds, ending priorities and presentation timings. The simulation (`src/sim/engine.ts`)
 * and the behaviour controller (`src/store/`) only read from this module, so balancing the
 * game never requires touching rendering code.
 *
 * Units
 * - Time is in IN-GAME MINUTES unless a field ends in `Seconds` (real seconds).
 * - Stat deltas are absolute points on a 1–100 scale (Muscle may exceed 100).
 * - Probabilities are 0–1.
 *
 * Source: the Korean design rulebook "Wessel 키우기 룰북 v1.0" plus the English brief.
 * Deviations from the rulebook are marked with `RULEBOOK CORRECTION` or `PROVISIONAL`.
 */

export type StatKey = 'happiness' | 'stress' | 'fullness' | 'muscle' | 'wesselClean' | 'homeClean'
export type Effects = Partial<Record<StatKey, number>>

export const STAT_KEYS: StatKey[] = ['happiness', 'stress', 'fullness', 'muscle', 'wesselClean', 'homeClean']

export const STAT_LABELS: Record<StatKey, string> = {
  happiness: 'Happiness',
  stress: 'Stress',
  fullness: 'Fullness',
  muscle: 'Muscle',
  wesselClean: 'Cleanliness',
  homeClean: 'Home Cleanliness',
}

// ---------------------------------------------------------------------------------------------
// Clock
// ---------------------------------------------------------------------------------------------
export const CLOCK = {
  /** Length of the month. */
  totalDays: 30,
  /** Default speed: in-game minutes per real second at 1x. */
  minutesPerSecond: 5,
  /** Speed multipliers offered in the clock panel. */
  speedSteps: [1, 2, 4] as const,
  /** Wessel wakes up at 08:00. */
  wakeMinute: 8 * 60,
  /** Wessel goes to bed at midnight (minute 1440 of the current day). */
  bedMinute: 24 * 60,
  /** Weekday work: leave at 09:00, come back at 18:00. */
  workStartMinute: 9 * 60,
  workEndMinute: 18 * 60,
  /** Earliest time the player may send him to work manually; shortest shift accepted. */
  workMinShiftMinutes: 4 * 60,
  /** Day 1 is a Monday. 0 = Monday … 6 = Sunday. */
  firstWeekday: 0,
  /** Weekdays (0-based, Monday=0) that are work days. */
  workdays: [0, 1, 2, 3, 4],
  /** Real seconds the night fast-forward takes while Wessel sleeps. */
  sleepSeconds: 3.2,
  /** Outings must end by this minute (23:30) so he can still get home before bed. */
  latestOutingEnd: 23 * 60 + 30,
} as const

// ---------------------------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------------------------
export const STATS = {
  /** Ordinary stats are clamped to this range. Muscle only uses the minimum. */
  min: 1,
  max: 100,
  /** Starting values for a new month. */
  start: {
    happiness: 70,
    stress: 30,
    fullness: 70,
    muscle: 50,
    wesselClean: 80,
    homeClean: 80,
  } satisfies Record<StatKey, number>,
  /** Visual cap for the Muscle meter; values above 100 "break through" the meter frame. */
  muscleVisualMax: 160,
}

/**
 * Passive change per in-game day. It is spread evenly across Wessel's WAKING day
 * (08:00 → 24:00 = `wakingMinutes`) rather than deducted at midnight. Nothing decays while
 * he sleeps.
 */
export const PASSIVE = {
  wakingMinutes: 16 * 60,
  perDay: {
    happiness: -30,
    stress: +20,
    fullness: -300,
    muscle: -5,
    wesselClean: -100,
    homeClean: -20,
  } satisfies Record<StatKey, number>,
  /** Happiness decays faster under stress / hunger. Bonuses are ADDED to a base of 1.0. */
  happinessDecay: {
    stressHigh: { atOrAbove: 70, extra: 0.1 }, // +10% faster at Stress >= 70
    stressSevere: { atOrAbove: 90, extra: 0.2 }, // +20% faster at Stress >= 90 (replaces the 10%)
    hungry: { atOrBelow: 20, extra: 0.2 }, // +20% faster at Fullness <= 20 (stacks with stress)
  },
  /**
   * Rulebook relation between Wessel and his home: when Wessel's own cleanliness is at or below
   * the threshold, Home Cleanliness decays `multiplier` times as fast (1.2 = 20% faster).
   */
  homeDirtiedByWessel: { wesselCleanAtOrBelow: 30, multiplier: 1.2 },
}

/** Thresholds that drive visual feedback on Wessel and the apartment. */
export const VISUAL = {
  /**
   * RULEBOOK CORRECTION: the rulebook says "Cleanliness 30 or below → dirty + flies" but the
   * brief asks for a more intuitive default. Wessel looks dirty and attracts flies only at
   * Wessel Cleanliness <= 10. Change this number to restore the rulebook value (30).
   */
  wesselDirtyAtOrBelow: 10,
  /** Mild smudges start appearing a bit earlier, as a warning. */
  wesselSmudgeAtOrBelow: 30,
  /**
   * RULEBOOK CORRECTION: the rulebook says "Home Cleanliness 30 or below → dirty floor + flies".
   * Intuitive default per the brief: the floor looks dirty and attracts flies at <= 20.
   * Change this number to restore the rulebook value (30).
   */
  homeDirtyAtOrBelow: 20,
  heartsAtOrAbove: 90,
  steamAtOrAbove: 70,
  redFaceAtOrAbove: 90,
  /** Muscle → upper-body scale. 50 muscle = 1.0, each point above/below adds this much. */
  musclePerPointScale: 0.006,
  muscleScaleMin: 0.85,
  muscleScaleMax: 1.6,
}

// ---------------------------------------------------------------------------------------------
// Stamps, combos and score
// ---------------------------------------------------------------------------------------------
export const SCORING = {
  /** A day whose time-weighted average Happiness is at least this earns a calendar stamp. */
  stampAverageHappiness: 90,
  pointsPerStamp: 100,
  /** Each stamped day inside a streak adds `comboBonus * (streakLength - 1)`. */
  comboBonus: 50,
  /** Month-average happiness is added to the score once (0–100). */
  averageHappinessWeight: 1,
}

// ---------------------------------------------------------------------------------------------
// Coffee beans
// ---------------------------------------------------------------------------------------------
export const BEANS = {
  /** Cups worth of beans at the start of the month. */
  start: 6,
  max: 20,
  perCup: 1,
  /** "Buy coffee" outing restocks this many cups. */
  purchaseAmount: 10,
  /**
   * PROVISIONAL: the rulebook only gives roasting Happiness +20. Roasting green beans at home
   * also adds a few cups to the jar so the roaster feels useful. Set to 0 for the strict rule.
   */
  roastAmount: 2,
}

// ---------------------------------------------------------------------------------------------
// Foods (fridge → table). At most `maxItemsPerMeal` per meal; each item applies its own effect.
// ---------------------------------------------------------------------------------------------
export type FoodGroup = 'hearty' | 'side' | 'disliked'
export interface FoodDef {
  id: string
  label: string
  group: FoodGroup
  /** Colour used for the plate prop and aroma trail. */
  color: string
}

export const MEAL = {
  maxItemsPerMeal: 2,
  groupEffects: {
    hearty: { happiness: +20, fullness: +80 },
    side: { happiness: +20, fullness: +5 },
    disliked: { happiness: -10, fullness: +10 },
  } satisfies Record<FoodGroup, Effects>,
  foods: [
    { id: 'malatang', label: 'Malatang', group: 'hearty', color: '#d9572b' },
    { id: 'mapoTofu', label: 'Mapo tofu', group: 'hearty', color: '#c2452d' },
    { id: 'porkBelly', label: 'Pork belly', group: 'hearty', color: '#d98b6a' },
    { id: 'pizza', label: 'Pizza', group: 'hearty', color: '#e8a33d' },
    { id: 'chicken', label: 'Fried chicken', group: 'hearty', color: '#c98432' },
    { id: 'laoGanMa', label: 'Lao Gan Ma', group: 'side', color: '#9e2a1c' },
    { id: 'eggs', label: 'Eggs', group: 'side', color: '#f2d35b' },
    { id: 'cheese', label: 'Cheese', group: 'side', color: '#f0c24a' },
    { id: 'garlic', label: 'Garlic', group: 'side', color: '#efe6cf' },
    { id: 'seafood', label: 'Seafood', group: 'disliked', color: '#e07a6a' },
    { id: 'kimchi', label: 'Kimchi', group: 'disliked', color: '#cf3b2a' },
    { id: 'salad', label: 'Salad', group: 'disliked', color: '#7fae57' },
    { id: 'fruit', label: 'Fruit', group: 'disliked', color: '#e2665a' },
  ] as FoodDef[],
  /** Real seconds the aroma trail flows before Wessel starts walking to the table. */
  aromaLeadSeconds: 1.6,
}

// ---------------------------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------------------------
export type ActionId =
  | 'coffee' | 'roast' | 'meal' | 'bath' | 'shower' | 'game' | 'piano' | 'acoustic' | 'bass'
  | 'vacuum' | 'laundry' | 'toilet' | 'videoCall' | 'laptop' | 'nap' | 'sleep'
  | 'work' | 'run' | 'climbSolo' | 'climbFriends' | 'buyCoffee' | 'boardGames'

export interface ActionDef {
  label: string
  /** Short consequence text shown in the action menu. */
  hint: string
  /** In-game duration that is fast-forwarded while the action animation plays. */
  minutes: number
  /** Real seconds the action animation lasts (the fast-forward happens over this window). */
  animSeconds: number
  effects: Effects
  /** Outings leave the apartment through the front door. */
  outing?: boolean
  /** What Wessel says when he starts and when he finishes. */
  startLine: string
  doneLine: string
}

export const ACTIONS: Record<ActionId, ActionDef> = {
  coffee: {
    label: 'Make & drink coffee', hint: 'Happiness +30, Stress -5 · uses 1 cup of beans',
    minutes: 15, animSeconds: 3, effects: { happiness: +30, stress: -5 },
    startLine: 'Grinding... the best sound in the world.', doneLine: 'Ahh. Now I am a person.',
  },
  roast: {
    label: 'Roast coffee beans', hint: `Happiness +20 · adds ${BEANS.roastAmount} cups of beans`,
    minutes: 40, animSeconds: 3.5, effects: { happiness: +20 },
    startLine: 'First crack... wait for it...', doneLine: 'Smells like a tiny Ethiopian hillside.',
  },
  meal: {
    label: 'Eat the meal', hint: 'Each dish applies its own effect',
    minutes: 30, animSeconds: 3.5, effects: {},
    startLine: 'Something smells good...', doneLine: 'Done.',
  },
  bath: {
    label: 'Take a bath', hint: 'Happiness +10 · Cleanliness +0 (just soaking)',
    minutes: 45, animSeconds: 3.5, effects: { happiness: +10 },
    startLine: 'A warm bath. Just floating.', doneLine: 'That was nice. Still not really clean, though.',
  },
  shower: {
    label: 'Take a shower', hint: 'Cleanliness +100, Happiness -5 · he may refuse (30%)',
    minutes: 15, animSeconds: 3, effects: { wesselClean: +100, happiness: -5 },
    startLine: 'Fine. Fine! I am showering.', doneLine: 'Clean. Cold. Clean.',
  },
  game: {
    label: 'Play a computer game', hint: 'Happiness +20, Stress -10',
    minutes: 60, animSeconds: 3.5, effects: { happiness: +20, stress: -10 },
    startLine: 'Just one round.', doneLine: 'Okay that was three rounds.',
  },
  piano: {
    label: 'Play Piano', hint: 'Happiness +10',
    minutes: 30, animSeconds: 3.5, effects: { happiness: +10 },
    startLine: 'A little tune I made up...', doneLine: 'Nobody heard that. Good.',
  },
  acoustic: {
    label: 'Play acoustic guitar', hint: 'Happiness +10 · Acoustic gauge +10 (100 = Happiness +50)',
    minutes: 30, animSeconds: 3.5, effects: { happiness: +10 },
    startLine: 'G, C, D... G, C, D.', doneLine: 'My fingertips hurt in a good way.',
  },
  bass: {
    label: 'Play bass guitar', hint: 'Happiness +15 · Bass gauge +10 (100 = Happiness +50)',
    minutes: 30, animSeconds: 3.5, effects: { happiness: +15 },
    startLine: 'Dum. Dum dum. Groove.', doneLine: 'The neighbours felt that one.',
  },
  vacuum: {
    label: 'Run the robot vacuum', hint: 'Home Cleanliness +50, Happiness -10',
    minutes: 30, animSeconds: 3.5, effects: { homeClean: +50, happiness: -10 },
    startLine: 'Go, little guy. Do your thing.', doneLine: 'The floor is... visible again.',
  },
  laundry: {
    label: 'Do the laundry', hint: 'Home Cleanliness +50, Happiness -10',
    minutes: 30, animSeconds: 3.5, effects: { homeClean: +50, happiness: -10 },
    startLine: 'Sock. Sock. Where is the other sock.', doneLine: 'Laundry is hanging. I am a functioning adult.',
  },
  toilet: {
    label: 'Toiletcation', hint: 'Stress -10, Cleanliness -5',
    minutes: 20, animSeconds: 3, effects: { stress: -10, wesselClean: -5 },
    startLine: 'Do not disturb.', doneLine: 'A small holiday. Very restorative.',
  },
  videoCall: {
    label: 'Video call girlfriend', hint: 'Stress -10, Fullness -10',
    minutes: 40, animSeconds: 3.5, effects: { stress: -10, fullness: -10 },
    startLine: 'Hi! Can you hear me? Is it morning there?', doneLine: 'She says hi from Seoul. I miss her.',
  },
  laptop: {
    label: 'Browse on the laptop', hint: 'Passes 30 minutes · no stat change',
    minutes: 30, animSeconds: 2.5, effects: {},
    startLine: 'Just checking something.', doneLine: 'I checked many things.',
  },
  nap: {
    label: 'Take a nap', hint: 'Passes 1 hour · no stat change',
    minutes: 60, animSeconds: 2.5, effects: {},
    startLine: 'Five minutes...', doneLine: 'Huh? Where am I?',
  },
  sleep: {
    label: 'Go to sleep', hint: 'Ends the day (available after 21:00)',
    minutes: 0, animSeconds: 1, effects: {},
    startLine: 'Good night, apartment.', doneLine: 'Morning already?',
  },
  work: {
    label: 'Go to work', hint: 'Cleanliness -50, Stress +50 · back at 18:00',
    minutes: 9 * 60, animSeconds: 3.5, effects: { wesselClean: -50, stress: +50 }, outing: true,
    startLine: 'Off to the office.', doneLine: 'Home. Work happened.',
  },
  run: {
    label: 'Go for a 30-minute run', hint: 'Muscle +5, Cleanliness -80',
    minutes: 30, animSeconds: 3, effects: { muscle: +5, wesselClean: -80 }, outing: true,
    startLine: 'Along the canal and back.', doneLine: 'I am... very... sweaty.',
  },
  climbSolo: {
    label: 'Go climbing alone', hint: 'Muscle +10, Cleanliness -80, Happiness +10 · counts as a climbing trip',
    minutes: 150, animSeconds: 3.5, effects: { muscle: +10, wesselClean: -80, happiness: +10 }, outing: true,
    startLine: 'Chalk bag, shoes... let us go.', doneLine: 'Sent the blue route!',
  },
  climbFriends: {
    label: 'Go climbing with friends', hint: 'Like climbing alone + 1 social activity · Stress +10 (1st this week) or +20',
    minutes: 180, animSeconds: 3.5, effects: { muscle: +10, wesselClean: -80, happiness: +10 }, outing: true,
    startLine: 'The crew is waiting at the gym.', doneLine: 'Fun. Also very loud. I need quiet now.',
  },
  buyCoffee: {
    label: 'Go buy coffee', hint: `Restocks ${BEANS.purchaseAmount} cups of beans, Stress -10, Happiness +5`,
    minutes: 30, animSeconds: 3, effects: { stress: -10, happiness: +5 }, outing: true,
    startLine: 'The little roastery around the corner.', doneLine: 'Fresh beans. And I had one there.',
  },
  boardGames: {
    label: 'Board game night', hint: '1 social activity · Stress +20 from the 2nd social activity this week',
    minutes: 150, animSeconds: 3.5, effects: {}, outing: true,
    startLine: 'Okay. I will go. For a bit.', doneLine: 'I won Catan. I will not mention it again. (He will.)',
  },
}

/** Instruments that count toward the "multi-instrument musician" ending. */
export const INSTRUMENTS: ActionId[] = ['piano', 'acoustic', 'bass']

export const GAUGES = {
  perSession: 10,
  max: 100,
  /** One-time happiness reward the first time a guitar gauge reaches 100. */
  completionBonus: 50,
}

// ---------------------------------------------------------------------------------------------
// Social / weekly / daily conditions
// ---------------------------------------------------------------------------------------------
export const WEEKLY = {
  daysPerWeek: 7,
  /** A completed week with zero social activities: Happiness -30 (applied when the next week starts). */
  noSocialHappiness: -30,
  /** Fewer than this many climbing trips in a completed week → Stress at the next week start. */
  climbsTarget: 3,
  tooFewClimbsStress: +20,
  /**
   * Climbing with friends: Stress +10 when it is the first social activity of the week, +20
   * from the second onward. This already contains the rulebook's "+20 from the 2nd social
   * activity" rule, so it is NOT added a second time.
   */
  climbFriendsStressFirst: +10,
  climbFriendsStressLater: +20,
  /** Any other social activity (board games): Stress +20 from the 2nd social activity of the week. */
  socialStressFromSecond: +20,
}

export const DAILY = {
  /** No coffee (made or bought) during a day: Happiness -30 at day end. */
  noCoffeeHappiness: -30,
  /** Sending him on another outing that overlaps 09:00 on a weekday: Stress +50, once per day. */
  missedWorkStress: +50,
}

// ---------------------------------------------------------------------------------------------
// Shower refusal
// ---------------------------------------------------------------------------------------------
export const SHOWER = {
  refuseChance: 0.3,
  refuseLines: [
    'No. Not now. The water is a lie.',
    'I showered... spiritually.',
    'Maybe after one more thing. Or tomorrow.',
    'Showers are for people with plans.',
  ],
}

// ---------------------------------------------------------------------------------------------
// Random events
// ---------------------------------------------------------------------------------------------
export const EVENTS = {
  climbCompliment: { chance: 0.05, effects: { happiness: +50 } as Effects },
  workJoke: { chance: 0.05, effects: { happiness: +50 } as Effects },
  showerThought: {
    chance: 0.1,
    /** Used instead when Fullness was at or below `hungryAtOrBelow` before the shower. */
    hungryChance: 0.8,
    hungryAtOrBelow: 30,
    effects: { happiness: -50, stress: +20 } as Effects,
  },
  noBeans: { chance: 0.1, effects: { happiness: -10, stress: +20 } as Effects },
  /**
   * The same chance-based event (compliment, joke, shower thought, missing beans) cannot fire
   * again within this many in-game minutes, so it never repeats in rapid succession.
   */
  repeatCooldownMinutes: 6 * 60,
  /**
   * PROVISIONAL defaults (the rulebook gives no probability for these two):
   * chance per in-game hour while Wessel is home, awake and idle, plus a cooldown so the same
   * message never repeats in quick succession.
   */
  howAreYouText: { chancePerHour: 0.035, cooldownMinutes: 36 * 60, effects: { stress: +20 } as Effects },
  boardGameInvite: {
    chancePerHour: 0.04,
    cooldownMinutes: 48 * 60,
    /** Invitations only arrive in this window (and never during weekday work hours). */
    earliestMinute: 10 * 60,
    latestMinute: 20 * 60 + 30,
  },
  /** Any two ambient phone events are at least this far apart. */
  globalAmbientGapMinutes: 8 * 60,
}

// ---------------------------------------------------------------------------------------------
// Thought hints (readable signals, never forced interruptions)
// ---------------------------------------------------------------------------------------------
export const HINTS = {
  hungryAtOrBelow: 30,
  /** Show the work thought during the 30 minutes before work on weekdays. */
  workLeadMinutes: 30,
  /** Climbing is "behind schedule" when fewer trips than `ceil(target * dayOfWeek / 7) - 1`. */
  climbingSlack: 1,
  /** Friends thought once this many days of the week passed without social activity. */
  socialDaysWithout: 3,
  /** Girlfriend thought after this many waking minutes without a video call. */
  girlfriendAfterMinutes: 20 * 60,
  rotateSeconds: 3,
}

// ---------------------------------------------------------------------------------------------
// Autonomous (idle) routine. These fill the scene but never change stats.
// ---------------------------------------------------------------------------------------------
export type IdleKind = 'wander' | 'toiletVisit' | 'sofaPhone' | 'tableTyping' | 'tableSnack' | 'officeFart' | 'window'
export const IDLE = {
  /** Relative weights when choosing the next idle activity. */
  weights: {
    wander: 3, toiletVisit: 1, sofaPhone: 3, tableTyping: 2, tableSnack: 1.5, officeFart: 1, window: 1,
  } satisfies Record<IdleKind, number>,
  /** Real seconds an idle activity lasts (random in range). */
  durationSeconds: { min: 4, max: 8 },
  /** Real seconds of standing still between idle activities. */
  pauseSeconds: { min: 0.8, max: 2.2 },
  lines: {
    wander: ['Hm.', 'Where did I put that...', 'Quiet in here.', '...'],
    toiletVisit: ['Be right back.'],
    sofaPhone: ['Just scrolling.', 'Ha. Funny dog.', 'Another climbing video.'],
    tableTyping: ['Typing important things.', 'Reply-all... no. No.'],
    tableSnack: ['One cracker. Okay, five.', 'Crunch.'],
    officeFart: ['...nobody saw that.', 'Excuse me, piano.'],
    window: ['Bikes. So many bikes.', 'Rain again. Nice.'],
  } satisfies Record<IdleKind, string[]>,
}

// ---------------------------------------------------------------------------------------------
// Movement & presentation timings (real seconds unless stated)
// ---------------------------------------------------------------------------------------------
export const MOTION = {
  walkSpeed: 2.4, // metres per real second (scaled by game speed, capped)
  /** In-game minutes the clock runs per real second while walking (normal clock). */
  turnSpeed: 10,
  hesitateSeconds: 1.6,
  refuseSeconds: 1.8,
  resultSeconds: 1.1,
  doorSeconds: 0.9,
  /** Real seconds the "away" card stays up while an outing fast-forwards. */
  awaySecondsMin: 2.6,
  awaySecondsMax: 4.2,
  /** Real seconds for random event scene cards. */
  eventCardSeconds: 3.2,
}

// ---------------------------------------------------------------------------------------------
// Snapshots for the month-end recap
// ---------------------------------------------------------------------------------------------
export const SNAPSHOTS = {
  max: 15,
  width: 320,
  height: 200,
  jpegQuality: 0.68,
  /** Stat-changing moments are kept by reservoir sampling across the month. */
  statPool: 15,
  /** One snapshot per distinct autonomous activity kind is kept as a filler. */
  idlePool: 8,
}

// ---------------------------------------------------------------------------------------------
// Endings — evaluated in this exact order; the first rule that matches wins.
// If no rule matches, the "highest" contest decides; ties resolve by `tieBreakOrder`.
// ---------------------------------------------------------------------------------------------
export type EndingId =
  | 'couchPotato' | 'muscular' | 'wellFed' | 'musician' | 'happy' | 'veryHappy' | 'extremelyHappy'
  | 'overthinker' | 'dirty' | 'clean'

export const ENDINGS = {
  /**
   * Priority rules, checked top to bottom (first match wins):
   *   extremelyHappy  longest combo >= extremelyHappyCombo
   *   veryHappy       longest combo >= veryHappyCombo
   *   couchPotato     month-avg Happiness < max AND month-avg Muscle < max AND outings < max
   *   musician        instrument sessions >= minSessions AND distinct instruments >= minKinds
   *   dirty           month-avg Wessel Cleanliness <= dirtyMaxAvgClean
   * Reorder `ruleOrder` to change priorities.
   */
  ruleOrder: ['extremelyHappy', 'veryHappy', 'couchPotato', 'musician', 'dirty'] as EndingId[],
  extremelyHappyCombo: 10,
  veryHappyCombo: 5,
  couchPotato: { maxAvgHappiness: 35, maxAvgMuscle: 35, maxOutings: 6 },
  musician: { minSessions: 12, minKinds: 3 },
  dirtyMaxAvgClean: 25,
  /**
   * "Highest" contest: month averages compared after normalising (value / divisor). The best
   * normalised value wins. Ties use `tieBreakOrder` (earlier wins).
   */
  contest: {
    muscular: { stat: 'muscle', divisor: 70 },
    wellFed: { stat: 'fullness', divisor: 75 },
    happy: { stat: 'happiness', divisor: 80 },
    overthinker: { stat: 'stress', divisor: 70 },
    clean: { stat: 'wesselClean', divisor: 80 },
  } as Partial<Record<EndingId, { stat: StatKey; divisor: number }>>,
  tieBreakOrder: ['happy', 'muscular', 'clean', 'wellFed', 'overthinker'] as EndingId[],
  titles: {
    couchPotato: 'Couch Potato Wessel',
    muscular: 'Muscular Wessel',
    wellFed: 'Well-Fed Wessel',
    musician: 'Multi-Instrumentalist Wessel',
    happy: 'Happy Wessel',
    veryHappy: 'Very Happy Wessel',
    extremelyHappy: 'Extremely Happy Wessel',
    overthinker: 'Overthinking Wessel',
    dirty: 'Dirty Wessel',
    clean: 'Squeaky-Clean Wessel',
  } satisfies Record<EndingId, string>,
  captions: {
    couchPotato: 'The sofa now has a Wessel-shaped dent. So does Wessel.',
    muscular: 'He can now carry her suitcase, the sofa and a small car.',
    wellFed: 'Malatang, mapo tofu, pizza... the fridge has seen things.',
    musician: 'He greets her with a three-instrument welcome concert.',
    happy: 'A good month. He kept the place warm for her.',
    veryHappy: 'Days and days of real happiness, stamped one after another.',
    extremelyHappy: 'Ten happy days in a row. He is practically glowing.',
    overthinker: 'He has thought about everything. Twice. Please hug him.',
    dirty: 'She opens the door. The flies say hello first.',
    clean: 'Freshly showered, shining, and very proud of it.',
  } satisfies Record<EndingId, string>,
}

/** Credits shown in the settings menu. */
export const CREDITS = [
  'Wessel — a picture-book month in an Amsterdam apartment.',
  'Design: the "Wessel" rulebook v1.0 and its author.',
  'Built with React, Three.js, React Three Fiber, Drei and Zustand (MIT).',
  'Fonts: Patrick Hand by Patrick Wagesreiter (SIL Open Font License 1.1).',
  'All 3D models, materials, music and sounds are original and procedurally generated.',
]
