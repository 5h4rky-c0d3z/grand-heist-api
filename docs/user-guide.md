# Grand Heist API user guide

Use [live Swagger UI](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1/docs/) or send the requests from Postman. All paths on this page are relative to [the live API base URL](https://grand-heist-5h4rky-c0d3z.onrender.com/api/v1). In Swagger, expand the operation, select **Try it out**, fill in the fields, and select **Execute**. Check the status under **Server response**.

For a protected request, sign in through `POST /auth/login` with your school ID and password. Copy the returned `token` into Swagger's **Authorize → bearerAuth** field. In Postman, choose **Bearer Token** and paste the token. A protected request uses `Authorization: Bearer <token>`. Use `GET /auth/me` to confirm which account and role you are testing. Keep passwords, tokens, and the Hub key out of screenshots and shared requests.

## Players

1. **Register.** Send `POST /auth/register` with `school_id`, `full_name`, `email`, and `password`. A school ID uses four digits, a hyphen, and four digits. Use a password with at least eight characters, a letter, and a number. The optional `username` is generated when omitted. Expect **201** with role `PLAYER`. If you get `SCHOOL_ID_TAKEN`, sign in with the existing account. Use an available email or username for `EMAIL_TAKEN` or `USERNAME_TAKEN`.
2. **Sign in.** Send `POST /auth/login` and use the token in **Authorize**. Expect **200**. `INVALID_CREDENTIALS` means you should check the school ID and password.
3. **Join before the host starts.** Use the host's six-digit code in `POST /sessions/{code}/players` and send a nickname such as `{"nickname":"Runner One"}`. A new seat returns **201**. Joining again with the same account returns **200** and the existing seat. Use a different nickname if you get `NICKNAME_TAKEN`. A new player needs a waiting session. `SESSION_NOT_JOINABLE` means the host already started it.
4. **Read and answer the current question.** Send `GET /sessions/{code}/question` and note the question's `id` and your choice's `index`. Send `POST /sessions/{code}/answers` with those values, for example `{"question_id":1,"choice_index":0}`. Expect **201**. A late submission returns `QUESTION_TIME_EXPIRED`. A second submission for the same question returns `ANSWER_ALREADY_RECORDED`.
5. **Read progress and choose what to do next.** Send `GET /sessions/{code}/players/me` to see coins, Stealth, vault, and any pending offer. Send `GET /sessions/{code}/leaderboard` for the rankings. After answering the current question, send `PATCH /sessions/{code}/players/me` with `{"action":"escape"}` to bank your coins or `{"action":"escalate"}` to move up a vault when eligible. If the API returns `REWARD_PENDING`, resolve the offer first. For `TIER_NOT_UNLOCKED`, answer more questions in your current vault.

Players start with **0 coins and 100 Stealth**. Before equipment bonuses, a correct answer earns **100**, **150**, or **200** coins in Easy, Normal, or Hard. An incorrect answer costs **10**, **20**, or **35** Stealth respectively. At zero Stealth, the player is busted. Escaping counts as completion. When the host ends a game, remaining active players escape automatically and bank their coins. Busted players have score zero and no final rank.

### Rewards, inventory, and the Black Market

| Task | Request | What to check |
|---|---|---|
| Claim one of the three reward choices after a correct answer | `POST /sessions/{code}/rewards` with `{"offer_id":1,"option_index":2}` using the actual offer ID and option index from the response. | **201**. Beneficial items apply immediately. Held items need a suitable free slot. `INVENTORY_FULL` leaves the offer pending. |
| Read or use a held item | `GET /sessions/{code}/inventory` or `POST /sessions/{code}/inventory/{slot}/use`. | **200**. Inventory slots are 1 to 3. `ITEM_NOT_FOUND` means the slot is empty. |
| Sell a held item or a pending reward | `POST /sessions/{code}/inventory/sell` with `{"slot":2}` for a held item or `{"offer_id":1,"option_index":2}` for an offered item. | **200** with the updated coin balance. |
| Replace a held item with a pending reward | `POST /sessions/{code}/inventory/swap` with `slot`, `offer_id`, and `option_index`. | **200**. The old item's sell value is added to your coins. `ITEM_ARMED` means the held item must resolve first. |
| Shop after every fifth submitted answer | `GET /sessions/{code}/market`, then `POST /sessions/{code}/market/purchases` with the `listing_id`. | Purchase returns **201**. Check for `MARKET_CLOSED`, `OUT_OF_STOCK`, or `INSUFFICIENT_COINS` when a purchase fails. |
| Use a sabotage item in the game | Arm a held Pickpocket with the slot-use request, then send `POST /sessions/{code}/attacks` with the rival's `target_player_id` within ten seconds. | **200** reports a hit, block, or reflection. `TARGET_WINDOW_EXPIRED` means the targeting window elapsed. |

## Hosts

1. **Prepare a question deck.** Sign in with a `HOST` account. Send `POST /question-sets` with a title to create a draft, then add questions using `POST /question-sets/{id}/questions`. You can also send a title and 1 to 50 questions together to `POST /question-sets`. For a multiple-choice question, provide `question_text`, `question_type` as `MULTIPLE_CHOICE`, two to four strings in `choices`, and a zero-based `correct_index`. Include `time_limit_sec` to set the answer window. An invalid choice index or body returns **400**. Use `GET /question-sets/{id}?format=hub` to export a portable deck. An empty draft returns `SET_NOT_EXPORTABLE`.
2. **Create a waiting game.** Send `POST /sessions` with `{"set_id":1}`, using your deck's actual ID. Expect **201**. Share the returned six-digit `code` and confirm who joined with `GET /sessions/{code}/players`. `QUESTION_SET_NOT_FOUND` indicates an unknown deck ID. `FORBIDDEN` can indicate that another host owns it.
3. **Run the game.** Send `PATCH /sessions/{code}` with `{"status":"playing"}` to open question 1 and start its timer. Advance one question at a time with `{"current_position":2}`, then 3, and so on. Expect **200**. `NOT_NEXT_QUESTION` indicates a skipped or repeated position. `NO_MORE_QUESTIONS` indicates the deck was exhausted.
4. **Close and confirm rankings.** Send `PATCH /sessions/{code}` with `{"status":"ended"}`, then send `GET /sessions/{code}/results` to read final rankings. Both return **200** on success. `RESULTS_NOT_READY` means the session is still open.

## Admins

1. **Sign in with the configured admin account.** On a new Render database, the start script creates the initial admin from `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` when both are set. The admin uses `POST /auth/login` and should see role `ADMIN` in the response.
2. **Find the account.** Send `GET /users` with the admin bearer token and locate the account's numeric `user_id`. Expect **200**. A request with the wrong role returns `FORBIDDEN`.
3. **Assign a role.** Send `PATCH /users/{id}/role` with the numeric account ID and the appropriate role, for example `{"role":"HOST"}`. Expect **200** with the updated account. `USER_NOT_FOUND` indicates an unknown ID, and `CANNOT_CHANGE_OWN_ROLE` means the current admin tried to change their own role.

## The Library Game Hub

1. Send `GET /game-info` to identify the build. Use `GET /health` to check connectivity. A healthy response has status **200** and `"database":"up"`.
2. Send `GET /results` using `X-Hub-Key: <live Hub key>`. The response includes finished games, player scores and completion flags, ranks, and the podium. The 200 response can have an empty results list before any games finish. `HUB_KEY_REQUIRED` means the header was missing or the value did not match.
3. To fetch only games that ended after a checkpoint, use `GET /results?since=2026-12-03T08:00:00Z` with the appropriate timestamp. An invalid date returns **400** `VALIDATION_FAILED`.

## When something goes wrong

The API returns errors in an `error` object. Read `error.code` for the exact cause. Validation errors can also include field details.

| Response | What to do |
|---|---|
| **400** `VALIDATION_FAILED` or `INVALID_JSON` | Check the request body, path fields, and query values against the operation in Swagger. |
| **401** `AUTH_REQUIRED` or `INVALID_TOKEN` | Sign in again and enter the current token in **Authorize**. For the Hub, use the API-key field instead. |
| **403** `FORBIDDEN` or `NOT_SEATED` | Check the account and role with `GET /auth/me`. For player actions, confirm the same account joined this game. |
| **404** `SESSION_NOT_FOUND` | Recheck the six-digit session code and the base URL. |
| **409** `GAME_NOT_RUNNING` or `PLAYER_NOT_ACTIVE` | Check the session and player status. The host must start the game, and players who escaped or busted have finished playing. |
| **503** on `GET /health` | Check the database status and the application's deployment logs. |

See the [generated API reference](api-reference.md) for the complete endpoint and response list.
