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

async function createGame(title) {
  const set = await request(app).post(api + '/question-sets').set('Authorization', host).send({ title });
  expect(set.status).toBe(201);
  const question = await request(app).post(api + '/question-sets/' + set.body.id + '/questions')
    .set('Authorization', host).send({
      question_text: 'Which vault opens first?',
      question_type: 'MULTIPLE_CHOICE',
      choices: ['Easy', 'Hard'],
      correct_index: 0,
      time_limit_sec: 60,
    });
  expect(question.status).toBe(201);
  const session = await request(app).post(api + '/sessions').set('Authorization', host).send({ set_id: set.body.id });
  expect(session.status).toBe(201);
  return { code: session.body.code, path: api + '/sessions/' + session.body.code, questionId: question.body.id };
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
  expect(correct.status).toBe(200);
  expect(correct.body.points).toBeGreaterThan(0);
  const duplicate = await answer(jun, 0);
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('ANSWER_ALREADY_RECORDED');

  const wrong = await answer(mia, 1);
  expect(wrong.status).toBe(200);
  expect(wrong.body.points).toBe(0);
  expect((await patch({ status: 'ended' })).status).toBe(200);

  const leaderboard = await request(app).get(path + '/leaderboard').set('Authorization', host);
  expect(leaderboard.status).toBe(200);
  expect(leaderboard.body.map(({ nickname, rank }) => [nickname, rank])).toEqual([['Jun', 1], ['Mia', 2]]);
  const hub = await request(app).get(api + '/results').set('X-Hub-Key', env.hubApiKey);
  expect(hub.status).toBe(200);
  const finished = hub.body.results.find((game) => game.session_code === code);
  expect(finished.players.filter((player) => player.completed)).toHaveLength(2);
});
