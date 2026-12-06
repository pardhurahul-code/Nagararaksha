import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import L from 'leaflet';

export interface MapMarkerPoint {
  id: number | string;
  label: string;
  sublabel?: string;
  status?: string;
  latitude: number;
  longitude: number;
  priorityScore?: number;
  count?: number;
}

interface InteractiveMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  mode: 'picker' | 'hotspots';
  pickedPosition?: { lat: number; lng: number } | null;
  onPickPosition?: (pos: { lat: number; lng: number }) => void;
  markers?: MapMarkerPoint[];
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

function CameraSync({ center, zoom }: { center: { lat: number; lng: number }; zoom: number }) {
  const map = useMap();
  const prevKey = useRef('');
  useEffect(() => {
    const key = `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${zoom}`;
    if (map && prevKey.current !== key) {
      prevKey.current = key;
      map.panTo(center);
      map.setZoom(zoom);
    }
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

function HotspotAdvancedMarker({ point }: { point: MapMarkerPoint }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  const pinBg =
    point.status === 'VERIFIED'
      ? '#22C55E'
      : (point.priorityScore || 0) >= 85
      ? '#EF4444'
      : '#F59E0B';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: point.latitude, lng: point.longitude }}
        onClick={() => setOpen((o) => !o)}
        title={point.label}
      >
        <Pin background={pinBg} borderColor="#0B0F14" glyphColor="#0B0F14" />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="text-slate-900 p-1 min-w-[180px]">
            <div className="font-semibold text-xs">{point.label}</div>
            {point.sublabel && <div className="text-[11px] text-slate-600 mt-0.5">{point.sublabel}</div>}
            {point.status && (
              <div className="text-[11px] font-medium text-slate-800 mt-1">
                Status: {point.status}
                {point.priorityScore ? ` · Priority ${point.priorityScore}` : ''}
              </div>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

// OpenStreetMap / Leaflet engine view
function LeafletMapCanvas({
  center,
  zoom,
  mode,
  pickedPosition,
  onPickPosition,
  markers,
}: {
  center: { lat: number; lng: number };
  zoom: number;
  mode: 'picker' | 'hotspots';
  pickedPosition?: { lat: number; lng: number } | null;
  onPickPosition?: (pos: { lat: number; lng: number }) => void;
  markers: MapMarkerPoint[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickPosition);
  onPickRef.current = onPickPosition;

  useEffect(() => {
    if (!containerRef.current || mapInstanceRef.current) return;
    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (mode === 'picker' && onPickRef.current) {
        onPickRef.current({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (map) {
      map.setView([center.lat, center.lng], zoom, { animate: true });
    }
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mode === 'picker' && pickedPosition) {
      L.circleMarker([pickedPosition.lat, pickedPosition.lng], {
        radius: 9,
        color: '#0B0F14',
        weight: 2,
        fillColor: '#F59E0B',
        fillOpacity: 1,
      })
        .bindPopup(`Pinned GPS: ${pickedPosition.lat.toFixed(5)}, ${pickedPosition.lng.toFixed(5)}`)
        .addTo(group);
    }

    if (mode === 'hotspots') {
      for (const m of markers) {
        const color =
          m.status === 'VERIFIED'
            ? '#22C55E'
            : (m.priorityScore || 0) >= 85
            ? '#EF4444'
            : '#F59E0B';
        const radius = m.count ? Math.min(24, 8 + m.count) : 9;
        L.circleMarker([m.latitude, m.longitude], {
          radius,
          color: '#0B0F14',
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.78,
        })
          .bindPopup(
            `<strong>${m.label.replace(/</g, '&lt;')}</strong>${
              m.sublabel ? `<br/>${m.sublabel.replace(/</g, '&lt;')}` : ''
            }`
          )
          .addTo(group);
      }
    }
  }, [mode, pickedPosition?.lat, pickedPosition?.lng, markers]);

  return <div ref={containerRef} className="w-full h-full" />;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  center,
  zoom = 12,
  heightClass = 'h-72',
  mode,
  pickedPosition,
  onPickPosition,
  markers = [],
}) => {
  const [engine, setEngine] = useState<'google' | 'osm'>(
    GOOGLE_MAPS_API_KEY ? 'google' : 'osm'
  );

  const handleGoogleClick = useCallback(
    (ev: { detail?: { latLng?: { lat: number; lng: number } | null } }) => {
      if (mode === 'picker' && onPickPosition && ev.detail?.latLng) {
        onPickPosition({
          lat: Number(ev.detail.latLng.lat.toFixed(6)),
          lng: Number(ev.detail.latLng.lng.toFixed(6)),
        });
      }
    },
    [mode, onPickPosition]
  );

  return (
    <div className="w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B0F14]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141A23] text-xs">
        <span className="text-slate-600 dark:text-slate-300 font-medium">
          {mode === 'picker'
            ? 'Click map to set exact incident GPS pin'
            : `Live Geospatial Plot (${markers.length} stored records)`}
        </span>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800">
          {GOOGLE_MAPS_API_KEY && (
            <button
              type="button"
              onClick={() => setEngine('google')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                engine === 'google'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Google Maps
            </button>
          )}
          <button
            type="button"
            onClick={() => setEngine('osm')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              engine === 'osm'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            OpenStreetMap
          </button>
        </div>
      </div>

      <div className={`w-full ${heightClass} relative`} data-testid="interactive-map-canvas">
        {engine === 'google' && GOOGLE_MAPS_API_KEY ? (
          <APIProvider
            apiKey={GOOGLE_MAPS_API_KEY}
            language="en"
            region="IN"
            libraries={['marker']}
          >
            <GoogleMap
              defaultCenter={center}
              defaultZoom={zoom}
              mapId="DEMO_MAP_ID"
              gestureHandling="greedy"
              onClick={handleGoogleClick}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <CameraSync center={center} zoom={zoom} />
              {mode === 'picker' && pickedPosition && (
                <AdvancedMarker position={pickedPosition} title="Incident GPS Location">
                  <Pin background="#F59E0B" borderColor="#0B0F14" glyphColor="#0B0F14" />
                </AdvancedMarker>
              )}
              {mode === 'hotspots' &&
                markers.map((pt) => <HotspotAdvancedMarker key={pt.id} point={pt} />)}
            </GoogleMap>
          </APIProvider>
        ) : (
          <LeafletMapCanvas
            center={center}
            zoom={zoom}
            mode={mode}
            pickedPosition={pickedPosition}
            onPickPosition={onPickPosition}
            markers={markers}
          />
        )}
      </div>
    </div>
  );
};
