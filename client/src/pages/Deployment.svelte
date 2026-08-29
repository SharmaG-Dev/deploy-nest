<script lang="ts">
  import { onMount } from 'svelte';
  import { isAuthenticated } from '../stores/auth';
  import { useDeploymentDetailsQuery } from '../services/queries';
  import Navbar from '../components/Navbar.svelte';
  import ChatPanel from '../components/ChatPanel.svelte';
  import TerminalPanel from '../components/TerminalPanel.svelte';

  let { params }: { params: { id: string } } = $props();

  const deploymentId = $derived(params.id);
  const deploymentQuery = useDeploymentDetailsQuery(() => params.id);

  onMount(() => {
    if (!$isAuthenticated) {
      window.location.hash = '#/auth';
      return;
    }
  });
</script>

<div class="text-gray-100 flex flex-col h-screen overflow-hidden selection:bg-brand-500/30 relative">

  <div class="ambient-bg">
    <div class="ambient-orb orb-1"></div>
    <div class="ambient-orb orb-2"></div>
    <div class="ambient-orb orb-3"></div>
  </div>

  <Navbar />

  {#if deploymentQuery.isLoading}
    <div class="flex-1 flex items-center justify-center">
      <div class="flex items-center gap-3 text-gray-500">
        <svg class="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
        </svg>
        <span class="text-sm font-medium tracking-wide">Syncing workspace...</span>
      </div>
    </div>
  {:else}

    <main class="flex-1 flex w-full max-w-[1920px] mx-auto p-4 gap-4 h-[calc(100vh-4rem)] overflow-hidden">

      <div class="w-1/3 min-w-[400px] h-full">
        <ChatPanel {deploymentId} />
      </div>


      <div class="flex-1 h-full">
        <TerminalPanel {deploymentId} />
      </div>
    </main>
  {/if}
</div>
