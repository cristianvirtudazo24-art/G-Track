import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { CLASS_FILTER_OPTIONS } from '../../../constants/Network';
import { getRecentLocations } from '../../../services/api';

export default function AdminTrackingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 36 : 44,
    16
  );

  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedClass, setSelectedClass] = useState('All');
  const [error, setError] = useState<string | null>(null);
  const [focusedCoord, setFocusedCoord] = useState<{ lat: number; lon: number } | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const locationData = await getRecentLocations();
      setLocations(locationData || []);
      setError(null);
    } catch (err) {
      console.error('Tracking Fetch Error:', err);
      setError('Unable to load tracking data.');
    } finally {
      setLoading(false);
      if (isRefresh) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(), 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const filteredLocations =
    selectedClass === 'All'
      ? locations
      : locations.filter((loc) => String(loc.student?.class) === String(selectedClass));

  // Count status stats across all students in filter
  const safeCount = filteredLocations.filter(
    (loc) => !loc.sos_status || loc.sos_status === 'safe'
  ).length;
  const helpCount = filteredLocations.filter(
    (loc) =>
      loc.sos_status === 'help' || loc.sos_status === 'danger' || loc.sos_status === 'sos'
  ).length;

  // IMPORTANT: Only students in "help" / "emergency" / "sos" state are shown on the map.
  // Students in "safe" mode have their location pins hidden for privacy.
  const emergencyLocations = useMemo(() => {
    return filteredLocations.filter((loc) => {
      const status = String(loc.sos_status || 'safe').toLowerCase().trim();
      return status === 'help' || status === 'danger' || status === 'sos';
    });
  }, [filteredLocations]);

  const defaultCenterLat = 10.2952207;
  const defaultCenterLon = 123.8955044;

  const centerLat =
    focusedCoord?.lat ??
    (emergencyLocations.length > 0 && emergencyLocations[0].latitude
      ? Number(emergencyLocations[0].latitude)
      : defaultCenterLat);
  const centerLon =
    focusedCoord?.lon ??
    (emergencyLocations.length > 0 && emergencyLocations[0].longitude
      ? Number(emergencyLocations[0].longitude)
      : defaultCenterLon);
  const zoomLevel = focusedCoord ? 17 : 15;

  // Render Leaflet OpenStreetMap HTML content with pulsing pins ONLY for students needing help
  const htmlContent = useMemo(() => {
    const studentPins = emergencyLocations.map((loc) => {
      const studentInfo = loc.student || {};
      const status = String(loc.sos_status || 'help').toLowerCase();
      const lat = Number(loc.latitude) || defaultCenterLat;
      const lon = Number(loc.longitude) || defaultCenterLon;
      const name = studentInfo.name || 'Student';
      const studentClass = studentInfo.class || 'N/A';
      return { id: loc.id, name, studentClass, status, lat, lon };
    });

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <style>
          html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; background-color: #f8fafc; }
          .leaflet-control-container .leaflet-routing-container-hide { display: none; }
          
          .student-marker-wrapper {
            position: relative;
            width: 22px;
            height: 22px;
          }
          
          .marker-circle {
            width: 22px;
            height: 22px;
            border-radius: 50%;
            border: 3px solid #FFFFFF;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
            background-color: #DC2626;
          }

          .pulse-help {
            position: absolute;
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background-color: rgba(220, 38, 38, 0.45);
            top: -11px;
            left: -11px;
            animation: pulse-heartbeat 1.2s infinite ease-in-out;
          }

          @keyframes pulse-heartbeat {
            0% { transform: scale(0.5); opacity: 1; }
            50% { transform: scale(1.3); opacity: 0.7; }
            100% { transform: scale(1.7); opacity: 0; }
          }

          .leaflet-touch .leaflet-control-zoom {
            border: none;
            box-shadow: 0 2px 6px rgba(0,0,0,0.15);
            margin-right: 12px;
            margin-bottom: 12px;
          }
          .leaflet-touch .leaflet-control-zoom a {
            border-radius: 8px !important;
            color: #1E2F97;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var map = L.map('map', { zoomControl: true, attributionControl: false }).setView([${centerLat}, ${centerLon}], ${zoomLevel});
          
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            subdomains: ['a', 'b', 'c']
          }).addTo(map);

          var pins = ${JSON.stringify(studentPins)};
          
          pins.forEach(function(st) {
            var pulseHtml = '<div class="pulse-help"></div>';
            var statusTag = '<span style="color:#DC2626;font-weight:bold;">🚨 SOS Emergency</span>';

            var customIcon = L.divIcon({
              className: 'custom-pin-container',
              html: '<div class="student-marker-wrapper">' + pulseHtml + '<div class="marker-circle"></div></div>',
              iconSize: [22, 22],
              iconAnchor: [11, 11]
            });

            var m = L.marker([st.lat, st.lon], { icon: customIcon }).addTo(map);
            m.bindPopup("<div style='font-family:sans-serif;padding:2px;'>" +
              "<b style='font-size:14px;color:#111827;'>" + st.name + "</b><br>" +
              "<span style='color:#6B7280;font-size:12px;'>Class: " + st.studentClass + "</span><br>" +
              "<div style='margin-top:4px;font-size:12px;'>Status: " + statusTag + "</div>" +
              "</div>");
          });
        </script>
      </body>
      </html>
    `;
  }, [emergencyLocations, centerLat, centerLon, zoomLevel]);

  if (loading) {
    return (
      <View style={styles.loadingCenter}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Loading emergency radar...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: topInset > 24 ? 10 : 14 }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchData(true)}
            colors={['#4F46E5']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Neo Glass Bento Header with Class Filter */}
        <View style={[styles.bentoHeader, helpCount > 0 && styles.bentoHeaderEmergency]}>
          <View style={styles.headerTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Campus SOS Radar</Text>
              <Text style={styles.headerSubtitle}>
                {helpCount > 0
                  ? `${helpCount} active emergency beacon(s) pinned`
                  : `All ${safeCount} students in Safe Mode (pins hidden)`}
              </Text>
            </View>
            <View
              style={[
                styles.radarBadge,
                helpCount > 0 ? styles.radarBadgeEmergency : styles.radarBadgeSafe,
              ]}
            >
              <Text
                style={[
                  styles.radarBadgeText,
                  helpCount > 0 ? { color: '#DC2626' } : { color: '#A7F3D0' },
                ]}
              >
                {helpCount > 0 ? `${helpCount} SOS` : 'CLEAR'}
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterList}
          >
            {CLASS_FILTER_OPTIONS.map((className) => (
              <TouchableOpacity
                key={className}
                style={[
                  styles.filterButton,
                  selectedClass === className && styles.filterButtonActive,
                ]}
                onPress={() => {
                  setSelectedClass(className);
                  setFocusedCoord(null);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterText,
                    selectedClass === className && styles.filterTextActive,
                  ]}
                >
                  {className === 'All' ? 'All Classes' : `Class ${className}`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <MaterialCommunityIcons name="alert-circle" size={20} color="#fff" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Card 2: Emergency Radar Bento Card */}
        <View style={styles.mapCard}>
          <View style={styles.mapHeader}>
            <Text style={styles.mapTitle}>Emergency Radar</Text>
            <Text
              style={[
                styles.mapStatusSummary,
                { color: helpCount > 0 ? '#DC2626' : '#059669' },
              ]}
            >
              {helpCount} SOS Pinned • {safeCount} Safe Hidden
            </Text>
          </View>

          {/* Leaflet OpenStreetMap Container */}
          <View style={styles.mapContainer}>
            {Platform.OS === 'web' ? (
              <iframe
                srcDoc={htmlContent}
                style={{ width: '100%', height: '100%', border: 'none' }}
                title="Admin OpenStreetMap"
              />
            ) : (
              <WebView
                originWhitelist={['*']}
                source={{ html: htmlContent }}
                style={styles.webMap}
                scrollEnabled={false}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                mixContentMode="always"
              />
            )}
          </View>

          <Text style={styles.privacyCaption}>
            🔒 Privacy Mode: Students in Safe status are automatically hidden.
          </Text>
        </View>

        {/* Card 3: Active SOS Pin Quick-Jump List */}
        {emergencyLocations.length > 0 && (
          <View style={styles.sosListCard}>
            <Text style={styles.sosListHeader}>ACTIVE SOS BEACONS ({emergencyLocations.length})</Text>
            {emergencyLocations.map((loc, idx) => {
              const student = loc.student || {};
              const studentId = student.id || loc.student_id || idx;
              const name = student.name || 'Student';
              const className = student.class || '2026';
              const lat = Number(loc.latitude) || defaultCenterLat;
              const lon = Number(loc.longitude) || defaultCenterLon;

              return (
                <View
                  key={`${loc.id ?? studentId}_${idx}`}
                  style={[
                    styles.sosStudentRow,
                    idx === emergencyLocations.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 },
                  ]}
                >
                  <TouchableOpacity
                    style={{ flex: 1, marginRight: 10 }}
                    onPress={() => setFocusedCoord({ lat, lon })}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.sosStudentName} numberOfLines={1}>
                      🚨 {name} (Class {className})
                    </Text>
                    <Text style={styles.sosStudentCoords}>
                      Tap to center map • {lat.toFixed(4)}°N, {lon.toFixed(4)}°E
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.sosMsgBtn}
                    onPress={() =>
                      router.push({
                        pathname: '/tabs/(adminTabs)/alerts' as any,
                        params: { studentId: String(studentId) },
                      })
                    }
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons name="message-text-outline" size={14} color="#4F46E5" />
                    <Text style={styles.sosMsgBtnText}>Chat</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F1F5F9' },
  container: { paddingBottom: 40, paddingHorizontal: 14, gap: 10 },
  bentoHeader: {
    backgroundColor: '#0F172A',
    borderRadius: 22,
    padding: 16,
    elevation: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
  },
  bentoHeaderEmergency: {
    backgroundColor: '#991B1B',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
    marginTop: 2,
  },
  radarBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
  },
  radarBadgeSafe: {
    backgroundColor: 'rgba(52, 211, 153, 0.18)',
    borderColor: 'rgba(110, 231, 183, 0.35)',
  },
  radarBadgeEmergency: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  radarBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  errorBanner: {
    backgroundColor: '#EF4444',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorText: { color: '#fff', fontSize: 12.5, flex: 1, fontWeight: '600' },
  filterList: { gap: 6, paddingTop: 2 },
  filterButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  filterButtonActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  filterText: { color: 'rgba(255, 255, 255, 0.85)', fontSize: 11, fontWeight: '800' },
  filterTextActive: { color: '#0F172A' },
  mapCard: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  mapTitle: { fontSize: 14, fontWeight: '900', color: '#0F172A' },
  mapStatusSummary: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  mapContainer: {
    width: '100%',
    height: 330,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  webMap: { width: '100%', height: '100%', backgroundColor: '#E2E8F0' },
  privacyCaption: {
    marginTop: 10,
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  sosListCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
  },
  sosListHeader: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#DC2626',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  sosStudentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sosStudentName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  sosStudentCoords: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  sosMsgBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  sosMsgBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#4F46E5',
  },
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  loadingText: { marginTop: 12, fontSize: 14, color: '#4F46E5', fontWeight: '600' },
});
