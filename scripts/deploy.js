const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment...");
  
  const [deployer, issuer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  
  // Deploy MockVerifier
  const MockVerifier = await hre.ethers.getContractFactory("MockVerifier");
  const mockVerifier = await MockVerifier.deploy();
  await mockVerifier.waitForDeployment();
  const verifierAddress = await mockVerifier.getAddress();
  console.log("MockVerifier deployed to:", verifierAddress);
  
  // Deploy Voting contract
  const electionId = 2025001; // Election ID for 2025 first election
  const Voting = await hre.ethers.getContractFactory("Voting");
  const voting = await Voting.deploy(verifierAddress, issuer.address, electionId);
  await voting.waitForDeployment();
  const votingAddress = await voting.getAddress();
  console.log("Voting contract deployed to:", votingAddress);
  
  // Save deployment info
  const deploymentInfo = {
    network: hre.network.name,
    chainId: hre.network.config.chainId,
    deployer: deployer.address,
    issuer: issuer.address,
    contracts: {
      MockVerifier: {
        address: verifierAddress,
        abi: JSON.parse(mockVerifier.interface.formatJson())
      },
      Voting: {
        address: votingAddress,
        abi: JSON.parse(voting.interface.formatJson())
      }
    },
    electionId: electionId,
    deployedAt: new Date().toISOString()
  };
  
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }
  
  fs.writeFileSync(
    path.join(deploymentsDir, "latest.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("\nDeployment complete!");
  console.log("Deployment info saved to deployments/latest.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });