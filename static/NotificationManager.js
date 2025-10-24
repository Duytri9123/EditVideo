// NotificationManager.js - Notification System
export class NotificationManager {
    constructor() {
        this.notifications = [];
        this.maxNotifications = 3;
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showWarning(message) {
        this.showNotification(message, 'warning');
    }

    showInfo(message) {
        this.showNotification(message, 'info');
    }

    showNotification(message, type = 'info') {
        // Remove old notifications if we have too many
        if (this.notifications.length >= this.maxNotifications) {
            const oldestNotification = this.notifications.shift();
            if (oldestNotification && oldestNotification.parentNode) {
                oldestNotification.remove();
            }
        }

        const notification = document.createElement('div');
        notification.className = `timeline-notification timeline-notification-${type}`;
        notification.textContent = message;

        // Position based on existing notifications
        const offset = this.notifications.length * 70; // 70px spacing
        notification.style.top = `${20 + offset}px`;

        document.body.appendChild(notification);
        this.notifications.push(notification);

        // Animate in
        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateX(0)';
        }, 10);

        // Remove after delay
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.opacity = '0';
                notification.style.transform = 'translateX(20px)';

                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.remove();
                        const index = this.notifications.indexOf(notification);
                        if (index > -1) {
                            this.notifications.splice(index, 1);
                        }
                    }
                }, 300);
            }
        }, 3000);
    }

    clearAll() {
        this.notifications.forEach(notification => {
            if (notification.parentNode) {
                notification.remove();
            }
        });
        this.notifications = [];
    }
}