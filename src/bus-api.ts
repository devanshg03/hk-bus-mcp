// Hong Kong Bus API Data Types and Services
export interface BusRoute {
  route: string;
  bound: string;
  service_type: string;
  orig_en: string;
  orig_tc: string;
  dest_en: string;
  dest_tc: string;
}

export interface BusStop {
  stop: string;
  name_en: string;
  name_tc: string;
  lat: string;
  long: string;
}

export interface BusETA {
  co: string;
  route: string;
  dir: string;
  service_type: number;
  seq: number;
  dest_tc: string;
  dest_en: string;
  eta_seq: number;
  eta: string | null;
  rmk_tc: string;
  rmk_en: string;
  data_timestamp: string;
}

export interface RouteStop {
  route: string;
  bound: string;
  service_type: string;
  seq: string;
  stop: string;
}

// API Base URL for KMB/LWB data
export const KMB_API_BASE = 'https://data.etabus.gov.hk/v1/transport/kmb';

// Fetch functions for different data types
export const fetchRoutes = async (): Promise<BusRoute[]> => {
  const response = await fetch(`${KMB_API_BASE}/route`);
  const data = await response.json();
  return data.data || [];
};

export const fetchStops = async (): Promise<BusStop[]> => {
  const response = await fetch(`${KMB_API_BASE}/stop`);
  const data = await response.json();
  return data.data || [];
};

export const fetchRouteStops = async (route: string, direction: string, serviceType: string): Promise<RouteStop[]> => {
  const response = await fetch(`${KMB_API_BASE}/route-stop/${route}/${direction}/${serviceType}`);
  const data = await response.json();
  return data.data || [];
};

export const fetchETA = async (stopId: string, route?: string): Promise<BusETA[]> => {
  const url = route 
    ? `${KMB_API_BASE}/eta/${stopId}/${route}`
    : `${KMB_API_BASE}/stop-eta/${stopId}`;
  
  const response = await fetch(url);
  const data = await response.json();
  return data.data || [];
};