const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const DB_FILE = path.join(__dirname, "db.json");

// Initialize database
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({ 
    registrations: [],
    aadhaarHashes: []
  }, null, 2));
}

function loadDB() {
  const data = JSON.parse(fs.readFileSync(DB_FILE));
  data.aadhaarHashes = new Set(data.aadhaarHashes || []);
  return data;
}

function saveDB(db) {
  const toSave = {
    ...db,
    aadhaarHashes: Array.from(db.aadhaarHashes)
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(toSave, null, 2));
}

// Mock Aadhaar verification
async function verifyAadhaar(aadhaar, biometric) {
  // In production, this would call UIDAI API
  // For now, we just validate format
  if (!/^\d{12}$/.test(aadhaar)) {
    return false;
  }
  
  // Check if already registered
  const db = loadDB();
  const aadhaarHash = crypto.createHash("sha256").update(aadhaar).digest("hex");
  
  if (db.aadhaarHashes.has(aadhaarHash)) {
    throw new Error("Already registered");
  }
  
  return true;
}

// Generate voter credential
async function generateCredential(aadhaar) {
  const db = loadDB();
  
  // Generate secret and commitment
  const secret = crypto.randomBytes(32).toString("hex");
  const aadhaarHash = crypto.createHash("sha256").update(aadhaar).digest("hex");
  const commitment = crypto.createHash("sha256")
    .update(aadhaarHash + secret)
    .digest("hex");
  
  // Store registration
  db.registrations.push({
    aadhaarHash,
    commitment,
    timestamp: Date.now()
  });
  db.aadhaarHashes.add(aadhaarHash);
  saveDB(db);
  
  return { secret, commitment };
}

module.exports = {
  verifyAadhaar,
  generateCredential
};