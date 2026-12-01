module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'QuestionChoice',
    {
      question_id: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
      choice_index: { type: DataTypes.SMALLINT, allowNull: false, primaryKey: true },
      choice_text: { type: DataTypes.STRING(120), allowNull: false },
    },
    {
      tableName: 'question_choices',
      timestamps: false,
    }
  );
