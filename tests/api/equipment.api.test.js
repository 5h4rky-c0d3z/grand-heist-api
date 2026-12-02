const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const root = '/api/v1';
let host;
let jun;
let mia;

beforeAll(async () => {
  host = await bearer('2099-0001');
  jun = await bearer('2099-0002');
  mia = await bearer('2099-0003');
});
afterAll(() => sequelize.close());

const call = (token, method, path, body) => {
  const req = request(app)[method](path).set('Authorization', token);
  return body === undefined ? req : req.send(body);
};

async function withGame(title, count, testGame, withMia = false) {
  const set = await call(host, 'post', root + '/question-sets', { title });
  expect(set.status).toBe(201);
  const questionIds = [];
  for (let position = 1; position <= count; position += 1) {
    const question = await call(host, 'post', root + '/question-sets/' + set.body.id + '/questions', {
      question_text: 'Equipment question ' + position,
      question_type: 'MULTIPLE_CHOICE',
      choices: ['Gold', 'Silver'],
      correct_index: 0,
      time_limit_sec: 60,
    });
    expect(question.status).toBe(201);
    questionIds.push(question.body.id);
  }
  const game = await call(host, 'post', root + '/sessions', { set_id: set.body.id });
  expect(game.status).toBe(201);
  const path = root + '/sessions/' + game.body.code;
  const hostChange = (body) => call(host, 'patch', path, body);
  try {
    const seat = await call(jun, 'post', path + '/players', { nickname: 'Jun' });
    expect(seat.status).toBe(201);
    let rival;
    if (withMia) {
      rival = await call(mia, 'post', path + '/players', { nickname: 'Mia' });
      expect(rival.status).toBe(201);
    }
    expect((await hostChange({ status: 'playing' })).status).toBe(200);
    const asJun = (method, endpoint, body) => call(jun, method, path + endpoint, body);
    const asMia = (method, endpoint, body) => call(mia, method, path + endpoint, body);
    await testGame({
      asJun, asMia, questionIds, hostChange, junId: seat.body.player_id, miaId: rival?.body.player_id,
    });
  } finally {
    await hostChange({ status: 'ended' });
  }
}

async function putItem(playerId, name, slot) {
  await sequelize.query(
    `INSERT INTO inventory_items (player_id, equipment_id, slot_no)
      SELECT :playerId, equipment_id, :slot FROM equipment WHERE name = :name`,
    { replacements: { playerId, name, slot } }
  );
}

test('inventory lists items, applies a Buff, swaps a reward, and sells a held item', async () => {
  await withGame('Equipment inventory suite', 1, async ({ asJun, junId, questionIds }) => {
    await putItem(junId, 'Double Take', 1);
    await putItem(junId, 'Pickpocket', 2);
    const held = await asJun('get', '/inventory');
    expect(held.status).toBe(200);
    expect(held.body.map(({ name }) => name)).toEqual(['Double Take', 'Pickpocket']);

    const buff = await asJun('post', '/inventory/1/use');
    expect(buff.status).toBe(200);
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.99);
    let answer;
    try {
      answer = await asJun('post', '/answers', { question_id: questionIds[0], choice_id: 0 });
    } finally {
      random.mockRestore();
    }
    expect(answer.status).toBe(201);
    expect(answer.body.coins_earned).toBe(200);
    const offer = answer.body.reward_offer;
    expect(offer.options[0].name).toBe('Reversal');
    const swap = await asJun('post', '/inventory/swap', {
      slot: 2, offer_id: offer.offer_id, option_index: 1,
    });
    expect(swap.status).toBe(200);
    expect(swap.body).toMatchObject({ coins: 290, inventory_slot: 2 });
    const sell = await asJun('post', '/inventory/sell', { slot: 2 });
    expect(sell.status).toBe(200);
    expect(sell.body.coins).toBe(370);
    expect((await asJun('get', '/inventory')).body).toEqual([]);
  });
});

test('the market opens on the fifth answer, shares stock, and closes on the sixth answer', async () => {
  await withGame('Equipment market suite', 6, async ({ asJun, asMia, junId, miaId, questionIds, hostChange }) => {
    const closed = await asJun('get', '/market');
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe('MARKET_CLOSED');

    for (const [index, questionId] of questionIds.slice(0, 5).entries()) {
      if (index > 0) expect((await hostChange({ current_position: index + 1 })).status).toBe(200);
      for (const player of [asJun, asMia]) {
        expect((await player('post', '/answers', { question_id: questionId, choice_id: 1 })).status).toBe(201);
      }
    }
    const market = await asJun('get', '/market');
    expect(market.status).toBe(200);
    const shield = market.body.find((item) => item.name === 'Vault Shield');
    const poor = await asJun('post', '/market/purchases', { listing_id: shield.listing_id });
    expect(poor.status).toBe(409);
    expect(poor.body.error.code).toBe('INSUFFICIENT_COINS');

    await sequelize.query('UPDATE players SET coins = 300 WHERE player_id IN (:ids)', {
      replacements: { ids: [junId, miaId] },
    });
    await sequelize.query('UPDATE shop_listings SET stock = 1 WHERE listing_id = :listingId', {
      replacements: { listingId: shield.listing_id },
    });
    const responses = await Promise.all([
      asJun('post', '/market/purchases', { listing_id: shield.listing_id }),
      asMia('post', '/market/purchases', { listing_id: shield.listing_id }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(responses.find((response) => response.status === 201).body)
      .toMatchObject({ stock: 0, coins: 150, inventory_slot: 1 });
    expect(responses.find((response) => response.status === 409).body.error.code).toBe('OUT_OF_STOCK');
    expect((await hostChange({ current_position: 6 })).status).toBe(200);
    expect((await asJun('post', '/answers', { question_id: questionIds[5], choice_id: 1 })).status).toBe(201);
    expect((await asJun('get', '/market')).body.error.code).toBe('MARKET_CLOSED');
  }, true);
});

test('Sabotage hits, consumes a shield charge, can reflect, and expires on the server clock', async () => {
  await withGame('Equipment attack suite', 1, async ({ asJun, asMia, junId, miaId }) => {
    await sequelize.query('UPDATE players SET coins = 200 WHERE player_id IN (:ids)', {
      replacements: { ids: [junId, miaId] },
    });

    async function arm() {
      await putItem(junId, 'Pickpocket', 1);
      expect((await asJun('post', '/inventory/1/use')).status).toBe(200);
    }
    const attack = () => asJun('post', '/attacks', { target_player_id: miaId });

    await arm();
    const hit = await attack();
    expect(hit.status).toBe(200);
    expect(hit.body).toMatchObject({ outcome: 'hit', coins_lost: 30 });

    await putItem(miaId, 'Vault Shield', 1);
    await arm();
    const blocked = await attack();
    expect(blocked.status).toBe(200);
    expect(blocked.body).toMatchObject({ outcome: 'blocked', coins_lost: 0 });
    expect((await asMia('get', '/inventory')).body[0].charges_left).toBe(0);

    await putItem(miaId, 'Reversal', 2);
    await arm();
    const reflected = await attack();
    expect(reflected.status).toBe(200);
    expect(reflected.body).toMatchObject({ outcome: 'reflected', coins_lost: 30 });
    expect((await asJun('get', '/players/me')).body.coins).toBe(170);
    expect((await asMia('get', '/inventory')).body.map((item) => item.name)).toEqual(['Vault Shield']);

    await arm();
    await sequelize.query("UPDATE inventory_items SET armed_at = now() - INTERVAL '11 seconds' WHERE player_id = :id", {
      replacements: { id: junId },
    });
    const expired = await attack();
    expect(expired.status).toBe(409);
    expect(expired.body.error.code).toBe('TARGET_WINDOW_EXPIRED');
    expect((await asJun('get', '/inventory')).body).toEqual([]);
  }, true);
});
