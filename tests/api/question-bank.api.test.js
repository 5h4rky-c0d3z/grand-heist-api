const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const base = '/api/v1/question-sets';
let host;
beforeAll(async () => { host = await bearer('2099-0001'); });
afterAll(() => sequelize.close());

async function createSet(title) {
  const set = await request(app).post(base).set('Authorization', host).send({ title });
  expect(set.status).toBe(201);
  return base + '/' + set.body.id;
}

const sample = {
  question_text: 'Which key opens the vault?',
  question_type: 'MULTIPLE_CHOICE',
  choices: ['Gold', 'Silver'],
  correct_index: 0,
  time_limit_sec: 30,
};

test('the host can page and search sets using an allowed sort column', async () => {
  const title = 'Vault Paging Suite';
  await createSet(title);
  const res = await request(app).get(base).query({ q: title, page: 1, limit: 1, sort: 'title' })
    .set('Authorization', host);
  expect(res.status).toBe(200);
  expect(res.body.meta).toEqual({ page: 1, limit: 1, total: 1, pages: 1 });
  expect(res.body.data[0].title).toBe(title);
});

test('a host can manage a question and its choices through its parent set', async () => {
  const set = await createSet('Vault Nested Suite');
  const create = await request(app).post(set + '/questions').set('Authorization', host).send(sample);
  expect(create.status).toBe(201);
  const question = set + '/questions/' + create.body.id;

  const include = await request(app).get(set).query({ include: 'questions' }).set('Authorization', host);
  expect(include.status).toBe(200);
  expect(include.body.questions[0].choices).toEqual(expect.arrayContaining([
    { index: 0, text: 'Gold' }, { index: 1, text: 'Silver' },
  ]));

  const patch = await request(app).patch(question).set('Authorization', host).send({ correct_index: 1 });
  expect(patch.status).toBe(200);
  expect(patch.body.correct_index).toBe(1);
  expect((await request(app).delete(question).set('Authorization', host)).status).toBe(204);
  expect((await request(app).delete(set).set('Authorization', host)).status).toBe(204);
});

test('a payload cannot mark two choices as correct', async () => {
  const set = await createSet('Vault Choice Validation Suite');
  const res = await request(app).post(set + '/questions').set('Authorization', host).send({
    ...sample,
    choices: [{ text: 'Gold', is_correct: true }, { text: 'Silver', is_correct: true }],
  });
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_FAILED');
});

test('an upload rejects non-image content', async () => {
  const set = await createSet('Vault Cover Suite');
  const res = await request(app).put(set + '/cover').set('Authorization', host)
    .attach('cover', Buffer.from('test cover text'), { filename: 'cover.txt', contentType: 'text/plain' });
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
});

test('a missing question set reports its specific error code', async () => {
  const res = await request(app).get(base + '/999999').set('Authorization', host);
  expect(res.status).toBe(404);
  expect(res.body.error.code).toBe('QUESTION_SET_NOT_FOUND');
});

test('a complete deck can be imported atomically and exported for another import', async () => {
  const deck = {
    title: 'Week 15 Portable Vault',
    questions: [
      { question_text: 'Which vault comes first?', question_type: 'MULTIPLE_CHOICE', correct_index: 0, time_limit_sec: 20, choices: ['Easy', 'Hard'] },
      { question_text: 'Escaping banks coins.', question_type: 'TRUE_FALSE', correct_index: 0, time_limit_sec: 20, choices: ['True', 'False'] },
    ],
  };
  const importDeck = (data) => request(app).post(base).set('Authorization', host).send(data);
  const imported = await importDeck(deck);
  expect(imported.status).toBe(201);
  expect(imported.body.questions).toHaveLength(2);

  const exported = await request(app).get(base + '/' + imported.body.id)
    .query({ format: 'hub' }).set('Authorization', host);
  expect(exported.status).toBe(200);
  expect(exported.body).toEqual(deck);

  const invalid = await importDeck({
    title: 'Week 15 Invalid Vault',
    questions: [deck.questions[0], { ...deck.questions[1], correct_index: 3 }],
  });
  expect(invalid.status).toBe(400);
  expect(invalid.body.error.code).toBe('QUESTION_MUST_HAVE_ONE_CORRECT');
  const remaining = await request(app).get(base).query({ q: 'Week 15 Invalid Vault' })
    .set('Authorization', host);
  expect(remaining.body.data).toEqual([]);
});
