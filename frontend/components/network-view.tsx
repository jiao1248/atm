"use client";

import { useEffect, useRef, useState } from "react";
import Map, {
  Layer,
  NavigationControl,
  Popup,
  Source,
  type LayerProps,
  type MapLayerMouseEvent,
  type MapRef,
  type ViewState,
} from "react-map-gl/maplibre";
import maplibregl, {
  type GeoJSONSource,
  type MapGeoJSONFeature,
  type StyleSpecification,
} from "maplibre-gl";

import { AssignmentRecord, FacilityPoint } from "@/lib/types";

type NetworkViewProps = {
  facilities: FacilityPoint[];
  assignments: AssignmentRecord[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
};

type HoverDetails =
  | {
      type: "node";
      label: string;
      detail: string;
      lon: number;
      lat: number;
    }
  | {
      type: "assignment";
      label: string;
      detail: string;
      lon: number;
      lat: number;
    }
  | {
      type: "cluster";
      label: string;
      detail: string;
      lon: number;
      lat: number;
    };

const singaporeView: ViewState = {
  longitude: 103.851959,
  latitude: 1.29027,
  zoom: 10.8,
  pitch: 28,
  bearing: -8,
  padding: { top: 40, right: 40, bottom: 40, left: 40 },
};

const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
    },
  ],
};

const assignmentLayer: LayerProps = {
  id: "assignment-lines",
  type: "line",
  paint: {
    "line-color": ["match", ["get", "target_kind"], "atm", "#6c7cff", "#ff914d"],
    "line-width": 2.2,
    "line-opacity": 0.38,
  },
};

const selectedAssignmentLayer: LayerProps = {
  id: "selected-assignment-lines",
  type: "line",
  paint: {
    "line-color": ["match", ["get", "target_kind"], "atm", "#8da0ff", "#ffc28a"],
    "line-width": 4.6,
    "line-opacity": 0.9,
  },
};

const stationClusterLayer: LayerProps = {
  id: "station-clusters",
  type: "circle",
  filter: ["has", "point_count"],
  paint: {
    "circle-radius": 18,
    "circle-color": "#f4e8b2",
    "circle-opacity": 0.8,
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.8,
  },
};

const stationClusterCountLayer: LayerProps = {
  id: "station-cluster-count",
  type: "symbol",
  filter: ["has", "point_count"],
  layout: {
    "text-field": ["get", "point_count_abbreviated"],
    "text-font": ["Open Sans Bold"],
    "text-size": 12,
  },
  paint: {
    "text-color": "#07111f",
  },
};

const stationPointLayer: LayerProps = {
  id: "station-points",
  type: "circle",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "circle-radius": 6,
    "circle-color": "#f4e8b2",
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.5,
  },
};

const stationLabelLayer: LayerProps = {
  id: "station-labels",
  type: "symbol",
  filter: ["!", ["has", "point_count"]],
  minzoom: 12.5,
  layout: {
    "text-field": ["get", "label"],
    "text-size": 11,
    "text-offset": [0, 1.25],
    "text-anchor": "top",
  },
  paint: {
    "text-color": "#f4f7fb",
    "text-halo-color": "#07111f",
    "text-halo-width": 1.1,
  },
};

const atmClusterLayer: LayerProps = {
  id: "atm-clusters",
  type: "circle",
  filter: ["has", "point_count"],
  paint: {
    "circle-radius": 19,
    "circle-color": "#2d6cdf",
    "circle-opacity": 0.78,
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.8,
  },
};

const atmClusterCountLayer: LayerProps = {
  id: "atm-cluster-count",
  type: "symbol",
  filter: ["has", "point_count"],
  layout: {
    "text-field": ["get", "point_count_abbreviated"],
    "text-font": ["Open Sans Bold"],
    "text-size": 12,
  },
  paint: {
    "text-color": "#ffffff",
  },
};

const atmPointLayer: LayerProps = {
  id: "atm-points",
  type: "circle",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "circle-radius": 7,
    "circle-color": ["case", ["==", ["get", "status"], "active"], "#2d6cdf", "#7d8ca6"],
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.4,
  },
};

const atmLabelLayer: LayerProps = {
  id: "atm-labels",
  type: "symbol",
  filter: ["!", ["has", "point_count"]],
  minzoom: 13.5,
  layout: {
    "text-field": ["get", "label"],
    "text-size": 10,
    "text-offset": [0, 1.25],
    "text-anchor": "top",
  },
  paint: {
    "text-color": "#f4f7fb",
    "text-halo-color": "#07111f",
    "text-halo-width": 1.1,
  },
};

const supermarketClusterLayer: LayerProps = {
  id: "supermarket-clusters",
  type: "circle",
  filter: ["has", "point_count"],
  paint: {
    "circle-radius": 19,
    "circle-color": "#1d9b5f",
    "circle-opacity": 0.78,
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.8,
  },
};

const supermarketClusterCountLayer: LayerProps = {
  id: "supermarket-cluster-count",
  type: "symbol",
  filter: ["has", "point_count"],
  layout: {
    "text-field": ["get", "point_count_abbreviated"],
    "text-font": ["Open Sans Bold"],
    "text-size": 12,
  },
  paint: {
    "text-color": "#ffffff",
  },
};

const supermarketPointLayer: LayerProps = {
  id: "supermarket-points",
  type: "circle",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "circle-radius": 7,
    "circle-color": ["case", ["==", ["get", "status"], "active"], "#1d9b5f", "#90d4af"],
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 1.4,
  },
};

const supermarketLabelLayer: LayerProps = {
  id: "supermarket-labels",
  type: "symbol",
  filter: ["!", ["has", "point_count"]],
  minzoom: 12.5,
  layout: {
    "text-field": ["get", "label"],
    "text-size": 10,
    "text-offset": [0, 1.25],
    "text-anchor": "top",
  },
  paint: {
    "text-color": "#f4f7fb",
    "text-halo-color": "#07111f",
    "text-halo-width": 1.1,
  },
};

const selectedNodeLayer: LayerProps = {
  id: "selected-node",
  type: "circle",
  paint: {
    "circle-radius": 12,
    "circle-color": "rgba(255,255,255,0.1)",
    "circle-stroke-color": "#ffffff",
    "circle-stroke-width": 2.2,
  },
};

const clusterLayerIds = new Set([
  "station-clusters",
  "atm-clusters",
  "supermarket-clusters",
]);

function sourceLabel(sourceId: string | undefined): string {
  if (sourceId === "stations") {
    return "MRT station cluster";
  }
  if (sourceId === "atms") {
    return "ATM cluster";
  }
  return "Partner cluster";
}

export function NetworkView({
  facilities,
  assignments,
  selectedNodeId,
  onSelectNode,
}: NetworkViewProps) {
  const [showAssignments, setShowAssignments] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [showAtms, setShowAtms] = useState(true);
  const [showSupermarkets, setShowSupermarkets] = useState(true);
  const [hoverDetails, setHoverDetails] = useState<HoverDetails | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const mapRef = useRef<MapRef | null>(null);

  const visibleFacilities = facilities.filter((facility) => {
    if (facility.kind === "station") {
      return showStations;
    }
    if (facility.kind === "atm") {
      return showAtms;
    }
    return showSupermarkets;
  });

  const visibleAssignments = assignments.filter((assignment) => {
    if (!showAssignments || !showStations) {
      return false;
    }
    if (assignment.target_kind === "atm" && !showAtms) {
      return false;
    }
    if (assignment.target_kind === "supermarket" && !showSupermarkets) {
      return false;
    }
    return true;
  });

  const searchableFacilities = facilities.filter((facility) => {
    if (facility.kind === "station") {
      return true;
    }
    if (facility.kind === "atm") {
      return true;
    }
    return true;
  });

  const searchResults = searchQuery.trim()
    ? searchableFacilities
        .filter((facility) => {
          const normalized = searchQuery.trim().toLowerCase();
          return (
            facility.label.toLowerCase().includes(normalized) ||
            facility.id.toLowerCase().includes(normalized) ||
            facility.kind.toLowerCase().includes(normalized)
          );
        })
        .slice(0, 8)
    : [];

  const stationFeatures = visibleFacilities
    .filter((facility) => facility.kind === "station")
    .map((facility) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [facility.lon, facility.lat],
      },
      properties: {
        id: facility.id,
        label: facility.label,
        kind: facility.kind,
        status: facility.status,
      },
    }));

  const atmFeatures = visibleFacilities
    .filter((facility) => facility.kind === "atm")
    .map((facility) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [facility.lon, facility.lat],
      },
      properties: {
        id: facility.id,
        label: facility.label,
        kind: facility.kind,
        status: facility.status,
      },
    }));

  const supermarketFeatures = visibleFacilities
    .filter((facility) => facility.kind === "supermarket")
    .map((facility) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [facility.lon, facility.lat],
      },
      properties: {
        id: facility.id,
        label: facility.label,
        kind: facility.kind,
        status: facility.status,
      },
    }));

  const assignmentFeatures = visibleAssignments.map((assignment) => ({
    type: "Feature" as const,
    geometry: {
      type: "LineString" as const,
      coordinates: [
        [assignment.station_lon, assignment.station_lat],
        [assignment.target_lon, assignment.target_lat],
      ],
    },
    properties: {
      station_id: assignment.station_id,
      station_label: assignment.station_label,
      target_id: assignment.target_id,
      target_label: assignment.target_label,
      target_kind: assignment.target_kind,
      distance_m: assignment.distance_m,
      weighted_penalty: assignment.weighted_penalty,
    },
  }));

  const selectedAssignmentFeatures = visibleAssignments
    .filter(
      (assignment) =>
        selectedNodeId &&
        (assignment.station_id === selectedNodeId || assignment.target_id === selectedNodeId),
    )
    .map((assignment) => ({
      type: "Feature" as const,
      geometry: {
        type: "LineString" as const,
        coordinates: [
          [assignment.station_lon, assignment.station_lat],
          [assignment.target_lon, assignment.target_lat],
        ],
      },
      properties: {
        station_id: assignment.station_id,
        target_id: assignment.target_id,
        target_kind: assignment.target_kind,
      },
    }));

  const selectedNodeFeatures = visibleFacilities
    .filter((facility) => facility.id === selectedNodeId)
    .map((facility) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [facility.lon, facility.lat],
      },
      properties: { id: facility.id },
    }));

  useEffect(() => {
    if (!selectedNodeId) {
      return;
    }
    const selected = facilities.find((facility) => facility.id === selectedNodeId);
    if (!selected || !mapRef.current) {
      return;
    }
    mapRef.current.flyTo({
      center: [selected.lon, selected.lat],
      zoom: Math.max(mapRef.current.getZoom(), 13.5),
      essential: true,
      duration: 1000,
    });
  }, [facilities, selectedNodeId]);

  function fitVisibleBounds() {
    if (!mapRef.current || visibleFacilities.length === 0) {
      return;
    }

    let minLon = visibleFacilities[0].lon;
    let maxLon = visibleFacilities[0].lon;
    let minLat = visibleFacilities[0].lat;
    let maxLat = visibleFacilities[0].lat;

    for (const facility of visibleFacilities) {
      minLon = Math.min(minLon, facility.lon);
      maxLon = Math.max(maxLon, facility.lon);
      minLat = Math.min(minLat, facility.lat);
      maxLat = Math.max(maxLat, facility.lat);
    }

    const padLon = Math.max((maxLon - minLon) * 0.18, 0.01);
    const padLat = Math.max((maxLat - minLat) * 0.18, 0.01);
    mapRef.current.fitBounds(
      [
        [minLon - padLon, minLat - padLat],
        [maxLon + padLon, maxLat + padLat],
      ],
      {
        padding: { top: 80, right: 80, bottom: 80, left: 80 },
        duration: 1200,
      },
    );
  }

  function focusFacility(facility: FacilityPoint) {
    setSearchQuery(facility.label);
    onSelectNode(facility.id);
    if (!mapRef.current) {
      return;
    }
    mapRef.current.flyTo({
      center: [facility.lon, facility.lat],
      zoom: 14.2,
      essential: true,
      duration: 1000,
    });
  }

  function handleSearchSubmit() {
    const exact = searchableFacilities.find((facility) => {
      const normalized = searchQuery.trim().toLowerCase();
      return (
        facility.label.toLowerCase() === normalized ||
        facility.id.toLowerCase() === normalized
      );
    });
    if (exact) {
      focusFacility(exact);
      return;
    }
    if (searchResults[0]) {
      focusFacility(searchResults[0]);
    }
  }

  function handleClusterClick(feature: MapGeoJSONFeature) {
    if (!mapRef.current || feature.geometry.type !== "Point") {
      return;
    }
    const clusterId = Number(feature.properties?.cluster_id);
    const sourceId = feature.source;
    const source = mapRef.current.getMap().getSource(sourceId) as GeoJSONSource | undefined;
    if (!source || Number.isNaN(clusterId)) {
      return;
    }
    void source.getClusterExpansionZoom(clusterId).then((zoom) => {
      if (zoom == null || feature.geometry.type !== "Point") {
        return;
      }
      mapRef.current?.easeTo({
        center: [feature.geometry.coordinates[0], feature.geometry.coordinates[1]],
        zoom,
        duration: 800,
      });
    });
  }

  function handleHover(event: MapLayerMouseEvent) {
    const feature = event.features?.[0];
    if (!feature) {
      setHoverDetails(null);
      return;
    }

    const coordinates =
      feature.geometry.type === "Point"
        ? feature.geometry.coordinates
        : feature.geometry.type === "LineString"
          ? feature.geometry.coordinates[Math.floor(feature.geometry.coordinates.length / 2)]
          : [event.lngLat.lng, event.lngLat.lat];

    if (feature.properties?.point_count) {
      setHoverDetails({
        type: "cluster",
        label: sourceLabel(feature.source),
        detail: `${feature.properties.point_count} locations grouped at this zoom`,
        lon: Number(coordinates[0]),
        lat: Number(coordinates[1]),
      });
      return;
    }

    if (feature.properties?.kind) {
      setHoverDetails({
        type: "node",
        label: String(feature.properties.label ?? ""),
        detail: `${String(feature.properties.kind)} · ${String(feature.properties.status ?? "")}`,
        lon: Number(coordinates[0]),
        lat: Number(coordinates[1]),
      });
      return;
    }

    setHoverDetails({
      type: "assignment",
      label: `${String(feature.properties?.station_label ?? "")} → ${String(feature.properties?.target_label ?? "")}`,
      detail: `${Math.round(Number(feature.properties?.distance_m ?? 0))} m · penalty ${Number(feature.properties?.weighted_penalty ?? 0).toFixed(1)}`,
      lon: Number(coordinates[0]),
      lat: Number(coordinates[1]),
    });
  }

  function handleClick(event: MapLayerMouseEvent) {
    const feature = event.features?.[0];
    if (!feature) {
      onSelectNode(null);
      return;
    }

    if (clusterLayerIds.has(feature.layer.id)) {
      handleClusterClick(feature);
      return;
    }

    const id = feature.properties?.id;
    if (id) {
      onSelectNode(String(id));
    }
  }

  const interactiveLayerIds = [
    "assignment-lines",
    "selected-assignment-lines",
    "station-clusters",
    "atm-clusters",
    "supermarket-clusters",
    "station-points",
    "atm-points",
    "supermarket-points",
  ];

  return (
    <div className="network-shell">
      <div className="map-toolbar map-toolbar-top">
        <div className="map-search-shell">
          <input
            className="map-search-input"
            type="text"
            placeholder="Search station, ATM, or supermarket"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleSearchSubmit();
              }
            }}
          />
          <button type="button" className="search-button" onClick={handleSearchSubmit}>
            Search
          </button>
          <button type="button" className="ghost-button" onClick={fitVisibleBounds}>
            Fit bounds
          </button>
        </div>
        <div className="map-status">
          <span>{visibleFacilities.length} nodes visible</span>
          <span>{visibleAssignments.length} routes visible</span>
        </div>
      </div>

      {searchResults.length ? (
        <div className="search-results-panel">
          {searchResults.map((facility) => (
            <button
              key={facility.id}
              type="button"
              className="search-result-item"
              onClick={() => focusFacility(facility)}
            >
              <strong>{facility.label}</strong>
              <span>
                {facility.kind} · {facility.status}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="map-toolbar">
        <div className="chip-group">
          <button
            type="button"
            className={`filter-chip ${showAssignments ? "is-active" : ""}`}
            onClick={() => setShowAssignments((value) => !value)}
          >
            Routes
          </button>
          <button
            type="button"
            className={`filter-chip ${showStations ? "is-active" : ""}`}
            onClick={() => setShowStations((value) => !value)}
          >
            MRT
          </button>
          <button
            type="button"
            className={`filter-chip ${showAtms ? "is-active" : ""}`}
            onClick={() => setShowAtms((value) => !value)}
          >
            ATMs
          </button>
          <button
            type="button"
            className={`filter-chip ${showSupermarkets ? "is-active" : ""}`}
            onClick={() => setShowSupermarkets((value) => !value)}
          >
            Partners
          </button>
        </div>
        <div className="map-status">
          <span>Zoom in for individual labels</span>
          <span>Zoom out to cluster dense ATM areas</span>
        </div>
      </div>

      <div className="map-stage">
        <Map
          ref={mapRef}
          mapLib={maplibregl}
          initialViewState={singaporeView}
          mapStyle={mapStyle}
          interactiveLayerIds={interactiveLayerIds}
          onMouseMove={handleHover}
          onMouseLeave={() => setHoverDetails(null)}
          onClick={handleClick}
          attributionControl={false}
        >
          <NavigationControl position="top-right" visualizePitch />

          <Source
            id="assignments"
            type="geojson"
            data={{ type: "FeatureCollection", features: assignmentFeatures }}
          >
            <Layer {...assignmentLayer} />
          </Source>

          {selectedAssignmentFeatures.length ? (
            <Source
              id="selected-assignments"
              type="geojson"
              data={{ type: "FeatureCollection", features: selectedAssignmentFeatures }}
            >
              <Layer {...selectedAssignmentLayer} />
            </Source>
          ) : null}

          <Source
            id="stations"
            type="geojson"
            data={{ type: "FeatureCollection", features: stationFeatures }}
            cluster
            clusterRadius={42}
            clusterMaxZoom={11}
          >
            <Layer {...stationClusterLayer} />
            <Layer {...stationClusterCountLayer} />
            <Layer {...stationPointLayer} />
            <Layer {...stationLabelLayer} />
          </Source>

          <Source
            id="atms"
            type="geojson"
            data={{ type: "FeatureCollection", features: atmFeatures }}
            cluster
            clusterRadius={48}
            clusterMaxZoom={12}
          >
            <Layer {...atmClusterLayer} />
            <Layer {...atmClusterCountLayer} />
            <Layer {...atmPointLayer} />
            <Layer {...atmLabelLayer} />
          </Source>

          <Source
            id="supermarkets"
            type="geojson"
            data={{ type: "FeatureCollection", features: supermarketFeatures }}
            cluster
            clusterRadius={48}
            clusterMaxZoom={11}
          >
            <Layer {...supermarketClusterLayer} />
            <Layer {...supermarketClusterCountLayer} />
            <Layer {...supermarketPointLayer} />
            <Layer {...supermarketLabelLayer} />
          </Source>

          {selectedNodeFeatures.length ? (
            <Source
              id="selected-node-source"
              type="geojson"
              data={{ type: "FeatureCollection", features: selectedNodeFeatures }}
            >
              <Layer {...selectedNodeLayer} />
            </Source>
          ) : null}

          {hoverDetails ? (
            <Popup
              longitude={hoverDetails.lon}
              latitude={hoverDetails.lat}
              closeButton={false}
              closeOnClick={false}
              offset={12}
              className="map-popup"
            >
              <div className="popup-card">
                <strong>{hoverDetails.label}</strong>
                <span>{hoverDetails.detail}</span>
              </div>
            </Popup>
          ) : null}
        </Map>

        <div className="map-overlay">
          <div className="map-hover-card">
            <span className="eyebrow">Live map context</span>
            <strong>
              {hoverDetails
                ? hoverDetails.label
                : selectedNodeId
                  ? "Selected network node"
                  : "Search, hover, or zoom the network"}
            </strong>
            <small>
              {hoverDetails
                ? hoverDetails.detail
                : "Use search for direct lookup, fit bounds for the active extent, and zoom-based clustering to manage dense node labels."}
            </small>
          </div>
        </div>
      </div>

      <div className="network-legend">
        <span><i className="legend-dot station-dot" /> MRT station</span>
        <span><i className="legend-dot atm-dot" /> Active ATM</span>
        <span><i className="legend-dot atm-off-dot" /> Removed ATM</span>
        <span><i className="legend-dot partner-dot" /> Supermarket partner</span>
        <span><i className="legend-dot cluster-dot" /> Aggregated labels</span>
        <span><i className="legend-dot route-dot" /> Assignment route</span>
      </div>
      <p className="map-attribution">
        Basemap tiles from OpenStreetMap. Route geometry uses the optimization output, not
        street-by-street walking paths.
      </p>
    </div>
  );
}
