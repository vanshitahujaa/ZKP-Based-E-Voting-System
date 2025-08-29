class AdminDashboard {
    constructor() {
        this.apiUrl = window.location.origin;
        this.currentSection = 'dashboard';
        this.refreshInterval = null;
        this.init();
    }

    async init() {
        this.setupEventListeners();
        this.showSection('dashboard');
        await this.loadInitialData();
        this.startAutoRefresh();
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.showSection(section);
            });
        });

        // Refresh button
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshCurrentSection();
        });

        // Voting toggle
        document.getElementById('toggleVotingBtn').addEventListener('click', () => {
            this.toggleVoting();
        });

        // Add candidate
        document.getElementById('addCandidateBtn').addEventListener('click', () => {
            this.showAddCandidateForm();
        });

        document.getElementById('cancelAddBtn').addEventListener('click', () => {
            this.hideAddCandidateForm();
        });

        document.getElementById('candidateForm').addEventListener('submit', (e) => {
            this.handleAddCandidate(e);
        });

        // Export results
        document.getElementById('exportResultsBtn').addEventListener('click', () => {
            this.exportResults();
        });
    }

    showSection(sectionName) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${sectionName}"]`).classList.add('active');

        // Update content
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });
        document.getElementById(sectionName).classList.add('active');

        // Update page title
        const titles = {
            dashboard: 'Election Dashboard',
            candidates: 'Candidate Management',
            results: 'Election Results',
            voters: 'Voter Management',
            system: 'System Health'
        };
        document.getElementById('pageTitle').textContent = titles[sectionName];

        this.currentSection = sectionName;
        this.loadSectionData(sectionName);
    }

    async loadInitialData() {
        try {
            await Promise.all([
                this.loadElectionStatus(),
                this.loadSystemHealth()
            ]);
        } catch (error) {
            console.error('Failed to load initial data:', error);
            this.showNotification('Failed to load dashboard data', 'error');
        }
    }

    async loadSectionData(section) {
        switch (section) {
            case 'dashboard':
                await this.loadDashboardData();
                break;
            case 'candidates':
                await this.loadCandidates();
                break;
            case 'results':
                await this.loadResults();
                break;
            case 'voters':
                await this.loadVoterStats();
                break;
            case 'system':
                await this.loadSystemHealth();
                break;
        }
    }

    async loadDashboardData() {
        await Promise.all([
            this.loadElectionStatus(),
            this.loadRecentVotes()
        ]);
    }

    async loadElectionStatus() {
        try {
            const response = await fetch(`${this.apiUrl}/api/status`);
            const data = await response.json();

            if (data.success) {
                const status = data.status;
                
                // Update stats
                document.getElementById('totalVotes').textContent = status.totalVotes;
                document.getElementById('registeredVoters').textContent = status.registeredVoters;
                document.getElementById('candidateCount').textContent = status.candidateCount;
                
                // Calculate turnout rate
                const turnout = status.registeredVoters > 0 ? 
                    ((status.totalVotes / status.registeredVoters) * 100).toFixed(1) : 0;
                document.getElementById('turnoutRate').textContent = `${turnout}%`;

                // Update voting status
                const votingStatusEl = document.getElementById('votingStatus');
                votingStatusEl.textContent = status.votingActive ? 'Active' : 'Inactive';
                votingStatusEl.className = `status-badge ${status.votingActive ? 'active' : 'inactive'}`;

                // Update toggle button
                const toggleBtn = document.getElementById('toggleVotingBtn');
                toggleBtn.innerHTML = `
                    <i class="fas fa-power-off"></i>
                    ${status.votingActive ? 'Stop Voting' : 'Start Voting'}
                `;

                // Update election info
                document.getElementById('electionId').textContent = status.electionId;
                document.getElementById('merkleRoot').textContent = 
                    status.merkleRoot.slice(0, 20) + '...';
            }
        } catch (error) {
            console.error('Failed to load election status:', error);
        }
    }

    async loadRecentVotes() {
        try {
            const response = await fetch(`${this.apiUrl}/api/events/votes`);
            const data = await response.json();

            const container = document.getElementById('recentVotes');
            
            if (data.success && data.recentVotes.length > 0) {
                container.innerHTML = data.recentVotes.map(vote => `
                    <div class="activity-item">
                        <div class="activity-info">
                            <strong>Vote cast for Candidate ${vote.candidateId}</strong>
                            <div class="activity-time">${new Date(vote.timestamp).toLocaleString()}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                container.innerHTML = '<div class="loading">No recent votes</div>';
            }
        } catch (error) {
            console.error('Failed to load recent votes:', error);
            document.getElementById('recentVotes').innerHTML = 
                '<div class="loading">Failed to load recent votes</div>';
        }
    }

    async loadCandidates() {
        try {
            const response = await fetch(`${this.apiUrl}/api/candidates`);
            const data = await response.json();

            const container = document.getElementById('candidatesList');
            
            if (data.success && data.candidates.length > 0) {
                container.innerHTML = `
                    <table class="table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Votes</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.candidates.map(candidate => `
                                <tr>
                                    <td>${candidate.id}</td>
                                    <td>${candidate.name}</td>
                                    <td>${candidate.votes}</td>
                                    <td>
                                        <button class="btn btn-sm btn-secondary" onclick="adminDash.viewCandidate('${candidate.id}')">
                                            <i class="fas fa-eye"></i>
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
            } else {
                container.innerHTML = '<div class="loading">No candidates added yet</div>';
            }
        } catch (error) {
            console.error('Failed to load candidates:', error);
            document.getElementById('candidatesList').innerHTML = 
                '<div class="loading">Failed to load candidates</div>';
        }
    }

    async loadResults() {
        try {
            const response = await fetch(`${this.apiUrl}/api/results`);
            const data = await response.json();

            const container = document.getElementById('resultsChart');
            
            if (data.success && data.results.length > 0) {
                const maxVotes = Math.max(...data.results.map(r => r.votes));
                
                container.innerHTML = `
                    <div class="results-summary">
                        <h4>Total Votes: ${data.totalVotes}</h4>
                    </div>
                    <div class="results-list">
                        ${data.results.map((result, index) => `
                            <div class="result-item">
                                <div class="result-candidate">
                                    ${index + 1}. ${result.name}
                                </div>
                                <div class="result-bar">
                                    <div class="result-fill" style="width: ${maxVotes > 0 ? (result.votes / maxVotes) * 100 : 0}%"></div>
                                </div>
                                <div class="result-stats">
                                    <div class="result-votes">${result.votes} votes</div>
                                    <div class="result-percentage">${result.percentage}%</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            } else {
                container.innerHTML = '<div class="loading">No votes cast yet</div>';
            }
        } catch (error) {
            console.error('Failed to load results:', error);
            document.getElementById('resultsChart').innerHTML = 
                '<div class="loading">Failed to load results</div>';
        }
    }

    async loadVoterStats() {
        try {
            const response = await fetch(`${this.apiUrl}/api/status`);
            const data = await response.json();

            if (data.success) {
                const status = data.status;
                document.getElementById('voterRegistered').textContent = status.registeredVoters;
                document.getElementById('voterVoted').textContent = status.totalVotes;
                document.getElementById('voterPending').textContent = 
                    Math.max(0, status.registeredVoters - status.totalVotes);
            }
        } catch (error) {
            console.error('Failed to load voter stats:', error);
        }
    }

    async loadSystemHealth() {
        try {
            const response = await fetch(`${this.apiUrl}/api/health`);
            const data = await response.json();

            const container = document.getElementById('systemHealth');
            
            if (data.success) {
                const health = data.health;
                container.innerHTML = `
                    <div class="health-section">
                        <h4>Blockchain</h4>
                        <div class="health-item">
                            <span>Status:</span>
                            <span class="health-status ${health.blockchain.connected ? 'online' : 'offline'}">
                                ${health.blockchain.connected ? 'Connected' : 'Disconnected'}
                            </span>
                        </div>
                        <div class="health-item">
                            <span>Block Number:</span>
                            <span>${health.blockchain.blockNumber}</span>
                        </div>
                        <div class="health-item">
                            <span>Admin Balance:</span>
                            <span>${health.blockchain.adminBalance} ETH</span>
                        </div>
                    </div>
                    <div class="health-section">
                        <h4>Services</h4>
                        <div class="health-item">
                            <span>Issuer Service:</span>
                            <span class="health-status ${health.services.issuer ? 'online' : 'offline'}">
                                ${health.services.issuer ? 'Online' : 'Offline'}
                            </span>
                        </div>
                    </div>
                    <div class="health-section">
                        <h4>Smart Contract</h4>
                        <div class="health-item">
                            <span>Address:</span>
                            <span class="mono">${health.contract.address}</span>
                        </div>
                        <div class="health-item">
                            <span>Election ID:</span>
                            <span>${health.contract.electionId}</span>
                        </div>
                    </div>
                `;

                // Update system status indicator
                const allOnline = health.blockchain.connected && health.services.issuer;
                const statusEl = document.getElementById('systemStatus');
                statusEl.className = allOnline ? 'status-indicator' : 'status-indicator error';
                statusEl.innerHTML = `
                    <i class="fas fa-circle"></i>
                    <span>${allOnline ? 'System Online' : 'System Issues'}</span>
                `;
            }
        } catch (error) {
            console.error('Failed to load system health:', error);
            const statusEl = document.getElementById('systemStatus');
            statusEl.className = 'status-indicator error';
            statusEl.innerHTML = `
                <i class="fas fa-circle"></i>
                <span>System Error</span>
            `;
        }
    }

    async toggleVoting() {
        try {
            // Get current status
            const statusResponse = await fetch(`${this.apiUrl}/api/status`);
            const statusData = await statusResponse.json();
            
            if (!statusData.success) {
                throw new Error('Failed to get current status');
            }

            const newStatus = !statusData.status.votingActive;
            
            const response = await fetch(`${this.apiUrl}/api/voting/toggle`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ active: newStatus })
            });

            const data = await response.json();
            
            if (data.success) {
                this.showNotification(data.message, 'success');
                await this.loadElectionStatus();
            } else {
                throw new Error(data.error);
            }
        } catch (error) {
            console.error('Failed to toggle voting:', error);
            this.showNotification('Failed to toggle voting status', 'error');
        }
    }

    showAddCandidateForm() {
        document.getElementById('addCandidateForm').style.display = 'block';
        document.getElementById('candidateId').focus();
    }

    hideAddCandidateForm() {
        document.getElementById('addCandidateForm').style.display = 'none';
        document.getElementById('candidateForm').reset();
    }

    async handleAddCandidate(event) {
        event.preventDefault();
        
        const id = document.getElementById('candidateId').value;
        const name = document.getElementById('candidateName').value;

        try {
            const response = await fetch(`${this.apiUrl}/api/candidates`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ id: parseInt(id), name })
            });

            const data = await response.json();
            
            if (data.success) {
                this.showNotification('Candidate added successfully', 'success');
                this.hideAddCandidateForm();
                await this.loadCandidates();
                await this.loadElectionStatus(); // Update candidate count
            } else {
                throw new Error(data.error);
            }
        } catch (error) {
            console.error('Failed to add candidate:', error);
            this.showNotification('Failed to add candidate', 'error');
        }
    }

    async exportResults() {
        try {
            const response = await fetch(`${this.apiUrl}/api/results`);
            const data = await response.json();
            
            if (data.success) {
                const csvContent = this.generateCSV(data.results, data.totalVotes);
                this.downloadCSV(csvContent, 'election-results.csv');
                this.showNotification('Results exported successfully', 'success');
            }
        } catch (error) {
            console.error('Failed to export results:', error);
            this.showNotification('Failed to export results', 'error');
        }
    }

    generateCSV(results, totalVotes) {
        const headers = ['Rank', 'Candidate Name', 'Votes', 'Percentage'];
        const rows = results.map((result, index) => [
            index + 1,
            `"${result.name}"`,
            result.votes,
            `${result.percentage}%`
        ]);
        
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(',')),
            '',
            `Total Votes,${totalVotes}`,
            `Generated,${new Date().toISOString()}`
        ].join('\n');
        
        return csvContent;
    }

    downloadCSV(content, filename) {
        const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    viewCandidate(candidateId) {
        this.showNotification(`Viewing details for candidate ${candidateId}`, 'info');
    }

    startAutoRefresh() {
        this.refreshInterval = setInterval(() => {
            this.refreshCurrentSection();
        }, 30000); // Refresh every 30 seconds
    }

    async refreshCurrentSection() {
        const refreshBtn = document.getElementById('refreshBtn');
        const icon = refreshBtn.querySelector('i');
        
        icon.style.animation = 'spin 1s linear infinite';
        
        try {
            await this.loadSectionData(this.currentSection);
        } finally {
            setTimeout(() => {
                icon.style.animation = '';
            }, 1000);
        }
    }

    showNotification(message, type = 'info') {
        const notification = document.getElementById('notification');
        const icon = notification.querySelector('.notification-icon');
        const messageEl = notification.querySelector('.notification-message');
        
        // Set icon based on type
        const icons = {
            success: 'fas fa-check-circle',
            error: 'fas fa-exclamation-circle',
            info: 'fas fa-info-circle'
        };
        
        icon.className = `notification-icon ${icons[type]}`;
        messageEl.textContent = message;
        notification.className = `notification ${type} show`;
        
        // Auto hide after 5 seconds
        setTimeout(() => {
            notification.classList.remove('show');
        }, 5000);
    }
}

// Initialize dashboard when DOM is loaded
let adminDash;
document.addEventListener('DOMContentLoaded', () => {
    adminDash = new AdminDashboard();
});
