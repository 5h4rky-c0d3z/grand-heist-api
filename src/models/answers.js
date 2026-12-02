module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Answer',
    {
      answer_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      player_id: { type: DataTypes.INTEGER, allowNull: false },
      question_id: { type: DataTypes.INTEGER, allowNull: false },
      choice_index: { type: DataTypes.SMALLINT, allowNull: false },
      is_correct: { type: DataTypes.BOOLEAN, allowNull: false },
      submitted_at: { type: DataTypes.DATE, allowNull: false },
    },
    {
      tableName: 'answers',
      timestamps: false,
    }
  );
