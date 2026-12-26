import { describe, expect, it } from 'vitest';
import { enter, newDoor, seal, stretch, unseal } from '../src/door';
import published from '../src/door.json';

const door = await newDoor('a word for the test', 1000);
const code = 'console.log("Pripyat, Прип’ять")'.repeat(500);

describe('the password of the published game', () => {
  it('opens what the build sealed', async () => {
    const { data, iv, key } = await seal(code, door), mine = await enter(await stretch('a word for the test', door), door);
    expect(await unseal(data, { iv, key }, mine!)).toBe(code);
  });
  it('is refused when it is wrong', async () => {
    for (const wrong of ['', 'a word for the tesT', 'a word for the test ']) expect(await enter(await stretch(wrong, door), door), wrong).toBeNull();
  });
  it('is sealed slowly enough in the published game, and with nothing else beside it', () => {
    expect(published.rounds).toBeGreaterThanOrEqual(1_000_000);
    expect(Object.keys(published).sort()).toEqual(['iv', 'open', 'rounds', 'salt', 'sealed']);
  });
});
