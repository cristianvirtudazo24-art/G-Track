import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { deleteAsync, getInfoAsync } from 'expo-file-system/legacy';
import { useCallback, useRef, useState } from 'react';

const MIN_RECORDING_DURATION_MS = 3200;

export const useEmergencyRecord = () => {
  const [isRecording, setIsRecording] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const isRecordingRef = useRef(false);
  const isCameraReadyRef = useRef(false);
  const shouldUploadRef = useRef(true);
  const recordingStartTimeRef = useRef<number>(0);
  const stopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();

  const onCameraReady = useCallback(() => {
    isCameraReadyRef.current = true;
  }, []);

  const resetCameraReady = useCallback(() => {
    isCameraReadyRef.current = false;
  }, []);

  const clearPendingStopTimeout = () => {
    if (stopTimeoutRef.current) {
      clearTimeout(stopTimeoutRef.current);
      stopTimeoutRef.current = null;
    }
  };

  const startEmergencyCapture = useCallback(async () => {
    if (isRecordingRef.current) {
      return null;
    }

    if (!cameraPermission?.granted) {
      const camPerm = await requestCameraPermission();
      if (!camPerm.granted) {
        console.warn('Camera permission not granted for emergency video capture.');
        return null;
      }
    }

    if (!microphonePermission?.granted) {
      try {
        await requestMicrophonePermission();
      } catch {}
    }

    // Wait until CameraView is mounted and hardware surface is ready (up to ~2.5s)
    let attempts = 0;
    while ((!cameraRef.current || !isCameraReadyRef.current) && attempts < 25) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      attempts += 1;
    }

    // Extra brief settle so Android MediaRecorder surface is stable
    await new Promise((resolve) => setTimeout(resolve, 300));

    if (cameraRef.current && !isRecordingRef.current) {
      try {
        clearPendingStopTimeout();
        isRecordingRef.current = true;
        shouldUploadRef.current = true;
        recordingStartTimeRef.current = Date.now();
        setIsStopping(false);
        setIsRecording(true);

        // Record an SOS video of up to 15 minutes (900 seconds).
        // Resolves automatically at 15 minutes OR early when stopEmergencyCapture(true) is called.
        let video: { uri?: string } | undefined;
        try {
          video = await cameraRef.current.recordAsync({
            maxDuration: 900,
          });
        } catch (firstErr) {
          console.warn('Initial recordAsync warmup retry:', firstErr);
          await new Promise((resolve) => setTimeout(resolve, 600));
          recordingStartTimeRef.current = Date.now();
          video = await cameraRef.current?.recordAsync({
            maxDuration: 900,
          });
        }

        if (!shouldUploadRef.current) {
          // Discard unuploaded clip when SOS is resolved by Admin or cancelled
          if (video?.uri) {
            try {
              await deleteAsync(video.uri, { idempotent: true });
            } catch {}
          }
          return null;
        }

        if (video?.uri) {
          try {
            const fileInfo = (await getInfoAsync(video.uri)) as any;
            console.log(
              'Recorded video size:',
              fileInfo?.size,
              'bytes (~',
              Math.round((fileInfo?.size || 0) / 1024 / 1024),
              'MB)'
            );
          } catch {}
          return video.uri;
        }
        return null;
      } catch (error) {
        // Use console.warn instead of console.error so Expo LogBox doesn't interrupt emergency flow
        console.warn('Camera recording stopped early:', error);
        return null;
      } finally {
        clearPendingStopTimeout();
        isRecordingRef.current = false;
        recordingStartTimeRef.current = 0;
        setIsStopping(false);
        setIsRecording(false);
      }
    }
    return null;
  }, [
    cameraPermission?.granted,
    microphonePermission?.granted,
    requestCameraPermission,
    requestMicrophonePermission,
  ]);

  /**
   * Stops an active emergency recording early.
   * @param shouldUpload true when user taps "Stop & Send Video Now", false if cancelled without sending.
   */
  const stopEmergencyCapture = useCallback((shouldUpload: boolean = true) => {
    shouldUploadRef.current = shouldUpload;

    if (!cameraRef.current || !isRecordingRef.current) {
      return;
    }

    // If discarding the clip (e.g. Admin resolved SOS), stop immediately without warmup delay
    if (!shouldUpload) {
      clearPendingStopTimeout();
      try {
        setIsStopping(true);
        cameraRef.current.stopRecording();
      } catch (error) {
        console.warn('Stop record warning:', error);
      }
      return;
    }

    const elapsed = Date.now() - recordingStartTimeRef.current;
    const remainingMs = Math.max(0, MIN_RECORDING_DURATION_MS - elapsed);

    if (remainingMs > 0) {
      setIsStopping(true);
      clearPendingStopTimeout();
      stopTimeoutRef.current = setTimeout(() => {
        if (cameraRef.current && isRecordingRef.current) {
          try {
            cameraRef.current.stopRecording();
          } catch (error) {
            console.warn('Delayed stop record warning:', error);
          }
        }
      }, remainingMs);
      return;
    }

    try {
      setIsStopping(true);
      cameraRef.current.stopRecording();
    } catch (error) {
      console.warn('Stop record warning:', error);
    }
  }, []);

  return {
    cameraRef,
    onCameraReady,
    resetCameraReady,
    startEmergencyCapture,
    stopEmergencyCapture,
    isRecording,
    isStopping,
  };
};
