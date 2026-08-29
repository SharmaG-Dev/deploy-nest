<script lang="ts">
  import { isAuthenticated } from '../stores/auth';
  import Navbar from '../components/Navbar.svelte';
</script>

<div class="bg-surface-950 font-sans antialiased text-gray-100 selection:bg-brand-500/30 overflow-x-hidden relative min-h-screen">

  <div class="fixed inset-0 z-0 pointer-events-none">
    <div class="absolute inset-0 bg-grid opacity-50 [mask-image:linear-gradient(180deg,black,transparent)]"></div>
    <div class="absolute top-0 left-1/4 w-[500px] h-[500px] bg-brand-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
    <div class="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-indigo-500/10 rounded-full blur-[120px] mix-blend-screen"></div>
  </div>

  <Navbar />


  <section class="relative z-10 pt-40 pb-20 px-4 flex flex-col items-center justify-center text-center min-h-[90vh]">
    <div class="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-brand-300 bg-brand-500/10 rounded-full border border-brand-500/20 mb-8 animate-fade-in-up backdrop-blur-md">
      <span class="relative flex h-2 w-2">
        <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-400 opacity-75"></span>
        <span class="relative inline-flex rounded-full h-2 w-2 bg-brand-500"></span>
      </span>
      Shippl v2.0 is now live
    </div>
    
    <h1 class="text-5xl md:text-7xl lg:text-8xl font-extrabold tracking-tight mb-8 max-w-5xl leading-[1.1] animate-fade-in-up" style="animation-delay: 100ms;">
      Ship your code in <br/> 
      <span class="bg-gradient-to-r from-brand-400 via-indigo-400 to-purple-400 text-gradient">seconds</span>, not hours.
    </h1>
    
    <p class="text-lg md:text-xl text-gray-400 max-w-2xl mb-12 animate-fade-in-up font-light" style="animation-delay: 200ms;">
      The ultimate deployment infrastructure for modern developers. Connect your repository, get an AI assistant, and push to production instantly.
    </p>
    
    <div class="flex flex-col sm:flex-row gap-4 animate-fade-in-up" style="animation-delay: 300ms;">
      {#if $isAuthenticated}
        <a href="#/dashboard" class="px-8 py-4 text-base font-bold text-white bg-gradient-to-r from-brand-500 to-indigo-600 rounded-xl shadow-[0_0_30px_-5px_rgba(56,189,248,0.5)] hover:shadow-[0_0_40px_-5px_rgba(56,189,248,0.7)] hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2">
          Go to Dashboard
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
        </a>
      {:else}
        <a href="#/auth" class="px-8 py-4 text-base font-bold text-white bg-gradient-to-r from-brand-500 to-indigo-600 rounded-xl shadow-[0_0_30px_-5px_rgba(56,189,248,0.5)] hover:shadow-[0_0_40px_-5px_rgba(56,189,248,0.7)] hover:scale-105 transition-all duration-300 flex items-center justify-center gap-2">
          Start Deploying Free
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
        </a>
      {/if}
      <a href="#features" class="px-8 py-4 text-base font-semibold text-white glass-card rounded-xl hover:bg-white/5 transition-all duration-300">
        Explore Features
      </a>
    </div>


    <div class="mt-20 w-full max-w-4xl mx-auto glass-card rounded-2xl overflow-hidden border border-white/10 shadow-2xl animate-fade-in-up animate-float" style="animation-delay: 400ms;">
      <div class="h-10 bg-white/[0.02] border-b border-white/5 flex items-center px-4 gap-2">
        <div class="w-3 h-3 rounded-full bg-[#ff5f56]"></div>
        <div class="w-3 h-3 rounded-full bg-[#ffbd2e]"></div>
        <div class="w-3 h-3 rounded-full bg-[#27c93f]"></div>
      </div>
      <div class="p-6 text-left font-mono text-sm leading-relaxed bg-[#05050a]/80">
        <div class="text-brand-400">$ shippl init</div>
        <div class="text-gray-300 mt-1">Initializing workspace... <span class="text-green-400">Done</span></div>
        <div class="text-brand-400 mt-3">$ shippl deploy --production</div>
        <div class="text-gray-300 mt-1">Building assets... <span class="text-green-400">Done (1.2s)</span></div>
        <div class="text-gray-300 mt-1">Provisioning SSL... <span class="text-green-400">Done (0.4s)</span></div>
        <div class="text-gray-300 mt-1">Routing traffic... <span class="text-green-400">Done (0.1s)</span></div>
        <div class="text-indigo-400 mt-4 font-bold">🚀 Deployment successful!</div>
        <div class="text-gray-400 mt-1">Live at: https://your-app.shippl.dev</div>
        <div class="w-3 h-5 bg-brand-400 animate-pulse mt-2"></div>
      </div>
    </div>
  </section>


  <section id="features" class="relative z-10 py-24 bg-surface-900/50 border-y border-white/5">
    <div class="max-w-7xl mx-auto px-6">
      <div class="text-center mb-16">
        <h2 class="text-3xl md:text-5xl font-bold mb-4">Everything you need to scale</h2>
        <p class="text-gray-400 text-lg max-w-2xl mx-auto font-light">Shippl abstracts away the complexity of infrastructure so you can focus on writing great code.</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">

        <div class="glass-card p-8 rounded-2xl hover:-translate-y-2 transition-transform duration-300 group">
          <div class="w-12 h-12 rounded-xl bg-brand-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
            <svg class="w-6 h-6 text-brand-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
          </div>
          <h3 class="text-xl font-bold mb-3">Lightning Fast Builds</h3>
          <p class="text-gray-400 text-sm leading-relaxed">Our globally distributed edge network ensures your code goes from commit to live in milliseconds.</p>
        </div>

        <div class="glass-card p-8 rounded-2xl hover:-translate-y-2 transition-transform duration-300 group">
          <div class="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
            <svg class="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
          </div>
          <h3 class="text-xl font-bold mb-3">AI Co-Pilot</h3>
          <p class="text-gray-400 text-sm leading-relaxed">Stuck on a configuration? Our built-in AI Deployer analyzes your logs and fixes errors automatically.</p>
        </div>

        <div class="glass-card p-8 rounded-2xl hover:-translate-y-2 transition-transform duration-300 group">
          <div class="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
            <svg class="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
          </div>
          <h3 class="text-xl font-bold mb-3">Interactive Terminal</h3>
          <p class="text-gray-400 text-sm leading-relaxed">Access a full interactive SSH terminal directly from your browser. Full control over your environment.</p>
        </div>
      </div>
    </div>
  </section>


  <section id="how-it-works" class="relative z-10 py-24">
    <div class="max-w-7xl mx-auto px-6">
      <div class="flex flex-col md:flex-row items-center gap-16">
        <div class="w-full md:w-1/2">
          <h2 class="text-3xl md:text-5xl font-bold mb-6">From repo to production in 3 clicks.</h2>
          <p class="text-gray-400 text-lg mb-8 font-light">Stop fighting with YAML configs and Dockerfiles. Shippl automatically detects your framework, configures the environment, and deploys.</p>
          
          <div class="space-y-6">
            <div class="flex gap-4">
              <div class="flex-shrink-0 w-8 h-8 rounded-full bg-brand-500/20 text-brand-400 flex items-center justify-center font-bold">1</div>
              <div>
                <h4 class="text-lg font-bold mb-1">Connect GitHub</h4>
                <p class="text-sm text-gray-400">Link your repository securely. We only ask for the permissions we absolutely need.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">2</div>
              <div>
                <h4 class="text-lg font-bold mb-1">Configure & Build</h4>
                <p class="text-sm text-gray-400">Shippl auto-detects Next.js, NestJS, React, and 30+ other frameworks.</p>
              </div>
            </div>
            <div class="flex gap-4">
              <div class="flex-shrink-0 w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">3</div>
              <div>
                <h4 class="text-lg font-bold mb-1">Go Live</h4>
                <p class="text-sm text-gray-400">Your app is instantly deployed to our edge network with a free SSL certificate.</p>
              </div>
            </div>
          </div>
        </div>
        <div class="w-full md:w-1/2 relative">
          <div class="absolute inset-0 bg-gradient-to-tr from-brand-500 to-indigo-500 rounded-2xl blur-2xl opacity-20"></div>
          <img src="https://images.unsplash.com/photo-1555066931-4365d14bab8c?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80" alt="Code interface" class="rounded-2xl border border-white/10 relative z-10 shadow-2xl grayscale hover:grayscale-0 transition-all duration-500">
        </div>
      </div>
    </div>
  </section>


  <section id="testimonials" class="relative z-10 py-24 bg-surface-900/50 border-y border-white/5 overflow-hidden">
    <div class="max-w-7xl mx-auto px-6 text-center mb-12">
      <h2 class="text-3xl md:text-4xl font-bold">Loved by developers worldwide</h2>
    </div>
    

    <div class="flex w-full overflow-hidden relative">
      <div class="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-surface-900 to-transparent z-10"></div>
      <div class="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-surface-900 to-transparent z-10"></div>
      
      <div class="flex animate-marquee whitespace-nowrap gap-6 py-4 px-3">

        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"Shippl completely changed how our team ships code. The AI deployer saved us hours of debugging Docker issues."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Alex Rivera</h5><p class="text-xs text-gray-500">CTO @ TechFlow</p></div>
          </div>
        </div>
        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"I migrated 15 microservices to Shippl in one afternoon. The interactive terminal is an absolute game-changer."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Sarah Chen</h5><p class="text-xs text-gray-500">Lead Backend Dev</p></div>
          </div>
        </div>
        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"Vercel was great for frontend, but Shippl is the only platform that handles my heavy NestJS backends flawlessly."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Mike Johnson</h5><p class="text-xs text-gray-500">Fullstack Indie Hacker</p></div>
          </div>
        </div>
        

        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"Shippl completely changed how our team ships code. The AI deployer saved us hours of debugging Docker issues."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Alex Rivera</h5><p class="text-xs text-gray-500">CTO @ TechFlow</p></div>
          </div>
        </div>
        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"I migrated 15 microservices to Shippl in one afternoon. The interactive terminal is an absolute game-changer."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Sarah Chen</h5><p class="text-xs text-gray-500">Lead Backend Dev</p></div>
          </div>
        </div>
        <div class="glass-card p-6 rounded-xl w-80 flex-shrink-0 whitespace-normal">
          <div class="flex text-yellow-400 mb-3">★★★★★</div>
          <p class="text-gray-300 text-sm mb-4">"Vercel was great for frontend, but Shippl is the only platform that handles my heavy NestJS backends flawlessly."</p>
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-full bg-gray-700"></div>
            <div><h5 class="text-sm font-bold">Mike Johnson</h5><p class="text-xs text-gray-500">Fullstack Indie Hacker</p></div>
          </div>
        </div>
      </div>
    </div>
  </section>


  <footer class="relative z-10 bg-surface-950 pt-20 pb-10 px-6 border-t border-white/5">
    <div class="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
      <div class="col-span-1 md:col-span-2">
        <div class="flex items-center gap-2 mb-4">
          <span class="text-3xl text-white pb-1 pr-1" style="font-family: 'Pacifico', cursive;">Shippl</span>
        </div>
        <p class="text-gray-400 text-sm max-w-sm mb-6">The deployment infrastructure for the next generation of builders. Stop configuring, start shipping.</p>
      </div>
      <div>
        <h4 class="font-bold text-white mb-4">Product</h4>
        <ul class="space-y-2 text-sm text-gray-400">
          <li><a href="#features" class="hover:text-brand-400 transition-colors">Features</a></li>
          <li><a href="#how-it-works" class="hover:text-brand-400 transition-colors">Integrations</a></li>
          <li><a href="#/" class="hover:text-brand-400 transition-colors">Pricing</a></li>
          <li><a href="#/" class="hover:text-brand-400 transition-colors">Changelog</a></li>
        </ul>
      </div>
      <div>
        <h4 class="font-bold text-white mb-4">Legal</h4>
        <ul class="space-y-2 text-sm text-gray-400">
          <li><a href="#/" class="hover:text-brand-400 transition-colors">Privacy Policy</a></li>
          <li><a href="#/" class="hover:text-brand-400 transition-colors">Terms of Service</a></li>
          <li><a href="#/" class="hover:text-brand-400 transition-colors">Security</a></li>
        </ul>
      </div>
    </div>
    <div class="max-w-7xl mx-auto pt-8 border-t border-white/5 text-center text-sm text-gray-500 flex flex-col md:flex-row justify-between items-center gap-4">
      <p>&copy; 2026 Shippl Inc. All rights reserved.</p>
      <div class="flex gap-4">
        <a href="#/" class="hover:text-white transition-colors">Twitter</a>
        <a href="#/" class="hover:text-white transition-colors">GitHub</a>
        <a href="#/" class="hover:text-white transition-colors">Discord</a>
      </div>
    </div>
  </footer>
</div>
