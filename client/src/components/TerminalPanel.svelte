<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { Terminal } from 'xterm';
  import { FitAddon } from 'xterm-addon-fit';
  import { socketService } from '../services/socket';
  import { useDeploymentDetailsQuery } from '../services/queries';
  import { queryClient } from '../services/queryClient';
  import 'xterm/css/xterm.css';

  let { deploymentId }: { deploymentId: string } = $props();

  let terminalContainer: HTMLDivElement;
  let term: Terminal;
  let fitAddon: FitAddon;
  let isTerminalInteractive = $state(false);
  let terminalStatus = $state('INIT');
  let badgeClass = $state('text-gray-500');
  let showConnectBtn = $state(false);
  let showOpenAppLink = $state(false);
  let appUrl = $state('');

  const deploymentQuery = useDeploymentDetailsQuery(() => deploymentId);

  function handleConnect() {
    socketService.startTerminal(deploymentId, term.cols, term.rows);
  }

  function resizeTerminal() {
    if (fitAddon && term) {
      fitAddon.fit();
      if (isTerminalInteractive) {
        socketService.sendTerminalResize(term.cols, term.rows);
      }
    }
  }

  onMount(() => {

    term = new Terminal({
      theme: {
        background: 'transparent',
        foreground: '#e2e8f0',
        cursor: '#38bdf8',
        selectionBackground: 'rgba(56, 189, 248, 0.3)',
        black: '#000000',
        red: '#f87171',
        green: '#4ade80',
        yellow: '#facc15',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#f8fafc',
      },
      fontFamily: '"Fira Code", monospace',
      fontSize: 14,
      lineHeight: 1.2,
      cursorBlink: true
    });

    fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalContainer);
    fitAddon.fit();


    window.addEventListener('resize', resizeTerminal);


    socketService.on('connect', () => {
      terminalStatus = 'STREAMING';
      badgeClass = 'text-blue-400 font-semibold';
      socketService.joinDeployment(deploymentId);
      showConnectBtn = true;
    });

    socketService.on('disconnect', () => {
      terminalStatus = 'DISCONNECTED';
      badgeClass = 'text-red-400 font-semibold';
      isTerminalInteractive = false;
    });

    socketService.on('deployment:logs:initial', (logs: any[]) => {
      term.clear();
      logs.forEach((log) => {
        term.writeln(`\x1b[38;5;244m${(log.message || '').replace(/\n/g, '\r\n')}\x1b[0m`);
      });
      term.scrollToBottom();
    });

    socketService.on('deployment:log', (log: any) => {
      term.writeln(`\x1b[38;5;244m${(log.message || '').replace(/\n/g, '\r\n')}\x1b[0m`);
      term.scrollToBottom();
      if (log.message && log.message.includes('Deployment is READY')) {
        socketService.startTerminal(deploymentId, term.cols, term.rows);
        appUrl = 'http://' + deploymentId.replace(/-/g, '') + '.localhost';
        showOpenAppLink = true;
        queryClient.setQueryData(['deployment', deploymentId], (old: any) => {
          if (old) {
            return { ...old, status: 'RUNNING', deployedUrl: appUrl };
          }
          return old;
        });
      }
    });

    socketService.on('terminalOutput', (data: string) => {
      if (!isTerminalInteractive) {
        isTerminalInteractive = true;
        terminalStatus = 'SSH ACTIVE';
        badgeClass = 'text-green-400 font-semibold';
        showConnectBtn = false;
      }
      term.write(data);
      term.scrollToBottom();
    });


    term.onData((input) => {
      if (isTerminalInteractive) {
        socketService.sendTerminalInput(input);
      }
    });


    socketService.joinDeployment(deploymentId);


    const socket = socketService.connect();
    if (socket.connected) {
      terminalStatus = 'STREAMING';
      badgeClass = 'text-blue-400 font-semibold';
      showConnectBtn = true;
    }


    setTimeout(() => {
      fitAddon.fit();
    }, 100);
  });

  onDestroy(() => {
    window.removeEventListener('resize', resizeTerminal);
    socketService.off('connect', () => {});
    socketService.off('disconnect', () => {});
    socketService.off('deployment:logs:initial', () => {});
    socketService.off('deployment:log', () => {});
    socketService.off('terminalOutput', () => {});
    socketService.clearListeners();
    socketService.disconnect();
  });
</script>

<div class="flex-1 flex flex-col glass-panel rounded-2xl overflow-hidden shadow-2xl relative border border-white/5 h-full">

  <div class="h-12 bg-white/[0.03] border-b border-white/5 flex items-center px-4 justify-between select-none">
    <div class="flex items-center gap-6">
      <div class="flex gap-2">
        <div class="w-3 h-3 rounded-full bg-[#ff5f56] border border-[#e0443e]"></div>
        <div class="w-3 h-3 rounded-full bg-[#ffbd2e] border border-[#dea123]"></div>
        <div class="w-3 h-3 rounded-full bg-[#27c93f] border border-[#1aab29]"></div>
      </div>
      <span class="text-[12px] font-medium text-gray-400 flex items-center gap-2">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
        </svg>
        bash — root@shippl
      </span>
    </div>
    
    <div class="flex items-center gap-3">
      {#if showOpenAppLink || deploymentQuery.data?.deployedUrl}
        <a 
          href={deploymentQuery.data?.deployedUrl || appUrl} 
          target="_blank" 
          class="text-[11px] font-semibold text-brand-400 hover:underline flex items-center gap-1"
        >
          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
          </svg>
          OPEN APP
        </a>
      {/if}
      
      {#if showConnectBtn && !isTerminalInteractive}
        <button 
          onclick={handleConnect}
          class="text-[11px] font-semibold bg-brand-500/20 text-brand-400 hover:bg-brand-500/30 px-3 py-1 rounded transition-colors cursor-pointer"
        >
          CONNECT SSH
        </button>
      {/if}
      
      <div class="flex items-center gap-1.5 text-[11px] {badgeClass}">
        <div class="w-2 h-2 rounded-full currentColor bg-current"></div> 
        {terminalStatus}
      </div>
    </div>
  </div>
  
  <div class="flex-1 bg-[#090b10]/80 p-2 relative h-[calc(100%-3rem)]">
    <div bind:this={terminalContainer} class="w-full h-full relative overflow-hidden px-2 pt-1"></div>
  </div>
</div>
