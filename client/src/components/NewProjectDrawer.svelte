<script lang="ts">
  import { projectApi } from '../services/api';
  import { useCreateProjectMutation, useUpdateProjectMutation } from '../services/queries';

  export let isOpen = false;
  export let projectId: string | null = null;
  export let onClose: () => void;
  export let onSave: () => void;

  let name = '';
  let repo = '';
  let branch = 'main';
  let fileInput: HTMLInputElement;
  let errorMsg = '';
  let loading = false;

  const createMutation = useCreateProjectMutation();
  const updateMutation = useUpdateProjectMutation();

  $: isEditMode = !!projectId;

  $: if (isOpen) {
    errorMsg = '';
    if (projectId) {
      loadProjectDetails(projectId);
    } else {
      name = '';
      repo = '';
      branch = 'main';
      if (fileInput) fileInput.value = '';
    }
  }

  async function loadProjectDetails(id: string) {
    loading = true;
    try {
      const project = await projectApi.getById(id);
      name = project.name;
      repo = project.repositoryUrl || '';
      branch = project.branch || 'main';
    } catch (err: any) {
      errorMsg = err.message || 'Could not load project details';
    } finally {
      loading = false;
    }
  }

  async function handleSubmit() {
    errorMsg = '';
    loading = true;

    if (isEditMode && projectId) {

      updateMutation.mutate({
        id: projectId,
        payload: {
          name,
          repositoryUrl: repo,
          branch,
        }
      }, {
        onSuccess: () => {
          loading = false;
          onSave();
          onClose();
        },
        onError: (err: any) => {
          loading = false;
          errorMsg = err.message || 'Validation failed';
        }
      });
    } else {

      const formData = new FormData();
      formData.append('name', name);
      if (repo) formData.append('repositoryUrl', repo);
      if (branch) formData.append('branch', branch);
      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        formData.append('file', fileInput.files[0]);
      }

      createMutation.mutate(formData, {
        onSuccess: () => {
          loading = false;
          onSave();
          onClose();
        },
        onError: (err: any) => {
          loading = false;
          errorMsg = err.message || 'Validation failed';
        }
      });
    }
  }
</script>

<div class="fixed inset-0 overflow-hidden z-50 {isOpen ? '' : 'pointer-events-none'}" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
  <div class="absolute inset-0 overflow-hidden">

    <button 
      type="button"
      class="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 {isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'} border-none cursor-default" 
      onclick={onClose}
      aria-label="Close drawer"
      tabindex="-1"
    ></button>

    <div class="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">

      <div class="pointer-events-auto w-screen max-w-md transform transition duration-300 ease-in-out {isOpen ? 'translate-x-0' : 'translate-x-full'}">
        <div class="flex h-full flex-col overflow-y-scroll bg-surface-900 border-l border-white/5 shadow-2xl">

          <div class="bg-surface-800 px-6 py-6 border-b border-white/5">
            <div class="flex items-center justify-between">
              <h2 class="text-xl font-bold text-white">
                {isEditMode ? 'Edit Project' : 'New Project'}
              </h2>
              <div class="ml-3 flex h-7 items-center">
                <button type="button" class="rounded-lg text-gray-400 hover:text-white focus:outline-none transition-colors cursor-pointer" onclick={onClose}>
                  <span class="sr-only">Close panel</span>
                  <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>


          <div class="relative flex-1 px-6 py-8">
            {#if loading && isEditMode && !name}
              <div class="flex justify-center py-12">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-500"></div>
              </div>
            {:else}
              <form id="project-form" class="space-y-6" onsubmit={e => { e.preventDefault(); handleSubmit(); }}>
                <div>
                  <label class="block text-sm font-medium text-gray-300 mb-1.5" for="project-name">Project Name</label>
                  <input type="text" id="project-name" required bind:value={name} class="glass-input block w-full rounded-xl px-4 py-3 sm:text-sm transition-colors" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-gray-300 mb-1.5" for="project-repo">Repository URL</label>
                  <input type="url" id="project-repo" bind:value={repo} class="glass-input block w-full rounded-xl px-4 py-3 sm:text-sm transition-colors" placeholder="https://github.com/user/repo (Optional)" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-gray-300 mb-1.5" for="project-branch">Branch</label>
                  <input type="text" id="project-branch" bind:value={branch} class="glass-input block w-full rounded-xl px-4 py-3 sm:text-sm transition-colors" />
                </div>
                
                {#if !isEditMode}
                  <div>
                    <label class="block text-sm font-medium text-gray-300 mb-1.5" for="project-file">Upload Project (.zip)</label>
                    <input type="file" id="project-file" accept=".zip" bind:this={fileInput} class="block w-full text-sm text-gray-400 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-white/10 file:text-white hover:file:bg-white/20 transition-all cursor-pointer" />
                  </div>
                {/if}
                
                {#if errorMsg}
                  <div class="text-sm text-red-400 bg-red-500/10 border border-red-500/20 p-4 rounded-xl">
                    {errorMsg}
                  </div>
                {/if}
              </form>
            {/if}
          </div>


          <div class="flex flex-shrink-0 justify-end px-6 py-5 border-t border-white/5 bg-surface-950">
            <button type="button" class="rounded-xl border border-white/10 bg-transparent py-2.5 px-5 text-sm font-medium text-gray-300 hover:bg-white/5 hover:text-white focus:outline-none transition-all cursor-pointer" onclick={onClose}>
              Cancel
            </button>
            <button type="button" onclick={handleSubmit} disabled={loading} class="ml-4 inline-flex justify-center rounded-xl border border-transparent bg-brand-600 py-2.5 px-6 text-sm font-bold text-white shadow-lg hover:bg-brand-500 focus:outline-none transition-all cursor-pointer disabled:opacity-50">
              {loading ? 'Saving...' : 'Save Project'}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
