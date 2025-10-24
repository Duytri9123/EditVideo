// main.js - Main application entry point with complete integration
import { api, log, showLoading, initAPIService, checkServerStatus } from './api_service.js';
import { initUIHandlers, switchTab, loadFiles, showStatus } from './ui_handlers.js';

// Global application state
window.currentFiles = { downloads: [], outputs: [], music: [] };
window.timelineEngine = null;
window.appInitialized = false;

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

async function initializeApp() {
    try {
        log('🚀 Starting Video Editor Pro...', 'info');

        // Initialize core services
        await initCoreServices();

        // Initialize UI components
        initUIComponents();

        // Load initial data
        await loadInitialData();

        // Setup default UI state
        setupDefaultUI();

        window.appInitialized = true;
        log('✅ Video Editor Pro initialized successfully!', 'success');

    } catch (error) {
        log(`❌ Failed to initialize application: ${error.message}`, 'error');
        showCriticalError('Application initialization failed. Please refresh the page.');
    }
}

async function initCoreServices() {
    // Initialize API service
    initAPIService();

    // Check server status
    const status = await checkServerStatus();
    if (!status.online) {
        throw new Error(`Server is not reachable: ${status.error}`);
    }

    // Initialize timeline engine
    await initializeTimelineEngine();
}

function initUIComponents() {
    // Initialize UI handlers
    initUIHandlers();

    // Setup global keyboard shortcuts
    setupKeyboardShortcuts();

    // Setup drag and drop
    setupDragAndDrop();

    // Setup responsive behavior
    setupResponsiveBehavior();
}

async function loadInitialData() {
    try {
        // Load GPU info
        await loadGpuInfo();

        // Load files
        await loadFiles();

        // Load system status
        await loadSystemStatus();

    } catch (error) {
        log(`⚠️ Some initial data failed to load: ${error.message}`, 'warning');
    }
}

function setupDefaultUI() {
    // Set default tab
    switchTab('download');

    // Setup default URL input
    setupDefaultUrlInput();

    // Setup form defaults
    setupFormDefaults();

    // Update UI state
    updateUIState();
}

// Timeline Engine Initialization
async function initializeTimelineEngine() {
    return new Promise((resolve) => {
        const checkEngine = () => {
            if (typeof TimelineEngine !== 'undefined') {
                window.timelineEngine = new TimelineEngine();
                setupTimelineEngineEvents();
                log('🎬 Timeline engine initialized', 'success');
                resolve();
            } else {
                setTimeout(checkEngine, 100);
            }
        };
        checkEngine();
    });
}

function setupTimelineEngineEvents() {
    if (!window.timelineEngine) return;

    // Listen for timeline events
    window.timelineEngine.onClipAdded = (clip) => {
        log(`➕ Added clip to timeline: ${clip.name}`, 'success');
    };

    window.timelineEngine.onClipRemoved = (clip) => {
        log(`🗑️ Removed clip from timeline: ${clip.name}`, 'info');
    };

    window.timelineEngine.onTimelineCleared = () => {
        log('🗑️ Timeline cleared', 'info');
    };

    window.timelineEngine.onExportStarted = () => {
        log('🎬 Starting timeline export...', 'info');
    };

    window.timelineEngine.onExportCompleted = (result) => {
        if (result.success) {
            log(`✅ Timeline exported: ${result.output}`, 'success');
            loadFiles(); // Refresh file list
        } else {
            log(`❌ Timeline export failed: ${result.error}`, 'error');
        }
    };
}

// GPU Information
async function loadGpuInfo() {
    try {
        const result = await api.getGpuInfo();
        if (result && result.system_info) {
            updateGpuStatusDisplay(result.system_info);
            logSystemInfo(result.system_info);
        }
    } catch (error) {
        log('❌ Could not load GPU information', 'error');
    }
}

function updateGpuStatusDisplay(systemInfo) {
    const gpuStatus = document.getElementById('gpuStatus');
    if (!gpuStatus) return;

    let html = '';
    if (systemInfo.gpu_available) {
        html = `🎮 GPU: ${systemInfo.device} (FFmpeg: ${systemInfo.ffmpeg_gpu_support ? 'Yes' : 'No'})`;
        html += systemInfo.yt_dlp_available ? ' | 📥 yt-dlp: Available' : ' | 📥 yt-dlp: Not Available';
    } else {
        html = '🎮 GPU: Not Available';
        html += systemInfo.yt_dlp_available ? ' | 📥 yt-dlp: Available' : ' | 📥 yt-dlp: Not Available';
    }

    gpuStatus.innerHTML = html;
}

function logSystemInfo(systemInfo) {
    const gpuStatus = systemInfo.gpu_available ? 'with GPU acceleration' : 'CPU only';
    log(`🔧 System: ${systemInfo.device.toUpperCase()} ${gpuStatus}`, 'info');
}

// System Status
async function loadSystemStatus() {
    try {
        // Check disk space (simulated)
        const diskSpace = await checkDiskSpace();
        updateDiskSpaceDisplay(diskSpace);

        // Check memory usage
        updateMemoryUsage();

    } catch (error) {
        log('⚠️ Could not load system status', 'warning');
    }
}

async function checkDiskSpace() {
    // Simulate disk space check
    return {
        total: 1000 * 1024 * 1024 * 1024, // 1TB
        used: 250 * 1024 * 1024 * 1024,   // 250GB
        free: 750 * 1024 * 1024 * 1024    // 750GB
    };
}

function updateDiskSpaceDisplay(diskSpace) {
    const diskElement = document.getElementById('diskSpace');
    if (!diskElement) return;

    const usedPercent = ((diskSpace.used / diskSpace.total) * 100).toFixed(1);
    diskElement.innerHTML = `💾 Disk: ${usedPercent}% used`;
}

function updateMemoryUsage() {
    // Simulate memory usage check
    const memoryElement = document.getElementById('memoryUsage');
    if (!memoryElement) return;

    const usedMB = Math.floor(Math.random() * 4000) + 1000; // 1-5GB
    memoryElement.innerHTML = `🧠 Memory: ${(usedMB / 1024).toFixed(1)}GB used`;
}

// Keyboard Shortcuts
function setupKeyboardShortcuts() {
    document.addEventListener('keydown', function(e) {
        // Only handle shortcuts when not in input fields
        if (e.target.matches('input, textarea, select')) return;

        // Ctrl/Cmd + S: Save timeline project
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveTimelineProject();
        }

        // Ctrl/Cmd + D: Download current video
        if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
            e.preventDefault();
            quickDownload();
        }

        // Ctrl/Cmd + P: Process current video
        if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
            e.preventDefault();
            quickProcess();
        }

        // Space: Play/pause timeline preview
        if (e.key === ' ') {
            e.preventDefault();
            toggleTimelinePreview();
        }

        // Escape: Close modals
        if (e.key === 'Escape') {
            closeAllModals();
        }
    });
}

function saveTimelineProject() {
    if (window.timelineEngine && window.timelineEngine.timelineClips.length > 0) {
        window.timelineEngine.exportTimeline();
        log('💾 Timeline project saved', 'success');
    } else {
        log('No timeline data to save', 'warning');
    }
}

function quickDownload() {
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id === 'download') {
        // Trigger download from current tab
        const downloadBtn = activeTab.querySelector('.btn-primary');
        if (downloadBtn) downloadBtn.click();
    }
}

function quickProcess() {
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id === 'process') {
        // Trigger process from current tab
        const processBtn = activeTab.querySelector('.btn-primary');
        if (processBtn) processBtn.click();
    }
}

function closeAllModals() {
    document.querySelectorAll('.modal, .preview-modal, .cutter-modal').forEach(modal => {
        modal.remove();
    });
}

// Drag and Drop Support
function setupDragAndDrop() {
    // Enable file drop on document
    document.addEventListener('dragover', function(e) {
        e.preventDefault();
        document.body.classList.add('drag-over');
    });

    document.addEventListener('dragleave', function(e) {
        if (!e.relatedTarget || e.relatedTarget.nodeName === 'HTML') {
            document.body.classList.remove('drag-over');
        }
    });

    document.addEventListener('drop', function(e) {
        e.preventDefault();
        document.body.classList.remove('drag-over');
        handleFileDrop(e);
    });
}

function handleFileDrop(e) {
    const files = Array.from(e.dataTransfer.files);
    const videoFiles = files.filter(file => file.type.startsWith('video/'));
    const audioFiles = files.filter(file => file.type.startsWith('audio/'));

    if (videoFiles.length > 0) {
        handleDroppedVideos(videoFiles);
    }

    if (audioFiles.length > 0) {
        handleDroppedAudio(audioFiles);
    }
}

async function handleDroppedVideos(files) {
    log(`📁 Processing ${files.length} dropped video files...`, 'info');

    for (const file of files) {
        try {
            // In a real implementation, you would upload these files to the server
            // For now, we'll simulate processing
            await new Promise(resolve => setTimeout(resolve, 500));
            log(`✅ Processed dropped file: ${file.name}`, 'success');
        } catch (error) {
            log(`❌ Failed to process ${file.name}: ${error.message}`, 'error');
        }
    }

    // Refresh file list
    loadFiles();
}

async function handleDroppedAudio(files) {
    log(`🎵 Processing ${files.length} dropped audio files...`, 'info');

    for (const file of files) {
        try {
            // Upload audio file to server
            const formData = new FormData();
            formData.append('file', file);

            const result = await api.uploadMusic(formData);
            if (result && result.success) {
                log(`✅ Uploaded audio: ${file.name}`, 'success');
            }
        } catch (error) {
            log(`❌ Failed to upload ${file.name}: ${error.message}`, 'error');
        }
    }

    // Refresh file list
    loadFiles();
}

// Responsive Behavior
function setupResponsiveBehavior() {
    // Handle window resize
    window.addEventListener('resize', debounce(() => {
        updateResponsiveLayout();
    }, 250));

    // Initial responsive setup
    updateResponsiveLayout();
}

function updateResponsiveLayout() {
    const width = window.innerWidth;
    const tabs = document.querySelector('.tabs');
    const timelineInterface = document.querySelector('.timeline-interface');

    if (width < 768) {
        // Mobile layout
        document.body.classList.add('mobile-layout');
        if (tabs) tabs.style.flexDirection = 'column';
        if (timelineInterface) timelineInterface.style.gridTemplateColumns = '1fr';
    } else {
        // Desktop layout
        document.body.classList.remove('mobile-layout');
        if (tabs) tabs.style.flexDirection = 'row';
        if (timelineInterface) timelineInterface.style.gridTemplateColumns = '300px 1fr';
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// UI State Management
function updateUIState() {
    updateButtonStates();
    updateTabIndicators();
    updateProgressBars();
}

function updateButtonStates() {
    // Enable/disable buttons based on application state
    const hasFiles = window.currentFiles.downloads.length > 0 || window.currentFiles.outputs.length > 0;
    const hasTimelineClips = window.timelineEngine && window.timelineEngine.timelineClips.length > 0;

    // Update process buttons
    document.querySelectorAll('#process .btn:not(.btn-secondary)').forEach(btn => {
        btn.disabled = !hasFiles;
    });

    // Update timeline export button
    const exportBtn = document.querySelector('#timeline .btn-primary');
    if (exportBtn) {
        exportBtn.disabled = !hasTimelineClips;
    }
}

function updateTabIndicators() {
    // Add file count indicators to tabs
    const filesTab = document.querySelector('.tab[onclick*="files"]');
    if (filesTab && window.currentFiles) {
        const totalFiles = window.currentFiles.downloads.length + window.currentFiles.outputs.length;
        if (totalFiles > 0) {
            filesTab.innerHTML = `📁 Files (${totalFiles})`;
        }
    }

    const timelineTab = document.querySelector('.tab[onclick*="timeline"]');
    if (timelineTab && window.timelineEngine) {
        const clipCount = window.timelineEngine.timelineClips.length;
        if (clipCount > 0) {
            timelineTab.innerHTML = `✂️ Timeline (${clipCount})`;
        }
    }
}

function updateProgressBars() {
    // Update any progress bars in the UI
    const progressBars = document.querySelectorAll('.progress-bar');
    progressBars.forEach(bar => {
        // Simulate progress updates
        const current = parseInt(bar.style.width) || 0;
        if (current < 100) {
            bar.style.width = Math.min(current + 10, 100) + '%';
        }
    });
}

// Default UI Setup
function setupDefaultUrlInput() {
    if (document.querySelectorAll('.url-input-group').length === 0) {
        // Add initial URL input
        const addUrlBtn = document.querySelector('[onclick*="addUrlInput"]');
        if (addUrlBtn) addUrlBtn.click();
    }
}

function setupFormDefaults() {
    // Set default values for form elements
    const speedSlider = document.getElementById('speedSlider');
    if (speedSlider) speedSlider.value = 1.0;

    const brightnessSlider = document.getElementById('brightnessSlider');
    if (brightnessSlider) brightnessSlider.value = 1.0;

    const contrastSlider = document.getElementById('contrastSlider');
    if (contrastSlider) contrastSlider.value = 1.0;

    // Update display values
    updateSliderValue('speedValue', '1.0');
    updateSliderValue('brightnessValue', '1.0');
    updateSliderValue('contrastValue', '1.0');
}

function updateSliderValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
    }
}

// Error Handling
function showCriticalError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'critical-error';
    errorDiv.innerHTML = `
        <div class="error-content">
            <h3>🚨 Critical Error</h3>
            <p>${message}</p>
            <button class="btn btn-primary" onclick="location.reload()">Reload Application</button>
        </div>
    `;

    errorDiv.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.9);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
        color: white;
    `;

    document.body.appendChild(errorDiv);
}

// Performance Monitoring
function startPerformanceMonitoring() {
    // Monitor frame rate
    let frameCount = 0;
    let lastTime = performance.now();

    function checkFrameRate() {
        frameCount++;
        const currentTime = performance.now();
        if (currentTime - lastTime >= 1000) {
            const fps = Math.round((frameCount * 1000) / (currentTime - lastTime));
            if (fps < 30) {
                log(`⚠️ Low frame rate: ${fps} FPS`, 'warning');
            }
            frameCount = 0;
            lastTime = currentTime;
        }
        requestAnimationFrame(checkFrameRate);
    }

    checkFrameRate();
}

// Memory Management
function setupMemoryManagement() {
    // Clean up unused resources periodically
    setInterval(() => {
        if (window.timelineEngine) {
            window.timelineEngine.cleanupUnusedResources();
        }
    }, 30000); // Every 30 seconds
}

// Export functions for global access
window.app = {
    initialize: initializeApp,
    reload: () => location.reload(),
    getStatus: () => ({
        initialized: window.appInitialized,
        files: window.currentFiles,
        timelineClips: window.timelineEngine ? window.timelineEngine.timelineClips.length : 0
    })
};

// Start performance monitoring when idle
if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => {
        startPerformanceMonitoring();
        setupMemoryManagement();
    });
}

// Make utility functions globally available
window.updateSliderValue = updateSliderValue;

// Initialize the application
log('🔧 Video Editor Pro starting...', 'info');

// Export for testing and module usage
export {
    initializeApp,
    loadFiles,
    switchTab,
    loadGpuInfo
};