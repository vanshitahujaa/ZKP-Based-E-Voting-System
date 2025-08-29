// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./interfaces/Verifier.sol";

contract Voting {
    // State variables
    IVerifier public verifier;
    address public admin;
    address public issuer;
    
    uint256 public electionId;
    uint256 public merkleRoot;
    bool public votingActive;
    
    mapping(uint256 => bool) public nullifierUsed;
    mapping(uint256 => uint256) public votes;
    mapping(uint256 => string) public candidates;
    
    uint256[] public candidateIds;
    uint256 public totalVotes;
    
    // Events
    event VoteCast(uint256 indexed candidateId, uint256 nullifierHash, uint256 timestamp);
    event MerkleRootUpdated(uint256 newRoot, uint256 timestamp);
    event CandidateAdded(uint256 indexed candidateId, string name);
    event VotingStatusChanged(bool active);
    event IssuerUpdated(address newIssuer);
    
    // Modifiers
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this");
        _;
    }
    
    modifier onlyIssuer() {
        require(msg.sender == issuer, "Only issuer can call this");
        _;
    }
    
    modifier votingIsActive() {
        require(votingActive, "Voting is not active");
        _;
    }
    
    constructor(address _verifier, address _issuer, uint256 _electionId) {
        admin = msg.sender;
        verifier = IVerifier(_verifier);
        issuer = _issuer;
        electionId = _electionId;
        votingActive = false;
    }
    
    // Admin functions
    function addCandidate(uint256 _candidateId, string memory _name) external onlyAdmin {
        require(bytes(candidates[_candidateId]).length == 0, "Candidate already exists");
        candidates[_candidateId] = _name;
        candidateIds.push(_candidateId);
        emit CandidateAdded(_candidateId, _name);
    }
    
    function setVotingStatus(bool _active) external onlyAdmin {
        votingActive = _active;
        emit VotingStatusChanged(_active);
    }
    
    function updateIssuer(address _newIssuer) external onlyAdmin {
        issuer = _newIssuer;
        emit IssuerUpdated(_newIssuer);
    }
    
    // Issuer functions
    function updateMerkleRoot(uint256 _newRoot) external onlyIssuer {
        merkleRoot = _newRoot;
        emit MerkleRootUpdated(_newRoot, block.timestamp);
    }
    
    // Voting function
    function castVote(
        bytes calldata proof,
        uint256 nullifierHash,
        uint256 candidateId
    ) external votingIsActive {
        // Check nullifier hasn't been used
        require(!nullifierUsed[nullifierHash], "Vote already cast");
        
        // Check candidate exists
        require(bytes(candidates[candidateId]).length > 0, "Invalid candidate");
        
        // Verify the ZK proof
        bool valid = verifier.verifyProof(proof, merkleRoot, nullifierHash, candidateId);
        require(valid, "Invalid proof");
        
        // Record the vote
        nullifierUsed[nullifierHash] = true;
        votes[candidateId]++;
        totalVotes++;
        
        emit VoteCast(candidateId, nullifierHash, block.timestamp);
    }
    
    // View functions
    function getVotes(uint256 candidateId) external view returns (uint256) {
        return votes[candidateId];
    }
    
    function getAllCandidates() external view returns (uint256[] memory ids, string[] memory names, uint256[] memory voteCounts) {
        uint256 length = candidateIds.length;
        ids = new uint256[](length);
        names = new string[](length);
        voteCounts = new uint256[](length);
        
        for (uint256 i = 0; i < length; i++) {
            ids[i] = candidateIds[i];
            names[i] = candidates[candidateIds[i]];
            voteCounts[i] = votes[candidateIds[i]];
        }
        
        return (ids, names, voteCounts);
    }
    
    function getElectionStatus() external view returns (
        uint256 _electionId,
        bool _votingActive,
        uint256 _totalVotes,
        uint256 _merkleRoot,
        uint256 _candidateCount
    ) {
        return (electionId, votingActive, totalVotes, merkleRoot, candidateIds.length);
    }
}