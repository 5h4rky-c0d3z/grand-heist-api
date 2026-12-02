// UNIT tests for the ranking rule of Hub Contract rule 7. rankPlayers is a pure
// function: no database, no fakes needed.
const { rankPlayers } = require('../../src/services/results.service');

const p = (nickname, score, completed = true) => ({ nickname, score, completed });

test('equal scores share a rank, and the next rank skips', () => {
  const ranked = rankPlayers([p('Faye', 6824), p('Ivo', 3900), p('Tim', 3900), p('Ari', 100)]);
  expect(ranked.map((r) => [r.nickname, r.rank])).toEqual([['Faye', 1], ['Ivo', 2], ['Tim', 2], ['Ari', 4]]);
});

test('a player who did not complete the game has no rank', () => {
  const ranked = rankPlayers([p('Faye', 100), p('Maya', 9000, false)]);
  expect(ranked.find((r) => r.nickname === 'Maya').rank).toBeNull();
  expect(ranked.find((r) => r.nickname === 'Faye').rank).toBe(1);
});
