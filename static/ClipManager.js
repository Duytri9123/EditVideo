// ClipManager.js - Updated with flip and audio properties
import { TimelineUtils } from './TimelineUtils.js';

export class ClipManager {
    constructor(engine) {
        this.engine = engine;
        this.utils = new TimelineUtils();
    }

    addToTimeline(videoPath, startTime = 0, endTime = null, clipName = null) {
        // Get video duration (simulate for now)
        const duration = this.getVideoDuration(videoPath);

        const clip = {
            id: this.utils.generateId(),
            file: videoPath,
            name: clipName || this.utils.getFileName(videoPath),
            duration: duration,
            timelineStart: startTime,
            timelineEnd: startTime + duration,
            position: { x: startTime * this.engine.PIXELS_PER_SECOND, y: 0 },
            zIndex: this.engine.zIndexCounter++,
            speed: 1.0,
            volume: 1.0,
            flip: false, // NEW: Flip property
            type: 'video'
        };

        this.engine.timelineClips.push(clip);
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess(`Added "${clip.name}" to timeline`);

        return clip;
    }

    addAudioToTimeline(audioPath, clipName = null) {
        // Get audio duration (simulate for now)
        const duration = this.getAudioDuration(audioPath);

        const clip = {
            id: this.utils.generateId(),
            file: audioPath,
            name: clipName || this.utils.getFileName(audioPath),
            duration: duration,
            timelineStart: 0,
            timelineEnd: duration,
            position: { x: 0, y: 60 }, // Position audio tracks lower
            volume: 1.0,
            fadeIn: false,
            fadeOut: false,
            type: 'audio'
        };

        this.engine.audioClips.push(clip);
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess(`Added audio "${clip.name}" to timeline`);

        return clip;
    }

    removeFromTimeline(clipId) {
        // Remove from video clips
        const videoIndex = this.engine.timelineClips.findIndex(clip => clip.id === clipId);
        if (videoIndex !== -1) {
            const removed = this.engine.timelineClips.splice(videoIndex, 1)[0];
            this.engine.showSuccess(`Removed "${removed.name}" from timeline`);
        }

        // Remove from audio clips
        const audioIndex = this.engine.audioClips.findIndex(clip => clip.id === clipId);
        if (audioIndex !== -1) {
            const removed = this.engine.audioClips.splice(audioIndex, 1)[0];
            this.engine.showSuccess(`Removed audio "${removed.name}" from timeline`);
        }

        // Clear selection if removed clip was selected
        if (this.engine.selectedClipId === clipId) {
            this.engine.selectedClipId = null;
            this.engine.ui.hideClipProperties();
        }

        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
    }

    duplicateClip(clipId) {
        const originalClip = this.engine.timelineClips.find(clip => clip.id === clipId) ||
                           this.engine.audioClips.find(clip => clip.id === clipId);

        if (!originalClip) return null;

        const duplicatedClip = {
            ...originalClip,
            id: this.utils.generateId(),
            position: {
                x: originalClip.position.x + 50,
                y: originalClip.position.y
            }
        };

        if (originalClip.type === 'video') {
            this.engine.timelineClips.push(duplicatedClip);
        } else {
            this.engine.audioClips.push(duplicatedClip);
        }

        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess(`Duplicated "${originalClip.name}"`);

        return duplicatedClip;
    }

    getVideoDuration(videoPath) {
        // Simulate getting duration - in real implementation, this would call an API
        return 10; // 10 seconds default
    }

    getAudioDuration(audioPath) {
        // Simulate getting duration - in real implementation, this would call an API
        return 30; // 30 seconds default
    }
}