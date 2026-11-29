// config.js — every tunable number for Topple Yard lives here, so the
// physics, the parts and the challenges all agree on one set of values.
export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 660,
  gravity: 1400, // px per second squared
  stepSeconds: 1 / 60,
  constraintIterations: 12,
  airDamping: 0.999,
};

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag parts around' },
  { id: 'plank', label: 'Plank', key: '2', hint: 'Drag to set length and angle' },
  { id: 'crate', label: 'Crate', key: '3', hint: 'Click to drop a wooden crate' },
  { id: 'ball', label: 'Ball', key: '4', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', key: '5', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '6', hint: 'Drag down from an anchor point' },
  { id: 'wrecker', label: 'Wrecker', key: '7', hint: 'Click to hang a wrecking ball' },
  { id: 'erase', label: 'Erase', key: '8', hint: 'Click a part to remove it' },
];

export const CHALLENGES = [
  {
    id: 'star',
    label: 'Knock the Star Down',
    goal: 'Smash the tower so the golden star touches the ground.',
  },
  {
    id: 'bridge',
    label: 'Bridge the Gap',
    goal: 'Build a bridge the test ball can roll across. Press B to roll a ball.',
  },
  {
    id: 'tower',
    label: 'Tower of Ten',
    goal: 'Build so the top of your structure stays above the dashed line for 5 seconds. Press S to shake it.',
  },
];

export const COLOURS = {
  skyTop: '#7ec8f7',
  skyBottom: '#dff3ff',
  hill: '#9ed69a',
  hillFar: '#bfe6b8',
  ground: '#8a6a45',
  groundTop: '#69a84f',
  wood: '#b07a3f',
  woodDark: '#7d5527',
  crate: '#c98f4e',
  crateEdge: '#8a5a22',
  ball: '#e94f4f',
  ball2: '#4f8fe9',
  ball3: '#f2b234',
  wheel: '#3a3f4a',
  wheelHub: '#d9dee6',
  rope: '#8d8578',
  chain: '#5c6068',
  star: '#ffd94a',
  starEdge: '#c89b12',
  ghost: 'rgba(255,255,255,0.55)',
  gapLabel: '#ffffff',
};
