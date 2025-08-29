// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MockVerifier {
    // Mock verifier for testing
    // In production, this would be replaced with a real ZK-SNARK verifier
    
    mapping(bytes32 => bool) private validProofs;
    
    function verifyProof(
        bytes calldata proof,
        uint256 root,
        uint256 nullifierHash,
        uint256 candidateId
    ) external pure returns (bool) {
        // Mock verification - in production, this would verify actual ZK-SNARK
        // For now, we just check that all parameters are non-zero
        return proof.length > 0 && 
               root > 0 && 
               nullifierHash > 0 && 
               candidateId > 0;
    }
    
    // For testing: pre-approve certain proofs
    function addValidProof(bytes32 proofHash) external {
        validProofs[proofHash] = true;
    }
}