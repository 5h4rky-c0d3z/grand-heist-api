module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Question',
    {
      question_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      set_id: { type: DataTypes.INTEGER, allowNull: false },
      question_text: { type: DataTypes.STRING(500), allowNull: false },
      question_type: { type: DataTypes.STRING(20), allowNull: false },
      correct_index: { type: DataTypes.SMALLINT, allowNull: false },
      time_limit_sec: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 20 },
    },
    {
      tableName: 'questions',
      timestamps: false,
    }
  );
