import fs from "fs";
import admin = require("firebase-admin");
import { env } from "./env";

export const firebaseReady = Boolean(env.FIREBASE_SERVICE_ACCOUNT_PATH && fs.existsSync(env.FIREBASE_SERVICE_ACCOUNT_PATH));

if (firebaseReady) {
  admin.initializeApp({
    credential: admin.credential.cert(env.FIREBASE_SERVICE_ACCOUNT_PATH)
  });
}

export { admin };
