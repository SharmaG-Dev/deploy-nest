<script lang="ts">
  import type { Project } from '../types/project';

  let { 
    project, 
    onedit, 
    ondelete, 
    ondeploy 
  }: { 
    project: Project; 
    onedit: (id: string) => void; 
    ondelete: (id: string) => void; 
    ondeploy: (id: string) => void; 
  } = $props();

  let activeDeployment = $derived(project.deployments && project.deployments.length > 0 ? project.deployments[0] : null);
</script>

<div class="glass-card rounded-2xl shadow-lg hover:shadow-brand-500/10 hover:border-white/20 transition-all duration-300 overflow-hidden flex flex-col group">
  <div class="p-6 flex-1">
    <div class="flex justify-between items-start mb-4">
      <h3 class="text-lg font-bold text-white truncate pr-2 group-hover:text-brand-400 transition-colors">
        {project.name}
      </h3>
      <span class="inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
        Active
      </span>
    </div>
    
    <div class="space-y-3">
      <p class="text-sm text-gray-400 truncate flex items-center gap-2" title={project.repositoryUrl || 'No repository linked'}>
        <svg class="w-4 h-4 text-gray-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
        </svg>
        {#if project.repositoryUrl}
          {project.repositoryUrl}
        {:else}
          <span class="text-gray-600 italic">No repository linked</span>
        {/if}
      </p>

      <div class="flex items-center text-sm text-gray-400 gap-2">
        <svg class="h-4 w-4 text-gray-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        Branch: <span class="font-medium text-gray-200">{project.branch}</span>
      </div>
      
      {#if activeDeployment && activeDeployment.deployedUrl}
        <div class="flex items-center text-sm text-brand-400 gap-2 mt-2">
          <svg class="h-4 w-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path>
          </svg>
          <a href={activeDeployment.deployedUrl} target="_blank" class="hover:underline truncate">
            {activeDeployment.deployedUrl}
          </a>
        </div>
      {/if}
    </div>
  </div>
  
  <div class="bg-white/[0.02] px-6 py-4 flex justify-between items-center border-t border-white/5">
    <div class="flex gap-2">
      <button onclick={() => ondeploy(project.id)} class="inline-flex items-center rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition-colors border border-white/5 cursor-pointer">
        Deploy
      </button>
      <button onclick={() => onedit(project.id)} class="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer">
        Edit
      </button>
    </div>
    <button onclick={() => ondelete(project.id)} class="text-xs font-medium text-red-400 hover:text-red-300 transition-colors p-1.5 rounded-lg hover:bg-red-500/10 cursor-pointer">
      Delete
    </button>
  </div>
</div>
