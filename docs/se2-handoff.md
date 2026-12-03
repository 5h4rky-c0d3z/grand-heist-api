# Grand Heist SE2 frontend handoff

This document maps the SE2 frontend to the Grand Heist API v1.0.0. The SE1 delivery includes a working backend, PostgreSQL schema, Swagger UI, and a deployed API. The screens below are the proposed frontend for SE2.

## Connection

| Item | Value |
|---|---|
| Production API | [Grand Heist live API](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1) |
| Local API | `http://localhost:3001/api/v1` |
| Contract | Hub Contract v1.3 for the Hub endpoints. Use the [OpenAPI source](../src/docs/openapi.yaml), [generated API reference](api-reference.md), or [live Swagger UI](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/docs/) for request and response fields. |
| CORS | The API currently allows the local frontend origin `http://localhost:5173`. For deployment, add the frontend's exact origin, including scheme and any port, to the comma-separated `CORS_ORIGINS` in Render and deploy the change. An origin has no route path. |
| Login | Send `school_id` and `password` to `POST /auth/login`. Keep the returned token in frontend session state and attach it as `Authorization: Bearer <token>` on protected requests. Use `GET /auth/me` to load the current account and role. On an expired or invalid token, clear local auth state and return to sign-in. Treat 403 as a permissions or game-access error. |
| First request | Use `GET /health` to distinguish an API still waking up from a database problem. Keep a loading state and allow a retry. A healthy response has HTTP 200 and `"database":"up"`. |
| Hub access | The Library Game Hub supplies `X-Hub-Key` for `GET /results`. Keep that key on the Hub side. A host or seated player reads game results through `GET /sessions/{code}/results` with their bearer token. |

## Screens and the endpoints they use

All paths are relative to the API base. Use the server-issued session `code`, the question `id`, and the option's `index` returned by the API.

| Screen | Endpoints | Frontend behavior |
|---|---|---|
| Sign-in and registration | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Route the signed-in account to the appropriate player, host, or admin screen. Display field validation and sign-in errors near the form. |
| Join and waiting room | `POST /sessions/{code}/players`, `GET /sessions/{code}`, `GET /sessions/{code}/players` | Accept the join code and nickname. Restore the same seat when the same account rejoins. Wait for the host to start. |
| Live question and player status | `GET /sessions/{code}/question`, `POST /sessions/{code}/answers`, `GET /sessions/{code}/players/me` | Render the public choices and submit `question_id` and `choice_index`. Use the server response for coins, Stealth, and any reward offer. Disable submission while the request is in progress. If the server reports a duplicate or expired answer, refresh state and show the outcome. |
| Vault progress, escape, and rewards | `GET /sessions/{code}/players/me`, `PATCH /sessions/{code}/players/me`, `POST /sessions/{code}/rewards` | Show the current vault, progress, coins, and Stealth. Offer `escalate` or `escape` between the player's answer and the host's next question. Show the three choices from a pending reward and handle the server's inventory and eligibility responses. |
| Inventory and sabotage | `GET /sessions/{code}/inventory`, `POST /sessions/{code}/inventory/sell`, `POST /sessions/{code}/inventory/swap`, `POST /sessions/{code}/inventory/{slot}/use`, `POST /sessions/{code}/attacks` | Show three slots and the allowed actions. A targeted sabotage attempt needs an armed item and a rival's `target_player_id`. Refresh affected game state after a response. |
| Black Market | `GET /sessions/{code}/market`, `POST /sessions/{code}/market/purchases` | Open the shop after every fifth submitted answer. Handle `MARKET_CLOSED`, sold-out items, and insufficient coins. Refresh the market and player balance after a purchase. |
| Host question bank | `GET /question-sets`, `POST /question-sets`, `GET /question-sets/{id}`, `PATCH /question-sets/{id}`, `DELETE /question-sets/{id}`, `GET /question-sets/{id}/questions`, `POST /question-sets/{id}/questions`, `PATCH /question-sets/{id}/questions/{questionId}`, `DELETE /question-sets/{id}/questions/{questionId}`, `PUT /question-sets/{id}/cover` | List owned decks, edit draft questions, and import a deck through the create request. Export through the set detail with `?format=hub`. Send an optional cover as multipart field `cover`. A deck used by a game is frozen. |
| Host session control | `POST /sessions`, `GET /sessions/{code}`, `GET /sessions/{code}/players`, `PATCH /sessions/{code}` | Show the generated join code in the lobby. Start, advance one question at a time, or end the game. |
| Leaderboard and final results | `GET /sessions/{code}/leaderboard`, `GET /sessions/{code}/results` | Use the leaderboard during play and final results after the host ends the game. Use server-provided ranks, including ties and unranked busted players. |
| Admin account management | `GET /users`, `PATCH /users/{id}/role` | List accounts and assign roles to other users. Use the numeric account `user_id` for changes. |

## Known limits and the SE2 backlog

- The API uses HTTP request and response. Lobby and question screens need polling or manual refresh. Stop polling when the session ends or the screen closes.
- The server enforces the deadline. The current-question response includes `time_limit_sec`. It lacks an absolute deadline or remaining time, so an exact synchronized countdown requires an API addition. Treat any interim countdown as an estimate and handle `QUESTION_TIME_EXPIRED`.
- Live bearer tokens expire after one hour, so the frontend needs to support signing in again. Rejoining with the same account restores the seat, including after a page reload.
- The free Render service can take time to wake up. Free PostgreSQL expires after 30 days, and uploaded deck covers are stored on the web service's temporary filesystem. Preserve the data needed for demonstrations and show a fallback when a cover is missing. [Render free-plan limits](https://render.com/docs/free)

### Prioritized backlog

1. **P0 · Play one complete game in the browser.** Build login, the host's deck and session flow, a two-player lobby, question and answer screens, and the final results view. Validate the flow on separate devices.
2. **P0 · Make the question flow resilient.** Add status polling, loading and retry states, expired-session recovery, and clear feedback for duplicate or late answers. Verify that reconnecting restores the same seat.
3. **P1 · Add vault and equipment screens.** Show Stealth and coins, allow escalation and escape, and support the reward choices, three-slot inventory, shop, and sabotage actions.
4. **P1 · Provide an accurate countdown.** Add a server deadline to the current-question response, update OpenAPI and tests, and render the countdown from that deadline.
5. **P2 · Finish management and deployment.** Complete deck import and export, cover upload, and role management. Set the deployed frontend origin in Render, choose durable cover storage, and confirm the database remains available for validation.
