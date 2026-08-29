<script lang="ts">
  import { onMount } from 'svelte';
  import { useChatHistoryQuery, useSendChatMessageMutation } from '../services/queries';
  import { queryClient } from '../services/queryClient';

  let { deploymentId }: { deploymentId: string } = $props();

  let chatInput = $state('');
  let fileInput: HTMLInputElement;
  let attachedFileName = $state('');
  let chatContainer: HTMLDivElement;

  const chatQuery = useChatHistoryQuery(() => deploymentId);
  const sendMutation = useSendChatMessageMutation();

  function updateFileName() {
    if (fileInput && fileInput.files && fileInput.files.length > 0) {
      attachedFileName = fileInput.files[0].name;
    } else {
      attachedFileName = '';
    }
  }

  function formatMessageContent(content: string) {
    // 1. Escape HTML
    let html = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    // 2. Parse functions: function=some_func> -> [some_func]
    html = html.replace(/function=(\w+)&gt;/g, '<span class="text-indigo-400 font-medium">[$1]</span> ');

    // 3. Parse bold text: **text** -> <strong>text</strong>
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');

    // 4. Parse inline code: `code` -> <code class="bg-black/35 px-1.5 py-0.5 rounded font-mono text-xs text-indigo-300 border border-white/5">code</code>
    html = html.replace(/`([^`]+)`/g, '<code class="bg-black/35 px-1.5 py-0.5 rounded font-mono text-xs text-indigo-300 border border-white/5">$1</code>');

    // 5. Parse markdown links: [text](url) -> <a href="url" target="_blank" class="text-brand-400 hover:underline">text</a>
    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g, '<a href="$2" target="_blank" class="text-brand-400 hover:underline inline-flex items-center gap-1 font-medium">$1</a>');

    // 6. Convert newlines to breaks
    html = html.replace(/\n/g, '<br />');

    return html;
  }

  function extractUrls(content: string) {
    const markdownLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g;
    const plainUrlRegex = /(?<!\]\()(https?:\/\/[^\s]+)/g;
    
    const urls: { text: string; url: string; isDeployment: boolean }[] = [];
    
    // Extract markdown links
    let match;
    const tempContent = content;
    
    while ((match = markdownLinkRegex.exec(tempContent)) !== null) {
      const text = match[1];
      const url = match[2];
      const isDeployment = url.includes('.localhost') || url.includes('localhost:') || url.includes('127.0.0.1');
      urls.push({ text, url, isDeployment });
    }
    
    // Extract plain URLs
    while ((match = plainUrlRegex.exec(tempContent)) !== null) {
      const url = match[1];
      const isDeployment = url.includes('.localhost') || url.includes('localhost:') || url.includes('127.0.0.1');
      urls.push({ text: url, url, isDeployment });
    }
    
    // Deduplicate by URL
    return Array.from(new Map(urls.map(item => [item.url, item])).values());
  }

  function getDomainName(urlStr: string) {
    try {
      return new URL(urlStr).hostname;
    } catch (e) {
      const match = urlStr.match(/^(?:https?:\/\/)?(?:www\.)?([^\/:\s]+)/i);
      return match ? match[1] : 'link';
    }
  }

  function downloadFile(url: string, filename: string) {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleSubmit() {
    const content = chatInput.trim();
    const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;

    if (!content && !hasFile) return;

    chatInput = '';

    const formData = new FormData();
    if (content) formData.append('content', content);
    if (hasFile && fileInput.files) formData.append('file', fileInput.files[0]);


    const optimisticMessage = {
      id: Math.random().toString(),
      deploymentId,
      sender: 'USER' as const,
      content: content,
      createdAt: new Date().toISOString(),
      attachments: hasFile ? [{
        id: 'opt',
        messageId: 'opt',
        fileName: fileInput.files![0].name,
        fileUrl: '',
        fileType: fileInput.files![0].type,
        createdAt: new Date().toISOString()
      }] : []
    };


    queryClient.setQueryData(['deploymentChat', deploymentId], (oldMsgs: any) => [...(oldMsgs || []), optimisticMessage]);
    scrollToBottom();


    if (fileInput) fileInput.value = '';
    attachedFileName = '';

    sendMutation.mutate({ deploymentId, formData }, {
      onError: (err: any) => {
        alert(err.message || 'Error sending message');

        queryClient.setQueryData(['deploymentChat', deploymentId], (oldMsgs: any) => 
          (oldMsgs || []).filter((m: any) => m.id !== optimisticMessage.id)
        );
      },
      onSuccess: () => {
        scrollToBottom();
      }
    });
  }

  function scrollToBottom() {
    if (chatContainer) {
      setTimeout(() => {
        chatContainer.scrollTop = chatContainer.scrollHeight;
      }, 10);
    }
  }

  onMount(() => {
    scrollToBottom();
  });

  $effect(() => {
    chatQuery.data;
    scrollToBottom();
  });
</script>

<div class="w-full h-full flex flex-col glass-panel rounded-2xl overflow-hidden shadow-2xl relative">

  <div class="px-5 py-4 border-b border-white/5 flex items-center gap-3 bg-white/[0.02]">
    <div class="relative">
      <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 p-[1px]">
        <div class="w-full h-full rounded-full bg-surface-900 flex items-center justify-center">
          <svg class="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
          </svg>
        </div>
      </div>
      <span class="absolute bottom-0 right-0 w-3 h-3 bg-brand-400 border-2 border-surface-900 rounded-full"></span>
    </div>
    <div>
      <h2 class="text-[15px] font-semibold text-white tracking-wide">AI Engine</h2>
      <p class="text-[11px] text-brand-400 font-medium uppercase tracking-wider">System Online</p>
    </div>
  </div>
  

  <div bind:this={chatContainer} class="flex-1 p-5 overflow-y-auto flex flex-col gap-5 scroll-smooth">
    {#if !chatQuery.data || chatQuery.data.length === 0}
      <div class="flex flex-col items-center justify-center h-full opacity-60">
        <svg class="w-12 h-12 text-gray-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
        </svg>
        <p class="text-sm text-gray-400 text-center max-w-[250px]">Start a conversation. Ask the AI to run commands or deploy.</p>
      </div>
    {:else}
      {#each chatQuery.data as message (message.id)}
        {@const isUser = message.sender === 'USER'}
        {@const isSystem = message.sender === 'SYSTEM'}
        {@const extractedUrls = extractUrls(message.content)}
        <div class="flex w-full {isUser ? 'justify-end' : 'justify-start'} animate-fade-in-up">
          <div class="max-w-[85%] flex flex-col {isUser ? 'items-end' : 'items-start'}">
            <span class="text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-wider pl-1">
              {isSystem ? 'System' : (isUser ? 'You' : 'AI Engine')}
            </span>
            <div class="px-4 py-3 {isUser ? 'glass-bubble-user text-white rounded-2xl rounded-tr-sm' : (isSystem ? 'bg-red-950/50 border border-red-500/30 text-red-200 rounded-2xl rounded-tl-sm' : 'glass-bubble-ai text-gray-200 rounded-2xl rounded-tl-sm')} text-[14px] leading-relaxed relative text-shadow-sm font-light">
              <div class="whitespace-pre-wrap word-break">
                {@html formatMessageContent(message.content)}
              </div>
              
              {#if message.attachments && message.attachments.length > 0}
                <div class="mt-3 grid grid-cols-1 gap-2 w-full min-w-[240px] max-w-md">
                  {#each message.attachments as att}
                    {@const isImage = att.fileType.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp)$/i.test(att.fileName)}
                    {#if isImage}
                      <div class="glass-card rounded-xl p-2 flex flex-col gap-2 group/img border border-white/10 hover:border-brand-500/30 transition-all duration-300">
                        <div class="relative rounded-lg overflow-hidden bg-black/20 aspect-video max-h-40 flex items-center justify-center">
                          <img src={att.fileUrl} alt={att.fileName} class="w-full h-full object-cover group-hover/img:scale-102 transition-transform duration-300" />
                          <div class="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <a href={att.fileUrl} target="_blank" class="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white backdrop-blur-sm transition-all" title="View Full Image">
                              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </a>
                            <button onclick={() => downloadFile(att.fileUrl, att.fileName)} class="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white backdrop-blur-sm transition-all cursor-pointer" title="Download">
                              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        <div class="flex items-center justify-between px-1 text-xs">
                          <span class="text-gray-300 font-medium truncate max-w-[80%]" title={att.fileName}>{att.fileName}</span>
                          <span class="text-gray-500 uppercase text-[9px] font-bold">{att.fileType.split('/')[1] || 'image'}</span>
                        </div>
                      </div>
                    {:else}
                      <div class="glass-card rounded-xl p-3 flex items-center justify-between gap-3 border border-white/10 hover:border-brand-500/30 transition-all duration-300 group/file">
                        <div class="flex items-center gap-3 truncate">
                          <div class="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center text-gray-400 group-hover/file:bg-brand-500/10 group-hover/file:text-brand-400 transition-colors">
                            {#if att.fileName.endsWith('.zip')}
                              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                              </svg>
                            {:else}
                              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                            {/if}
                          </div>
                          <div class="truncate">
                            <p class="text-xs font-semibold text-white truncate max-w-[200px]" title={att.fileName}>{att.fileName}</p>
                            <p class="text-[10px] text-gray-500 uppercase tracking-wider">{att.fileName.split('.').pop() || 'file'}</p>
                          </div>
                        </div>
                        <button 
                          onclick={() => downloadFile(att.fileUrl, att.fileName)} 
                          class="p-2 rounded-lg bg-white/5 hover:bg-brand-500/20 text-gray-300 hover:text-brand-400 border border-white/5 hover:border-brand-500/20 transition-all cursor-pointer"
                          title="Download file"
                        >
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                        </button>
                      </div>
                    {/if}
                  {/each}
                </div>
              {/if}

              {#if extractedUrls.length > 0}
                <div class="mt-3 grid grid-cols-1 gap-2.5 w-full min-w-[240px] max-w-md">
                  {#each extractedUrls as item}
                    {#if item.isDeployment}
                      <a 
                        href={item.url} 
                        target="_blank" 
                        class="glass-card rounded-xl p-3 border border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-950/10 hover:bg-emerald-950/20 transition-all duration-300 flex items-center justify-between gap-3 group/link cursor-pointer shadow-lg shadow-emerald-950/20 animate-pulse-slow"
                      >
                        <div class="flex items-center gap-3 truncate">
                          <div class="relative flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-400">
                            <svg class="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            <span class="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border border-surface-900 animate-ping"></span>
                            <span class="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border border-surface-900"></span>
                          </div>
                          <div class="truncate">
                            <p class="text-xs font-bold text-white flex items-center gap-1.5">
                              Application Live
                              <span class="inline-flex px-1.5 py-0.5 text-[8px] bg-emerald-500/20 text-emerald-400 rounded-full uppercase tracking-wider font-extrabold animate-pulse">Running</span>
                            </p>
                            <p class="text-[10px] text-emerald-400/80 truncate font-mono max-w-[200px]" title={item.url}>{item.url.replace(/^https?:\/\//, '')}</p>
                          </div>
                        </div>
                        <div class="flex items-center text-xs font-semibold text-emerald-400 group-hover/link:translate-x-0.5 transition-transform flex-shrink-0">
                          Open App
                          <svg class="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                          </svg>
                        </div>
                      </a>
                    {:else}
                      <a 
                        href={item.url} 
                        target="_blank" 
                        class="glass-card rounded-xl p-3 border border-white/10 hover:border-brand-500/30 transition-all duration-300 flex items-center justify-between gap-3 group/link cursor-pointer"
                      >
                        <div class="flex items-center gap-3 truncate">
                          <div class="flex items-center justify-center w-10 h-10 rounded-lg bg-brand-500/10 text-brand-400">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </div>
                          <div class="truncate">
                            <p class="text-xs font-bold text-white truncate max-w-[200px]">{item.text === item.url ? 'Web Link' : item.text}</p>
                            <p class="text-[10px] text-gray-500 truncate font-mono max-w-[200px]">{getDomainName(item.url)}</p>
                          </div>
                        </div>
                        <div class="flex items-center text-xs font-semibold text-brand-400 group-hover/link:translate-x-0.5 transition-transform flex-shrink-0">
                          Visit
                          <svg class="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                          </svg>
                        </div>
                      </a>
                    {/if}
                  {/each}
                </div>
              {/if}
            </div>
          </div>
        </div>
      {/each}

      {#if sendMutation.isPending}

        <div class="flex w-full justify-start animate-fade-in-up mt-2">
          <div class="max-w-[85%] flex flex-col items-start">
            <span class="text-[10px] font-semibold text-gray-500 mb-1.5 uppercase tracking-wider pl-1">AI Engine</span>
            <div class="px-4 py-3 glass-bubble-ai text-gray-200 rounded-2xl rounded-tl-sm text-[14px] leading-relaxed relative text-shadow-sm font-light flex items-center gap-2">
              <div class="flex gap-1">
                <div class="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" style="animation-delay: 0ms"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" style="animation-delay: 150ms"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" style="animation-delay: 300ms"></div>
              </div>
              <span class="text-xs text-gray-400 ml-2">Processing...</span>
            </div>
          </div>
        </div>
      {/if}
    {/if}
  </div>


  <div class="p-4 border-t border-white/5 bg-white/[0.02]">
    <form class="relative group" onsubmit={e => { e.preventDefault(); handleSubmit(); }}>
      <div class="absolute -inset-0.5 bg-gradient-to-r from-brand-500 to-indigo-500 rounded-xl opacity-20 group-focus-within:opacity-50 blur transition duration-300"></div>
      <div class="relative flex items-center bg-surface-900 rounded-xl p-1 shadow-inner border border-white/10">
        
        <label for="chat-file" class="cursor-pointer p-2.5 text-gray-400 hover:text-white transition-colors ml-1">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path>
          </svg>
        </label>
        <input type="file" id="chat-file" bind:this={fileInput} class="hidden" onchange={updateFileName} />
        
        <input type="text" bind:value={chatInput} class="flex-1 bg-transparent border-none text-sm text-white placeholder-gray-500 px-2 py-3 outline-none focus:ring-0" placeholder="Message AI..." />
        
        <button type="submit" aria-label="Send message" disabled={sendMutation.isPending} class="mr-1 p-2 bg-white text-surface-950 rounded-lg hover:bg-gray-200 transition-colors shadow-sm disabled:opacity-50 cursor-pointer">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path>
          </svg>
        </button>
      </div>
      
      {#if attachedFileName}
        <div class="absolute -top-8 left-2 text-[11px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-1 rounded backdrop-blur-md">
          {attachedFileName}
        </div>
      {/if}
    </form>
  </div>
</div>
