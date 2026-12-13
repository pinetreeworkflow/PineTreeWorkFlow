// Map built on Leaflet (loaded only on screens that show a map).
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = import.meta.env.VITE_MAP_ATTRIBUTION || '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export type MapMarker = { id: string; lat: number; lng: number };
const US_CENTER: L.LatLngTuple = [39.8, -98.5];

const dotIcon = (color = '#8b3dff') =>
  L.divIcon({ className: 'map-dot', html: `<span style="background:${color}"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] });
const pinIcon = L.divIcon({ className: 'map-pin', html: '<span></span>', iconSize: [28, 40], iconAnchor: [14, 38] });

export function MapView({
  markers = [],
  cluster = false,
  interactive = true,
  pin,
  center,
  zoom,
  onMarker,
  onPick,
  onTap,
  className = '',
  label,
}: {
  markers?: MapMarker[];
  cluster?: boolean;
  interactive?: boolean;
  /** A single movable pin (location picker). */
  pin?: { lat: number; lng: number } | null;
  center?: { lat: number; lng: number } | null;
  zoom?: number;
  onMarker?: (id: string) => void;
  onPick?: (lat: number, lng: number) => void;
  onTap?: () => void;
  className?: string;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pinLayer = useRef<L.Marker | null>(null);
  const handlers = useRef({ onMarker, onPick, onTap });
  handlers.current = { onMarker, onPick, onTap };
  const fitted = useRef(false);

  // Create the map once.
  useEffect(() => {
    const m = L.map(host.current!, {
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: interactive,
      keyboard: interactive,
      attributionControl: true,
    });
    m.attributionControl.setPrefix(false);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
    m.setView(center ? [center.lat, center.lng] : US_CENTER, zoom ?? (center ? 16 : 4));
    m.on('click', (e: L.LeafletMouseEvent) => {
      handlers.current.onPick?.(e.latlng.lat, e.latlng.lng);
      handlers.current.onTap?.();
    });
    map.current = m;
    // The map may be created inside a sheet that's still animating open.
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(host.current!);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers.
  const key = markers.map((m) => `${m.id}:${m.lat}:${m.lng}`).join('|');
  useEffect(() => {
    const m = map.current!;
    layer.current?.remove();
    const group = cluster
      ? (new MarkerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50 }) as unknown as L.LayerGroup)
      : L.layerGroup();
    for (const mk of markers) {
      const marker = L.marker([mk.lat, mk.lng], { icon: dotIcon(), interactive: !!handlers.current.onMarker, keyboard: false });
      marker.on('click', () => handlers.current.onMarker?.(mk.id));
      group.addLayer(marker);
    }
    group.addTo(m);
    layer.current = group;
    if (markers.length && !fitted.current && !center) {
      fitted.current = true;
      if (markers.length === 1) m.setView([markers[0].lat, markers[0].lng], 16);
      else m.fitBounds(L.latLngBounds(markers.map((x) => [x.lat, x.lng] as L.LatLngTuple)), { padding: [40, 40], maxZoom: 17 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cluster]);

  // Movable pin.
  useEffect(() => {
    const m = map.current!;
    if (!pin) {
      pinLayer.current?.remove();
      pinLayer.current = null;
      return;
    }
    if (pinLayer.current) pinLayer.current.setLatLng([pin.lat, pin.lng]);
    else pinLayer.current = L.marker([pin.lat, pin.lng], { icon: pinIcon, interactive: false }).addTo(m);
  }, [pin?.lat, pin?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recenter when asked (e.g. "Use my position").
  useEffect(() => {
    if (center) map.current?.setView([center.lat, center.lng], zoom ?? Math.max(map.current.getZoom(), 16));
  }, [center?.lat, center?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className={`mapview ${className}`} role="application" aria-label={label} />;
}
