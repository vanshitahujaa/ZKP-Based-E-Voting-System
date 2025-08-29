const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const morgan = require("morgan");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");
const auth = require("./auth");
const merkle = require("./merkle");

const app = express();
const PORT = process.env.ISSUER_PORT || 3001;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(morgan("dev"));

// Load deployment info
const deploymentPath = path.join(__dirname, "..", "deployments", "latest.json");
let deployment;
let voting;
let provider;
let signer;

// Initialize blockchain connection
async function initBlockchain() {
  try {
    deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const accounts = await provider.listAccounts();
    signer = await provider.getSigner(1); // Use second account as issuer
    voting = new ethers.Contract(
      deployment.contracts.Voting.address,
      deployment.contracts.Voting.abi,
      signer
    );
    console.log("Connected to blockchain");
  } catch (error) {
    console.error("Failed to connect to blockchain:", error);
  }
}

// Routes
app.post("/api/register", async (req, res) => {
  try {
    const { aadhaar, biometric } = req.body;
    
    // Validate input
    if (!aadhaar || !biometric) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    
    // Mock Aadhaar verification (in production, call UIDAI API)
    const verified = await auth.verifyAadhaar(aadhaar, biometric);
    if (!verified) {
      return res.status(401).json({ error: "Aadhaar verification failed" });
    }
    
    // Generate voter credential
    const credential = await auth.generateCredential(aadhaar);
    
    // Add to Merkle tree
    const commitment = merkle.addCommitment(credential.commitment);
    
    // Update Merkle root on blockchain
    const newRoot = merkle.getRoot();
    const tx = await voting.updateMerkleRoot(newRoot);
    await tx.wait();
    
    res.json({
      success: true,
      credential: {
        secret: credential.secret,
        commitment: credential.commitment,
        timestamp: Date.now()
      },
      merkleRoot: newRoot.toString()
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ error: "Registration failed" });
  }
});

app.get("/api/merkle/root", (req, res) => {
  const root = merkle.getRoot();
  res.json({ root: root.toString() });
});

app.get("/api/merkle/proof/:commitment", (req, res) => {
  const { commitment } = req.params;
  const proof = merkle.getProof(commitment);
  res.json({ proof });
});

app.get("/api/status", async (req, res) => {
  try {
    const totalRegistered = merkle.getCommitmentCount();
    const merkleRoot = merkle.getRoot();
    const blockchainConnected = !!voting;
    
    res.json({
      status: "operational",
      totalRegistered,
      merkleRoot: merkleRoot.toString(),
      blockchainConnected,
      electionId: deployment?.electionId
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to get status" });
  }
});

// Start server
app.listen(PORT, async () => {
  console.log(`Issuer service running on http://localhost:${PORT}`);
  await initBlockchain();
});