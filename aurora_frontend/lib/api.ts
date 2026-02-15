// ============================================================================
// AURORA API Client
// ============================================================================

import axios, { AxiosInstance, AxiosError } from 'axios';
import type {
  Experiment,
  ExperimentConfig,
  CognitiveState,
  ClusterTree,
  Transition,
  AgentLog,
  Report,
  APIResponse,
  PaginatedResponse,
  ExperimentFilter,
  Cluster,
  ClusterFilter,
  MultimodalSignal,
} from '@/types/aurora';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

class AuroraAPI {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add auth token if available
        const token = typeof window !== 'undefined' ? localStorage.getItem('aurora_token') : null;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        console.error('API Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  // ==================== Experiments ====================

  async createExperiment(
    name: string,
    description?: string,
    config?: Partial<ExperimentConfig>
  ): Promise<Experiment> {
    const response = await this.client.post<Experiment>('/experiments', {
      name,
      description,
      config,
    });
    return response.data;
  }

  async getExperiment(id: string): Promise<Experiment> {
    const response = await this.client.get<Experiment>(`/experiments/${id}`);
    return response.data;
  }

  async listExperiments(filter?: ExperimentFilter): Promise<PaginatedResponse<Experiment>> {
    const response = await this.client.get<PaginatedResponse<Experiment>>('/experiments', {
      params: filter,
    });
    return response.data;
  }

  async deleteExperiment(id: string): Promise<void> {
    await this.client.delete(`/experiments/${id}`);
  }

  async updateExperiment(
    id: string,
    updates: Partial<Pick<Experiment, 'name' | 'description' | 'status'>>
  ): Promise<Experiment> {
    const response = await this.client.patch<Experiment>(
      `/experiments/${id}`,
      updates
    );
    return response.data;
  }

  // ==================== Signal Streaming ====================

  async streamSignal(experimentId: string, signal: MultimodalSignal): Promise<void> {
    await this.client.post(`/experiments/${experimentId}/stream`, signal);
  }

  async streamSignalBatch(experimentId: string, signals: MultimodalSignal[]): Promise<void> {
    await this.client.post(`/experiments/${experimentId}/stream/batch`, { signals });
  }

  // ==================== Cognitive State ====================

  async getCurrentState(experimentId: string): Promise<CognitiveState> {
    const response = await this.client.get<APIResponse<CognitiveState>>(
      `/experiments/${experimentId}/state`
    );
    return response.data.data!;
  }

  async getStateHistory(
    experimentId: string,
    startTime?: number,
    endTime?: number,
    limit: number = 100
  ): Promise<CognitiveState[]> {
    const response = await this.client.get<APIResponse<CognitiveState[]>>(
      `/experiments/${experimentId}/state/history`,
      {
        params: { start_time: startTime, end_time: endTime, limit },
      }
    );
    return response.data.data!;
  }

  // ==================== Manifold ====================

  async getManifold(experimentId: string): Promise<ClusterTree> {
    const response = await this.client.get<APIResponse<ClusterTree>>(
      `/experiments/${experimentId}/manifold`
    );
    return response.data.data!;
  }

  async getClusters(experimentId: string, filter?: ClusterFilter): Promise<Cluster[]> {
    const response = await this.client.get(`/experiments/${experimentId}/clusters`, {
      params: filter,
    });
    return response.data.data;
  }

  // ==================== Transitions ====================

  async getTransitions(
    experimentId: string,
    startTime?: number,
    endTime?: number,
    limit: number = 100
  ): Promise<Transition[]> {
    const response = await this.client.get<APIResponse<Transition[]>>(
      `/experiments/${experimentId}/transitions`,
      {
        params: { start_time: startTime, end_time: endTime, limit },
      }
    );
    return response.data.data!;
  }

  async getTransitionMatrix(experimentId: string): Promise<number[][]> {
    const response = await this.client.get<APIResponse<number[][]>>(
      `/experiments/${experimentId}/transitions/matrix`
    );
    return response.data.data!;
  }

  // ==================== Agent Logs ====================

  async getAgentLogs(
    experimentId: string,
    agentName?: string,
    limit: number = 100
  ): Promise<AgentLog[]> {
    const response = await this.client.get<APIResponse<AgentLog[]>>(
      `/experiments/${experimentId}/logs`,
      {
        params: { agent_name: agentName, limit },
      }
    );
    return response.data.data!;
  }

  // ==================== Reports ====================

  async generateReport(experimentId: string, format: 'markdown' | 'pdf' | 'html' = 'markdown'): Promise<Report> {
    const response = await this.client.post<APIResponse<Report>>(
      `/experiments/${experimentId}/report`,
      { format }
    );
    return response.data.data!;
  }

  async getReport(reportId: string): Promise<Report> {
    const response = await this.client.get<APIResponse<Report>>(`/reports/${reportId}`);
    return response.data.data!;
  }

  async downloadReport(reportId: string, format: 'pdf' | 'html'): Promise<Blob> {
    const response = await this.client.get(`/reports/${reportId}/download`, {
      params: { format },
      responseType: 'blob',
    });
    return response.data;
  }

  // ==================== Health Check ====================

  async healthCheck(): Promise<{ status: string; version: string }> {
    const response = await this.client.get('/health');
    return response.data;
  }
}

export const api = new AuroraAPI();
export default api;
