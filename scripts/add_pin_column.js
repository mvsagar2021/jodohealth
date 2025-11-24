const db = require('../models');

async function addPinColumn() {
  try {
    await db.sequelize.query("ALTER TABLE users ADD COLUMN pin VARCHAR(255) NULL;");
    console.log("Successfully added 'pin' column to 'users' table.");
  } catch (error) {
    if (error.original && error.original.code === 'ER_DUP_FIELDNAME') {
      console.log("'pin' column already exists.");
    } else {
      console.error("Error adding 'pin' column:", error);
    }
  } finally {
    await db.sequelize.close();
  }
}

addPinColumn();
