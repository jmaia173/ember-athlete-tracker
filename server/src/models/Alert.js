const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// The athlete's currently active alerts. Rebuilt whenever their sessions or check-ins change.
const Alert = sequelize.define(
  'Alert',
  {
    type: { type: DataTypes.STRING, allowNull: false },
    severity: { type: DataTypes.STRING, allowNull: false },
    message: { type: DataTypes.STRING, allowNull: false },
    // Monday of the week a load alert belongs to (null for readiness alerts).
    weekStart: { type: DataTypes.STRING, allowNull: true },
  },
  {
    // At most one alert of each type per athlete.
    indexes: [{ unique: true, fields: ['userId', 'type'] }],
  }
);

module.exports = Alert;
