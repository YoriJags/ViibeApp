/**
 * VibeMap — Mapbox GL JS map via WebView.
 * Works with Expo Go — no native build required.
 *
 * Features:
 *  - Energy-colored glow rings (visible, color-coded by vibe energy)
 *  - Animated pulse rings for hot venues (electric / peak / lit)
 *  - Venue name labels that appear on zoom
 *  - Tap popup with venue name + vibe score
 *  - Crew emoji pins with battery-aware color
 *  - User location dot
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { asEnergyState } from '../theme/energy';
import { energy as tokenEnergy } from '../theme/tokens';
import type { CityGrid } from '../hooks/useCityGrid';
import { useVibeStore } from '../store/vibeStore';

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';

interface Venue {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number };
  current_vibe_score?: number;
  energy_level?: string;
  // Where the score came from. Anything other than "scouts" is not a real
  // reading, so the map says so (fails closed: a missing label counts as demo).
  energy_source?: 'scouts' | 'demo' | 'none';
  // Trust in the reading right now, 0 to 1 (backend services/reading_confidence.py).
  // Below 0.5 a gate failed, so the pin draws faded. Null or absent: not judged.
  confidence?: number | null;
  confidence_gates?: string[];
}

const SOLID_AT = 0.5;
const isFaint = (v: Venue) => typeof v.confidence === 'number' && v.confidence < SOLID_AT;
// Why a reading is not yet trusted, in the popup's words.
const faintReason = (v: Venue): string => {
  const g = v.confidence_gates ?? [];
  if (g.includes('single_scout')) return 'one scout so far';
  if (g.includes('stale')) return 'not refreshed lately';
  return 'not confirmed yet';
};

const isReal = (v: Venue) => v.energy_source === 'scouts';

// JSON placed inside a <script> tag. A name containing "</script>" would
// otherwise end the tag and run whatever follows, so "<" is written as its
// unicode escape, which JSON reads back as the same character.
const scriptJSON = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');

interface CrewPin {
  id: string;
  username: string;
  lat: number;
  lng: number;
  emoji: string;
  color: string;
}

interface Props {
  venues: Venue[];
  userLocation: { lat: number; lng: number } | null;
  onVenuePress: (venue: Venue) => void;
  crewPins?: CrewPin[];
  highlightedVenueId?: string | null;
  center?: { lat: number; lng: number };
  zoomLevel?: number;
  /** Demo mode: sample readings show at full strength (the Demo pill marks them). */
  demoMode?: boolean;
  /** The city grid from the server (useCityGrid). Absent in demo mode, where
   *  the map folds the sample venues into cells itself. */
  cells?: CityGrid | null;
}

// Colours come from the one energy palette (src/theme/energy.ts).

const HOT_LEVELS = new Set(['peak', 'lit']);

function buildHTML(
  venues: Venue[],
  crewPins: CrewPin[],
  center: { lat: number; lng: number },
  userLocation: { lat: number; lng: number } | null,
  zoomLevel: number,
  token: string,
  demoMode = false,
  cells: CityGrid | null = null,
): string {
  const venueGeoJSON = {
    type: 'FeatureCollection',
    features: venues.map((v) => ({
      type: 'Feature',
      id: v.id,
      geometry: { type: 'Point', coordinates: [v.coordinates.lng, v.coordinates.lat] },
      properties: {
        id: v.id,
        name: v.name,
        score: Math.round(v.current_vibe_score ?? 0),
        color: tokenEnergy[asEnergyState(v.energy_level)].fill,
        ink: tokenEnergy[asEnergyState(v.energy_level)].ink,
        label: tokenEnergy[asEnergyState(v.energy_level)].label,
        isHot: HOT_LEVELS.has(asEnergyState(v.energy_level)) ? 1 : 0,
        // Real mode only: a demo-labelled score is faded so it never passes for real.
        demo: isReal(v) || demoMode ? 0 : 1,
        // Nothing read here yet: a hollow ring, no number, no heat.
        unread: v.energy_source === 'none' || Math.round(v.current_vibe_score ?? 0) === 0 ? 1 : 0,
        // The honest map: a real reading that failed a trust gate draws faded.
        faint: isReal(v) && isFaint(v) ? 1 : 0,
        why: isReal(v) && isFaint(v) ? faintReason(v) : '',
        // Heat this venue adds to the haze: an unconfirmed reading adds little.
        heat: Math.round((v.current_vibe_score ?? 0) * (isReal(v) && isFaint(v) ? 0.4 : 1)),
      },
    })),
  };

  const crewGeoJSON = {
    type: 'FeatureCollection',
    features: crewPins.map((c) => ({
      type: 'Feature',
      id: c.id,
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
      properties: { id: c.id, emoji: c.emoji, color: c.color, username: c.username },
    })),
  };

  const userMarkerJS = userLocation
    ? `new mapboxgl.Marker({ color: '#00D4FF', scale: 0.9 })
         .setLngLat([${userLocation.lng}, ${userLocation.lat}])
         .addTo(map);`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <script src="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js"><\/script>
  <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet">
  ${demoMode ? '<script src="https://unpkg.com/h3-js@4.1.0/dist/h3-js.umd.js" integrity="sha384-nKUDlg+fT0U/eEt4KWP9n034kLe/eVj6k7CVjbu6qfRhJdEyinlGajS9+9AU+UZ5" crossorigin="anonymous"><' + '/script>' : ''}
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #0A0A0F; overflow: hidden; }
    #map { width: 100%; height: 100%; }
    .mapboxgl-ctrl-logo, .mapboxgl-ctrl-attrib { display: none !important; }

    /* Zoom buttons, themed to match the app rather than Mapbox default white */
    .mapboxgl-ctrl-group {
      background: rgba(22,17,13,0.92) !important;
      border: 1px solid rgba(255,255,255,0.12) !important;
      border-radius: 10px !important;
      overflow: hidden;
      box-shadow: 0 4px 18px rgba(0,0,0,0.55) !important;
    }
    .mapboxgl-ctrl-group button + button { border-top: 1px solid rgba(255,255,255,0.10) !important; }
    .mapboxgl-ctrl-group button { width: 34px !important; height: 34px !important; background: transparent !important; }
    .mapboxgl-ctrl-group button .mapboxgl-ctrl-icon { filter: invert(1) brightness(1.6); opacity: 0.85; }
    .mapboxgl-ctrl-group button:hover { background: rgba(255,77,0,0.18) !important; }

    /* Venue tap popup */
    .vibe-popup .mapboxgl-popup-content {
      background: rgba(10,10,20,0.93);
      border: 1px solid rgba(255,255,255,0.13);
      border-radius: 14px;
      padding: 10px 16px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.6);
      backdrop-filter: blur(12px);
      pointer-events: none;
    }
    .vibe-popup .mapboxgl-popup-tip { display: none; }
    .popup-name {
      color: #FFFFFF;
      font-size: 13px;
      font-weight: 700;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      letter-spacing: 0.3px;
      white-space: nowrap;
    }
    /* A room just went Viibe: rings burst out of its pin for a few seconds */
    .viibe-burst { position: relative; width: 0; height: 0; pointer-events: none; }
    .viibe-burst .ring {
      position: absolute; left: -10px; top: -10px; width: 20px; height: 20px;
      border-radius: 50%; border: 3px solid #FFF3D6; box-shadow: 0 0 18px #FFB300;
      animation: viibe-ring 1.6s ease-out 4 both;
    }
    .viibe-burst .ring.r2 { animation-delay: .4s; border-color: #FFB300; }
    .viibe-burst .ring.r3 { animation-delay: .8s; border-color: #FF4D00; }
    .viibe-burst .tag {
      position: absolute; left: 50%; top: -46px; transform: translateX(-50%);
      background: #FFF3D6; color: #0B0908; border-radius: 10px; padding: 4px 9px;
      font: 800 11px -apple-system, BlinkMacSystemFont, sans-serif; letter-spacing: .8px;
      white-space: nowrap; box-shadow: 0 0 22px #FFB300;
      animation: viibe-tag 6.4s ease-out both;
    }
    @keyframes viibe-ring { 0% { transform: scale(.4); opacity: 1; } 100% { transform: scale(5.5); opacity: 0; } }
    @keyframes viibe-tag { 0% { opacity: 0; transform: translateX(-50%) scale(.6); } 8% { opacity: 1; transform: translateX(-50%) scale(1); } 85% { opacity: 1; } 100% { opacity: 0; } }
    .popup-score {
      font-size: 11px;
      font-weight: 700;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      letter-spacing: 0.5px;
      margin-top: 3px;
      opacity: 0.9;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    function reportMapError(where, msg) {
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'map_error', where: where, message: String(msg || '')
        }));
      } catch (e) {}
    }
    window.onerror = function (m) { reportMapError('script', m); };
    if (typeof mapboxgl === 'undefined') {
      reportMapError('sdk', 'mapbox-gl.js did not load');
    }
    mapboxgl.accessToken = '${token}';

    var map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [${center.lng}, ${center.lat}],
      zoom: ${zoomLevel},
      attributionControl: false,
      logoPosition: 'bottom-right',
      pitchWithRotate: false,
      dragRotate: false,
    });

    // Pinch, double-tap and button zoom. Rotation stays disabled so the map
    // never ends up crooked in someone's hand.
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
    map.touchZoomRotate.enable();
    map.touchZoomRotate.disableRotation();
    map.scrollZoom.enable();
    map.doubleClickZoom.enable();

    var venues = ${scriptJSON(venueGeoJSON)};
    var crew   = ${scriptJSON(crewGeoJSON)};

    // City grid. Real mode: cells arrive from the server, already judged by
    // the trust rules. Demo mode: the sample venues are folded into cells
    // here, so the demo shows the finished map (the Demo pill marks it).
    var cellsByRes = ${scriptJSON(cells)};
    var demoFold = ${demoMode ? 'true' : 'false'};
    var refreshCells = function () {};
    window.setCells = function (byRes) { cellsByRes = byRes; refreshCells(); };

    // A room went Viibe. The pin bursts where everyone on the map can see it.
    // Built from DOM nodes with textContent only: the count is a number and no
    // venue name is written into the page here.
    window.viibeBurst = function (venueId, count) {
      var f = venues.features.find(function (x) { return x.properties.id === venueId; });
      if (!f || !map.loaded()) return;
      var el = document.createElement('div');
      el.className = 'viibe-burst';
      ['r1', 'r2', 'r3'].forEach(function (k) {
        var r = document.createElement('div'); r.className = 'ring ' + k; el.appendChild(r);
      });
      var tag = document.createElement('div');
      tag.className = 'tag';
      tag.textContent = 'VIIBE · ' + (Number(count) || 0) + ' FELT IT';
      el.appendChild(tag);
      var m = new mapboxgl.Marker({ element: el }).setLngLat(f.geometry.coordinates).addTo(map);
      setTimeout(function () { m.remove(); }, 6600);
    };

    map.on('error', function (e) {
      reportMapError('mapbox', (e && e.error && e.error.message) || 'map error');
    });
    map.on('load', function () {

      // ── Venues source ──────────────────────────────────────────────────
      map.addSource('venues', { type: 'geojson', data: venues });

      // 0. Heat field — hotspots across the city. Dominant when zoomed out,
      //    hands over to the individual pins as you zoom in. Weighted by the
      //    venue's live score so a packed room contributes far more heat than
      //    a quiet one, which is what makes clusters read as real hotspots.
      map.addLayer({
        id: 'venue-heat',
        type: 'heatmap',
        source: 'venues',
        maxzoom: 16,
        filter: ['==', ['get', 'unread'], 0],
        paint: {
          // Presence registers at all, intensity is left to the colour ramp
          // below: a quiet night reads as a dim ember haze, never white hot.
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'heat'], 0, 0.05, 20, 0.28, 45, 0.52, 70, 0.78, 100, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 9, 1.1, 13, 1.9, 16, 2.6],
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0,    'rgba(11,9,8,0)',
            0.15, 'rgba(122,46,0,0.35)',
            0.35, 'rgba(232,93,0,0.55)',
            0.55, 'rgba(255,77,0,0.70)',
            0.75, 'rgba(255,179,0,0.82)',
            1,    'rgba(255,243,214,0.92)'
          ],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 9, 34, 13, 62, 16, 95],
          // fade the field away once pins carry the detail
          'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.85, 14.5, 0.25, 16, 0]
        },
      });

      // 0b. City grid — hex cells under the pins. Solid where the reading is
      //     trusted, faint where it is not. Unread cells are not drawn: not
      //     knowing is shown by the hollow pins, never by a quiet-looking cell.
      function resForZoom(z) { return z < 11 ? 7 : (z < 13 ? 8 : 9); }
      function demoCells(res) {
        if (typeof h3 === 'undefined') return [];
        var by = {};
        venues.features.forEach(function (f) {
          if (f.properties.unread) return;
          var c = f.geometry.coordinates;
          var id = h3.latLngToCell(c[1], c[0], res);
          (by[id] = by[id] || []).push(f.properties.score);
        });
        return Object.keys(by).map(function (id) {
          var scores = by[id];
          return {
            cell: id, boundary: h3.cellToBoundary(id, true), venues: scores.length,
            score: scores.reduce(function (a, b) { return a + b; }, 0) / scores.length,
            solid: true, source: 'demo'
          };
        });
      }
      function cellGeoJSON() {
        var res = resForZoom(map.getZoom());
        var list = cellsByRes ? (cellsByRes[res] || []) : (demoFold ? demoCells(res) : []);
        return {
          type: 'FeatureCollection',
          features: list
            .filter(function (c) { return c.score != null && (c.source === 'scouts' || demoFold); })
            .map(function (c) {
              return {
                type: 'Feature',
                geometry: { type: 'Polygon', coordinates: [c.boundary] },
                properties: {
                  cell: c.cell, score: Math.round(c.score), venues: c.venues,
                  solid: (c.solid || c.source === 'demo') ? 1 : 0,
                  demo: c.source === 'demo' ? 1 : 0
                }
              };
            })
        };
      }
      var cellColor = ['interpolate', ['linear'], ['get', 'score'],
        0, '#3A1566', 40, '#B3216B', 65, '#F2492E', 85, '#FFBE3B', 100, '#FFF5DE'];
      map.addSource('cells', { type: 'geojson', data: cellGeoJSON() });
      map.addLayer({
        id: 'cell-fill', type: 'fill', source: 'cells',
        paint: { 'fill-color': cellColor, 'fill-opacity': ['case', ['==', ['get', 'solid'], 1], 0.22, 0.07] },
      });
      map.addLayer({
        id: 'cell-line', type: 'line', source: 'cells',
        paint: { 'line-color': cellColor, 'line-width': 1.2, 'line-opacity': ['case', ['==', ['get', 'solid'], 1], 0.6, 0.28] },
      });
      var cellRes = resForZoom(map.getZoom());
      refreshCells = function () {
        var src = map.getSource('cells');
        if (src) src.setData(cellGeoJSON());
      };
      map.on('zoomend', function () {
        var r = resForZoom(map.getZoom());
        if (r !== cellRes) { cellRes = r; refreshCells(); }
      });

      // 1. Outer pulse ring — animates for hot (electric/peak/lit) venues
      map.addLayer({
        id: 'venue-pulse',
        type: 'circle',
        source: 'venues',
        filter: ['==', ['get', 'isHot'], 1],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 22, 15, 44],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.0,
          'circle-blur': 0.4,
        },
      });

      // 2. Energy glow ring — visible halo, color-coded by energy
      map.addLayer({
        id: 'venue-glow',
        type: 'circle',
        source: 'venues',
        filter: ['==', ['get', 'unread'], 0],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 22, 15, 46],
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['==', ['get', 'demo'], 1], 0.22, ['==', ['get', 'faint'], 1], 0.15, 0.5],
          'circle-blur': 0.9,
        },
      });

      // 3. Main venue pin
      map.addLayer({
        id: 'venue-circle',
        type: 'circle',
        source: 'venues',
        paint: {
          // Unread: small grey dot. Demo: faded with a grey ring. Real: full colour.
          // Mapbox only allows "zoom" at the top of an interpolate, so the
          // unread/read choice goes inside each zoom stop, not around them.
          // Nesting it the other way rejected the layer and broke the map.
          'circle-radius': ['interpolate', ['linear'], ['zoom'],
            10, ['case', ['==', ['get', 'unread'], 1], 4, 6],
            15, ['case', ['==', ['get', 'unread'], 1], 6, 9]],
          'circle-color': ['case', ['==', ['get', 'unread'], 1], '#130A2B', ['get', 'color']],
          'circle-opacity': ['case', ['==', ['get', 'demo'], 1], 0.5, ['==', ['get', 'faint'], 1], 0.45, 1],
          'circle-stroke-width': ['case', ['==', ['get', 'unread'], 1], 1.5, 1],
          'circle-stroke-color': ['case', ['==', ['get', 'unread'], 1], '#8E7FA6', '#FFF5DE'],
          'circle-stroke-opacity': ['case', ['==', ['get', 'unread'], 1], 1, 0.35],
        },
      });

      // 5. Venue name label — fades in at zoom 12+
      map.addLayer({
        id: 'venue-label',
        type: 'symbol',
        source: 'venues',
        layout: {
          'text-field': ['get', 'name'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 0, 12.5, 10, 15, 12],
          'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Regular'],
          'text-anchor': 'top',
          'text-offset': [0, 1.6],
          'text-max-width': 10,
          'text-optional': true,
        },
        paint: {
          'text-color': '#D8D8F0',
          'text-halo-color': 'rgba(5,5,12,0.85)',
          'text-halo-width': 1.5,
          'text-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0, 13, 1],
        },
      });

      // ── Pulse animation (requestAnimationFrame) ────────────────────────
      var phase = 0;
      function animatePulse() {
        phase += 0.038;
        var t = (Math.sin(phase) + 1) / 2; // 0 → 1
        var radius = ['interpolate', ['linear'], ['zoom'], 10, 18 + t * 12, 15, 36 + t * 22];
        var opacity = 0.08 + t * 0.28;
        if (map.getLayer('venue-pulse')) {
          map.setPaintProperty('venue-pulse', 'circle-radius', radius);
          map.setPaintProperty('venue-pulse', 'circle-opacity', opacity);
        }
        requestAnimationFrame(animatePulse);
      }
      requestAnimationFrame(animatePulse);

      // ── Tap + hover popup ──────────────────────────────────────────────
      var popup = new mapboxgl.Popup({
        closeButton: false,
        closeOnClick: false,
        offset: 22,
        className: 'vibe-popup',
        maxWidth: '200px',
      });

      // Names come from venue owners and ticketing partners, so they are
      // escaped before they go into the popup's HTML.
      function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
          return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
      }
      function showPopup(props, lngLat) {
        popup
          .setLngLat(lngLat)
          .setHTML(
            '<div class="popup-name">' + esc(props.name) + '</div>' +
            '<div class="popup-score" style="color:' + props.ink + '">' + (props.unread ? 'No reading yet' : (props.label + ' ' + props.score)) +
              (props.demo ? ' <span style="color:#A89B8C">DEMO</span>' : '') + '</div>' +
            (props.why ? '<div style="color:#A89B8C;font-size:11px;margin-top:2px">' + esc(props.why) + '</div>' : '')
          )
          .addTo(map);
      }

      map.on('click', 'venue-circle', function (e) {
        var props = e.features[0].properties;
        showPopup(props, e.features[0].geometry.coordinates.slice());
        setTimeout(function () { popup.remove(); }, 2200);
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'venue_press', id: props.id }));
        }
      });

      map.on('mouseenter', 'venue-circle', function (e) {
        map.getCanvas().style.cursor = 'pointer';
        showPopup(e.features[0].properties, e.features[0].geometry.coordinates.slice());
      });
      map.on('mouseleave', 'venue-circle', function () {
        map.getCanvas().style.cursor = '';
        popup.remove();
      });

      // Tapping a cell (not a pin) says what the area reads and how far to trust it.
      map.on('click', 'cell-fill', function (e) {
        if (map.queryRenderedFeatures(e.point, { layers: ['venue-circle'] }).length) return;
        var p = e.features[0].properties;
        var trust = p.demo ? 'DEMO' : (p.solid ? 'confirmed' : 'not confirmed yet');
        popup
          .setLngLat(e.lngLat)
          .setHTML(
            '<div class="popup-name">Area energy ' + p.score + '</div>' +
            '<div style="color:#A89B8C;font-size:11px;margin-top:2px">' +
              p.venues + (p.venues === 1 ? ' venue' : ' venues') + ', ' + trust + '</div>'
          )
          .addTo(map);
        setTimeout(function () { popup.remove(); }, 2600);
      });

      // ── Crew pins ──────────────────────────────────────────────────────
      if (crew.features.length > 0) {
        map.addSource('crew', { type: 'geojson', data: crew });

        // Crew glow
        map.addLayer({
          id: 'crew-glow',
          type: 'circle',
          source: 'crew',
          paint: {
            'circle-radius': 22,
            'circle-color': ['get', 'color'],
            'circle-opacity': 0.2,
            'circle-blur': 0.8,
          },
        });

        // Crew avatar circle
        map.addLayer({
          id: 'crew-ring',
          type: 'circle',
          source: 'crew',
          paint: {
            'circle-radius': 16,
            'circle-color': ['get', 'color'],
            'circle-opacity': 0.95,
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#FFFFFF',
            'circle-stroke-opacity': 0.7,
          },
        });

        // Crew emoji
        map.addLayer({
          id: 'crew-emoji',
          type: 'symbol',
          source: 'crew',
          layout: {
            'text-field': ['get', 'emoji'],
            'text-size': 14,
            'text-anchor': 'center',
            'text-allow-overlap': true,
          },
        });

        // Crew username label
        map.addLayer({
          id: 'crew-label',
          type: 'symbol',
          source: 'crew',
          layout: {
            'text-field': ['get', 'username'],
            'text-size': 10,
            'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Regular'],
            'text-anchor': 'top',
            'text-offset': [0, 1.8],
            'text-optional': true,
          },
          paint: {
            'text-color': '#FFFFFF',
            'text-halo-color': 'rgba(0,0,0,0.85)',
            'text-halo-width': 1.5,
          },
        });
      }

      // ── User location ──────────────────────────────────────────────────
      ${userMarkerJS}
    });
  <\/script>
</body>
</html>`;
}

export default function VibeMap({
  venues,
  userLocation,
  onVenuePress,
  crewPins = [],
  center,
  zoomLevel = 13,
  demoMode = false,
  cells = null,
}: Props) {
  const mapCenter = center ?? userLocation ?? { lat: 6.4316, lng: 3.4223 };
  const webRef = useRef<WebView>(null);
  // The page is built with whatever grid is known at that moment; later grids
  // are pushed into the live map, so a refresh never reloads the page and
  // throws away where the person had panned to.
  const cellsRef = useRef(cells);
  cellsRef.current = cells;

  const html = useMemo(
    () => buildHTML(venues, crewPins, mapCenter, userLocation, zoomLevel, MAPBOX_TOKEN, demoMode, cellsRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [venues, crewPins, userLocation?.lat, userLocation?.lng, zoomLevel, demoMode],
  );

  useEffect(() => {
    webRef.current?.injectJavaScript(
      `window.setCells && window.setCells(${scriptJSON(cells)}); true;`,
    );
  }, [cells]);

  // A room anywhere in the city went Viibe: burst its pin on this map.
  const socket = useVibeStore((s) => s.socket);
  useEffect(() => {
    if (!socket) return;
    const onViibe = (d: { venue_id: string; participant_count: number }) => {
      webRef.current?.injectJavaScript(
        `window.viibeBurst && window.viibeBurst(${scriptJSON(d.venue_id)}, ${Number(d.participant_count) || 0}); true;`,
      );
    };
    socket.on('viibe', onViibe);
    return () => { socket.off('viibe', onViibe); };
  }, [socket]);

  const [mapError, setMapError] = useState<string | null>(null);

  // The heat layer glows from every scored venue. While those scores are demo
  // values, the map must say so, or it looks warmer than the city really is.
  const demoNote = useMemo(() => {
    if (demoMode) return null; // the Demo pill already says so
    const scored = venues.filter((v) => (v.current_vibe_score ?? 0) > 0);
    const demo = scored.filter((v) => !isReal(v)).length;
    if (demo === 0) return null;
    return demo === scored.length
      ? 'Demo heat. No live readings yet.'
      : 'Some heat is demo. Faded pins are demo.';
  }, [venues, demoMode]);

  const handleMessage = (event: any) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'venue_press') {
        const venue = venues.find((v) => v.id === msg.id);
        if (venue) onVenuePress(venue);
      }
      if (msg.type === 'map_error') {
        console.warn(`[VibeMap] ${msg.where}: ${msg.message}`);
        setMapError(`${msg.where}: ${msg.message}`);
      }
    } catch {}
  };

  // A missing key used to render as a silent black rectangle. Say what is wrong
  // instead, so a broken build is diagnosable from the device.
  if (!MAPBOX_TOKEN) {
    return (
      <View style={[styles.container, styles.fallback]}>
        <Text style={styles.fallbackTitle}>Map unavailable</Text>
        <Text style={styles.fallbackBody}>
          This build has no map key (EXPO_PUBLIC_MAPBOX_TOKEN). Venue data still
          works; only the map view is affected.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {mapError ? (
        // A person sees what to do; the technical reason goes to the log.
        <View style={styles.errorOverlay}>
          <Text style={styles.fallbackTitle}>
            {/fetch|net::|internet|network|webview failed|offline|timed out/i.test(mapError)
              ? 'No connection'
              : "The map didn't load"}
          </Text>
          <Text style={styles.fallbackBody}>
            {/fetch|net::|internet|network|webview failed|offline|timed out/i.test(mapError)
              ? 'The map needs the internet. Everything else still works.'
              : 'Something went wrong drawing the map. Try again in a moment.'}
          </Text>
          <TouchableOpacity
            style={styles.retry}
            onPress={() => { setMapError(null); webRef.current?.reload(); }}
            accessibilityRole="button"
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {demoNote && !mapError ? (
        <View style={styles.demoBadge} pointerEvents="none">
          <Text style={styles.demoText}>{demoNote}</Text>
        </View>
      ) : null}
      <WebView
        ref={webRef}
        // baseUrl gives the inline HTML a real https origin. Without it, Android
        // WebView serves the page from a null origin and Mapbox GL JS's tile/style
        // requests to api.mapbox.com are blocked → blank dark map. (iOS is lenient,
        // but we set it on both for parity.)
        source={{ html, baseUrl: 'https://api.mapbox.com/' }}
        style={styles.webview}
        onMessage={handleMessage}
        scrollEnabled={false}
        bounces={false}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={false}
        originWhitelist={['*']}
        mixedContentMode="always"
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onError={(e) => setMapError(e.nativeEvent?.description || 'webview failed')}
        onHttpError={(e) => setMapError(`http ${e.nativeEvent?.statusCode}`)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  webview: { flex: 1, backgroundColor: '#0A0A0F' },
  fallback: { alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#0A0A0F' },
  fallbackTitle: { color: '#F4EFE6', fontSize: 16, fontWeight: '700', marginBottom: 8 },
  fallbackBody: { color: '#A89B8C', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject, zIndex: 10, alignItems: 'center', justifyContent: 'center',
    padding: 28, backgroundColor: 'rgba(10,9,13,0.94)',
  },
  retry: {
    marginTop: 14, paddingHorizontal: 18, height: 38, borderRadius: 999, justifyContent: 'center',
    backgroundColor: '#FF3366',
  },
  retryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  demoBadge: {
    position: 'absolute', top: 8, left: 8, zIndex: 10, maxWidth: '70%',
    backgroundColor: 'rgba(10,10,20,0.88)', borderRadius: 8, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)', paddingVertical: 5, paddingHorizontal: 10,
  },
  demoText: { color: '#D8CFC2', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
});
