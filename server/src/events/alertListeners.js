// Wires the alert service to the event bus (the Observer subscription).
const { EVENTS } = require('./eventBus');
const { refreshAlertsForUser } = require('../services/alertService');

// Any change to an athlete's sessions or check-ins re-evaluates that athlete's alerts.
function registerAlertListeners(bus) {
  const refresh = ({ userId }) => refreshAlertsForUser(userId);
  Object.values(EVENTS).forEach((event) => bus.subscribe(event, refresh));
}

module.exports = { registerAlertListeners };
