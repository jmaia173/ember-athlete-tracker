// Central place to register models and associations.
const User = require('./User');
const Session = require('./Session');
const CheckIn = require('./CheckIn');
const Alert = require('./Alert');
const AccessGrant = require('./AccessGrant');

User.hasMany(Session, { foreignKey: 'userId', onDelete: 'CASCADE' });
Session.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(CheckIn, { foreignKey: 'userId', onDelete: 'CASCADE' });
CheckIn.belongsTo(User, { foreignKey: 'userId' });

User.hasMany(Alert, { foreignKey: 'userId', onDelete: 'CASCADE' });
Alert.belongsTo(User, { foreignKey: 'userId' });

// Coach <-> athlete access. Both columns point at users.
User.hasMany(AccessGrant, { as: 'coachGrants', foreignKey: 'coachId', onDelete: 'CASCADE' });
User.hasMany(AccessGrant, { as: 'athleteGrants', foreignKey: 'athleteId', onDelete: 'CASCADE' });
AccessGrant.belongsTo(User, { as: 'coach', foreignKey: 'coachId' });
AccessGrant.belongsTo(User, { as: 'athlete', foreignKey: 'athleteId' });

module.exports = { User, Session, CheckIn, Alert, AccessGrant };
