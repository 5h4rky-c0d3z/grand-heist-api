const { request, app, bearer, DEMO_PASSWORD } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const api = '/api/v1';
afterAll(() => sequelize.close());

test('registration generates a username and never grants a requested admin role', async () => {
  const data = {
    school_id: '2099-8200',
    full_name: 'West Vault Player',
    email: 'west-vault@example.test',
    password: DEMO_PASSWORD,
    role: 'ADMIN',
  };
  const res = await request(app).post(api + '/auth/register').send(data);
  expect(res.status).toBe(201);
  expect(res.body.user).toMatchObject({ username: expect.stringMatching(/^player-/), role: 'PLAYER' });
  expect(res.body.user).not.toHaveProperty('password_hash');

  const duplicate = await request(app).post(api + '/auth/register').send(data);
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('SCHOOL_ID_TAKEN');
});

test('login returns a bearer token accepted by the current account route', async () => {
  const token = await bearer('2099-0002');
  const res = await request(app).get(api + '/auth/me').set('Authorization', token);
  expect(res.status).toBe(200);
  expect(res.body.user.school_id).toBe('2099-0002');
});

test('current account route requires authentication', async () => {
  const res = await request(app).get(api + '/auth/me');
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('AUTH_REQUIRED');
});

test('a player cannot list accounts, while an admin can', async () => {
  const player = await bearer('2099-0003');
  const admin = await bearer('2099-0008');
  const forbidden = await request(app).get(api + '/users').set('Authorization', player);
  expect(forbidden.status).toBe(403);
  expect(forbidden.body.error.code).toBe('FORBIDDEN');

  const list = await request(app).get(api + '/users').set('Authorization', admin);
  expect(list.status).toBe(200);
  expect(list.body).toEqual(expect.arrayContaining([expect.objectContaining({ role: 'ADMIN' })]));
});

test('an admin cannot change their own role', async () => {
  const admin = await bearer('2099-0008');
  const me = await request(app).get(api + '/auth/me').set('Authorization', admin);
  expect(me.status).toBe(200);

  const res = await request(app).patch(api + '/users/' + me.body.user.user_id + '/role')
    .set('Authorization', admin).send({ role: 'PLAYER' });
  expect(res.status).toBe(409);
  expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
});
