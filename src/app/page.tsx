'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { School } from '@/lib/db';
import { optimizeRoute, generateGoogleMapsLink } from '@/lib/tsp';
import Map from '@/components/Map';

export default function Dashboard() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState('all');
  const [selectedSupervisor, setSelectedSupervisor] = useState('all');
  const [selectedZone, setSelectedZone] = useState('all');

  // Selected School (for Map details/pans)
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);

  // Route Planning State
  const [activeSupervisorRoute, setActiveSupervisorRoute] = useState<string>('');
  const [routeStartSchoolId, setRouteStartSchoolId] = useState<number | undefined>(undefined);
  const [sidebarTab, setSidebarTab] = useState<'schools' | 'routes'>('schools');

  // Mobile View Toggle
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');

  // Fetch school data
  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch('/api/schools');
        if (!response.ok) throw new Error('Failed to fetch school data');
        const data = await response.json();
        setSchools(data);
      } catch (err: any) {
        setError(err.message || 'An error occurred while loading data.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Dropdown list generation helper
  const uniqueSupervisors = useMemo(() => {
    const list = schools
      .map(s => s.supervisor)
      .filter((s): s is string => Boolean(s) && s !== 'SIN SUPERVISOR');
    return Array.from(new Set(list)).sort();
  }, [schools]);

  const uniqueZones = useMemo(() => {
    const list = schools
      .map(s => s.zone)
      .filter((z): z is string => Boolean(z));
    return Array.from(new Set(list)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  }, [schools]);

  const uniqueSectors = useMemo(() => {
    const list = schools
      .map(s => s.sector)
      .filter((s): s is string => Boolean(s));
    return Array.from(new Set(list)).sort();
  }, [schools]);

  // Statistics Summary Cards
  const stats = useMemo(() => {
    const total = schools.length;
    const supervisorCount = uniqueSupervisors.length;
    const zoneCount = uniqueZones.length;
    
    // Count per sector
    const sectorCounts: Record<string, number> = {};
    schools.forEach(s => {
      sectorCounts[s.sector] = (sectorCounts[s.sector] || 0) + 1;
    });

    return { total, supervisorCount, zoneCount, sectorCounts };
  }, [schools, uniqueSupervisors, uniqueZones]);

  // Filters logic
  const filteredSchools = useMemo(() => {
    return schools.filter(school => {
      const matchesSearch = 
        school.school_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        school.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        school.colonia.toLowerCase().includes(searchQuery.toLowerCase()) ||
        school.supervisor.toLowerCase().includes(searchQuery.toLowerCase()) ||
        school.director.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesSector = selectedSector === 'all' || school.sector === selectedSector;
      const matchesSupervisor = selectedSupervisor === 'all' || school.supervisor === selectedSupervisor;
      const matchesZone = selectedZone === 'all' || school.zone === selectedZone;

      return matchesSearch && matchesSector && matchesSupervisor && matchesZone;
    });
  }, [schools, searchQuery, selectedSector, selectedSupervisor, selectedZone]);

  // Routing Optimization Logic
  const routingData = useMemo(() => {
    if (!activeSupervisorRoute) return null;
    
    const supervisorSchools = schools.filter(s => s.supervisor === activeSupervisorRoute);
    if (supervisorSchools.length === 0) return null;

    // Run nearest neighbor TSP optimization
    const { orderedSchools, totalDistance } = optimizeRoute(supervisorSchools, routeStartSchoolId);
    const googleMapsUrl = generateGoogleMapsLink(orderedSchools);

    return {
      schools: supervisorSchools,
      orderedSchools,
      totalDistance,
      googleMapsUrl
    };
  }, [schools, activeSupervisorRoute, routeStartSchoolId]);

  // Clear filters helper
  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedSector('all');
    setSelectedSupervisor('all');
    setSelectedZone('all');
  };

  // Sync selected school highlight when supervisor routing starting school changes
  useEffect(() => {
    if (routeStartSchoolId) {
      const found = schools.find(s => s.id === routeStartSchoolId);
      if (found) setSelectedSchool(found);
    }
  }, [routeStartSchoolId, schools]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg-primary)] text-white p-8">
        <div className="w-12 h-12 border-4 border-t-[var(--accent-primary)] border-[rgba(255,255,255,0.1)] rounded-full animate-spin mb-4"></div>
        <h2 className="text-xl font-bold tracking-wider mb-2">Loading School Routes Platform</h2>
        <p className="text-sm text-[var(--text-secondary)]">Assembling logistical layers...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[var(--bg-primary)] text-red-400 p-8">
        <div className="text-4xl mb-4">⚠️</div>
        <h2 className="text-xl font-bold mb-2">Initialization Error</h2>
        <p className="text-sm max-w-md text-center text-[var(--text-secondary)] mb-6">{error}</p>
        <button onClick={() => window.location.reload()} className="px-5 py-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl text-white font-semibold hover:bg-white/5 transition">
          Retry Loading
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      {/* Top Navigation Panel */}
      <header className="w-full bg-[var(--bg-secondary)] border-b border-[var(--border-color)] px-4 py-3 md:px-8 flex flex-col md:flex-row md:items-center justify-between gap-4 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--accent-primary)] to-indigo-600 flex items-center justify-center shadow-md font-bold text-white text-lg">
            📍
          </div>
          <div>
            <h1 className="text-base md:text-lg font-bold tracking-tight text-white leading-tight">School Routes Classification Platform</h1>
            <p className="text-[10px] md:text-xs text-[var(--text-secondary)]">Logistical mapping and route optimization for supervisors</p>
          </div>
        </div>

        {/* Global Statistics Cards */}
        <div className="flex items-center gap-3 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <div className="bg-white/5 border border-white/5 px-3 py-1.5 rounded-xl flex flex-col min-w-[70px] md:min-w-[90px]">
            <span className="text-[9px] text-[var(--text-secondary)] uppercase font-semibold">Schools</span>
            <span className="text-sm md:text-base font-bold text-white leading-none mt-1">{stats.total}</span>
          </div>
          <div className="bg-white/5 border border-white/5 px-3 py-1.5 rounded-xl flex flex-col min-w-[70px] md:min-w-[90px]">
            <span className="text-[9px] text-[var(--text-secondary)] uppercase font-semibold">Supervisors</span>
            <span className="text-sm md:text-base font-bold text-[var(--accent-primary)] leading-none mt-1">{stats.supervisorCount}</span>
          </div>
          <div className="bg-white/5 border border-white/5 px-3 py-1.5 rounded-xl flex flex-col min-w-[70px] md:min-w-[90px]">
            <span className="text-[9px] text-[var(--text-secondary)] uppercase font-semibold">Zones</span>
            <span className="text-sm md:text-base font-bold text-indigo-400 leading-none mt-1">{stats.zoneCount}</span>
          </div>
        </div>
      </header>

      {/* Segment control for mobile (Map view vs List view) */}
      <div className="md:hidden flex w-full p-2 bg-[var(--bg-secondary)] border-b border-[var(--border-color)]">
        <button
          onClick={() => setMobileView('map')}
          className={`flex-1 py-2 text-center text-xs font-semibold rounded-lg transition-all ${
            mobileView === 'map' ? 'bg-[var(--accent-primary)] text-black shadow-md' : 'text-[var(--text-secondary)]'
          }`}
        >
          🌐 Map View
        </button>
        <button
          onClick={() => setMobileView('list')}
          className={`flex-1 py-2 text-center text-xs font-semibold rounded-lg transition-all ${
            mobileView === 'list' ? 'bg-[var(--accent-primary)] text-black shadow-md' : 'text-[var(--text-secondary)]'
          }`}
        >
          📋 Directory & Routes
        </button>
      </div>

      {/* Core Split Dashboard Panel */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar Container */}
        <aside className={`w-full md:w-[380px] lg:w-[420px] flex flex-col border-r border-[var(--border-color)] bg-[var(--bg-secondary)] overflow-hidden flex-shrink-0 ${
          mobileView === 'list' ? 'block' : 'hidden md:flex'
        }`}>
          {/* Tabs header */}
          <div className="flex border-b border-[var(--border-color)] p-2">
            <button
              onClick={() => setSidebarTab('schools')}
              className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-all ${
                sidebarTab === 'schools' ? 'bg-white/5 text-white' : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              🏫 Schools Directory
            </button>
            <button
              onClick={() => setSidebarTab('routes')}
              className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-all ${
                sidebarTab === 'routes' ? 'bg-white/5 text-white shadow-sm' : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              ⚡ Supervisor Routes
            </button>
          </div>

          {/* TAB 1: Schools Directory */}
          {sidebarTab === 'schools' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4">
              {/* Search Box */}
              <div className="relative mb-3.5">
                <input
                  type="text"
                  placeholder="Search by school, address, supervisor..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full glass-input pr-10 text-xs"
                />
                <span className="absolute right-3 top-3.5 text-xs text-[var(--text-muted)]">🔍</span>
              </div>

              {/* Filters grid */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="flex flex-col">
                  <label className="text-[9px] text-[var(--text-secondary)] font-bold mb-1 uppercase tracking-wide">Sector</label>
                  <select
                    value={selectedSector}
                    onChange={(e) => setSelectedSector(e.target.value)}
                    className="glass-input text-[11px] p-2 py-1.5"
                  >
                    <option value="all">All Sectors</option>
                    {uniqueSectors.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="text-[9px] text-[var(--text-secondary)] font-bold mb-1 uppercase tracking-wide">Zone</label>
                  <select
                    value={selectedZone}
                    onChange={(e) => setSelectedZone(e.target.value)}
                    className="glass-input text-[11px] p-2 py-1.5"
                  >
                    <option value="all">All Zones</option>
                    {uniqueZones.map(z => (
                      <option key={z} value={z}>Zona {z}</option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 flex flex-col">
                  <label className="text-[9px] text-[var(--text-secondary)] font-bold mb-1 uppercase tracking-wide">Supervisor</label>
                  <select
                    value={selectedSupervisor}
                    onChange={(e) => setSelectedSupervisor(e.target.value)}
                    className="glass-input text-[11px] p-2 py-1.5 w-full"
                  >
                    <option value="all">All Supervisors</option>
                    {uniqueSupervisors.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Clear Filters helper */}
              {(searchQuery || selectedSector !== 'all' || selectedSupervisor !== 'all' || selectedZone !== 'all') && (
                <button
                  onClick={handleClearFilters}
                  className="mb-4 py-1 text-center text-[10px] text-[var(--accent-primary)] border border-[rgba(6,182,212,0.2)] rounded-lg bg-[var(--accent-glow)] hover:bg-[var(--accent-primary)] hover:text-black transition"
                >
                  ✕ Clear Active Filters
                </button>
              )}

              {/* Schools List Header */}
              <div className="flex justify-between items-center mb-2.5 text-[11px] text-[var(--text-secondary)] font-semibold border-b border-[var(--border-color)] pb-1.5">
                <span>Schools List</span>
                <span>{filteredSchools.length} items</span>
              </div>

              {/* Scrollable list */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {filteredSchools.length === 0 ? (
                  <div className="py-12 text-center text-[var(--text-muted)] text-xs">
                    No schools match your active filters.
                  </div>
                ) : (
                  filteredSchools.map(school => {
                    const isSelected = selectedSchool && selectedSchool.id === school.id;
                    const badgeClass = `sector-badge ${
                      school.sector.toLowerCase().includes('uno') || school.sector.toLowerCase().includes('1') ? 'sector-1' :
                      school.sector.toLowerCase().includes('dos') || school.sector.toLowerCase().includes('2') ? 'sector-2' :
                      school.sector.toLowerCase().includes('tres') || school.sector.toLowerCase().includes('3') ? 'sector-3' :
                      'sector-4'
                    }`;

                    return (
                      <div
                        key={school.id}
                        onClick={() => {
                          setSelectedSchool(school);
                          // Switch to map view on mobile if selecting a school
                          if (window.innerWidth < 768) {
                            setMobileView('map');
                          }
                        }}
                        className={`p-3 rounded-xl cursor-pointer transition border ${
                          isSelected
                            ? 'bg-white/5 border-[var(--accent-primary)] shadow-glow'
                            : 'bg-white/[0.01] border-white/5 hover:border-white/10 hover:bg-white/[0.02]'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2 mb-1.5">
                          <h3 className="font-semibold text-xs text-white line-clamp-1 leading-tight">{school.school_name}</h3>
                          <span className={badgeClass}>{school.sector.replace('sector ', 'S')}</span>
                        </div>
                        <p className="text-[10px] text-[var(--text-secondary)] line-clamp-1 mb-1">{school.address}</p>
                        <div className="flex justify-between items-center text-[9px] text-[var(--text-muted)] mt-1.5 border-t border-white/[0.03] pt-1">
                          <span>Zone {school.zone} | {school.turno}</span>
                          <span className="text-[var(--text-secondary)] font-medium truncate max-w-[150px]">{school.supervisor}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Supervisor Routing */}
          {sidebarTab === 'routes' && (
            <div className="flex-1 flex flex-col overflow-hidden p-4">
              {/* Supervisor Selector */}
              <div className="flex flex-col mb-4">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold mb-1.5 uppercase tracking-wide">
                  Select Supervisor to Optimize Route:
                </label>
                <select
                  value={activeSupervisorRoute}
                  onChange={(e) => {
                    setActiveSupervisorRoute(e.target.value);
                    setRouteStartSchoolId(undefined); // Reset start school
                  }}
                  className="glass-input text-xs w-full py-2.5"
                >
                  <option value="">-- Choose Supervisor --</option>
                  {uniqueSupervisors.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Optimized Routing UI */}
              {routingData ? (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Stats & Controls */}
                  <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl mb-4">
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-[10px] uppercase font-bold text-[var(--text-secondary)]">Route Summary</span>
                      <span className="text-[10px] font-bold text-[var(--accent-primary)] uppercase bg-[var(--accent-glow)] px-2 py-0.5 rounded">
                        TSP Optimized
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-center border-b border-white/5 pb-2.5 mb-2.5">
                      <div>
                        <div className="text-[9px] text-[var(--text-muted)] uppercase">Total Stops</div>
                        <div className="text-base font-bold text-white mt-0.5">{routingData.schools.length} schools</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[var(--text-muted)] uppercase">Est. Tour Length</div>
                        <div className="text-base font-bold text-emerald-400 mt-0.5">
                          {routingData.totalDistance.toFixed(2)} km
                        </div>
                      </div>
                    </div>

                    {/* Start school selector */}
                    <div className="flex flex-col mt-2">
                      <label className="text-[9px] text-[var(--text-secondary)] font-bold mb-1 uppercase">
                        Starting School:
                      </label>
                      <select
                        value={routeStartSchoolId || ''}
                        onChange={(e) => setRouteStartSchoolId(Number(e.target.value) || undefined)}
                        className="glass-input text-[11px] p-1.5 py-1"
                      >
                        {routingData.schools.map(s => (
                          <option key={s.id} value={s.id}>{s.school_name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Open in Google Maps Primary Button */}
                  <a
                    href={routingData.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 mb-4 text-center text-xs font-bold text-black bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] rounded-xl transition shadow-md flex items-center justify-center gap-1.5"
                  >
                    🗺️ Open Optimized Route in Google Maps
                  </a>

                  {/* Route Sequence Checklist */}
                  <div className="flex justify-between items-center text-[10px] text-[var(--text-secondary)] font-bold border-b border-[var(--border-color)] pb-1.5 mb-2">
                    <span>VISITING SEQUENCE</span>
                    <span>1st → Last</span>
                  </div>

                  {/* Scrollable ordered list */}
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {routingData.orderedSchools.map((school, index) => {
                      const isSelected = selectedSchool && selectedSchool.id === school.id;
                      const badgeClass = `sector-badge ${
                        school.sector.toLowerCase().includes('uno') || school.sector.toLowerCase().includes('1') ? 'sector-1' :
                        school.sector.toLowerCase().includes('dos') || school.sector.toLowerCase().includes('2') ? 'sector-2' :
                        school.sector.toLowerCase().includes('tres') || school.sector.toLowerCase().includes('3') ? 'sector-3' :
                        'sector-4'
                      }`;

                      return (
                        <div
                          key={school.id}
                          onClick={() => setSelectedSchool(school)}
                          className={`p-2.5 rounded-xl cursor-pointer transition border flex gap-3 items-center ${
                            isSelected
                              ? 'bg-white/5 border-[var(--accent-primary)] shadow-glow'
                              : 'bg-white/[0.01] border-white/5 hover:border-white/10'
                          }`}
                        >
                          {/* Order bubble */}
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                            index === 0 ? 'bg-[var(--accent-primary)] text-black' :
                            index === routingData.orderedSchools.length - 1 ? 'bg-indigo-600 text-white' :
                            'bg-white/5 text-[var(--text-secondary)]'
                          }`}>
                            {index + 1}
                          </div>

                          {/* School Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center gap-2 mb-0.5">
                              <h4 className="font-semibold text-xs text-white truncate">{school.school_name}</h4>
                              <span className={`${badgeClass} text-[8px] px-1 py-0`}>{school.sector.replace('sector ', 'S')}</span>
                            </div>
                            <p className="text-[10px] text-[var(--text-muted)] truncate">{school.address}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center border border-dashed border-white/5 rounded-2xl text-[var(--text-muted)] text-xs">
                  <span className="text-3xl mb-3">📍</span>
                  Select a supervisor from the dropdown list above to compute and visualize their optimal route path coordinates.
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Map View Container */}
        <main className={`flex-1 h-full p-4 md:p-6 overflow-hidden flex flex-col ${
          mobileView === 'map' ? 'block' : 'hidden md:block'
        }`}>
          {/* Interactive Map Component */}
          <div className="flex-1 relative w-full h-full">
            <Map
              schools={filteredSchools}
              selectedSchool={selectedSchool}
              onSelectSchool={setSelectedSchool}
              routePath={routingData ? routingData.orderedSchools : null}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
