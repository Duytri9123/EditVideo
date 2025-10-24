import os
import subprocess
import json
import random
import numpy as np
from pathlib import Path
from shlex import quote
import tempfile
import logging
import cv2
from datetime import timedelta, time
import pickle

# Import có điều kiện để tránh lỗi
try:
    import av

    AV_AVAILABLE = True
except ImportError:
    AV_AVAILABLE = False
    print("⚠️ PyAV not available")

try:
    import torch

    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False
    print("⚠️ PyTorch not available")

try:
    import matplotlib.pyplot as plt
    from matplotlib.backends.backend_agg import FigureCanvasAgg

    MATPLOTLIB_AVAILABLE = True
except ImportError:
    MATPLOTLIB_AVAILABLE = False
    print("⚠️ Matplotlib not available")

try:
    from moviepy.editor import VideoFileClip, AudioFileClip, concatenate_videoclips, CompositeVideoClip, TextClip
    from moviepy.audio.AudioClip import CompositeAudioClip
    from moviepy.video.fx.all import resize, mirror_x

    MOVIEPY_AVAILABLE = True
except ImportError:
    MOVIEPY_AVAILABLE = False
    print("⚠️ MoviePy not available")

try:
    import ffmpeg

    FFMPEG_AVAILABLE = True
except ImportError:
    FFMPEG_AVAILABLE = False
    print("⚠️ ffmpeg-python not available")

try:
    import yt_dlp

    YT_DLP_AVAILABLE = True
except ImportError:
    YT_DLP_AVAILABLE = False
    print("⚠️ yt-dlp not available")

try:
    import cupy as cp

    GPU_AVAILABLE = True
except ImportError:
    GPU_AVAILABLE = False
    print("CuPy not available, falling back to CPU")

# Google YouTube API
try:
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload
    from google.auth.transport.requests import Request

    YOUTUBE_API_AVAILABLE = True
except ImportError:
    YOUTUBE_API_AVAILABLE = False
    print("⚠️ YouTube API not available")

# YouTube API configuration
SCOPES = ['https://www.googleapis.com/auth/youtube.upload']
CLIENT_SECRETS_FILE = 'client_secrets.json'
TOKEN_FILE = 'token.json'

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class CapCutStyleEditor:
    """CapCut-style video editing with timeline and clip management"""

    def __init__(self):
        self.timeline = []
        self.audio_tracks = []
        self.effects = []
        self.transitions = []

    def add_clip(self, video_path, start_time=0, end_time=None, position=0):
        """Add video clip to timeline"""
        clip_info = {
            'type': 'video',
            'path': video_path,
            'start_time': start_time,
            'end_time': end_time,
            'position': position,
            'duration': self._get_clip_duration(video_path, start_time, end_time),
            'effects': [],
            'volume': 1.0,
            'speed': 1.0
        }
        self.timeline.append(clip_info)
        return clip_info

    def add_audio(self, audio_path, start_time=0, volume=1.0):
        """Add audio track"""
        audio_info = {
            'type': 'audio',
            'path': audio_path,
            'start_time': start_time,
            'volume': volume,
            'duration': self._get_audio_duration(audio_path)
        }
        self.audio_tracks.append(audio_info)
        return audio_info

    def add_transition(self, transition_type, duration=1.0, position=0):
        """Add transition between clips"""
        transition = {
            'type': transition_type,
            'duration': duration,
            'position': position
        }
        self.transitions.append(transition)
        return transition

    def apply_effect_to_clip(self, clip_index, effect_type, parameters):
        """Apply effect to specific clip"""
        if 0 <= clip_index < len(self.timeline):
            effect = {
                'type': effect_type,
                'parameters': parameters,
                'clip_index': clip_index
            }
            self.timeline[clip_index]['effects'].append(effect)
            self.effects.append(effect)
            return effect
        return None

    def _get_clip_duration(self, video_path, start_time, end_time):
        """Get duration of video clip"""
        try:
            if AV_AVAILABLE:
                with av.open(video_path) as container:
                    stream = container.streams.video[0]
                    total_duration = float(stream.duration * stream.time_base)

                    if end_time is None:
                        end_time = total_duration

                    return min(end_time - start_time, total_duration - start_time)
            else:
                # Fallback using OpenCV
                cap = cv2.VideoCapture(video_path)
                fps = cap.get(cv2.CAP_PROP_FPS)
                frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
                cap.release()

                if fps > 0:
                    total_duration = frame_count / fps
                    if end_time is None:
                        end_time = total_duration
                    return min(end_time - start_time, total_duration - start_time)
                return 0
        except Exception as e:
            logger.error(f"Error getting clip duration: {e}")
            return 0

    def _get_audio_duration(self, audio_path):
        """Get duration of audio file"""
        try:
            if AV_AVAILABLE:
                with av.open(audio_path) as container:
                    stream = container.streams.audio[0]
                    return float(stream.duration * stream.time_base)
            else:
                # Simple fallback
                return 30.0  # Default assumption
        except Exception as e:
            logger.error(f"Error getting audio duration: {e}")
            return 0

    def get_timeline_summary(self):
        """Get summary of current timeline"""
        total_duration = sum(clip['duration'] for clip in self.timeline if clip['type'] == 'video')

        return {
            'total_clips': len(self.timeline),
            'total_audio_tracks': len(self.audio_tracks),
            'total_effects': len(self.effects),
            'total_transitions': len(self.transitions),
            'total_duration': total_duration,
            'timeline': self.timeline,
            'audio_tracks': self.audio_tracks
        }

    def generate_thumbnail(self, video_path, time_seconds, output_path):
        """Generate thumbnail from video at specific time"""
        try:
            if AV_AVAILABLE:
                with av.open(video_path) as container:
                    stream = container.streams.video[0]
                    container.seek(int(time_seconds * av.time_base))

                    for frame in container.decode(video=0):
                        img = frame.to_image()
                        img.save(output_path)
                        return output_path
            else:
                # Fallback using OpenCV
                cap = cv2.VideoCapture(video_path)
                fps = cap.get(cv2.CAP_PROP_FPS)
                target_frame = int(time_seconds * fps)

                cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
                ret, frame = cap.read()
                cap.release()

                if ret:
                    cv2.imwrite(str(output_path), frame)
                    return output_path
        except Exception as e:
            logger.error(f"Error generating thumbnail: {e}")
            return None

    def generate_waveform(self, audio_path, output_path, width=800, height=200):
        """Generate audio waveform visualization"""
        try:
            # Use FFmpeg to extract audio data
            cmd = [
                'ffmpeg', '-i', audio_path, '-filter_complex',
                'aformat=channel_layouts=mono,compand,showwavespic=s={}x{}:colors=white'.format(width, height),
                '-frames:v', '1', output_path
            ]
            subprocess.run(cmd, check=True, capture_output=True)
            return output_path
        except Exception as e:
            logger.error(f"Error generating waveform: {e}")
            return None


class VideoCutter:
    """Advanced video cutting and splitting tools"""

    def __init__(self):
        self.cut_points = []

    def detect_scenes(self, video_path, threshold=30.0):
        """Detect scene changes in video"""
        try:
            cap = cv2.VideoCapture(video_path)
            scenes = []
            prev_frame = None
            frame_count = 0
            scene_start = 0

            while True:
                ret, frame = cap.read()
                if not ret:
                    break

                if prev_frame is not None:
                    # Calculate difference between frames
                    diff = cv2.absdiff(frame, prev_frame)
                    non_zero_count = np.count_nonzero(diff)

                    if non_zero_count > threshold:
                        scenes.append({
                            'start': scene_start,
                            'end': frame_count,
                            'duration': frame_count - scene_start
                        })
                        scene_start = frame_count

                prev_frame = frame
                frame_count += 1

            # Add final scene
            if scene_start < frame_count:
                scenes.append({
                    'start': scene_start,
                    'end': frame_count,
                    'duration': frame_count - scene_start
                })

            cap.release()
            return scenes

        except Exception as e:
            logger.error(f"Error detecting scenes: {e}")
            return []

    def cut_video_ffmpeg(self, input_path, output_path, start_time, end_time):
        """Cut video using FFmpeg with high precision"""
        try:
            # Sử dụng FFmpeg command line thay vì ffmpeg-python để ổn định hơn
            cmd = [
                'ffmpeg', '-i', input_path,
                '-ss', str(start_time),
                '-to', str(end_time),
                '-c', 'copy',  # Copy stream without re-encoding
                '-y',  # Overwrite output file
                output_path
            ]
            result = subprocess.run(cmd, capture_output=True, text=True)
            return result.returncode == 0
        except Exception as e:
            logger.error(f"Error cutting video with FFmpeg: {e}")
            return False

    def cut_video_moviepy(self, input_path, output_path, start_time, end_time):
        """Cut video using MoviePy"""
        try:
            if not MOVIEPY_AVAILABLE:
                return False

            clip = VideoFileClip(input_path)
            cut_clip = clip.subclip(start_time, end_time)
            cut_clip.write_videofile(
                output_path,
                codec='libx264',
                audio_codec='aac',
                temp_audiofile='temp-audio.m4a',
                remove_temp=True,
                verbose=False,
                logger=None
            )
            clip.close()
            cut_clip.close()
            return True
        except Exception as e:
            logger.error(f"Error cutting video with MoviePy: {e}")
            return False

    def split_video_equal_parts(self, input_path, output_dir, num_parts):
        """Split video into equal parts"""
        try:
            # Get duration using OpenCV
            cap = cv2.VideoCapture(input_path)
            fps = cap.get(cv2.CAP_PROP_FPS)
            frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
            cap.release()

            if fps <= 0:
                return []

            duration = frame_count / fps
            part_duration = duration / num_parts
            output_files = []

            for i in range(num_parts):
                start_time = i * part_duration
                end_time = (i + 1) * part_duration
                output_file = os.path.join(output_dir, f'part_{i + 1:03d}.mp4')

                success = self.cut_video_ffmpeg(input_path, output_file, start_time, end_time)
                if success:
                    output_files.append(output_file)

            return output_files

        except Exception as e:
            logger.error(f"Error splitting video: {e}")
            return []

    def extract_clips_by_scenes(self, video_path, output_dir, min_duration=2.0):
        """Extract clips based on scene detection"""
        scenes = self.detect_scenes(video_path)
        output_files = []

        for i, scene in enumerate(scenes):
            if scene['duration'] >= min_duration:
                output_file = os.path.join(output_dir, f'scene_{i + 1:03d}.mp4')
                success = self.cut_video_ffmpeg(
                    video_path, output_file, scene['start'], scene['end']
                )
                if success:
                    output_files.append(output_file)

        return output_files


class GPUVideoProcessor:
    """GPU-accelerated video processing using PyAV and CUDA"""

    def __init__(self, device='cuda' if torch.cuda.is_available() else 'cpu'):
        self.device = device
        self.use_gpu = torch.cuda.is_available() and GPU_AVAILABLE

    def apply_gpu_effects(self, frame, effects):
        """Apply GPU-accelerated effects to video frame"""
        if not self.use_gpu:
            return self.apply_cpu_effects(frame, effects)

        try:
            # Convert frame to GPU tensor
            if isinstance(frame, np.ndarray):
                frame_tensor = torch.from_numpy(frame).to(self.device)
            else:
                frame_tensor = frame

            # Apply effects
            for effect in effects:
                frame_tensor = self._apply_single_effect_gpu(frame_tensor, effect)

            return frame_tensor.cpu().numpy() if hasattr(frame_tensor, 'cpu') else frame_tensor

        except Exception as e:
            logger.warning(f"GPU effect failed, falling back to CPU: {e}")
            return self.apply_cpu_effects(frame, effects)

    def _apply_single_effect_gpu(self, frame, effect):
        """Apply single effect using GPU"""
        effect_type = effect.get('type')
        params = effect.get('params', {})

        if effect_type == 'brightness':
            factor = params.get('factor', 1.2)
            return torch.clamp(frame * factor, 0, 255)

        elif effect_type == 'contrast':
            factor = params.get('factor', 1.3)
            mean_val = torch.mean(frame)
            return torch.clamp((frame - mean_val) * factor + mean_val, 0, 255)

        elif effect_type == 'saturation':
            factor = params.get('factor', 1.5)
            # Convert to HSV and adjust saturation
            hsv = cv2.cvtColor(frame.cpu().numpy(), cv2.COLOR_RGB2HSV)
            hsv[:, :, 1] = np.clip(hsv[:, :, 1] * factor, 0, 255)
            result = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB)
            return torch.from_numpy(result).to(self.device)

        elif effect_type == 'gaussian_blur':
            kernel_size = params.get('kernel_size', 5)
            import kornia
            frame_tensor = frame.permute(2, 0, 1).unsqueeze(0).float()
            blurred = kornia.filters.gaussian_blur2d(frame_tensor, (kernel_size, kernel_size), (3, 3))
            return blurred.squeeze(0).permute(1, 2, 0).byte()

        return frame

    def apply_cpu_effects(self, frame, effects):
        """Fallback CPU effects"""
        for effect in effects:
            effect_type = effect.get('type')
            params = effect.get('params', {})

            if effect_type == 'brightness':
                factor = params.get('factor', 1.2)
                frame = np.clip(frame * factor, 0, 255).astype('uint8')

            elif effect_type == 'contrast':
                factor = params.get('factor', 1.3)
                mean_val = np.mean(frame)
                frame = np.clip((frame - mean_val) * factor + mean_val, 0, 255).astype('uint8')

        return frame


class FFmpegGPUProcessor:
    """FFmpeg with GPU acceleration support"""

    def __init__(self):
        self.gpu_available = self._check_gpu_support()

    def _check_gpu_support(self):
        """Check if GPU acceleration is available"""
        try:
            result = subprocess.run([
                'ffmpeg', '-hwaccels'
            ], capture_output=True, text=True)
            return 'cuda' in result.stdout or 'cuvid' in result.stdout
        except:
            return False

    def process_video_gpu(self, input_path, output_path, operations):
        """Process video using FFmpeg GPU acceleration"""
        try:
            # Sử dụng command line FFmpeg thay vì ffmpeg-python
            cmd = ['ffmpeg', '-i', input_path]

            # Thêm GPU acceleration nếu có
            if self.gpu_available:
                cmd.extend(['-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda'])

            # Apply operations
            filter_complex = []
            for op in operations:
                filter_complex.append(self._get_ffmpeg_filter(op))

            if filter_complex:
                cmd.extend(['-filter_complex', ';'.join(filter_complex)])

            # GPU encoding if available
            if self.gpu_available:
                cmd.extend(['-c:v', 'h264_nvenc', '-c:a', 'aac'])
            else:
                cmd.extend(['-c:v', 'libx264', '-c:a', 'aac'])

            cmd.extend(['-b:v', '8000k', '-preset', 'medium', '-y', output_path])

            result = subprocess.run(cmd, capture_output=True, text=True)
            return result.returncode == 0

        except Exception as e:
            logger.error(f"FFmpeg GPU processing failed: {e}")
            return False

    def _get_ffmpeg_filter(self, operation):
        """Get FFmpeg filter string for operation"""
        op_type = operation.get('type')
        params = operation.get('params', {})

        if op_type == 'crop':
            w, h = params.get('width'), params.get('height')
            x, y = params.get('x', 0), params.get('y', 0)
            return f"crop={w}:{h}:{x}:{y}"

        elif op_type == 'scale':
            width, height = params.get('width'), params.get('height')
            return f"scale={width}:{height}"

        elif op_type == 'rotate':
            angle = params.get('angle', 0)
            return f"rotate={angle}*PI/180"

        elif op_type == 'hflip':
            return "hflip"

        elif op_type == 'vflip':
            return "vflip"

        elif op_type == 'brightness':
            brightness = params.get('value', 0)
            return f"eq=brightness={brightness}"

        elif op_type == 'contrast':
            contrast = params.get('value', 1.0)
            return f"eq=contrast={contrast}"

        elif op_type == 'speed':
            speed = params.get('value', 1.0)
            return f"setpts={1 / speed}*PTS"

        return "null"


class OptimizedVideoTool:
    def __init__(self, download_dir="downloads", output_dir="output"):
        self.download_dir = Path(download_dir)
        self.output_dir = Path(output_dir)
        self.download_dir.mkdir(exist_ok=True)
        self.output_dir.mkdir(exist_ok=True)

        # Initialize processors
        self.gpu_processor = GPUVideoProcessor()
        self.ffmpeg_processor = FFmpegGPUProcessor()
        self.editor = CapCutStyleEditor()
        self.cutter = VideoCutter()

    def sanitize_filename(self, filename):
        """Làm sạch tên file, loại bỏ ký tự đặc biệt"""
        filename = os.path.basename(filename)
        invalid_chars = '<>:"/\\|?*'
        for char in invalid_chars:
            filename = filename.replace(char, '_')
        return filename

    def _get_full_path(self, file_path_relative):
        """Get absolute path safely"""
        file_name = Path(file_path_relative).name
        if file_path_relative.startswith("downloads/"):
            return self.download_dir / file_name
        elif file_path_relative.startswith("output/"):
            return self.output_dir / file_name
        else:
            return self.download_dir / file_name

    def get_video_duration(self, file_path):
        """Lấy thời lượng video"""
        try:
            if not file_path.exists():
                return 0

            # Try using OpenCV first
            cap = cv2.VideoCapture(str(file_path))
            fps = cap.get(cv2.CAP_PROP_FPS)
            frame_count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
            cap.release()

            if fps > 0 and frame_count > 0:
                return frame_count / fps

            # Fallback to ffprobe
            cmd = [
                'ffprobe', '-v', 'error', '-show_entries',
                'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1',
                str(file_path)
            ]
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
            if result.returncode == 0:
                return float(result.stdout.strip())

            return 0
        except Exception as e:
            logger.error(f"Error getting video duration: {e}")
            return 0

    def get_video_resolution(self, file_path):
        """Lấy độ phân giải video"""
        try:
            if not file_path.exists():
                return 0, 0

            cap = cv2.VideoCapture(str(file_path))
            width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            cap.release()
            return width, height

        except Exception as e:
            logger.error(f"Error getting video resolution: {e}")
            return 0, 0

    def download_videos(self, urls, custom_filename=None, quality='best[height<=1080]'):
        """Download video từ URLs với hỗ trợ tên file tùy chỉnh"""
        if not YT_DLP_AVAILABLE:
            return {
                "success": False,
                "error": "yt-dlp không khả dụng. Vui lòng cài đặt: pip install yt-dlp"
            }

        # Đảm bảo urls là list
        if isinstance(urls, str):
            urls = [urls]

        downloaded_files = []
        for i, url in enumerate(urls):
            try:
                # Xác định template tên file
                if custom_filename:
                    # Nếu có tên file tùy chỉnh, sử dụng nó
                    if not custom_filename.endswith('.mp4'):
                        custom_filename += '.mp4'
                    outtmpl = str(self.download_dir / custom_filename)

                    # Nếu có nhiều URL, thêm số thứ tự
                    if len(urls) > 1:
                        name_parts = custom_filename.rsplit('.', 1)
                        outtmpl = str(self.download_dir / f"{name_parts[0]}_{i + 1:02d}.{name_parts[1]}")
                else:
                    # Sử dụng tên mặc định từ video
                    outtmpl = str(self.download_dir / '%(title)s.%(ext)s')

                ydl_opts = {
                    'outtmpl': outtmpl,
                    'format': quality,
                    'quiet': False,
                }

                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(url, download=True)
                    filename = ydl.prepare_filename(info)
                    actual_file = Path(filename)

                    if actual_file.exists():
                        duration = self.get_video_duration(actual_file)
                        width, height = self.get_video_resolution(actual_file)

                        file_info = {
                            'name': actual_file.name,
                            'path': f'downloads/{actual_file.name}',
                            'duration': duration,
                            'width': width,
                            'height': height,
                            'url': url
                        }

                        downloaded_files.append(file_info)

                        # Log thông tin về tên file
                        used_name = custom_filename if custom_filename else "tên tự động từ video"
                        print(f"✅ Downloaded: {actual_file.name} (sử dụng: {used_name})")

                    else:
                        return {
                            "success": False,
                            "error": f"File không tồn tại sau khi download: {filename}"
                        }

            except Exception as e:
                print(f"❌ Error downloading {url}: {e}")
                return {
                    "success": False,
                    "error": f"Lỗi download {url}: {str(e)}"
                }

        result = {
            "success": True,
            "files": downloaded_files,
            "message": f"Đã tải {len(downloaded_files)} video thành công"
        }

        # Thêm thông tin về tên file đã sử dụng
        if custom_filename:
            result["downloaded_name"] = custom_filename
            if len(urls) > 1:
                result["downloaded_name"] = f"{custom_filename} (và {len(urls) - 1} file khác)"

        return result
    def apply_anti_detection(self, video_file, output_name="processed_video.mp4",
                             crop_percent=5, speed_change=1.05, brightness=1.1,
                             add_border=True, mirror=False, add_watermark=None):
        """
        Áp dụng các kỹ thuật để tránh phát hiện bản quyền
        """
        output_name = self.sanitize_filename(output_name)
        input_path = self._get_full_path(video_file)
        output_path = self.output_dir / output_name

        if not input_path.exists():
            return {'success': False, 'error': f"Không tìm thấy: {video_file}"}

        if not MOVIEPY_AVAILABLE:
            return {'success': False, 'error': "MoviePy không khả dụng"}

        try:
            clip = VideoFileClip(str(input_path))
            processed = clip

            # 1. Cắt viền (crop)
            if crop_percent > 0:
                w, h = clip.size
                crop_w = int(w * crop_percent / 100)
                crop_h = int(h * crop_percent / 100)
                processed = processed.crop(x1=crop_w, y1=crop_h, x2=w - crop_w, y2=h - crop_h)

            # 2. Thay đổi tốc độ
            if speed_change != 1.0:
                processed = processed.speedx(speed_change)

            # 3. Điều chỉnh độ sáng
            if brightness != 1.0:
                def adjust_brightness(frame):
                    adjusted = np.clip(frame * brightness, 0, 255)
                    return adjusted.astype('uint8')

                processed = processed.fl_image(adjust_brightness)

            # 4. Lật ngược video
            if mirror:
                processed = processed.fx(mirror_x)

            # 5. Thêm viền đen
            if add_border:
                w, h = processed.size
                new_w = int(w * 1.1)
                new_h = int(h * 1.1)
                processed = processed.resize((new_w, new_h))

            # 6. Thêm watermark
            if add_watermark:
                try:
                    txt_clip = TextClip(add_watermark, fontsize=30, color='white',
                                        font='Arial-Bold', stroke_color='black', stroke_width=2)
                    txt_clip = txt_clip.set_position(('right', 'bottom')).set_duration(processed.duration)
                    processed = CompositeVideoClip([processed, txt_clip])
                except Exception as e:
                    print(f"⚠ Không thể thêm watermark: {e}")

            # Xuất video
            processed.write_videofile(
                str(output_path),
                codec='libx264',
                audio_codec='aac',
                temp_audiofile='temp-audio.m4a',
                remove_temp=True,
                verbose=False,
                logger=None
            )

            clip.close()
            processed.close()

            return {'success': True, 'output': f'output/{output_name}'}

        except Exception as e:
            return {'success': False, 'error': f"Lỗi xử lý: {str(e)}"}

    def randomize_video(self, video_file, output_name="randomized_video.mp4"):
        """Tự động random các thông số để tránh phát hiện"""
        crop = random.uniform(3, 8)
        speed = random.uniform(1.03, 1.08)
        brightness = random.uniform(1.05, 1.15)
        mirror = random.choice([True, False])

        return self.apply_anti_detection(
            video_file, output_name,
            crop_percent=crop,
            speed_change=speed,
            brightness=brightness,
            mirror=mirror,
            add_border=True
        )

    def merge_videos(self, video_files, output_name="merged_video.mp4"):
        """Ghép các video lại với nhau"""
        output_name = self.sanitize_filename(output_name)
        output_path = self.output_dir / output_name

        if not MOVIEPY_AVAILABLE:
            return {'success': False, 'error': "MoviePy không khả dụng"}

        clips = []
        try:
            for video_file in video_files:
                file_path = self._get_full_path(video_file)
                if file_path.exists():
                    clip = VideoFileClip(str(file_path))
                    clips.append(clip)
                else:
                    return {'success': False, 'error': f"Không tìm thấy: {video_file}"}

            if len(clips) < 2:
                return {'success': False, 'error': "Cần ít nhất 2 video để ghép"}

            final_clip = concatenate_videoclips(clips, method="compose")
            final_clip.write_videofile(
                str(output_path),
                codec='libx264',
                audio_codec='aac',
                temp_audiofile='temp-audio.m4a',
                remove_temp=True,
                verbose=False,
                logger=None
            )

            for clip in clips:
                clip.close()
            final_clip.close()

            return {'success': True, 'output': f'output/{output_name}'}

        except Exception as e:
            for clip in clips:
                clip.close()
            return {'success': False, 'error': f"Lỗi khi ghép video: {str(e)}"}

    def cut_video(self, video_file, start_time, end_time, output_name="cut_video.mp4"):
        """Cắt video từ thời gian bắt đầu đến thời gian kết thúc"""
        output_name = self.sanitize_filename(output_name)
        input_path = self._get_full_path(video_file)
        output_path = self.output_dir / output_name

        if not input_path.exists():
            return {'success': False, 'error': f"Không tìm thấy file: {video_file}"}

        # Thử dùng FFmpeg trước (nhanh hơn)
        if self.cutter.cut_video_ffmpeg(str(input_path), str(output_path), start_time, end_time):
            return {'success': True, 'output': f'output/{output_name}'}

        # Fallback dùng MoviePy
        if self.cutter.cut_video_moviepy(str(input_path), str(output_path), start_time, end_time):
            return {'success': True, 'output': f'output/{output_name}'}

        return {'success': False, 'error': "Không thể cắt video"}

    def process_timeline_optimized(self, clips, output_name, transitions=[], effects=[]):
        """Xử lý timeline với các clip"""
        try:
            output_name = self.sanitize_filename(output_name)
            if not output_name.endswith('.mp4'):
                output_name += '.mp4'

            output_path = self.output_dir / output_name

            # Kiểm tra clip tồn tại
            for clip in clips:
                clip_path = self._get_full_path(clip['file'])
                if not clip_path.exists():
                    return {
                        "success": False,
                        "error": f"Clip không tồn tại: {clip['file']}"
                    }

            # Tạo danh sách video để ghép
            video_files = [clip['file'] for clip in clips]
            return self.merge_videos(video_files, output_name)

        except Exception as e:
            return {"success": False, "error": str(e)}

    def upload_to_youtube(self, video_file, title, description="", privacy_status="private", port=5000):
        """Upload video lên YouTube"""
        if not YOUTUBE_API_AVAILABLE:
            return {
                "success": False,
                "error": "YouTube API không khả dụng"
            }

        input_path = self._get_full_path(video_file)
        if not input_path.exists():
            return {
                "success": False,
                "error": f"File video không tồn tại: {video_file}"
            }

        try:
            creds = None
            if os.path.exists('token.pickle'):
                with open('token.pickle', 'rb') as token:
                    creds = pickle.load(token)

            if not creds or not creds.valid:
                if creds and creds.expired and creds.refresh_token:
                    creds.refresh(Request())
                else:
                    if not os.path.exists('client_secrets.json'):
                        return {'success': False, 'error': "Không tìm thấy file client_secrets.json"}
                    flow = InstalledAppFlow.from_client_secrets_file('client_secrets.json', SCOPES)
                    creds = flow.run_local_server(port=port)
                    with open('token.pickle', 'wb') as token:
                        pickle.dump(creds, token)

            youtube = build('youtube', 'v3', credentials=creds)
            body = {
                'snippet': {
                    'title': title,
                    'description': description,
                    'categoryId': '22'
                },
                'status': {
                    'privacyStatus': privacy_status
                }
            }

            media = MediaFileUpload(str(input_path), chunksize=-1, resumable=True)
            request = youtube.videos().insert(
                part=','.join(body.keys()),
                body=body,
                media_body=media
            )

            response = None
            while response is None:
                status, response = request.next_chunk()
                if status:
                    print(f"Upload progress: {int(status.progress() * 100)}%")

            return {
                "success": True,
                "message": f"Đã upload video '{title}' lên YouTube",
                "video_id": response['id'],
                "link": f"https://youtube.com/watch?v={response['id']}"
            }

        except Exception as e:
            return {"success": False, "error": f"Lỗi upload: {str(e)}"}

    def capcut_style_edit(self, video_file, operations, output_name):
        """CapCut-style video editing"""
        try:
            input_path = self._get_full_path(video_file)
            output_path = self.output_dir / output_name

            if not input_path.exists():
                return {'success': False, 'error': 'Input file does not exist.'}

            # Xử lý operations
            clips_to_merge = []
            for op in operations:
                if op['type'] == 'cut':
                    # Tạo clip cắt
                    temp_output = f"temp_cut_{len(clips_to_merge)}.mp4"
                    cut_result = self.cut_video(
                        video_file,
                        op.get('start', 0),
                        op.get('end'),
                        temp_output
                    )
                    if cut_result['success']:
                        clips_to_merge.append(cut_result['output'])

            if clips_to_merge:
                # Ghép tất cả clips lại
                return self.merge_videos(clips_to_merge, output_name)
            else:
                return {'success': False, 'error': 'No valid clips to process'}

        except Exception as e:
            return {'success': False, 'error': f'Error in CapCut-style editing: {e}'}

    def interactive_cut_video(self, video_file, output_name):
        """Interactive video cutting with scene detection"""
        try:
            input_path = self._get_full_path(video_file)
            output_path = self.output_dir / output_name

            if not input_path.exists():
                return {'success': False, 'error': 'Input file does not exist.'}

            # Detect scenes
            scenes = self.cutter.detect_scenes(str(input_path))

            # Generate thumbnails
            thumbnails = []
            for i, scene in enumerate(scenes):
                thumb_path = self.output_dir / f"thumb_scene_{i + 1:03d}.jpg"
                thumbnail = self.editor.generate_thumbnail(
                    str(input_path), scene['start'], str(thumb_path)
                )
                if thumbnail:
                    thumbnails.append({
                        'scene': scene,
                        'thumbnail': f"output/{thumb_path.name}"
                    })

            return {
                'success': True,
                'message': 'Interactive cutting ready.',
                'scenes': scenes,
                'thumbnails': thumbnails,
                'total_scenes': len(scenes)
            }

        except Exception as e:
            return {'success': False, 'error': f'Error in interactive cutting: {e}'}

    def split_video_to_clips(self, video_file, clip_duration, output_prefix="clip"):
        """Split video into multiple clips of specified duration"""
        try:
            input_path = self._get_full_path(video_file)

            if not input_path.exists():
                return {'success': False, 'error': 'Input file does not exist.'}

            # Get video duration
            total_duration = self.get_video_duration(input_path)
            if total_duration <= 0:
                return {'success': False, 'error': 'Could not get video duration.'}

            num_clips = int(total_duration / clip_duration) + 1
            output_files = []

            for i in range(num_clips):
                start_time = i * clip_duration
                end_time = min((i + 1) * clip_duration, total_duration)

                if end_time - start_time < 1.0:  # Skip very short clips
                    continue

                output_name = f"{output_prefix}_{i + 1:03d}.mp4"
                output_path = self.output_dir / output_name

                success = self.cutter.cut_video_ffmpeg(
                    str(input_path), str(output_path), start_time, end_time
                )

                if success:
                    output_files.append({
                        'file': f"output/{output_name}",
                        'start_time': start_time,
                        'end_time': end_time,
                        'duration': end_time - start_time
                    })

            return {
                'success': True,
                'message': f'Split video into {len(output_files)} clips.',
                'clips': output_files,
                'total_clips': len(output_files)
            }

        except Exception as e:
            return {'success': False, 'error': f'Error splitting video: {e}'}

    def apply_anti_detection_gpu(self, video_file, output_name, config={}):
        """Xử lý video chống phát hiện với GPU"""
        return self.randomize_video(video_file, output_name)

    def randomize_video_gpu(self, video_file, output_name):
        """Xử lý video ngẫu nhiên với GPU"""
        return self.randomize_video(video_file, output_name)

    def cleanup_files(self, cleanup_type='downloads'):
        """Dọn dẹp files"""
        try:
            deleted_files = []

            if cleanup_type in ['downloads', 'all']:
                for file in self.download_dir.glob('*'):
                    if file.is_file():
                        file.unlink()
                        deleted_files.append(file.name)

            if cleanup_type in ['outputs', 'all']:
                for file in self.output_dir.glob('*'):
                    if file.is_file():
                        file.unlink()
                        deleted_files.append(file.name)

            return {
                'success': True,
                'message': f'Đã dọn dẹp {len(deleted_files)} file',
                'deleted_files': deleted_files
            }
        except Exception as e:
            return {'success': False, 'error': str(e)}


# Export các class chính
__all__ = ['OptimizedVideoTool', 'CapCutStyleEditor', 'VideoCutter', 'GPUVideoProcessor', 'FFmpegGPUProcessor']