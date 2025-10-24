// TimelineUI.js - Complete Timeline UI Management
import { TimelineUtils } from './TimelineUtils.js';

export class TimelineUI {
    constructor(engine) {
        this.engine = engine;
        this.utils = new TimelineUtils();
    }

    createUIElements() {
        this.engine.timelineContainer = document.getElementById('timelineContainer');
        this.engine.timelineTrack = document.getElementById('timelineTrack');

        if (!this.engine.timelineContainer) {
            console.error('❌ Timeline container not found');
            return;
        }

        // Tạo viewport nếu chưa có
        if (!this.engine.timelineViewport) {
            const viewport = document.createElement('div');
            viewport.className = 'timeline-viewport';
            viewport.innerHTML = `
                <div class="timeline-ruler" id="timelineRuler"></div>
                <div class="timeline-track" id="timelineTrack"></div>
            `;

            const existingTrack = this.engine.timelineContainer.querySelector('#timelineTrack');
            if (existingTrack) {
                this.engine.timelineContainer.removeChild(existingTrack);
            }
            this.engine.timelineContainer.appendChild(viewport);
            this.engine.timelineViewport = viewport;
            this.engine.timelineTrack = viewport.querySelector('.timeline-track');
        }

        this.setupTimelineDragAndDrop();
        this.createPlayhead();
        this.createTimelineControls();

        // Khởi tạo source files
        this.updateSourceFiles();
    }

    setupTimelineUI() {
        this.updateTimelineUI();
        this.generateTimelineRuler();
        this.updateSourceFiles();
    }

    // ========== SOURCE FILES MANAGEMENT ==========

    updateSourceFiles() {
        const sourceFilesContainer = document.getElementById('source-files');
        if (!sourceFilesContainer) {
            console.warn('⚠️ Source files container not found');
            return;
        }

        // Lấy danh sách file từ global state
        const allFiles = [...(window.currentFiles?.downloads || []), ...(window.currentFiles?.outputs || [])];

        if (allFiles.length === 0) {
            sourceFilesContainer.innerHTML = `
                <div class="source-files-empty">
                    <p>📁 No files available</p>
                    <p class="empty-hint">Download or process videos first</p>
                </div>
            `;
            return;
        }

        const validFiles = allFiles.filter(file =>
            file && file.path && file.name && file.type === 'video'
        );

        if (validFiles.length === 0) {
            sourceFilesContainer.innerHTML = `
                <div class="source-files-empty">
                    <p>🎬 No video files found</p>
                    <p class="empty-hint">Only video files are shown here</p>
                </div>
            `;
            return;
        }

        sourceFilesContainer.innerHTML = validFiles.map(file => `
            <div class="source-file-item" 
                 draggable="true" 
                 data-file-path="${file.path}" 
                 data-file-name="${file.name}"
                 data-file-duration="${file.duration || 0}">
                <div class="source-file-thumbnail">
                    <div class="file-icon">🎬</div>
                </div>
                <div class="source-file-info">
                    <div class="source-file-name" title="${file.name}">${file.name}</div>
                    <div class="source-file-meta">
                        ${this.utils.formatTime(file.duration || 0)} • 
                        ${file.width || 0}x${file.height || 0}
                    </div>
                </div>
                <div class="source-file-actions">
                    <button class="btn btn-sm btn-success add-to-timeline-btn" 
                            data-file-path="${file.path}"
                            title="Add to Timeline">➕</button>
                </div>
            </div>
        `).join('');

        // Thêm event listeners
        this.setupSourceFileInteractions();
    }

    setupSourceFileInteractions() {
        const sourceFilesContainer = document.getElementById('source-files');
        if (!sourceFilesContainer) return;

        // Xử lý kéo thả
        sourceFilesContainer.querySelectorAll('.source-file-item').forEach(item => {
            item.addEventListener('dragstart', this.handleSourceFileDragStart.bind(this));
        });

        // Xử lý click nút thêm
        sourceFilesContainer.querySelectorAll('.add-to-timeline-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const filePath = btn.getAttribute('data-file-path');
                this.addSourceFileToTimeline(filePath);
            });
        });

        // Xử lý double click để thêm
        sourceFilesContainer.querySelectorAll('.source-file-item').forEach(item => {
            item.addEventListener('dblclick', () => {
                const filePath = item.getAttribute('data-file-path');
                this.addSourceFileToTimeline(filePath);
            });
        });
    }

    handleSourceFileDragStart(e) {
        const filePath = e.target.getAttribute('data-file-path') ||
                        e.target.closest('.source-file-item').getAttribute('data-file-path');
        const fileName = e.target.getAttribute('data-file-name') ||
                        e.target.closest('.source-file-item').getAttribute('data-file-name');

        if (filePath) {
            e.dataTransfer.setData('text/plain', JSON.stringify({
                path: filePath,
                name: fileName,
                type: 'video'
            }));
            e.dataTransfer.effectAllowed = 'copy';

            this.engine.showInfo(`📤 Dragging "${fileName}" to timeline...`);
        }
    }

    addSourceFileToTimeline(filePath) {
        if (!filePath) return;

        const allFiles = [...(window.currentFiles?.downloads || []), ...(window.currentFiles?.outputs || [])];
        const fileData = allFiles.find(file => file.path === filePath);

        if (fileData) {
            this.engine.addToTimeline(filePath, 0, null, fileData.name);
            this.engine.showSuccess(`✅ Added "${fileData.name}" to timeline`);
        } else {
            this.engine.showError('❌ File not found');
        }
    }

    // ========== TIMELINE DRAG & DROP ==========

    setupTimelineDragAndDrop() {
        if (!this.engine.timelineContainer) return;

        this.engine.timelineContainer.addEventListener('dragover', (e) => {
            if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('text/plain')) {
                e.preventDefault();
                this.engine.timelineContainer.classList.add('drag-over');
            }
        });

        this.engine.timelineContainer.addEventListener('dragleave', (e) => {
            if (!e.relatedTarget || e.relatedTarget.nodeName === 'HTML') {
                this.engine.timelineContainer.classList.remove('drag-over');
            }
        });

        this.engine.timelineContainer.addEventListener('drop', (e) => {
            e.preventDefault();
            this.engine.timelineContainer.classList.remove('drag-over');

            if (e.dataTransfer.files.length > 0) {
                this.handleFileDrop(e);
            } else if (e.dataTransfer.types.includes('text/plain')) {
                this.handleInternalDrop(e);
            }
        });
    }

    handleFileDrop(e) {
        e.preventDefault();
        this.engine.timelineContainer.classList.remove('drag-over');

        const files = Array.from(e.dataTransfer.files);
        const videoFiles = files.filter(file => file.type.startsWith('video/'));
        const audioFiles = files.filter(file => file.type.startsWith('audio/'));

        if (videoFiles.length > 0) {
            this.engine.showInfo(`📥 Processing ${videoFiles.length} video file(s)...`);
            videoFiles.forEach(file => {
                const objectURL = URL.createObjectURL(file);
                this.engine.addToTimeline(objectURL, this.getNextAvailablePosition(), null, file.name);
            });
        }

        if (audioFiles.length > 0) {
            audioFiles.forEach(file => {
                const objectURL = URL.createObjectURL(file);
                this.engine.addAudioToTimeline(objectURL, file.name);
            });
        }
    }

    handleInternalDrop(e) {
        try {
            const clipDataText = e.dataTransfer.getData('text/plain');
            if (!clipDataText) return;

            let clipData;
            try {
                clipData = JSON.parse(clipDataText);
            } catch (parseError) {
                console.error('❌ Failed to parse clip data:', parseError);
                return;
            }

            if (clipData && clipData.path) {
                const rect = this.engine.timelineTrack.getBoundingClientRect();
                const dropX = Math.max(0, e.clientX - rect.left);
                const startTime = dropX / this.engine.PIXELS_PER_SECOND;

                const existingClip = this.engine.timelineClips.find(clip => clip.file === clipData.path);
                if (existingClip) {
                    this.engine.showWarning(`⚠️ "${clipData.name}" is already in timeline`);
                    return;
                }

                this.engine.addToTimeline(clipData.path, startTime, null, clipData.name);
            }
        } catch (error) {
            console.error('❌ Error handling internal drop:', error);
        }
    }

    getNextAvailablePosition() {
        if (this.engine.timelineClips.length === 0) return 0;
        const lastClip = this.engine.timelineClips[this.engine.timelineClips.length - 1];
        return lastClip.timelineEnd + 0.5;
    }

    // ========== TIMELINE RENDERING ==========

    updateTimelineUI() {
        if (!this.engine.timelineTrack) return;

        const currentTime = performance.now();
        if (currentTime - this.engine.lastUpdateTime < this.engine.updateInterval) {
            return;
        }
        this.engine.lastUpdateTime = currentTime;

        if (this.engine.timelineClips.length === 0 && this.engine.audioClips.length === 0) {
            this.engine.timelineTrack.innerHTML = `
                <div class="timeline-empty">
                    <div>🎬</div>
                    <p>No clips in timeline</p>
                    <p class="timeline-empty-hint">Drag videos here or double-click files to add</p>
                </div>
            `;
            this.createPlayhead();
        } else {
            let timelineHTML = '';

            // Add video clips
            this.engine.timelineClips.forEach((clip) => {
                const clipWidth = Math.max(40, clip.duration * this.engine.PIXELS_PER_SECOND);
                timelineHTML += this.generateClipHTML(clip, clipWidth, false);
            });

            // Add audio clips
            this.engine.audioClips.forEach((clip) => {
                const clipWidth = Math.max(40, clip.duration * this.engine.PIXELS_PER_SECOND);
                timelineHTML += this.generateClipHTML(clip, clipWidth, true);
            });

            this.engine.timelineTrack.innerHTML = timelineHTML;
            this.setupClipInteractions();
            this.createPlayhead();
            this.updatePlayhead();
        }

        this.updateTimelineStats();
        this.updateTimeDisplay();
    }

    generateClipHTML(clip, clipWidth, isAudio) {
        const selected = this.engine.selectedClipId === clip.id ? 'selected' : '';
        const audioClass = isAudio ? 'audio-clip' : '';

        return `
            <div class="timeline-clip ${audioClass} ${selected}" 
                 data-clip-id="${clip.id}" 
                 style="left: ${clip.position.x}px; top: ${clip.position.y}px; width: ${clipWidth}px; ${!isAudio ? `z-index: ${clip.zIndex};` : ''}"
                 draggable="false">
                <div class="clip-content">
                    <div class="clip-thumbnail">
                        <div class="clip-thumbnail-placeholder">${isAudio ? '🎵' : '🎬'}</div>
                        ${!isAudio ? `<div class="clip-layer">${clip.zIndex}</div>` : ''}
                    </div>
                    <div class="clip-info">
                        <div class="clip-name">${clip.name}</div>
                        <div class="clip-duration">${this.utils.formatTime(clip.duration)}</div>
                    </div>
                    <div class="clip-controls">
                        ${!isAudio ? `
                            <button class="clip-btn preview-clip-btn" data-clip-id="${clip.id}" title="Preview">▶️</button>
                            <button class="clip-btn split-clip-btn" data-clip-id="${clip.id}" title="Split">✂️</button>
                            <button class="clip-btn edit-clip-btn" data-clip-id="${clip.id}" title="Edit">✏️</button>
                        ` : ''}
                        <button class="clip-btn remove-clip-btn" data-clip-id="${clip.id}" title="Delete">🗑️</button>
                    </div>
                </div>
                ${!isAudio ? `
                    <div class="clip-resize-handle left" data-clip-id="${clip.id}"></div>
                    <div class="clip-resize-handle right" data-clip-id="${clip.id}"></div>
                ` : ''}
            </div>
        `;
    }

    setupClipInteractions() {
        this.engine.timelineClips.forEach(clip => {
            const clipElement = document.querySelector(`[data-clip-id="${clip.id}"]`);
            if (clipElement) {
                this.makeClipDraggable(clipElement, clip.id);
                this.makeClipResizable(clipElement, clip.id);
            }
        });

        this.engine.audioClips.forEach(clip => {
            const clipElement = document.querySelector(`[data-clip-id="${clip.id}"]`);
            if (clipElement) {
                this.makeClipDraggable(clipElement, clip.id);
            }
        });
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

    // ========== TIMELINE CONTROLS ==========

    createTimelineControls() {
        if (!document.getElementById('timelineControlPanel')) {
            const controlPanel = document.createElement('div');
            controlPanel.id = 'timelineControlPanel';
            controlPanel.className = 'timeline-control-panel';
            controlPanel.innerHTML = `
                <div class="control-group">
                    <button class="btn btn-sm play-timeline-btn" title="Play/Pause Timeline">▶️</button>
                    <button class="btn btn-sm seek-start-btn" title="Go to Start">⏮️</button>
                    <button class="btn btn-sm seek-end-btn" title="Go to End">⏭️</button>
                    <span class="time-display">
                        <span id="currentTimeDisplay">00:00</span> / 
                        <span id="totalTimeDisplay">00:00</span>
                    </span>
                </div>
                <div class="control-group">
                    <button class="btn btn-sm" onclick="window.timelineEngine.zoomOut()" title="Zoom Out">🔍➖</button>
                    <span id="timelineZoom">${this.engine.zoomLevel}%</span>
                    <button class="btn btn-sm" onclick="window.timelineEngine.zoomIn()" title="Zoom In">🔍➕</button>
                </div>
                <div class="control-group">
                    <button class="btn btn-sm" onclick="window.timelineEngine.toggleSnap()" title="Toggle Snap to Grid">🧲</button>
                    <button class="btn btn-sm" onclick="window.timelineEngine.splitAtPlayhead()" title="Split at Playhead">✂️</button>
                    <button class="btn btn-sm" onclick="window.timelineEngine.exportTimeline()" title="Export Timeline">📤</button>
                </div>
            `;

            this.engine.timelineContainer.parentNode.insertBefore(controlPanel, this.engine.timelineContainer);
        }
    }

    // ========== PLAYHEAD MANAGEMENT ==========

    createPlayhead() {
        const existingPlayhead = this.engine.timelineTrack.querySelector('.playhead');
        if (existingPlayhead) existingPlayhead.remove();

        const playhead = document.createElement('div');
        playhead.className = 'playhead';
        playhead.innerHTML = `
            <div class="playhead-line"></div>
            <div class="playhead-handle"></div>
            <div class="playhead-time">00:00</div>
        `;
        this.engine.timelineTrack.appendChild(playhead);
        this.engine.playheadElement = playhead;

        this.setupPlayheadDrag();
    }

    setupPlayheadDrag() {
        if (!this.engine.playheadElement) return;

        let isDragging = false;

        const mouseMoveHandler = (e) => {
            if (!isDragging) return;

            const rect = this.engine.timelineTrack.getBoundingClientRect();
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
            timeDisplay.style.left = x + 'px';
        }

        this.updateTimeDisplay();
    }

    // ========== TIMELINE RULER ==========

    generateTimelineRuler() {
        const ruler = document.getElementById('timelineRuler');
        if (!ruler) return;

        const width = Math.max(800, this.engine.totalDuration);
        const markSpacing = this.engine.PIXELS_PER_SECOND;
        let rulerHTML = '';

        for (let x = 0; x <= width; x += markSpacing) {
            const seconds = x / this.engine.PIXELS_PER_SECOND;
            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = Math.floor(seconds % 60);
            const isMajorMark = seconds % 5 === 0;

            rulerHTML += `
                <div class="timeline-ruler-mark ${isMajorMark ? 'major-mark' : ''}" style="left: ${x}px;">
                    <div class="ruler-line ${isMajorMark ? 'major-line' : ''}"></div>
                    ${isMajorMark ? `
                    <div class="ruler-label">${minutes}:${remainingSeconds.toString().padStart(2, '0')}</div>
                    ` : ''}
                </div>
            `;
        }

        ruler.innerHTML = rulerHTML;
    }

    // ========== CLIP PROPERTIES ==========

    showClipProperties(clip) {
        const clipProperties = document.getElementById('clipProperties');
        if (!clipProperties) return;

        const isAudio = clip.type === 'audio';

        clipProperties.innerHTML = `
            <h4>⚙️ ${isAudio ? 'Audio' : 'Video'} Clip Properties: ${clip.name}</h4>
            <div class="property-group">
                <label>Timeline Position:</label>
                <div class="time-inputs">
                    <input type="number" id="editClipStart" value="${clip.timelineStart.toFixed(2)}" step="0.1" min="0" class="property-input">
                    <span>to</span>
                    <input type="number" id="editClipEnd" value="${clip.timelineEnd.toFixed(2)}" step="0.1" min="0" class="property-input">
                </div>
            </div>
            <div class="property-group">
                <label>Duration: ${this.utils.formatTime(clip.duration)}</label>
            </div>
            ${!isAudio ? `
            <div class="property-group">
                <label>Speed:</label>
                <input type="range" id="editClipSpeed" min="0.25" max="4" step="0.25" value="${clip.speed}" class="property-slider">
                <span id="speedValue">${clip.speed}x</span>
            </div>
            ` : ''}
            <div class="property-group">
                <label>Volume:</label>
                <input type="range" id="editClipVolume" min="0" max="200" value="${clip.volume * 100}" class="property-slider">
                <span id="volumeValue">${Math.round(clip.volume * 100)}%</span>
            </div>
            ${!isAudio ? `
            <div class="property-group">
                <label>Layer Controls:</label>
                <div class="layer-controls">
                    <button class="btn btn-sm" onclick="window.timelineEngine.moveLayer('${clip.id}', 'up')" title="Move Up">⬆️</button>
                    <button class="btn btn-sm" onclick="window.timelineEngine.moveLayer('${clip.id}', 'down')" title="Move Down">⬇️</button>
                    <button class="btn btn-sm" onclick="window.timelineEngine.bringToFront('${clip.id}')" title="Bring to Front">🎯</button>
                    <button class="btn btn-sm" onclick="window.timelineEngine.sendToBack('${clip.id}')" title="Send to Back">⏮️</button>
                </div>
            </div>
            ` : ''}
            <div class="property-actions">
                <button class="btn btn-primary" onclick="window.timelineEngine.updateClip('${clip.id}')">Update</button>
                <button class="btn btn-warning" onclick="window.timelineEngine.splitAtPlayhead()">Split at Playhead</button>
                <button class="btn btn-danger" onclick="window.timelineEngine.removeFromTimeline('${clip.id}')">Delete</button>
            </div>
        `;

        const speedSlider = document.getElementById('editClipSpeed');
        const volumeSlider = document.getElementById('editClipVolume');

        if (speedSlider) {
            speedSlider.addEventListener('input', (e) => {
                document.getElementById('speedValue').textContent = e.target.value + 'x';
            });
        }

        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                document.getElementById('volumeValue').textContent = e.target.value + '%';
            });
        }

        clipProperties.style.display = 'block';
    }

    hideClipProperties() {
        const clipProperties = document.getElementById('clipProperties');
        if (clipProperties) {
            clipProperties.style.display = 'none';
        }
    }

    // ========== UTILITY METHODS ==========

    updateTimelineStats() {
        const clipCount = document.getElementById('clipCount');
        const totalDuration = document.getElementById('totalDuration');

        if (clipCount) {
            clipCount.textContent = this.engine.timelineClips.length + this.engine.audioClips.length;
        }

        if (totalDuration) {
            const totalSeconds = this.engine.totalDuration / this.engine.PIXELS_PER_SECOND;
            totalDuration.textContent = this.utils.formatTime(totalSeconds);
        }
    }

    updateTimeDisplay() {
        const currentTimeDisplay = document.getElementById('currentTimeDisplay');
        const totalTimeDisplay = document.getElementById('totalTimeDisplay');

        if (currentTimeDisplay) {
            currentTimeDisplay.textContent = this.utils.formatTime(this.engine.playheadPosition);
        }

        if (totalTimeDisplay) {
            const totalSeconds = this.engine.totalDuration / this.engine.PIXELS_PER_SECOND;
            totalTimeDisplay.textContent = this.utils.formatTime(totalSeconds);
        }
    }
}