import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_V1_BASE, buildApiHeaders } from '../lib/apiBase';
import { SAAS_MODE, logout } from '../lib/saas';
import type { DatasetSummary, JobStatus } from '../types';

export type PaginatedDatasets = {
  datasets: DatasetSummary[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
};

export type PaginatedJobs = {
  jobs: JobStatus[];
  page: number;
  per_page: number;
  total: number;
  pages: number;
  async_available: boolean;
};

export type StationarityResult = {
  column: string;
  n_obs: number;
  adf: {
    statistic: number;
    p_value: number;
    lags_used: number;
    n_obs: number;
    critical_values: Record<string, number>;
    is_stationary: boolean;
    interpretation: string;
    error?: string;
  };
  kpss: {
    statistic: number;
    p_value: number;
    lags_used: number;
    critical_values: Record<string, number>;
    is_stationary: boolean;
    interpretation: string;
    error?: string;
  };
  conclusion: string;
  is_stationary: boolean;
};

const requete = fetchBaseQuery({
  baseUrl: API_V1_BASE,
  timeout: 120000,
  prepareHeaders: headers => buildApiHeaders(headers),
});

const requeteAvecSession: typeof requete = async (args, api, extra) => {
  const result = await requete(args, api, extra);
  // En ligne, une session expirée renvoie vers l'écran de connexion.
  if (SAAS_MODE && result.error?.status === 401) logout();
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: requeteAvecSession,
  tagTypes: ['Dataset', 'Analysis', 'Model', 'Insights', 'Diagnostics', 'Marketplace', 'Report'],
  endpoints: () => ({}),
});
