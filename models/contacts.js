const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  const Contact = sequelize.define('contacts', {
    id: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    email: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    message: {
      type: DataTypes.TEXT, 
      allowNull: false
    },
  }, {
    sequelize,
    tableName: 'contacts',
    timestamps: true,
    indexes: [
      {
        name: "PRIMARY",
        unique: true,
        using: "BTREE",
        fields: [
          { name: "id" }
        ]
      },
      {
        name: "email_index",
        using: "BTREE",
        fields: [
          { name: "email" }
        ]
      }
    ]
  });

  return Contact;
};
