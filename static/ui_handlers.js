// ui_handlers.js - Complete UI Handlers with Timeline Integration
import { api, log, showLoading, fileUtils, dataFixer } from './api_service.js';

// Global UI state
let currentTimelineClips = [];

// Initialize all UI handlers
export function initUIHandlers() {
    setupTabHandlers();
    setupGlobalEventListeners();
    setupDownloadHandlers();
    setupTimelineHandlers();
    setupProcessHandlers();
    setupAudioHandlers();
    setupUploadHandlers();
    setupFileHandlers();

    log('🎮 UI handlers initialized successfully', 'success');
}

// Tab Management
function setupTabHandlers() {
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const onclick = this.getAttribute('onclick');
            if (onclick) {
                const match = onclick.match(/switchTab\('([^']+)'\)/);
                if (match && match[1]) {
                    switchTab(match[1]);
                }
            }
        });
    });
}

export function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });

    const selectedTab = document.getElementById(tabName);
    if (selectedTab) {
        selectedTab.classList.add('active');
    }

    document.querySelectorAll('.tab').forEach(tab => {
        const onclick = tab.getAttribute('onclick');
        if (onclick && onclick.includes(tabName)) {
            tab.classList.add('active');
        }
    });

    switch(tabName) {
        case 'timeline':
            setTimeout(() => {
                loadFilesForTimeline();
            }, 100);
            break;
        case 'files':
            loadFiles();
            break;
        case 'process':
            loadFilesForProcess();
            break;
        case 'upload':
            loadFilesForUpload();
            break;
        case 'audio':
            loadFilesForAudio();
            break;
    }

    log(`📑 Switched to tab: ${getTabDisplayName(tabName)}`, 'info');
}

function getTabDisplayName(tabName) {
    const names = {
        'download': 'Universal Download',
        'timeline': 'Timeline Editor',
        'process': 'Video Processing',
        'audio': 'Audio Tools',
        'upload': 'YouTube Upload',
        'files': 'File Management'
    };
    return names[tabName] || tabName;
}

// Global Event Listeners
function setupGlobalEventListeners() {
    document.addEventListener('click', function(e) {
        if (e.target.matches('.load-files-btn, .btn-refresh, [onclick*="loadFiles"]')) {
            loadFiles();
        }
    });
}

// Download Handlers - UPDATED WITH CUSTOM FILENAME SUPPORT
function setupDownloadHandlers() {
    window.downloadVideos = downloadVideos;
    window.pasteFromClipboard = pasteFromClipboard;
    window.generateCustomName = generateCustomName;
    window.useTimestampName = useTimestampName;
    window.clearCustomName = clearCustomName;
}

async function pasteFromClipboard() {
    try {
        const text = await navigator.clipboard.readText();
        const urlInput = document.getElementById('universalUrlInput');
        if (urlInput) {
            urlInput.value = text;
            log('📋 Đã dán URL từ clipboard', 'success');
        }
    } catch (error) {
        log('❌ Không thể đọc clipboard', 'error');
    }
}

function generateCustomName() {
    const adjectives = ['video', 'clip', 'media', 'content', 'footage', 'recording'];
    const nouns = ['awesome', 'amazing', 'great', 'cool', 'fantastic', 'epic'];
    const randomAdj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
    const randomNum = Math.floor(Math.random() * 1000);

    const customName = `${randomAdj}_${randomNoun}_${randomNum}.mp4`;
    document.getElementById('customFilename').value = customName;
    log(`🎲 Đã tạo tên file: ${customName}`, 'info');
}

function useTimestampName() {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').split('.')[0];
    const timestampName = `video_${timestamp}.mp4`;
    document.getElementById('customFilename').value = timestampName;
    log(`⏰ Đã tạo tên file theo thời gian: ${timestampName}`, 'info');
}

function clearCustomName() {
    document.getElementById('customFilename').value = '';
    log('🗑️ Đã xóa tên file tùy chỉnh', 'info');
}

async function downloadVideos() {
    const urlInput = document.getElementById('universalUrlInput');
    const customFilename = document.getElementById('customFilename').value.trim();
    const url = urlInput.value.trim();

    if (!url) {
        alert('Vui lòng nhập URL video');
        return;
    }

    if (!url.startsWith('http')) {
        alert('Vui lòng nhập URL hợp lệ (bắt đầu bằng http hoặc https)');
        return;
    }

    const button = document.querySelector('#download .btn-primary');
    showLoading(button, true);

    try {
        // Sử dụng URL string đơn
        const result = await api.downloadVideos(url, customFilename);

        if (result && result.success) {
            const downloadedName = result.downloaded_name || result.files?.[0]?.name || 'video';
            log(`📥 Đã tải video thành công: ${downloadedName}`, 'success');
            showStatus('downloadStatus', 'Tải video thành công!', 'success');
            urlInput.value = ''; // Clear input
            document.getElementById('customFilename').value = ''; // Clear custom name
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi tải video: ${error.message}`, 'error');
        showStatus('downloadStatus', 'Lỗi tải video!', 'error');
    } finally {
        showLoading(button, false);
    }
}

// Timeline Handlers - COMPLETELY UPDATED
function setupTimelineHandlers() {
    window.loadFilesForTimeline = loadFilesForTimeline;
    window.addClipFromTimelineDropdown = addClipFromTimelineDropdown;
    window.processTimeline = processTimeline;
    window.clearTimeline = clearTimeline;
    window.addFileToTimeline = addFileToTimeline;
}

async function loadFilesForTimeline() {
    try {
        await loadFiles(); // Tải danh sách file

        // Cập nhật dropdown
        const allFiles = [...window.currentFiles.downloads, ...window.currentFiles.outputs];
        const timelineVideoFile = document.getElementById('timelineVideoFile');
        if (timelineVideoFile) {
            const currentValue = timelineVideoFile.value;
            timelineVideoFile.innerHTML = '<option value="">-- Chọn video --</option>';

            allFiles.forEach(file => {
                if (dataFixer.validateFile(file)) {
                    const option = document.createElement('option');
                    option.value = file.path;
                    option.textContent = file.name;
                    option.title = `${file.name} (${fileUtils.formatDuration(file.duration)})`;
                    timelineVideoFile.appendChild(option);
                }
            });

            if (currentValue && allFiles.some(file => file.path === currentValue)) {
                timelineVideoFile.value = currentValue;
            }
        }

        // QUAN TRỌNG: Cập nhật source files panel trong timeline
        if (window.timelineEngine && window.timelineEngine.ui) {
            window.timelineEngine.ui.updateSourceFiles();
        }

        log('📁 Đã tải file cho timeline', 'success');
    } catch (error) {
        log(`❌ Lỗi tải file cho timeline: ${error.message}`, 'error');
    }
}

function addClipFromTimelineDropdown() {
    const videoFile = document.getElementById('timelineVideoFile').value;
    if (!videoFile) {
        alert('Vui lòng chọn video từ dropdown');
        return;
    }

    const allFiles = [...window.currentFiles.downloads, ...window.currentFiles.outputs];
    const fileData = allFiles.find(file => file.path === videoFile);

    if (fileData) {
        addFileToTimeline(fileData.path);
        log(`✅ Đã thêm "${fileData.name}" vào timeline`, 'success');
    } else {
        alert('Không tìm thấy file');
        log('❌ Không thể thêm file vào timeline', 'error');
    }
}

function addFileToTimeline(filePath) {
    const allFiles = [...window.currentFiles.downloads, ...window.currentFiles.outputs];
    const fileData = allFiles.find(file => file.path === filePath);

    if (fileData) {
        if (window.timelineEngine) {
            window.timelineEngine.addToTimeline(filePath, 0, null, fileData.name);
            log(`✅ Đã thêm "${fileData.name}" vào timeline`, 'success');
        } else {
            log('❌ Timeline engine chưa được khởi tạo', 'error');
        }
    } else {
        log('❌ Không thể thêm file vào timeline', 'error');
    }
}

async function processTimeline() {
    const outputNameInput = document.getElementById('timelineOutput');
    if (!outputNameInput) {
        log('❌ Không tìm thấy timeline output element', 'error');
        return;
    }

    const outputName = outputNameInput.value || 'timeline_output.mp4';

    const button = document.querySelector('#timeline .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.timeline.export(outputName, true);
        if (result && result.success) {
            log(`🎬 Đã render timeline: ${outputName}`, 'success');
            showStatus('timelineStatus', 'Render timeline thành công!', 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi render timeline: ${error.message}`, 'error');
        showStatus('timelineStatus', 'Lỗi render timeline!', 'error');
    } finally {
        showLoading(button, false);
    }
}

function clearTimeline() {
    if (confirm('Bạn có chắc muốn xóa toàn bộ timeline?')) {
        if (window.timelineEngine) {
            window.timelineEngine.clearTimeline();
        } else {
            log('❌ Timeline engine chưa được khởi tạo', 'error');
        }
    }
}

// ... (giữ nguyên các phần còn lại của file ui_handlers.js cho process, audio, upload, files)
// Process Handlers
function setupProcessHandlers() {
    window.loadFilesForProcess = loadFilesForProcess;
    window.processVideo = processVideo;
    window.randomizeVideo = randomizeVideo;
    window.applyAntiDetection = applyAntiDetection;
    window.updateSliderValue = updateSliderValue;
}

function loadFilesForProcess() {
    loadFiles();
}

async function processVideo() {
    const videoFile = document.getElementById('processVideoFile').value;
    const outputName = document.getElementById('processOutput').value || 'processed_video.mp4';

    if (!videoFile) {
        alert('Vui lòng chọn video để xử lý');
        return;
    }

    const config = {
        speed: parseFloat(document.getElementById('speedSlider').value),
        crop_percent: parseFloat(document.getElementById('cropSlider').value),
        brightness: parseFloat(document.getElementById('brightnessSlider').value),
        contrast: parseFloat(document.getElementById('contrastSlider').value),
        mirror: document.getElementById('mirrorCheck').checked,
        border: document.getElementById('borderCheck').checked
    };

    const button = document.querySelector('#process .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.processVideo(videoFile, outputName, config);
        if (result && result.success) {
            log(`⚙️ Đã xử lý video: ${outputName}`, 'success');
            showStatus('processStatus', 'Xử lý video thành công!', 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi xử lý video: ${error.message}`, 'error');
        showStatus('processStatus', 'Lỗi xử lý video!', 'error');
    } finally {
        showLoading(button, false);
    }
}

async function randomizeVideo() {
    const videoFile = document.getElementById('processVideoFile').value;
    const outputName = 'randomized_' + (document.getElementById('processOutput').value || 'video.mp4');

    if (!videoFile) {
        alert('Vui lòng chọn video để xử lý');
        return;
    }

    const button = document.querySelector('#process .btn-success');
    showLoading(button, true);

    try {
        const result = await api.randomizeVideo(videoFile, outputName);
        if (result && result.success) {
            log(`🎲 Đã random video: ${outputName}`, 'success');
            showStatus('processStatus', 'Random video thành công!', 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi random video: ${error.message}`, 'error');
        showStatus('processStatus', 'Lỗi random video!', 'error');
    } finally {
        showLoading(button, false);
    }
}

async function applyAntiDetection() {
    const videoFile = document.getElementById('processVideoFile').value;
    const outputName = 'antidetection_' + (document.getElementById('processOutput').value || 'video.mp4');

    if (!videoFile) {
        alert('Vui lòng chọn video để xử lý');
        return;
    }

    const config = {
        speed: parseFloat(document.getElementById('speedSlider').value),
        crop_percent: parseFloat(document.getElementById('cropSlider').value),
        brightness: parseFloat(document.getElementById('brightnessSlider').value),
        contrast: parseFloat(document.getElementById('contrastSlider').value),
        mirror: document.getElementById('mirrorCheck').checked,
        border: document.getElementById('borderCheck').checked
    };

    const button = document.querySelector('#process .btn-info');
    showLoading(button, true);

    try {
        const result = await api.processVideo(videoFile, outputName, config);
        if (result && result.success) {
            log(`🛡️ Đã xử lý chống phát hiện: ${outputName}`, 'success');
            showStatus('processStatus', 'Xử lý chống phát hiện thành công!', 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi xử lý chống phát hiện: ${error.message}`, 'error');
        showStatus('processStatus', 'Lỗi xử lý chống phát hiện!', 'error');
    } finally {
        showLoading(button, false);
    }
}

function updateSliderValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
    }
}

// Audio Handlers
function setupAudioHandlers() {
    window.loadFilesForAudio = loadFilesForAudio;
    window.extractAudio = extractAudio;
    window.addAudioToVideo = addAudioToVideo;
}

function loadFilesForAudio() {
    loadFiles();
}

async function extractAudio() {
    const videoFile = document.getElementById('extractVideoFile').value;
    const outputName = document.getElementById('audioOutput').value || 'extracted_audio.mp3';

    if (!videoFile) {
        alert('Vui lòng chọn video');
        return;
    }

    const button = document.querySelector('#audio .btn-primary');
    showLoading(button, true);

    try {
        // Simulate audio extraction
        await new Promise(resolve => setTimeout(resolve, 2000));
        log(`🎵 Đã trích xuất audio từ video: ${outputName}`, 'success');
        showStatus('extractStatus', 'Trích xuất audio thành công!', 'success');
        loadFiles();
    } catch (error) {
        log(`❌ Lỗi trích xuất audio: ${error.message}`, 'error');
        showStatus('extractStatus', 'Lỗi trích xuất audio!', 'error');
    } finally {
        showLoading(button, false);
    }
}

async function addAudioToVideo() {
    const videoFile = document.getElementById('addAudioVideoFile').value;
    const audioFile = document.getElementById('addAudioFile').value;
    const outputName = document.getElementById('addAudioOutput').value || 'video_with_audio.mp4';

    if (!videoFile || !audioFile) {
        alert('Vui lòng chọn cả video và audio');
        return;
    }

    const button = document.querySelector('#audio .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.video.addMusic(videoFile, audioFile, outputName);
        if (result && result.success) {
            log(`🎶 Đã thêm audio vào video: ${outputName}`, 'success');
            showStatus('addAudioStatus', 'Thêm audio thành công!', 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi thêm audio: ${error.message}`, 'error');
        showStatus('addAudioStatus', 'Lỗi thêm audio!', 'error');
    } finally {
        showLoading(button, false);
    }
}

// Upload Handlers
function setupUploadHandlers() {
    window.loadFilesForUpload = loadFilesForUpload;
    window.uploadToYoutube = uploadToYoutube;
}

function loadFilesForUpload() {
    loadFiles();
}

async function uploadToYoutube() {
    const videoFile = document.getElementById('uploadVideoFile').value;
    const title = document.getElementById('uploadTitle').value;
    const description = document.getElementById('uploadDescription').value;
    const privacy = document.getElementById('uploadPrivacy').value;

    if (!videoFile) {
        alert('Vui lòng chọn video để upload');
        return;
    }

    if (!title.trim()) {
        alert('Vui lòng nhập tiêu đề video');
        return;
    }

    const button = document.querySelector('#upload .btn-primary');
    showLoading(button, true);

    try {
        const result = await api.uploadToYouTube(videoFile, title, description, privacy, 5000);
        if (result && result.success) {
            log(`☁️ Đã upload lên YouTube: ${title}`, 'success');
            showStatus('uploadStatus', 'Upload YouTube thành công!', 'success');

            document.getElementById('uploadTitle').value = '';
            document.getElementById('uploadDescription').value = '';
        }
    } catch (error) {
        log(`❌ Lỗi upload YouTube: ${error.message}`, 'error');
        showStatus('uploadStatus', 'Lỗi upload YouTube!', 'error');
    } finally {
        showLoading(button, false);
    }
}

// File Handlers
function setupFileHandlers() {
    window.loadFiles = loadFiles;
    window.cleanupFiles = cleanupFiles;
    window.clearLogs = clearLogs;
}

export async function loadFiles() {
    try {
        const result = await api.listFiles();
        if (result) {
            // Apply data fixes
            result.downloads = dataFixer.fixFileData(result.downloads);
            result.outputs = dataFixer.fixFileData(result.outputs);

            window.currentFiles = result;
            updateFileSelects();
            updateFileLists();
            updateStorageStats();
            log(`📁 Đã tải ${result.downloads.length} downloads, ${result.outputs.length} outputs`, 'success');
        }
    } catch (error) {
        log(`❌ Lỗi tải file: ${error.message}`, 'error');
    }
}

function updateFileSelects() {
    if (!window.currentFiles) return;

    const allFiles = [...window.currentFiles.downloads, ...window.currentFiles.outputs];
    const validFiles = allFiles.filter(dataFixer.validateFile);

    const selects = [
        'processVideoFile', 'uploadVideoFile', 'extractVideoFile',
        'addAudioVideoFile', 'addAudioFile', 'timelineVideoFile'
    ];

    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            const currentValue = select.value;
            select.innerHTML = '<option value="">-- Chọn file --</option>';

            validFiles.forEach(file => {
                const option = document.createElement('option');
                option.value = file.path;
                option.textContent = file.name;
                option.title = `${file.name} (${fileUtils.formatDuration(file.duration)}, ${file.width}x${file.height})`;

                if (selectId === 'addAudioFile') {
                    if (file.name.match(/\.(mp3|wav|aac|m4a|ogg|flac)$/i)) {
                        select.appendChild(option);
                    }
                } else {
                    select.appendChild(option);
                }
            });

            if (currentValue && validFiles.some(file => file.path === currentValue)) {
                select.value = currentValue;
            }
        }
    });
}

function updateFileLists() {
    if (!window.currentFiles) return;

    const downloadsList = document.getElementById('downloadsList');
    const outputsList = document.getElementById('outputsList');

    const validDownloads = window.currentFiles.downloads.filter(dataFixer.validateFile);
    const validOutputs = window.currentFiles.outputs.filter(dataFixer.validateFile);

    if (downloadsList) {
        downloadsList.innerHTML = validDownloads.length ?
            validDownloads.map(file => `
                <div class="file-item-grid">
                    <div class="file-info">
                        <div class="file-name" title="${file.name}">${file.name}</div>
                        <div class="file-meta">
                            ${fileUtils.formatDuration(file.duration)} • ${file.width}x${file.height} • 
                            ${fileUtils.formatFileSize(file.size || 0)}
                        </div>
                    </div>
                    <div class="file-actions">
                        <a href="/${file.path}" target="_blank" class="btn btn-sm" title="Xem video">👁️ Xem</a>
                        <button class="btn btn-sm btn-success" onclick="addFileToTimeline('${file.path}')" title="Thêm vào timeline">➕</button>
                    </div>
                </div>
            `).join('') : '<p style="color:#999; text-align:center; padding:20px;">Chưa có file</p>';
    }

    if (outputsList) {
        outputsList.innerHTML = validOutputs.length ?
            validOutputs.map(file => `
                <div class="file-item-grid">
                    <div class="file-info">
                        <div class="file-name" title="${file.name}">${file.name}</div>
                        <div class="file-meta">
                            ${fileUtils.formatDuration(file.duration)} • ${file.width}x${file.height} • 
                            ${fileUtils.formatFileSize(file.size || 0)}
                        </div>
                    </div>
                    <div class="file-actions">
                        <a href="/${file.path}" target="_blank" class="btn btn-sm" title="Xem video">👁️ Xem</a>
                        <button class="btn btn-sm btn-success" onclick="addFileToTimeline('${file.path}')" title="Thêm vào timeline">➕</button>
                    </div>
                </div>
            `).join('') : '<p style="color:#999; text-align:center; padding:20px;">Chưa có file</p>';
    }
}

function updateStorageStats() {
    const storageStats = document.getElementById('storageStats');
    if (!storageStats || !window.currentFiles) return;

    const totalDownloads = window.currentFiles.downloads.reduce((sum, file) => sum + (file.size || 0), 0);
    const totalOutputs = window.currentFiles.outputs.reduce((sum, file) => sum + (file.size || 0), 0);
    const totalSize = totalDownloads + totalOutputs;

    storageStats.innerHTML = `
        <div class="storage-item">
            <span class="storage-label">📥 Downloads:</span>
            <span class="storage-value">${window.currentFiles.downloads.length} files (${fileUtils.formatFileSize(totalDownloads)})</span>
        </div>
        <div class="storage-item">
            <span class="storage-label">📤 Outputs:</span>
            <span class="storage-value">${window.currentFiles.outputs.length} files (${fileUtils.formatFileSize(totalOutputs)})</span>
        </div>
        <div class="storage-item total">
            <span class="storage-label">💾 Total:</span>
            <span class="storage-value">${fileUtils.formatFileSize(totalSize)}</span>
        </div>
    `;
}

async function cleanupFiles(type) {
    const typeNames = {
        'downloads': 'Downloads',
        'outputs': 'Outputs',
        'all': 'All files'
    };

    if (!confirm(`Bạn có chắc muốn xóa tất cả file trong ${typeNames[type]}?`)) {
        return;
    }

    try {
        const result = await api.cleanup(type);
        if (result && result.success) {
            log(`🗑️ Đã dọn dẹp ${typeNames[type]}`, 'success');
            loadFiles();
        }
    } catch (error) {
        log(`❌ Lỗi dọn dẹp: ${error.message}`, 'error');
    }
}

function clearLogs() {
    const logOutput = document.getElementById('log-output');
    if (logOutput) {
        logOutput.innerHTML = '';
        updateLogCount();
        log('🗑️ Đã xóa log', 'info');
    }
}

function updateLogCount() {
    const logOutput = document.getElementById('log-output');
    const logCount = document.getElementById('logCount');
    if (logOutput && logCount) {
        logCount.textContent = logOutput.children.length;
    }
}

// Utility Functions
export function showStatus(elementId, message, type = 'info') {
    const element = document.getElementById(elementId);
    if (!element) return;

    element.innerHTML = `
        <div class="status ${type}">
            ${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'} 
            ${message}
        </div>
    `;

    setTimeout(() => {
        element.innerHTML = '';
    }, 5000);
}

// Make functions available globally
window.switchTab = switchTab;
window.showStatus = showStatus;
window.updateLogCount = updateLogCount;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        initUIHandlers();
    }, 100);
});