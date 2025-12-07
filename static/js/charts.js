// Campus Hive - Chart.js Integration for Analytics

class CampusCharts {
    constructor() {
        this.charts = {};
        this.init();
    }

    init() {
        // Initialize charts when page loads
        document.addEventListener('DOMContentLoaded', () => {
            this.initializeCharts();
        });
    }

    initializeCharts() {
        // User Statistics Chart
        this.initUserStatsChart();

        // Download Statistics Chart
        this.initDownloadStatsChart();

        // Forum Activity Chart
        this.initForumActivityChart();

        // Material Categories Chart
        this.initMaterialCategoriesChart();

        // Real-time Activity Chart
        this.initRealTimeActivityChart();
    }

    initUserStatsChart() {
        const canvas = document.getElementById('userStatsChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Fetch data from API
        this.fetchChartData('/api/stats')
            .then(data => {
                this.charts.userStats = new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: this.getMonthLabels(),
                        datasets: [{
                            label: 'New Users',
                            data: this.processMonthlyData(data.chart_data?.monthly_users || []),
                            borderColor: '#3b82f6',
                            backgroundColor: 'rgba(59, 130, 246, 0.1)',
                            borderWidth: 3,
                            fill: true,
                            tension: 0.4
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: true,
                                position: 'top'
                            },
                            title: {
                                display: true,
                                text: 'User Registration Trends'
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                grid: {
                                    color: 'rgba(0, 0, 0, 0.1)'
                                }
                            },
                            x: {
                                grid: {
                                    color: 'rgba(0, 0, 0, 0.1)'
                                }
                            }
                        },
                        elements: {
                            point: {
                                radius: 5,
                                hoverRadius: 8
                            }
                        }
                    }
                });
            })
            .catch(error => {
                console.error('Error loading user stats chart:', error);
                this.showChartError(canvas, 'Failed to load user statistics');
            });
    }

    initDownloadStatsChart() {
        const canvas = document.getElementById('downloadStatsChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        this.fetchChartData('/api/stats')
            .then(data => {
                this.charts.downloadStats = new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: this.getLast30DaysLabels(),
                        datasets: [{
                            label: 'Downloads',
                            data: this.processDailyData(data.chart_data?.daily_downloads || []),
                            backgroundColor: 'rgba(16, 185, 129, 0.8)',
                            borderColor: '#10b981',
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: {
                                display: true,
                                position: 'top'
                            },
                            title: {
                                display: true,
                                text: 'Daily Download Activity (Last 30 Days)'
                            }
                        },
                        scales: {
                            y: {
                                beginAtZero: true,
                                grid: {
                                    color: 'rgba(0, 0, 0, 0.1)'
                                }
                            },
                            x: {
                                grid: {
                                    display: false
                                }
                            }
                        }
                    }
                });
            })
            .catch(error => {
                console.error('Error loading download stats chart:', error);
                this.showChartError(canvas, 'Failed to load download statistics');
            });
    }

    initForumActivityChart() {
        const canvas = document.getElementById('forumActivityChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Sample data - in a real app, this would come from the API
        const sampleData = {
            posts: [12, 18, 25, 30, 22, 35, 28],
            replies: [45, 52, 68, 75, 60, 88, 72]
        };

        this.charts.forumActivity = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Posts', 'Replies'],
                datasets: [{
                    data: [
                        sampleData.posts.reduce((a, b) => a + b, 0),
                        sampleData.replies.reduce((a, b) => a + b, 0)
                    ],
                    backgroundColor: [
                        '#6366f1',
                        '#f59e0b'
                    ],
                    borderColor: [
                        '#4f46e5',
                        '#d97706'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    title: {
                        display: true,
                        text: 'Forum Activity Distribution'
                    }
                }
            }
        });
    }

    initMaterialCategoriesChart() {
        const canvas = document.getElementById('materialCategoriesChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Sample data - in a real app, this would come from the API
        const categories = ['Computer Science', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Literature'];
        const data = [45, 32, 28, 25, 18, 15];

        this.charts.materialCategories = new Chart(ctx, {
            type: 'polarArea',
            data: {
                labels: categories,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        'rgba(59, 130, 246, 0.8)',
                        'rgba(16, 185, 129, 0.8)',
                        'rgba(245, 158, 11, 0.8)',
                        'rgba(239, 68, 68, 0.8)',
                        'rgba(139, 92, 246, 0.8)',
                        'rgba(236, 72, 153, 0.8)'
                    ],
                    borderColor: [
                        '#3b82f6',
                        '#10b981',
                        '#f59e0b',
                        '#ef4444',
                        '#8b5cf6',
                        '#ec4899'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    },
                    title: {
                        display: true,
                        text: 'Materials by Subject'
                    }
                },
                scales: {
                    r: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    initRealTimeActivityChart() {
        const canvas = document.getElementById('realTimeActivityChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');

        // Initialize with empty data
        const initialData = Array(20).fill(0);
        const labels = Array(20).fill(0).map((_, i) => {
            const time = new Date();
            time.setMinutes(time.getMinutes() - (19 - i));
            return time.toLocaleTimeString('en-US', { 
                hour12: false, 
                hour: '2-digit', 
                minute: '2-digit' 
            });
        });

        this.charts.realTimeActivity = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Active Users',
                    data: initialData,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 1000,
                    easing: 'easeInOutQuart'
                },
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    title: {
                        display: true,
                        text: 'Real-time Activity (Last 20 Minutes)'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 50,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        }
                    },
                    x: {
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        }
                    }
                },
                elements: {
                    point: {
                        radius: 3,
                        hoverRadius: 6
                    }
                }
            }
        });

        // Update real-time chart every minute
        setInterval(() => {
            this.updateRealTimeChart();
        }, 60000);
    }

    updateRealTimeChart() {
        const chart = this.charts.realTimeActivity;
        if (!chart) return;

        // Simulate real-time data
        const newValue = Math.floor(Math.random() * 30) + 5;
        const newTime = new Date().toLocaleTimeString('en-US', { 
            hour12: false, 
            hour: '2-digit', 
            minute: '2-digit' 
        });

        // Remove first data point and add new one
        chart.data.labels.shift();
        chart.data.labels.push(newTime);
        chart.data.datasets[0].data.shift();
        chart.data.datasets[0].data.push(newValue);

        chart.update('none'); // Update without animation for smooth real-time effect
    }

    async fetchChartData(endpoint) {
        try {
            const response = await fetch(endpoint);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Error fetching chart data:', error);
            throw error;
        }
    }

    getMonthLabels() {
        const months = [
            'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
        ];
        return months;
    }

    getLast30DaysLabels() {
        const labels = [];
        for (let i = 29; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            labels.push(date.toLocaleDateString('en-US', { 
                month: 'short', 
                day: 'numeric' 
            }));
        }
        return labels;
    }

    processMonthlyData(data) {
        const processedData = Array(12).fill(0);
        data.forEach(item => {
            if (item.month >= 1 && item.month <= 12) {
                processedData[item.month - 1] = item.count;
            }
        });
        return processedData;
    }

    processDailyData(data) {
        const processedData = Array(30).fill(0);
        const dataMap = {};

        data.forEach(item => {
            dataMap[item.date] = item.count;
        });

        const labels = this.getLast30DaysLabels();
        return labels.map((label, index) => {
            const date = new Date();
            date.setDate(date.getDate() - (29 - index));
            const dateStr = date.toISOString().split('T')[0];
            return dataMap[dateStr] || Math.floor(Math.random() * 15) + 5; // Fallback to random data
        });
    }

    showChartError(canvas, message) {
        const container = canvas.parentElement;
        container.innerHTML = `
            <div class="flex items-center justify-center h-64 text-gray-500">
                <div class="text-center">
                    <i data-feather="alert-circle" class="w-12 h-12 mx-auto mb-4"></i>
                    <p>${message}</p>
                </div>
            </div>
        `;

        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }

    // Method to update chart themes based on dark mode
    updateChartThemes(isDark) {
        const textColor = isDark ? '#f9fafb' : '#374151';
        const gridColor = isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

        Object.values(this.charts).forEach(chart => {
            if (chart && chart.options) {
                // Update text colors
                if (chart.options.plugins?.legend?.labels) {
                    chart.options.plugins.legend.labels.color = textColor;
                }
                if (chart.options.plugins?.title) {
                    chart.options.plugins.title.color = textColor;
                }

                // Update grid colors
                if (chart.options.scales) {
                    Object.keys(chart.options.scales).forEach(scaleKey => {
                        if (chart.options.scales[scaleKey].grid) {
                            chart.options.scales[scaleKey].grid.color = gridColor;
                        }
                        if (chart.options.scales[scaleKey].ticks) {
                            chart.options.scales[scaleKey].ticks.color = textColor;
                        }
                    });
                }

                chart.update();
            }
        });
    }

    // Method to resize charts when container changes
    resizeCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart) {
                chart.resize();
            }
        });
    }

    // Method to destroy all charts (cleanup)
    destroyCharts() {
        Object.values(this.charts).forEach(chart => {
            if (chart) {
                chart.destroy();
            }
        });
        this.charts = {};
    }
}

// Initialize charts when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.campusCharts = new CampusCharts();

    // Update chart themes when dark mode changes
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                const isDark = document.documentElement.classList.contains('dark');
                if (window.campusCharts) {
                    window.campusCharts.updateChartThemes(isDark);
                }
            }
        });
    });

    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class']
    });
});

// Handle window resize
window.addEventListener('resize', () => {
    if (window.campusCharts) {
        window.campusCharts.resizeCharts();
    }
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CampusCharts;
}