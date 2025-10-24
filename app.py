import os
import json
import time
import random
from pathlib import Path
from flask import Flask, request, jsonify, send_from_directory, render_template
from flask_cors import CORS
import subprocess
import tempfile
from OptimizedVideoTool import OptimizedVideoTool, CapCutStyleEditor, VideoCutter
import logging
import urllib.parse

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__, static_folder='static', static_url_path='')
CORS(app)

# Initialize tool
tool = OptimizedVideoTool()

# Create directories
os.makedirs('downloads', exist_ok=True)
os.makedirs('output', exist_ok=True)
os.makedirs('static', exist_ok=True)
os.makedirs('music', exist_ok=True)

# Global variables for timeline
current_timeline = CapCutStyleEditor()
timeline_data = []


# ========== UNIVERSAL DOWNLOAD ENDPOINT ==========

@app.route('/api/download', methods=['POST'])
def download_videos():
    """Download videos from any supported URL with custom filename support"""
    try:
        data = request.get_json() or {}
        urls = data.get('urls', [])
        quality = data.get('quality', 'best[height<=1080]')
        custom_filename = data.get('custom_filename')  # Nhận tên file tùy chỉnh

        if not urls:
            return jsonify({'success': False, 'error': 'No URLs provided'}), 400

        # Đảm bảo urls là list
        if isinstance(urls, str):
            urls = [urls]

        logger.info(f"Downloading {len(urls)} videos with quality: {quality}")
        if custom_filename:
            logger.info(f"Using custom filename: {custom_filename}")

        # Gọi hàm download với các tham số đúng
        result = tool.download_videos(urls, custom_filename, quality)
        return jsonify(result)

    except Exception as e:
        logger.error(f"Download error: {str(e)}")
        return jsonify({'success': False, 'error': f'Download failed: {str(e)}'}), 500
@app.route('/api/download-universal', methods=['POST'])
def download_universal():
    """Universal download with advanced options"""
    try:
        data = request.get_json() or {}
        urls = data.get('urls', [])
        quality = data.get('quality', 'best[height<=1080]')
        format_type = data.get('format', 'mp4')
        extract_audio = data.get('extractAudio', False)

        if not urls:
            return jsonify({'success': False, 'error': 'No URLs provided'}), 400

        logger.info(f"Universal download: {len(urls)} urls, quality: {quality}")

        # Enhanced download with custom options
        downloaded_files = []
        for url in urls:
            try:
                # Use yt-dlp with custom options
                ydl_opts = {
                    'outtmpl': str(tool.download_dir / '%(title)s.%(ext)s'),
                    'format': quality,
                    'quiet': False,
                    'merge_output_format': format_type,
                }

                if extract_audio:
                    ydl_opts.update({
                        'format': 'bestaudio/best',
                        'postprocessors': [{
                            'key': 'FFmpegExtractAudio',
                            'preferredcodec': 'mp3',
                            'preferredquality': '192',
                        }],
                    })

                import yt_dlp
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(url, download=True)
                    filename = ydl.prepare_filename(info)
                    actual_file = Path(filename)

                    if actual_file.exists():
                        if extract_audio:
                            # For audio files
                            downloaded_files.append({
                                'name': actual_file.name,
                                'path': f'downloads/{actual_file.name}',
                                'duration': tool.get_video_duration(actual_file) if actual_file.suffix == '.mp4' else 0,
                                'type': 'audio'
                            })
                        else:
                            # For video files
                            duration = tool.get_video_duration(actual_file)
                            width, height = tool.get_video_resolution(actual_file)

                            downloaded_files.append({
                                'name': actual_file.name,
                                'path': f'downloads/{actual_file.name}',
                                'duration': duration,
                                'width': width,
                                'height': height,
                                'type': 'video',
                                'url': url
                            })

                        logger.info(f"✅ Downloaded: {actual_file.name}")
                    else:
                        return jsonify({
                            "success": False,
                            "error": f"File not found after download: {filename}"
                        })

            except Exception as e:
                logger.error(f"Error downloading {url}: {str(e)}")
                return jsonify({
                    "success": False,
                    "error": f"Error downloading {url}: {str(e)}"
                })

        return jsonify({
            "success": True,
            "files": downloaded_files,
            "message": f"Downloaded {len(downloaded_files)} files successfully"
        })

    except Exception as e:
        logger.error(f"Universal download error: {str(e)}")
        return jsonify({'success': False, 'error': f'Universal download failed: {str(e)}'}), 500


# ========== TIMELINE ENDPOINTS ==========

@app.route('/api/timeline/add-clip', methods=['POST'])
def add_clip_to_timeline():
    """Add clip to timeline"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        start_time = data.get('startTime', 0)
        end_time = data.get('endTime')
        position = data.get('position', len(current_timeline.timeline))

        if not video_file:
            return jsonify({'success': False, 'error': 'No video file provided'}), 400

        file_path = tool._get_full_path(video_file)
        if not file_path.exists():
            return jsonify({'success': False, 'error': f'Video file not found: {video_file}'}), 400

        # Add clip to timeline
        clip_info = current_timeline.add_clip(
            str(file_path),
            start_time=start_time,
            end_time=end_time,
            position=position
        )

        # Save to timeline data
        timeline_data.append({
            'type': 'video',
            'file': video_file,
            'start_time': start_time,
            'end_time': end_time,
            'position': position,
            'duration': clip_info['duration'],
            'id': len(timeline_data)
        })

        return jsonify({
            'success': True,
            'message': 'Added clip to timeline',
            'clip_info': clip_info,
            'timeline_summary': current_timeline.get_timeline_summary()
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/timeline/add-audio', methods=['POST'])
def add_audio_to_timeline():
    """Add audio to timeline"""
    try:
        data = request.get_json() or {}
        audio_file = data.get('audioFile')
        start_time = data.get('startTime', 0)
        volume = data.get('volume', 1.0)

        if not audio_file:
            return jsonify({'success': False, 'error': 'No audio file provided'}), 400

        file_path = tool._get_full_path(audio_file)
        if not file_path.exists():
            return jsonify({'success': False, 'error': f'Audio file not found: {audio_file}'}), 400

        # Add audio to timeline
        audio_info = current_timeline.add_audio(
            str(file_path),
            start_time=start_time,
            volume=volume
        )

        timeline_data.append({
            'type': 'audio',
            'file': audio_file,
            'start_time': start_time,
            'volume': volume,
            'duration': audio_info['duration'],
            'id': len(timeline_data)
        })

        return jsonify({
            'success': True,
            'message': 'Added audio to timeline',
            'audio_info': audio_info,
            'timeline_summary': current_timeline.get_timeline_summary()
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/timeline/remove', methods=['POST'])
def remove_from_timeline():
    """Remove item from timeline"""
    try:
        data = request.get_json() or {}
        item_id = data.get('id')
        item_type = data.get('type')  # 'video' or 'audio'

        if item_type == 'video':
            if 0 <= item_id < len(current_timeline.timeline):
                current_timeline.timeline.pop(item_id)
        elif item_type == 'audio':
            if 0 <= item_id < len(current_timeline.audio_tracks):
                current_timeline.audio_tracks.pop(item_id)

        # Update timeline_data
        global timeline_data
        timeline_data = [item for item in timeline_data if not (item['id'] == item_id and item['type'] == item_type)]

        return jsonify({
            'success': True,
            'message': 'Removed item from timeline',
            'timeline_summary': current_timeline.get_timeline_summary()
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/timeline/clear', methods=['POST'])
def clear_timeline():
    """Clear entire timeline"""
    try:
        global current_timeline, timeline_data
        current_timeline = CapCutStyleEditor()
        timeline_data = []

        return jsonify({
            'success': True,
            'message': 'Cleared timeline',
            'timeline_summary': current_timeline.get_timeline_summary()
        })

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/timeline/export', methods=['POST'])
def export_timeline():
    """Export timeline to video"""
    try:
        data = request.get_json() or {}
        output_name = data.get('outputName', f'timeline_export_{int(time.time())}.mp4')
        include_audio = data.get('includeAudio', True)

        if len(current_timeline.timeline) == 0:
            return jsonify({'success': False, 'error': 'Timeline is empty'}), 400

        output_name = tool.sanitize_filename(output_name)
        output_path = tool.output_dir / output_name

        # Use MoviePy to render timeline
        from moviepy.editor import VideoFileClip, AudioFileClip, concatenate_videoclips, CompositeAudioClip

        video_clips = []
        audio_clips = []

        # Process video clips
        for clip in current_timeline.timeline:
            try:
                video_clip = VideoFileClip(clip['path'])

                # Cut clip if needed
                if clip['start_time'] > 0 or clip['end_time']:
                    end_time = clip['end_time'] if clip['end_time'] else video_clip.duration
                    video_clip = video_clip.subclip(clip['start_time'], end_time)

                # Apply effects
                for effect in clip['effects']:
                    video_clip = apply_effect_to_clip(video_clip, effect)

                # Adjust volume
                if clip['volume'] != 1.0:
                    video_clip = video_clip.volumex(clip['volume'])

                # Adjust speed
                if clip['speed'] != 1.0:
                    video_clip = video_clip.speedx(clip['speed'])

                video_clips.append(video_clip)

            except Exception as e:
                logger.error(f"Error processing video clip {clip['path']}: {e}")
                continue

        if not video_clips:
            return jsonify({'success': False, 'error': 'No valid video clips'}), 400

        # Concatenate video clips
        if len(video_clips) > 1:
            final_video = concatenate_videoclips(video_clips, method="compose")
        else:
            final_video = video_clips[0]

        # Process audio tracks if requested
        if include_audio and current_timeline.audio_tracks:
            for audio_track in current_timeline.audio_tracks:
                try:
                    audio_clip = AudioFileClip(audio_track['path'])

                    # Cut audio if needed
                    if audio_track['start_time'] > 0:
                        audio_clip = audio_clip.subclip(audio_track['start_time'])

                    # Adjust volume
                    if audio_track['volume'] != 1.0:
                        audio_clip = audio_clip.volumex(audio_track['volume'])

                    # Trim audio to match video duration
                    if audio_clip.duration > final_video.duration:
                        audio_clip = audio_clip.subclip(0, final_video.duration)

                    audio_clips.append(audio_clip)

                except Exception as e:
                    logger.error(f"Error processing audio track {audio_track['path']}: {e}")
                    continue

            if audio_clips:
                # Combine audio tracks
                final_audio = CompositeAudioClip(audio_clips)
                final_video = final_video.set_audio(final_audio)

        # Export video
        final_video.write_videofile(
            str(output_path),
            codec='libx264',
            audio_codec='aac',
            temp_audiofile='temp-audio.m4a',
            remove_temp=True,
            verbose=False,
            logger=None
        )

        # Close all clips to free memory
        final_video.close()
        for clip in video_clips:
            clip.close()
        for clip in audio_clips:
            clip.close()

        return jsonify({
            'success': True,
            'output': f'output/{output_name}',
            'message': f'Exported timeline with {len(video_clips)} video clips and {len(audio_clips)} audio tracks',
            'duration': final_video.duration
        })

    except Exception as e:
        return jsonify({'success': False, 'error': f'Timeline export error: {str(e)}'}), 500


def apply_effect_to_clip(clip, effect):
    """Apply effect to clip"""
    effect_type = effect.get('type')

    if effect_type == 'brightness':
        from moviepy.video.fx.all import colorx
        return clip.fx(colorx, effect.get('factor', 1.0))

    elif effect_type == 'contrast':
        from moviepy.video.fx.all import colorx
        return clip.fx(colorx, effect.get('factor', 1.0))

    elif effect_type == 'speed':
        return clip.speedx(effect.get('factor', 1.0))

    return clip


@app.route('/api/timeline/get', methods=['GET'])
def get_timeline():
    """Get current timeline info"""
    try:
        return jsonify({
            'success': True,
            'timeline': current_timeline.timeline,
            'audio_tracks': current_timeline.audio_tracks,
            'timeline_summary': current_timeline.get_timeline_summary(),
            'timeline_data': timeline_data
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ========== VIDEO EDITING ENDPOINTS ==========

@app.route('/api/video/adjust', methods=['POST'])
def adjust_video():
    """Adjust video properties"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        output_name = data.get('outputName', f'adjusted_{int(time.time())}.mp4')
        adjustments = data.get('adjustments', {})

        if not video_file:
            return jsonify({'success': False, 'error': 'No video file provided'}), 400

        input_path = tool._get_full_path(video_file)
        if not input_path.exists():
            return jsonify({'success': False, 'error': f'Video file not found: {video_file}'}), 400

        output_name = tool.sanitize_filename(output_name)
        output_path = tool.output_dir / output_name

        # Use MoviePy for adjustments
        from moviepy.editor import VideoFileClip

        clip = VideoFileClip(str(input_path))

        # Apply adjustments
        if 'brightness' in adjustments:
            from moviepy.video.fx.all import colorx
            clip = clip.fx(colorx, adjustments['brightness'])

        if 'contrast' in adjustments:
            from moviepy.video.fx.all import colorx
            clip = clip.fx(colorx, adjustments['contrast'])

        if 'speed' in adjustments:
            clip = clip.speedx(adjustments['speed'])

        if 'volume' in adjustments:
            clip = clip.volumex(adjustments['volume'])

        # Export video
        clip.write_videofile(
            str(output_path),
            codec='libx264',
            audio_codec='aac',
            temp_audiofile='temp-audio.m4a',
            remove_temp=True,
            verbose=False,
            logger=None
        )

        clip.close()

        return jsonify({
            'success': True,
            'output': f'output/{output_name}',
            'message': 'Video adjusted successfully',
            'adjustments_applied': list(adjustments.keys())
        })

    except Exception as e:
        return jsonify({'success': False, 'error': f'Video adjustment error: {str(e)}'}), 500


@app.route('/api/video/add-music', methods=['POST'])
def add_music_to_video():
    """Add background music to video"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        audio_file = data.get('audioFile')
        output_name = data.get('outputName', f'video_with_music_{int(time.time())}.mp4')
        volume = data.get('volume', 0.7)
        audio_start = data.get('audioStart', 0)

        if not video_file or not audio_file:
            return jsonify({'success': False, 'error': 'Missing video or audio file'}), 400

        video_path = tool._get_full_path(video_file)
        audio_path = tool._get_full_path(audio_file)

        if not video_path.exists():
            return jsonify({'success': False, 'error': f'Video file not found: {video_file}'}), 400
        if not audio_path.exists():
            return jsonify({'success': False, 'error': f'Audio file not found: {audio_file}'}), 400

        output_name = tool.sanitize_filename(output_name)
        output_path = tool.output_dir / output_name

        # Use MoviePy to add music
        from moviepy.editor import VideoFileClip, AudioFileClip, CompositeAudioClip

        video_clip = VideoFileClip(str(video_path))
        audio_clip = AudioFileClip(str(audio_path))

        # Adjust music volume
        audio_clip = audio_clip.volumex(volume)

        # Cut music if needed
        if audio_start > 0:
            audio_clip = audio_clip.subclip(audio_start)

        # Ensure music doesn't exceed video duration
        if audio_clip.duration > video_clip.duration:
            audio_clip = audio_clip.subclip(0, video_clip.duration)

        # Combine original audio and background music
        final_audio = CompositeAudioClip([video_clip.audio, audio_clip])
        video_clip = video_clip.set_audio(final_audio)

        # Export video
        video_clip.write_videofile(
            str(output_path),
            codec='libx264',
            audio_codec='aac',
            temp_audiofile='temp-audio.m4a',
            remove_temp=True,
            verbose=False,
            logger=None
        )

        video_clip.close()
        audio_clip.close()

        return jsonify({
            'success': True,
            'output': f'output/{output_name}',
            'message': 'Music added to video successfully',
            'video_duration': video_clip.duration,
            'audio_duration': audio_clip.duration
        })

    except Exception as e:
        return jsonify({'success': False, 'error': f'Add music error: {str(e)}'}), 500


# ========== BASIC VIDEO OPERATIONS ==========

@app.route('/api/cut-video', methods=['POST'])
def cut_video():
    """Cut video"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        start_time = data.get('startTime', 0)
        end_time = data.get('endTime')
        output_name = data.get('outputName', f'cut_video_{int(time.time())}.mp4')

        if not video_file:
            return jsonify({'success': False, 'error': 'No video file provided'}), 400

        result = tool.cut_video(video_file, start_time, end_time, output_name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/merge-videos', methods=['POST'])
def merge_videos():
    """Merge videos"""
    try:
        data = request.get_json() or {}
        video_files = data.get('videoFiles', [])
        output_name = data.get('outputName', f'merged_{int(time.time())}.mp4')

        if len(video_files) < 2:
            return jsonify({'success': False, 'error': 'Need at least 2 videos to merge'}), 400

        result = tool.merge_videos(video_files, output_name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/process', methods=['POST'])
def process_video():
    """Process video with anti-detection"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        output_name = data.get('outputName', f'processed_{int(time.time())}.mp4')
        config = data.get('config', {})

        if not video_file:
            return jsonify({'success': False, 'error': 'No video file provided'}), 400

        result = tool.apply_anti_detection_gpu(video_file, output_name, config)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/randomize', methods=['POST'])
def randomize_video():
    """Randomize video"""
    try:
        data = request.get_json() or {}
        video_file = data.get('videoFile')
        output_name = data.get('outputName', f'randomized_{int(time.time())}.mp4')

        if not video_file:
            return jsonify({'success': False, 'error': 'No video file provided'}), 400

        result = tool.randomize_video_gpu(video_file, output_name)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ========== FILE MANAGEMENT ==========

@app.route('/api/list-files', methods=['GET'])
def list_files():
    """List all files"""
    try:
        downloads = []
        outputs = []
        music_files = []

        # Scan downloads directory
        for file in Path('downloads').glob('*'):
            if file.is_file():
                file_info = {
                    'name': file.name,
                    'path': f'downloads/{file.name}',
                    'size': file.stat().st_size,
                    'type': 'video' if file.suffix.lower() in ['.mp4', '.avi', '.mov', '.mkv', '.webm'] else 'other'
                }

                if file_info['type'] == 'video':
                    duration = tool.get_video_duration(file)
                    width, height = tool.get_video_resolution(file)
                    file_info.update({
                        'duration': duration,
                        'width': width,
                        'height': height
                    })

                downloads.append(file_info)

        # Scan outputs directory
        for file in Path('output').glob('*'):
            if file.is_file():
                file_info = {
                    'name': file.name,
                    'path': f'output/{file.name}',
                    'size': file.stat().st_size,
                    'type': 'video' if file.suffix.lower() in ['.mp4', '.avi', '.mov', '.mkv', '.webm'] else 'other'
                }

                if file_info['type'] == 'video':
                    duration = tool.get_video_duration(file)
                    width, height = tool.get_video_resolution(file)
                    file_info.update({
                        'duration': duration,
                        'width': width,
                        'height': height
                    })

                outputs.append(file_info)

        # Scan music directory
        for file in Path('music').glob('*'):
            if file.is_file() and file.suffix.lower() in ['.mp3', '.wav', '.m4a', '.aac']:
                music_files.append({
                    'name': file.name,
                    'path': f'music/{file.name}',
                    'size': file.stat().st_size,
                    'type': 'audio'
                })

        return jsonify({
            'success': True,
            'downloads': downloads,
            'outputs': outputs,
            'music': music_files,
            'total_downloads': len(downloads),
            'total_outputs': len(outputs),
            'total_music': len(music_files)
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/cleanup', methods=['POST'])
def cleanup_files():
    """Cleanup files"""
    try:
        data = request.get_json() or {}
        cleanup_type = data.get('type', 'downloads')

        result = tool.cleanup_files(cleanup_type)
        return jsonify(result)
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/get-duration', methods=['POST'])
def get_video_duration():
    """Get video duration"""
    try:
        data = request.get_json() or {}
        file_path = data.get('filePath')

        if not file_path:
            return jsonify({'success': False, 'error': 'No file path provided'}), 400

        full_path = tool._get_full_path(file_path)
        duration = tool.get_video_duration(full_path)
        width, height = tool.get_video_resolution(full_path)

        return jsonify({
            'success': True,
            'duration': duration,
            'width': width,
            'height': height,
            'file_path': file_path,
            'file_exists': full_path.exists()
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/upload-music', methods=['POST'])
def upload_music():
    """Upload music file"""
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file uploaded'}), 400

        file = request.files['file']
        if file.filename == '':
            return jsonify({'success': False, 'error': 'No file selected'}), 400

        if file and file.filename.lower().endswith(('.mp3', '.wav', '.m4a', '.aac')):
            filename = tool.sanitize_filename(file.filename)
            file_path = Path('music') / filename
            file.save(file_path)

            return jsonify({
                'success': True,
                'message': f'Uploaded music successfully: {filename}',
                'file_path': f'music/{filename}'
            })
        else:
            return jsonify({'success': False, 'error': 'Invalid audio file'}), 400

    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ========== SYSTEM INFO ==========

@app.route('/api/gpu-info', methods=['GET'])
def gpu_info():
    """Get system info"""
    try:
        import yt_dlp
        yt_dlp_available = True
    except ImportError:
        yt_dlp_available = False

    return jsonify({
        'success': True,
        'system_info': {
            'gpu_available': False,
            'ffmpeg_gpu_support': True,
            'device': 'cpu',
            'cuda_available': False,
            'yt_dlp_available': yt_dlp_available,
            'moviepy_available': True,
            'supported_platforms': [
                'YouTube', 'TikTok', 'Instagram', 'Facebook',
                'Twitter', 'Vimeo', 'Dailymotion', 'Reddit',
                'Twitch', 'SoundCloud', 'Bandcamp', 'Direct video URLs'
            ]
        }
    })


# ========== STATIC FILE SERVING ==========

@app.route('/')
def serve_frontend():
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/downloads/<path:filename>')
def serve_downloads(filename):
    return send_from_directory(tool.download_dir, filename)


@app.route('/output/<path:filename>')
def serve_output(filename):
    return send_from_directory(tool.output_dir, filename)


@app.route('/music/<path:filename>')
def serve_music(filename):
    return send_from_directory('music', filename)


@app.route('/static/<path:filename>')
def serve_static_files(filename):
    return send_from_directory(app.static_folder, filename)


# ========== ERROR HANDLING ==========

@app.errorhandler(404)
def not_found(error):
    return jsonify({'success': False, 'error': 'Endpoint not found'}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({'success': False, 'error': 'Internal server error'}), 500


# ========== MAIN ==========

if __name__ == '__main__':
    print("=" * 60)
    print("🚀 Universal Video Editor Pro Server")
    print("📡 http://localhost:5000")

    try:
        import yt_dlp

        print("✅ yt-dlp available - Universal download support ENABLED")
        print("🌐 Supported platforms: YouTube, TikTok, Instagram, Facebook, Twitter, etc.")
    except ImportError:
        print("❌ yt-dlp not available - Install: pip install yt-dlp")

    print("🎬 Full video editing capabilities")
    print("🎵 Music editing & Timeline support")
    print("=" * 60)
    print("✨ Server ready!")
    print("=" * 60)

    app.run(debug=True, port=5000, host='0.0.0.0')