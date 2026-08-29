export const SETTINGS = {
  QUEUES: {
    INGESTION: 'ingestion',
    DEPLOYMENT: 'deployment',
  },
  REDIS: {
    LOG_SYNC_CONSUMER_GROUP: 'log-sync-group',
    LOG_SYNC_CONSUMER_NAME: 'worker-1',
    STREAM_KEY: (deploymentId: string) => `deployment:${deploymentId}:logs`,
  },
  DOCKER: {
    TRAEFIK_NETWORK: 'traefik-net',
  },
  PAGINATION: {
    DEFAULT_LIMIT: 20,
  }
};
