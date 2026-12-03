# API reference: Grand Heist API 1.0.0

Generated from `src/docs/openapi.yaml` by `npm run docs:api`. Base URL: `/api/v1`. Try every endpoint in Swagger UI at `/api/v1/docs/`.

Every error answers `{ "error": { "code": "...", "message": "..." } }`. "Login" means the header `Authorization: Bearer <token>`.

## Hub

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/health` | Check API and database health | nothing | 200, 503 |
| GET | `/game-info` | Read Grand Heist game metadata | nothing | 200 |
| GET | `/results` | Read completed games for the Library Game Hub | X-Hub-Key | 200, 400, 401, 500 |

## Documentation

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/openapi.json` | Download the OpenAPI document | nothing | 200 |
| GET | `/docs/` | Open Swagger UI | nothing | 200 |

## Accounts

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/auth/register` | Register a player account | nothing | 201, 400, 401, 409, 500 |
| POST | `/auth/login` | Log in and get a JWT | nothing | 200, 400, 401, 500 |
| GET | `/auth/me` | Read the signed-in account | login | 200, 401, 500 |

## Admin

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/users` | List accounts as an admin | login | 200, 401, 403, 500 |
| PATCH | `/users/{id}/role` | Change another account’s role | login | 200, 400, 401, 403, 404, 409, 500 |

## Question bank

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets` | Browse your question sets | login | 200, 400, 401, 403, 500 |
| POST | `/question-sets` | Create a question set or import a JSON deck | login | 201, 400, 401, 403, 500 |
| GET | `/question-sets/{id}` | Read a question set or export its deck | login | 200, 400, 401, 403, 404, 409, 500 |
| PATCH | `/question-sets/{id}` | Rename an unused question set | login | 200, 400, 401, 403, 404, 409, 500 |
| DELETE | `/question-sets/{id}` | Delete an unused question set | login | 204, 400, 401, 403, 404, 409, 500 |
| GET | `/question-sets/{id}/questions` | List a set’s questions and correct answer indexes | login | 200, 400, 401, 403, 404, 500 |
| POST | `/question-sets/{id}/questions` | Add a question and its choices | login | 201, 400, 401, 403, 404, 409, 500 |
| PATCH | `/question-sets/{id}/questions/{questionId}` | Edit an existing question | login | 200, 400, 401, 403, 404, 409, 500 |
| DELETE | `/question-sets/{id}/questions/{questionId}` | Remove an existing question | login | 204, 400, 401, 403, 404, 409, 500 |
| PUT | `/question-sets/{id}/cover` | Upload a cover image | login | 200, 400, 401, 403, 404, 409, 413, 500 |

## Sessions

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/sessions` | Create a waiting game | login | 201, 400, 401, 403, 404, 500 |
| GET | `/sessions/{code}` | Read a game’s current state | login | 200, 400, 401, 404, 500 |
| PATCH | `/sessions/{code}` | Start, advance, or close a game | login | 200, 400, 401, 403, 404, 409, 500 |
| GET | `/sessions/{code}/players` | List players in the session | login | 200, 400, 401, 404, 500 |
| POST | `/sessions/{code}/players` | Join or rejoin using your account | login | 200, 201, 400, 401, 404, 409, 500 |
| GET | `/sessions/{code}/results` | Read final results for one finished game | login | 200, 400, 401, 403, 404, 409, 500 |

## Gameplay

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/sessions/{code}/question` | Read the current question and its choices | login | 200, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/answers` | Submit one answer before the server deadline | login | 201, 400, 401, 403, 404, 409, 500, 503 |
| GET | `/sessions/{code}/players/me` | Read your coins, vault, Stealth, and pending offer | login | 200, 400, 401, 403, 404, 500 |
| PATCH | `/sessions/{code}/players/me` | Escalate the vault or escape with banked coins | login | 200, 400, 401, 403, 404, 409, 500 |
| GET | `/sessions/{code}/leaderboard` | Read the ranked leaderboard | login | 200, 400, 401, 404, 500 |

## Equipment

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/sessions/{code}/rewards` | Claim one pending reward option | login | 201, 400, 401, 403, 404, 409, 500 |
| GET | `/sessions/{code}/inventory` | List your held items and their slots | login | 200, 400, 401, 403, 404, 500 |
| POST | `/sessions/{code}/inventory/sell` | Sell a held item or a pending reward option | login | 200, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/inventory/swap` | Swap a held item for a pending reward | login | 200, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/inventory/{slot}/use` | Use or arm an item in an inventory slot | login | 200, 400, 401, 403, 404, 409, 500 |
| GET | `/sessions/{code}/market` | List the open Black Market and its stock | login | 200, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/market/purchases` | Buy one Black Market listing | login | 201, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/attacks` | Resolve an armed item against a rival | login | 200, 400, 401, 403, 404, 409, 500 |

