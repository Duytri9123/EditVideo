// TimelineEngine.js - Main Timeline Engine Class with Audio and Flip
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

        // Preview state
        this.previewVideo = null;
        this.isPreviewing = false;
        this.currentPreviewTime = 0;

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

    // NEW: Preview functionality
    previewClip(clipId) {
        const clip = this.timelineClips.find(c => c.id === clipId) ||
                    this.audioClips.find(c => c.id === clipId);

        if (!clip) return;

        this.stopPlayback();
        this.isPreviewing = true;

        if (clip.type === 'video') {
            this.previewVideoClip(clip);
        } else {
            this.previewAudioClip(clip);
        }
    }

    previewVideoClip(clip) {
    // Tạo hoặc sử dụng preview video element
    if (!this.previewVideo) {
        this.previewVideo = document.createElement('video');
        this.previewVideo.controls = true;
        this.previewVideo.style.maxWidth = '100%';
        this.previewVideo.style.maxHeight = '400px';
        this.previewVideo.style.margin = '10px auto';
        this.previewVideo.style.display = 'block';

        // Thêm vào DOM
        const previewContainer = document.getElementById('previewContainer') ||
                               this.createPreviewContainer();
        previewContainer.appendChild(this.previewVideo);
    }

    // Hiển thị preview container
    const previewContainer = document.getElementById('previewContainer');
    if (previewContainer) {
        previewContainer.style.display = 'block';
    }

    // Load video
    this.previewVideo.src = clip.file;
    this.previewVideo.currentTime = 0;
    this.previewVideo.volume = clip.volume;

    // Áp dụng flip nếu có
    if (clip.flip) {
        this.previewVideo.style.transform = 'scaleX(-1)';
    } else {
        this.previewVideo.style.transform = 'scaleX(1)';
    }

    this.previewVideo.play().catch(e => {
        console.log('Preview play failed:', e);
    });

    this.showSuccess(`Previewing: ${clip.name}`);
}

    previewAudioClip(clip) {
        // Tạo audio element để preview
        const audio = new Audio(clip.file);
        audio.volume = clip.volume;
        audio.play().catch(e => {
            console.log('Audio preview play failed:', e);
        });

        this.showSuccess(`Playing audio: ${clip.name}`);
    }

    createPreviewContainer() {
        const container = document.createElement('div');
        container.id = 'previewContainer';
        container.style.padding = '10px';
        container.style.border = '1px solid #ccc';
        container.style.margin = '10px 0';
        container.style.borderRadius = '5px';
        container.style.background = '#2d3748';

        // Thêm vào trước timeline container
        if (this.timelineContainer) {
            this.timelineContainer.parentNode.insertBefore(container, this.timelineContainer);
        }

        return container;
    }

    stopPreview() {
        if (this.previewVideo) {
            this.previewVideo.pause();
            this.previewVideo.currentTime = 0;
        }
        this.isPreviewing = false;

        // Ẩn preview container
        const previewContainer = document.getElementById('previewContainer');
        if (previewContainer) {
            previewContainer.style.display = 'none';
        }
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

    // NEW: Flip video clip
    flipClip(clipId) {
        const clip = this.timelineClips.find(c => c.id === clipId);
        if (clip) {
            clip.flip = !clip.flip;
            this.updateTimelineUI();
            this.showSuccess(`Video ${clip.flip ? 'flipped' : 'unflipped'}`);
        }
    }

    // NEW: Audio controls
    fadeInAudio(clipId) {
        const clip = this.audioClips.find(c => c.id === clipId);
        if (clip) {
            clip.fadeIn = true;
            clip.fadeOut = false;
            this.showInfo('Fade in effect applied to audio');
        }
    }

    fadeOutAudio(clipId) {
        const clip = this.audioClips.find(c => c.id === clipId);
        if (clip) {
            clip.fadeOut = true;
            clip.fadeIn = false;
            this.showInfo('Fade out effect applied to audio');
        }
    }

    // NEW: Enhanced control methods
    moveClipTime(clipId, direction) {
        this.controls.moveClipTime(clipId, direction);
    }

    playPauseClip(clipId) {
        this.controls.playPauseClip(clipId);
    }

    jumpToClip(clipId) {
        this.controls.jumpToClip(clipId);
    }

    deleteClip(clipId) {
        this.controls.deleteClip(clipId);
    }

    adjustClipSpeed(clipId, speedChange) {
        this.controls.adjustClipSpeed(clipId, speedChange);
    }

    adjustClipVolume(clipId, volumeChange) {
        this.controls.adjustClipVolume(clipId, volumeChange);
    }

    toggleClipFlip(clipId) {
        this.controls.toggleClipFlip(clipId);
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

            if (e.target.closest('.preview-btn')) {
                const clipId = e.target.closest('.preview-btn').dataset.clipId;
                if (clipId) this.previewClip(clipId);
                return;
            }

            if (e.target.closest('.flip-btn')) {
                const clipId = e.target.closest('.flip-btn').dataset.clipId;
                if (clipId) this.flipClip(clipId);
                return;
            }

            if (e.target.closest('.edit-btn')) {
                const clipId = e.target.closest('.edit-btn').dataset.clipId;
                if (clipId) this.selectClip(clipId);
                return;
            }

            if (e.target.closest('.delete-btn')) {
                const clipId = e.target.closest('.delete-btn').dataset.clipId;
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

        // Double click để preview clip
        document.addEventListener('dblclick', (e) => {
            if (e.target.closest('.timeline-clip')) {
                const clipId = e.target.closest('.timeline-clip').dataset.clipId;
                if (clipId) this.previewClip(clipId);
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

            if (e.code === 'Escape') {
                this.stopPreview();
            }
        });
    }

    // Cleanup
    cleanup() {
        this.stopPlayback();
        this.stopPreview();

        // Cleanup preview video
        if (this.previewVideo) {
            this.previewVideo.pause();
            this.previewVideo.src = '';
            if (this.previewVideo.parentNode) {
                this.previewVideo.parentNode.removeChild(this.previewVideo);
            }
        }

        // Cleanup blob URLs
        this.timelineClips.forEach(clip => {
            if (clip.file.startsWith('blob:')) {
                URL.revokeObjectURL(clip.file);
            }
        });

        this.audioClips.forEach(clip => {
            if (clip.file.startsWith('blob:')) {
                URL.revokeObjectURL(clip.file);
            }
        });
    }
}

export default TimelineEngine;