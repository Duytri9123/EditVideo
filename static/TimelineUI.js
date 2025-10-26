// TimelineUI.js - Complete Timeline UI Management with Audio and Flip
import { TimelineUtils } from './TimelineUtils.js';

export class TimelineUI {
    constructor(engine) {
        this.engine = engine;
        this.utils = new TimelineUtils();
    }

    createUIElements() {
        // Tìm các phần tử timeline trong DOM
        this.engine.timelineTrack = document.getElementById('videoTrack');

        if (!this.engine.timelineTrack) {
            console.error('❌ Timeline track not found');
            return;
        }

        this.setupTimelineDragAndDrop();
        this.createPlayhead();
        this.updateSourceFiles();
    }

    setupTimelineUI() {
        this.updateTimelineUI();
        this.generateTimelineRuler();
        this.updateSourceFiles();
    }

    // ========== SOURCE FILES MANAGEMENT ==========

    updateSourceFiles() {
        const filesList = document.getElementById('filesList');
        if (!filesList) {
            console.warn('⚠️ Files list container not found');
            return;
        }

        // Lấy danh sách file từ global state
        const allFiles = [
            ...(window.currentFiles?.downloads || []),
            ...(window.currentFiles?.outputs || [])
        ];

        if (allFiles.length === 0) {
            filesList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📁</div>
                    <p>No media files</p>
                    <small>Download videos to get started</small>
                </div>
            `;
            return;
        }

        filesList.innerHTML = allFiles.map(file => `
            <div class="file-item" 
                 data-path="${file.path}"
                 draggable="true"
                 onclick="selectFile('${file.path}')">
                <div class="file-icon">${this.getFileIcon(file.name)}</div>
                <div class="file-info">
                    <div class="file-name">${file.name}</div>
                    <div class="file-details">
                        ${this.utils.formatTime(file.duration)} • ${file.width}x${file.height} • 
                        ${this.formatFileSize(file.size || 0)}
                    </div>
                </div>
                <div class="file-actions">
                    <button class="icon-btn" onclick="event.stopPropagation(); previewFile('${file.path}')" title="Preview">👁️</button>
                    <button class="icon-btn" onclick="event.stopPropagation(); addFileToTimeline('${file.path}')" title="Add to Timeline">➕</button>
                </div>
            </div>
        `).join('');

        this.setupSourceFileDrag();
    }

    getFileIcon(filename) {
        if (filename.match(/\.(mp4|avi|mov|mkv|webm)$/i)) return '🎬';
        if (filename.match(/\.(mp3|wav|aac|m4a|ogg|flac)$/i)) return '🎵';
        return '📄';
    }

    formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    setupSourceFileDrag() {
        const filesList = document.getElementById('filesList');
        if (!filesList) return;

        filesList.querySelectorAll('.file-item').forEach(item => {
            item.addEventListener('dragstart', (e) => {
                const filePath = item.getAttribute('data-path');
                if (filePath) {
                    e.dataTransfer.setData('text/plain', filePath);
                    e.dataTransfer.effectAllowed = 'copy';
                    item.classList.add('dragging');
                }
            });

            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
            });
        });
    }

    // ========== TIMELINE DRAG & DROP ==========

    setupTimelineDragAndDrop() {
        const videoTrack = document.getElementById('videoTrack');
        const audioTrack = document.getElementById('audioTrack');

        if (videoTrack) {
            this.setupTrackDropZone(videoTrack, 'video');
        }
        if (audioTrack) {
            this.setupTrackDropZone(audioTrack, 'audio');
        }
    }

    setupTrackDropZone(trackElement, type) {
        trackElement.addEventListener('dragover', (e) => {
            e.preventDefault();
            trackElement.classList.add('drag-over');
            e.dataTransfer.dropEffect = 'copy';
        });

        trackElement.addEventListener('dragleave', () => {
            trackElement.classList.remove('drag-over');
        });

        trackElement.addEventListener('drop', (e) => {
            e.preventDefault();
            trackElement.classList.remove('drag-over');

            const filePath = e.dataTransfer.getData('text/plain');
            if (filePath) {
                this.addFileToTimeline(filePath, type);
            }
        });
    }

    addFileToTimeline(filePath, type = 'video') {
        const allFiles = [
            ...(window.currentFiles?.downloads || []),
            ...(window.currentFiles?.outputs || [])
        ];
        const fileData = allFiles.find(file => file.path === filePath);

        if (fileData) {
            if (type === 'audio') {
                this.engine.addAudioToTimeline(filePath, fileData.name);
            } else {
                this.engine.addToTimeline(filePath, 0, null, fileData.name);
            }
            this.engine.showSuccess(`✅ Added "${fileData.name}" to timeline`);
        } else {
            this.engine.showError('❌ File not found');
        }
    }

    // ========== TIMELINE RENDERING ==========

    updateTimelineUI() {
        const videoTrack = document.getElementById('videoTrack');
        const audioTrack = document.getElementById('audioTrack');

        if (!videoTrack || !audioTrack) return;

        // Clear tracks
        videoTrack.innerHTML = '';
        audioTrack.innerHTML = '';

        if (this.engine.timelineClips.length === 0 && this.engine.audioClips.length === 0) {
            videoTrack.innerHTML = `
                <div class="empty-timeline">
                    <p>Drag video files here to start editing</p>
                </div>
            `;
            audioTrack.innerHTML = `
                <div class="empty-timeline">
                    <p>Drag audio files here</p>
                </div>
            `;
            return;
        }

        // Render video clips
        this.engine.timelineClips.forEach(clip => {
            const clipElement = this.createClipElement(clip, 'video');
            videoTrack.appendChild(clipElement);
        });

        // Render audio clips
        this.engine.audioClips.forEach(clip => {
            const clipElement = this.createClipElement(clip, 'audio');
            audioTrack.appendChild(clipElement);
        });

        this.createPlayhead();
        this.updatePlayhead();
    }

    createClipElement(clip, type) {
        const clipElement = document.createElement('div');
        clipElement.className = `timeline-clip ${type}-clip ${clip.flip ? 'flipped' : ''}`;
        clipElement.setAttribute('data-clip-id', clip.id);
        clipElement.setAttribute('data-clip-type', type);

        const clipWidth = Math.max(40, clip.duration * this.engine.PIXELS_PER_SECOND);
        clipElement.style.width = `${clipWidth}px`;
        clipElement.style.left = `${clip.position.x}px`;
        clipElement.style.top = `${clip.position.y}px`;

        if (type === 'video') {
            clipElement.style.zIndex = clip.zIndex;
        }

        const isAudio = type === 'audio';
        const flipIcon = clip.flip ? '🔄' : '↔️';
        const flipTitle = clip.flip ? 'Unflip Video' : 'Flip Video';

        clipElement.innerHTML = `
            <div class="clip-content">
                <div class="clip-thumbnail">
                    <div class="clip-thumbnail-placeholder">${isAudio ? '🎵' : '🎬'}</div>
                    ${!isAudio ? `<div class="clip-layer">${clip.zIndex}</div>` : ''}
                    ${clip.flip ? '<div class="clip-flip-indicator">🔄</div>' : ''}
                </div>
                <div class="clip-info">
                    <div class="clip-name" title="${clip.name}">${clip.name}</div>
                    <div class="clip-duration">${this.utils.formatTime(clip.duration)}</div>
                    ${!isAudio ? `<div class="clip-speed">${clip.speed}x</div>` : ''}
                </div>
                <div class="clip-controls">
                    <button class="clip-btn preview-btn" data-clip-id="${clip.id}" title="Preview Clip">▶️</button>
                    ${!isAudio ? `
                        <button class="clip-btn flip-btn" data-clip-id="${clip.id}" title="${flipTitle}">${flipIcon}</button>
                    ` : ''}
                    <button class="clip-btn edit-btn" data-clip-id="${clip.id}" title="Edit Properties">⚙️</button>
                    <button class="clip-btn delete-btn" data-clip-id="${clip.id}" title="Delete Clip">🗑️</button>
                </div>
            </div>
            ${!isAudio ? `
                <div class="clip-resize-handle left" data-clip-id="${clip.id}" title="Resize Start"></div>
                <div class="clip-resize-handle right" data-clip-id="${clip.id}" title="Resize End"></div>
            ` : ''}
        `;

        this.setupClipInteractions(clipElement, clip.id);
        return clipElement;
    }

    setupClipInteractions(clipElement, clipId) {
        // Click to select
        clipElement.addEventListener('click', (e) => {
            if (!e.target.classList.contains('clip-btn')) {
                this.engine.selectClip(clipId);
            }
        });

        // Button events
        clipElement.querySelectorAll('.preview-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.engine.previewClip(clipId);
            });
        });

        clipElement.querySelectorAll('.flip-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.engine.flipClip(clipId);
            });
        });

        clipElement.querySelectorAll('.edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.engine.selectClip(clipId);
            });
        });

        clipElement.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.engine.removeFromTimeline(clipId);
            });
        });

        // Drag functionality
        this.makeClipDraggable(clipElement, clipId);

        // Resize functionality (video only)
        if (!clipElement.classList.contains('audio-clip')) {
            this.makeClipResizable(clipElement, clipId);
        }
    }

    makeClipDraggable(clipElement, clipId) {
        let startX, startLeft;

        const mouseMoveHandler = (e) => {
            if (!this.engine.isDragging) return;

            const deltaX = e.clientX - startX;
            let newLeft = Math.max(0, startLeft + deltaX);

            if (this.engine.snapToGrid) {
                newLeft = Math.round(newLeft / this.engine.snapThreshold) * this.engine.snapThreshold;
            }

            clipElement.style.left = newLeft + 'px';

            const clip = this.engine.timelineClips.find(c => c.id === clipId) ||
                        this.engine.audioClips.find(c => c.id === clipId);
            if (clip) {
                clip.position.x = newLeft;
                clip.timelineStart = newLeft / this.engine.PIXELS_PER_SECOND;
                clip.timelineEnd = clip.timelineStart + clip.duration;
            }
        };

        const mouseUpHandler = () => {
            this.engine.isDragging = false;
            document.removeEventListener('mousemove', mouseMoveHandler);
            document.removeEventListener('mouseup', mouseUpHandler);
            document.body.style.cursor = '';
            this.engine.calculateTotalDuration();
            this.updateTimelineUI();
        };

        clipElement.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('clip-btn') ||
                e.target.classList.contains('clip-resize-handle')) {
                return;
            }

            e.preventDefault();
            this.engine.isDragging = true;
            startX = e.clientX;
            startLeft = parseFloat(clipElement.style.left) || 0;
            this.engine.selectClip(clipId);

            document.body.style.cursor = 'grabbing';
            document.addEventListener('mousemove', mouseMoveHandler);
            document.addEventListener('mouseup', mouseUpHandler);
        });
    }

    makeClipResizable(clipElement, clipId) {
        const setupResizeHandle = (handle, side) => {
            let startX, startLeft, startWidth;

            const mouseMoveHandler = (e) => {
                if (!this.engine.isDragging) return;

                const deltaX = e.clientX - startX;
                const clip = this.engine.timelineClips.find(c => c.id === clipId);

                if (side === 'left') {
                    const newLeft = Math.max(0, startLeft + deltaX);
                    const newWidth = Math.max(40, startWidth - deltaX);

                    clipElement.style.left = newLeft + 'px';
                    clipElement.style.width = newWidth + 'px';

                    if (clip) {
                        clip.position.x = newLeft;
                        clip.duration = newWidth / this.engine.PIXELS_PER_SECOND;
                        clip.timelineStart = newLeft / this.engine.PIXELS_PER_SECOND;
                        clip.timelineEnd = clip.timelineStart + clip.duration;
                    }
                } else {
                    const newWidth = Math.max(40, startWidth + deltaX);
                    clipElement.style.width = newWidth + 'px';

                    if (clip) {
                        clip.duration = newWidth / this.engine.PIXELS_PER_SECOND;
                        clip.timelineEnd = clip.timelineStart + clip.duration;
                    }
                }
            };

            const mouseUpHandler = () => {
                this.engine.isDragging = false;
                document.removeEventListener('mousemove', mouseMoveHandler);
                document.removeEventListener('mouseup', mouseUpHandler);
                document.body.style.cursor = '';
                this.engine.calculateTotalDuration();
                this.updateTimelineUI();
            };

            handle.addEventListener('mousedown', (e) => {
                e.stopPropagation();
                e.preventDefault();
                this.engine.isDragging = true;
                startX = e.clientX;
                startLeft = parseFloat(clipElement.style.left);
                startWidth = parseFloat(clipElement.style.width);

                document.body.style.cursor = 'col-resize';
                document.addEventListener('mousemove', mouseMoveHandler);
                document.addEventListener('mouseup', mouseUpHandler);
            });
        };

        const leftHandle = clipElement.querySelector('.clip-resize-handle.left');
        const rightHandle = clipElement.querySelector('.clip-resize-handle.right');

        if (leftHandle) setupResizeHandle(leftHandle, 'left');
        if (rightHandle) setupResizeHandle(rightHandle, 'right');
    }

    // ========== PLAYHEAD MANAGEMENT ==========

    createPlayhead() {
        const videoTrack = document.getElementById('videoTrack');
        if (!videoTrack) return;

        const existingPlayhead = videoTrack.querySelector('.playhead');
        if (existingPlayhead) existingPlayhead.remove();

        const playhead = document.createElement('div');
        playhead.className = 'playhead';
        playhead.innerHTML = `
            <div class="playhead-line"></div>
            <div class="playhead-handle"></div>
            <div class="playhead-time">00:00</div>
        `;
        videoTrack.appendChild(playhead);
        this.engine.playheadElement = playhead;

        this.setupPlayheadDrag();
    }

    setupPlayheadDrag() {
        if (!this.engine.playheadElement) return;

        let isDragging = false;

        const mouseMoveHandler = (e) => {
            if (!isDragging) return;

            const track = this.engine.playheadElement.parentElement;
            const rect = track.getBoundingClientRect();
            const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
            this.engine.playheadPosition = (x / rect.width) * (this.engine.totalDuration / this.engine.PIXELS_PER_SECOND);

            this.updatePlayhead();
        };

        const mouseUpHandler = () => {
            isDragging = false;
            this.engine.playheadElement.classList.remove('dragging');
            document.removeEventListener('mousemove', mouseMoveHandler);
            document.removeEventListener('mouseup', mouseUpHandler);
        };

        this.engine.playheadElement.addEventListener('mousedown', (e) => {
            e.preventDefault();
            isDragging = true;
            this.engine.playheadElement.classList.add('dragging');

            if (this.engine.isPlaying) {
                this.engine.stopPlayback();
            }

            document.addEventListener('mousemove', mouseMoveHandler);
            document.addEventListener('mouseup', mouseUpHandler);
        });
    }

    updatePlayhead() {
        if (!this.engine.playheadElement) return;

        const x = this.engine.playheadPosition * this.engine.PIXELS_PER_SECOND;
        this.engine.playheadElement.style.left = x + 'px';

        const timeDisplay = this.engine.playheadElement.querySelector('.playhead-time');
        if (timeDisplay) {
            timeDisplay.textContent = this.utils.formatTime(this.engine.playheadPosition);
        }
    }

    // ========== TIMELINE RULER ==========

    generateTimelineRuler() {
        const ruler = document.getElementById('timelineRuler');
        if (!ruler) return;

        const totalSeconds = this.engine.totalDuration / this.engine.PIXELS_PER_SECOND;
        const width = this.engine.totalDuration;

        // Xác định khoảng cách giữa các vạch dựa trên zoom level
        let markSpacing;
        let timeStep;

        if (this.engine.zoomLevel <= 50) {
            markSpacing = this.engine.PIXELS_PER_SECOND * 10; // 10 giây
            timeStep = 10;
        } else if (this.engine.zoomLevel <= 100) {
            markSpacing = this.engine.PIXELS_PER_SECOND * 5; // 5 giây
            timeStep = 5;
        } else if (this.engine.zoomLevel <= 150) {
            markSpacing = this.engine.PIXELS_PER_SECOND * 2; // 2 giây
            timeStep = 2;
        } else {
            markSpacing = this.engine.PIXELS_PER_SECOND; // 1 giây
            timeStep = 1;
        }

        let rulerHTML = '';
        const maxMarks = Math.ceil(width / markSpacing);

        for (let i = 0; i <= maxMarks; i++) {
            const x = i * markSpacing;
            const seconds = i * timeStep;

            if (x > width) break;

            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = Math.floor(seconds % 60);

            // Vạch chính mỗi 10 giây hoặc mỗi phút
            const isMajorMark = seconds % 10 === 0 || seconds % 60 === 0;
            const isMinuteMark = seconds % 60 === 0;

            rulerHTML += `
                <div class="timeline-ruler-mark ${isMajorMark ? 'major-mark' : 'minor-mark'} ${isMinuteMark ? 'minute-mark' : ''}" 
                     style="left: ${x}px;">
                    <div class="ruler-line ${isMajorMark ? 'major-line' : 'minor-line'}"></div>
                    ${isMajorMark ? `
                    <div class="ruler-label">${minutes}:${remainingSeconds.toString().padStart(2, '0')}</div>
                    ` : ''}
                </div>
            `;

            // Thêm vạch phụ cho zoom cao
            if (this.engine.zoomLevel > 150 && timeStep > 1) {
                for (let j = 1; j < timeStep; j++) {
                    const subX = x + (j * this.engine.PIXELS_PER_SECOND);
                    if (subX > width) break;

                    rulerHTML += `
                        <div class="timeline-ruler-mark sub-mark" style="left: ${subX}px;">
                            <div class="ruler-line sub-line"></div>
                        </div>
                    `;
                }
            }
        }

        ruler.innerHTML = rulerHTML;
    }

    // ========== CLIP PROPERTIES ==========

    showClipProperties(clip) {
        console.log('Showing properties for clip:', clip);

        // Hiển thị thông tin clip trong properties panel
        const propertiesContent = document.querySelector('.properties-content');
        if (!propertiesContent) return;

        let propertiesHTML = `
            <div class="property-group">
                <label>Clip Information</label>
                <div class="property-item">
                    <span class="prop-label">Name:</span>
                    <span class="prop-value">${clip.name || 'Unknown'}</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Duration:</span>
                    <span class="prop-value">${this.utils.formatTime(clip.duration)}</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Start Time:</span>
                    <span class="prop-value">${this.utils.formatTime(clip.timelineStart)}</span>
                </div>
        `;

        if (clip.type === 'video') {
            propertiesHTML += `
                <div class="property-item">
                    <span class="prop-label">Speed:</span>
                    <span class="prop-value">${clip.speed}x</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Flipped:</span>
                    <span class="prop-value">${clip.flip ? 'Yes' : 'No'}</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Layer:</span>
                    <span class="prop-value">${clip.zIndex || 1}</span>
                </div>
            `;
        } else {
            propertiesHTML += `
                <div class="property-item">
                    <span class="prop-label">Volume:</span>
                    <span class="prop-value">${Math.round((clip.volume || 1) * 100)}%</span>
                </div>
            `;
        }

        propertiesHTML += `
            </div>
            <div class="property-actions">
                <button class="btn btn-secondary" onclick="window.timelineEngine.previewClip('${clip.id}')">
                    Preview Clip
                </button>
                ${clip.type === 'video' ? `
                <button class="btn btn-secondary" onclick="window.timelineEngine.toggleClipFlip('${clip.id}')">
                    ${clip.flip ? 'Unflip' : 'Flip'} Video
                </button>
                ` : ''}
                <button class="btn btn-danger" onclick="window.timelineEngine.removeFromTimeline('${clip.id}')">
                    Delete Clip
                </button>
            </div>
        `;

        propertiesContent.innerHTML = propertiesHTML;
    }

    hideClipProperties() {
        const propertiesContent = document.querySelector('.properties-content');
        if (!propertiesContent) return;

        // Hiển thị properties mặc định khi không có clip được chọn
        propertiesContent.innerHTML = `
            <div class="property-group">
                <label>Video Information</label>
                <div class="property-item">
                    <span class="prop-label">Duration:</span>
                    <span class="prop-value" id="vidDuration">--:--</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Resolution:</span>
                    <span class="prop-value" id="vidResolution">--</span>
                </div>
                <div class="property-item">
                    <span class="prop-label">Size:</span>
                    <span class="prop-value" id="vidSize">--</span>
                </div>
            </div>

            <div class="property-group">
                <label>Export Settings</label>
                <div class="property-item">
                    <span class="prop-label">Format:</span>
                    <select class="prop-select">
                        <option>MP4</option>
                        <option>WebM</option>
                        <option>MOV</option>
                    </select>
                </div>
                <div class="property-item">
                    <span class="prop-label">Quality:</span>
                    <select class="prop-select">
                        <option>High</option>
                        <option>Medium</option>
                        <option>Low</option>
                    </select>
                </div>
            </div>
        `;
    }

    // ========== UTILITY METHODS ==========

    updateTimelineStats() {
        // Implementation for updating timeline statistics
        const totalClips = this.engine.timelineClips.length + this.engine.audioClips.length;
        const totalDuration = this.engine.totalDuration / this.engine.PIXELS_PER_SECOND;

        console.log(`Timeline Stats: ${totalClips} clips, ${this.utils.formatTime(totalDuration)} total duration`);
    }

    updateTimeDisplay() {
        // Implementation for updating time display
        const timeDisplay = document.querySelector('.time-display');
        if (timeDisplay) {
            timeDisplay.textContent = this.utils.formatTime(this.engine.playheadPosition);
        }
    }
}