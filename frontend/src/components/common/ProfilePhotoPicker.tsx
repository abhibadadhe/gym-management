import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera, Upload, X, User, RefreshCw, Check, RotateCcw, AlertCircle
} from 'lucide-react';
import { Modal } from './Modal';

interface ProfilePhotoPickerProps {
  previewUrl: string | null;
  onChange: (file: File | null, previewUrl: string | null) => void;
  label?: string;
  helperText?: string;
  onError?: (message: string) => void;
}

export const ProfilePhotoPicker: React.FC<ProfilePhotoPickerProps> = ({
  previewUrl,
  onChange,
  label = 'Member Profile Photo',
  helperText = 'Upload a photo from your device or capture directly with webcam/camera.',
  onError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFallbackInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async (mode: 'user' | 'environment') => {
    stopCameraStream();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setIsStartingCamera(false);
      setCameraError(
        'Live camera preview is not supported on this browser or insecure connection. You can use the Upload / Device Camera button below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraError(null);
    } catch (err: any) {
      let message = 'Unable to access camera. Please check camera permissions.';
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        message = 'Camera permission denied. Allow camera access in your browser settings or upload a photo file instead.';
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        message = 'No camera device detected on this computer. Please upload an image file instead.';
      }
      setCameraError(message);
    } finally {
      setIsStartingCamera(false);
    }
  }, [stopCameraStream]);

  useEffect(() => {
    if (isCameraOpen && !capturedPreview) {
      void startCamera(facingMode);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [isCameraOpen, facingMode, capturedPreview, startCamera, stopCameraStream]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onError?.('Please select a valid image file (JPG, PNG, or WEBP).');
      e.target.value = '';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      onError?.('Image size must be under 10 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      onChange(file, reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOpenCamera = () => {
    // On HTTP (non-localhost / no SSL domain), browsers disable navigator.mediaDevices.
    // Trigger the native device camera file input directly in the user click gesture.
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraFallbackInputRef.current?.click();
      return;
    }
    setCapturedPreview(null);
    setCapturedFile(null);
    setCameraError(null);
    setIsStartingCamera(true);
    setIsCameraOpen(true);
  };

  const handleCloseCamera = () => {
    stopCameraStream();
    setCapturedPreview(null);
    setCapturedFile(null);
    setCameraError(null);
    setIsCameraOpen(false);
  };

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 640;
    const size = Math.min(vw, vh);
    const sx = (vw - size) / 2;
    const sy = (vh - size) / 2;

    const targetSize = Math.min(size, 720);
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(targetSize, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, size, size, 0, 0, targetSize, targetSize);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `member-photo-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        const url = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedFile(file);
        setCapturedPreview(url);
        stopCameraStream();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleUseCapturedPhoto = () => {
    if (capturedFile && capturedPreview) {
      onChange(capturedFile, capturedPreview);
      handleCloseCamera();
    }
  };

  const handleRemovePhoto = () => {
    onChange(null, null);
  };

  return (
    <>
      <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-shrink-0">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Member profile preview"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-orange-400 shadow-sm bg-white"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-white border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-400">
                <User className="w-7 h-7" />
                <span className="text-[9px] font-bold uppercase mt-0.5">No Photo</span>
              </div>
            )}

            {previewUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                title="Remove photo"
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-800 block">
              {label} <span className="text-slate-400 font-normal">(Optional)</span>
            </span>
            <p className="text-[11px] text-slate-500 leading-relaxed max-w-sm">
              {helperText}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          <input
            ref={cameraFallbackInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-700 border border-slate-200 hover:border-orange-300 rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs"
          >
            <Upload className="w-3.5 h-3.5 text-orange-600" />
            <span>Upload File</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCamera}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs shadow-orange-500/20"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Capture Picture</span>
          </button>
        </div>
      </div>

      {/* Live Camera Capture Modal */}
      <Modal
        isOpen={isCameraOpen}
        onClose={handleCloseCamera}
        title="Capture Profile Picture"
        subtitle="Center the member's face in the frame and click Capture"
        maxWidth="md"
      >
        <div className="space-y-4">
          <canvas ref={canvasRef} className="hidden" />

          {cameraError ? (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-3 text-center">
              <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-xs font-medium leading-relaxed">{cameraError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    setIsStartingCamera(true);
                    void startCamera(facingMode);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-bold transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleCloseCamera();
                    cameraFallbackInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Image / Device Camera</span>
                </button>
              </div>
            </div>
          ) : capturedPreview ? (
            <div className="space-y-4">
              <div className="relative aspect-square max-w-[300px] mx-auto rounded-3xl overflow-hidden border-2 border-emerald-400 shadow-md bg-slate-900">
                <img
                  src={capturedPreview}
                  alt="Captured member"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCapturedPreview(null);
                    setCapturedFile(null);
                    setCameraError(null);
                    setIsStartingCamera(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={handleUseCapturedPhoto}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>Use This Photo</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-square max-w-[320px] mx-auto rounded-3xl overflow-hidden border-2 border-slate-200 bg-slate-900 flex items-center justify-center shadow-inner">
                {isStartingCamera && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80 z-10 bg-slate-900/80">
                    <RefreshCw className="w-6 h-6 animate-spin text-orange-400" />
                    <span className="text-xs font-semibold">Starting camera...</span>
                  </div>
                )}
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                />
                {/* Framing guide ring */}
                <div className="pointer-events-none absolute inset-6 rounded-full border-2 border-dashed border-white/35" />
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    setIsStartingCamera(true);
                    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                  title="Switch Front / Rear Camera"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Switch Camera</span>
                </button>
                <button
                  type="button"
                  onClick={handleCapture}
                  disabled={isStartingCamera}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/25 disabled:opacity-50 transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
};
