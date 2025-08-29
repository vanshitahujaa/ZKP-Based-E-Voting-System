# 🔐 ZKP-Based E-Voting System

This repository contains an MVP prototype for a **Zero-Knowledge Proof (ZKP) based e-voting system**.  
The goal is to enable a **transparent, auditable, and private digital voting process** using blockchain and cryptography.

---

## 📜 High-Level System Architecture

1. **Identity Layer (Off-Chain)**  
   - Voter identity verified using Aadhaar-based API.  
   - Raw biometric data is never stored.  
   - Generates a unique identity commitment.

2. **Credential Issuance**  
   - Issuer service generates a **non-transferable credential**.  
   - Voter commitment added to a **Merkle tree of eligible voters**.  
   - Root of Merkle tree published on-chain.

3. **Voting & Privacy**  
   - Voter device generates a **ZKP** and a **nullifier** (prevents double voting).  
   - ZKP proves eligibility without revealing identity.  
   - Submitted vote is anonymous.

4. **Blockchain Layer**  
   - Smart contracts verify ZKPs.  
   - Ensure nullifiers aren’t reused.  
   - Increment candidate counters securely.

5. **Audit Layer**  
   - Public dashboard and mirror nodes enable **independent verification**.  
   - Observers can confirm correctness without deanonymizing voters.

---

## 🏗 Detailed System Components

### 1. Voter Registration (Off-Chain)
- Aadhaar authentication → success/failure token.  
- Issuer service creates **commitment**.  
- Commitment added to Merkle tree.  
- Signing key stored in **HSM**.  

### 2. Credential Issuance
- Voter receives **credential + secret seed**.  
- Stored securely on device (iOS Secure Enclave / Android Keystore).  
- Merkle root updated on blockchain.  

### 3. Voting Process (On-Chain)
- Voter selects candidate → ZKP + nullifier generated.  
- Smart contracts:
  - `Voting.sol` → handles votes & Merkle root.  
  - `Verifier.sol` → validates proofs.  

### 4. Vote Submission & Tallying
- Transaction sent via `castVote()`.  
- Proof verified, nullifier marked as used.  
- Candidate vote counter incremented.  

---

## ⚙️ Tech Stack

- **Smart Contracts:** Solidity  
- **Blockchain:** Hardhat (local Ethereum network)  
- **Backend:** Node.js (Express.js) → Issuer Service  
- **Client:** Node.js script simulating voting  
- **Libraries:** Ethers.js, Axios, Crypto  

---

## 🚀 Getting Started

### 1. Prerequisites
Make sure you have installed:
- [Node.js](https://nodejs.org/) (v18+)  
- npm (Node Package Manager)  

### 2. Installation
```bash
# Clone repo
git clone <your-repo-url>
cd secure-evoting

# Install dependencies
npm install
