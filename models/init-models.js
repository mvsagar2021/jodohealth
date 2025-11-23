var DataTypes = require("sequelize").DataTypes;
var _appointments = require("./appointments");
var _subscriptions = require("./subscriptions");
var _payments = require("./payments");
var _contacts = require("./contacts");
var _users = require("./users");
var _headers = require("./headers");
var _footers = require("./footers");




function initModels(sequelize) {
  var appointments = _appointments(sequelize, DataTypes);
  var subscriptions = _subscriptions(sequelize, DataTypes);
  var payments = _payments(sequelize, DataTypes);
  var contacts = _contacts(sequelize, DataTypes);

  var users = _users(sequelize, DataTypes);
  var headers = _headers(sequelize, DataTypes);
  var footers = _footers(sequelize, DataTypes);



  return {
    appointments,
    subscriptions,
    payments,
    contacts,
    users,
    headers,
    footers
  };
}
module.exports = initModels;
module.exports.initModels = initModels;
module.exports.default = initModels;
