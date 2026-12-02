// ONE Sequelize instance (one connection pool) for the whole API.
// Every other file imports it from here - nobody opens a second one.
const { Sequelize, DataTypes } = require('sequelize');
const env = require('../config/env');
const dbConfig = require('../config/database')[env.nodeEnv];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  dbConfig
);

// Week 11: load your models here, one line each, then add their associations.
const User = require('./user')(sequelize, DataTypes);
const QuestionSet = require('./question-set')(sequelize, DataTypes);
const Question = require('./questions')(sequelize, DataTypes);
const QuestionChoice = require('./question-choices')(sequelize, DataTypes);
const Answer = require('./answers')(sequelize, DataTypes);
const GameSession = require('./game-session')(sequelize, DataTypes);
const Player = require('./player')(sequelize, DataTypes);
const VaultTier = require('./vault-tier')(sequelize, DataTypes);

User.hasMany(QuestionSet, { foreignKey: 'host_id' });
QuestionSet.belongsTo(User, { foreignKey: 'host_id', as: 'host' });

QuestionSet.hasMany(Question, { foreignKey: 'set_id', as: 'questions' });
Question.belongsTo(QuestionSet, { foreignKey: 'set_id', as: 'questionSet' });

Question.hasMany(QuestionChoice, { foreignKey: 'question_id', as: 'choices' });
QuestionChoice.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });

QuestionSet.hasMany(GameSession, { foreignKey: 'set_id' });
GameSession.belongsTo(QuestionSet, { foreignKey: 'set_id', as: 'questionSet' });

GameSession.hasMany(Player, { foreignKey: 'session_id', as: 'players' });
Player.belongsTo(GameSession, { foreignKey: 'session_id' });

module.exports = {
  sequelize, Sequelize, DataTypes,
  User, QuestionSet, Question, QuestionChoice, Answer, GameSession, Player, VaultTier,
};