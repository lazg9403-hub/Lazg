import type { MatchRecord, TeamConfig } from '../types/game';
import { createDefaultAwayTeam, createDefaultHomeTeam } from './crestSvg';

const HISTORY_KEY = 'almaiden_match_history_v1';
const TEAMS_KEY = 'almaiden_teams_v1';

export function loadMatchHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveMatchHistory(records: MatchRecord[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTeamsConfig(): { home: TeamConfig; away: TeamConfig } {
  try {
    const raw = localStorage.getItem(TEAMS_KEY);
    if (!raw) {
      return { home: createDefaultHomeTeam(), away: createDefaultAwayTeam() };
    }
    const parsed = JSON.parse(raw);
    if (parsed?.home?.name && parsed?.away?.name && parsed?.home?.crest && parsed?.away?.crest) {
      return parsed;
    }
  } catch {
    // Fallback to defaults
  }
  return { home: createDefaultHomeTeam(), away: createDefaultAwayTeam() };
}

export function saveTeamsConfig(home: TeamConfig, away: TeamConfig) {
  try {
    localStorage.setItem(TEAMS_KEY, JSON.stringify({ home, away }));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatMatchMinute(elapsedSeconds: number, durationSeconds: number): string {
  const ratio = durationSeconds > 0 ? Math.min(1, elapsedSeconds / durationSeconds) : 0;
  const min = Math.max(1, Math.min(90, Math.ceil(ratio * 90)));
  return `${min}'`;
}
