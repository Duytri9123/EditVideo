// TimelineControls.js - Timeline Control Management
export class TimelineControls {
    constructor(engine) {
        this.engine = engine;
    }

    zoomIn() {
        this.engine.zoomLevel = Math.min(200, this.engine.zoomLevel + 10);
        this.engine.PIXELS_PER_SECOND = (80 * this.engine.zoomLevel) / 100;
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showInfo(`🔍 Zoom: ${this.engine.zoomLevel}%`);
    }

    zoomOut() {
        this.engine.zoomLevel = Math.max(50, this.engine.zoomLevel - 10);
        this.engine.PIXELS_PER_SECOND = (80 * this.engine.zoomLevel) / 100;
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showInfo(`🔍 Zoom: ${this.engine.zoomLevel}%`);
    }

    toggleSnap() {
        this.engine.snapToGrid = !this.engine.snapToGrid;
        this.engine.showInfo(this.engine.snapToGrid ? '🧲 Snap enabled' : '🧲 Snap disabled');
    }

    splitAtPlayhead() {
        if (!this.engine.selectedClipId) {
            this.engine.showWarning('⚠️ Please select a clip first');
            return;
        }

        const clip = this.engine.timelineClips.find(c => c.id === this.engine.selectedClipId);
        if (!clip) {
            this.engine.showWarning('⚠️ Selected clip not found');
            return;
        }

        const splitTime = this.engine.playheadPosition;
        if (splitTime <= clip.timelineStart || splitTime >= clip.timelineEnd) {
            this.engine.showWarning('⚠️ Playhead must be within the selected clip');
            return;
        }

        // Create new clip for the second part
        const newClip = {
            ...clip,
            id: 'clip_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
            timelineStart: splitTime,
            position: {
                x: splitTime * this.engine.PIXELS_PER_SECOND,
                y: clip.position.y
            },
            duration: clip.timelineEnd - splitTime
        };

        // Update original clip
        clip.timelineEnd = splitTime;
        clip.duration = splitTime - clip.timelineStart;

        this.engine.timelineClips.push(newClip);
        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess('✂️ Clip split successfully');
    }

    seekToStart() {
        this.engine.playheadPosition = 0;
        this.engine.ui.updatePlayhead();
        this.engine.playback.updateVideoPreview();
    }

    seekToEnd() {
        this.engine.playheadPosition = this.engine.totalDuration / this.engine.PIXELS_PER_SECOND;
        this.engine.ui.updatePlayhead();
        this.engine.playback.updateVideoPreview();
    }

    clearTimeline() {
        if (this.engine.timelineClips.length === 0 && this.engine.audioClips.length === 0) return;

        if (confirm('Are you sure you want to clear the entire timeline?')) {
            this.engine.timelineClips = [];
            this.engine.audioClips = [];
            this.engine.selectedClipId = null;
            this.engine.zIndexCounter = 0;
            this.engine.totalDuration = 0;
            this.engine.playheadPosition = 0;
            this.engine.stopPlayback();
            this.engine.ui.hideClipProperties();
            this.engine.updateTimelineUI();
            this.engine.showSuccess('🗑️ Timeline cleared');
        }
    }

    exportTimeline() {
        if (this.engine.timelineClips.length === 0 && this.engine.audioClips.length === 0) {
            this.engine.showWarning('⚠️ No clips in timeline to export');
            return;
        }

        const project = {
            version: '2.0',
            timestamp: new Date().toISOString(),
            clips: this.engine.timelineClips,
            audioClips: this.engine.audioClips,
            totalDuration: this.engine.totalDuration / this.engine.PIXELS_PER_SECOND,
            zoomLevel: this.engine.zoomLevel
        };

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", `timeline_project_${Date.now()}.json`);
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();

        this.engine.showSuccess('📤 Timeline project exported successfully');
    }

    moveLayer(clipId, direction) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId);
        if (!clip) return;

        const currentIndex = this.engine.timelineClips.indexOf(clip);
        let newIndex;

        if (direction === 'up') {
            newIndex = Math.min(this.engine.timelineClips.length - 1, currentIndex + 1);
        } else {
            newIndex = Math.max(0, currentIndex - 1);
        }

        if (newIndex !== currentIndex) {
            // Swap z-index values
            const tempZ = clip.zIndex;
            clip.zIndex = this.engine.timelineClips[newIndex].zIndex;
            this.engine.timelineClips[newIndex].zIndex = tempZ;

            // Swap array positions
            [this.engine.timelineClips[currentIndex], this.engine.timelineClips[newIndex]] =
            [this.engine.timelineClips[newIndex], this.engine.timelineClips[currentIndex]];

            this.engine.updateTimelineUI();
            this.engine.selectClip(clipId);
            this.engine.showSuccess(`🔄 Moved clip ${direction}`);
        }
    }

    bringToFront(clipId) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId);
        if (!clip) return;

        this.engine.zIndexCounter++;
        clip.zIndex = this.engine.zIndexCounter;

        // Move to end of array (top layer)
        const index = this.engine.timelineClips.indexOf(clip);
        this.engine.timelineClips.splice(index, 1);
        this.engine.timelineClips.push(clip);

        this.engine.updateTimelineUI();
        this.engine.selectClip(clipId);
        this.engine.showSuccess('🎯 Brought clip to front');
    }

    sendToBack(clipId) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId);
        if (!clip) return;

        clip.zIndex = 1;

        // Move to beginning of array (bottom layer)
        const index = this.engine.timelineClips.indexOf(clip);
        this.engine.timelineClips.splice(index, 1);
        this.engine.timelineClips.unshift(clip);

        // Recalculate z-index for all clips
        this.engine.timelineClips.forEach((c, i) => {
            c.zIndex = i + 1;
        });
        this.engine.zIndexCounter = this.engine.timelineClips.length;

        this.engine.updateTimelineUI();
        this.engine.selectClip(clipId);
        this.engine.showSuccess('⏮️ Sent clip to back');
    }

    updateClip(clipId) {
        const clip = this.engine.timelineClips.find(c => c.id === clipId) ||
                    this.engine.audioClips.find(c => c.id === clipId);
        if (!clip) return;

        const startInput = document.getElementById('editClipStart');
        const endInput = document.getElementById('editClipEnd');
        const speedInput = document.getElementById('editClipSpeed');
        const volumeInput = document.getElementById('editClipVolume');

        if (startInput && endInput) {
            const newStart = parseFloat(startInput.value);
            const newEnd = parseFloat(endInput.value);

            if (newEnd <= newStart) {
                this.engine.showWarning('⚠️ End time must be after start time');
                return;
            }

            clip.timelineStart = newStart;
            clip.timelineEnd = newEnd;
            clip.duration = newEnd - newStart;
            clip.position.x = newStart * this.engine.PIXELS_PER_SECOND;
        }

        if (speedInput && clip.type !== 'audio') {
            clip.speed = parseFloat(speedInput.value);
        }

        if (volumeInput) {
            clip.volume = parseInt(volumeInput.value) / 100;
        }

        this.engine.calculateTotalDuration();
        this.engine.updateTimelineUI();
        this.engine.showSuccess('✅ Clip updated successfully');
    }
}