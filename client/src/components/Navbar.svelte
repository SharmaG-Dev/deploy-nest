<script lang="ts">
  import { isAuthenticated, userStore, authStore } from '../stores/auth';
  import { authApi } from '../services/api';

  async function handleLogout() {
    try {
      await authApi.logout();
    } catch (e) {
      console.warn('Backend logout failed', e);
    }
    authStore.clear();
    window.location.hash = '#/';
  }
</script>

<nav class="glass-panel sticky top-0 z-30 h-16 w-full border-b border-white/5 transition-all duration-300">
  <div class="max-w-7xl mx-auto px-6 h-full flex items-center justify-between">
    <div class="flex items-center gap-3 group cursor-pointer">
      <a href="#/" class="flex items-center gap-2 hover:opacity-80 transition-opacity">
        <img src="/favicon.svg" alt="Shippl Logo" class="h-8 w-8" />
        <span class="text-3xl text-white tracking-tight pb-1 pr-1" style="font-family: 'Pacifico', cursive;">
          Shippl
        </span>
      </a>
    </div>

    {#if $isAuthenticated}
      <div class="flex items-center gap-5">
        <a href="#/dashboard" class="text-sm font-medium text-gray-400 hover:text-white transition-colors">
          Dashboard
        </a>
        <span class="text-sm font-medium text-gray-400">
          Hi, {$userStore?.name || $userStore?.email || 'User'}
        </span>
        <button onclick={handleLogout} class="text-sm font-medium text-gray-400 hover:text-white transition-colors cursor-pointer">
          Logout
        </button>
      </div>
    {:else}
      <div class="hidden md:flex items-center gap-8 text-sm font-medium text-gray-400">
        <a href="#features" class="hover:text-white transition-colors">Features</a>
        <a href="#how-it-works" class="hover:text-white transition-colors">How it Works</a>
        <a href="#testimonials" class="hover:text-white transition-colors">Customers</a>
      </div>
      <div>
        <a href="#/auth" class="px-5 py-2 text-sm font-semibold rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-all duration-300">
          Sign In
        </a>
      </div>
    {/if}
  </div>
</nav>
