const { expect } = require("chai");
const { ethers } = require("hardhat");
require("@nomicfoundation/hardhat-chai-matchers");

describe("Secure E-Voting System", function () {
  let voting;
  let mockVerifier;
  let admin;
  let issuer;
  let voter1;
  let voter2;
  let voter3;
  
  const ELECTION_ID = 2025001;
  const MERKLE_ROOT = ethers.getBigInt("0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef");

  beforeEach(async function () {
    // Get signers
    [admin, issuer, voter1, voter2, voter3] = await ethers.getSigners();

    // Deploy MockVerifier
    const MockVerifier = await ethers.getContractFactory("MockVerifier");
    mockVerifier = await MockVerifier.deploy();
    await mockVerifier.waitForDeployment();

    // Deploy Voting contract
    const Voting = await ethers.getContractFactory("Voting");
    voting = await Voting.deploy(
      await mockVerifier.getAddress(),
      issuer.address,
      ELECTION_ID
    );
    await voting.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct admin", async function () {
      expect(await voting.admin()).to.equal(admin.address);
    });

    it("Should set the correct issuer", async function () {
      expect(await voting.issuer()).to.equal(issuer.address);
    });

    it("Should set the correct election ID", async function () {
      expect(await voting.electionId()).to.equal(BigInt(ELECTION_ID));
    });

    it("Should set the correct verifier", async function () {
      expect(await voting.verifier()).to.equal(await mockVerifier.getAddress());
    });

    it("Should start with voting inactive", async function () {
      expect(await voting.votingActive()).to.be.false;
    });

    it("Should start with zero total votes", async function () {
      expect(await voting.totalVotes()).to.equal(0n);
    });
  });

  describe("Admin Functions", function () {
    describe("Adding Candidates", function () {
      it("Should allow admin to add candidates", async function () {
        await voting.addCandidate(1, "Alice Johnson");
        expect(await voting.candidates(1)).to.equal("Alice Johnson");
      });

      it("Should emit CandidateAdded event", async function () {
        await expect(voting.addCandidate(1, "Alice Johnson"))
          .to.emit(voting, "CandidateAdded")
          .withArgs(1, "Alice Johnson");
      });

      it("Should not allow non-admin to add candidates", async function () {
        await expect(
          voting.connect(voter1).addCandidate(1, "Alice Johnson")
        ).to.be.revertedWith("Only admin can call this");
      });

      it("Should not allow duplicate candidate IDs", async function () {
        await voting.addCandidate(1, "Alice Johnson");
        await expect(
          voting.addCandidate(1, "Bob Smith")
        ).to.be.revertedWith("Candidate already exists");
      });

      it("Should track candidate IDs correctly", async function () {
        await voting.addCandidate(1, "Alice Johnson");
        await voting.addCandidate(2, "Bob Smith");
        
        const [ids, names, voteCounts] = await voting.getAllCandidates();
        expect(ids.length).to.equal(2);
        expect(ids[0]).to.equal(1n);
        expect(ids[1]).to.equal(2n);
        expect(names[0]).to.equal("Alice Johnson");
        expect(names[1]).to.equal("Bob Smith");
        expect(voteCounts[0]).to.equal(0n);
        expect(voteCounts[1]).to.equal(0n);
      });
    });

    describe("Voting Status Management", function () {
      it("Should allow admin to activate voting", async function () {
        await voting.setVotingStatus(true);
        expect(await voting.votingActive()).to.be.true;
      });

      it("Should allow admin to deactivate voting", async function () {
        await voting.setVotingStatus(true);
        await voting.setVotingStatus(false);
        expect(await voting.votingActive()).to.be.false;
      });

      it("Should emit VotingStatusChanged event", async function () {
        await expect(voting.setVotingStatus(true))
          .to.emit(voting, "VotingStatusChanged")
          .withArgs(true);
      });

      it("Should not allow non-admin to change voting status", async function () {
        await expect(
          voting.connect(voter1).setVotingStatus(true)
        ).to.be.revertedWith("Only admin can call this");
      });
    });

    describe("Issuer Management", function () {
      it("Should allow admin to update issuer", async function () {
        const newIssuer = voter1.address;
        await voting.updateIssuer(newIssuer);
        expect(await voting.issuer()).to.equal(newIssuer);
      });

      it("Should emit IssuerUpdated event", async function () {
        const newIssuer = voter1.address;
        await expect(voting.updateIssuer(newIssuer))
          .to.emit(voting, "IssuerUpdated")
          .withArgs(newIssuer);
      });

      it("Should not allow non-admin to update issuer", async function () {
        await expect(
          voting.connect(voter1).updateIssuer(voter1.address)
        ).to.be.revertedWith("Only admin can call this");
      });
    });
  });

  describe("Issuer Functions", function () {
    describe("Merkle Root Updates", function () {
      it("Should allow issuer to update merkle root", async function () {
        await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
        expect(await voting.merkleRoot()).to.equal(MERKLE_ROOT);
      });

      it("Should emit MerkleRootUpdated event", async function () {
        await expect(voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT))
          .to.emit(voting, "MerkleRootUpdated");
      });

      it("Should not allow non-issuer to update merkle root", async function () {
        await expect(
          voting.connect(voter1).updateMerkleRoot(MERKLE_ROOT)
        ).to.be.revertedWith("Only issuer can call this");
      });

      it("Should not allow admin to update merkle root", async function () {
        await expect(
          voting.updateMerkleRoot(MERKLE_ROOT)
        ).to.be.revertedWith("Only issuer can call this");
      });
    });
  });

  describe("Voting Process", function () {
    beforeEach(async function () {
      // Setup election
      await voting.addCandidate(1, "Alice Johnson");
      await voting.addCandidate(2, "Bob Smith");
      await voting.addCandidate(3, "Charlie Brown");
      await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
      await voting.setVotingStatus(true);
    });

    describe("Successful Voting", function () {
      it("Should allow valid vote casting", async function () {
        const proof = "0x1234";
        const nullifierHash = 12345;
        const candidateId = 1;

        await voting.castVote(proof, nullifierHash, candidateId);
        
        expect(await voting.votes(candidateId)).to.equal(1n);
        expect(await voting.totalVotes()).to.equal(1n);
        expect(await voting.nullifierUsed(nullifierHash)).to.be.true;
      });

      it("Should emit VoteCast event", async function () {
        const proof = "0x1234";
        const nullifierHash = 12345;
        const candidateId = 1;

        await expect(voting.castVote(proof, nullifierHash, candidateId))
          .to.emit(voting, "VoteCast");
      });

      it("Should track votes for different candidates", async function () {
        await voting.castVote("0x1234", 12345, 1);
        await voting.castVote("0x5678", 67890, 2);
        await voting.castVote("0x9abc", 11111, 1);

        expect(await voting.votes(1)).to.equal(2n);
        expect(await voting.votes(2)).to.equal(1n);
        expect(await voting.votes(3)).to.equal(0n);
        expect(await voting.totalVotes()).to.equal(3n);
      });
    });

    describe("Vote Validation", function () {
      it("Should reject votes when voting is inactive", async function () {
        await voting.setVotingStatus(false);
        
        await expect(
          voting.castVote("0x1234", 12345, 1)
        ).to.be.revertedWith("Voting is not active");
      });

      it("Should reject votes for non-existent candidates", async function () {
        await expect(
          voting.castVote("0x1234", 12345, 999)
        ).to.be.revertedWith("Invalid candidate");
      });

      it("Should reject duplicate nullifier hashes", async function () {
        const proof = "0x1234";
        const nullifierHash = 12345;
        
        await voting.castVote(proof, nullifierHash, 1);
        
        await expect(
          voting.castVote("0x5678", nullifierHash, 2)
        ).to.be.revertedWith("Vote already cast");
      });

      it("Should reject invalid proofs", async function () {
        // Mock verifier will reject empty proofs
        await expect(
          voting.castVote("0x", 12345, 1)
        ).to.be.revertedWith("Invalid proof");
      });
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      await voting.addCandidate(1, "Alice Johnson");
      await voting.addCandidate(2, "Bob Smith");
      await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
      await voting.setVotingStatus(true);
      
      // Cast some votes
      await voting.castVote("0x1234", 12345, 1);
      await voting.castVote("0x5678", 67890, 2);
      await voting.castVote("0x9abc", 11111, 1);
    });

    describe("getVotes", function () {
      it("Should return correct vote counts", async function () {
        expect(await voting.getVotes(1)).to.equal(2n);
        expect(await voting.getVotes(2)).to.equal(1n);
        expect(await voting.getVotes(3)).to.equal(0n);
      });
    });

    describe("getAllCandidates", function () {
      it("Should return all candidates with vote counts", async function () {
        const [ids, names, voteCounts] = await voting.getAllCandidates();
        
        expect(ids.length).to.equal(2);
        expect(names.length).to.equal(2);
        expect(voteCounts.length).to.equal(2);
        
        expect(ids[0]).to.equal(1n);
        expect(names[0]).to.equal("Alice Johnson");
        expect(voteCounts[0]).to.equal(2n);
        
        expect(ids[1]).to.equal(2n);
        expect(names[1]).to.equal("Bob Smith");
        expect(voteCounts[1]).to.equal(1n);
      });
    });

    describe("getElectionStatus", function () {
      it("Should return correct election status", async function () {
        const [electionId, votingActive, totalVotes, merkleRoot, candidateCount] = 
          await voting.getElectionStatus();
        
        expect(electionId).to.equal(BigInt(ELECTION_ID));
        expect(votingActive).to.be.true;
        expect(totalVotes).to.equal(3n);
        expect(merkleRoot).to.equal(MERKLE_ROOT);
        expect(candidateCount).to.equal(2n);
      });
    });
  });

  describe("Edge Cases", function () {
    it("Should handle empty candidate list", async function () {
      const [ids, names, voteCounts] = await voting.getAllCandidates();
      expect(ids.length).to.equal(0);
      expect(names.length).to.equal(0);
      expect(voteCounts.length).to.equal(0);
    });

    it("Should handle zero merkle root", async function () {
      expect(await voting.merkleRoot()).to.equal(0n);
    });

    it("Should maintain state consistency after multiple operations", async function () {
      // Add candidates
      await voting.addCandidate(1, "Candidate 1");
      await voting.addCandidate(2, "Candidate 2");
      
      // Set up voting
      await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
      await voting.setVotingStatus(true);
      
      // Cast votes
      await voting.castVote("0x1111", 1111, 1);
      await voting.castVote("0x2222", 2222, 2);
      await voting.castVote("0x3333", 3333, 1);
      
      // Stop voting
      await voting.setVotingStatus(false);
      
      // Verify final state
      expect(await voting.votingActive()).to.be.false;
      expect(await voting.totalVotes()).to.equal(3n);
      expect(await voting.votes(1)).to.equal(2n);
      expect(await voting.votes(2)).to.equal(1n);
    });
  });

  describe("Security Tests", function () {
    beforeEach(async function () {
      await voting.addCandidate(1, "Alice Johnson");
      await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
      await voting.setVotingStatus(true);
    });

    it("Should prevent replay attacks", async function () {
      const proof = "0x1234";
      const nullifierHash = 12345;
      const candidateId = 1;

      await voting.castVote(proof, nullifierHash, candidateId);
      
      // Try to replay the same vote
      await expect(
        voting.castVote(proof, nullifierHash, candidateId)
      ).to.be.revertedWith("Vote already cast");
    });

    it("Should prevent unauthorized access", async function () {
      // Non-admin trying admin functions
      await expect(
        voting.connect(voter1).addCandidate(2, "Unauthorized")
      ).to.be.revertedWith("Only admin can call this");

      await expect(
        voting.connect(voter1).setVotingStatus(false)
      ).to.be.revertedWith("Only admin can call this");

      // Non-issuer trying issuer functions
      await expect(
        voting.connect(voter1).updateMerkleRoot(MERKLE_ROOT)
      ).to.be.revertedWith("Only issuer can call this");
    });

    it("Should validate proof parameters", async function () {
      // Test with invalid parameters that mock verifier should reject
      await expect(
        voting.castVote("0x", 12345, 1)
      ).to.be.revertedWith("Invalid proof");

      await expect(
        voting.castVote("0x1234", 0, 1)
      ).to.be.revertedWith("Invalid proof");
    });
  });

  describe("Gas Usage Tests", function () {
    it("Should have reasonable gas costs for voting", async function () {
      await voting.addCandidate(1, "Alice Johnson");
      await voting.connect(issuer).updateMerkleRoot(MERKLE_ROOT);
      await voting.setVotingStatus(true);

      const tx = await voting.castVote("0x1234", 12345, 1);
      const receipt = await tx.wait();
      
      // Vote casting should use less than 150k gas
      expect(Number(receipt.gasUsed)).to.be.below(150000);
    });

    it("Should have reasonable gas costs for candidate addition", async function () {
      const tx = await voting.addCandidate(1, "Alice Johnson");
      const receipt = await tx.wait();
      
      // Adding candidate should use less than 100k gas
      expect(Number(receipt.gasUsed)).to.be.below(100000);
    });
  });

  // Helper function to get latest block timestamp
  async function getLatestTimestamp() {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp;
  }
});
