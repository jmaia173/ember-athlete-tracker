const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// A coach's access to one athlete's data.
// pending: the coach asked, the athlete has not answered. approved: the athlete said yes.
// Deny and revoke both delete the row, so no grant means no access.
const AccessGrant = sequelize.define(
  'AccessGrant',
  {
    status: {
      type: DataTypes.ENUM('pending', 'approved'),
      allowNull: false,
      defaultValue: 'pending',
    },
  },
  {
    // One grant per coach and athlete pair.
    indexes: [{ unique: true, fields: ['coachId', 'athleteId'] }],
  }
);

module.exports = AccessGrant;
