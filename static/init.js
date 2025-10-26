// init.js - Timeline Engine Initialization
import TimelineEngine from './TimelineEngine.js';

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    // Initialize timeline engine
    window.timelineEngine = new TimelineEngine();

    // Setup global event listeners
    setupGlobalTimelineEvents();

    // Setup timeline integration with main app
    setupTimelineIntegration();

    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        if (window.timelineEngine) {
            window.timelineEngine.cleanup();
        }
    });

    console.log('✅ Timeline Engine fully initialized with enhanced controls');
});

function setupGlobalTimelineEvents() {
    // Double click để preview clip
    document.addEventListener('dblclick', (e) => {
        if (e.target.closest('.timeline-clip')) {
            const clipId = e.target.closest('.timeline-clip').dataset.clipId;
            if (clipId && window.timelineEngine) {
                window.timelineEngine.previewClip(clipId);
            }
        }

        // Double click timeline track để thêm playhead marker
        if (e.target.closest('.timeline-track') && !e.target.closest('.timeline-clip')) {
            const rect = window.timelineEngine.timelineTrack.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const time = (x / rect.width) * (window.timelineEngine.totalDuration / window.timelineEngine.PIXELS_PER_SECOND);
            window.timelineEngine.playheadPosition = time;
            window.timelineEngine.ui.updatePlayhead();
            window.timelineEngine.showInfo(`Jumped to ${window.timelineEngine.utils.formatTime(time)}`);
        }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === ' ' && !e.target.matches('input, textarea, select')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.toggleTimelinePlayback();
            }
        }

        if (e.key === 'Escape') {
            if (window.timelineEngine) {
                window.timelineEngine.stopPreview();
                window.timelineEngine.selectedClipId = null;
                window.timelineEngine.ui.hideClipProperties();
            }
        }

        if (e.key === 'Delete' && window.timelineEngine && window.timelineEngine.selectedClipId) {
            window.timelineEngine.deleteClip(window.timelineEngine.selectedClipId);
        }

        // Arrow keys for fine adjustments
        if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && window.timelineEngine && window.timelineEngine.selectedClipId) {
            e.preventDefault();
            const direction = e.key === 'ArrowLeft' ? 'left' : 'right';
            window.timelineEngine.moveClipTime(window.timelineEngine.selectedClipId, direction);
        }

        // Speed adjustments with +/-
        if ((e.key === '+' || e.key === '-') && window.timelineEngine && window.timelineEngine.selectedClipId) {
            e.preventDefault();
            const speedChange = e.key === '+' ? 0.25 : -0.25;
            window.timelineEngine.adjustClipSpeed(window.timelineEngine.selectedClipId, speedChange);
        }
    });

    // Global click handlers for timeline controls
    document.addEventListener('click', (e) => {
        // Play/Pause timeline
        if (e.target.closest('.play-timeline-btn')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.toggleTimelinePlayback();
            }
        }

        // Seek to start
        if (e.target.closest('.seek-start-btn')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.seekToStart();
            }
        }

        // Seek to end
        if (e.target.closest('.seek-end-btn')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.seekToEnd();
            }
        }

        // Zoom controls
        if (e.target.closest('[onclick*="zoomIn"]')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.zoomIn();
            }
        }

        if (e.target.closest('[onclick*="zoomOut"]')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.zoomOut();
            }
        }

        // Snap toggle
        if (e.target.closest('[onclick*="toggleSnap"]')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.toggleSnap();
            }
        }

        // Split at playhead
        if (e.target.closest('[onclick*="splitAtPlayhead"]')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.splitAtPlayhead();
            }
        }

        // Export timeline
        if (e.target.closest('[onclick*="exportTimeline"]')) {
            e.preventDefault();
            if (window.timelineEngine) {
                window.timelineEngine.exportTimeline();
            }
        }
    });

    // Handle window resize for responsive timeline
    window.addEventListener('resize', debounce(() => {
        if (window.timelineEngine) {
            window.timelineEngine.calculateTotalDuration();
            window.timelineEngine.ui.generateTimelineRuler();
            window.timelineEngine.ui.updatePlayhead();
        }
    }, 250));
}

function setupTimelineIntegration() {
    // Auto-refresh source files khi files thay đổi
    const originalLoadFiles = window.loadFiles;
    if (originalLoadFiles) {
        window.loadFiles = async function() {
            await originalLoadFiles();

            // Update timeline source files
            if (window.timelineEngine && window.timelineEngine.ui) {
                setTimeout(() => {
                    window.timelineEngine.ui.updateSourceFiles();
                }, 100);
            }
        };
    }

    // Thêm hàm để thêm file vào timeline từ bất kỳ đâu
    window.addFileToTimeline = function(filePath) {
        const allFiles = [
            ...(window.currentFiles?.downloads || []),
            ...(window.currentFiles?.outputs || []),
            ...(window.currentFiles?.music || [])
        ];
        const fileData = allFiles.find(file => file.path === filePath);

        if (fileData) {
            if (window.timelineEngine) {
                // Kiểm tra loại file
                if (fileData.name.match(/\.(mp3|wav|aac|m4a|ogg)$/i)) {
                    window.timelineEngine.addAudioToTimeline(filePath, fileData.name);
                } else {
                    window.timelineEngine.addToTimeline(filePath, 0, null, fileData.name);
                }
                console.log(`✅ Added "${fileData.name}" to timeline`);
            } else {
                console.error('❌ Timeline engine not initialized');
            }
        } else {
            console.error('❌ File not found');
        }
    };

    // Hàm để xóa timeline
    window.clearTimeline = function() {
        if (window.timelineEngine) {
            window.timelineEngine.clearTimeline();
        }
    };

    // Hàm để export timeline
    window.exportTimelineProject = function() {
        if (window.timelineEngine) {
            window.timelineEngine.exportTimeline();
        }
    };
}

// Utility functions
function debounce(func, wait) {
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

// Global functions for HTML onclick handlers
window.toggleTimelinePlayback = () => window.timelineEngine?.toggleTimelinePlayback();
window.seekToStart = () => window.timelineEngine?.seekToStart();
window.seekToEnd = () => window.timelineEngine?.seekToEnd();
window.clearTimeline = () => window.timelineEngine?.clearTimeline();
window.exportTimeline = () => window.timelineEngine?.exportTimeline();
window.zoomInTimeline = () => window.timelineEngine?.zoomIn();
window.zoomOutTimeline = () => window.timelineEngine?.zoomOut();
window.toggleSnap = () => window.timelineEngine?.toggleSnap();
window.splitAtPlayhead = () => window.timelineEngine?.splitAtPlayhead();

// Enhanced control functions
window.moveClipLeft = (clipId) => window.timelineEngine?.moveClipTime(clipId, 'left');
window.moveClipRight = (clipId) => window.timelineEngine?.moveClipTime(clipId, 'right');
window.playPauseClip = (clipId) => window.timelineEngine?.playPauseClip(clipId);
window.jumpToClip = (clipId) => window.timelineEngine?.jumpToClip(clipId);
window.deleteSelectedClip = () => {
    if (window.timelineEngine?.selectedClipId) {
        window.timelineEngine.deleteClip(window.timelineEngine.selectedClipId);
    }
};
window.adjustClipSpeed = (clipId, change) => window.timelineEngine?.adjustClipSpeed(clipId, change);
window.adjustClipVolume = (clipId, change) => window.timelineEngine?.adjustClipVolume(clipId, change);
window.toggleClipFlip = (clipId) => window.timelineEngine?.toggleClipFlip(clipId);

// Layer control functions
window.moveLayerUp = (clipId) => window.timelineEngine?.moveLayer(clipId, 'up');
window.moveLayerDown = (clipId) => window.timelineEngine?.moveLayer(clipId, 'down');
window.bringToFront = (clipId) => window.timelineEngine?.bringToFront(clipId);
window.sendToBack = (clipId) => window.timelineEngine?.sendToBack(clipId);

// Audio control functions
window.fadeInAudio = (clipId) => window.timelineEngine?.fadeInAudio(clipId);
window.fadeOutAudio = (clipId) => window.timelineEngine?.fadeOutAudio(clipId);

// Export for module usage
export default TimelineEngine;