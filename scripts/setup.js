const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Setting up election...");
  
  // Load deployment info
  const deploymentPath = path.join(__dirname, "..", "deployments", "latest.json");
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  
  const [admin] = await hre.ethers.getSigners();
  const voting = await hre.ethers.getContractAt("Voting", deployment.contracts.Voting.address);
  
  // Add candidates
  const candidates = [
    { id: 1, name: "Candidate A - Development First" },
    { id: 2, name: "Candidate B - Security Focus" },
    { id: 3, name: "Candidate C - Innovation Leader" },
    { id: 4, name: "NOTA - None of the Above" }
  ];
  
  console.log("\nAdding candidates...");
  for (const candidate of candidates) {
    const tx = await voting.addCandidate(candidate.id, candidate.name);
    await tx.wait();
    console.log(`Added: ${candidate.name}`);
  }
  
  // Activate voting
  console.log("\nActivating voting...");
  const activateTx = await voting.setVotingStatus(true);
  await activateTx.wait();
  console.log("Voting is now active!");
  
  console.log("\nSetup complete!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });