// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface IVerifier {
    function verifyProof(
        bytes calldata proof,
        uint256 root,
        uint256 nullifierHash,
        uint256 candidateId
    ) external view returns (bool);
}