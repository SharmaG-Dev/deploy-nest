<script lang="ts">
  import { onMount } from 'svelte';
  import { isAuthenticated } from '../stores/auth';
  import { useProjectsQuery, useDeleteProjectMutation, useCreateDeploymentMutation } from '../services/queries';
  import Navbar from '../components/Navbar.svelte';
  import ProjectCard from '../components/ProjectCard.svelte';
  import NewProjectDrawer from '../components/NewProjectDrawer.svelte';

  let isDrawerOpen = false;
  let editingProjectId: string | null = null;

  const projectsQuery = useProjectsQuery();
  const deleteMutation = useDeleteProjectMutation();
  const deployMutation = useCreateDeploymentMutation();

  onMount(() => {
    if (!$isAuthenticated) {
      window.location.hash = '#/auth';
      return;
    }
  });

  function openCreateDrawer() {
    editingProjectId = null;
    isDrawerOpen = true;
  }

  function openEditDrawer(id: string) {
    editingProjectId = id;
    isDrawerOpen = true;
  }

  function closeDrawer() {
    isDrawerOpen = false;
    editingProjectId = null;
  }

  async function handleDelete(id: string) {
    if (confirm('Are you sure you want to delete this project? All associated deployments will also be deleted.')) {
      deleteMutation.mutate(id, {
        onError: (err: any) => {
          alert(err.message || 'Failed to delete project');
        }
      });
    }
  }

  async function handleDeploy(projectId: string) {
    deployMutation.mutate({ projectId }, {
      onSuccess: (deployment) => {
        window.location.hash = `#/deployments/${deployment.id}/view`;
      },
      onError: (err: any) => {
        alert(err.message || 'Error initiating deployment.');
      }
    });
  }
</script>

<div class="bg-surface-950 min-h-screen font-sans text-gray-100 relative">

  <div class="fixed inset-0 z-0 pointer-events-none">
    <div class="absolute inset-0 bg-[url('https://play.tailwindcss.com/img/grid.svg')] bg-center opacity-5 [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))]"></div>
    <div class="absolute top-0 right-1/4 w-[500px] h-[500px] bg-brand-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
    <div class="fixed bottom-0 left-1/4 w-[400px] h-[400px] bg-purple-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
  </div>

  <Navbar />

  <main class="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div class="flex items-center justify-between mb-10">
      <div>
        <h1 class="text-3xl font-bold text-white tracking-tight">Projects</h1>
        <p class="text-sm text-gray-400 mt-1">Manage and deploy your applications</p>
      </div>
      <button onclick={openCreateDrawer} class="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-brand-500 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg hover:shadow-brand-500/25 focus:outline-none transition-all transform hover:-translate-y-0.5 cursor-pointer">
        <svg class="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4" />
        </svg>
        New Project
      </button>
    </div>

    {#if projectsQuery.isLoading}
      <div class="flex justify-center py-12">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
      </div>
    {:else}
      {#if projectsQuery.isError}
        <div class="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl">
          {projectsQuery.error?.message || 'Failed to load projects'}
        </div>
      {:else if projectsQuery.data}
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {#each projectsQuery.data as project (project.id)}
            <ProjectCard 
              {project} 
              onedit={openEditDrawer}
              ondelete={handleDelete}
              ondeploy={handleDeploy}
            />
          {:else}

            <div class="col-span-full text-center py-20 glass-card rounded-2xl border border-dashed border-white/20">
              <svg class="mx-auto h-12 w-12 text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
              <h3 class="text-lg font-medium text-white mb-1">No projects yet</h3>
              <p class="text-sm text-gray-400 mb-6">Get started by creating your first deployment.</p>
              <button onclick={openCreateDrawer} class="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-brand-500 to-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg hover:shadow-brand-500/25 transition-all transform hover:-translate-y-0.5 cursor-pointer">
                <svg class="-ml-1 mr-2 h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
                </svg>
                New Project
              </button>
            </div>
          {/each}
        </div>
      {/if}
    {/if}
  </main>

  <NewProjectDrawer 
    isOpen={isDrawerOpen} 
    projectId={editingProjectId} 
    onClose={closeDrawer} 
    onSave={() => projectsQuery.refetch()} 
  />
</div>
