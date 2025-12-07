// Campus Hive - SSE Disabled for Performance

class CampusSSE {
    constructor() {
        // SSE completely disabled
    }

    init() {
        // No SSE functionality
    }

    isUserAuthenticated() {
        // Check if user is logged in (you can modify this based on your auth implementation)
        return document.body.dataset.userId !== undefined;
    }

    connect() {
        if (this.eventSource) {
            this.eventSource.close();
        }

        try {
            const lastSeen = localStorage.getItem('campus_hive_last_seen') || '0';
            const url = `/sse?last_seen=${lastSeen}`;
            
            this.eventSource = new EventSource(url);
            
            this.eventSource.onopen = () => {
                console.log('SSE connection established');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                this.reconnectDelay = 1000;
                this.updateConnectionStatus(true);
            };

            this.eventSource.onmessage = (event) => {
                this.handleMessage(event);
            };

            this.eventSource.onerror = (error) => {
                console.error('SSE connection error:', error);
                this.isConnected = false;
                this.updateConnectionStatus(false);
                this.handleConnectionError();
            };

        } catch (error) {
            console.error('Failed to establish SSE connection:', error);
            this.scheduleReconnect();
        }
    }

    handleMessage(event) {
        try {
            const data = JSON.parse(event.data);
            this.processMessage(data);
        } catch (error) {
            console.error('Error parsing SSE message:', error);
        }
    }

    processMessage(data) {
        // Update last seen timestamp
        if (data.timestamp) {
            localStorage.setItem('campus_hive_last_seen', data.timestamp.toString());
        }

        // Route messages to appropriate handlers
        switch (data.type) {
            case 'announcement':
                this.handleAnnouncement(data);
                break;
            case 'forum_post':
                this.handleForumPost(data);
                break;
            case 'material_upload':
                this.handleMaterialUpload(data);
                break;
            case 'user_activity':
                this.handleUserActivity(data);
                break;
            case 'system_alert':
                this.handleSystemAlert(data);
                break;
            case 'heartbeat':
                this.handleHeartbeat(data);
                break;
            default:
                console.debug('Unknown SSE message type:', data.type);
        }

        // Trigger custom event listeners
        this.triggerListener(data.type, data);
    }

    handleAnnouncement(data) {
        // Show notification for new announcements
        this.showNotification({
            title: 'New Announcement',
            message: data.title,
            type: 'info',
            icon: 'megaphone',
            action: {
                text: 'View',
                url: '/announcements'
            }
        });

        // Update announcement badge if visible
        this.updateBadge('announcements', '+1');
        
        // Add to announcements list if on announcements page
        if (window.location.pathname === '/announcements') {
            this.addAnnouncementToList(data);
        }
    }

    handleForumPost(data) {
        // Show notification for new forum posts
        this.showNotification({
            title: 'New Forum Post',
            message: `${data.author}: ${data.title}`,
            type: 'info',
            icon: 'message-circle',
            action: {
                text: 'View',
                url: `/post/${data.id}`
            }
        });

        // Update forum badge
        this.updateBadge('forum', '+1');
        
        // Add to forum list if on forum page
        if (window.location.pathname === '/forum') {
            this.addPostToList(data);
        }
    }

    handleMaterialUpload(data) {
        // Show notification for new study materials
        this.showNotification({
            title: 'New Study Material',
            message: `${data.title} - ${data.subject}`,
            type: 'success',
            icon: 'book-open',
            action: {
                text: 'View',
                url: '/materials'
            }
        });

        // Update materials badge
        this.updateBadge('materials', '+1');
        
        // Add to materials list if on materials page
        if (window.location.pathname === '/materials') {
            this.addMaterialToList(data);
        }
    }

    handleUserActivity(data) {
        // Update real-time activity chart if visible
        if (window.campusCharts && window.campusCharts.charts.realTimeActivity) {
            // This could update the real-time activity chart
            console.debug('User activity update:', data);
        }
    }

    handleSystemAlert(data) {
        // Show critical system alerts
        this.showNotification({
            title: 'System Alert',
            message: data.message,
            type: data.severity || 'warning',
            icon: 'alert-triangle',
            persistent: data.persistent || false
        });
    }

    handleHeartbeat(data) {
        console.debug('SSE heartbeat received at', new Date(data.timestamp * 1000));
    }

    showNotification(options) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `
            sse-notification fixed top-4 right-4 max-w-sm bg-white dark:bg-gray-800 
            border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4 z-50
            transform translate-x-full transition-transform duration-300 ease-in-out
        `;

        const iconClass = this.getIconClass(options.icon);
        const typeClass = this.getTypeClass(options.type);

        notification.innerHTML = `
            <div class="flex items-start space-x-3">
                <div class="flex-shrink-0">
                    <i data-feather="${options.icon}" class="w-6 h-6 ${typeClass}"></i>
                </div>
                <div class="flex-1 min-w-0">
                    <p class="text-sm font-medium text-gray-900 dark:text-gray-100">
                        ${options.title}
                    </p>
                    <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        ${options.message}
                    </p>
                    ${options.action ? `
                        <div class="mt-2">
                            <a href="${options.action.url}" class="text-sm font-medium text-blue-600 hover:text-blue-500">
                                ${options.action.text} →
                            </a>
                        </div>
                    ` : ''}
                </div>
                <div class="flex-shrink-0">
                    <button onclick="this.closest('.sse-notification').remove()" 
                            class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                        <i data-feather="x" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(notification);
        
        // Replace feather icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }

        // Animate in
        setTimeout(() => {
            notification.style.transform = 'translateX(0)';
        }, 100);

        // Auto-remove if not persistent
        if (!options.persistent) {
            setTimeout(() => {
                notification.style.transform = 'translateX(100%)';
                setTimeout(() => notification.remove(), 300);
            }, 8000);
        }
    }

    getIconClass(icon) {
        return 'w-6 h-6';
    }

    getTypeClass(type) {
        const classes = {
            'success': 'text-green-600',
            'error': 'text-red-600',
            'warning': 'text-yellow-600',
            'info': 'text-blue-600'
        };
        return classes[type] || classes.info;
    }

    updateBadge(section, increment) {
        const badge = document.querySelector(`[data-badge="${section}"]`);
        if (badge) {
            const current = parseInt(badge.textContent) || 0;
            const newValue = increment.startsWith('+') ? 
                current + parseInt(increment.slice(1)) : 
                parseInt(increment);
            
            badge.textContent = newValue > 99 ? '99+' : newValue.toString();
            badge.classList.remove('hidden');
            
            // Add pulse animation
            badge.classList.add('animate-pulse');
            setTimeout(() => badge.classList.remove('animate-pulse'), 2000);
        }
    }

    addAnnouncementToList(data) {
        const container = document.querySelector('.announcements-list');
        if (!container) return;

        const announcementElement = document.createElement('div');
        announcementElement.className = 'campus-card p-4 mb-4 slide-up';
        announcementElement.innerHTML = `
            <div class="flex items-start justify-between">
                <div class="flex-1">
                    <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">
                        ${data.title}
                    </h3>
                    <p class="text-gray-600 dark:text-gray-400 mt-2">
                        ${data.content.substring(0, 150)}...
                    </p>
                    <div class="flex items-center space-x-4 mt-3 text-sm text-gray-500">
                        <span>By ${data.author}</span>
                        <span>Just now</span>
                        ${data.priority !== 'normal' ? `
                            <span class="px-2 py-1 rounded-full text-xs font-medium ${this.getPriorityClass(data.priority)}">
                                ${data.priority.toUpperCase()}
                            </span>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;

        // Insert at the top of the list
        container.insertBefore(announcementElement, container.firstChild);
    }

    addPostToList(data) {
        const container = document.querySelector('.forum-posts-list');
        if (!container) return;

        const postElement = document.createElement('div');
        postElement.className = 'forum-post campus-card p-4 mb-4 slide-up';
        postElement.innerHTML = `
            <div class="flex items-start space-x-4">
                <div class="flex-1">
                    <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">
                        <a href="/post/${data.id}" class="hover:text-blue-600">${data.title}</a>
                    </h3>
                    <p class="text-gray-600 dark:text-gray-400 mt-2">
                        ${data.content.substring(0, 200)}...
                    </p>
                    <div class="flex items-center space-x-4 mt-3 text-sm text-gray-500">
                        <span>By ${data.author}</span>
                        <span>Just now</span>
                        ${data.category ? `<span class="tag">${data.category}</span>` : ''}
                    </div>
                </div>
            </div>
        `;

        container.insertBefore(postElement, container.firstChild);
    }

    addMaterialToList(data) {
        const container = document.querySelector('.materials-list');
        if (!container) return;

        const materialElement = document.createElement('div');
        materialElement.className = 'campus-card p-4 mb-4 slide-up';
        materialElement.innerHTML = `
            <div class="flex items-center justify-between">
                <div class="flex items-center space-x-4">
                    <i data-feather="file" class="w-8 h-8 text-blue-600"></i>
                    <div>
                        <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">
                            ${data.title}
                        </h3>
                        <p class="text-gray-600 dark:text-gray-400">
                            ${data.subject} • ${data.file_size}
                        </p>
                        <div class="flex items-center space-x-2 mt-1">
                            <span class="text-sm text-gray-500">By ${data.author}</span>
                            <span class="text-sm text-gray-500">Just now</span>
                        </div>
                    </div>
                </div>
                <a href="/download/${data.id}" 
                   class="btn-primary inline-flex items-center px-3 py-2 text-sm">
                    <i data-feather="download" class="w-4 h-4 mr-2"></i>
                    Download
                </a>
            </div>
        `;

        container.insertBefore(materialElement, container.firstChild);
        
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }

    getPriorityClass(priority) {
        const classes = {
            'high': 'bg-orange-100 text-orange-800',
            'urgent': 'bg-red-100 text-red-800',
            'low': 'bg-gray-100 text-gray-800'
        };
        return classes[priority] || classes.low;
    }

    handleConnectionError() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
        } else {
            console.error('Max reconnection attempts reached. SSE connection failed.');
            this.showConnectionError();
        }
    }

    scheduleReconnect() {
        this.reconnectAttempts++;
        const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), this.maxReconnectDelay);
        
        console.log(`Scheduling SSE reconnection attempt ${this.reconnectAttempts} in ${delay}ms`);
        
        setTimeout(() => {
            if (!this.isConnected) {
                this.connect();
            }
        }, delay);
    }

    showConnectionError() {
        const errorBanner = document.createElement('div');
        errorBanner.className = `
            fixed top-0 left-0 right-0 bg-red-600 text-white text-center py-2 px-4 z-50
            sse-connection-error
        `;
        errorBanner.innerHTML = `
            <div class="flex items-center justify-center space-x-2">
                <i data-feather="wifi-off" class="w-4 h-4"></i>
                <span>Connection lost. Some real-time features may not work.</span>
                <button onclick="window.campusSSE.reconnect()" class="underline ml-2">
                    Retry
                </button>
            </div>
        `;

        // Remove existing error banner
        const existing = document.querySelector('.sse-connection-error');
        if (existing) existing.remove();

        document.body.appendChild(errorBanner);
        
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }

    updateConnectionStatus(connected) {
        const statusIndicator = document.querySelector('.connection-status');
        if (statusIndicator) {
            statusIndicator.className = `connection-status w-3 h-3 rounded-full ${
                connected ? 'bg-green-500' : 'bg-red-500'
            }`;
            statusIndicator.title = connected ? 'Connected' : 'Disconnected';
        }

        // Remove error banner if connected
        if (connected) {
            const errorBanner = document.querySelector('.sse-connection-error');
            if (errorBanner) errorBanner.remove();
        }
    }

    setupVisibilityListener() {
        // Reconnect when page becomes visible again
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && !this.isConnected) {
                console.log('Page became visible, attempting to reconnect SSE');
                this.reconnectAttempts = 0; // Reset attempts
                this.connect();
            }
        });
    }

    // Public methods
    on(eventType, callback) {
        if (!this.listeners[eventType]) {
            this.listeners[eventType] = [];
        }
        this.listeners[eventType].push(callback);
    }

    off(eventType, callback) {
        if (this.listeners[eventType]) {
            this.listeners[eventType] = this.listeners[eventType].filter(cb => cb !== callback);
        }
    }

    triggerListener(eventType, data) {
        if (this.listeners[eventType]) {
            this.listeners[eventType].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error('Error in SSE event listener:', error);
                }
            });
        }
    }

    reconnect() {
        this.reconnectAttempts = 0;
        this.connect();
    }

    disconnect() {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
            this.isConnected = false;
            this.updateConnectionStatus(false);
        }
    }

    // Check connection status
    isConnectionActive() {
        return this.isConnected && this.eventSource && this.eventSource.readyState === EventSource.OPEN;
    }
}

// Initialize SSE when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.campusSSE = new CampusSSE();
});

// Handle page unload
window.addEventListener('beforeunload', () => {
    if (window.campusSSE) {
        window.campusSSE.disconnect();
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CampusSSE;
}
