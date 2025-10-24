// TimelinePlayback.js - Timeline Playback Management
export class TimelinePlayback {
    constructor(engine) {
        this.engine = engine;
    }

    startPlayback() {
        if (this.engine.timelineClips.length === 0 && this.engine.audioClips.length === 0) {
            this.engine.showWarning('⚠️ No clips in timeline to play');
            return;
        }

        this.engine.isPlaying = true;
        const playBtn = document.querySelector('.play-timeline-btn');
        if (playBtn) {
            playBtn.textContent = '⏸️';
            playBtn.title = 'Pause Timeline';
        }

        const startTime = performance.now();
        const startPosition = this.engine.playheadPosition;

        const updatePlayback = (currentTime) => {
            if (!this.engine.isPlaying) return;

            const elapsed = (currentTime - startTime) / 1000;
            this.engine.playheadPosition = Math.min(startPosition + elapsed, this.engine.totalDuration / this.engine.PIXELS_PER_SECOND);

            if (this.engine.playheadPosition >= this.engine.totalDuration / this.engine.PIXELS_PER_SECOND) {
                this.stopPlayback();
                this.engine.playheadPosition = 0;
                this.engine.ui.updatePlayhead();
                return;
            }

            this.engine.ui.updatePlayhead();
            this.updateVideoPreview();

            this.engine.rafId = requestAnimationFrame(updatePlayback);
        };

        this.engine.rafId = requestAnimationFrame(updatePlayback);
    }

    stopPlayback() {
        this.engine.isPlaying = false;
        if (this.engine.rafId) {
            cancelAnimationFrame(this.engine.rafId);
            this.engine.rafId = null;
        }

        const playBtn = document.querySelector('.play-timeline-btn');
        if (playBtn) {
            playBtn.textContent = '▶️';
            playBtn.title = 'Play Timeline';
        }

        const previewVideo = document.getElementById('timelinePreview');
        if (previewVideo) {
            previewVideo.pause();
        }
    }

    updateVideoPreview() {
        const currentVideoClip = this.engine.timelineClips.find(clip =>
            this.engine.playheadPosition >= clip.timelineStart &&
            this.engine.playheadPosition < clip.timelineEnd
        );

        if (currentVideoClip) {
            const timeInClip = this.engine.playheadPosition - currentVideoClip.timelineStart;

            if (currentVideoClip.id !== this.engine.currentPreviewClip) {
                this.engine.currentPreviewClip = currentVideoClip.id;
                this.previewClipAtTime(currentVideoClip.id, timeInClip);
            } else {
                const previewVideo = document.getElementById('timelinePreview');
                if (previewVideo && previewVideo.readyState >= 2) {
                    const targetTime = Math.max(0, Math.min(timeInClip, currentVideoClip.duration));
                    if (Math.abs(previewVideo.currentTime - targetTime) > 0.1) {
                        previewVideo.currentTime = targetTime;
                    }
                }
            }
        } else {
            const previewVideo = document.getElementById('timelinePreview');
            if (previewVideo) {
                previewVideo.pause();
            }
        }
    }

    async previewClipAtTime(clipId, timeInClip) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId);
        if (!clip) return;

        const previewVideo = document.getElementById('timelinePreview');
        if (!previewVideo) return;

        try {
            const videoSrc = this.engine.utils.encodeVideoPath(clip.file);
            const currentSrc = previewVideo.src.replace(window.location.origin, '');

            if (!currentSrc.includes(videoSrc)) {
                await this.loadVideo(previewVideo, clip.file, true);
            }

            if (previewVideo.readyState < 2) {
                await new Promise(resolve => {
                    previewVideo.addEventListener('loadeddata', resolve, { once: true });
                });
            }

            previewVideo.currentTime = Math.max(0, Math.min(timeInClip, clip.duration));
            previewVideo.volume = clip.volume * this.engine.volume;

            if (this.engine.isPlaying) {
                const playPromise = previewVideo.play();
                if (playPromise !== undefined) {
                    playPromise.catch(e => console.log('🔇 Playback prevented:', e));
                }
            }
        } catch (error) {
            console.error('❌ Cannot play preview:', error);
        }
    }

    async loadVideo(videoElement, videoPath, isPreview = false) {
        return new Promise((resolve) => {
            while (videoElement.firstChild) {
                videoElement.removeChild(videoElement.firstChild);
            }

            const source = document.createElement('source');
            source.src = this.engine.utils.encodeVideoPath(videoPath);
            source.type = 'video/mp4';

            videoElement.appendChild(source);

            const onLoad = () => {
                videoElement.removeEventListener('loadeddata', onLoad);
                videoElement.removeEventListener('error', onError);
                resolve(true);
            };

            const onError = () => {
                videoElement.removeEventListener('loadeddata', onLoad);
                videoElement.removeEventListener('error', onError);
                console.warn('⚠️ Failed to load video:', videoPath);
                resolve(false);
            };

            videoElement.addEventListener('loadeddata', onLoad);
            videoElement.addEventListener('error', onError);
            videoElement.load();

            setTimeout(() => {
                videoElement.removeEventListener('loadeddata', onLoad);
                videoElement.removeEventListener('error', onError);
                resolve(false);
            }, 5000);
        });
    }

    previewClip(clipId) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId);
        if (!clip) return;

        this.stopPlayback();
        this.engine.playheadPosition = clip.timelineStart;
        this.engine.ui.updatePlayhead();
        this.updateVideoPreview();
    }

    handleTimelineClick(e) {
        const rect = this.engine.timelineTrack.getBoundingClientRect();
        const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
        this.engine.playheadPosition = (x / rect.width) * (this.engine.totalDuration / this.engine.PIXELS_PER_SECOND);

        this.engine.ui.updatePlayhead();
        this.updateVideoPreview();
    }
}