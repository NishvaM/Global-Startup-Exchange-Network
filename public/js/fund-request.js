document.addEventListener('DOMContentLoaded', () => {
    // Check if user is logged in and is a startup
    const token = localStorage.getItem('token');
    const userType = localStorage.getItem('userType');
    
    if (!token || userType !== 'startup') {
        window.location.href = '/login.html';
        return;
    }

    // Handle fund request form submission
    const fundRequestForm = document.getElementById('fundRequestForm');
    if (fundRequestForm) {
        fundRequestForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData(fundRequestForm);
            const data = {
                amount: formData.get('amount'),
                purpose: formData.get('purpose'),
                timeline: formData.get('timeline'),
                equity: formData.get('equity')
            };

            // Handle file uploads
            const businessPlan = formData.get('businessPlan');
            const financialProjections = formData.get('financialProjections');

            // Create FormData for file upload
            const fileFormData = new FormData();
            fileFormData.append('businessPlan', businessPlan);
            fileFormData.append('financialProjections', financialProjections);

            try {
                // First upload the files
                const fileResponse = await fetch('/api/upload', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    },
                    body: fileFormData
                });

                const fileResult = await fileResponse.json();
                if (!fileResponse.ok) {
                    throw new Error(fileResult.error || 'File upload failed');
                }

                // Then submit the fund request with file references
                const response = await fetch('/api/fund-requests', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ...data,
                        businessPlanUrl: fileResult.businessPlanUrl,
                        financialProjectionsUrl: fileResult.financialProjectionsUrl
                    })
                });

                const result = await response.json();
                if (response.ok) {
                    alert('Funding request submitted successfully!');
                    fundRequestForm.reset();
                    loadFundingHistory(); // Refresh the funding history table
                } else {
                    alert(result.error || 'Failed to submit funding request');
                }
            } catch (error) {
                console.error('Error submitting fund request:', error);
                alert('An error occurred while submitting your funding request');
            }
        });
    }

    // Load funding history
    loadFundingHistory();

    // Handle logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            localStorage.removeItem('token');
            localStorage.removeItem('userType');
            window.location.href = '/login.html';
        });
    }
});

async function loadFundingHistory() {
    const token = localStorage.getItem('token');
    const fundingHistoryTable = document.getElementById('fundingHistoryTable');

    try {
        const response = await fetch('/api/fund-requests/history', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const requests = await response.json();
        if (response.ok) {
            fundingHistoryTable.innerHTML = requests.map(request => `
                <tr>
                    <td>${new Date(request.created_at).toLocaleDateString()}</td>
                    <td>$${request.amount.toLocaleString()}</td>
                    <td><span class="status-${request.status.toLowerCase()}">${request.status}</span></td>
                    <td>
                        <button class="btn btn-small" onclick="viewRequestDetails(${request.id})">View</button>
                        ${request.status === 'pending' ? `
                            <button class="btn btn-small btn-danger" onclick="cancelRequest(${request.id})">Cancel</button>
                        ` : ''}
                    </td>
                </tr>
            `).join('');
        } else {
            fundingHistoryTable.innerHTML = '<tr><td colspan="4">No funding requests found</td></tr>';
        }
    } catch (error) {
        console.error('Error loading funding history:', error);
        fundingHistoryTable.innerHTML = '<tr><td colspan="4">Error loading funding history</td></tr>';
    }
}

async function viewRequestDetails(requestId) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/fund-requests/${requestId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const request = await response.json();
        if (response.ok) {
            // Show request details in a modal
            showModal(`
                <h3>Funding Request Details</h3>
                <p><strong>Amount:</strong> $${request.amount.toLocaleString()}</p>
                <p><strong>Purpose:</strong> ${request.purpose}</p>
                <p><strong>Timeline:</strong> ${request.timeline} months</p>
                <p><strong>Equity Offered:</strong> ${request.equity}%</p>
                <p><strong>Status:</strong> ${request.status}</p>
                <p><strong>Submitted:</strong> ${new Date(request.created_at).toLocaleString()}</p>
                ${request.status === 'approved' ? `
                    <p><strong>Approved By:</strong> ${request.approved_by}</p>
                    <p><strong>Approved On:</strong> ${new Date(request.approved_at).toLocaleString()}</p>
                ` : ''}
                ${request.status === 'rejected' ? `
                    <p><strong>Rejection Reason:</strong> ${request.rejection_reason}</p>
                    <p><strong>Rejected On:</strong> ${new Date(request.rejected_at).toLocaleString()}</p>
                ` : ''}
            `);
        } else {
            alert('Error loading request details');
        }
    } catch (error) {
        console.error('Error viewing request details:', error);
        alert('Error loading request details');
    }
}

async function cancelRequest(requestId) {
    if (!confirm('Are you sure you want to cancel this funding request?')) {
        return;
    }

    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/fund-requests/${requestId}/cancel`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const result = await response.json();
        if (response.ok) {
            alert('Funding request cancelled successfully');
            loadFundingHistory(); // Refresh the table
        } else {
            alert(result.error || 'Failed to cancel funding request');
        }
    } catch (error) {
        console.error('Error cancelling request:', error);
        alert('Error cancelling funding request');
    }
}

function showModal(content) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            ${content}
            <button class="btn btn-primary" onclick="this.closest('.modal').remove()">Close</button>
        </div>
    `;
    document.body.appendChild(modal);
}