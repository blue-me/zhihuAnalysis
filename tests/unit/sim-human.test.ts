import { describe, it, expect } from 'vitest';
import { randomBetween } from '../../src/content-script/sim-human';

describe('sim-human', () => {
  it('randomBetween returns value in range', () => {
    for (let i = 0; i < 100; i++) {
      const v = randomBetween(5, 10);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThanOrEqual(10);
    }
  });
});
