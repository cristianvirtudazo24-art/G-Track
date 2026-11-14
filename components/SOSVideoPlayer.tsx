import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('file://')) {
    return trimmed;
  }
  const baseHost = API_BASE_URL.replace(/\/api\/?$/, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${baseHost}${cleanPath}`;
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
        {...({ allowsFullscreen: true, allowsPictureInPicture: true } as any)}
      />
    </View>
  );
};

const SOSVideoPlayer = ({ notificationId, studentId, initialVideoUrl }: SOSVideoPlayerProps) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(normalizeStreamUrl(initialVideoUrl));
  const [loading, setLoading] = useState(!normalizeStreamUrl(initialVideoUrl));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadVideo = async () => {
      try {
        setLoading(true);
        setError(null);

        let resolved: string | null = null;

        // 1. Fetch alert's video URL from GET /api/notification/{id}/video
        if (notificationId !== undefined && notificationId !== null && notificationId !== '') {
          try {
            const videoEndpoint = `${API_BASE_URL}/notification/${notificationId}/video`;
            console.log(`🎥 Fetching video URL from: ${videoEndpoint}`);
            const response = await fetch(videoEndpoint, {
              headers: { Accept: 'application/json' },
            });
            if (response.ok) {
              const data = await response.json();
              const raw =
                data?.video_url ||
                data?.url ||
                data?.data?.video_url ||
                data?.data?.url ||
                null;
              resolved = normalizeStreamUrl(raw);
            }
          } catch {}
        }

        // 2. Fallback: Fetch student's latest video from GET /api/student/{student_id}/latest-video
        if (!resolved && studentId !== undefined && studentId !== null && studentId !== '') {
          try {
            const latestEndpoint = `${API_BASE_URL}/student/${studentId}/latest-video`;
            console.log(`🎥 Fetching latest student video from: ${latestEndpoint}`);
            const response = await fetch(latestEndpoint, {
              headers: { Accept: 'application/json' },
            });
            if (response.ok) {
              const data = await response.json();
              const raw =
                data?.video_url ||
                data?.url ||
                data?.data?.video_url ||
                data?.data?.url ||
                null;
              resolved = normalizeStreamUrl(raw);
            }
          } catch {}
        }

        // 3. Fallback to initialVideoUrl if already resolved by getSosAlerts()
        if (!resolved && initialVideoUrl) {
          resolved = normalizeStreamUrl(initialVideoUrl);
        }

        if (isMounted) {
          setVideoUrl(resolved);
        }
      } catch (err: any) {
        console.error('Error fetching video URL:', err);
        if (isMounted) {
          setError(err.message || 'Failed to load video URL');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadVideo();

    return () => {
      isMounted = false;
    };
  }, [notificationId, studentId, initialVideoUrl]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color="rgba(255,255,255,0.6)" />
        <Text style={styles.loadingText}>Fetching video feed...</Text>
      </View>
    );
  }

  if (error || !videoUrl) {
    return (
      <View style={styles.noVideoContainer}>
        <Text style={styles.noVideoText}>No Video Feed Available</Text>
        <Text style={styles.noVideoSubtext}>
          {error ? `Connection error (${error})` : 'Student device has not uploaded video data yet'}
        </Text>
      </View>
    );
  }

  return <ActiveVideoStream streamUrl={videoUrl} />;
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12,
  },
  noVideoContainer: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  noVideoText: {
    fontWeight: 'bold',
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
  },
  noVideoSubtext: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
    textAlign: 'center',
  },
});

export default SOSVideoPlayer;
