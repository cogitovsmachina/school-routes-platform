'use client';

import React, { useEffect, useRef, useState } from 'react';
import { School } from '@/lib/db';

interface MapProps {
  schools: School[];
  selectedSchool: School | null;
  onSelectSchool: (school: School | null) => void;
  routePath: School[] | null;
}

export default function Map({ schools, selectedSchool, onSelectSchool, routePath }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [googleLoaded, setGoogleLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  // Load Google Maps Script
  useEffect(() => {
    if (!apiKey) {
      console.log('No NEXT_PUBLIC_GOOGLE_MAPS_API_KEY found. Falling back to interactive SVG Map.');
      setLoadError(true);
      return;
    }

    if (window.google && window.google.maps) {
      setGoogleLoaded(true);
      return;
    }

    // Check if script is already injected
    const existingScript = document.getElementById('google-maps-script');
    if (existingScript) return;

    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry`;
    script.async = true;
    script.defer = true;
    script.onload = () => setGoogleLoaded(true);
    script.onerror = () => {
      console.error('Google Maps SDK failed to load.');
      setLoadError(true);
    };
    document.head.appendChild(script);
  }, [apiKey]);

  // Sector colors map
  const getSectorColor = (sector: string) => {
    const s = sector.toLowerCase();
    if (s.includes('uno') || s.includes('1')) return '#3b82f6'; // Blue
    if (s.includes('dos') || s.includes('2')) return '#10b981'; // Emerald
    if (s.includes('tres') || s.includes('3')) return '#8b5cf6'; // Purple
    if (s.includes('cuatro') || s.includes('4')) return '#f97316'; // Orange
    return '#6b7280'; // Gray
  };

  // Initialize Map
  useEffect(() => {
    if (!googleLoaded || !mapRef.current) return;

    // Dark Map Style JSON
    const darkMapStyle = [
      { elementType: "geometry", stylers: [{ color: "#0d1222" }] },
      { elementType: "labels.text.stroke", stylers: [{ color: "#0d1222" }] },
      { elementType: "labels.text.fill", stylers: [{ color: "#6b7280" }] },
      {
        featureType: "administrative.locality",
        elementType: "labels.text.fill",
        stylers: [{ color: "#9ca3af" }],
      },
      {
        featureType: "poi",
        elementType: "labels.text.fill",
        stylers: [{ color: "#4b5563" }],
      },
      {
        featureType: "poi.park",
        elementType: "geometry",
        stylers: [{ color: "#111c30" }],
      },
      {
        featureType: "poi.park",
        elementType: "labels.text.fill",
        stylers: [{ color: "#374151" }],
      },
      {
        featureType: "road",
        elementType: "geometry",
        stylers: [{ color: "#1e293b" }],
      },
      {
        featureType: "road",
        elementType: "geometry.stroke",
        stylers: [{ color: "#111827" }],
      },
      {
        featureType: "road",
        elementType: "labels.text.fill",
        stylers: [{ color: "#6b7280" }],
      },
      {
        featureType: "road.highway",
        elementType: "geometry",
        stylers: [{ color: "#334155" }],
      },
      {
        featureType: "road.highway",
        elementType: "geometry.stroke",
        stylers: [{ color: "#0f172a" }],
      },
      {
        featureType: "water",
        elementType: "geometry",
        stylers: [{ color: "#070c18" }],
      },
    ];

    const map = new google.maps.Map(mapRef.current, {
      center: { lat: 19.488, lng: -99.115 }, // Center of Lindavista / GAM area
      zoom: 13,
      styles: darkMapStyle,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
    });

    mapInstanceRef.current = map;
    infoWindowRef.current = new google.maps.InfoWindow();

    // Close selected school if map background is clicked
    map.addListener('click', () => {
      onSelectSchool(null);
      if (infoWindowRef.current) infoWindowRef.current.close();
    });
  }, [googleLoaded]);

  // Update Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!googleLoaded || !map) return;

    // Clear existing markers
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    const bounds = new google.maps.LatLngBounds();

    schools.forEach(school => {
      const color = getSectorColor(school.sector);
      
      // Custom SVG Marker Icon
      const markerIcon = {
        path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
        fillColor: color,
        fillOpacity: 0.9,
        strokeColor: '#ffffff',
        strokeWeight: 1.5,
        scale: 1.3,
        anchor: new google.maps.Point(12, 22),
      };

      const marker = new google.maps.Marker({
        position: { lat: school.lat, lng: school.lon },
        map: map,
        title: school.school_name,
        icon: markerIcon,
        animation: google.maps.Animation.DROP,
      });

      marker.addListener('click', () => {
        onSelectSchool(school);
        showInfoWindow(school, marker);
      });

      markersRef.current.push(marker);
      bounds.extend({ lat: school.lat, lng: school.lon });
    });

    // Fit map bounds to show all markers if there are any
    if (schools.length > 0) {
      map.fitBounds(bounds);
      // Don't zoom in too close if only 1 school
      if (schools.length === 1) {
        map.setZoom(15);
      }
    }
  }, [schools, googleLoaded]);

  // Handle selected school changes (pan to & open info window)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!googleLoaded || !map || !selectedSchool) return;

    // Find matching marker
    const index = schools.findIndex(s => s.id === selectedSchool.id);
    if (index !== -1 && markersRef.current[index]) {
      const marker = markersRef.current[index];
      map.panTo({ lat: selectedSchool.lat, lng: selectedSchool.lon });
      map.setZoom(15);
      showInfoWindow(selectedSchool, marker);
    }
  }, [selectedSchool, googleLoaded]);

  // Update Route Polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!googleLoaded || !map) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (routePath && routePath.length > 1) {
      const pathCoordinates = routePath.map(s => ({ lat: s.lat, lng: s.lon }));

      const polyline = new google.maps.Polyline({
        path: pathCoordinates,
        geodesic: true,
        strokeColor: '#06b6d4', // Cyan
        strokeOpacity: 0.8,
        strokeWeight: 4,
        map: map,
      });

      polylineRef.current = polyline;

      // Fit bounds to the route
      const bounds = new google.maps.LatLngBounds();
      pathCoordinates.forEach(coord => bounds.extend(coord));
      map.fitBounds(bounds);
    }
  }, [routePath, googleLoaded]);

  const showInfoWindow = (school: School, marker: google.maps.Marker) => {
    const iw = infoWindowRef.current;
    if (!iw || !mapInstanceRef.current) return;

    const sectorBadgeClass = `sector-badge ${
      school.sector.toLowerCase().includes('uno') || school.sector.toLowerCase().includes('1') ? 'sector-1' :
      school.sector.toLowerCase().includes('dos') || school.sector.toLowerCase().includes('2') ? 'sector-2' :
      school.sector.toLowerCase().includes('tres') || school.sector.toLowerCase().includes('3') ? 'sector-3' :
      'sector-4'
    }`;

    // Custom HTML structure for info window
    const contentString = `
      <div style="font-family: inherit; color: var(--text-primary);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 8px;">
          <h4 style="margin: 0; font-size: 14px; font-weight: 600; line-height: 1.3;">${school.school_name}</h4>
          <span class="${sectorBadgeClass}" style="flex-shrink: 0; font-size: 10px;">${school.sector}</span>
        </div>
        <p style="margin: 0 0 6px 0; font-size: 11px; color: var(--text-secondary); line-height: 1.4;">
          <strong>Address:</strong> ${school.address}, Col. ${school.colonia}, CP ${school.cp}
        </p>
        <p style="margin: 0 0 6px 0; font-size: 11px; color: var(--text-secondary);">
          <strong>Zone / Shift:</strong> Zona ${school.zone} | ${school.turno}
        </p>
        <p style="margin: 0 0 6px 0; font-size: 11px; color: var(--text-secondary);">
          <strong>Director:</strong> ${school.director}
        </p>
        <div style="border-top: 1px solid var(--border-color); padding-top: 6px; margin-top: 8px;">
          <p style="margin: 0 0 4px 0; font-size: 11px; color: var(--text-secondary);">
            <strong>Supervisor:</strong> ${school.supervisor}
          </p>
          <div style="display: flex; gap: 12px; margin-top: 4px;">
            ${school.phone ? `<a href="tel:${school.phone}" style="color: var(--accent-primary); text-decoration: none; font-size: 11px; font-weight: 500;">📞 Call (${school.phone})</a>` : ''}
            ${school.email ? `<a href="mailto:${school.email}" style="color: var(--accent-primary); text-decoration: none; font-size: 11px; font-weight: 500;">✉️ Email</a>` : ''}
          </div>
        </div>
      </div>
    `;

    iw.setContent(contentString);
    iw.open(mapInstanceRef.current, marker);
  };

  // If there's an error loading Google Maps (or API key not set), render the Interactive SVG Plot
  if (loadError) {
    return <InteractiveSvgMap schools={schools} selectedSchool={selectedSchool} onSelectSchool={onSelectSchool} routePath={routePath} />;
  }

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-2xl overflow-hidden border border-[var(--border-color)] shadow-lg bg-[var(--bg-secondary)]">
      {!googleLoaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
          <div className="w-10 h-10 border-4 border-t-[var(--accent-primary)] border-[rgba(255,255,255,0.1)] rounded-full animate-spin mb-4"></div>
          <p className="text-sm font-medium">Loading Google Maps...</p>
        </div>
      )}
      <div ref={mapRef} className="w-full h-full" style={{ minHeight: '100%', height: '100%' }} />
    </div>
  );
}

/**
 * Interactive SVG Map component as a beautiful offline fallback
 */
function InteractiveSvgMap({ schools, selectedSchool, onSelectSchool, routePath }: MapProps) {
  // Find bounding box to scale SVG coordinates
  let minLat = 19.44, maxLat = 19.52, minLon = -99.16, maxLon = -99.06;

  if (schools.length > 0) {
    const lats = schools.map(s => s.lat);
    const lons = schools.map(s => s.lon);
    minLat = Math.min(...lats) - 0.005;
    maxLat = Math.max(...lats) + 0.005;
    minLon = Math.min(...lons) - 0.005;
    maxLon = Math.max(...lons) + 0.005;
  }

  // Convert coords to percentage coordinates on 1000x1000 viewport
  const getSvgCoords = (lat: number, lon: number) => {
    // Latitude is Y (inverted since SVG Y goes down)
    const y = 1000 - ((lat - minLat) / (maxLat - minLat)) * 1000;
    // Longitude is X
    const x = ((lon - minLon) / (maxLon - minLon)) * 1000;
    return { x, y };
  };

  const getSectorColor = (sector: string) => {
    const s = sector.toLowerCase();
    if (s.includes('uno') || s.includes('1')) return '#3b82f6';
    if (s.includes('dos') || s.includes('2')) return '#10b981';
    if (s.includes('tres') || s.includes('3')) return '#8b5cf6';
    if (s.includes('cuatro') || s.includes('4')) return '#f97316';
    return '#6b7280';
  };

  return (
    <div className="relative w-full h-full min-h-[450px] rounded-2xl border border-[var(--border-color)] bg-[#090d1a] shadow-lg flex flex-col p-4 overflow-hidden">
      {/* Fallback Banner Alert */}
      <div className="z-10 bg-yellow-950/40 border border-yellow-800/30 text-yellow-300 px-4 py-2.5 rounded-xl text-xs flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <span>⚠️</span>
          <span><strong>Running in local visualization mode:</strong> Configure Google Maps API Key to load Google Maps.</span>
        </div>
      </div>

      <div className="flex-1 relative w-full rounded-xl bg-[#060912] border border-[rgba(255,255,255,0.03)] overflow-hidden">
        {/* SVG Drawing Area */}
        <svg viewBox="0 0 1000 1000" className="w-full h-full opacity-90 select-none">
          {/* Grid lines */}
          {Array.from({ length: 9 }).map((_, i) => {
            const pos = (i + 1) * 100;
            return (
              <React.Fragment key={i}>
                <line x1={pos} y1={0} x2={pos} y2={1000} stroke="rgba(255,255,255,0.015)" strokeWidth="1" />
                <line x1={0} y1={pos} x2={1000} y2={pos} stroke="rgba(255,255,255,0.015)" strokeWidth="1" />
              </React.Fragment>
            );
          })}

          {/* Route path connector */}
          {routePath && routePath.length > 1 && (
            <path
              d={routePath
                .map((s, idx) => {
                  const { x, y } = getSvgCoords(s.lat, s.lon);
                  return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                })
                .join(' ')}
              fill="none"
              stroke="#06b6d4"
              strokeWidth="6"
              strokeDasharray="8,8"
              strokeLinecap="round"
              className="pulse-glow"
            />
          )}

          {/* Route direction arrows on SVG */}
          {routePath && routePath.length > 1 && routePath.map((s, idx) => {
            if (idx === routePath.length - 1) return null;
            const p1 = getSvgCoords(s.lat, s.lon);
            const p2 = getSvgCoords(routePath[idx + 1].lat, routePath[idx + 1].lon);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180 / Math.PI;

            return (
              <g key={`arrow-${idx}`} transform={`translate(${midX}, ${midY}) rotate(${angle})`}>
                <polygon points="-8,-6 8,0 -8,6" fill="#06b6d4" opacity="0.9" />
              </g>
            );
          })}

          {/* School markers */}
          {schools.map(s => {
            const { x, y } = getSvgCoords(s.lat, s.lon);
            const isSelected = selectedSchool && selectedSchool.id === s.id;
            const color = getSectorColor(s.sector);

            return (
              <g 
                key={s.id} 
                transform={`translate(${x}, ${y})`}
                onClick={() => onSelectSchool(s)}
                className="cursor-pointer"
              >
                {/* Outer pulsing ring for selected marker */}
                {isSelected && (
                  <circle r="22" fill="none" stroke={color} strokeWidth="3" opacity="0.6">
                    <animate attributeName="r" values="10;25;10" dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.8;0.2;0.8" dur="2s" repeatCount="indefinite" />
                  </circle>
                )}
                
                {/* Marker shadow glow */}
                <circle r="12" fill={color} opacity={isSelected ? 0.3 : 0.15} filter="blur(4px)" />
                
                {/* Core dot */}
                <circle 
                  r={isSelected ? 10 : 8} 
                  fill={color} 
                  stroke="#ffffff" 
                  strokeWidth={isSelected ? 2 : 1}
                  style={{ transition: 'all 0.2s' }}
                />
              </g>
            );
          })}
        </svg>

        {/* Selected School Info Overlay inside the fallback map */}
        {selectedSchool && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 glass-panel p-4 z-20 transition-all border border-[rgba(255,255,255,0.12)]">
            <div className="flex justify-between items-start mb-2 gap-2">
              <h4 className="font-semibold text-sm line-clamp-1">{selectedSchool.school_name}</h4>
              <button 
                onClick={() => onSelectSchool(null)}
                className="text-xs text-[var(--text-secondary)] hover:text-white bg-white/5 w-5 h-5 rounded-full flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            
            <span className={`sector-badge mb-2.5 ${
              selectedSchool.sector.toLowerCase().includes('uno') || selectedSchool.sector.toLowerCase().includes('1') ? 'sector-1' :
              selectedSchool.sector.toLowerCase().includes('dos') || selectedSchool.sector.toLowerCase().includes('2') ? 'sector-2' :
              selectedSchool.sector.toLowerCase().includes('tres') || selectedSchool.sector.toLowerCase().includes('3') ? 'sector-3' :
              'sector-4'
            }`}>
              {selectedSchool.sector}
            </span>

            <div className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
              <p><strong>Address:</strong> {selectedSchool.address}, Col. {selectedSchool.colonia}, CP {selectedSchool.cp}</p>
              <p><strong>Zone / Shift:</strong> Zona {selectedSchool.zone} | {selectedSchool.turno}</p>
              <p><strong>Director:</strong> {selectedSchool.director}</p>
              <p className="border-t border-white/5 pt-1.5 mt-1.5"><strong>Supervisor:</strong> {selectedSchool.supervisor}</p>
            </div>

            <div className="flex gap-4 mt-3 border-t border-white/5 pt-2 text-xs">
              {selectedSchool.phone && (
                <a href={`tel:${selectedSchool.phone}`} className="text-[var(--accent-primary)] font-semibold hover:underline">
                  📞 Call
                </a>
              )}
              {selectedSchool.email && (
                <a href={`mailto:${selectedSchool.email}`} className="text-[var(--accent-primary)] font-semibold hover:underline">
                  ✉️ Email
                </a>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Map Legend */}
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3 px-1 text-[11px] text-[var(--text-secondary)] border-t border-white/5 pt-2.5 justify-center">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" />
          <span>Sector 1</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
          <span>Sector 2</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6]" />
          <span>Sector 3</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f97316]" />
          <span>Sector 4</span>
        </div>
        {routePath && (
          <div className="flex items-center gap-1.5">
            <span className="w-5 border-t-2 border-dashed border-[#06b6d4]" />
            <span>Optimal Route Path</span>
          </div>
        )}
      </div>
    </div>
  );
}
