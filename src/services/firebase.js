const admin = require('firebase-admin');
const path = require('path');

const saPath = process.env.FIREBASE_ADMIN_SA_JSON_PATH;

if (!admin.apps.length && saPath) {
  admin.initializeApp({
    credential: admin.credential.cert(require(path.resolve(saPath)))
  });
}

module.exports = admin;
