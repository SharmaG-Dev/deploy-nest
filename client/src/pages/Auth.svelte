<script lang="ts">
  import { onMount } from 'svelte';
  import { authApi } from '../services/api';
  import { authStore, isAuthenticated } from '../stores/auth';

  let isLoginMode = true;
  let name = '';
  let email = '';
  let password = '';
  let errorMsg = '';
  let processing = false;

  onMount(() => {
    if ($isAuthenticated) {
      window.location.hash = '#/dashboard';
    }
  });

  function toggleMode() {
    isLoginMode = !isLoginMode;
    errorMsg = '';
    name = '';
    email = '';
    password = '';
  }

  async function handleSubmit() {
    errorMsg = '';
    processing = true;

    try {
      const payload = isLoginMode ? { email, password } : { email, password, name };
      const data = isLoginMode 
        ? await authApi.login(payload) 
        : await authApi.signup(payload);

      authStore.setTokens(data.accessToken, data.refreshToken);
      authStore.setUser(data.user);

      window.location.hash = '#/dashboard';
    } catch (err: any) {
      errorMsg = err.message || 'Something went wrong';
    } finally {
      processing = false;
    }
  }
</script>

<div class="bg-gray-900 min-h-screen font-sans antialiased text-white flex items-center justify-center p-4 relative overflow-hidden">
  
  <div class="absolute inset-0 z-0">
    <div class="absolute inset-0 bg-[url('https://play.tailwindcss.com/img/grid.svg')] bg-center opacity-10"></div>
    <div class="absolute top-1/2 left-1/2 w-[600px] h-[600px] bg-brand-500/20 rounded-full blur-[100px] transform -translate-x-1/2 -translate-y-1/2"></div>
  </div>

  <div class="relative z-10 w-full max-w-md bg-white/10 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl p-8 transition-all duration-300">
    

    <div class="text-center mb-8 cursor-pointer">
      <a href="#/" class="text-5xl text-white mb-6 block" style="font-family: 'Pacifico', cursive;">
        Shippl
      </a>
      <h2 class="text-2xl font-bold tracking-tight">
        {isLoginMode ? 'Welcome back' : 'Create an account'}
      </h2>
      <p class="text-gray-400 text-sm mt-2">
        {isLoginMode ? 'Sign in to your account to continue' : 'Start deploying your applications today'}
      </p>
    </div>


    {#if errorMsg}
      <div class="mb-4 p-3 rounded-lg bg-red-500/20 border border-red-500/50 text-red-200 text-sm text-center">
        {errorMsg}
      </div>
    {/if}


    <form class="space-y-5" onsubmit={e => { e.preventDefault(); handleSubmit(); }}>
      {#if !isLoginMode}
        <div>
          <label class="block text-sm font-medium text-gray-300 mb-1" for="name">Full Name</label>
          <input 
            type="text" 
            id="name" 
            bind:value={name} 
            required 
            class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all" 
            placeholder="John Doe" 
          />
        </div>
      {/if}
      
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1" for="email">Email Address</label>
        <input 
          type="email" 
          id="email" 
          bind:value={email} 
          required 
          class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all" 
          placeholder="you@example.com" 
        />
      </div>
      
      <div>
        <label class="block text-sm font-medium text-gray-300 mb-1" for="password">Password</label>
        <input 
          type="password" 
          id="password" 
          bind:value={password} 
          required 
          class="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all" 
          placeholder="••••••••" 
        />
      </div>

      <button 
        type="submit" 
        disabled={processing}
        class="w-full py-3 px-4 bg-gradient-to-r from-brand-500 to-purple-600 hover:from-brand-600 hover:to-purple-700 text-white font-bold rounded-xl shadow-lg hover:shadow-brand-500/25 transition-all duration-300 transform hover:-translate-y-0.5 mt-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {processing ? 'Processing...' : (isLoginMode ? 'Sign In' : 'Sign Up')}
      </button>
    </form>


    <div class="mt-6 text-center text-sm text-gray-400">
      <span>{isLoginMode ? "Don't have an account?" : "Already have an account?"}</span> 
      <button onclick={toggleMode} class="text-brand-400 hover:text-brand-300 font-semibold transition-colors bg-transparent border-none cursor-pointer">
        {isLoginMode ? 'Sign up' : 'Sign in'}
      </button>
    </div>
  </div>
</div>
