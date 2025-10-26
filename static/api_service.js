// api_service.js - Complete API Service for Video Editor Pro
class ApiService {
    constructor() {
        this.baseURL = window.location.origin;
        this.endpoints = {
            download: '/api/download',
            downloadUniversal: '/api/download-universal',
            listFiles: '/api/list-files',
            cleanup: '/api/cleanup',
            process: '/api/process',
            randomize: '/api/randomize',
            cutVideo: '/api/cut-video',
            mergeVideos: '/api/merge-videos',
            adjustVideo: '/api/video/adjust',
            addMusic: '/api/video/add-music',
            uploadMusic: '/api/upload-music',
            getDuration: '/api/get-duration',
            gpuInfo: '/api/gpu-info',
            // Timeline endpoints
            timeline: {
                addClip: '/api/timeline/add-clip',
                addAudio: '/api/timeline/add-audio',
                remove: '/api/timeline/remove',
                clear: '/api/timeline/clear',
                export: '/api/timeline/export',
                get: '/api/timeline/get'
            },
            // YouTube upload
            uploadYouTube: '/api/upload-to-youtube'
        };
    }

    // ========== UNIVERSAL DOWNLOAD ==========

    async downloadVideos(urls, customFilename = null, quality = 'best[height<=1080]') {
        try {
            const payload = {
                urls: Array.isArray(urls) ? urls : [urls],
                quality: quality
            };

            if (customFilename) {
                payload.custom_filename = customFilename;
            }

            const response = await fetch(this.endpoints.download, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            return result;
        } catch (error) {
            console.error('Download error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async downloadUniversal(urls, quality = 'best[height<=1080]', format = 'mp4', extractAudio = false) {
        try {
            const payload = {
                urls: Array.isArray(urls) ? urls : [urls],
                quality: quality,
                format: format,
                extractAudio: extractAudio
            };

            const response = await fetch(this.endpoints.downloadUniversal, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Universal download error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // ========== TIMELINE MANAGEMENT ==========

    async addClipToTimeline(videoFile, startTime = 0, endTime = null, position = 0) {
        try {
            const payload = {
                videoFile: videoFile,
                startTime: startTime,
                endTime: endTime,
                position: position
            };

            const response = await fetch(this.endpoints.timeline.addClip, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Add clip error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async addAudioToTimeline(audioFile, startTime = 0, volume = 1.0) {
        try {
            const payload = {
                audioFile: audioFile,
                startTime: startTime,
                volume: volume
            };

            const response = await fetch(this.endpoints.timeline.addAudio, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Add audio error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async removeFromTimeline(itemId, itemType) {
        try {
            const payload = {
                id: itemId,
                type: itemType
            };

            const response = await fetch(this.endpoints.timeline.remove, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Remove from timeline error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async clearTimeline() {
        try {
            const response = await fetch(this.endpoints.timeline.clear, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Clear timeline error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async exportTimeline(outputName, includeAudio = true) {
        try {
            const payload = {
                outputName: outputName,
                includeAudio: includeAudio
            };

            const response = await fetch(this.endpoints.timeline.export, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Export timeline error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getTimeline() {
        try {
            const response = await fetch(this.endpoints.timeline.get, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Get timeline error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // ========== VIDEO PROCESSING ==========

    async processVideo(videoFile, outputName, config = {}) {
        try {
            const payload = {
                videoFile: videoFile,
                outputName: outputName,
                config: config
            };

            const response = await fetch(this.endpoints.process, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Process video error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async randomizeVideo(videoFile, outputName) {
        try {
            const payload = {
                videoFile: videoFile,
                outputName: outputName
            };

            const response = await fetch(this.endpoints.randomize, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Randomize video error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async cutVideo(videoFile, startTime, endTime, outputName) {
        try {
            const payload = {
                videoFile: videoFile,
                startTime: startTime,
                endTime: endTime,
                outputName: outputName
            };

            const response = await fetch(this.endpoints.cutVideo, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Cut video error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async mergeVideos(videoFiles, outputName) {
        try {
            const payload = {
                videoFiles: videoFiles,
                outputName: outputName
            };

            const response = await fetch(this.endpoints.mergeVideos, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Merge videos error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async adjustVideo(videoFile, outputName, adjustments = {}) {
        try {
            const payload = {
                videoFile: videoFile,
                outputName: outputName,
                adjustments: adjustments
            };

            const response = await fetch(this.endpoints.adjustVideo, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Adjust video error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async addMusicToVideo(videoFile, audioFile, outputName, volume = 0.7, audioStart = 0) {
        try {
            const payload = {
                videoFile: videoFile,
                audioFile: audioFile,
                outputName: outputName,
                volume: volume,
                audioStart: audioStart
            };

            const response = await fetch(this.endpoints.addMusic, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Add music to video error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // ========== FILE MANAGEMENT ==========

    async listFiles() {
        try {
            const response = await fetch(this.endpoints.listFiles, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('List files error:', error);
            return {
                success: false,
                error: error.message,
                downloads: [],
                outputs: [],
                music: []
            };
        }
    }

    async cleanup(cleanupType = 'downloads') {
        try {
            const payload = {
                type: cleanupType
            };

            const response = await fetch(this.endpoints.cleanup, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Cleanup error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async getVideoDuration(filePath) {
        try {
            const payload = {
                filePath: filePath
            };

            const response = await fetch(this.endpoints.getDuration, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Get video duration error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    async uploadMusic(file) {
        try {
            const formData = new FormData();
            formData.append('file', file);

            const response = await fetch(this.endpoints.uploadMusic, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Upload music error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // ========== YOUTUBE UPLOAD ==========

    async uploadToYouTube(videoFile, title, description = '', privacyStatus = 'private') {
        try {
            const payload = {
                videoFile: videoFile,
                title: title,
                description: description,
                privacyStatus: privacyStatus
            };

            const response = await fetch('/api/upload-to-youtube', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('YouTube upload error:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    // ========== SYSTEM INFO ==========

    async getGpuInfo() {
        try {
            const response = await fetch(this.endpoints.gpuInfo, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Get GPU info error:', error);
            return {
                success: false,
                error: error.message,
                system_info: {
                    gpu_available: false,
                    ffmpeg_gpu_support: false,
                    device: 'cpu',
                    cuda_available: false
                }
            };
        }
    }

    // ========== UTILITY METHODS ==========

    async checkServerStatus() {
        try {
            const response = await fetch('/api/list-files', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            return response.ok;
        } catch (error) {
            return false;
        }
    }
}

// ========== UTILITY FUNCTIONS ==========

// Logging utility
function log(message, type = 'info') {
    const timestamp = new Date().toLocaleTimeString();
    const styles = {
        success: 'color: #10B981; font-weight: bold;',
        error: 'color: #EF4444; font-weight: bold;',
        warning: 'color: #F59E0B; font-weight: bold;',
        info: 'color: #3B82F6; font-weight: bold;'
    };

    console.log(`%c[${timestamp}] ${message}`, styles[type] || styles.info);

    // Also show in UI if notification system exists
    if (window.showNotification) {
        window.showNotification(message, type);
    }
}

// Loading state utility
function showLoading(button, isLoading) {
    if (!button) return;

    if (isLoading) {
        button.disabled = true;
        button.setAttribute('data-original-text', button.textContent);
        button.innerHTML = '<span class="loading-spinner"></span> Loading...';
        button.classList.add('loading');
    } else {
        button.disabled = false;
        const originalText = button.getAttribute('data-original-text');
        if (originalText) {
            button.innerHTML = originalText;
        }
        button.classList.remove('loading');
    }
}

// File utilities
const fileUtils = {
    getFileIcon(filename) {
        if (filename.match(/\.(mp4|avi|mov|mkv|webm|flv|wmv)$/i)) return '🎬';
        if (filename.match(/\.(mp3|wav|aac|m4a|ogg|flac)$/i)) return '🎵';
        if (filename.match(/\.(jpg|jpeg|png|gif|bmp|webp)$/i)) return '🖼️';
        return '📄';
    },

    formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },

    formatDuration(seconds) {
        if (isNaN(seconds)) return '00:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    },

    sanitizeFilename(filename) {
        return filename.replace(/[^a-zA-Z0-9.-]/g, '_');
    },

    getFileExtension(filename) {
        return filename.slice((filename.lastIndexOf(".") - 1 >>> 0) + 2).toLowerCase();
    },

    isValidVideoFile(filename) {
        const videoExtensions = ['mp4', 'avi', 'mov', 'mkv', 'webm', 'flv', 'wmv'];
        return videoExtensions.includes(this.getFileExtension(filename));
    },

    isValidAudioFile(filename) {
        const audioExtensions = ['mp3', 'wav', 'aac', 'm4a', 'ogg', 'flac'];
        return audioExtensions.includes(this.getFileExtension(filename));
    }
};

// Data fixing utility for file data
const dataFixer = {
    fixFileData(files) {
        if (!Array.isArray(files)) return [];

        return files.map(file => ({
            name: file.name || 'Unknown',
            path: file.path || `downloads/${file.name}`,
            duration: file.duration || 0,
            width: file.width || 0,
            height: file.height || 0,
            size: file.size || 0,
            type: file.type || (fileUtils.isValidVideoFile(file.name) ? 'video' :
                              fileUtils.isValidAudioFile(file.name) ? 'audio' : 'other')
        }));
    },

    ensureNumber(value, defaultValue = 0) {
        const num = Number(value);
        return isNaN(num) ? defaultValue : num;
    },

    ensureString(value, defaultValue = '') {
        return typeof value === 'string' ? value : defaultValue;
    }
};

// Initialize API service
const api = new ApiService();

// Make available globally
window.api = api;
window.log = log;
window.showLoading = showLoading;
window.fileUtils = fileUtils;
window.dataFixer = dataFixer;

// Export for module usage
export {
    api,
    log,
    showLoading,
    fileUtils,
    dataFixer
};

export default api;