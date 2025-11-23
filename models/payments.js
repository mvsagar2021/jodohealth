const Sequelize = require('sequelize');

module.exports = function(sequelize, DataTypes) {
  const Payment = sequelize.define('payments', {
    id: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    rpayCustomerId: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    orderId: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM("created", "authorized", "captured", "refunded", "failed"),
      defaultValue: "created"
    },
    userId: {
      type: DataTypes.STRING(255),
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'payments',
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
        name: "orderId_index",
        using: "BTREE",
        fields: [
          { name: "orderId" }
        ]
      },
      {
        name: "userId_index",
        using: "BTREE",
        fields: [
          { name: "userId" }
        ]
      }
    ]
  });

  return Payment;
};
