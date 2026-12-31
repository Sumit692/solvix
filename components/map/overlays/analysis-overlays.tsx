'use client';

import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import type * as Leaflet from 'leaflet';
import type { PolygonCoordinates } from '../prospect-mode';

type LeafletModule = typeof import('leaflet');

async function loadLeaflet(): Promise<LeafletModule> {
  const mod = await import('leaflet');
  return (mod.default ?? mod) as unknown as LeafletModule;
}

export type OverlayType = 'terrain' | 'solar' | 'wind' | 'exclusion' | 'optimal';

export interface OverlayConfig {
  id: OverlayType;
  label: string;
  description: string;
  colors: string[];
  opacity: number;
}

export const OVERLAY_CONFIGS: Record<OverlayType, OverlayConfig> = {
  terrain: {
    id: 'terrain',
    label: 'Terrain & Elevation',
    description: 'Topography analysis',
    colors: ['#2d5a27', '#8fbc8f', '#f4e04d', '#e67e22', '#c0392b'],
    opacity: 0.5,
  },
  solar: {
    id: 'solar',
    label: 'Solar Irradiance',
    description: 'Sun exposure levels',
    colors: ['#fff7bc', '#fec44f', '#fe9929', '#ec7014', '#cc4c02'],
    opacity: 0.55,
  },
  wind: {
    id: 'wind',
    label: 'Wind Potential',
    description: 'Wind speed patterns',
    colors: ['#deebf7', '#9ecae1', '#4292c6', '#2171b5', '#084594'],
    opacity: 0.5,
  },
  exclusion: {
    id: 'exclusion',
    label: 'Exclusion Zones',
    description: 'Restricted areas',
    colors: ['#e74c3c'],
    opacity: 0.4,
  },
  optimal: {
    id: 'optimal',
    label: 'Optimal Zones',
    description: 'Best placement areas',
    colors: ['#27ae60'],
    opacity: 0.45,
  },
};

interface BaseOverlayProps {
  polygon: PolygonCoordinates[];
  visible: boolean;
  onAnimationComplete?: () => void;
}

function generateGradientZones(
  L: LeafletModule,
  polygon: PolygonCoordinates[],
  zoneCount = 8
): Leaflet.LatLngBounds[] {
  const bounds = L.latLngBounds(
    polygon.map((p) => [p.lat, p.lng] as Leaflet.LatLngTuple)
  );
  const zones: Leaflet.LatLngBounds[] = [];
  const sw = bounds.getSouthWest();
  const ne = bounds.getNorthEast();
  const latRange = ne.lat - sw.lat;
  const lngRange = ne.lng - sw.lng;

  for (let i = 0; i < zoneCount; i++) {
    const centerLat = sw.lat + Math.random() * latRange;
    const centerLng = sw.lng + Math.random() * lngRange;
    const size = 0.15 + Math.random() * 0.25;

    zones.push(
      L.latLngBounds(
        [centerLat - (latRange * size) / 2, centerLng - (lngRange * size) / 2],
        [centerLat + (latRange * size) / 2, centerLng + (lngRange * size) / 2]
      )
    );
  }

  return zones;
}

function useStaggeredOverlay({
  polygon,
  visible,
  onAnimationComplete,
  overlayType,
  zoneCount,
  delayMs,
  opacityStep,
  warmBias = false,
}: BaseOverlayProps & {
  overlayType: 'terrain' | 'solar' | 'wind';
  zoneCount: number;
  delayMs: number;
  opacityStep: number;
  warmBias?: boolean;
}) {
  const map = useMap();
  const layersRef = useRef<Leaflet.Layer[]>([]);

  useEffect(() => {
    if (!visible) {
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
      return;
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const config = OVERLAY_CONFIGS[overlayType];

    loadLeaflet().then((L) => {
      if (cancelled) return;
      const zones = generateGradientZones(L, polygon, zoneCount);

      if (overlayType === 'terrain') {
        const polygonLayer = L.polygon(
          polygon.map((p) => [p.lat, p.lng] as Leaflet.LatLngTuple),
          { color: 'transparent', fillColor: config.colors[0], fillOpacity: 0, weight: 0 }
        ).addTo(map);
        layersRef.current.push(polygonLayer);
      }

      zones.forEach((zoneBounds, index) => {
        const rawIndex = warmBias
          ? Math.floor(Math.random() * config.colors.length * 1.3)
          : Math.floor(Math.random() * config.colors.length);
        const colorIndex = Math.min(config.colors.length - 1, rawIndex);

        const timer = setTimeout(() => {
          if (cancelled) return;

          const rect = L.rectangle(zoneBounds, {
            color: 'transparent',
            fillColor: config.colors[colorIndex],
            fillOpacity: 0,
            weight: 0,
          }).addTo(map);

          layersRef.current.push(rect);

          let opacity = 0;
          const targetOpacity = config.opacity * (0.65 + Math.random() * 0.35);
          const animate = () => {
            if (cancelled) return;
            if (opacity < targetOpacity) {
              opacity += opacityStep;
              rect.setStyle({ fillOpacity: Math.min(opacity, targetOpacity) });
              requestAnimationFrame(animate);
            } else if (index === zones.length - 1) {
              onAnimationComplete?.();
            }
          };
          animate();
        }, index * delayMs);
        timers.push(timer);
      });
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
    };
  }, [map, polygon, visible, onAnimationComplete, overlayType, zoneCount, delayMs, opacityStep, warmBias]);
}

export function TerrainOverlay(props: BaseOverlayProps) {
  useStaggeredOverlay({ ...props, overlayType: 'terrain', zoneCount: 12, delayMs: 80, opacityStep: 0.05 });
  return null;
}

export function SolarOverlay(props: BaseOverlayProps) {
  useStaggeredOverlay({ ...props, overlayType: 'solar', zoneCount: 10, delayMs: 100, opacityStep: 0.04, warmBias: true });
  return null;
}

export function WindOverlay(props: BaseOverlayProps) {
  useStaggeredOverlay({ ...props, overlayType: 'wind', zoneCount: 8, delayMs: 90, opacityStep: 0.04 });
  return null;
}

export function ExclusionOverlay({ polygon, visible, onAnimationComplete }: BaseOverlayProps) {
  const map = useMap();
  const layersRef = useRef<Leaflet.Layer[]>([]);

  useEffect(() => {
    if (!visible) {
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
      return;
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const config = OVERLAY_CONFIGS.exclusion;

    loadLeaflet().then((L) => {
      if (cancelled) return;
      const bounds = L.latLngBounds(
        polygon.map((p) => [p.lat, p.lng] as Leaflet.LatLngTuple)
      );
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      const latRange = ne.lat - sw.lat;
      const lngRange = ne.lng - sw.lng;

      const exclusionZones: Leaflet.LatLngBounds[] = [
        L.latLngBounds(
          [sw.lat, sw.lng],
          [sw.lat + latRange * 0.15, sw.lng + lngRange * 0.2]
        ),
      ];

      if (Math.random() > 0.3) {
        const centerLat = sw.lat + latRange * (0.4 + Math.random() * 0.3);
        const centerLng = sw.lng + lngRange * (0.3 + Math.random() * 0.4);
        exclusionZones.push(
          L.latLngBounds(
            [centerLat - latRange * 0.08, centerLng - lngRange * 0.15],
            [centerLat + latRange * 0.08, centerLng + lngRange * 0.15]
          )
        );
      }

      exclusionZones.forEach((zoneBounds, index) => {
        const timer = setTimeout(() => {
          if (cancelled) return;
          const rect = L.rectangle(zoneBounds, {
            color: config.colors[0],
            fillColor: config.colors[0],
            fillOpacity: 0,
            weight: 2,
            dashArray: '5, 5',
          }).addTo(map);
          layersRef.current.push(rect);

          let opacity = 0;
          const animate = () => {
            if (cancelled) return;
            if (opacity < config.opacity) {
              opacity += 0.03;
              rect.setStyle({ fillOpacity: Math.min(opacity, config.opacity) });
              requestAnimationFrame(animate);
            } else if (index === exclusionZones.length - 1) {
              onAnimationComplete?.();
            }
          };
          animate();
        }, index * 200);
        timers.push(timer);
      });
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
    };
  }, [map, polygon, visible, onAnimationComplete]);

  return null;
}

export function OptimalOverlay({ polygon, visible, onAnimationComplete }: BaseOverlayProps) {
  const map = useMap();
  const layersRef = useRef<Leaflet.Layer[]>([]);

  useEffect(() => {
    if (!visible) {
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
      return;
    }

    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const config = OVERLAY_CONFIGS.optimal;

    loadLeaflet().then((L) => {
      if (cancelled) return;
      const bounds = L.latLngBounds(
        polygon.map((p) => [p.lat, p.lng] as Leaflet.LatLngTuple)
      );
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      const latRange = ne.lat - sw.lat;
      const lngRange = ne.lng - sw.lng;

      const mainLat = sw.lat + latRange * (0.3 + Math.random() * 0.2);
      const mainLng = sw.lng + lngRange * (0.4 + Math.random() * 0.2);
      const secLat = sw.lat + latRange * (0.55 + Math.random() * 0.2);
      const secLng = sw.lng + lngRange * (0.1 + Math.random() * 0.2);

      const optimalZones: Leaflet.LatLngBounds[] = [
        L.latLngBounds([mainLat, mainLng], [mainLat + latRange * 0.35, mainLng + lngRange * 0.4]),
        L.latLngBounds([secLat, secLng], [secLat + latRange * 0.25, secLng + lngRange * 0.3]),
      ];

      optimalZones.forEach((zoneBounds, index) => {
        const timer = setTimeout(() => {
          if (cancelled) return;
          const rect = L.rectangle(zoneBounds, {
            color: config.colors[0],
            fillColor: config.colors[0],
            fillOpacity: 0,
            weight: 2,
          }).addTo(map);
          layersRef.current.push(rect);

          let opacity = 0;
          const animate = () => {
            if (cancelled) return;
            if (opacity < config.opacity) {
              opacity += 0.035;
              rect.setStyle({ fillOpacity: Math.min(opacity, config.opacity) });
              requestAnimationFrame(animate);
            } else if (index === optimalZones.length - 1) {
              onAnimationComplete?.();
            }
          };
          animate();
        }, index * 300);
        timers.push(timer);
      });
    });

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = [];
    };
  }, [map, polygon, visible, onAnimationComplete]);

  return null;
}
