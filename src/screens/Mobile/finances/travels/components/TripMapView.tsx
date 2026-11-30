import React, { useState, useEffect, useMemo, useRef } from "react";
import { View, Text, ActivityIndicator, Platform } from "react-native";
import { TripPlanItem } from "./TripPlanningSection";

// Only import WebView on native — react-native-webview doesn't support web
let NativeWebView: any = null;
if (Platform.OS !== "web") {
  NativeWebView = require("react-native-webview").default;
}

// ─── Types ──────────────────────────────────────────────────────────────────

interface GeoPoint { lat: number; lng: number }
interface MapMarker extends GeoPoint {
  title: string;
  color: string;
  items: string[];
  order: number;
  inBounds?: boolean;
}

interface RoutePoint extends GeoPoint {
  order: number;
  color: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const TYPE_COLOR: Partial<Record<string, string>> = {
  accommodation: "#16A34A",
  flight: "#2563EB",
  transport_destination: "#0EA5E9",
  transport_local: "#0EA5E9",
  transport: "#0EA5E9",
  restaurant: "#EA580C",
  cafe: "#EA580C",
};
const DEFAULT_COLOR = "#A855F7";
const DAY_COLORS = [
  "#2563EB",
  "#06B6D4",
  "#8B5CF6",
  "#F97316",
  "#16A34A",
  "#EC4899",
  "#EAB308",
  "#14B8A6",
  "#EF4444",
  "#0F766E",
  "#7C3AED",
  "#EA580C",
  "#65A30D",
  "#DB2777",
  "#0891B2",
  "#DC2626",
  "#4F46E5",
  "#059669",
  "#C2410C",
  "#9333EA",
];

// ─── Cachés (memoria + localStorage para persistir entre sesiones) ────────────────
//
// 1) GEO_CACHE: resultado de cada consulta a Nominatim. Los aciertos no caducan (un sitio no cambia
//    de sitio); los "sin resultado" caducan a los 3 días por si el buscador mejora. Los errores de red
//    NO se guardan.
// 2) RESULT_CACHE: pines y ruta ya calculados de cada mapa, por firma de sus ubicaciones. Si no cambia
//    ninguna ubicación, el mapa se pinta al instante sin geocodificar ni mostrar "Geocodificando…".

type GeoEntry = { p: GeoPoint | null; t: number };
interface MapResult { pins: MapMarker[]; routePoints: RoutePoint[]; t: number }

const MISS_TTL_MS = 3 * 24 * 60 * 60 * 1000;
const RESULT_MAX = 40;
const GEO_CACHE = new Map<string, GeoEntry>();
const RESULT_CACHE = new Map<string, MapResult>();
const GEO_KEY = "spendly_geo_cache_v4";
const RESULT_KEY = "spendly_map_result_cache_v1";
let networkErrors = 0;

function loadPersisted() {
  try {
    const g = localStorage.getItem(GEO_KEY);
    if (g) for (const [k, v] of JSON.parse(g) as [string, GeoEntry][]) GEO_CACHE.set(k, v);
    const r = localStorage.getItem(RESULT_KEY);
    if (r) for (const [k, v] of JSON.parse(r) as [string, MapResult][]) RESULT_CACHE.set(k, v);
  } catch {}
}

function persist(key: string, map: Map<string, unknown>) {
  try {
    localStorage.setItem(key, JSON.stringify([...map.entries()]));
  } catch {}
}

function cachedGeo(query: string): GeoEntry | undefined {
  const e = GEO_CACHE.get(query);
  if (!e) return undefined;
  if (e.p === null && Date.now() - e.t > MISS_TTL_MS) { GEO_CACHE.delete(query); return undefined; }
  return e;
}

function storeResult(signature: string, pins: MapMarker[], routePoints: RoutePoint[]) {
  RESULT_CACHE.delete(signature);
  RESULT_CACHE.set(signature, { pins, routePoints, t: Date.now() });
  while (RESULT_CACHE.size > RESULT_MAX) RESULT_CACHE.delete(RESULT_CACHE.keys().next().value as string);
  persist(RESULT_KEY, RESULT_CACHE);
}

if (typeof localStorage !== "undefined") loadPersisted();

async function geocodeRaw(query: string): Promise<GeoPoint | null> {
  const hit = cachedGeo(query);
  if (hit) return hit.p;
  try {
    const url =
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&addressdetails=0`;
    const res = await fetch(url, { headers: { "User-Agent": "SpendlyApp/1.0" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const result = data[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
    GEO_CACHE.set(query, { p: result, t: Date.now() });
    persist(GEO_KEY, GEO_CACHE);
    await sleep(1150); // Nominatim: máx. 1 petición/s (solo si se ha llamado a la red)
    return result;
  } catch {
    networkErrors += 1; // no se cachea: se reintentará la próxima vez
    return null;
  }
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

function normalizeText(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

const geocode = geocodeRaw;

function normalizeDayKey(item: TripPlanItem): string | null {
  return item.day ?? item.date ?? item.startAt?.slice(0, 10) ?? item.endAt?.slice(0, 10) ?? null;
}

function buildDayColorMap(items: TripPlanItem[]): Map<string, string> {
  const keys = Array.from(new Set(items.map(normalizeDayKey).filter((value): value is string => !!value))).sort();
  return new Map(keys.map((key, index) => [key, DAY_COLORS[index % DAY_COLORS.length]]));
}

function colorForItem(item: TripPlanItem, dayColorMap: Map<string, string>, markerMode: "numbered" | "dots"): string {
  if (markerMode !== "dots") return TYPE_COLOR[item.type] ?? DEFAULT_COLOR;
  const dayKey = normalizeDayKey(item);
  return (dayKey ? dayColorMap.get(dayKey) : null) ?? DEFAULT_COLOR;
}

function offsetOverlappingDots(markers: MapMarker[], markerMode: "numbered" | "dots"): MapMarker[] {
  if (markerMode !== "dots") return markers;

  const groups = new Map<string, MapMarker[]>();
  markers.forEach((marker) => {
    const key = `${marker.lat.toFixed(4)}:${marker.lng.toFixed(4)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(marker);
  });

  groups.forEach((group) => {
    if (group.length <= 1) return;
    group.forEach((marker, index) => {
      const angle = (Math.PI * 2 * index) / group.length;
      const radius = 0.0026;
      marker.lat += Math.sin(angle) * radius;
      marker.lng += Math.cos(angle) * radius;
    });
  });

  return markers;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function buildLeafletHTML(
  markers: MapMarker[],
  routePoints: RoutePoint[],
  markerMode: "numbered" | "dots"
): string {
  const safe = markers.map(m => ({ ...m, title: esc(m.title), items: m.items.map(esc) }));
  const ms = JSON.stringify(safe);
  const rt = JSON.stringify(routePoints.slice().sort((a, b) => a.order - b.order));

  return `<!DOCTYPE html><html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden;background:#f1f5f9}
#map{width:100%;height:100%}
.leaflet-popup-content-wrapper{border-radius:16px;padding:0;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.18);border:none}
.leaflet-popup-tip-container{display:none}
.leaflet-popup-content{margin:0;min-width:150px;max-width:220px}
.pu{padding:11px 14px}
.pu-title{font-weight:800;font-size:13px;color:#0f172a;font-family:-apple-system,sans-serif;margin-bottom:5px}
.pu-item{font-size:11px;color:#64748b;font-family:-apple-system,sans-serif;line-height:1.7;padding-left:2px}
.leaflet-control-attribution{font-size:10px;background:rgba(255,255,255,0.8)}
</style>
</head>
<body><div id="map"></div>
<script>
(function(){
  var ms=${ms},rt=${rt};
  if(!ms.length){
    document.getElementById('map').innerHTML='<div style="display:flex;align-items:center;justify-content:center;height:100%;font-family:sans-serif;color:#94a3b8;font-size:14px;padding:24px;text-align:center">Sin ubicaciones disponibles</div>';
    return;
  }
  var avgLat=ms.reduce(function(s,m){return s+m.lat},0)/ms.length;
  var avgLng=ms.reduce(function(s,m){return s+m.lng},0)/ms.length;
  var map=L.map('map',{zoomControl:false,attributionControl:false}).setView([avgLat,avgLng],7);
  // Mapa base claro de Esri (sin API key; CARTO ahora la exige). Base gris + capa de etiquetas encima,
  // así los marcadores de colores destacan. Esri pide atribución visible.
  var esri='https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  L.tileLayer(esri+'World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',{
    maxZoom:19,maxNativeZoom:16,attribution:'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap contributors'
  }).addTo(map);
  L.tileLayer(esri+'World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,maxNativeZoom:16}).addTo(map);
  L.control.attribution({prefix:false,position:'bottomright'}).addTo(map);
  function pointKey(p){
    return p.lat.toFixed(4)+','+p.lng.toFixed(4);
  }
  function segmentKey(a,b){
    var aKey=pointKey(a), bKey=pointKey(b);
    return aKey < bKey ? aKey+'|'+bKey : bKey+'|'+aKey;
  }
  function offsetSegment(a,b,index,total){
    if(total <= 1) return [[a.lat,a.lng],[b.lat,b.lng]];
    var dx=b.lng-a.lng;
    var dy=b.lat-a.lat;
    var len=Math.sqrt(dx*dx + dy*dy) || 1;
    var perpLat=-dx/len;
    var perpLng=dy/len;
    var step=Math.min(0.018, Math.max(0.0045, len * 0.01));
    var delta=(index - ((total - 1) / 2)) * step;
    return [
      [a.lat + (perpLat * delta), a.lng + (perpLng * delta)],
      [b.lat + (perpLat * delta), b.lng + (perpLng * delta)]
    ];
  }
  if(rt.length>1){
    var segments=[];
    for(var i=1;i<rt.length;i++){
      var prev=rt[i-1],curr=rt[i];
      segments.push({
        from: prev,
        to: curr,
        color: curr.color||prev.color||'#2563EB',
        key: segmentKey(prev,curr)
      });
    }
    var grouped={};
    segments.forEach(function(segment){
      if(!grouped[segment.key]) grouped[segment.key]=[];
      grouped[segment.key].push(segment);
    });
    Object.keys(grouped).forEach(function(key){
      var group=grouped[key];
      group.forEach(function(segment,index){
        L.polyline(offsetSegment(segment.from, segment.to, index, group.length),{
          color:segment.color,weight:3,opacity:0.7,dashArray:'10,8',lineCap:'round',lineJoin:'round'
        }).addTo(map);
      });
    });
  }
  var markerMode=${JSON.stringify(markerMode)};
  ms.forEach(function(m,i){
    var icon=L.divIcon({
      className:'',
      html: markerMode === 'dots'
        ? '<div style="width:7px;height:7px;background:'+m.color+';border-radius:999px;border:1.5px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.16)"></div>'
        : '<div style="position:relative;width:22px;height:27px"><div style="width:22px;height:22px;background:'+m.color+';border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);color:white;font-size:8px;font-weight:900;font-family:-apple-system,sans-serif">'+(i+1)+'</span></div></div>',
      iconSize: markerMode === 'dots' ? [7,7] : [24,29],
      iconAnchor: markerMode === 'dots' ? [3.5,3.5] : [11,25],
      popupAnchor:[0,-24]
    });
    var items=m.items.map(function(t){return'<div class="pu-item">'+t+'</div>'}).join('');
    L.marker([m.lat,m.lng],{icon:icon})
      .bindPopup('<div class="pu"><div class="pu-title">'+m.title+'</div>'+items+'</div>')
      .addTo(map);
  });
  var bounds=L.latLngBounds(ms.map(function(m){return[m.lat,m.lng]}));
  function fit(){map.invalidateSize();map.fitBounds(bounds,{padding:[48,48],maxZoom:13});}
  fit();
  [80,200,500,1000].forEach(function(d){setTimeout(fit,d);});
})();
<\/script>
</body></html>`;
}

// ─── Platform-specific map frame ─────────────────────────────────────────────

function WebIframe({ html }: { html: string }) {
  const containerRef = useRef<any>(null);

  useEffect(() => {
    const node = containerRef.current as unknown as HTMLElement;
    if (!node) return;
    node.innerHTML = "";

    // srcdoc (no blob:) para que las teselas reciban el Referer de la página; con blob: el navegador no envía ninguno.
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "width:100%;height:100%;border:none;display:block;";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin");
    iframe.srcdoc = html;
    node.appendChild(iframe);

    return () => {
      node.innerHTML = "";
    };
  }, [html]);

  return <View ref={containerRef} style={{ flex: 1 }} />;
}

const MAP_REFERER = process.env.EXPO_PUBLIC_WEB_URL || "https://finexa-frontend.vercel.app";

function MapFrame({ html }: { html: string }) {
  if (Platform.OS === "web") {
    return <WebIframe html={html} />;
  }
  return (
    <NativeWebView
      // baseUrl: da al WebView un origen http(s) real (sin él las teselas pueden rechazarse por falta de Referer).
      source={{ html, baseUrl: MAP_REFERER }}
      style={{ flex: 1 }}
      scrollEnabled={false}
      originWhitelist={["*"]}
      javaScriptEnabled
    />
  );
}

/** Consultas de geocodificación de un alojamiento: dirección guardada primero; nombre+ciudad y nombre como alternativas. */
function accommodationQueries(item: TripPlanItem): { q: string | null; fb: string[] } {
  const d = item.accommodationDetails;
  const byAddress = d?.address || item.location || null;
  const byName = d?.name ? [d.name, d.city].filter(Boolean).join(", ") : null;
  const all = [byAddress, byName, d?.name ?? null].filter((x): x is string => !!x);
  const uniq = all.filter((x, i) => all.indexOf(x) === i);
  return { q: uniq[0] ?? null, fb: uniq.slice(1) };
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function TripMapView({
  planItems,
  markerMode = "numbered",
  knownPlaces,
}: {
  planItems: TripPlanItem[];
  markerMode?: "numbered" | "dots";
  /** Todos los elementos del viaje: sirve para reconocer alojamientos de otros días ("Hotel Panorama"). */
  knownPlaces?: TripPlanItem[];
}) {
  const [progress, setProgress] = useState("");
  const [mapVersion, setMapVersion] = useState(0);

  const dayColorMap = useMemo(() => buildDayColorMap(planItems), [planItems]);

  const locRequests = useMemo(() => {
    const seen = new Map<string, { color: string; displayName: string; itemTitle: string; order: number; fallback?: string[] }[]>();

    const push = (query: string, color: string, displayName: string, itemTitle: string, order: number, fallback?: string[]) => {
      if (!query.trim()) return;
      if (!seen.has(query)) seen.set(query, []);
      seen.get(query)!.push({ color, displayName, itemTitle, order, fallback });
    };

    // Elementos cuya ubicación es solo el nombre de un alojamiento del viaje ("Hotel Panorama"):
    // usan la dirección de ese alojamiento, en vez de buscar un nombre ambiguo en todo el mundo.
    const hotels = new Map<string, { q: string; fb?: string[] }>();
    [...(knownPlaces ?? []), ...planItems].forEach((it) => {
      const n = it.type === "accommodation" ? it.accommodationDetails?.name || it.title : null;
      const { q, fb } = accommodationQueries(it);
      if (n && q) hotels.set(normalizeText(n), { q, fb });
    });

    planItems.forEach((item, idx) => {
      const color = colorForItem(item, dayColorMap, markerMode);
      if (item.type === "accommodation") {
        const d = item.accommodationDetails;
        const { q, fb } = accommodationQueries(item);
        const displayName = d?.city || d?.name || item.location || item.title;
        if (q) push(q, color, displayName, item.title, idx, fb);
      } else if (item.type === "flight") {
        // Origen y destino: campos estructurados, con fallback a "FROM → TO" parseado del título
        const fd = item.flightDetails;
        const titleMatch = item.title.match(/([A-Z]{3})\s*→\s*([A-Z]{3})/);
        const originIata = fd?.fromIata ?? (titleMatch ? titleMatch[1] : null);
        const destIata = fd?.toIata ?? (titleMatch ? titleMatch[2] : null);
        if (originIata) push(`${originIata} airport`, color, originIata, item.title, idx);
        if (destIata && destIata !== originIata) push(`${destIata} airport`, color, destIata, item.title, idx + 0.5);
      } else if (item.location) {
        const hotel = hotels.get(normalizeText(item.location));
        if (hotel) push(hotel.q, color, item.location, item.title, idx, hotel.fb);
        else push(item.location, color, item.location, item.title, idx);
      }

      const dt = item.destinationTransport;
      const place = (name: string, order: number) => {
        const hotel = hotels.get(normalizeText(name));
        if (hotel) push(hotel.q, color, name, item.title, order, hotel.fb);
        else push(name, color, name, item.title, order);
      };
      if (dt?.fromName) place(dt.fromName, idx);
      if (dt?.toName) place(dt.toName, idx + 0.5);
      // Fallback when destinationTransport has no fromName/toName but item has location
      if (dt && !dt.fromName && !dt.toName && item.location) {
        push(item.location, color, item.location, item.title, idx);
      }
    });

    return seen;
  }, [dayColorMap, markerMode, planItems, knownPlaces]);

  // Firma de lo que se geocodifica: si no cambia ninguna ubicación, se reutiliza el resultado guardado.
  const signature = useMemo(() => JSON.stringify([markerMode, [...locRequests.entries()]]), [locRequests, markerMode]);
  const htmlFromCache = (sig: string) => {
    const r = RESULT_CACHE.get(sig);
    if (!r) return "";
    const pins = JSON.parse(JSON.stringify(r.pins)) as MapMarker[];
    return buildLeafletHTML(offsetOverlappingDots(pins, markerMode), r.routePoints, markerMode);
  };
  const [html, setHtml] = useState(() => htmlFromCache(signature));
  const [loading, setLoading] = useState(() => !RESULT_CACHE.has(signature));

  useEffect(() => {
    let cancelled = false;

    if (RESULT_CACHE.has(signature)) {
      setHtml(htmlFromCache(signature));
      setLoading(false);
      return;
    }
    setLoading(true);

    (async () => {
      const errorsBefore = networkErrors;
      const entries = [...locRequests.entries()];
      if (entries.length === 0) {
        setHtml(buildLeafletHTML([], [], markerMode));
        setLoading(false);
        return;
      }

      const pins: MapMarker[] = [];
      const routePoints: RoutePoint[] = [];

      for (let i = 0; i < entries.length; i++) {
        if (cancelled) return;
        const [query, metas] = entries[i];
        setProgress(`${i + 1} / ${entries.length}`);

        let geo = await geocode(query);
        for (const alt of metas.find((m) => m.fallback)?.fallback ?? []) {
          if (geo) break;
          geo = await geocode(alt);
        }

        if (geo) {
          // Route: one point per occurrence (preserves repeated locations like BCN at start and end)
          metas.forEach(m => routePoints.push({ lat: geo.lat, lng: geo.lng, order: m.order, color: m.color }));

          // Pins: in summary mode keep day colors separated; in numbered mode merge nearby points
          if (markerMode === "dots") {
            metas.forEach((m) => {
              pins.push({
                lat: geo.lat, lng: geo.lng,
                title: m.displayName,
                color: m.color,
                items: [m.itemTitle],
                order: m.order,
              });
            });
          } else {
            const nearby = pins.find(
              m => Math.abs(m.lat - geo.lat) < 0.002 && Math.abs(m.lng - geo.lng) < 0.002
            );
            if (nearby) {
              metas.forEach(m => {
                if (!nearby.items.includes(m.itemTitle)) nearby.items.push(m.itemTitle);
              });
            } else {
              const first = metas[0];
              pins.push({
                lat: geo.lat, lng: geo.lng,
                title: first.displayName,
                color: first.color,
                items: metas.map(m => m.itemTitle),
                order: Math.min(...metas.map(m => m.order)),
              });
            }
          }
        }

      }

      if (!cancelled) {
        // Solo se guarda si no hubo errores de red; así un fallo puntual no deja el mapa incompleto para siempre.
        if (networkErrors === errorsBefore) storeResult(signature, JSON.parse(JSON.stringify(pins)), routePoints);
        setHtml(buildLeafletHTML(offsetOverlappingDots(pins, markerMode), routePoints, markerMode));
        setMapVersion(v => v + 1);
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [locRequests, markerMode, signature]);

  return (
    <View style={{ flex: 1 }}>
      {loading && (
        <View style={{
          position: "absolute",
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "#f8fafc",
          alignItems: "center", justifyContent: "center",
          zIndex: 10,
        }}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={{ marginTop: 14, fontSize: 13, fontWeight: "700", color: "#334155" }}>
            Geocodificando paradas...
          </Text>
          {progress ? (
            <Text style={{ marginTop: 4, fontSize: 11, color: "#94A3B8" }}>
              {progress} ubicaciones procesadas
            </Text>
          ) : null}
          <Text style={{ marginTop: 6, fontSize: 10, color: "#CBD5E1" }}>
            OpenStreetMap · 1 req/seg
          </Text>
        </View>
      )}
      {html ? <MapFrame key={mapVersion} html={html} /> : null}
    </View>
  );
}
