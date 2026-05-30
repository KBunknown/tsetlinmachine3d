/** Shared colour semantics (see docs/DESIGN.md). Used by both 3D and DOM UI. */
export const COLORS = {
  bg: '#070711',
  bgDeep: '#04040a',
  positive: '#38e1ff', // cyan — positive contribution / signal on / data flow
  negative: '#ffb347', // amber — negative contribution / off / negated
  agent: '#a06bff', // violet — search agents
  best: '#54ffb0', // green — best result / true value target
  error: '#ff5d73', // rose — prediction error
  structure: '#5b6478', // muted slate — inactive / structural
  text: '#e7ecf7',
  textDim: '#8c97ad',
} as const;

export const STATION = {
  data: [-13, 0, 0] as [number, number, number],
  search: [-2.5, 0, -7.5] as [number, number, number],
  clauses: [4.5, 0, 1.5] as [number, number, number],
  prediction: [14.5, 0, 1.5] as [number, number, number],
};
