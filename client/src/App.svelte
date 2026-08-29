<script lang="ts">
  import Router from 'svelte-spa-router';
  import { QueryClientProvider } from '@tanstack/svelte-query';
  import { queryClient } from './services/queryClient';
  import Home from './pages/Home.svelte';
  import Auth from './pages/Auth.svelte';
  import Dashboard from './pages/Dashboard.svelte';
  import Deployment from './pages/Deployment.svelte';

  const routes = {
    '/': Home,
    '/auth': Auth,
    '/dashboard': Dashboard,
    '/deployments/:id/view': Deployment,
  };
</script>

<QueryClientProvider client={queryClient}>
  <Router {routes} />
</QueryClientProvider>
