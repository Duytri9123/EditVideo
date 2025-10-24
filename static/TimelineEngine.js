// TimelineEngine.js - Main Timeline Engine Class
import { TimelineUI } from './TimelineUI.js';
import { TimelinePlayback } from './TimelinePlayback.js';
import { ClipManager } from './ClipManager.js';
import { TimelineControls } from './TimelineControls.js';
import { NotificationManager } from './NotificationManager.js';
import { TimelineUtils } from './TimelineUtils.js';

export class TimelineEngine {
    constructor() {
        // Core state
        this.timelineClips = [];
        this.audioClips = [];
        this.currentVideo = null;
        this.isProcessing = false;
        this.zoomLevel = 100;
        this.selectedClipId = null;
        this.isInitialized = false;
        this.currentTime = 0;
        this.totalDuration = 0;
        this.isPlaying = false;
        this.playheadPosition = 0;
        this.currentPreviewClip = null;
        this.PIXELS_PER_SECOND = 80;
        this.snapToGrid = true;
        this.snapThreshold = 8;
        this.transitionDuration = 0.5;
        this.volume = 1.0;
        this.zIndexCounter = 0;

        // DOM elements
        this.timelineContainer = null;
        this.timelineTrack = null;
        this.timelineViewport = null;
        this.playheadElement = null;

        // Performance optimization
        this.rafId = null;
        this.lastUpdateTime = 0;
        this.updateInterval = 1000 / 30; // 30fps
        this.isDragging = false;
        this.dragData = null;

        // Initialize modules
        this.ui = new TimelineUI(this);
        this.playback = new TimelinePlayback(this);
        this.clipManager = new ClipManager(this);
        this.controls = new TimelineControls(this);
        this.notifications = new NotificationManager();
        this.utils = new TimelineUtils();

        this.init();
        setTimeout(() => {
        if (this.ui && typeof this.ui.updateSourceFiles === 'function') {
            this.ui.updateSourceFiles();
        }
    }, 1000);
    }

    init() {
        console.log('🚀 Timeline Engine initialized with optimized performance');
        this.ui.createUIElements();
        this.ui.setupTimelineUI();
        this.setupGlobalEventListeners();
        this.isInitialized = true;
    }

    // Delegation methods to modules
    addToTimeline(videoPath, startTime = 0, endTime = null, clipName = null) {
        return this.clipManager.addToTimeline(videoPath, startTime, endTime, clipName);
    }

    addAudioToTimeline(audioPath, clipName = null) {
        return this.clipManager.addAudioToTimeline(audioPath, clipName);
    }

    removeFromTimeline(clipId) {
        return this.clipManager.removeFromTimeline(clipId);
    }

    duplicateClip(clipId) {
        return this.clipManager.duplicateClip(clipId);
    }

    updateTimelineUI() {
        this.ui.updateTimelineUI();
    }

    startPlayback() {
        this.playback.startPlayback();
    }

    stopPlayback() {
        this.playback.stopPlayback();
    }

    toggleTimelinePlayback() {
        if (this.isPlaying) {
            this.stopPlayback();
        } else {
            this.startPlayback();
        }
    }

    selectClip(clipId) {
        this.selectedClipId = clipId;
        const clip = this.timelineClips.find(c => c.id === clipId) ||
                    this.audioClips.find(c => c.id === clipId);
        if (clip) {
            this.ui.showClipProperties(clip);
            this.updateTimelineUI();
        }
    }

    calculateTotalDuration() {
        const videoDuration = this.timelineClips.reduce((total, clip) => {
            const clipEnd = clip.position.x + (clip.duration * this.PIXELS_PER_SECOND);
            return Math.max(total, clipEnd);
        }, 0);

        const audioDuration = this.audioClips.reduce((total, clip) => {
            const clipEnd = clip.position.x + (clip.duration * this.PIXELS_PER_SECOND);
            return Math.max(total, clipEnd);
        }, 0);

        this.totalDuration = Math.max(800, videoDuration, audioDuration);

        if (this.timelineTrack) {
            this.timelineTrack.style.width = this.totalDuration + 'px';
        }

        this.ui.generateTimelineRuler();
    }

    // Control methods
    zoomIn() {
        this.controls.zoomIn();
    }

    zoomOut() {
        this.controls.zoomOut();
    }

    toggleSnap() {
        this.controls.toggleSnap();
    }

    splitAtPlayhead() {
        this.controls.splitAtPlayhead();
    }

    seekToStart() {
        this.controls.seekToStart();
    }

    seekToEnd() {
        this.controls.seekToEnd();
    }

    clearTimeline() {
        this.controls.clearTimeline();
    }

    exportTimeline() {
        this.controls.exportTimeline();
    }

    // Layer management
    moveLayer(clipId, direction) {
        this.controls.moveLayer(clipId, direction);
    }

    bringToFront(clipId) {
        this.controls.bringToFront(clipId);
    }

    sendToBack(clipId) {
        this.controls.sendToBack(clipId);
    }

    updateClip(clipId) {
        this.controls.updateClip(clipId);
    }

    // Notification methods
    showSuccess(message) {
        this.notifications.showSuccess(message);
    }

    showError(message) {
        this.notifications.showError(message);
    }

    showWarning(message) {
        this.notifications.showWarning(message);
    }

    showInfo(message) {
        this.notifications.showInfo(message);
    }

    // Global event listeners
    setupGlobalEventListeners() {
        document.addEventListener('click', (e) => {
            if (!this.isInitialized) return;

            if (e.target.closest('.preview-clip-btn')) {
                const clipId = e.target.closest('.preview-clip-btn').dataset.clipId;
                if (clipId) this.playback.previewClip(clipId);
                return;
            }

            if (e.target.closest('.edit-clip-btn')) {
                const clipId = e.target.closest('.edit-clip-btn').dataset.clipId;
                if (clipId) this.selectClip(clipId);
                return;
            }

            if (e.target.closest('.remove-clip-btn')) {
                const clipId = e.target.closest('.remove-clip-btn').dataset.clipId;
                if (clipId) this.removeFromTimeline(clipId);
                return;
            }

            if (e.target.closest('.play-timeline-btn')) {
                this.toggleTimelinePlayback();
                return;
            }

            if (e.target.closest('.seek-start-btn')) {
                this.seekToStart();
                return;
            }

            if (e.target.closest('.seek-end-btn')) {
                this.seekToEnd();
                return;
            }

            if (e.target.closest('.timeline-clip') && !e.target.closest('.clip-btn')) {
                const clipId = e.target.closest('.timeline-clip').dataset.clipId;
                if (clipId) this.selectClip(clipId);
                return;
            }

            if (e.target.closest('.timeline-track') && !e.target.closest('.timeline-clip')) {
                this.playback.handleTimelineClick(e);
                return;
            }
        });

        document.addEventListener('keydown', (e) => {
            if (!this.isInitialized) return;

            if (e.code === 'Space' && !e.target.matches('input, textarea, select')) {
                e.preventDefault();
                this.toggleTimelinePlayback();
            }

            if (e.code === 'Delete' && this.selectedClipId) {
                this.removeFromTimeline(this.selectedClipId);
            }
        });
    }

    // Cleanup
    cleanup() {
        this.stopPlayback();
        this.timelineClips.forEach(clip => {
            if (clip.file.startsWith('blob:')) {
                URL.revokeObjectURL(clip.file);
            }
        });
    }
}

export default TimelineEngine;