// api_service.js - Fixed version
const API_BASE = '/api';
const logArea = document.getElementById('log-output');

// Enhanced logging function
export function log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const safeMessage = String(message)
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>');

    console.log(`[${type}] ${message}`);

    if (logArea) {
        const p = document.createElement('p');
        p.innerHTML = `<span style="color: #888;">[${timestamp}]</span> ${safeMessage}`;

        const styles = {
            error: { color: '#e74c3c', borderLeft: '3px solid #e74c3c' },
            success: { color: '#2ecc71', borderLeft: '3px solid #2ecc71' },
            warning: { color: '#f39c12', borderLeft: '3px solid #f39c12' },
            request: { color: '#3498db', borderLeft: '3px solid #3498db' },
            info: { color: '#ecf0f1', borderLeft: '3px solid #ecf0f1' }
        };

        Object.assign(p.style, {
            padding: '5px 10px',
            marginBottom: '5px',
            background: 'rgba(0,0,0,0.1)',
            borderRadius: '0 4px 4px 0',
            ...styles[type]
        });

        logArea.prepend(p);
        logArea.scrollTop = 0;

        if (logArea.children.length > 100) {
            logArea.removeChild(logArea.lastChild);
        }
    }
}

// Data fixing utilities
export const dataFixer = {
    fixFileData(files) {
        if (!Array.isArray(files)) return [];

        return files.map(file => {
            if (!file || typeof file !== 'object') return file;

            // Fix numeric fields
            file.width = this.fixNumber(file.width, 640);
            file.height = this.fixNumber(file.height, 480);
            file.duration = this.fixNumber(file.duration, 5);
            file.size = this.fixNumber(file.size, 100000);

            // Fix string fields
            file.name = this.fixString(file.name, 'video_' + Date.now());
            file.path = this.fixString(file.path, '');
            file.type = file.type || 'video';

            return file;
        });
    },

    fixNumber(value, defaultValue = 0) {
        if (typeof value === 'string') {
            const cleaned = value.toString().replace(/[^\d.]/g, '');
            const num = parseFloat(cleaned);
            return isNaN(num) ? defaultValue : Math.max(1, num);
        }
        return typeof value === 'number' ? Math.max(1, value) : defaultValue;
    },

    fixString(value, defaultValue = '') {
        if (typeof value === 'string') {
            const cleaned = value.replace(/[^\w\s.\-\/#]/g, '').trim();
            return cleaned.length > 0 ? (cleaned.length > 100 ? cleaned.substring(0, 100) : cleaned) : defaultValue;
        }
        return defaultValue;
    },

    validateFile(file) {
        return file &&
               file.path &&
               file.name &&
               file.type === 'video' &&
               file.width > 0 &&
               file.height > 0;
    }
};

// Main API fetch function with better error handling
export async function fetchAPI(endpoint, data = null, method = null) {
    const url = `${API_BASE}/${endpoint}`;
    log(`📡 Gửi yêu cầu tới: ${endpoint}`, 'request');

    const options = {
        method: method || (data ? 'POST' : 'GET'),
        headers: {
            'Content-Type': 'application/json',
        },
    };

    if (data && (options.method === 'POST' || options.method === 'PUT')) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`);
        }

        const responseText = await response.text();
        let result;

        try {
            result = responseText ? JSON.parse(responseText) : { success: true };
        } catch (parseError) {
            log(`❌ Lỗi parse JSON: ${parseError.message}`, 'error');
            log(`📄 Response: ${responseText.substring(0, 200)}`, 'error');
            throw new Error(`Invalid JSON response: ${parseError.message}`);
        }

        // Apply data fixes
        if (result.downloads) result.downloads = dataFixer.fixFileData(result.downloads);
        if (result.outputs) result.outputs = dataFixer.fixFileData(result.outputs);
        if (result.music) result.music = dataFixer.fixFileData(result.music);

        if (result.success) {
            const displayMessage = formatSuccessMessage(result);
            log(displayMessage, 'success');
            return result;
        } else {
            const errorMessage = result.error || 'Lỗi không xác định';
            log(`❌ Lỗi từ server: ${errorMessage}`, 'error');
            throw new Error(errorMessage);
        }

    } catch (error) {
        const errorMessage = formatErrorMessage(error);
        log(`❌ ${errorMessage}`, 'error');
        console.error('API Error Details:', error);
        throw error;
    }
}

// Format success messages with links
function formatSuccessMessage(result) {
    let message = result.message || 'Thao tác thành công!';

    if (result.link) {
        return `✅ ${message} - <a href="${result.link}" target="_blank" style="color:#2ecc71;">${result.link}</a>`;
    } else if (result.output) {
        return `✅ ${message} - File: <a href="/${result.output}" target="_blank" style="color:#2ecc71;">${result.output}</a>`;
    } else if (result.files && result.files.length > 0) {
        const fileList = result.files.map(file => file.name).join(', ');
        return `✅ ${message} - ${result.files.length} file(s): ${fileList}`;
    }

    return `✅ ${message}`;
}

// Format error messages
function formatErrorMessage(error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
        return 'Lỗi kết nối mạng. Kiểm tra kết nối internet và server.';
    } else if (error.message.includes('HTTP 500')) {
        return 'Lỗi server nội bộ (500). Vui lòng thử lại sau.';
    } else if (error.message.includes('HTTP 404')) {
        return 'Endpoint không tồn tại (404).';
    } else if (error.message.includes('HTTP 403')) {
        return 'Truy cập bị từ chối (403).';
    } else if (error.message.includes('HTTP 429')) {
        return 'Quá nhiều yêu cầu. Vui lòng thử lại sau.';
    }

    return error.message;
}

// Loading state management
export function showLoading(buttonElement, isLoading = true) {
    if (!buttonElement) return;

    if (isLoading) {
        buttonElement.disabled = true;
        buttonElement.dataset.originalText = buttonElement.textContent;
        buttonElement.innerHTML = '<span class="loading"></span> Đang xử lý...';
    } else {
        buttonElement.disabled = false;
        buttonElement.textContent = buttonElement.dataset.originalText || buttonElement.textContent;
    }
}

// Complete API service methods
export const api = {
    // System info
    getGpuInfo: () => fetchAPI('gpu-info'),

    // Download videos - FIXED: Ensure data format is correct
    downloadVideos: (url, customFilename = null) => {
        // Đảm bảo url là string đơn
        const urlString = typeof url === 'string' ? url :
                         Array.isArray(url) ? url[0] :
                         url.urls ? url.urls[0] : '';

        if (!urlString) {
            return Promise.reject(new Error('URL không hợp lệ'));
        }

        const data = {
            urls: [urlString], // Gửi dưới dạng array chứa 1 URL
            quality: 'best[height<=1080]'
        };

        if (customFilename) {
            data.custom_filename = customFilename;
        }

        return fetchAPI('download', data);
    },

    // Video operations
    cutVideo: (videoFile, startTime, endTime, outputName) =>
        fetchAPI('cut-video', { videoFile, startTime, endTime, outputName }),

    mergeVideos: (videoFiles, outputName) =>
        fetchAPI('merge-videos', { videoFiles, outputName }),

    processVideo: (videoFile, outputName, config = {}) =>
        fetchAPI('process', { videoFile, outputName, config }),

    randomizeVideo: (videoFile, outputName) =>
        fetchAPI('randomize', { videoFile, outputName }),

    // Timeline operations
    timeline: {
        addClip: (videoFile, startTime = 0, endTime = null, position = null) =>
            fetchAPI('timeline/add-clip', { videoFile, startTime, endTime, position }),

        addAudio: (audioFile, startTime = 0, volume = 1.0) =>
            fetchAPI('timeline/add-audio', { audioFile, startTime, volume }),

        removeItem: (id, type) =>
            fetchAPI('timeline/remove', { id, type }),

        clear: () => fetchAPI('timeline/clear', {}, 'POST'),

        export: (outputName, includeAudio = true) =>
            fetchAPI('timeline/export', { outputName, includeAudio }),

        get: () => fetchAPI('timeline/get')
    },

    // Video editing operations
    video: {
        adjust: (videoFile, adjustments, outputName) =>
            fetchAPI('video/adjust', { videoFile, adjustments, outputName }),

        addMusic: (videoFile, audioFile, outputName, volume = 0.7, audioStart = 0) =>
            fetchAPI('video/add-music', { videoFile, audioFile, outputName, volume, audioStart }),

        replaceAudio: (videoFile, audioFile, outputName) =>
            fetchAPI('video/replace-audio', { videoFile, audioFile, outputName })
    },

    // YouTube upload
    uploadToYouTube: (videoFile, title, description = '', privacy = 'unlisted', port = 5000) =>
        fetchAPI('upload', { videoFile, title, description, privacy, port }),

    // File management
    listFiles: () => fetchAPI('list-files'),

    cleanup: (type = 'downloads') => fetchAPI('cleanup', { type }),

    getDuration: (filePath) => fetchAPI('get-duration', { filePath })
};

// Server status check
export async function checkServerStatus() {
    try {
        const response = await fetch('/api/gpu-info', {
            method: 'GET',
            headers: { 'Content-Type': 'application/json' }
        });

        if (response.ok) {
            const data = await response.json();
            return { online: true, data };
        } else {
            return { online: false, error: `HTTP ${response.status}` };
        }
    } catch (error) {
        return { online: false, error: error.message };
    }
}

// File utility functions
export const fileUtils = {
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    formatDuration(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    },

    getFileIcon(filename) {
        const ext = (filename.split('.').pop() || '').toLowerCase();
        const icons = {
            mp4: '🎬', avi: '🎬', mov: '🎬', mkv: '🎬', webm: '🎬',
            mp3: '🎵', wav: '🎵', m4a: '🎵', aac: '🎵', ogg: '🎵', flac: '🎵',
            jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', webp: '🖼️'
        };
        return icons[ext] || '📄';
    },

    encodeFileName(filename) {
        return encodeURIComponent(filename).replace(/'/g, "%27").replace(/"/g, "%22");
    }
};

// Initialize API service
export function initAPIService() {
    log('🔧 Khởi tạo API Service...', 'info');

    // Test server connection
    checkServerStatus().then(status => {
        if (status.online) {
            log('✅ Kết nối server thành công', 'success');

            // Load initial file list
            api.listFiles().then(result => {
                if (result && result.success) {
                    log(`📁 Đã tải danh sách file: ${result.total_downloads} downloads, ${result.total_outputs} outputs`, 'success');
                }
            }).catch(error => {
                log('⚠️ Không thể tải danh sách file ban đầu', 'warning');
            });
        } else {
            log(`❌ Không thể kết nối tới server: ${status.error}`, 'error');
            log('⚠️ Đảm bảo server Flask đang chạy trên port 5000', 'warning');
        }
    });
}

// Make functions available globally for HTML onclick handlers
window.api = api;
window.log = log;
window.showLoading = showLoading;
window.fileUtils = fileUtils;
window.dataFixer = dataFixer;

// Initialize when module loads
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        initAPIService();
    }, 1000);
});

export default {
    api,
    log,
    showLoading,
    fileUtils,
    dataFixer,
    initAPIService,
    checkServerStatus
};