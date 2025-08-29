const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const morgan = require("morgan");
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");
const axios = require("axios");

const app = express();
const PORT = process.env.ADMIN_PORT || 3002;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(morgan("dev"));
app.use(express.static(path.join(__dirname, "public")));

// Load deployment info
const deploymentPath = path.join(__dirname, "..", "deployments", "latest.json");
let deployment;
let voting;
let provider;
let adminSigner;

// Initialize blockchain connection
async function initBlockchain() {
  try {
    if (!fs.existsSync(deploymentPath)) {
      throw new Error("Deployment file not found. Please deploy contracts first.");
    }
    
    deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
    const accounts = await provider.listAccounts();
    adminSigner = await provider.getSigner(0); // Use first account as admin
    
    voting = new ethers.Contract(
      deployment.contracts.Voting.address,
      deployment.contracts.Voting.abi,
      adminSigner
    );
    
    console.log("Connected to blockchain");
    console.log("Admin address:", await adminSigner.getAddress());
    console.log("Voting contract:", deployment.contracts.Voting.address);
  } catch (error) {
    console.error("Failed to connect to blockchain:", error);
    throw error;
  }
}

// Routes

// Serve admin dashboard
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Get election status
app.get("/api/status", async (req, res) => {
  try {
    const [electionId, votingActive, totalVotes, merkleRoot, candidateCount] = 
      await voting.getElectionStatus();
    
    // Get registered voters count from issuer service
    let registeredVoters = 0;
    try {
      const issuerResponse = await axios.get("http://localhost:3001/api/status");
      registeredVoters = issuerResponse.data.totalRegistered || 0;
    } catch (error) {
      console.warn("Could not get registered voters count:", error.message);
    }
    
    res.json({
      success: true,
      status: {
        electionId: electionId.toString(),
        votingActive,
        totalVotes: totalVotes.toString(),
        merkleRoot: merkleRoot.toString(),
        candidateCount: candidateCount.toString(),
        registeredVoters
      }
    });
  } catch (error) {
    console.error("Failed to get election status:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get election status" 
    });
  }
});

// Get all candidates with vote counts
app.get("/api/candidates", async (req, res) => {
  try {
    const [ids, names, voteCounts] = await voting.getAllCandidates();
    
    const candidates = ids.map((id, index) => ({
      id: id.toString(),
      name: names[index],
      votes: voteCounts[index].toString()
    }));
    
    res.json({
      success: true,
      candidates
    });
  } catch (error) {
    console.error("Failed to get candidates:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get candidates" 
    });
  }
});

// Add new candidate (admin only)
app.post("/api/candidates", async (req, res) => {
  try {
    const { id, name } = req.body;
    
    if (!id || !name) {
      return res.status(400).json({ 
        success: false, 
        error: "Candidate ID and name are required" 
      });
    }
    
    const tx = await voting.addCandidate(id, name);
    await tx.wait();
    
    res.json({
      success: true,
      message: "Candidate added successfully",
      txHash: tx.hash
    });
  } catch (error) {
    console.error("Failed to add candidate:", error);
    res.status(500).json({ 
      success: false, 
      error: error.reason || "Failed to add candidate" 
    });
  }
});

// Toggle voting status (admin only)
app.post("/api/voting/toggle", async (req, res) => {
  try {
    const { active } = req.body;
    
    const tx = await voting.setVotingStatus(active);
    await tx.wait();
    
    res.json({
      success: true,
      message: `Voting ${active ? 'activated' : 'deactivated'} successfully`,
      txHash: tx.hash
    });
  } catch (error) {
    console.error("Failed to toggle voting status:", error);
    res.status(500).json({ 
      success: false, 
      error: error.reason || "Failed to toggle voting status" 
    });
  }
});

// Cast vote (called by voters)
app.post("/api/vote", async (req, res) => {
  try {
    const { proof, nullifierHash, candidateId } = req.body;
    
    if (!proof || !nullifierHash || !candidateId) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required vote parameters" 
      });
    }
    
    // Convert proof to bytes
    const proofBytes = ethers.getBytes(proof);
    
    const tx = await voting.castVote(proofBytes, nullifierHash, candidateId);
    await tx.wait();
    
    res.json({
      success: true,
      message: "Vote cast successfully",
      txHash: tx.hash
    });
  } catch (error) {
    console.error("Failed to cast vote:", error);
    res.status(500).json({ 
      success: false, 
      error: error.reason || "Failed to cast vote" 
    });
  }
});

// Get election results
app.get("/api/results", async (req, res) => {
  try {
    const [ids, names, voteCounts] = await voting.getAllCandidates();
    const [, , totalVotes] = await voting.getElectionStatus();
    
    const results = ids.map((id, index) => ({
      id: id.toString(),
      name: names[index],
      votes: parseInt(voteCounts[index].toString()),
      percentage: totalVotes > 0 ? 
        (parseInt(voteCounts[index].toString()) / parseInt(totalVotes.toString()) * 100).toFixed(2) : 
        "0.00"
    }));
    
    // Sort by votes in descending order
    results.sort((a, b) => b.votes - a.votes);
    
    res.json({
      success: true,
      results,
      totalVotes: totalVotes.toString()
    });
  } catch (error) {
    console.error("Failed to get results:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get results" 
    });
  }
});

// Get recent vote events
app.get("/api/events/votes", async (req, res) => {
  try {
    const filter = voting.filters.VoteCast();
    const events = await voting.queryFilter(filter, -1000); // Last 1000 blocks
    
    const recentVotes = events.slice(-10).map(event => ({
      candidateId: event.args.candidateId.toString(),
      nullifierHash: event.args.nullifierHash.toString(),
      timestamp: new Date(parseInt(event.args.timestamp.toString()) * 1000).toISOString(),
      blockNumber: event.blockNumber,
      txHash: event.transactionHash
    }));
    
    res.json({
      success: true,
      recentVotes
    });
  } catch (error) {
    console.error("Failed to get vote events:", error);
    res.status(500).json({ 
      success: false, 
      error: "Failed to get vote events" 
    });
  }
});

// Get system health
app.get("/api/health", async (req, res) => {
  try {
    const blockNumber = await provider.getBlockNumber();
    const adminAddress = await adminSigner.getAddress();
    const balance = await provider.getBalance(adminAddress);
    
    // Check issuer service
    let issuerStatus = false;
    try {
      await axios.get("http://localhost:3001/api/status", { timeout: 5000 });
      issuerStatus = true;
    } catch (error) {
      console.warn("Issuer service not reachable");
    }
    
    res.json({
      success: true,
      health: {
        blockchain: {
          connected: true,
          blockNumber,
          adminAddress,
          adminBalance: ethers.formatEther(balance)
        },
        services: {
          issuer: issuerStatus
        },
        contract: {
          address: deployment.contracts.Voting.address,
          electionId: deployment.electionId
        }
      }
    });
  } catch (error) {
    console.error("Health check failed:", error);
    res.status(500).json({ 
      success: false, 
      error: "Health check failed" 
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error("Unhandled error:", error);
  res.status(500).json({ 
    success: false, 
    error: "Internal server error" 
  });
});

// Start server
app.listen(PORT, async () => {
  console.log(`Admin dashboard running on http://localhost:${PORT}`);
  try {
    await initBlockchain();
    console.log("Admin dashboard ready!");
  } catch (error) {
    console.error("Failed to initialize admin dashboard:", error);
    process.exit(1);
  }
});
