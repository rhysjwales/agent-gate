import { describe, expect, it } from 'vitest';
import { GameEngine } from '../engine/state';
import { buildSearchForScreen, resolveInitialScreenFromSearch } from '../engine/routing';

describe('Recruiter Mode deep link', () => {
  it('opens the first recruiter case from ?mode=recruiter', () => {
    expect(resolveInitialScreenFromSearch('?mode=recruiter')).toBe('recruiter');
    const engine = new GameEngine();
    engine.applyRouteFromSearch('?mode=recruiter');
    expect(engine.state.mode).toBe('recruiter');
    expect(engine.state.screen).toBe('desk');
    expect(engine.state.currentRequestIndex).toBe(0);
    expect(engine.state.decisions).toHaveLength(0);
    expect(buildSearchForScreen('desk', 'recruiter')).toBe('?mode=recruiter');
    expect(buildSearchForScreen('title', 'recruiter')).toBe('');
  });
});
