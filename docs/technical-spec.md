# Grand Heist API technical specification

Version **1.0.0** · CS 313 Software Engineering 1 · Jorge Kristoffer C. Bono (`5h4rky-c0d3z`), BSCS 3-2 · Group 8

## 1. Purpose and scope

Grand Heist is a push-your-luck trivia game for the SorSU Bulan Campus library. A host prepares a question deck, creates a game, and opens each question. Registered players join with a six-digit code. They earn coins on correct answers and lose Stealth on incorrect answers. Higher vaults increase both rewards and penalties. A player can escape and bank their coins or keep playing. The host's end action banks the coins of players who are still active. Escaped players count as completed. Busted players have a final score of zero and receive no rank. Ties share a rank.

SE1 delivers the Express API, PostgreSQL schema, automated tests, OpenAPI and Swagger UI, and a deployed backend. The Library Game Hub reads game metadata and finished-game results through the Hub contract. SE2 will add the player and host browser interfaces on top of the API.

## 2. Architecture

![Grand Heist API architecture](diagrams/architecture.png)

Express applies security headers, the CORS policy, and JSON parsing before passing API requests to the routers under `/api/v1`. For example, an answer request passes through the account and role middleware and the route's validation. The controller forwards the validated question and choice to the service. The service checks the seat, current question, and server deadline, then uses repositories within a transaction to record the answer, update player progress, and create any reward offer. The controller returns the result as JSON. Failures pass to the shared error handler.

| Layer | Folder | Responsibility | Responsibility assigned elsewhere |
|---|---|---|---|
| Routes | `src/routes` | Map methods and paths to authentication, validation, and controllers. | Gameplay decisions and database writes belong to the service and repository layers. |
| Validators | `src/validators` | Check and normalize fields in the path, query, and request body. | Ownership and other rules that depend on stored state belong to services. |
| Controllers | `src/controllers` | Read validated input and translate service outcomes into HTTP responses. | Services decide game state and repositories execute database queries. |
| Services | `src/services` | Apply domain rules, check ownership and game state, and coordinate transactions. | Controllers format HTTP responses. |
| Repositories | `src/repositories` | Read and update stored records, using transaction and locking options where needed. | Services decide when a game action is allowed. |
| Models | `src/models` | Map Sequelize models and associations to the PostgreSQL schema. | Route access and gameplay decisions live above the model layer. |

## 3. Data

The PostgreSQL schema has **19 application tables**. Accounts, decks, sessions, seats, answers, and the equipment subsystem are described in the [data dictionary](data-dictionary.md). A seat is a player's account within one session, so balances, inventory, effects, and final scores are scoped to that game.

![Grand Heist database relationships](diagrams/erd.png)

PostgreSQL enforces unique school IDs, email addresses, and usernames. Composite unique constraints enforce one seat per account per session, distinct nicknames within a session, and one answer per seat per question. Foreign keys connect sessions to question sets, seats to accounts and sessions, and answers to questions and choices. The composite foreign key on an answer's question and choice prevents a choice from another question being recorded. Check constraints enforce rules such as valid inventory slots and nonnegative coins and item charges.

The error handler translates named database constraints using [the constraint map](../src/errors/constraint-map.js).

| Constraint | HTTP and error code |
|---|---|
| `sessions_set_id_fkey` | 409 `QUESTION_SET_IN_USE` |
| `uq_player_nickname` | 409 `NICKNAME_TAKEN` |
| `uq_one_seat` | 409 `ALREADY_JOINED` |
| `users_school_id_key` | 409 `SCHOOL_ID_TAKEN` |
| `users_email_key` | 409 `EMAIL_TAKEN` |
| `users_username_key` | 409 `USERNAME_TAKEN` |
| `uq_one_answer_per_question` | 409 `ANSWER_ALREADY_RECORDED` |

For recognized database constraint errors outside that map, the shared handler returns 409 `CONFLICT`. Services also return specific errors for game-state conflicts they can detect before writing.

## 4. Security

| Concern | Implementation |
|---|---|
| Passwords | Passwords are stored as bcrypt hashes. Account responses exclude the hash. Unknown school IDs and incorrect passwords produce the same 401 login response. |
| Login and tokens | Login issues a signed HS256 bearer token. The live configuration sets an expiry of one hour. Protected requests verify the signature and load the current account and role from the database. |
| Roles | Registration creates a PLAYER. An ADMIN can manage other accounts' roles. A HOST manages owned decks and sessions. Gameplay actions check the caller's seat and its status. |
| Request validation | Route validators check request fields. Cover uploads accept one PNG or JPEG of up to 1 MiB and use a server-generated filename. Errors use a consistent JSON envelope. |
| Gameplay trust boundary | Clients submit a choice or action. The server owns the join code, active question, deadline, answer key, coins, Stealth, rewards, and ranking. The active-question response exposes choices while withholding the correct index. |
| Browser access | CORS uses the allow-list in `CORS_ORIGINS`. Helmet configures security headers. |
| Hub access | `GET /health` and `GET /game-info` are public. The Hub supplies a separate `X-Hub-Key` for `GET /results`. Render stores deployment secrets as environment variables. |

## 5. Quality

The verified Week 15 run passed **44 Jest tests** across **11 suites** covering mocked unit behavior and HTTP integration through Supertest, with **90.21% line coverage**. Newman passed **114 assertions across 96 requests** against a fresh local database. The same local milestone run passed all **51 course checks**, including the OpenAPI, Swagger, and live API checks. The OpenAPI spec documents **39 operations**.

The live smoke test exercised admin login, host promotion, deck and session creation, two player joins, answer scoring and Stealth loss, a reward claim, and a host-ended game. Postman then retrieved session `971707` through the Hub endpoint. Both players were completed. Runner One placed first with 100 points and Runner Two placed second with 0.

Use `npm test`, `npm run test:coverage`, and `npm run check` for local verification. Point the checker at a disposable PostgreSQL database because it rebuilds that database.

## 6. Deployment

The [Render Blueprint](../render.yaml) provisions a Node web service and PostgreSQL database in Singapore. The build runs `npm ci`. The service starts with `npm run start:render`, which applies migrations, bootstraps the gameplay reference data and configured admin, and then starts the API. The health check uses `/api/v1/health` to confirm the API can reach the database.

- [Live API base URL](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1)
- [Live health endpoint](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/health)
- [Live Swagger UI](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/docs/)

On the free plan, the web service can sleep after 15 minutes of inactivity, so the first request can be slow. The free PostgreSQL database expires after 30 days. Uploaded covers use the service's local filesystem and can be lost when Render restarts, redeploys, or spins down the web service. [Render free-plan limits](https://render.com/docs/free)

## 7. Decisions and their reasons

| Decision | Reason | Cost accepted |
|---|---|---|
| Keep question timing and answer scoring on the server. | All players use the same opening time, and the server enforces the vault rules consistently. | A slow network may delay an otherwise timely choice past the server deadline. |
| Rank players by banked coins and use Stealth as the survival condition. | Players can choose between taking another question at greater risk and protecting their current score. | The API and future UI must track live coins, Stealth, and final score separately. |
| Offer three distinct rewards after correct answers. | Players choose equipment that fits their situation, and higher vaults can weight more expensive items more heavily. | The service must persist pending offers and handle inventory capacity and retries. |
| Enforce seat and answer uniqueness in PostgreSQL and group related writes in transactions. | Duplicate or concurrent requests cannot create a second seat or award a second answer payout. | Transactions and constraints add migration work and require conflict handling. |
| Reload account roles on protected requests and use a separate Hub key for results. | A role change takes effect on the next protected request, and the Hub has a dedicated credential for its read operation. | Protected requests need an account lookup, and the deployment must manage both a signing secret and a Hub key. |
| Generate the API reference from the OpenAPI document. | Swagger and the Markdown reference share one description of the routes. | Route changes need matching OpenAPI changes and regeneration of the Markdown file. |
| Deploy the API and database from one Render Blueprint. | The repository records how to provision the same service and database together. | The free service can start slowly, the database has a time limit, and cover files need durable storage for a later deployment. |
