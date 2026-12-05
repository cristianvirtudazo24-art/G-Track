import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { API_BASE_URL } from '../constants/Network';

interface SOSVideoPlayerProps {
  notificationId?: string | number;
  studentId?: string | number;
  initialVideoUrl?: string | null;
}

const normalizeStreamUrl = (rawUrl?: string | null): string | null => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('file://')
  ) {
    return trimmed;
  }
  const baseHost = API_BASE_URL.replace(/\/api\/?$/, '');
  if (trimmed.startsWith('/storage/') || trimmed.startsWith('storage/')) {
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return `${baseHost}${cleanPath}`;
  }
  const cleanRel = trimmed.replace(/^\/+/, '');
  return `${baseHost}/storage/${cleanRel}`;
};

const extractVideoUrlFromPayload = (data: any): string | null => {
  if (!data || typeof data !== 'object') return null;
  const raw =
    data.video_url ||
    data.url ||
    data.file_path ||
    data.data?.video_url ||
    data.data?.url ||
    data.data?.file_path ||
    null;
  return normalizeStreamUrl(raw);
};

const ActiveVideoStream = ({ streamUrl }: { streamUrl: string }) => {
  const player = useVideoPlayer(streamUrl, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <View style={styles.container}>
      <VideoView
        style={styles.video}
        player={player}
        contentFit="contain"
        nativeControls={true}
        {...({ allowsFullscreen: true, allowsPictureInPicture: true } as any)}
      />
    </View>
  );
};

const SOSVideoPlayer = ({ notificationId, studentId, initialVideoUrl }: SOSVideoPlayerProps) => {
  const normalizedInitial = normalizeStreamUrl(initialVideoUrl);
  const [videoUrl, setVideoUrl] = useState<string | null>(normalizedInitial);
  const [loading, setLoading] = useState(!normalizedInitial);
  const [error, setError] = useState<string | null>(null);

  const loadVideo = useCallback(
    async (silent = false) => {
      try {
        if (!silent) {
          setLoading(true);
        }
        setError(null);

        let resolved: string | null = null;

        // 1. Fetch alert's video URL from GET /api/notification/{id}/video
        if (notificationId !== undefined && notificationId !== null && notificationId !== '') {
          try {
            const videoEndpoint = `${API_BASE_URL}/notification/${notificationId}/video`;
            const response = await fetch(videoEndpoint, {
              headers: { Accept: 'application/json' },
            });
            if (response.ok) {
              const data = await response.json();
              resolved = extractVideoUrlFromPayload(data);
            }
          } catch {}
        }

        // 2. Fallback: Fetch student's latest video from GET /api/student/{student_id}/latest-video
        if (!resolved && studentId !== undefined && studentId !== null && studentId !== '') {
          try {
            const latestEndpoint = `${API_BASE_URL}/student/${studentId}/latest-video`;
            const response = await fetch(latestEndpoint, {
              headers: { Accept: 'application/json' },
            });
            if (response.ok) {
              const data = await response.json();
              resolved = extractVideoUrlFromPayload(data);
            }
          } catch {}
        }

        // 3. Fallback to initialVideoUrl if already resolved by getSosAlerts()
        if (!resolved && initialVideoUrl) {
          resolved = normalizeStreamUrl(initialVideoUrl);
        }

        setVideoUrl(resolved);
      } catch (err: any) {
        if (!silent) {
          setError(err?.message || 'Failed to load video URL');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [notificationId, studentId, initialVideoUrl]
  );

  useEffect(() => {
    void loadVideo(false);
  }, [loadVideo]);

  // While waiting for the student to tap "Stop & Send Video Now", auto-check every 5s
  useEffect(() => {
    if (videoUrl) return;
    const poll = setInterval(() => {
      void loadVideo(true);
    }, 5000);
    return () => clearInterval(poll);
  }, [videoUrl, loadVideo]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color="#A5B4FC" />
        <Text style={styles.loadingText}>Fetching 480p SOS video feed...</Text>
      </View>
    );
  }

  if (error || !videoUrl) {
    return (
      <View style={styles.noVideoContainer}>
        <MaterialCommunityIcons name="video-wireless-outline" size={34} color="#A5B4FC" />
        <Text style={styles.noVideoText}>Awaiting 480p SOS Video</Text>
        <Text style={styles.noVideoSubtext}>
          {error
            ? `Connection error (${error})`
            : 'Student is recording or has not sent the video clip yet.'}
        </Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => void loadVideo(false)}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="refresh" size={14} color="#FFFFFF" />
          <Text style={styles.retryBtnText}>Refresh Feed</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <ActiveVideoStream streamUrl={videoUrl} />;
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#0F172A',
  },
  loadingText: {
    marginTop: 10,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  noVideoContainer: {
    width: '100%',
    height: '100%',
    paddingHorizontal: 20,
    paddingVertical: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  noVideoText: {
    fontWeight: '800',
    color: '#FFFFFF',
    fontSize: 13.5,
    marginTop: 8,
  },
  noVideoSubtext: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 16,
  },
  retryBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
});

export default SOSVideoPlayer;
