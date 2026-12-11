import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const keyPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    fileURLToPath(new URL("./serviceAccountKey.json", import.meta.url));

const serviceAccount = JSON.parse(readFileSync(keyPath, "utf8"));

initializeApp({ credential: cert(serviceAccount) });
export const adminAuth = getAuth();