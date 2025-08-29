class VotingApp {
    constructor() {
        this.issuerUrl = 'http://localhost:3001';
        this.adminUrl = 'http://localhost:3002';
        this.selectedCandidate = null;
        this.voterCredential = null;
        this.init();
    }

    async init() {
        await this.loadElectionStatus();
        this.setupEventListeners();
        this.checkRegistrationStatus();
    }

    setupEventListeners() {
        // Registration form
        const registrationForm = document.getElementById('registrationForm');
        registrationForm.addEventListener('submit', this.handleRegistration.bind(this));

        // Vote submission
        const submitVoteBtn = document.getElementById('submitVote');
        submitVoteBtn.addEventListener('click', this.handleVoteSubmission.bind(this));

        // Refresh status periodically
        setInterval(() => this.loadElectionStatus(), 10000); // Every 10 seconds
    }

    checkRegistrationStatus() {
        const credential = localStorage.getItem('voterCredential');
        if (credential) {
            this.voterCredential = JSON.parse(credential);
            this.showVotingSection();
        }
    }

    async handleRegistration(event) {
        event.preventDefault();
        
        const aadhaar = document.getElementById('aadhaar').value;
        const biometric = document.getElementById('biometric').value;
        const resultDiv = document.getElementById('registrationResult');

        if (!aadhaar || !biometric) {
            this.showError(resultDiv, 'Please fill all required fields');
            return;
        }

        if (!/^\d{12}$/.test(aadhaar)) {
            this.showError(resultDiv, 'Aadhaar must be exactly 12 digits');
            return;
        }

        this.showLoading(resultDiv, 'Registering voter...');

        try {
            const response = await fetch(`${this.issuerUrl}/api/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ aadhaar, biometric })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                this.voterCredential = data.credential;
                localStorage.setItem('voterCredential', JSON.stringify(this.voterCredential));
                
                this.showSuccess(resultDiv, 'Registration successful! You can now vote.');
                this.showVotingSection();
                
                // Clear form
                document.getElementById('registrationForm').reset();
            } else {
                this.showError(resultDiv, data.error || 'Registration failed');
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showError(resultDiv, 'Network error. Please try again.');
        }
    }

    async showVotingSection() {
        const votingSection = document.getElementById('voting');
        votingSection.style.display = 'block';
        
        await this.loadCandidates();
    }

    async loadCandidates() {
        try {
            const response = await fetch(`${this.adminUrl}/api/candidates`);
            const data = await response.json();

            if (data.success) {
                this.renderCandidates(data.candidates);
            }
        } catch (error) {
            console.error('Failed to load candidates:', error);
        }
    }

    renderCandidates(candidates) {
        const candidatesGrid = document.getElementById('candidates');
        candidatesGrid.innerHTML = '';

        candidates.forEach(candidate => {
            const candidateCard = document.createElement('div');
            candidateCard.className = 'candidate-card';
            candidateCard.innerHTML = `
                <input type="radio" name="candidate" value="${candidate.id}" id="candidate-${candidate.id}">
                <label for="candidate-${candidate.id}" class="candidate-label">
                    <div class="candidate-name">${candidate.name}</div>
                    <div class="candidate-votes">Votes: ${candidate.votes}</div>
                </label>
            `;

            candidateCard.addEventListener('click', (event) => {
                this.selectCandidate(candidate.id, event.currentTarget);
            });

            candidatesGrid.appendChild(candidateCard);
        });
    }

    selectCandidate(candidateId, cardElement) {
        this.selectedCandidate = candidateId;
        const submitBtn = document.getElementById('submitVote');
        submitBtn.disabled = false;

        // Update visual selection
        document.querySelectorAll('.candidate-card').forEach(card => {
            card.classList.remove('selected');
        });
        cardElement.classList.add('selected');
        
        // Also update the radio button
        const radioButton = cardElement.querySelector('input[type="radio"]');
        if (radioButton) {
            radioButton.checked = true;
        }
    }

    async handleVoteSubmission() {
        if (!this.selectedCandidate || !this.voterCredential) {
            alert('Please select a candidate and ensure you are registered');
            return;
        }

        const resultDiv = document.getElementById('votingResult');
        this.showLoading(resultDiv, 'Submitting vote...');

        try {
            // Generate nullifier hash (simplified for demo)
            const nullifierHash = this.generateNullifierHash(
                this.voterCredential.secret, 
                this.selectedCandidate
            );

            // Create mock proof (in production, this would be a ZK-SNARK proof)
            const proof = this.generateMockProof(
                this.voterCredential.commitment,
                nullifierHash,
                this.selectedCandidate
            );

            const response = await fetch(`${this.adminUrl}/api/vote`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    proof,
                    nullifierHash,
                    candidateId: this.selectedCandidate
                })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                this.showSuccess(resultDiv, 'Vote cast successfully!');
                
                // Disable voting after successful submission
                document.getElementById('voting').style.display = 'none';
                localStorage.setItem('hasVoted', 'true');
                
                // Refresh status
                await this.loadElectionStatus();
            } else {
                this.showError(resultDiv, data.error || 'Failed to cast vote');
            }
        } catch (error) {
            console.error('Voting error:', error);
            this.showError(resultDiv, 'Network error. Please try again.');
        }
    }

    generateNullifierHash(secret, candidateId) {
        // Simplified nullifier generation (in production, use proper crypto)
        const combined = secret + candidateId.toString();
        return this.simpleHash(combined);
    }

    generateMockProof(commitment, nullifierHash, candidateId) {
        // Mock proof generation (in production, this would be a ZK-SNARK)
        const proofData = {
            commitment,
            nullifierHash,
            candidateId,
            timestamp: Date.now()
        };
        return '0x' + Buffer.from(JSON.stringify(proofData)).toString('hex');
    }

    simpleHash(input) {
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
            const char = input.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash);
    }

    async loadElectionStatus() {
        try {
            const response = await fetch(`${this.adminUrl}/api/status`);
            const data = await response.json();

            if (data.success) {
                document.getElementById('votingStatus').textContent = 
                    data.status.votingActive ? 'Active' : 'Inactive';
                document.getElementById('totalVotes').textContent = data.status.totalVotes;
                document.getElementById('registeredVoters').textContent = data.status.registeredVoters;

                // Hide voting section if voting is not active
                if (!data.status.votingActive) {
                    const votingSection = document.getElementById('voting');
                    if (votingSection.style.display !== 'none') {
                        votingSection.style.display = 'none';
                    }
                }
            }
        } catch (error) {
            console.error('Failed to load election status:', error);
            document.getElementById('votingStatus').textContent = 'Error';
        }
    }

    showLoading(element, message) {
        element.innerHTML = `
            <div class="alert alert-info">
                <div class="spinner"></div>
                ${message}
            </div>
        `;
    }

    showSuccess(element, message) {
        element.innerHTML = `
            <div class="alert alert-success">
                ✅ ${message}
            </div>
        `;
    }

    showError(element, message) {
        element.innerHTML = `
            <div class="alert alert-error">
                ❌ ${message}
            </div>
        `;
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new VotingApp();
});

// Check if user has already voted
if (localStorage.getItem('hasVoted')) {
    document.addEventListener('DOMContentLoaded', () => {
        const votingSection = document.getElementById('voting');
        if (votingSection) {
            votingSection.style.display = 'none';
        }
        
        const registrationSection = document.getElementById('registration');
        if (registrationSection) {
            registrationSection.innerHTML = `
                <h2>Vote Already Cast</h2>
                <p>You have already participated in this election. Thank you for voting!</p>
            `;
        }
    });
}
