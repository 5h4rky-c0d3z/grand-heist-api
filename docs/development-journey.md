# Development journey: Grand Heist API

Student: Jorge Kristoffer C. Bono · Section: 3-2 · Group: Group 8 - Grand Heist

One entry per milestone, written the week you did it. Newest at the bottom.

## Setup · Weeks 12-18 kit install
- Dates worked: Nov 30, 2026 · Time spent: ~1 hour
- Goal: Install the Weeks 12-18 kit, add auth/security dependencies and secrets, and prepare the repo for M1.
- What I built: kit files copied (current-user, app-error, user model, upload-cover, docs, tests, render.yaml, scripts), bcryptjs/jsonwebtoken/multer/cors/helmet/swagger-ui-express/yaml/sequelize-cli installed, jest/supertest as devDependencies, JWT_SECRET/CORS_ORIGINS added to .env/.env.example/env.js, .gitignore updated, journey doc created.
- Evidence: commit on feature/auth (to be linked after push)
- Problem I hit: none yet
- How I solved it: n/a
- Decision I made and why: kept the repo's session statuses (waiting/playing/ended) and will treat M3's RUNNING as playing; roles uppercase PLAYER/HOST/ADMIN via a new migration.
- Changes to my design set: none
- What I would explain to a classmate: the kit replaces shared middleware/error/model files; never commit .env or real secrets.
- AI tools: OpenCode was used to read the instructions, compare kit vs repo files, and apply the Setup edits.

## M1 · Accounts, passwords and tokens
- Dates worked: Dec 1, 2026 · Time spent: ~2 hours
- Goal: Build authentication layer with register, login, me, and admin user management.
- What I built: auth migrations (password_hash nullable, uppercase PLAYER/HOST/ADMIN roles, created_at column), demo-passwords and demo-admin seeders, auth.validator/service/controller/routes, user.service/controller/routes, constraint-map entries (SCHOOL_ID_TAKEN, EMAIL_TAKEN, USERNAME_TAKEN), mounted /auth and /users after currentUser, requireUser('HOST') on question-set/session routes.
- Evidence: feature/auth branch commits 99330bd, a51183a, 7438fa6; PR to be opened on GitHub
- Problem I hit: kit's current-user.js and app-error.js were not installed during Setup; Week 11 User model timestamps:false conflicted with kit model timestamps:true; username column is NOT NULL in Week 11 migration but kit model dropped it.
- How I solved it: manually copied kit current-user.js and app-error.js; added created_at migration; added username field to registration validator/service/controller.
- Decision I made and why: uppercase role values PLAYER/HOST/ADMIN via a new migration (cannot edit merged migration); demo-passwords sets hash on all accounts since Week 11 seeds use FAKE_HASH placeholder not null.
- Changes to my design set: none
- What I would explain to a classmate: guards run before validation so strangers get 401 not 400 on admin routes; constraint map translates DB unique violations into specific 409 codes instead of generic 500.

## M2 · The question bank
- Dates worked: Dec 1, 2026 · Time spent: ~2 hours
- Goal: Build question bank with paging, allow-listed sort, search, nested questions in transactions, and cover upload.
- What I built: Question and QuestionChoice models and associations, repositories with paging/sort/search, questions service with transaction-based create/update/delete, controllers with { data, meta } envelope, question-set list rules (page/limit/sort/q), nested routes /question-sets/:id/questions, cover upload middleware, picture column migration, /uploads static serving.
- Evidence: feature/question-bank branch commits bc97fa5, 0d6919a; PR to be opened on GitHub
- Problem I hit: Sequelize findAndCountAll failed with "Invalid value { limit: 10, offset: 0 }" when limit/offset were undefined; transaction variable named t but referenced as transaction.
- How I solved it: parseInt limit/offset with undefined fallback; changed { transaction } to { transaction: t } in questions service.
- Decision I made and why: choices accepted as array of strings (simpler for clients) and mapped to DB rows with server-assigned indices; correct_index validated 0-3 with exactly-one-correct-choice check at service level.
- Changes to my design set: none
- What I would explain to a classmate: transactions make question+choices creation atomic (no orphan questions); allow-listed sort prevents SQL injection by restricting ORDER BY to known columns.

## M3 · Gameplay

- Dates worked: Dec 1, 2026 · Time spent: ~3 hours
- Goal: Finish and verify a two-player Grand Heist game from session start through Hub results.
- What I verified: The current-question endpoint returns choice text and indexes. The server times and scores answers, rejects a second answer with 409, and reports completed games through /results.
- Evidence: Gameplay commit `f391809`, Postman commit `aef7af3`, and https://github.com/5h4rky-c0d3z/grand-heist-api/pull/4.
- Problem and fix: The current-question response returned empty choice objects. The response now maps the choice fields once, and the Newman run verified the output.
- Design decision: The answer and score update use one transaction so both changes succeed together. A player who answers every question counts as completed when the host closes the game.
- Design changes: Added `current_position` and `question_started_at` to sessions. Added current_position and question_started_at to sessions. Added the current-question, answer submission, and leaderboard routes.
- Verification: The local Week 13 checker passed 39 checks with zero failures. Newman passed 88 requests and 106 assertions. The checker reported a finished game with two completed players.
- AI tools: - I used OpenCode to draft and troubleshoot the initial gameplay implementation. I used ChatGPT to finish the Week 13 replacement files and consolidate the Postman collection. I applied the files and ran Newman and the Week 13 checker on my Windows PC myself.

## M4 · Automated tests and server preparation

### Part A · Server preparation

- Dates worked: December 3, 2026 · Time spent: ~2
- Goal: Verify that Grand Heist starts in production mode on an empty local PostgreSQL database.
- Verification: The migrations ran, `/health` returned `200 OK` with `"database":"up"`, and the temporary admin logged in with `200 OK` and role `ADMIN`. The allowed origin received `Access-Control-Allow-Origin`; the unlisted origin did not.
- Problem and fix: The first startup stopped after migrations because the temporary admin password was too short. I entered a longer password and reran startup. Sequelize skipped the completed migrations, and the admin was created.
- Design decision: I used a separate rehearsal database to verify production startup without changing my usual development data.
- Design changes: Added support for `DATABASE_URL`, optional database SSL, and first-admin creation during production startup.
- Evidence: Helmet and CORS `1d84dff`, database configuration `48533a0`, Render startup `57d7fea`. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/5
- AI tools: I used ChatGPT to prepare the Part A files and guide the Windows rehearsal. I ran the startup, login, health, and CORS checks locally.

### Part B · Automated testing

- Goal: Verify the current API with Jest unit tests and Supertest HTTP tests.
- Verification: On Windows, 28 tests passed across 8 suites. Line coverage was 86.97%. The local Week 14 checker passed 45 checks with zero failures, including K (Tests) and L (CORS).
- Design decision: Jest creates and rebuilds a separate database ending in `_test` so the tests have repeatable data and leave my development database intact.
- Comparison with the original design: These tests verify the current timed-points implementation. My Sprint 1 design specifies vault-based coins, Stealth loss, and Escape. The gameplay correction will be tracked separately, with tests updated to match the restored rules.
- Evidence: Test setup `5532ff8` and test suites `59134a2`. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/6
- AI tools: I used ChatGPT to prepare the test files and guide the verification. I ran Jest, coverage, and the course checker locally.

### Gameplay correction · Grand Heist core rules

- Reason: Comparing the Week 13 API with our Sprint 1 design showed that timed quiz points had replaced vault-based coins, Stealth, and Escape.
- Changes: Correct answers now award coins based on the vault. Wrong answers deduct Stealth, and reaching zero marks a player busted. The server still enforces the answer deadline.
- Routes: Updated E10 (submit an answer) and added E11–E13 (escalate or escape, personal progress, and session results). When the host closes the game, active players bank their coins.
- Verification: On Windows, 33 tests passed across 8 suites with 87.73% line coverage. The course checker passed 45 checks with zero failures. Postman passed 92 requests and 110 assertions, and the Hub reported two completed players.
- Pending: Live reward offers and claiming, inventory actions, the Black Market, and attacks.
- Evidence: Gameplay commit `3c0ff39`. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/7
- AI tools: I used ChatGPT to compare the design with the API and prepare the gameplay fix and tests. I applied the changes and ran the verification on my Windows PC.

### Live equipment rewards

- Changes: A correct answer now offers three distinct equipment choices. Beneficial items apply immediately. Other items go into inventory if there is room.
- Design decision: A player can sell an option from a pending offer if it cannot fit in their inventory. This resolves the offer so they can keep playing.
- Verification: On Windows, 37 tests passed across 9 suites with 88.33% line coverage. The course checker passed 45 checks with zero failures. Postman passed 94 requests and 112 assertions.
- Evidence: Rewards commit `209ae0a`. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/8
- AI tools: I used ChatGPT to prepare the reward flow and tests. I applied the files and ran the verification on my Windows PC.

### Inventory, Black Market, and sabotage

- Changes: Players can view, sell, swap, or use equipment in their three-slot inventory. The Black Market opens after every fifth answer and shares stock across the session. Pickpocket gives the player ten seconds to choose a rival, and shields and Reversal affect the outcome.
- Design decision: If a purchase cannot fit in inventory, the API leaves both the player's coins and the market stock unchanged.
- Verification: On Windows, 40 tests passed across 10 suites with 89.1% line coverage. The course checker passed 45 checks with zero failures. Postman passed 96 requests and 114 assertions.
- Evidence: Gameplay commit `354e633`. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/9
- AI tools: I used ChatGPT to prepare the gameplay changes and tests. I applied the changes and ran the verification on my Windows PC.

## M5 · API documentation and deployment

### Part A — API documentation

- Published 39 OpenAPI operations and enabled Swagger UI. Added full question-deck import and export.
- Verified locally in Swagger that `/health` returned 200 with the database up. `POST /auth/login` returned 200, and `GET /auth/me` returned 200 with a host token and 401 without it. Importing the “First vault” deck returned 201, and exporting it with `?format=hub` returned 200.
- Verification results were 44 Jest tests passed, 90.21% line coverage, and 114 Newman assertions passed across 96 requests. The Week 15 checker passed 48 checks. Check N is pending the live deployment URL in Part B.
- Used AI to help prepare the implementation and tests. Applied the changes and ran the local checks and Swagger requests myself.
- Evidence commits are `cf2b71a` for question-deck import/export and `ab97073` for OpenAPI and Swagger UI.
- Pull request for API documentation and question-deck import/export. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/10

### Part B — Deployment to Render

- Deployed `main` at `b4c6bfb` to Render on December 3, 2026. The live health check reported the database up. I verified admin login, host promotion, and a live game with two players.
- Postman verified the Hub results for session `971707`. Runner One finished first with 100 points and Runner Two finished second with 0 points. Both were marked completed.
- The Week 15 checker passed all 51 checks, including Swagger and OpenAPI (M) and all three live API checks (N).
- Pull request for the Render deployment documentation. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/11

## M6 · The SE1 portfolio and the release
- Generated the data dictionary from the local PostgreSQL schema and the API reference from OpenAPI. The dictionary covers 19 tables and the API reference covers 39 operations.
- Completed the technical specification, user guide, and SE2 handoff. Added six diagrams of the implemented API and database in commit `76dc7a3`.
- Used AI to help draft the portfolio documents and diagrams. Generated the reference files and applied the changes on my Windows machine.
- The Week 16 checker passed all 55 checks (A–O), including all four portfolio checks.
- Pull request for the SE1 portfolio. https://github.com/5h4rky-c0d3z/grand-heist-api/pull/12

## M7 · The Test Report
