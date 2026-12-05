import type { StatusCategory } from '../../types.ts';

/** Status colours: calm blues/teals for flow, rose reserved for "blocked". */
export const STATUS_COLORS: Record<StatusCategory, string> = {
  todo: '#cbd5e1', // slate-300
  inprogress: '#0ea5e9', // sky-500
  review: '#6366f1', // indigo-500
  blocked: '#e11d48', // rose-600
  done: '#0d9488', // teal-600
};

export const CHART = {
  completed: '#0f766e', // teal-700
  remaining: '#cbd5e1', // slate-300
  grid: '#e2e8f0', // slate-200
  axis: '#64748b', // slate-500
  font: 12,
};
