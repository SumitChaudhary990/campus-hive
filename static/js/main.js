// Campus Hive - Main JavaScript functionality

class CampusHive {
    constructor() {
        this.init();
        this.setupEventListeners();
        this.initializeComponents();
    }

    init() {
        // Initialize dark mode
        this.initDarkMode();

        // Initialize notifications
        this.initNotifications();

        // Initialize file upload
        this.initFileUpload();

        // Initialize search
        this.initSearch();

        // Initialize modals
        this.initModals();

        console.log('Campus Hive initialized');

// Like post functionality
async function likePost(postId) {
    try {
        const response = await fetch(`/like_post/${postId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            const likeElement = document.getElementById(`postLikes${postId}`);
            if (likeElement) {
                likeElement.textContent = data.likes;
            }

            // Update button appearance based on like state
            const likeButton = document.querySelector(`[onclick="likePost(${postId})"]`);
            if (likeButton) {
                if (data.liked) {
                    likeButton.classList.add('text-green-600');
                    likeButton.classList.remove('text-gray-500');
                } else {
                    likeButton.classList.add('text-gray-500');
                    likeButton.classList.remove('text-green-600');
                }
            }
        }
    } catch (error) {
        console.error('Error liking post:', error);
    }
}

// Like project functionality
async function likeProject(projectId) {
    try {
        const response = await fetch(`/like_project/${projectId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            document.getElementById('likeCount').textContent = data.likes;

            // Update button appearance based on like state
            const likeButton = document.querySelector(`[onclick="likeProject(${projectId})"]`);
            if (likeButton) {
                if (data.liked) {
                    likeButton.classList.add('text-red-600');
                    likeButton.classList.remove('text-red-500');
                } else {
                    likeButton.classList.add('text-red-500');
                    likeButton.classList.remove('text-red-600');
                }
            }
        }
    } catch (error) {
        console.error('Error liking project:', error);
    }
}

// Like functionality for forum posts
function toggleLike(postId, action) {
    if (action === 'like') {
        likePost(postId);
    } else if (action === 'dislike') {
        dislikePost(postId);
    }
}

// Dislike post functionality
async function dislikePost(postId) {
    try {
        const response = await fetch(`/dislike_post/${postId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            const dislikeElement = document.getElementById(`postDislikes${postId}`);
            if (dislikeElement) {
                dislikeElement.textContent = data.dislikes;
            }
        }
    } catch (error) {
        console.error('Error disliking post:', error);
    }
}

// Like reply functionality
async function likeReply(replyId) {
    try {
        const response = await fetch(`/like_reply/${replyId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });

        if (response.ok) {
            const data = await response.json();
            const likeElement = document.getElementById(`replyLikes${replyId}`);
            if (likeElement) {
                likeElement.textContent = data.likes;
            }

            // Update button appearance based on like state
            const likeButton = document.querySelector(`[onclick="likeReply(${replyId})"]`);
            if (likeButton) {
                if (data.liked) {
                    likeButton.classList.add('text-green-600');
                    likeButton.classList.remove('text-gray-500');
                } else {
                    likeButton.classList.add('text-gray-500');
                    likeButton.classList.remove('text-green-600');
                }
            }
        }
    } catch (error) {
        console.error('Error liking reply:', error);
    }
}

// Like functionality for replies
function toggleReplyLike(replyId, action) {
    if (action === 'like') {
        likeReply(replyId);
    }
}

// Make functions globally available
window.likePost = likePost;
window.likeProject = likeProject;
window.toggleLike = toggleLike;
window.dislikePost = dislikePost;
window.likeReply = likeReply;
window.toggleReplyLike = toggleReplyLike;
    }

    setupEventListeners() {
        // Dark mode toggle - handle multiple toggles
        const darkModeToggles = document.querySelectorAll('#darkModeToggle, #darkModeToggleBtn');
        darkModeToggles.forEach(toggle => {
            if (toggle) {
                toggle.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.toggleDarkMode();
                });
            }
        });

        // Mobile menu toggle
        const mobileMenuToggle = document.getElementById('mobileMenuToggle');
        const mobileMenu = document.getElementById('mobileMenu');
        if (mobileMenuToggle && mobileMenu) {
            mobileMenuToggle.addEventListener('click', () => {
                mobileMenu.classList.toggle('hidden');
            });
        }

        // Sidebar toggle for mobile
        const sidebarToggle = document.getElementById('sidebarToggle');
        const sidebar = document.getElementById('sidebar');
        const sidebarOverlay = document.getElementById('sidebarOverlay');

        if (sidebarToggle && sidebar) {
            sidebarToggle.addEventListener('click', () => {
                sidebar.classList.toggle('show');
                if (sidebarOverlay) {
                    sidebarOverlay.classList.toggle('show');
                    sidebarOverlay.classList.toggle('hidden');
                }
            });
        }

        // Close sidebar when clicking overlay
        if (sidebarOverlay) {
            sidebarOverlay.addEventListener('click', () => {
                sidebar.classList.remove('show');
                sidebarOverlay.classList.add('hidden');
                sidebarOverlay.classList.remove('show');
            });
        }

        // Form submissions
        document.addEventListener('submit', (e) => {
            if (e.target.classList.contains('ajax-form')) {
                e.preventDefault();
                this.handleAjaxForm(e.target);
            }
        });

        // Auto-hide flash messages
        setTimeout(() => {
            const flashMessages = document.querySelectorAll('.flash-message');
            flashMessages.forEach(msg => {
                msg.style.transition = 'opacity 0.5s ease';
                msg.style.opacity = '0';
                setTimeout(() => msg.remove(), 500);
            });
        }, 5000);
    }

    initializeComponents() {
        // Initialize tooltips
        this.initTooltips();

        // Initialize dropdowns
        this.initDropdowns();

        // Initialize tabs
        this.initTabs();

        // SSE disabled for performance
        console.log('SSE disabled for better performance');
    }

    initDarkMode() {
        const savedTheme = localStorage.getItem('theme') || localStorage.getItem('darkMode');
        // Always default to light mode when no saved preference exists
        const isDark = savedTheme === 'dark' || savedTheme === 'true';
        
        if (isDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        
        const toggles = document.querySelectorAll('#darkModeToggle, #darkModeToggleBtn');
        const slider = document.getElementById('darkModeSlider');
        
        toggles.forEach(toggle => {
            if (toggle) {
                toggle.classList.toggle('active', isDark);
                const icon = toggle.querySelector('i');
                if (icon) {
                    icon.setAttribute('data-feather', isDark ? 'sun' : 'moon');
                }
            }
        });
        
        if (slider) {
            if (isDark) {
                slider.classList.add('peer-checked:bg-blue-600');
                slider.style.background = '#3b82f6';
                if (slider.querySelector('::after')) {
                    slider.style.setProperty('--tw-translate-x', '1rem');
                }
            } else {
                slider.classList.remove('peer-checked:bg-blue-600');
                slider.style.background = '#d1d5db';
                if (slider.querySelector('::after')) {
                    slider.style.setProperty('--tw-translate-x', '0');
                }
            }
        }
    }

    toggleDarkMode() {
        const isDark = document.documentElement.classList.contains('dark');
        const toggles = document.querySelectorAll('#darkModeToggle, #darkModeToggleBtn');
        const slider = document.getElementById('darkModeSlider');

        if (isDark) {
            document.documentElement.classList.remove('dark');
            toggles.forEach(toggle => {
                if (toggle) toggle.classList.remove('active');
            });
            if (slider) {
                slider.classList.remove('peer-checked:bg-blue-600');
                slider.style.background = '#d1d5db';
                slider.style.transform = 'translateX(0)';
            }
            localStorage.setItem('darkMode', 'false');
            localStorage.setItem('theme', 'light');
        } else {
            document.documentElement.classList.add('dark');
            toggles.forEach(toggle => {
                if (toggle) toggle.classList.add('active');
            });
            if (slider) {
                slider.classList.add('peer-checked:bg-blue-600');
                slider.style.background = '#3b82f6';
                slider.style.transform = 'translateX(1rem)';
            }
            localStorage.setItem('darkMode', 'true');
            localStorage.setItem('theme', 'dark');
        }
        
        // Update dark mode icons
        this.updateDarkModeIcons(isDark);
        
        // Update feather icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }

    updateDarkModeIcons(isDark) {
        const toggles = document.querySelectorAll('#darkModeToggle, #darkModeToggleBtn');
        toggles.forEach(toggle => {
            const icon = toggle.querySelector('i');
            if (icon) {
                icon.setAttribute('data-feather', isDark ? 'moon' : 'sun');
            }
        });
    }

    initNotifications() {
        // Check for new notifications periodically
        this.checkNotifications();
        setInterval(() => this.checkNotifications(), 30000); // Every 30 seconds
    }

    checkNotifications() {
        // This would typically fetch from an API endpoint
        // For now, we'll simulate with local storage
    }

    showNotification(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="flex items-center justify-between">
                <span>${message}</span>
                <button onclick="this.parentElement.parentElement.remove()" class="ml-4 text-white hover:text-gray-200">
                    <i data-feather="x" class="w-4 h-4"></i>
                </button>
            </div>
        `;

        document.body.appendChild(notification);
        feather.replace();

        if (duration > 0) {
            setTimeout(() => {
                notification.style.transition = 'opacity 0.5s ease';
                notification.style.opacity = '0';
                setTimeout(() => notification.remove(), 500);
            }, duration);
        }
    }

    initFileUpload() {
        const uploadAreas = document.querySelectorAll('.upload-area');

        uploadAreas.forEach(area => {
            const fileInput = area.querySelector('input[type="file"]');

            // Drag and drop events
            area.addEventListener('dragover', (e) => {
                e.preventDefault();
                area.classList.add('dragover');
            });

            area.addEventListener('dragleave', () => {
                area.classList.remove('dragover');
            });

            area.addEventListener('drop', (e) => {
                e.preventDefault();
                area.classList.remove('dragover');

                const files = e.dataTransfer.files;
                if (files.length > 0 && fileInput) {
                    fileInput.files = files;
                    this.handleFileSelect(fileInput);
                }
            });

            // File input change
            if (fileInput) {
                fileInput.addEventListener('change', () => {
                    this.handleFileSelect(fileInput);
                });
            }

            // Click to upload
            area.addEventListener('click', () => {
                if (fileInput) fileInput.click();
            });
        });
    }

    handleFileSelect(input) {
        const files = input.files;
        const container = input.closest('.upload-area');

        if (files.length > 0) {
            const file = files[0];
            const fileName = file.name;
            const fileSize = this.formatFileSize(file.size);

            // Update UI to show selected file
            const fileInfo = container.querySelector('.file-info') || document.createElement('div');
            fileInfo.className = 'file-info mt-4 p-4 bg-blue-50 rounded-lg';
            fileInfo.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-3">
                        <i data-feather="file" class="w-6 h-6 text-blue-600"></i>
                        <div>
                            <p class="font-medium text-gray-900">${fileName}</p>
                            <p class="text-sm text-gray-500">${fileSize}</p>
                        </div>
                    </div>
                    <button type="button" onclick="this.closest('.file-info').remove(); this.closest('.upload-area').querySelector('input[type=file]').value=''" class="text-red-600 hover:text-red-800">
                        <i data-feather="x" class="w-5 h-5"></i>
                    </button>
                </div>
            `;

            if (!container.querySelector('.file-info')) {
                container.appendChild(fileInfo);
            }

            feather.replace();
        }
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    initSearch() {
        const searchInputs = document.querySelectorAll('.search-input');

        searchInputs.forEach(input => {
            let timeout;
            input.addEventListener('input', () => {
                clearTimeout(timeout);
                timeout = setTimeout(() => {
                    this.performSearch(input);
                }, 300);
            });
        });
    }

    performSearch(input) {
        const query = input.value.trim();
        const form = input.closest('form');

        if (form && query.length >= 2) {
            // Update URL with search parameters
            const url = new URL(window.location);
            url.searchParams.set('q', query);

            // Use history.pushState to update URL without reload
            history.pushState({}, '', url);

            // Submit form for server-side search
            form.submit();
        }
    }

     initModals() {
        document.addEventListener('click', (e) => {
            // Open modal trigger
            if (e.target.matches('[data-modal-target]')) {
                const modalId = e.target.getAttribute('data-modal-target');
                this.openModal(modalId);
                return;
            }

            // Close modal by clicking [data-modal-close] button or X icon
            if (e.target.matches('[data-modal-close]') || e.target.closest('[data-modal-close]')) {
                const modalOverlay = e.target.closest('.modal-overlay');
                if (modalOverlay) {
                    this.closeModal(modalOverlay);
                }
                return;
            }

            // Close modal by clicking on the modal overlay (outside modal content)
            if (e.target.classList.contains('modal-overlay')) {
                this.closeModal(e.target);
            }
        });

        // Close modal on ESC key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const openModal = document.querySelector('.modal-overlay:not(.hidden)');
                if (openModal) {
                    this.closeModal(openModal);
                }
            }
        });
    }


    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        }
    }

    closeModal(modal) {
        if (modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
        }
    }

    initTooltips() {
        const tooltipElements = document.querySelectorAll('[data-tooltip]');

        tooltipElements.forEach(element => {
            element.addEventListener('mouseenter', (e) => {
                this.showTooltip(e.target);
            });

            element.addEventListener('mouseleave', (e) => {
                this.hideTooltip(e.target);
            });
        });
    }

    showTooltip(element) {
        const text = element.getAttribute('data-tooltip');
        const tooltip = document.createElement('div');
        tooltip.className = 'tooltip absolute z-50 px-2 py-1 text-sm bg-gray-900 text-white rounded shadow-lg';
        tooltip.textContent = text;

        document.body.appendChild(tooltip);

        const rect = element.getBoundingClientRect();
        tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
        tooltip.style.top = rect.top - tooltip.offsetHeight - 5 + 'px';

        element._tooltip = tooltip;
    }

    hideTooltip(element) {
        if (element._tooltip) {
            element._tooltip.remove();
            delete element._tooltip;
        }
    }

    initDropdowns() {
        // User dropdown toggle
        const userDropdownToggle = document.getElementById('userDropdownToggle');
        const userDropdownMenu = document.getElementById('userDropdownMenu');

        if (userDropdownToggle && userDropdownMenu) {
            userDropdownToggle.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                userDropdownMenu.classList.toggle('hidden');
            });
        }



        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (userDropdownMenu && !userDropdownToggle.contains(e.target) && !userDropdownMenu.contains(e.target)) {
                userDropdownMenu.classList.add('hidden');
            }
        });

        // Close dropdown on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && userDropdownMenu) {
                userDropdownMenu.classList.add('hidden');
            }
        });
    }

    initTabs() {
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-tab-target]')) {
                const tabTarget = e.target.getAttribute('data-tab-target');
                const tabGroup = e.target.closest('[data-tab-group]');

                if (tabGroup) {
                    // Hide all tab contents
                    const tabContents = tabGroup.querySelectorAll('[data-tab-content]');
                    tabContents.forEach(content => content.classList.add('hidden'));

                    // Remove active class from all tabs
                    const tabs = tabGroup.querySelectorAll('[data-tab-target]');
                    tabs.forEach(tab => tab.classList.remove('active'));

                    // Show target tab content
                    const targetContent = document.getElementById(tabTarget);
                    if (targetContent) {
                        targetContent.classList.remove('hidden');
                    }

                    // Add active class to clicked tab
                    e.target.classList.add('active');
                }
            }
        });
    }

    handleAjaxForm(form) {
        const formData = new FormData(form);
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.innerHTML;

        // Show loading state
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<div class="spinner"></div> Loading...';

        fetch(form.action, {
            method: form.method,
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                this.showNotification(data.message, 'success');
                if (data.redirect) {
                    window.location.href = data.redirect;
                }
            } else {
                this.showNotification(data.message, 'error');
            }
        })
        .catch(error => {
            this.showNotification('An error occurred. Please try again.', 'error');
            console.error('Form submission error:', error);
        })
        .finally(() => {
            // Reset button state
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        });
    }

    // Utility methods
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
}

// This function is now handled by the CampusHive class



// Initialize Campus Hive when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Prevent multiple initializations
    if (window.campusHive) {
        return;
    }
    
    window.campusHive = new CampusHive();

    // Initialize Feather icons
    if (typeof feather !== 'undefined') {
        feather.replace();
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CampusHive;
}
// Real-time updates via Server-Sent Events (SSE) - Disabled for performance
function initializeSSE() {
    // SSE disabled to improve performance and reduce errors
    console.log('SSE disabled for better performance');
}
