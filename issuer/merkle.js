const crypto = require("crypto");

class MerkleTree {
  constructor() {
    this.commitments = [];
    this.tree = [];
  }
  
  addCommitment(commitment) {
    this.commitments.push(commitment);
    this.buildTree();
    return commitment;
  }
  
  buildTree() {
    if (this.commitments.length === 0) {
      this.tree = [];
      return;
    }
    
    // Build tree level by level
    let currentLevel = this.commitments.map(c => 
      BigInt("0x" + c)
    );
    
    this.tree = [currentLevel];
    
    while (currentLevel.length > 1) {
      const nextLevel = [];
      for (let i = 0; i < currentLevel.length; i += 2) {
        const left = currentLevel[i];
        const right = currentLevel[i + 1] || currentLevel[i];
        const combined = this.hash(left, right);
        nextLevel.push(combined);
      }
      this.tree.push(nextLevel);
      currentLevel = nextLevel;
    }
  }
  
  hash(left, right) {
    const combined = left.toString() + right.toString();
    const hash = crypto.createHash("sha256").update(combined).digest("hex");
    return BigInt("0x" + hash);
  }
  
  getRoot() {
    if (this.tree.length === 0) return BigInt(0);
    return this.tree[this.tree.length - 1][0];
  }
  
  getProof(commitment) {
    const index = this.commitments.indexOf(commitment);
    if (index === -1) return null;
    
    const proof = [];
    let currentIndex = index;
    
    for (let level = 0; level < this.tree.length - 1; level++) {
      const isLeft = currentIndex % 2 === 0;
      const siblingIndex = isLeft ? currentIndex + 1 : currentIndex - 1;
      
      if (siblingIndex < this.tree[level].length) {
        proof.push({
          value: this.tree[level][siblingIndex].toString(),
          isLeft: !isLeft
        });
      }
      
      currentIndex = Math.floor(currentIndex / 2);
    }
    
    return proof;
  }
  
  getCommitmentCount() {
    return this.commitments.length;
  }
}

// Single instance
const merkleTree = new MerkleTree();

module.exports = merkleTree;