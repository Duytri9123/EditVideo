// ClipManager.js - Clip Management
import { TimelineUtils } from './TimelineUtils.js';

export class ClipManager {
    constructor(engine) {
        this.engine = engine;
        this.utils = new TimelineUtils();
    }
    async addToTimeline(videoPath, startTime = 0, endTime = null, clipName = null) {
        try {
            // Kiểm tra xem clip đã tồn tại chưa (so sánh theo videoPath)
            const existingClip = this.engine.timelineClips.find(clip => clip.file === videoPath);
            if (existingClip) {
                this.engine.showWarning(`⚠️ "${clipName || this.utils.extractFileName(videoPath)}" is already in timeline`);
                return this.duplicateClip(existingClip.id);
            }

            // Lấy thời lượng video
            let duration = 5; // Thời lượng mặc định
            if (videoPath.startsWith('blob:')) {
                // Đối với blob URL, chúng ta cần tải video để lấy thời lượng
                duration = await this.getVideoDuration(videoPath);
            } else {
                // Đối với đường dẫn thông thường, sử dụng API hoặc phần tử video
                duration = await this.getVideoDuration(videoPath);
            }

            const finalDuration = Math.min(duration, 10);
            const finalEndTime = endTime || startTime + finalDuration;
            const startX = Math.max(0, startTime * this.engine.PIXELS_PER_SECOND);

            this.engine.zIndexCounter++;
            const clip = {
                file: videoPath,
                start: startTime,
                end: finalEndTime,
                name: clipName || this.utils.extractFileName(videoPath),
                duration: finalDuration,
                id: 'clip_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                thumbnail: await this.generateThumbnail(videoPath, startTime),
                zIndex: this.engine.zIndexCounter,
                position: { x: startX, y: 30 },
                timelineStart: startTime,
                timelineEnd: finalEndTime,
                visible: true,
                opacity: 1.0,
                speed: 1.0,
                volume: 1.0,
                effects: [],
                transitions: []
            };

            this.engine.timelineClips.push(clip);
            this.engine.calculateTotalDuration();
            this.engine.updateTimelineUI();

            this.engine.showSuccess(`✅ Added "${clip.name}" to timeline`);
            this.engine.selectClip(clip.id);
            return clip;
        } catch (error) {
            console.error('❌ Error adding to timeline:', error);
            this.engine.showError('❌ Failed to add video to timeline');
            return null;
        }
    }

    async addAudioToTimeline(audioPath, clipName = null) {
        try {
            const duration = await this.getAudioDuration(audioPath);
            const startTime = this.getNextAvailablePosition();

            const audioClip = {
                file: audioPath,
                start: startTime,
                end: startTime + duration,
                name: clipName || this.utils.extractFileName(audioPath),
                duration: duration,
                id: 'audio_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                type: 'audio',
                volume: 1.0,
                position: {
                    x: startTime * this.engine.PIXELS_PER_SECOND,
                    y: 110
                },
                timelineStart: startTime,
                timelineEnd: startTime + duration,
                visible: true
            };

            this.engine.audioClips.push(audioClip);
            this.engine.calculateTotalDuration();
            this.engine.updateTimelineUI();
            this.engine.showSuccess(`🎵 Added audio "${audioClip.name}" to timeline`);
            return audioClip;
        } catch (error) {
            console.error('❌ Error adding audio to timeline:', error);
            this.engine.showError('❌ Failed to add audio to timeline');
            return null;
        }
    }

    duplicateClip(clipId) {
        const originalClip = this.engine.timelineClips.find(clip => clip.id === clipId);
        if (!originalClip) return null;

        const newClip = {
            ...originalClip,
            id: 'clip_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            position: {
                x: originalClip.position.x + (originalClip.duration * this.engine.PIXELS_PER_SECOND),
                y: originalClip.position.y
            },
            timelineStart: originalClip.timelineEnd + 0.5,
            timelineEnd: originalClip.timelineEnd + 0.5 + originalClip.duration
        };

        this.engine.timelineClips.push(newClip);
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess(`📋 Duplicated "${newClip.name}"`);
        this.engine.selectClip(newClip.id);
        return newClip;
    }

    removeFromTimeline(clipId) {
        let clipIndex = this.engine.timelineClips.findIndex(clip => clip.id === clipId);
        if (clipIndex !== -1) {
            const removedClip = this.engine.timelineClips.splice(clipIndex, 1)[0];
            this.engine.showInfo(`🗑️ Removed "${removedClip.name}" from timeline`);
        } else {
            clipIndex = this.engine.audioClips.findIndex(clip => clip.id === clipId);
            if (clipIndex !== -1) {
                const removedClip = this.engine.audioClips.splice(clipIndex, 1)[0];
                this.engine.showInfo(`🗑️ Removed audio "${removedClip.name}" from timeline`);
            } else {
                return;
            }
        }

        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();

        if (this.engine.selectedClipId === clipId) {
            this.engine.selectedClipId = null;
            this.engine.ui.hideClipProperties();
        }

        if (this.engine.currentPreviewClip === clipId) {
            this.engine.stopPlayback();
        }
    }

    getNextAvailablePosition() {
        if (this.engine.timelineClips.length === 0) return 0;
        const lastClip = this.engine.timelineClips[this.engine.timelineClips.length - 1];
        return lastClip.timelineEnd + 0.5;
    }

    async getVideoDuration(videoPath) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            video.src = this.utils.encodeVideoPath(videoPath);

            const onLoad = () => {
                video.removeEventListener('loadedmetadata', onLoad);
                video.removeEventListener('error', onError);
                resolve(video.duration || 5);
            };

            const onError = () => {
                video.removeEventListener('loadedmetadata', onLoad);
                video.removeEventListener('error', onError);
                resolve(5);
            };

            video.addEventListener('loadedmetadata', onLoad);
            video.addEventListener('error', onError);
        });
    }

    async getAudioDuration(audioPath) {
        return new Promise((resolve) => {
            const audio = document.createElement('audio');
            audio.src = audioPath;

            audio.addEventListener('loadedmetadata', () => resolve(audio.duration || 5), { once: true });
            audio.addEventListener('error', () => resolve(5), { once: true });
        });
    }

    async generateThumbnail(videoPath, timeSeconds) {
        return `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30" viewBox="0 0 40 30"><rect width="40" height="30" fill="%23f0f0f0"/><text x="20" y="18" text-anchor="middle" font-family="Arial" font-size="10" fill="%23666">🎬</text></svg>`;
    }
}