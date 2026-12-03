# Grand Heist API

[![CS 313 check](https://github.com/5h4rky-c0d3z/grand-heist-api/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/5h4rky-c0d3z/grand-heist-api/actions/workflows/check.yml)

Live API: https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1

Backend API for **Grand Heist**, a tournament game for the SorSU Bulan Campus library.  
CS 313 Software Engineering 1, A.Y. 2026-2027.

- Developer: Jorge Kristoffer C. Bono (5h4rky-c0d3z), BSCS 3-2
- Group and game concept: Group 8 - Grand Heist

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |

## Setup

```bash
git clone [repository-url]
cd [folder-name]
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD`.

```bash
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | your_game_slug | Database name: your game slug, with underscores |
| DB_USER | postgres | PostgreSQL user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |
| JWT_SECRET | (64 hex chars) | JWT signing secret. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Never commit this. |
| JWT_EXPIRES_IN | 1h | How long login tokens are valid. |
| CORS_ORIGINS | http://localhost:5173 | Comma-separated list of origins the CORS allow-list accepts. |

## Interactive API documentation

After starting the API locally, open [Swagger UI](http://localhost:3001/api/v1/docs/)
or [download the OpenAPI document](http://localhost:3001/api/v1/openapi.json).
Use the JWT from `POST /auth/login` in Swagger's bearerAuth authorization.

Hosts can create a draft by posting a title to `/api/v1/question-sets` or
import a deck by including an array of 1 to 50 questions. Each question uses
`question_text`, `question_type`, `correct_index`, optional `time_limit_sec`,
and 2 to 4 string choices. Read `GET /api/v1/question-sets/{id}?format=hub` to
export a portable deck that the POST endpoint accepts.

## Deploying to Render

Deploy the `main` branch as a Render Blueprint using the root `render.yaml`. The Blueprint provisions a Node web service and a PostgreSQL database. Set the requested environment variables in Render. At startup, the service runs migrations and initializes the admin account when its credentials are configured.

- [Live health check](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/health)
- [Live Swagger UI](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/docs/)

## SE1 portfolio

- [Technical specification](docs/technical-spec.md)
- [Data dictionary](docs/data-dictionary.md)
- [API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 frontend handoff](docs/se2-handoff.md)
- [Diagrams](docs/diagrams/)
- [Changelog](CHANGELOG.md)

## Endpoints (Hub Contract v1.3)

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Purpose | Who may call it | Success / errors |
|---|---|---|---|---|
| GET | /health | Is the API up and can it reach the database? | Public | 200 (503 when the database is down) |
| GET | /game-info | Slug, name, group, developer, description, player limits, version | Public | 200 |
| GET | /results | Finished games, every player, and the top 3. Optional `?since=` | Library Game Hub with valid `X-Hub-Key` | 200 (401 without the key) |
| POST | /auth/register | Public | Create a PLAYER account. Username is optional and generated when omitted. | 201 (400, 409 SCHOOL_ID_TAKEN, 409 EMAIL_TAKEN, 409 USERNAME_TAKEN) |
| POST | /auth/login | Public | Sign in; returns a JWT | 200 (401 INVALID_CREDENTIALS) |
| GET | /auth/me | Any logged-in account | Read your own account | 200 (401) |
| GET | /api/v1/users | ADMIN | List all accounts | 200 (401, 403) |
| PATCH | /api/v1/users/{id}/role | ADMIN | Change an account's role (not your own) | 200 (401, 403, 404, 409 CANNOT_CHANGE_OWN_ROLE) |

| Verb | URL | Who may call it | What it does | Success / errors |
|---|---|---|---|---|
| GET | /api/v1/question-sets | host | List my question sets with paging, search, and allow-listed sort | 200 (401, 403) |
| POST | /api/v1/question-sets | host | Create a question set; owner is the caller | 201 (400, 401, 403) |
| GET | /api/v1/question-sets/{id} | host, owner only | Read one, optionally with `include=questions` | 200 (400, 401, 403, 404) |
| PATCH | /api/v1/question-sets/{id} | host, owner only | Update the title of an unused set | 200 (400, 401, 403, 404, 409) |
| DELETE | /api/v1/question-sets/{id} | host, owner only | Delete a set | 204 (400, 401, 403, 404, 409 QUESTION_SET_IN_USE) |
| GET | /api/v1/question-sets/{id}/questions | host, owner only | List questions and choices | 200 (400, 401, 403, 404) |
| POST | /api/v1/question-sets/{id}/questions | host, owner only | Add a question and its choices | 201 (400, 401, 403, 404, 409) |
| PATCH | /api/v1/question-sets/{id}/questions/{questionId} | host, owner only | Edit question details | 200 (400, 401, 403, 404, 409) |
| DELETE | /api/v1/question-sets/{id}/questions/{questionId} | host, owner only | Delete a question | 204 (400, 401, 403, 404, 409) |
| PUT | /api/v1/question-sets/{id}/cover | host, owner only | Upload one PNG or JPEG up to 1 MiB as multipart field `cover` | 200 (400, 401, 403, 404, 409, 413) |
| POST | /api/v1/sessions | host, owner of the set | Create a game session in waiting status; the server makes the six-digit code | 201 (400, 401, 403, 404) |
| GET | /api/v1/sessions/{code} | any known account | Read a game | 200 (400, 401, 404) |
| PATCH | /api/v1/sessions/{code} | host, owner of the question set used by the session | Start, advance to the next question, or close the game | 200 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/players | any known account | Join or rejoin a game | 201 new seat, 200 rejoin (400, 401, 404, 409) |
| GET | /api/v1/sessions/{code}/players | any known account | List players and scores | 200 (400, 401, 404) |
| GET | /api/v1/sessions/{code}/question | game host or active seated player | Read the current question and public choices | 200 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/answers | active seated player | Record one answer and resolve coins or Stealth | 201 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/rewards | active seated player | Claim one of three offered equipment choices | 201 (400, 401, 403, 404, 409) |
| GET | /api/v1/sessions/{code}/inventory | seated player | Read held items and their slots | 200 (400, 401, 403, 404) |
| POST | /api/v1/sessions/{code}/inventory/sell | active seated player | Sell a held item or an option from a pending reward | 200 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/inventory/swap | active seated player | Sell a held item and replace it with a pending reward | 200 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/inventory/{slot}/use | active seated player | Apply or arm a held item | 200 (400, 401, 403, 404, 409) |
| GET | /api/v1/sessions/{code}/market | active seated player | List Black Market items and stock during a milestone | 200 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/market/purchases | active seated player | Purchase one item from a listing | 201 (400, 401, 403, 404, 409) |
| POST | /api/v1/sessions/{code}/attacks | active seated player | Resolve an armed item against a rival | 200 (400, 401, 403, 404, 409) |
| GET | /api/v1/sessions/{code}/players/me | seated player | Read coins, Stealth, vault and status | 200 (400, 401, 403, 404) |
| PATCH | /api/v1/sessions/{code}/players/me | active seated player | Escalate or escape | 200 (400, 401, 403, 404, 409) |
| GET | /api/v1/sessions/{code}/results | game host or seated player | Read final rankings after the game ends | 200 (400, 401, 403, 404, 409) |
| GET | /api/v1/sessions/{code}/leaderboard | any known account | List ranked scores, default limit 10 | 200 (400, 401, 404) |

Join 409 codes: SESSION_NOT_JOINABLE, SESSION_ENDED, SESSION_FULL, NICKNAME_TAKEN, ALREADY_IN_GAME.

## Demo accounts

The seed data creates these accounts. All of them share the demo password `DemoPass#2026` (set by the `demo-passwords` seeder). Never use a real password here.

| school_id | username | role | Notes |
|---|---|---|---|
| 2099-0001 | lib.bulan | HOST | Demo librarian / host |
| 2099-0002 | jun.demo | PLAYER | |
| 2099-0003 | mia.demo | PLAYER | |
| 2099-0004 | bookworm.demo | PLAYER | |
| 2099-0005 | bert.demo | PLAYER | |
| 2099-0006 | idle.demo | PLAYER | Never joined a game |
| 2099-0007 | host2.demo | HOST | Second host |
| 2099-0008 | admin.demo | ADMIN | Bootstrapped admin account |

## What "completed" means in my game

A game is finished when the host ends it. Escaping banks the player's held coins.
When the host closes the game, active players automatically escape and bank their coins.
A busted player keeps a final score of zero and has no final rank.
The Hub counts escaped players as completed. Ties share a rank.

## Gameplay scoring and vaults

The host starts with `{"status":"playing"}`, advances with `{"current_position":2}`
(then 3, and so on), and closes with `{"status":"ended"}`. The answer timer starts on
the server when the host opens each question. Public choices are returned as
`{ "index": 0, "text": "Easy" }`. Send the question's `id` as `question_id` and
the option's `index` as `choice_id`. The existing `choice_index` field is also accepted.

Players start in Easy with 0 coins and 100 Stealth. Correct answers award
100, 150, or 200 coins in Easy, Normal, or Hard. Wrong answers deduct
10, 20, or 35 Stealth respectively. A player is busted at zero Stealth.
Late answers return `409 QUESTION_TIME_EXPIRED` without changing progress.
The database enforces one answer per player per question.

After answering the current question and before the host advances, an active
player can send `{"action":"escape"}` to lock in their coins, or
`{"action":"escalate"}` if they have answered at least three questions in the
current vault. Escalation moves the player up one tier and resets their
per-tier count. Staying in the same vault requires no request.

A correct answer returns a `reward_offer` containing three distinct equipment
choices. Equipment priced at 150 coins or more is weighted by the current
vault's loot rate. The player can also retrieve a pending offer in their
personal progress response. Claim a choice by sending its `option_index` (1–3)
and the offer's `offer_id` to the rewards endpoint. The offer must be resolved
before answering again, escalating, or escaping.

Beneficial items apply immediately. Other items take one of three inventory
slots, with at most two Defense items. If an offered item cannot fit, the offer
stays pending.

### Inventory, the Black Market, and attacks

- Sell a held item with `{"slot":2}`, or sell a pending option with its
  `offer_id` and `option_index`. To swap, send all three fields to the swap
  route. A swap banks the old item's sell value and places the new item in that slot.
- Use a held item through its slot. A pending Buff or Anti-Debuff Potion can
  also be used directly by adding `"use_now":true` when claiming it. Double Take
  boosts the next three correct answers. If multiple buffs are active, the
  strongest multiplier applies and each active buff uses one charge per correct answer.
  Anti-Debuff removes active curses and is kept when there is nothing to remove.
- The Black Market opens for each player after every fifth submitted answer
  and closes after their next answer. Stock is shared across the session.
  Send `{"listing_id":123}` to purchase an item. Beneficial purchases apply
  immediately and other purchases require a suitable free slot.
- Using Pickpocket arms it. Send `{"target_player_id":123}` within ten seconds.
  An active matching shield spends one charge to block it. With no matching
  shield, Reversal reflects the loss to the sender and is consumed.
  A hit deducts 15% of the affected player's coins, rounded down.
  The Sabotage item is consumed on resolution or forfeited when the server
  next processes it after the deadline.

## Tables

1. users
2. vault_tiers
3. question_sets
4. questions
5. question_choices
6. sessions
7. players
8. answers
9. reward_offers
10. equipment
11. reward_offer_options
12. beneficial_items
13. defense_items
14. buff_items
15. sabotage_items
16. special_items
17. inventory_items
18. status_effects
19. shop_listings

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run check | Runs the same automatic check that GitHub runs after every push |
## Run the tests

Use Node.js 22 or newer and a running local PostgreSQL server. The Jest setup
creates and rebuilds the database named by appending `_test` to `DB_NAME`.
Configure your local `DB_*` values in `.env` and use a PostgreSQL account that can
create databases. Clear `DATABASE_URL` before running Jest. Keep Render and
rehearsal credentials in a separate terminal.

Run the commands separately.

```sh
npm test
npm run test:coverage
```

In Windows PowerShell use `npm.cmd test` and `npm.cmd run test:coverage`.
The second command prints coverage and writes the HTML report to
`coverage/index.html`. Test fixtures include the seeded demo accounts, and the
HTTP suites exercise the real Express API with Supertest.
