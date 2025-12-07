// Campus Hive - QR Code Generation and Login functionality

class CampusQR {
    constructor() {
        this.qrCode = null;
        this.refreshInterval = null;
        this.expiryTimer = null;
        this.pollingInterval = null; // Add pollingInterval
        this.init();
    }

    init() {
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Generate QR code button
        const generateBtn = document.getElementById('generateQRBtn');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => this.generateQRCode());
        }

        // Refresh QR code button
        const refreshBtn = document.getElementById('refreshQRBtn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.generateQRCode());
        }

        // Close QR modal
        const closeBtn = document.getElementById('closeQRModal');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => this.closeQRModal());
        }

        // Auto-generate QR if modal is already open
        const qrModal = document.getElementById('qrModal');
        if (qrModal && !qrModal.classList.contains('hidden')) {
            this.generateQRCode();
        }
    }

    async generateQRCode() {
        try {
            this.showLoading();
            
            // Request QR token from server
            const response = await fetch('/generate_qr', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }

            // Display QR code
            await this.displayQRCode(data);
            
            // Start countdown timer
            this.startExpiryTimer(data.expires_in);
            
            // Show success message
            this.showMessage('QR code generated successfully!', 'success');

        } catch (error) {
            console.error('Error generating QR code:', error);
            this.showMessage('Failed to generate QR code. Please try again.', 'error');
            this.hideLoading();
        }
    }

    startPolling(token) {
        // Clear any existing polling interval
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
        }

        this.pollingInterval = setInterval(async () => {
            try {
                const response = await fetch(`/check_qr_status/${token}`);
                const data = await response.json();

                if (data.status === 'used') {
                    // QR code has been used, redirect to dashboard
                    this.stopPolling();
                    this.closeQRModal();
                    window.location.href = '/dashboard'; // Redirect to dashboard or appropriate page
                } else if (data.status === 'expired' || data.status === 'invalid') {
                    // QR code expired or invalid, stop polling and handle expiry on client side
                    this.stopPolling();
                    this.handleQRExpiry();
                }
            } catch (error) {
                console.error('Error polling QR status:', error);
                this.stopPolling(); // Stop polling on error
            }
        }, 3000); // Poll every 3 seconds
    }

    stopPolling() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
    }

    async displayQRCode(data) {
        const qrContainer = document.getElementById('qrCodeContainer');
        const qrInfo = document.getElementById('qrInfo');
        
        if (!qrContainer) {
            console.error('QR container not found');
            return;
        }

        // Clear previous QR code
        qrContainer.innerHTML = '';

        // Destroy existing QRCode.js instance if it exists
        if (this.qrCode) {
            this.qrCode.clear(); // Clear the QR code
            this.qrCode.makeCode(''); // Clear the data
            this.qrCode = null; // Dereference the instance
        }

        try {
            // Use QRCode.js library from CDN
            if (typeof QRCode !== 'undefined') {
                this.qrCode = new QRCode(qrContainer, {
                    text: data.qr_url,
                    width: 256,
                    height: 256,
                    colorDark: "#000000",
                    colorLight: "#ffffff",
                    correctLevel: QRCode.CorrectLevel.M
                              });
            } else if (typeof qrcode !== 'undefined') {
                // Use qrcode library from CDN
                const canvas = document.createElement('canvas');
                qrContainer.appendChild(canvas);
                qrcode.toCanvas(canvas, data.qr_url, {
                    width: 256,
                    margin: 2,
                    color: {
                        dark: '#000000',
                        light: '#ffffff'
                    }
                });
            } else {
                // Fallback: Use a QR code API service
                const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(data.qr_url)}`;
                const img = document.createElement('img');
                img.src = qrApiUrl;
                img.alt = 'QR Code for Campus Hive Login';
                img.className = 'w-64 h-64 mx-auto border border-gray-200 rounded-lg';
                qrContainer.appendChild(img);
            }

            // Update info section
            if (qrInfo) {
                qrInfo.innerHTML = `
                    <div class="text-center space-y-2">
                        <p class="text-sm text-gray-600 dark:text-gray-400">
                            Scan this QR code with your mobile device to login quickly
                        </p>
                        <div class="flex items-center justify-center space-x-2 text-sm">
                            <i data-feather="clock" class="w-4 h-4 text-yellow-600"></i>
                            <span class="text-yellow-600">Expires in: <span id="qrExpiry">${this.formatTime(data.expires_in)}</span></span>
                        </div>
                        <div class="flex items-center justify-center space-x-4 mt-4">
                            <button id="refreshQRBtn" class="flex items-center space-x-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                                <i data-feather="refresh-cw" class="w-4 h-4"></i>
                                <span>Refresh</span>
                            </button>
                            <button onclick="navigator.clipboard?.writeText('${data.qr_url}')" class="flex items-center space-x-2 px-4 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors">
                                <i data-feather="copy" class="w-4 h-4"></i>
                                <span>Copy Link</span>
                            </button>
                        </div>
                    </div>
                `;
                
                // Re-attach event listener for refresh button
                const newRefreshBtn = qrInfo.querySelector('#refreshQRBtn');
                if (newRefreshBtn) {
                    newRefreshBtn.addEventListener('click', () => this.generateQRCode());
                }
            }

            // Replace feather icons
            if (typeof feather !== 'undefined') {
                feather.replace();
            }

            this.hideLoading();

        } catch (error) {
            console.error('Error displaying QR code:', error);
            this.showQRError('Failed to display QR code');
        }
    }

    startExpiryTimer(expiresIn) {
        // Clear existing timer
        if (this.expiryTimer) {
            clearInterval(this.expiryTimer);
        }

        let remainingTime = expiresIn;
        const expiryElement = document.getElementById('qrExpiry');

        this.expiryTimer = setInterval(() => {
            remainingTime--;
            
            if (expiryElement) {
                expiryElement.textContent = this.formatTime(remainingTime);
                
                // Change color as it gets closer to expiry
                if (remainingTime <= 60) {
                    expiryElement.className = 'text-red-600 font-medium';
                } else if (remainingTime <= 180) {
                    expiryElement.className = 'text-yellow-600';
                }
            }

            if (remainingTime <= 0) {
                clearInterval(this.expiryTimer);
                this.handleQRExpiry();
            }
        }, 1000);

        // Start polling for QR login status
        this.startPolling(data.token);
    }

    handleQRExpiry() {
        this.stopPolling(); // Stop polling when QR expires
        const qrContainer = document.getElementById('qrCodeContainer');
        const qrInfo = document.getElementById('qrInfo');

        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="flex flex-col items-center justify-center h-64 text-gray-400">
                    <i data-feather="clock" class="w-16 h-16 mb-4"></i>
                    <p class="text-lg font-medium">QR Code Expired</p>
                    <p class="text-sm mt-2">Please generate a new QR code</p>
                </div>
            `;
        }

        if (qrInfo) {
            qrInfo.innerHTML = `
                <div class="text-center">
                    <button onclick="window.campusQR.generateQRCode()" 
                            class="flex items-center space-x-2 px-6 py-3 mx-auto bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                        <i data-feather="refresh-cw" class="w-5 h-5"></i>
                        <span>Generate New QR Code</span>
                    </button>
                </div>
            `;
        }

        if (typeof feather !== 'undefined') {
            feather.replace();
        }

        this.showMessage('QR code has expired. Please generate a new one.', 'warning');
    }

    formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }

    showLoading() {
        const qrContainer = document.getElementById('qrCodeContainer');
        const qrInfo = document.getElementById('qrInfo');
        
        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="flex flex-col items-center justify-center h-64">
                    <div class="spinner mb-4"></div>
                    <p class="text-gray-600 dark:text-gray-400">Generating QR code...</p>
                </div>
            `;
        }

        if (qrInfo) {
            qrInfo.innerHTML = '';
        }
    }

    hideLoading() {
        // Loading is hidden when QR code is displayed
    }

    showQRError(message) {
        const qrContainer = document.getElementById('qrCodeContainer');
        
        if (qrContainer) {
            qrContainer.innerHTML = `
                <div class="flex flex-col items-center justify-center h-64 text-red-600">
                    <i data-feather="alert-circle" class="w-16 h-16 mb-4"></i>
                    <p class="text-lg font-medium">Error</p>
                    <p class="text-sm mt-2 text-center">${message}</p>
                    <button onclick="window.campusQR.generateQRCode()" 
                            class="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                        Try Again
                    </button>
                </div>
            `;
            
            if (typeof feather !== 'undefined') {
                feather.replace();
            }
        }
    }

    showMessage(message, type = 'info') {
        // Use the main app's notification system if available
        if (window.campusHive) {
            window.campusHive.showNotification(message, type);
        } else {
            // Fallback to console
            console.log(`${type.toUpperCase()}: ${message}`);
        }
    }

    openQRModal() {
        const modal = document.getElementById('qrModal');
        if (modal) {
            modal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            
            // Generate QR code when modal opens
            setTimeout(() => this.generateQRCode(), 100);
        }
    }

    closeQRModal() {
        const modal = document.getElementById('qrModal');
        if (modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
            
            // Clear timers
            if (this.expiryTimer) {
                clearInterval(this.expiryTimer);
                this.expiryTimer = null;
            }
            this.stopPolling();
            
            // Clear QR code
            const qrContainer = document.getElementById('qrCodeContainer');
            if (qrContainer) {
                qrContainer.innerHTML = '';
            }
        }
    }

    // Static method to create a shareable QR code for campus access
    static async createCampusAccessQR() {
        try {
            const campusUrl = `${window.location.origin}/login`;
            const qrData = {
                type: 'campus_access',
                url: campusUrl,
                timestamp: Date.now()
            };

            return JSON.stringify(qrData);
        } catch (error) {
            console.error('Error creating campus access QR:', error);
            return null;
        }
    }

    // Method to scan QR codes (if camera access is available)
    async startQRScanner() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            this.showMessage('Camera access is not available on this device', 'error');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: 'environment' // Use back camera if available
                } 
            });
            
            // This would integrate with a QR scanning library
            // For now, we'll just show a placeholder
            this.showMessage('QR scanner is not implemented yet', 'info');
            
            // Stop the stream
            stream.getTracks().forEach(track => track.stop());
            
        } catch (error) {
            console.error('Error accessing camera:', error);
            this.showMessage('Failed to access camera for QR scanning', 'error');
        }
    }

    // Cleanup method
    destroy() {
        if (this.expiryTimer) {
            clearInterval(this.expiryTimer);
        }
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
    }
}

// Initialize QR functionality when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.campusQR = new CampusQR();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.campusQR) {
        window.campusQR.destroy();
    }
});

// Utility function to copy QR link to clipboard
async function copyQRLink(url) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            if (window.campusHive) {
                window.campusHive.showNotification('QR link copied to clipboard!', 'success');
            }
        } else {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = url;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            
            if (window.campusHive) {
                window.campusHive.showNotification('QR link copied to clipboard!', 'success');
            }
        }
    } catch (error) {
        console.error('Failed to copy QR link:', error);
        if (window.campusHive) {
            window.campusHive.showNotification('Failed to copy link', 'error');
        }
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CampusQR;
}
