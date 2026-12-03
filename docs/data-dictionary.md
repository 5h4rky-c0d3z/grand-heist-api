# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-03, with descriptions added for the Grand Heist implementation.

### `answers`

Stores answers submitted by players in a session. Each player can answer a given question once.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | integer | no | auto number | ; PK | Unique identifier for the submitted answer. |
| `player_id` | integer | no |  | ; FK REFERENCES players(player_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_one_answer_per_question) | Identifies the player's seat in the game session. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON UPDATE CASCADE ON DELETE RESTRICT; UNIQUE (uq_one_answer_per_question); FK FOREIGN KEY (question_id, choice_index) REFERENCES question_choices(question_id, choice_index) ON UPDATE CASCADE ON DELETE RESTRICT | Identifies the question that the player answered. |
| `choice_index` | smallint | no |  | ; FK FOREIGN KEY (question_id, choice_index) REFERENCES question_choices(question_id, choice_index) ON UPDATE CASCADE ON DELETE RESTRICT | Zero-based index of the choice selected for that question. |
| `is_correct` | boolean | no |  |  | Records whether the selected choice matched the correct answer. |
| `submitted_at` | timestamp with time zone | no | `CURRENT_TIMESTAMP` |  | Time when the API received the answer. |

### `beneficial_items`

Defines the immediate effects of equipment such as Coin Pouches, Stealth Tonics, and Loot Boxes.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no |  | ; PK; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the equipment entry that has this benefit. |
| `benefit_kind` | character varying(12) | no |  | ; CHECK (ck_beneficial_items_kind) | Selects the immediate effect, such as adding coins, restoring Stealth, or opening a Loot Box. |
| `amount` | integer | no |  | ; CHECK (ck_beneficial_items_amount) | Amount of the benefit. For a Loot Box, this is the upper bound on its coin payout. |

### `buff_items`

Defines equipment that applies a benefit across multiple questions.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no |  | ; PK; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the equipment entry that applies this buff. |
| `effect_type` | character varying(20) | no |  | ; CHECK (ck_buff_items_effect_type) | Identifies the type of effect, such as a coin multiplier. |
| `modifier` | numeric | no |  | ; CHECK (ck_buff_items_modifier) | Multiplier applied by the effect. |
| `duration_questions` | smallint | no |  | ; CHECK (ck_buff_items_duration) | Number of qualifying answers for which the buff applies. |

### `defense_items`

Defines equipment that can block an incoming sabotage effect.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no |  | ; PK; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the equipment entry that provides this defense. |
| `max_charges` | smallint | no | `1` | ; CHECK (ck_defense_items_max_charges) | Initial number of blocks available when the item is stored. |
| `blocks_kind` | character varying(12) | no |  | ; CHECK (ck_defense_items_blocks_kind) | Identifies the sabotage type that the defense can block. |

### `equipment`

Lists the equipment that can appear in rewards or the Black Market. Category-specific tables describe each item's effect.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no | auto number | PK;  | Unique identifier for the catalogue item. |
| `name` | character varying(40) | no |  | ; UNIQUE (uq_equipment_name) | Display name of the equipment. |
| `equipment_type` | character varying(12) | no |  | ; CHECK (ck_equipment_type) | Category that determines how the API handles the item. |
| `price` | integer | no |  | ; CHECK (ck_equipment_price) | Coin cost to buy the item from the Black Market. |
| `sell_value` | integer | no |  | ; CHECK (ck_equipment_sell_value) | Number of coins paid when the item or an eligible reward is sold. |

### `inventory_items`

Stores equipment held by players in their three inventory slots.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `item_id` | integer | no | auto number | ; PK | Unique identifier for this owned copy of an item. |
| `player_id` | integer | no |  | ; FK REFERENCES players(player_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_inventory_one_item_per_slot) | Identifies the player who holds the item. |
| `equipment_id` | integer | no |  | ; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE RESTRICT | Identifies the equipment type from the catalogue. |
| `slot_no` | smallint | no |  | ; UNIQUE (uq_inventory_one_item_per_slot); CHECK (ck_inventory_items_slot_no) | Inventory slot occupied by this item, from 1 to 3. |
| `acquired_at` | timestamp with time zone | no | `CURRENT_TIMESTAMP` |  | Time when the item was placed in inventory. |
| `armed_at` | timestamp with time zone | yes |  |  | Time when the item was armed for targeting, when applicable. |
| `charges_left` | smallint | no | `1` | ; CHECK (ck_inventory_items_charges_left) | Number of uses or blocks remaining for a charged item. |

### `players`

Stores an account's seat and gameplay state in a particular session. One account can hold one seat per session.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `player_id` | integer | no | auto number | ; PK | Unique identifier for the player's seat. |
| `session_id` | integer | no |  | ; FK REFERENCES sessions(session_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_one_seat); UNIQUE (uq_player_nickname) | Identifies the game session that owns this seat. |
| `user_id` | integer | no |  | ; FK REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE RESTRICT; UNIQUE (uq_one_seat) | Identifies the registered account occupying the seat. |
| `nickname` | character varying(20) | no |  | ; UNIQUE (uq_player_nickname) | Display name used by the player in this session and its results. |
| `coins` | integer | no | `0` | ; CHECK (ck_players_coins) | Current coin balance before any final score is banked. |
| `stealth` | smallint | no | `100` | ; CHECK (ck_players_stealth) | Remaining Stealth, which determines whether the player can stay in the game. |
| `status` | character varying(10) | no | `'active'` | ; CHECK (ck_players_status) | Gameplay state of the seat, such as active, escaped, or busted. |
| `tier_id` | integer | no |  | ; FK REFERENCES vault_tiers(tier_id) ON UPDATE CASCADE ON DELETE RESTRICT | Identifies the vault tier currently selected by the player. |
| `answered_in_tier` | smallint | no | `0` | ; CHECK (ck_players_answered_in_tier) | Number of answers submitted in the current vault tier. Resets when the player moves to a higher vault. |
| `final_score` | integer | no | `0` | ; CHECK (ck_players_final_score) | Banked coin total used to rank a player who completed the game. |
| `current_question_id` | integer | yes |  | FK REFERENCES questions(question_id) ON UPDATE CASCADE ON DELETE SET NULL | Optional per-player question reference retained in the schema. Live play uses the session's question position. |
| `question_served_at` | timestamp with time zone | yes |  |  | Optional per-player question timestamp retained in the schema. The live deadline uses the session's question start time. |

### `question_choices`

Stores the available answer choices for each question in display order.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no |  | ; PK; FK REFERENCES questions(question_id) ON DELETE CASCADE | Identifies the parent question. |
| `choice_index` | smallint | no |  | ; PK; CHECK (ck_question_choices_index_range) | Zero-based position of the choice within that question. |
| `choice_text` | character varying(120) | no |  |  | Text shown to players for this choice. |

### `question_sets`

Stores host-owned decks that group questions and can be used to create game sessions.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `set_id` | integer | no | auto number | ; PK | Unique identifier for the question deck. |
| `host_id` | integer | no |  | ; FK REFERENCES users(user_id) ON DELETE RESTRICT | Identifies the account that owns and manages the deck. |
| `title` | character varying(80) | no |  |  | Display title of the question deck. |
| `created_at` | timestamp with time zone | no | `now()` |  | Time when the deck was created. |
| `picture` | character varying(255) | yes |  |  | Stored path or reference for the optional uploaded cover image. |

### `questions`

Stores question prompts, answer keys, and time limits for host-owned decks.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no | auto number | ; PK | Unique identifier for the question. |
| `set_id` | integer | no |  | ; FK REFERENCES question_sets(set_id) ON DELETE CASCADE | Identifies the question deck that contains the question. |
| `question_text` | character varying(500) | no |  |  | Prompt shown to players. |
| `question_type` | character varying(20) | no |  | ; CHECK (ck_questions_type_known) | Format of the question, such as multiple choice. |
| `correct_index` | smallint | no |  | ; CHECK (ck_questions_correct_index_range) | Zero-based index of the correct choice. |
| `time_limit_sec` | smallint | no | `20` | ; CHECK (ck_questions_time_limit_positive) | Time in seconds allowed for answering once the host starts this question. |

### `reward_offer_options`

Stores the equipment choices attached to a reward offer. Live offers contain three distinct choices.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `offer_id` | integer | no |  | ; PK; FK REFERENCES reward_offers(offer_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the reward offer that contains this option. |
| `option_index` | smallint | no |  | ; PK; CHECK (ck_reward_offer_options_index) | One-based position of this choice in the offer, from 1 to 3. |
| `equipment_id` | integer | no |  | ; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE RESTRICT | Identifies the equipment offered at this position. |

### `reward_offers`

Tracks equipment rewards generated for correct answers and whether a player has resolved the offer.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `offer_id` | integer | no | auto number | ; PK | Unique identifier for the reward offer. |
| `answer_id` | integer | no |  | ; FK REFERENCES answers(answer_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_reward_offers_answer) | Identifies the correct answer that earned the offer. |
| `created_at` | timestamp with time zone | no | `CURRENT_TIMESTAMP` |  | Time when the offer was created. |
| `is_chosen` | boolean | no | `false` |  | Records whether the player has resolved the offer by choosing one option. |

### `sabotage_items`

Defines equipment that targets another player. Pickpocket reduces the affected player's coins by a percentage.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no |  | ; PK; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the equipment entry that can be used for sabotage. |
| `sabotage_kind` | character varying(12) | no |  | ; CHECK (ck_sabotage_items_kind) | Identifies the type of sabotage applied to the target. |
| `percent` | smallint | no |  | ; CHECK (ck_sabotage_items_percent) | Percentage used to calculate the sabotage amount, such as the share of the affected player's coins to deduct. |

### `sessions`

Stores each game, its join code, and the host-controlled question and timing state.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | integer | no | auto number | ; PK | Internal identifier for the game session. |
| `join_code` | character varying(6) | no |  | ; UNIQUE (uq_sessions_join_code); CHECK (ck_sessions_join_code_format) | Six-digit code that players use to join the session. |
| `set_id` | integer | no |  | ; FK REFERENCES question_sets(set_id) ON UPDATE CASCADE ON DELETE RESTRICT | Identifies the host's question deck used in this game. |
| `status` | character varying(10) | no | `'waiting'` | ; CHECK (ck_sessions_status) | Tracks whether the game is waiting, playing, or ended. |
| `started_at` | timestamp with time zone | yes |  |  | Time when the host started the session. |
| `ended_at` | timestamp with time zone | yes |  |  | Time when the host ended the session. |
| `current_position` | smallint | no | `0` |  | Current one-based question position. Zero means the host has yet to start a question. |
| `question_started_at` | timestamp with time zone | yes |  |  | Time when the current question opened. The API uses it to enforce the answer deadline. |

### `shop_listings`

Stores session-specific Black Market listings and their remaining stock.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `listing_id` | integer | no | auto number | ; PK | Unique identifier for the listing used in purchase requests. |
| `session_id` | integer | no |  | ; FK REFERENCES sessions(session_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_shop_one_listing_per_item) | Identifies the game session where the listing is available. |
| `equipment_id` | integer | no |  | ; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE RESTRICT; UNIQUE (uq_shop_one_listing_per_item) | Identifies the catalogue item sold by the listing. |
| `stock` | smallint | no | `0` | ; CHECK (ck_shop_listings_stock) | Number of units remaining for sale in this session. |

### `special_items`

Defines the special behavior of equipment such as Anti-Debuff Potion and Reversal.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `equipment_id` | integer | no |  | ; PK; FK REFERENCES equipment(equipment_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the equipment entry with this special effect. |
| `special_kind` | character varying(12) | no |  | ; CHECK (ck_special_items_kind) | Identifies the special behavior that the API applies. |

### `status_effects`

Tracks temporary effects that have been applied to a player, such as a coin multiplier.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `effect_id` | integer | no | auto number | ; PK | Unique identifier for this applied effect. |
| `player_id` | integer | no |  | ; FK REFERENCES players(player_id) ON UPDATE CASCADE ON DELETE CASCADE | Identifies the player affected by the status effect. |
| `effect_type` | character varying(20) | no |  | ; CHECK (ck_status_effects_effect_type) | Identifies the active behavior, such as a coin multiplier. |
| `magnitude` | numeric | no |  |  | Strength of the effect, such as the numerical multiplier. |
| `questions_left` | smallint | no |  | ; CHECK (ck_status_effects_questions_left) | Number of qualifying answers for which the effect remains available. |

### `users`

Stores registered accounts and the roles used to authorize API requests.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | integer | no | auto number | ; PK | Unique identifier for the account. |
| `school_id` | character varying(20) | no |  | ; UNIQUE (users_school_id_key) | Unique school identifier used to log in and identify the player in Hub results. |
| `username` | character varying(30) | no |  | ; UNIQUE (users_username_key) | Unique account handle. The API generates one when registration omits it. |
| `email` | character varying(120) | no |  | ; UNIQUE (users_email_key) | Unique email address recorded for the account. |
| `password_hash` | character varying(60) | yes |  |  | Bcrypt hash used to verify the account password. |
| `role` | character varying(10) | no | `'PLAYER'` | ; CHECK (ck_users_role_valid) | Authorization role for the account, either PLAYER, HOST, or ADMIN. |
| `full_name` | character varying(100) | yes |  |  | Full name supplied for the account. |
| `created_at` | timestamp with time zone | no | `CURRENT_TIMESTAMP` |  | Time when the account was created. |

### `vault_tiers`

Defines the Easy, Normal, and Hard vaults, including their scoring, Stealth penalties, reward weights, and unlock thresholds.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `tier_id` | integer | no | auto number | ; PK | Unique identifier for the vault tier. |
| `tier_name` | character varying(10) | no |  | ; UNIQUE (vault_tiers_tier_name_key); CHECK (ck_vault_tiers_name_known) | Name of the vault tier, either EASY, NORMAL, or HARD. |
| `coin_multiplier` | numeric | no |  | ; CHECK (ck_vault_tiers_multiplier_positive) | Factor applied to the base coins earned for a correct answer. |
| `stealth_penalty` | smallint | no |  | ; CHECK (ck_vault_tiers_penalty_not_negative) | Amount of Stealth lost when a player answers incorrectly in this vault. |
| `loot_rate` | numeric | no |  |  | Relative draw weight given to equipment priced at 150 coins or more when the API generates reward choices. |
| `unlock_threshold` | smallint | no | `0` | ; CHECK (ck_vault_tiers_threshold_not_negative) | Number of answers required in the previous vault before this tier can be entered. |

