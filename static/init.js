// init.js - Timeline Engine Initialization
import TimelineEngine from './TimelineEngine.js';

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Load styles
    const styleLink = document.createElement('link');
    styleLink.rel = 'stylesheet';
    styleLink.href = './timeline-styles.css';
    document.head.appendChild(styleLink);

    // Initialize timeline engine
    window.timelineEngine = new TimelineEngine();

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        if (window.timelineEngine) {
            window.timelineEngine.cleanup();
        }
    });

    console.log('✅ Timeline Engine fully initialized');
});

// Global functions for HTML onclick handlers
window.toggleTimelinePlayback = () => window.timelineEngine?.toggleTimelinePlayback();
window.seekToStart = () => window.timelineEngine?.seekToStart();
window.seekToEnd = () => window.timelineEngine?.seekToEnd();
window.clearTimeline = () => window.timelineEngine?.clearTimeline();
window.exportTimeline = () => window.timelineEngine?.exportTimeline();

// Export for module usage
export default TimelineEngine;