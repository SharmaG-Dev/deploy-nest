import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
import { projectApi, deploymentApi } from './api';
import type { Project } from '../types/project';
import type { Deployment, Message } from '../types/deployment';



export const useProjectsQuery = () => {
  return createQuery<Project[]>(() => ({
    queryKey: ['projects'],
    queryFn: () => projectApi.getAll(),
  }));
};

export const useCreateProjectMutation = () => {
  const queryClient = useQueryClient();
  return createMutation<Project, Error, FormData>(() => ({
    mutationFn: (formData: FormData) => projectApi.create(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  }));
};

export const useUpdateProjectMutation = () => {
  const queryClient = useQueryClient();
  return createMutation<Project, Error, { id: string; payload: any }>(() => ({
    mutationFn: ({ id, payload }) => projectApi.update(id, payload),
    onSuccess: (updatedProject) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['project', updatedProject.id] });
    },
  }));
};

export const useDeleteProjectMutation = () => {
  const queryClient = useQueryClient();
  return createMutation<void, Error, string>(() => ({
    mutationFn: (id: string) => projectApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  }));
};



export const useDeploymentDetailsQuery = (idOrFn: string | (() => string)) => {
  const getId = typeof idOrFn === 'function' ? idOrFn : () => idOrFn;
  return createQuery<Deployment>(() => ({
    queryKey: ['deployment', getId()],
    queryFn: () => deploymentApi.getById(getId()),
    enabled: !!getId(),
  }));
};

export const useCreateDeploymentMutation = () => {
  return createMutation<Deployment, Error, { projectId: string; commitHash?: string }>(() => ({
    mutationFn: ({ projectId, commitHash = 'latest' }) =>
      deploymentApi.create(projectId, commitHash),
  }));
};



export const useChatHistoryQuery = (deploymentIdOrFn: string | (() => string)) => {
  const getDeploymentId = typeof deploymentIdOrFn === 'function' ? deploymentIdOrFn : () => deploymentIdOrFn;
  return createQuery<Message[]>(() => ({
    queryKey: ['deploymentChat', getDeploymentId()],
    queryFn: () => deploymentApi.getChat(getDeploymentId()),
    enabled: !!getDeploymentId(),
  }));
};

export const useSendChatMessageMutation = () => {
  const queryClient = useQueryClient();
  return createMutation<void, Error, { deploymentId: string; formData: FormData }>(() => ({
    mutationFn: ({ deploymentId, formData }) =>
      deploymentApi.sendChatMessage(deploymentId, formData),
    onSuccess: (_, { deploymentId }) => {
      queryClient.invalidateQueries({ queryKey: ['deploymentChat', deploymentId] });
    },
  }));
};
