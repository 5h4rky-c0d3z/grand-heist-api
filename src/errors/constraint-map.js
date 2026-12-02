// A database rule was broken -> what the client should hear.
module.exports = {
  sessions_set_id_fkey: {
    status: 409,
    code: 'QUESTION_SET_IN_USE',
    message: 'This question set was used in a game and cannot be deleted.',
  },

  uq_player_nickname: {
    status: 409,
    code: 'NICKNAME_TAKEN',
    message: 'That nickname is already used in this game.',
  },

  uq_one_seat: {
    status: 409,
    code: 'ALREADY_JOINED',
    message: 'This account already has a seat in this game.',
  },

  // Unique constraints on the users table. A register request that slips past
  // the service's pre-check hits these and is answered 409 instead of 500.
  users_school_id_key: {
    status: 409,
    code: 'SCHOOL_ID_TAKEN',
    message: 'An account with this school ID already exists.',
  },

  users_email_key: {
    status: 409,
    code: 'EMAIL_TAKEN',
    message: 'An account with this email already exists.',
  },

  users_username_key: {
    status: 409,
    code: 'USERNAME_TAKEN',
    message: 'An account with this username already exists.',
  },

  // Unique constraint on answers: one answer per player per question.
  uq_one_answer_per_question: {
    status: 409,
    code: 'ANSWER_ALREADY_RECORDED',
    message: 'You have already answered this question.',
  },
};