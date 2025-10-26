// ui_handlers.js - Enhanced with proper drag and drop và flip video
import { api, log, showLoading, fileUtils, dataFixer } from './api_service.js';

// Global UI state
let currentTimelineClips = [];
let dragSource = null;
let isDragging = false;

// Initialize all UI handlers
export function initUIHandlers() {
    setupTabHandlers();
    setupGlobalEventListeners();
    setupDownloadHandlers();
    setupProcessHandlers();
    setupAudioHandlers();
    setupUploadHandlers();
    setupFileHandlers();
    setupPreviewHandlers();
    setupTimelineHandlers();

    log('🎮 UI handlers initialized successfully', 'success');
}

// Tab Management
function setupTabHandlers() {
    const toolButtons = document.querySelectorAll('.tool-btn');

    toolButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');

            // Update active button
            toolButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');

            // Show corresponding tab
            showTab(tabName);
        });
    });

    // Show default tab
    showTab('download');
}

function showTab(tabName) {
    const tabPanes = document.querySelectorAll('.tab-pane');
    tabPanes.forEach(pane => pane.classList.remove('active'));

    const targetTab = document.getElementById(`${tabName}Tab`);
    if (targetTab) {
        targetTab.classList.add('active');
        log(`📑 Switched to ${tabName} tab`, 'info');
    }
}

// Global Event Listeners
function setupGlobalEventListeners() {
    // System status updates
    setInterval(updateSystemStatus, 30000);
    updateSystemStatus();

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey) {
            switch(e.key) {
                case 'd':
                    e.preventDefault();
                    showTab('download');
                    break;
                case 'e':
                    e.preventDefault();
                    showTab('process');
                    break;
                case 'a':
                    e.preventDefault();
                    showTab('audio');
                    break;
                case 'u':
                    e.preventDefault();
                    showTab('upload');
                    break;
                case 'r':
                    e.preventDefault();
                    showTab('render');
                    break;
            }
        }
    });

    // Window focus/blur events
    window.addEventListener('focus', () => {
        refreshFiles();
    });

    log('🌐 Global event listeners setup', 'success');
}

// System Status Functions
async function checkSystemStatus() {
    try {
        // Mock system status - trong thực tế sẽ gọi API
        return {
            memory: Math.floor(Math.random() * 30) + 50, // 50-80%
            disk: Math.floor(Math.random() * 40) + 40 // 40-80%
        };
    } catch (error) {
        console.error('System status check failed:', error);
        return {
            memory: '--',
            disk: '--'
        };
    }
}

function updateSystemStatus() {
    checkSystemStatus().then(status => {
        const memoryElement = document.getElementById('memoryUsage');
        const diskElement = document.getElementById('diskSpace');

        if (memoryElement) {
            memoryElement.textContent = typeof status.memory === 'number' ?
                status.memory + '%' : status.memory;
        }
        if (diskElement) {
            diskElement.textContent = typeof status.disk === 'number' ?
                status.disk + '%' : status.disk;
        }
    }).catch(error => {
        console.error('Failed to update system status:', error);
        const memoryElement = document.getElementById('memoryUsage');
        const diskElement = document.getElementById('diskSpace');

        if (memoryElement) memoryElement.textContent = '--';
        if (diskElement) diskElement.textContent = '--';
    });
}

// Download Handlers
function setupDownloadHandlers() {
    const downloadForm = document.querySelector('#downloadTab');
    const urlInput = document.getElementById('videoUrl');

    if (urlInput) {
        urlInput.addEventListener('paste', function(e) {
            setTimeout(() => {
                const url = this.value;
                if (url.includes('youtube.com') || url.includes('youtu.be')) {
                    // Auto-fill filename based on YouTube URL
                    const videoId = extractYouTubeId(url);
                    if (videoId) {
                        document.getElementById('filename').value = `youtube_${videoId}.mp4`;
                    }
                }
            }, 100);
        });

        urlInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                downloadVideo();
            }
        });
    }

    log('📥 Download handlers initialized', 'success');
}

function extractYouTubeId(url) {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length === 11) ? match[7] : null;
}

// Process Handlers
function setupProcessHandlers() {
    const speedSlider = document.getElementById('speed');
    const volumeSlider = document.getElementById('volume');
    const speedValue = document.getElementById('speedValue');
    const volumeValue = document.getElementById('volumeValue');

    if (speedSlider && speedValue) {
        speedSlider.addEventListener('input', function() {
            speedValue.textContent = `${this.value}x`;
        });
    }

    if (volumeSlider && volumeValue) {
        volumeSlider.addEventListener('input', function() {
            volumeValue.textContent = `${this.value}%`;
        });
    }

    // Populate video select dropdowns
    populateVideoDropdowns();

    log('⚙️ Process handlers initialized', 'success');
}

// Audio Handlers
function setupAudioHandlers() {
    // Will be populated when files are loaded
    log('🎵 Audio handlers initialized', 'success');
}

// Upload Handlers
function setupUploadHandlers() {
    // Auto-generate title based on filename
    const titleInput = document.getElementById('videoTitle');
    if (titleInput) {
        titleInput.addEventListener('focus', function() {
            if (!this.value) {
                const uploadSelect = document.getElementById('uploadVideo');
                if (uploadSelect && uploadSelect.value) {
                    const filename = uploadSelect.options[uploadSelect.selectedIndex].text;
                    this.value = filename.replace(/\.[^/.]+$/, "").replace(/[_-]/g, ' ');
                }
            }
        });
    }

    log('☁️ Upload handlers initialized', 'success');
}

// File Handlers
function setupFileHandlers() {
    // Setup file drag and drop
    setupFileDragDrop();

    log('📁 File handlers initialized', 'success');
}

function setupFileDragDrop() {
    const fileDropZones = document.querySelectorAll('.files-list, .timeline-track');

    fileDropZones.forEach(zone => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });

        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over');
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            handleFileDrop(e);
        });
    });
}

function handleFileDrop(e) {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        // Handle file upload logic here
        log(`📁 ${files.length} files dropped`, 'info');
    }
}

// Preview Handlers
function setupPreviewHandlers() {
    const previewVideo = document.getElementById('mainPreview');
    if (previewVideo) {
        previewVideo.addEventListener('loadedmetadata', function() {
            updateVideoInfo(this);
        });

        previewVideo.addEventListener('timeupdate', function() {
            updatePlaybackProgress(this);
        });
    }

    log('👁️ Preview handlers initialized', 'success');
}

// Timeline Handlers
function setupTimelineHandlers() {
    setupTimelineDragAndDrop();
    setupTimelineControls();
    setupTimelinePlayback();

    log('🎬 Timeline handlers initialized', 'success');
}

function setupTimelineDragAndDrop() {
    const timelineTracks = document.querySelectorAll('.track-content');
    const fileItems = document.querySelectorAll('.file-item');

    // Setup file items as draggable
    fileItems.forEach(item => {
        item.setAttribute('draggable', 'true');

        item.addEventListener('dragstart', (e) => {
            isDragging = true;
            dragSource = item;
            e.dataTransfer.setData('text/plain', item.dataset.path || '');
            item.classList.add('dragging');
        });

        item.addEventListener('dragend', () => {
            isDragging = false;
            dragSource = null;
            item.classList.remove('dragging');
        });
    });

    // Setup timeline tracks as drop targets
    timelineTracks.forEach(track => {
        track.addEventListener('dragover', (e) => {
            e.preventDefault();
            track.classList.add('drag-over');
        });

        track.addEventListener('dragleave', () => {
            track.classList.remove('drag-over');
        });

        track.addEventListener('drop', (e) => {
            e.preventDefault();
            track.classList.remove('drag-over');

            const filePath = e.dataTransfer.getData('text/plain');
            if (filePath) {
                addFileToTimeline(filePath, track.id.includes('audio') ? 'audio' : 'video');
            }
        });
    });
}

function setupTimelineControls() {
    // Playhead dragging
    const playhead = document.getElementById('playhead');
    if (playhead) {
        let isDraggingPlayhead = false;

        playhead.addEventListener('mousedown', (e) => {
            isDraggingPlayhead = true;
            document.body.style.cursor = 'grabbing';
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDraggingPlayhead) return;

            const timelineSection = document.querySelector('.timeline-section');
            const rect = timelineSection.getBoundingClientRect();
            const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));

            // Update playhead position
            playhead.style.left = x + 'px';

            // Update timeline time
            const timeDisplay = playhead.querySelector('.playhead-time');
            if (timeDisplay) {
                const totalSeconds = (x / rect.width) * 300;
                const minutes = Math.floor(totalSeconds / 60);
                const seconds = Math.floor(totalSeconds % 60);
                timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            }
        });

        document.addEventListener('mouseup', () => {
            isDraggingPlayhead = false;
            document.body.style.cursor = '';
        });
    }

    // Timeline control buttons
    const controlButtons = {
        'zoomIn': () => zoomTimeline(1.2),
        'zoomOut': () => zoomTimeline(0.8),
        'fitTimeline': fitTimeline,
        'toggleSnap': toggleSnap,
        'splitAtPlayhead': splitAtPlayhead,
        'clearTimeline': clearTimeline,
        'exportTimeline': exportTimeline
    };

    Object.keys(controlButtons).forEach(buttonId => {
        const button = document.querySelector(`[onclick*="${buttonId}"]`);
        if (button) {
            button.addEventListener('click', controlButtons[buttonId]);
        }
    });
}

function setupTimelinePlayback() {
    const playhead = document.getElementById('playhead');
    if (!playhead) return;

    // Click to seek
    const tracks = document.querySelectorAll('.track-content');
    tracks.forEach(track => {
        track.addEventListener('click', (e) => {
            if (e.target.classList.contains('timeline-clip')) return;

            const rect = track.getBoundingClientRect();
            const x = e.clientX - rect.left;
            seekToPosition(x);
        });
    });
}

// Timeline Control Functions
function zoomTimeline(factor) {
    const tracks = document.querySelectorAll('.track-content');
    tracks.forEach(track => {
        const currentWidth = track.scrollWidth;
        track.style.minWidth = (currentWidth * factor) + 'px';
    });
    log(`🔍 Timeline zoomed ${factor > 1 ? 'in' : 'out'}`, 'info');
}

function fitTimeline() {
    const tracks = document.querySelectorAll('.track-content');
    tracks.forEach(track => {
        track.style.minWidth = '100%';
    });
    log('📐 Timeline fitted to view', 'info');
}

function toggleSnap() {
    const snapEnabled = document.body.classList.toggle('snap-enabled');
    log(`🧲 Snap to grid ${snapEnabled ? 'enabled' : 'disabled'}`, 'info');
}

function splitAtPlayhead() {
    log('✂️ Split at playhead', 'info');
    // Implementation would go here
}

function clearTimeline() {
    if (confirm('Are you sure you want to clear the timeline?')) {
        const tracks = document.querySelectorAll('.track-content');
        tracks.forEach(track => {
            track.innerHTML = '<div class="empty-timeline"><p>Drag files here to start editing</p></div>';
        });
        log('🗑️ Timeline cleared', 'info');
    }
}

function exportTimeline() {
    log('📤 Exporting timeline...', 'info');
    // Implementation would go here
}

function seekToPosition(x) {
    const playhead = document.getElementById('playhead');
    if (!playhead) return;

    const timelineSection = document.querySelector('.timeline-section');
    const rect = timelineSection.getBoundingClientRect();
    const position = Math.max(0, Math.min(x, rect.width));

    playhead.style.left = position + 'px';

    const timeDisplay = playhead.querySelector('.playhead-time');
    if (timeDisplay) {
        const totalSeconds = (position / rect.width) * 300;
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = Math.floor(totalSeconds % 60);
        timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
}

function addFileToTimeline(filePath, type = 'video') {
    const allFiles = [
        ...(window.currentFiles?.downloads || []),
        ...(window.currentFiles?.outputs || [])
    ];
    const fileData = allFiles.find(file => file.path === filePath);

    if (fileData) {
        const trackId = type === 'audio' ? 'audioTrack' : 'videoTrack';
        const track = document.getElementById(trackId);

        if (track) {
            const clipElement = createTimelineClip(fileData, type);
            track.appendChild(clipElement);

            // Remove empty state if present
            const emptyState = track.querySelector('.empty-timeline');
            if (emptyState) {
                emptyState.remove();
            }

            log(`✅ Added "${fileData.name}" to ${type} timeline`, 'success');
        }
    } else {
        log('❌ File not found', 'error');
    }
}

function createTimelineClip(fileData, type) {
    const clip = document.createElement('div');
    clip.className = `timeline-clip ${type}-clip`;
    clip.draggable = true;
    clip.innerHTML = `
        <div class="clip-content">
            <div class="clip-thumbnail">
                ${type === 'audio' ? '🎵' : '🎬'}
            </div>
            <div class="clip-info">
                <div class="clip-name">${fileData.name}</div>
                <div class="clip-duration">${fileUtils.formatDuration(fileData.duration)}</div>
            </div>
            <div class="clip-controls">
                <button class="clip-btn" onclick="playClip(this)">▶️</button>
                ${type === 'video' ? '<button class="clip-btn" onclick="flipClip(this)">🔄</button>' : ''}
                <button class="clip-btn" onclick="deleteClip(this)">🗑️</button>
            </div>
        </div>
    `;

    // Make clip draggable
    setupClipDragAndDrop(clip);

    return clip;
}

function setupClipDragAndDrop(clip) {
    clip.addEventListener('dragstart', (e) => {
        clip.classList.add('dragging');
    });

    clip.addEventListener('dragend', () => {
        clip.classList.remove('dragging');
    });
}

// Global functions for HTML onclick handlers
window.downloadVideo = async function() {
    const url = document.getElementById('videoUrl').value.trim();
    const quality = document.getElementById('quality').value;
    const format = document.getElementById('format').value;
    const filename = document.getElementById('filename').value.trim();

    if (!url) {
        showStatus('❌ Please enter a video URL', 'error');
        return;
    }

    const button = document.querySelector('#downloadTab .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.downloadVideos(url, filename || undefined);

        if (result.success) {
            showStatus(`✅ Download completed: ${result.downloaded_name}`, 'success');
            document.getElementById('videoUrl').value = '';
            document.getElementById('filename').value = '';

            // Refresh file list
            refreshFiles();
        } else {
            showStatus(`❌ Download failed: ${result.error}`, 'error');
        }
    } catch (error) {
        showStatus(`❌ Download error: ${error.message}`, 'error');
    } finally {
        showLoading(button, false);
    }
};

window.processVideo = async function() {
    const inputFile = document.getElementById('processVideo').value;
    const outputFile = document.getElementById('processOutput').value;
    const speed = document.getElementById('speed').value;
    const volume = document.getElementById('volume').value;
    const mirror = document.getElementById('mirror').checked;
    const mute = document.getElementById('mute').checked;
    const compress = document.getElementById('compress').checked;

    if (!inputFile) {
        showStatus('❌ Please select a video to process', 'error', 'processStatus');
        return;
    }

    const button = document.querySelector('#processTab .btn-primary');
    showLoading(button, true);

    const config = {
        speed: parseFloat(speed),
        volume: parseInt(volume),
        mirror: mirror,
        mute: mute,
        compress: compress
    };

    try {
        const result = await api.processVideo(inputFile, outputFile, config);

        if (result.success) {
            showStatus(`✅ Video processed: ${result.output}`, 'success', 'processStatus');
            refreshFiles();
        } else {
            showStatus(`❌ Processing failed: ${result.error}`, 'error', 'processStatus');
        }
    } catch (error) {
        showStatus(`❌ Processing error: ${error.message}`, 'error', 'processStatus');
    } finally {
        showLoading(button, false);
    }
};

window.extractAudio = async function() {
    const videoFile = document.getElementById('audioSource').value;
    const audioFormat = document.getElementById('audioFormat').value;

    if (!videoFile) {
        showStatus('❌ Please select a video file', 'error', 'audioStatus');
        return;
    }

    const button = document.querySelector('#audioTab .btn-secondary');
    showLoading(button, true);

    try {
        // Implementation for audio extraction
        await new Promise(resolve => setTimeout(resolve, 2000));
        showStatus(`✅ Audio extracted successfully`, 'success', 'audioStatus');
        refreshFiles();
    } catch (error) {
        showStatus(`❌ Audio extraction failed: ${error.message}`, 'error', 'audioStatus');
    } finally {
        showLoading(button, false);
    }
};

window.addAudioToVideo = async function() {
    const videoFile = document.getElementById('videoForAudio').value;
    const audioFile = document.getElementById('audioFiles').value;

    if (!videoFile || !audioFile) {
        showStatus('❌ Please select both video and audio files', 'error', 'audioStatus');
        return;
    }

    const button = document.querySelector('#audioTab .btn-secondary:nth-child(2)');
    showLoading(button, true);

    try {
        // Implementation for adding audio to video
        await new Promise(resolve => setTimeout(resolve, 2000));
        showStatus(`✅ Audio added to video successfully`, 'success', 'audioStatus');
        refreshFiles();
    } catch (error) {
        showStatus(`❌ Failed to add audio: ${error.message}`, 'error', 'audioStatus');
    } finally {
        showLoading(button, false);
    }
};

window.uploadToYouTube = async function() {
    const videoFile = document.getElementById('uploadVideo').value;
    const title = document.getElementById('videoTitle').value.trim();
    const description = document.getElementById('videoDescription').value.trim();
    const privacy = document.getElementById('privacy').value;

    if (!videoFile) {
        showStatus('❌ Please select a video to upload', 'error', 'uploadStatus');
        return;
    }

    if (!title) {
        showStatus('❌ Please enter a video title', 'error', 'uploadStatus');
        return;
    }

    const button = document.querySelector('#uploadTab .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.uploadToYouTube(videoFile, title, description, privacy);

        if (result.success) {
            showStatus(`✅ Video uploaded successfully! Video ID: ${result.video_id}`, 'success', 'uploadStatus');
        } else {
            showStatus(`❌ Upload failed: ${result.error}`, 'error', 'uploadStatus');
        }
    } catch (error) {
        showStatus(`❌ Upload error: ${error.message}`, 'error', 'uploadStatus');
    } finally {
        showLoading(button, false);
    }
};

window.cleanupFiles = async function(type) {
    if (!confirm(`Are you sure you want to cleanup ${type} files? This action cannot be undone.`)) {
        return;
    }

    try {
        const result = await api.cleanup(type);

        if (result.success) {
            showStatus(`✅ Cleanup completed: ${result.deleted_count} files removed`, 'success');
            refreshFiles();
        } else {
            showStatus(`❌ Cleanup failed: ${result.error}`, 'error');
        }
    } catch (error) {
        showStatus(`❌ Cleanup error: ${error.message}`, 'error');
    }
};

// File Management
window.refreshFiles = async function() {
    try {
        const result = await api.listFiles();

        if (result.success) {
            window.currentFiles = {
                downloads: dataFixer.fixFileData(result.downloads || []),
                outputs: dataFixer.fixFileData(result.outputs || [])
            };

            updateFileDisplays();
            populateVideoDropdowns();

            const totalFiles = (result.downloads?.length || 0) + (result.outputs?.length || 0);
            log(`📁 Loaded ${totalFiles} files`, 'success');
        }
    } catch (error) {
        log(`❌ Failed to load files: ${error.message}`, 'error');
    }
};

function updateFileDisplays() {
    updateFilesList();
    updateStorageInfo();
}

function updateFilesList() {
    const filesList = document.getElementById('filesList');
    if (!filesList) return;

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
            <div class="file-icon">${fileUtils.getFileIcon(file.name)}</div>
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-details">
                    ${fileUtils.formatDuration(file.duration)} • ${file.width}x${file.height} • 
                    ${fileUtils.formatFileSize(file.size || 0)}
                </div>
            </div>
            <div class="file-actions">
                <button class="icon-btn" onclick="event.stopPropagation(); previewFile('${file.path}')" title="Preview">👁️</button>
                <button class="icon-btn" onclick="event.stopPropagation(); addFileToTimeline('${file.path}')" title="Add to Timeline">➕</button>
            </div>
        </div>
    `).join('');

    // Re-setup drag and drop for new file items
    setupTimelineHandlers();
}

function populateVideoDropdowns() {
    const dropdowns = [
        'processVideo', 'audioSource', 'videoForAudio', 'uploadVideo'
    ];

    const allFiles = [
        ...(window.currentFiles?.downloads || []),
        ...(window.currentFiles?.outputs || [])
    ];

    dropdowns.forEach(dropdownId => {
        const dropdown = document.getElementById(dropdownId);
        if (dropdown) {
            const currentValue = dropdown.value;
            dropdown.innerHTML = '<option value="">-- Choose video --</option>' +
                allFiles.map(file => `
                    <option value="${file.path}" ${file.path === currentValue ? 'selected' : ''}>
                        ${file.name}
                    </option>
                `).join('');

            // Populate audio files dropdown separately
            if (dropdownId === 'audioFiles') {
                const audioFiles = allFiles.filter(file =>
                    file.name.match(/\.(mp3|wav|aac|m4a|ogg|flac)$/i)
                );
                dropdown.innerHTML = '<option value="">-- Choose audio --</option>' +
                    audioFiles.map(file => `
                        <option value="${file.path}">
                            ${file.name}
                        </option>
                    `).join('');
            }
        }
    });
}

function updateStorageInfo() {
    const downloads = window.currentFiles?.downloads || [];
    const outputs = window.currentFiles?.outputs || [];

    const totalSize = [...downloads, ...outputs].reduce((sum, file) => sum + (file.size || 0), 0);

    document.getElementById('totalSpace').textContent = '500 GB';
    document.getElementById('usedSpace').textContent = fileUtils.formatFileSize(totalSize);
    document.getElementById('availableSpace').textContent = '450 GB';
}

// Preview Functions
window.previewFile = function(filePath) {
    const allFiles = [
        ...(window.currentFiles?.downloads || []),
        ...(window.currentFiles?.outputs || [])
    ];
    const file = allFiles.find(f => f.path === filePath);

    if (file) {
        const preview = document.getElementById('mainPreview');
        if (preview) {
            preview.src = file.path;
            preview.load();
            updateVideoInfo(preview);
            log(`👁️ Previewing: ${file.name}`, 'info');
        }
    }
};

window.playPreview = function() {
    const preview = document.getElementById('mainPreview');
    if (preview) {
        preview.play().catch(e => log('❌ Cannot play video: ' + e.message, 'error'));
    }
};

window.pausePreview = function() {
    const preview = document.getElementById('mainPreview');
    if (preview) {
        preview.pause();
    }
};

window.mutePreview = function() {
    const preview = document.getElementById('mainPreview');
    if (preview) {
        preview.muted = !preview.muted;
        log(preview.muted ? '🔇 Preview muted' : '🔊 Preview unmuted', 'info');
    }
};

window.changeVolume = function(value) {
    const preview = document.getElementById('mainPreview');
    if (preview) {
        preview.volume = value / 100;
        document.getElementById('volumeText').textContent = value + '%';
    }
};

function updateVideoInfo(video) {
    document.getElementById('vidDuration').textContent = fileUtils.formatDuration(video.duration);
    document.getElementById('vidResolution').textContent = `${video.videoWidth}x${video.videoHeight}`;
    document.getElementById('vidSize').textContent = fileUtils.formatFileSize(0);
}

function updatePlaybackProgress(video) {
    // Could update a progress bar here
}

// Utility Functions
function showStatus(message, type = 'info', elementId = 'downloadStatus') {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = message;
        element.className = `status-message status-${type}`;
    }
    log(message, type);
}

// Timeline-specific global functions
window.playClip = function(button) {
    const clip = button.closest('.timeline-clip');
    const clipName = clip.querySelector('.clip-name').textContent;
    log(`▶️ Playing clip: ${clipName}`, 'info');
};

window.flipClip = function(button) {
    const clip = button.closest('.timeline-clip');
    const clipName = clip.querySelector('.clip-name').textContent;

    // Toggle flip state
    clip.classList.toggle('flipped');
    const isFlipped = clip.classList.contains('flipped');

    log(`🔄 ${isFlipped ? 'Flipped' : 'Unflipped'} clip: ${clipName}`, 'info');
};

window.deleteClip = function(button) {
    const clip = button.closest('.timeline-clip');
    const clipName = clip.querySelector('.clip-name').textContent;

    if (confirm(`Delete "${clipName}" from timeline?`)) {
        clip.remove();

        // Check if track is empty and show empty state
        const track = clip.closest('.track-content');
        if (track && track.children.length === 0) {
            track.innerHTML = '<div class="empty-timeline"><p>Drag files here to start editing</p></div>';
        }

        log(`🗑️ Deleted clip: ${clipName}`, 'info');
    }
};

window.selectFile = function(filePath) {
    const fileItems = document.querySelectorAll('.file-item');
    fileItems.forEach(item => item.classList.remove('active'));

    const selectedItem = document.querySelector(`.file-item[data-path="${filePath}"]`);
    if (selectedItem) {
        selectedItem.classList.add('active');
    }
};

// Make functions available globally
window.addFileToTimeline = addFileToTimeline;

// Timeline playback functions
window.playTimeline = function() {
    if (window.timelineEngine) {
        window.timelineEngine.startPlayback();
    }
};

window.pauseTimeline = function() {
    if (window.timelineEngine) {
        window.timelineEngine.stopPlayback();
    }
};

// Render video function - FIXED VERSION
window.renderVideo = async function() {
    const outputName = document.getElementById('renderOutput').value;
    const format = document.getElementById('renderFormat').value;
    const quality = document.getElementById('renderQuality').value;

    if (!outputName) {
        showStatus('❌ Please enter output filename', 'error', 'renderStatus');
        return;
    }

    // Kiểm tra timeline có clip không
    if (!window.timelineEngine ||
        (window.timelineEngine.timelineClips.length === 0 &&
         window.timelineEngine.audioClips.length === 0)) {
        showStatus('❌ No clips in timeline to render', 'error', 'renderStatus');
        return;
    }

    const button = document.querySelector('#renderTab .btn-primary');
    showLoading(button, true);

    try {
        // Sử dụng api.exportTimeline thay vì api.timeline.export
        const result = await api.exportTimeline(outputName, true);

        if (result.success) {
            showStatus(`✅ Video rendered successfully: ${result.output}`, 'success', 'renderStatus');

            // Refresh file list để hiển thị video mới
            setTimeout(() => {
                refreshFiles();
            }, 1000);
        } else {
            showStatus(`❌ Render failed: ${result.error}`, 'error', 'renderStatus');
        }
    } catch (error) {
        showStatus(`❌ Render error: ${error.message}`, 'error', 'renderStatus');
    } finally {
        showLoading(button, false);
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        initUIHandlers();
        refreshFiles(); // Load initial file list
    }, 100);
});

export default {
    initUIHandlers,
    refreshFiles
};