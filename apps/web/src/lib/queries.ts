import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AlertActionInput,
  AlertDto,
  AlertStatus,
  AuditDto,
  LoginResponse,
  LiveResponse,
  MeResponse,
  ReadingsResponse,
  ScheduleDto,
  Severity,
  SummaryResponse,
  ThresholdDto,
  ThresholdUpdateInput,
  UserDto,
  Variable,
} from '@ciberlab/contracts';
import { apiFetch } from './api';

export const queryKeys = {
  me: ['me'] as const,
  summary: ['summary'] as const,
  live: ['live'] as const,
  thresholds: ['thresholds'] as const,
  schedules: ['schedules'] as const,
  users: ['users'] as const,
  audit: ['audit'] as const,
};

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiFetch<MeResponse>('/auth/me'),
    retry: false,
    staleTime: 30_000,
  });
}

export function useSummary() {
  return useQuery({
    queryKey: queryKeys.summary,
    queryFn: () => apiFetch<SummaryResponse>('/summary'),
    refetchInterval: 5_000,
    staleTime: 0,
  });
}

export function useLive() {
  return useQuery({
    queryKey: queryKeys.live,
    queryFn: () => apiFetch<LiveResponse>('/live'),
    refetchInterval: 2_000,
    staleTime: 0,
    retry: 1,
  });
}

export function useAlerts(status: AlertStatus | 'ALL' = 'ALL', severity?: Severity) {
  const search = new URLSearchParams({ status });
  if (severity) search.set('severity', severity);

  return useQuery({
    queryKey: ['alerts', status, severity ?? 'ALL'],
    queryFn: () => apiFetch<AlertDto[]>(`/alerts?${search.toString()}`),
    refetchInterval: 5_000,
  });
}

export function useReadings(params: {
  variable: Variable;
  from: string;
  to: string;
  bucket: string;
  locationCode?: string;
}) {
  const search = new URLSearchParams({
    variable: params.variable,
    from: params.from,
    to: params.to,
    bucket: params.bucket,
  });
  if (params.locationCode) search.set('locationCode', params.locationCode);

  return useQuery({
    queryKey: ['readings', params],
    queryFn: () => apiFetch<ReadingsResponse>(`/readings?${search.toString()}`),
    placeholderData: keepPreviousData,
  });
}

export function useThresholds() {
  return useQuery({
    queryKey: queryKeys.thresholds,
    queryFn: () => apiFetch<ThresholdDto[]>('/thresholds'),
  });
}

export function useSchedules() {
  return useQuery({
    queryKey: queryKeys.schedules,
    queryFn: () => apiFetch<ScheduleDto[]>('/schedules'),
  });
}

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: queryKeys.users,
    queryFn: () => apiFetch<UserDto[]>('/users'),
    enabled,
  });
}

export function useAudit(enabled = true) {
  return useQuery({
    queryKey: queryKeys.audit,
    queryFn: () => apiFetch<AuditDto[]>('/audit?limit=100'),
    enabled,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.me, data);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiFetch<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export function useAlertAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AlertActionInput }) =>
      apiFetch<AlertDto>(`/alerts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['alerts'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}

export function useUpdateThreshold() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ variable, input }: { variable: Variable; input: ThresholdUpdateInput }) =>
      apiFetch<ThresholdDto>(`/thresholds/${variable}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.thresholds });
      void queryClient.invalidateQueries({ queryKey: queryKeys.summary });
      void queryClient.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}
