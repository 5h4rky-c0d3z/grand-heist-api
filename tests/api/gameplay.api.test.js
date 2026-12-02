const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');
const env = require('../../src/config/env');

const api = '/api/v1';
let host;
let jun;
let mia;
beforeAll(async () => {
  host = await bearer('2099-0001');
  jun = await bearer('2099-0002');
  mia = await bearer('2099-0003');
});
afterAll(() => sequelize.close());

async function createGame(title, questionCount = 1) {
  const set = await request(app).post(api + '/question-sets').set('Authorization', host).send({ title });
  expect(set.status).toBe(201);
  const questionIds = [];
  for (let position = 1; position <= questionCount; position += 1) {
    const question = await request(app).post(api + '/question-sets/' + set.body.id + '/questions')
      .set('Authorization', host).send({
        question_text: `Which vault opens at position ${position}?`,
        question_type: 'MULTIPLE_CHOICE',
        choices: ['Easy', 'Hard'],
        correct_index: 0,
        time_limit_sec: 60,
      });
    expect(question.status).toBe(201);
    questionIds.push(question.body.id);
  }
  const session = await request(app).post(api + '/sessions').set('Authorization', host).send({ set_id: set.body.id });
  expect(session.status).toBe(201);
  return { code: session.body.code, path: api + '/sessions/' + session.body.code, questionId: questionIds[0], questionIds };
}


async function claimReward(path, token, rewardOffer, name) {
  const option = rewardOffer.options.find((item) => item.name === name)
    || rewardOffer.options.find((item) => !['Coin Pouch', 'Loot Box'].includes(item.name));
  const result = await request(app).post(path + '/rewards').set('Authorization', token)
    .send({ offer_id: rewardOffer.offer_id, option_index: option.option_index });
  expect(result.status).toBe(201);
  return result;
}

test('a missing session returns its specific code', async () => {
  const res = await request(app).get(api + '/sessions/999999').set('Authorization', host);
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('SESSION_NOT_FOUND');
});

test('a waiting game rejects answers', async () => {
  const { path, questionId } = await createGame('Vault Waiting Suite');
  const res = await request(app).post(path + '/answers').set('Authorization', jun)
    .send({ question_id: questionId, choice_id: 0 });
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('GAME_NOT_RUNNING');
});

test('a two-player game can rejoin, score, rank, and report completed players', async () => {
  const { code, path, questionId } = await createGame('Vault Gameplay Suite');
  const join = (token, nickname) => request(app).post(path + '/players')
    .set('Authorization', token).send({ nickname });
  const patch = (body) => request(app).patch(path).set('Authorization', host).send(body);
  const answer = (token, index) => request(app).post(path + '/answers').set('Authorization', token)
    .send({ question_id: questionId, choice_id: index });

  const seat = await join(jun, 'Jun');
  expect(seat.status).toBe(201);
  expect((await join(mia, 'Mia')).status).toBe(201);
  const rejoin = await join(jun, 'Jun');
  expect(rejoin.status).toBe(200);
  expect(rejoin.body).toMatchObject({ player_id: seat.body.player_id, rejoined: true });
  expect((await patch({ status: 'playing' })).status).toBe(200);

  const playable = await request(app).get(path + '/question').set('Authorization', jun);
  expect(playable.status).toBe(200);
  expect(playable.body.choices).toEqual([{ index: 0, text: 'Easy' }, { index: 1, text: 'Hard' }]);
  expect(playable.body).not.toHaveProperty('correct_index');

  const correct = await answer(jun, 0);
  expect(correct.status).toBe(201);
  expect(correct.body).toMatchObject({ coins_earned: 100, coins: 100, stealth: 100, vault: 'EASY' });
  expect(correct.body.reward_offer.options).toHaveLength(3);
  expect(new Set(correct.body.reward_offer.options.map(({ equipment_id }) => equipment_id)).size).toBe(3);
  const claim = await claimReward(path, jun, correct.body.reward_offer);
  expect(claim.body.coins).toBe(100);
  const duplicate = await answer(jun, 0);
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('ANSWER_ALREADY_RECORDED');

  const wrong = await answer(mia, 1);
  expect(wrong.status).toBe(201);
  expect(wrong.body).toMatchObject({ coins_earned: 0, coins: 0, stealth: 90 });
  const unfinished = await request(app).get(path + '/results').set('Authorization', jun);
  expect(unfinished.status).toBe(409);
  expect(unfinished.body.error.code).toBe('RESULTS_NOT_READY');
  expect((await patch({ status: 'ended' })).status).toBe(200);

  const leaderboard = await request(app).get(path + '/leaderboard').set('Authorization', host);
  expect(leaderboard.status).toBe(200);
  expect(leaderboard.body.map(({ nickname, rank }) => [nickname, rank])).toEqual([['Jun', 1], ['Mia', 2]]);
  const results = await request(app).get(path + '/results').set('Authorization', jun);
  expect(results.status).toBe(200);
  expect(results.body.players).toEqual([
    { nickname: 'Jun', status: 'escaped', score: 100, rank: 1 },
    { nickname: 'Mia', status: 'escaped', score: 0, rank: 2 },
  ]);
  const hub = await request(app).get(api + '/results').set('X-Hub-Key', env.hubApiKey);
  expect(hub.status).toBe(200);
  const finished = hub.body.results.find((game) => game.session_code === code);
  expect(finished.players.filter((player) => player.completed)).toHaveLength(2);
});

test('a player unlocks Normal after three answers, then banks the coins by escaping', async () => {
  const { path, questionIds } = await createGame('Vault Progress Suite', 4);
  const asJun = (req) => req.set('Authorization', jun);
  const asHost = (req) => req.set('Authorization', host);
  const action = (value) => asJun(request(app).patch(path + '/players/me')).send({ action: value });

  expect((await asJun(request(app).post(path + '/players')).send({ nickname: 'Jun' })).status).toBe(201);
  const initial = await asJun(request(app).get(path + '/players/me'));
  expect(initial.status).toBe(200);
  expect(initial.body).toMatchObject({ coins: 0, stealth: 100, vault: 'EASY', status: 'active' });
  expect((await asHost(request(app).patch(path)).send({ status: 'playing' })).status).toBe(200);

  const early = await action('escalate');
  expect(early.status).toBe(409);
  expect(early.body.error.code).toBe('TIER_NOT_UNLOCKED');
  for (const [index, id] of questionIds.entries()) {
    if (index > 0) {
      expect((await asHost(request(app).patch(path)).send({ current_position: index + 1 })).status).toBe(200);
    }
    // Freeze only equipment draws in this test so four claims never fill the inventory.
    const random = jest.spyOn(Math, 'random').mockReturnValue(0);
    let answer;
    try {
      answer = await asJun(request(app).post(path + '/answers')).send({ question_id: id, choice_id: 0 });
    } finally {
      random.mockRestore();
    }
    expect(answer.status).toBe(201);
    expect(answer.body.coins_earned).toBe(index === 3 ? 150 : 100);
    await claimReward(path, jun, answer.body.reward_offer, 'Stealth Tonic');
    if (index === 2) {
      const move = await action('escalate');
      expect(move.status).toBe(200);
      expect(move.body).toMatchObject({ vault: 'NORMAL', answered_in_tier: 0 });
    }
  }
  const escaped = await action('escape');
  expect(escaped.status).toBe(200);
  expect(escaped.body).toMatchObject({ coins: 450, final_score: 450, status: 'escaped' });
  const repeat = await action('escape');
  expect(repeat.status).toBe(409);
  expect(repeat.body.error.code).toBe('PLAYER_NOT_ACTIVE');
  expect((await asHost(request(app).patch(path)).send({ status: 'ended' })).status).toBe(200);
});

test('Stealth reaching zero busts a player and prevents banking their coins', async () => {
  const { path, questionIds } = await createGame('Vault Bust Suite', 11);
  const asJun = (req) => req.set('Authorization', jun);
  const asHost = (req) => req.set('Authorization', host);
  expect((await asJun(request(app).post(path + '/players')).send({ nickname: 'Jun' })).status).toBe(201);
  expect((await asHost(request(app).patch(path)).send({ status: 'playing' })).status).toBe(200);

  for (const [index, id] of questionIds.entries()) {
    if (index > 0) {
      expect((await asHost(request(app).patch(path)).send({ current_position: index + 1 })).status).toBe(200);
    }
    const answer = await asJun(request(app).post(path + '/answers'))
      .send({ question_id: id, choice_id: index === 0 ? 0 : 1 });
    expect(answer.status).toBe(201);
    expect(answer.body).toMatchObject({ coins: 100, stealth: 100 - index * 10 });
    if (index === 0) await claimReward(path, jun, answer.body.reward_offer);
  }

  const escape = await asJun(request(app).patch(path + '/players/me')).send({ action: 'escape' });
  expect(escape.status).toBe(409);
  expect(escape.body.error.code).toBe('PLAYER_NOT_ACTIVE');
  expect((await asHost(request(app).patch(path)).send({ status: 'ended' })).status).toBe(200);

  const results = await asJun(request(app).get(path + '/results'));
  expect(results.status).toBe(200);
  expect(results.body.players).toEqual([{ nickname: 'Jun', status: 'busted', score: 0, rank: null }]);
});

test('a pending reward survives invalid input and can be claimed only once', async () => {
  const { path, questionId } = await createGame('Vault Rewards Suite');
  const asJun = (req) => req.set('Authorization', jun);
  const asHost = (req) => req.set('Authorization', host);
  expect((await asJun(request(app).post(path + '/players')).send({ nickname: 'Jun' })).status).toBe(201);
  expect((await asHost(request(app).patch(path)).send({ status: 'playing' })).status).toBe(200);

  const random = jest.spyOn(Math, 'random').mockReturnValue(0);
  let answer;
  try {
    answer = await asJun(request(app).post(path + '/answers')).send({ question_id: questionId, choice_id: 0 });
  } finally {
    random.mockRestore();
  }
  expect(answer.status).toBe(201);
  const offer = answer.body.reward_offer;
  const progress = await asJun(request(app).get(path + '/players/me'));
  expect(progress.body.reward_offer).toEqual(offer);
  const escape = await asJun(request(app).patch(path + '/players/me')).send({ action: 'escape' });
  expect(escape.status).toBe(409);
  expect(escape.body.error.code).toBe('REWARD_PENDING');

  const invalid = await asJun(request(app).post(path + '/rewards')).send({ offer_id: offer.offer_id, option_index: 4 });
  expect(invalid.status).toBe(400);

  const claimed = await claimReward(path, jun, offer, 'Coin Pouch');
  expect(claimed.body).toMatchObject({ coins: 250, inventory_slot: null });
  const repeated = await asJun(request(app).post(path + '/rewards')).send({ offer_id: offer.offer_id, option_index: 1 });
  expect(repeated.status).toBe(409);
  expect(repeated.body.error.code).toBe('NO_PENDING_REWARD');
  const updated = await asJun(request(app).get(path + '/players/me'));
  expect(updated.body).toMatchObject({ coins: 250, reward_offer: null });
  expect((await asHost(request(app).patch(path)).send({ status: 'ended' })).status).toBe(200);
});

test('a reward that cannot fit can be sold to clear the pending offer', async () => {
  const { path, questionId } = await createGame('Vault Full Inventory Suite');
  const asJun = (req) => req.set('Authorization', jun);
  const asHost = (req) => req.set('Authorization', host);
  const seat = await asJun(request(app).post(path + '/players')).send({ nickname: 'Jun' });
  expect(seat.status).toBe(201);
  await sequelize.query(
    `INSERT INTO inventory_items (player_id, equipment_id, slot_no)
       SELECT :playerId, equipment_id, slot FROM equipment CROSS JOIN generate_series(1, 3) AS slot
       WHERE name = 'Double Take'`,
    { replacements: { playerId: seat.body.player_id } }
  );
  expect((await asHost(request(app).patch(path)).send({ status: 'playing' })).status).toBe(200);

  const random = jest.spyOn(Math, 'random').mockReturnValue(0.99);
  let answer;
  try {
    answer = await asJun(request(app).post(path + '/answers')).send({ question_id: questionId, choice_id: 0 });
  } finally {
    random.mockRestore();
  }
  expect(answer.status).toBe(201);
  const offer = answer.body.reward_offer;
  const [chosen] = offer.options;
  expect(chosen.equipment_type).toBe('SPECIAL');
  const selection = { offer_id: offer.offer_id, option_index: chosen.option_index };
  const blocked = await asJun(request(app).post(path + '/rewards')).send(selection);
  expect(blocked.status).toBe(409);
  expect(blocked.body.error.code).toBe('INVENTORY_FULL');
  const sold = await asJun(request(app).post(path + '/inventory/sell')).send(selection);
  expect(sold.status).toBe(200);
  expect(sold.body).toMatchObject({ coins: 100 + chosen.sell_value, inventory_slot: null });
  const retry = await asJun(request(app).post(path + '/inventory/sell')).send(selection);
  expect(retry.status).toBe(409);
  expect(retry.body.error.code).toBe('NO_PENDING_REWARD');

  const escape = await asJun(request(app).patch(path + '/players/me')).send({ action: 'escape' });
  expect(escape.status).toBe(200);
  expect(escape.body.final_score).toBe(100 + chosen.sell_value);
  expect((await asHost(request(app).patch(path)).send({ status: 'ended' })).status).toBe(200);
});
