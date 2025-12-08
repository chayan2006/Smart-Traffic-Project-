        // --- FIREBASE SETUP ---
        import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
        import { getFirestore, collection, onSnapshot, doc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

        const firebaseConfig = {
            apiKey: "AIzaSyAdTEynh9cdPUVQDROtZ5At0bGKrM0VNy0",
            authDomain: "smart-traffic-system-8af84.firebaseapp.com",
            projectId: "smart-traffic-system-8af84",
            storageBucket: "smart-traffic-system-8af84.firebasestorage.app",
            messagingSenderId: "803572430441",
            appId: "1:803572430441:web:3358e43508de9d08e594f8",
            measurementId: "G-DZ2WLSZT6Q"
        };

        // Initialize Firebase
        const app = initializeApp(firebaseConfig);
        const db = getFirestore(app);


        // --- CORE SCRIPT ---
        document.addEventListener('DOMContentLoaded', () => {

            // --- State Management ---
            let state = {
                activePage: 'Dashboard',
                notifications: [],
                mapInitialized: false, // Tracks if Google Maps script callback has run
                simulationConfig: {
                    isActive: false,
                    closedRoutes: [],
                },
                dashboard: {
                    activeNode: null,
                    // Ab yeh data Firebase se aayega, isliye isko initial state se khali kar sakte hain.
                    nodes: [],
                    anomalies: [
                        "Unusual vehicle stoppage on Main St.",
                        "Sudden drop in speed on Highway 4.",
                        "Traffic light malfunction reported at Elm & 5th.",
                        "Debris reported on Western Expressway.",
                        "Higher than normal traffic volume near City Stadium."
                    ],
                },
                systemStats: { // New state for holding live stats
                    weather_temp: 24,
                    weather_desc: "Clear",
                    ai_insight: "System operating normally."
                },
                analytics: {
                    playbackHour: 6,
                    isPlaying: false,
                },
                admin: {
                    activeTab: 'System Controls',
                    duration: 45,
                    activeEvent: 'Normal',
                    aiPriority: 'Minimize Wait Times',
                    selectedIntersection: null,
                    intersectionStatusMessage: '',
                    scheduledEvents: [], // Yeh bhi Firebase se aa sakta hai, but abhi frontend mein rakhte hain
                    systemLog: [
                        { time: '14:05:12', action: 'Rerouted 5% of traffic from Bridge B due to predicted congestion.' },
                        { time: '14:02:31', action: 'Increased green light duration on Oak St by 10s.' },
                        { time: '13:58:04', action: 'Detected minor anomaly near Industrial Park, monitoring.' },
                        { time: '13:55:22', action: 'System nominal. All parameters within expected range.' },
                    ]
                }
            };

            // --- Data (Ab inki zaroorat kam hai, kyunki data Firebase se aayega) ---
            const historicalData = {
                0: [1, 2, 3, 2, 3, 4, 5, 4, 3, 2, 1, 1], 6: [4, 6, 8, 5, 7, 9, 10, 8, 6, 5, 7, 8], 12: [8, 9, 10, 9, 8, 7, 6, 7, 8, 9, 10, 9], 18: [10, 9, 8, 9, 10, 9, 8, 7, 6, 5, 4, 5]
            };

            const navItems = ['Dashboard', 'Analytics', 'Admin Control', 'About'];
            const adminTabs = ['System Controls', 'Event Management', 'Intersection Override', 'AI Log'];
            const eventTypes = ['Normal', 'Accident', 'Roadwork', 'Sporting Event', 'VIP Movement'];
            const aiPriorities = ['Minimize Wait Times', 'Maximize Throughput', 'Prioritize Public Transport', 'Reduce Emissions'];


            // --- SVG Icon Components (as functions returning strings) ---
            const TrafficLightIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C9.24 2 7 4.24 7 7v10c0 2.76 2.24 5 5 5s5-2.24 5-5V7c0-2.76-2.24-5-5-5zM12 4c1.65 0 3 1.35 3 3v10c0 1.65-1.35 3-3 3s-3-1.35-3-3V7c0-1.65 1.35-3 3-3z"/><circle cx="12" cy="7" r="1.5" class="text-red-500 animate-pulse-red" /><circle cx="12" cy="12" r="1.5" class="text-yellow-500 animate-pulse-yellow" /><circle cx="12" cy="17" r="1.5" class="text-green-500 animate-pulse-green" /></svg>`;
            const AIGearIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-4" /><path d="M12 14V4" /><path d="M12 4H8" /><path d="M12 4h4" /><path d="M19 13.3a9 9 0 1 1-14 0" /><path d="M19.1 14.8a2 2 0 0 1-2.2 2.2" /><path d="M7.1 14.8a2 2 0 0 0-2.2 2.2" /><path d="M4.9 9.2a2 2 0 0 1 2.2-2.2" /><path d="M16.9 9.2a2 2 0 0 0 2.2-2.2" /></svg>`;
            const ChartIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" /></svg>`;
            const AdminIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>`;
            const InfoIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
            const WeatherIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12h1m8-9v1m8.657 2.343l-.707.707M12 21v-1m-6.657-2.343l.707-.707M12 3a9 9 0 100 18 9 9 0 000-18z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8a4 4 0 100 8 4 4 0 000-8z" /></svg>`;
            const CalendarIcon = (className) => `<svg class="${className}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>`;
            const mobileIcons = [TrafficLightIcon("w-6 h-6 mx-auto mb-1"), ChartIcon("w-6 h-6 mx-auto mb-1"), AdminIcon("w-6 h-6 mx-auto mb-1"), InfoIcon("w-6 h-6 mx-auto mb-1")];

            // --- DOM Elements ---
            const pageContent = document.getElementById('page-content');
            const desktopNav = document.getElementById('desktop-nav');
            const mobileNav = document.getElementById('mobile-nav');
            const notificationArea = document.getElementById('notification-area');

            // --- Google Map Variables ---
            let map = null; // Store map object globally, initialize as null
            let markers = [];
            let googleMapsScriptLoaded = false; // Flag to ensure script loads only once


            // --- Page Render Functions ---
            const renderDashboardPage = () => {
                const isVisible = state.activePage === 'Dashboard';

                // Data calculation moved to updateDashboardData for efficiency

                const nodePopupHTML = state.dashboard.activeNode ? `
            <div class="node-popup absolute p-4 bg-slate-900/80 backdrop-blur-md border border-cyan-500/50 rounded-lg shadow-lg animate-fade-in-up text-sm"
                 style="top: 50%; left: 50%; transform: translate(-50%, -120%); z-index: 10; animation-duration: 0.3s;">
                <button id="close-popup" class="absolute top-1 right-1 text-slate-400 hover:text-white">&times;</button>
                <h4 class="font-bold text-cyan-300 mb-2">${state.dashboard.activeNode.name}</h4>
                <p><span class="text-slate-400">Avg. Wait:</span> ${state.dashboard.activeNode.wait.toFixed(1)} min</p>
                <p><span class="text-slate-400">Vehicle Queue:</span> ${state.dashboard.activeNode.queue}</p>
            </div>` : '';

                // Initial HTML structure for stats - values will be updated by updateDashboardData
                return `
            <div class="page transition-opacity duration-700 ${isVisible ? 'opacity-100' : 'opacity-0'}" style="${isVisible ? 'display: block;' : ''}">
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <!-- Live Map -->
                    <div class="lg:col-span-2 p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up">
                        <h3 class="text-xl font-bold text-cyan-300 mb-4">Live Traffic Map</h3>
                        <div id="live-map" class="relative w-full h-96 bg-slate-800/50 rounded-lg overflow-hidden border border-slate-700">
                             <!-- Google Map will be initialized here -->
                             ${nodePopupHTML} 
                        </div>
                    </div>

                    <!-- Stats and Alerts -->
                    <div class="space-y-6">
                        <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up" style="animation-delay: 200ms">
                            <h3 class="text-xl font-bold text-cyan-300 mb-4">Real-Time Statistics</h3>
                            <div class="space-y-4 text-lg">
                                <div class="flex justify-between items-center"><span class="text-slate-300">Total Vehicles:</span><span id="stats-total-vehicles" class="font-mono font-bold text-emerald-400 text-2xl">0</span></div>
                                <div class="flex justify-between items-center"><span class="text-slate-300">Congestion Level:</span><span id="stats-avg-congestion" class="font-mono font-bold text-yellow-400 text-2xl">0%</span></div>
                                <div class="flex justify-between items-center"><span class="text-slate-300">Average Speed:</span><span class="font-mono font-bold text-cyan-400 text-2xl">-- km/h</span></div>
                            </div>
                        </div>
                        <div class="p-6 bg-red-900/30 border border-red-500/50 rounded-2xl shadow-lg shadow-red-500/20 backdrop-blur-sm animate-alert-blink">
                            <h3 class="text-xl font-bold text-red-300 mb-2">Live Alert</h3>
                            <p class="text-red-200">Major congestion on Highway 4 due to an accident.</p>
                            <p class="mt-2 text-sm text-cyan-200 bg-cyan-900/30 p-2 rounded-md"><span class="font-bold">AI Suggestion:</span> Reroute 30% of traffic via Bridge B to reduce congestion by an estimated 22%.</p>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
                    <!-- Camera Feeds -->
                    <div class="lg:col-span-2 mt-0 animate-fade-in-up" style="animation-delay: 400ms">
                        <h3 class="text-xl font-bold text-cyan-300 mb-4">Live Camera Feeds</h3>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            ${[
                        "cctv_highway.png",
                        "cctv_intersection.png",
                        "cctv_jam.png",
                        "cctv_night.png"
                    ].map((src, i) => `
                                <div data-cam-id="${i + 1}" data-img-src="${src}" class="camera-feed group relative aspect-video bg-slate-800 border border-slate-700 rounded-lg overflow-hidden shadow-md hover:border-cyan-400 transition-all duration-300 cursor-pointer">
                                    <div class="w-full h-full overflow-hidden">
                                        <img src="${src}" alt="Live Feed" class="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity animate-pan-camera" style="animation-delay: -${i * 5}s;">
                                    </div>
                                    <div class="absolute inset-0 bg-slate-900/10 pointer-events-none"></div>
                                    
                                    <!-- Noise Overlay -->
                                    <div class="absolute inset-0 opacity-10 pointer-events-none mix-blend-overlay" style="background-image: url('data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E');"></div>
                                    
                                    <div class="absolute top-2 left-2 px-2 py-0.5 bg-black/60 rounded text-[10px] font-mono text-cyan-400 border border-cyan-500/30">CAM 0${i + 1}</div>
                                    <div class="absolute top-0 left-0 w-full h-0.5 bg-cyan-400/70 animate-scan-line" style="animation-delay: ${Math.random() * 5}s;"></div>
                                    <div class="absolute bottom-2 right-2 text-xs font-mono text-green-400 bg-black/50 px-2 py-1 rounded flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span> REC</div>
                                </div>`).join('')}
                        </div>
                    </div>

                    <div class="space-y-6">
                        <!-- Anomaly Detection -->
                        <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up" style="animation-delay: 500ms">
                            <h3 class="text-xl font-bold text-cyan-300 mb-4">AI Anomaly Detection Log</h3>
                            <div class="h-24 overflow-hidden relative">
                                <div id="anomaly-log" class="animate-scroll text-slate-300 space-y-2">
                                    ${state.dashboard.anomalies.map(anomaly => `<p class="text-sm">${anomaly}</p>`).join('')}
                                    ${state.dashboard.anomalies.map(anomaly => `<p class="text-sm">${anomaly}</p>`).join('')}
                                </div>
                            </div>
                        </div>

                        <!-- Weather & Events -->
                        <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up" style="animation-delay: 600ms">
                            <h3 class="text-xl font-bold text-cyan-300 mb-4">Contextual Factors</h3>
                            <div class="space-y-3">
                                <div id="weather-context-row" class="flex items-center gap-4">${WeatherIcon("w-6 h-6 text-yellow-300")} <div><p class="font-semibold text-slate-200">Live Weather</p><p class="text-sm text-slate-400">${state.systemStats.weather_desc}, ${state.systemStats.weather_temp}°C</p></div></div>
                                <div class="flex items-center gap-4">${CalendarIcon("w-6 h-6 text-cyan-300")} <div><p class="font-semibold text-slate-200">City Events</p><p class="text-sm text-slate-400">Marathon causing road closures downtown.</p></div></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
            };

            const renderAnalyticsPage = () => {
                const isVisible = state.activePage === 'Analytics';
                const hourKey = Math.floor(state.analytics.playbackHour / 6) * 6;
                const chartData = historicalData[hourKey];

                return `
            <div class="page transition-opacity duration-700 ${isVisible ? 'opacity-100' : 'opacity-0'}" style="${isVisible ? 'display: block;' : ''}">
                <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up mb-8">
                    <h3 class="text-xl font-bold text-cyan-300 mb-4 flex items-center">Historical Data Playback</h3>
                    <div class="flex items-center gap-4">
                        <button id="play-pause-btn" class="px-4 py-2 bg-teal-500/20 border border-teal-500 rounded-lg hover:bg-teal-500/40 transition">
                            ${state.analytics.isPlaying ? 'Pause' : 'Play'}
                        </button>
                        <span id="playback-time" class="font-mono text-cyan-300 text-lg w-28">Time: ${String(state.analytics.playbackHour).padStart(2, '0')}:00</span>
                        <input id="playback-slider" type="range" min="0" max="23" value="${state.analytics.playbackHour}" class="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer range-thumb" />
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <!-- Traffic Trends Chart -->
                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up">
                        <h3 class="text-xl font-bold text-cyan-300 mb-4 flex items-center">${ChartIcon("w-6 h-6 mr-2")} Traffic Volume Trends (24h)</h3>
                        <div id="traffic-chart" class="h-64 w-full flex items-end justify-between space-x-2">
                            ${chartData.map(h => {
                    let colorClass = 'from-emerald-500 to-green-400'; // Low traffic
                    if (h > 7) {
                        colorClass = 'from-red-500 to-orange-400'; // High traffic
                    } else if (h > 4) {
                        colorClass = 'from-yellow-500 to-amber-400'; // Medium traffic
                    }
                    return `<div class="w-full bg-gradient-to-t ${colorClass} rounded-t-md transition-all duration-300" style="height: ${h * 10}%"></div>`;
                }).join('')}
                        </div>
                    </div>
                    
                    <!-- Vehicle Distribution Chart -->
                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up" style="animation-delay: 200ms">
                        <h3 class="text-xl font-bold text-cyan-300 mb-4 flex items-center">${ChartIcon("w-6 h-6 mr-2")} Vehicle Distribution</h3>
                        <div class="h-64 w-full flex items-center justify-center">
                            <div class="relative w-48 h-48">
                                <svg class="w-full h-full" viewBox="0 0 36 36"><path class="text-slate-700" stroke-width="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" /><path class="text-cyan-500" stroke-width="3" stroke-dasharray="60, 100" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" /><path class="text-emerald-500" stroke-width="3" stroke-dasharray="25, 100" stroke-dashoffset="-60" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" /><path class="text-yellow-500" stroke-width="3" stroke-dasharray="15, 100" stroke-dashoffset="-85" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" /></svg>
                                <div class="absolute inset-0 flex flex-col items-center justify-center"><span class="text-3xl font-bold text-white">1287</span><span class="text-slate-400">Total</span></div>
                            </div>
                        </div>
                        <div class="flex justify-center mt-4 space-x-4 text-sm"><span class="flex items-center"><div class="w-3 h-3 rounded-full bg-cyan-500 mr-2"></div>Cars (60%)</span><span class="flex items-center"><div class="w-3 h-3 rounded-full bg-emerald-500 mr-2"></div>Trucks (25%)</span><span class="flex items-center"><div class="w-3 h-3 rounded-full bg-yellow-500 mr-2"></div>Buses (15%)</span></div>
                    </div>
                </div>
                
                <!-- AI Predictions -->
                <div class="mt-8 animate-fade-in-up" style="animation-delay: 400ms">
                    <h3 class="text-xl font-bold text-cyan-300 mb-4">AI Congestion Forecast (Next 30 Mins)</h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        ${[{ location: "Downtown Core", level: "High", color: "red" }, { location: "Northern Bridge", level: "Low", color: "green" }, { location: "Western Expressway", level: "Moderate", color: "yellow" }].map((pred, i) => `
                        <div class="group [perspective:1000px]">
                            <div class="relative h-40 rounded-xl shadow-lg transition-all duration-500 [transform-style:preserve-3d] group-hover:[transform:rotateY(180deg)]">
                                <div class="absolute inset-0 bg-slate-900/50 border border-teal-500/30 p-6 rounded-2xl flex flex-col justify-between [backface-visibility:hidden]">
                                    <h4 class="text-lg font-bold text-slate-200">${pred.location}</h4>
                                    <div>
                                        <p class="text-slate-400">Predicted Congestion:</p>
                                        <p class="text-3xl font-bold text-${pred.color}-400">${pred.level}</p>
                                    </div>
                                </div>
                                <div class="absolute inset-0 bg-teal-900/80 border border-teal-400/50 p-6 rounded-2xl [transform:rotateY(180deg)] [backface-visibility:hidden]">
                                    <h4 class="text-lg font-bold text-cyan-200">AI Insights</h4>
                                    <p class="text-cyan-100 mt-2 text-sm">Based on historical data and current events, there is a ${pred.level === 'High' ? '92%' : pred.level === 'Moderate' ? '65%' : '15%'} chance of heavy traffic.</p>
                                </div>
                            </div>
                        </div>`).join('')}
                    </div>
                </div>
                 <!-- AI-Generated Summary -->
                <div id="ai-summary-container" class="mt-8 animate-fade-in-up" style="animation-delay: 500ms">
                    <!-- Summary will be injected here -->
                </div>
            </div>`;
            };

            const renderAdminControlPage = () => {
                const isVisible = state.activePage === 'Admin Control';

                const getEventDescription = (eventName) => {
                    switch (eventName) {
                        case 'Accident': return '<strong>Accident Protocol Active:</strong> Rerouting traffic around the incident and prioritizing emergency vehicle access.';
                        case 'Roadwork': return '<strong>Roadwork Protocol Active:</strong> Lowering speed limits in the affected area and adjusting signal times for lane closures.';
                        case 'Sporting Event': return '<strong>Sporting Event Protocol Active:</strong> Increasing green-light duration on routes to the venue and displaying directional info on digital signs.';
                        case 'VIP Movement': return '<strong>VIP Movement Protocol Active:</strong> Creating a green-light corridor for the designated route and holding cross-traffic.';
                        default: return '<strong>Normal Operations:</strong> The system is optimizing for standard traffic flow.';
                    }
                };

                const renderTabContent = () => {
                    const intersectionOverrideControls = state.admin.selectedIntersection ? `
                <div class="flex items-center flex-wrap gap-4 mt-4">
                    <span class="font-semibold text-slate-300">${state.admin.selectedIntersection.name}:</span>
                    <button data-action="force-green" class="intersection-action-btn px-4 py-2 text-sm font-bold text-white bg-green-600/50 border border-green-500 rounded-lg hover:bg-green-500/70 transition">Force Green</button>
                    <button data-action="force-red" class="intersection-action-btn px-4 py-2 text-sm font-bold text-white bg-red-600/50 border border-red-500 rounded-lg hover:bg-red-500/70 transition">Force Red</button>
                    <button data-action="resume-ai" class="intersection-action-btn px-4 py-2 text-sm font-bold text-white bg-slate-600/50 border border-slate-500 rounded-lg hover:bg-slate-500/70 transition">Resume AI</button>
                </div>
                <p class="text-cyan-300 mt-4 text-sm h-5">${state.admin.intersectionStatusMessage}</p>
            ` : `<p class="text-slate-500 mt-4 h-12">Select an intersection to see manual controls.</p>`;

                    const scheduledEventsList = state.admin.scheduledEvents.length > 0 ? `
                <div class="space-y-3 mt-4">
                    ${state.admin.scheduledEvents.map(event => `
                        <div class="bg-slate-800/50 p-3 rounded-lg flex justify-between items-center">
                            <div>
                                <p class="font-bold text-slate-200">${event.type} at ${event.location}</p>
                                <p class="text-xs text-slate-400 font-mono">
                                    ${new Date(event.start).toLocaleString()} to ${new Date(event.end).toLocaleString()}
                                </p>
                            </div>
                            <button data-event-id="${event.id}" class="delete-event-btn text-red-400 hover:text-red-300 font-bold text-xl">&times;</button>
                        </div>
                    `).join('')}
                </div>
            ` : `<p class="text-slate-500 mt-4">No events scheduled.</p>`;

                    return `
                <div id="tab-system-controls" class="admin-tab-content ${state.admin.activeTab === 'System Controls' ? 'active' : ''}">
                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10">
                        <h3 class="text-xl font-bold text-cyan-300">AI Priority Tuning</h3>
                        <p class="text-sm text-slate-400 mb-4">Direct the AI's main objective for traffic optimization across the city.</p>
                        <div class="space-y-2">
                            ${aiPriorities.map(p => `
                                <button data-priority="${p}" class="ai-priority-btn w-full text-left px-4 py-2 rounded-lg transition-colors ${state.admin.aiPriority === p ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300'}">
                                    ${p}
                                </button>
                            `).join('')}
                        </div>
                        <p class="text-cyan-300 mt-4 text-sm">Current AI Priority: <span class="font-bold">${state.admin.aiPriority}</span></p>
                    </div>

                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 mt-8">
                        <h3 class="text-xl font-bold text-cyan-300">"What-If" Scenario Simulation</h3>
                         <p class="text-sm text-slate-400 mb-4">Safely test the impact of road closures on the live map without affecting real traffic.</p>
                        <div class="flex items-center justify-between bg-slate-800/50 p-4 rounded-lg">
                            <div>
                                <span class="text-slate-300 font-semibold">Activate Simulation Mode</span>
                                <p class="text-sm font-bold ${state.simulationConfig.isActive ? 'text-yellow-400' : 'text-slate-400'} mt-1">Status: ${state.simulationConfig.isActive ? 'ACTIVE' : 'INACTIVE'}</p>
                            </div>
                            <label for="simulationToggle" class="inline-flex relative items-center cursor-pointer">
                                <input type="checkbox" id="simulationToggle" class="sr-only peer" ${state.simulationConfig.isActive ? 'checked' : ''}>
                                <div class="w-14 h-7 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-cyan-600"></div>
                            </label>
                        </div>
                    </div>
                </div>

                <div id="tab-event-management" class="admin-tab-content ${state.admin.activeTab === 'Event Management' ? 'active' : ''}">
                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10">
                        <h3 class="text-xl font-bold text-cyan-300">Activate Event Protocol</h3>
                        <p class="text-sm text-slate-400 mb-4">Choose a pre-defined set of rules to manage traffic during specific city-wide events.</p>
                        <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                            ${eventTypes.map(e => `
                                <button data-event="${e}" class="event-btn px-3 py-3 text-sm rounded-lg transition-colors ${state.admin.activeEvent === e ? 'bg-teal-500/30 text-teal-200 border border-teal-500' : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border border-slate-700'}">
                                    ${e}
                                </button>
                            `).join('')}
                        </div>
                        <div class="mt-6 p-4 bg-slate-800/70 rounded-lg text-center text-sm border border-slate-700">
                           <p class="text-slate-300">${getEventDescription(state.admin.activeEvent)}</p>
                        </div>
                    </div>
                     <div class="mt-8 p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10">
                        <div class="flex justify-between items-center">
                            <h3 class="text-xl font-bold text-cyan-300">Upcoming Scheduled Events</h3>
                             <button id="schedule-event-btn" class="px-4 py-2 text-sm font-semibold bg-cyan-600/50 border border-cyan-500 rounded-lg hover:bg-cyan-500/50 transition">+ Schedule New Event</button>
                        </div>
                        <div id="scheduled-events-list">
                            ${scheduledEventsList}
                        </div>
                    </div>
                </div>
                
                <div id="tab-intersection-override" class="admin-tab-content ${state.admin.activeTab === 'Intersection Override' ? 'active' : ''}">
                     <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10">
                        <h3 class="text-xl font-bold text-cyan-300">Intersection Manual Override</h3>
                        <p class="text-sm text-slate-400 mb-4">Take direct control of a specific intersection's traffic signals in critical situations.</p>
                        <div>
                            <select id="intersection-select" class="custom-select w-full bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-cyan-500 focus:outline-none">
                                <option value="">-- Select Intersection --</option>
                                ${state.dashboard.nodes.map(n => `<option value="${n.id}" ${state.admin.selectedIntersection?.id === n.id ? 'selected' : ''}>${n.name}</option>`).join('')}
                            </select>
                            <div id="intersection-controls">
                                ${intersectionOverrideControls}
                            </div>
                        </div>
                    </div>
                </div>

                <div id="tab-ai-log" class="admin-tab-content ${state.admin.activeTab === 'AI Log' ? 'active' : ''}">
                    <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10">
                        <h3 class="text-xl font-bold text-cyan-300">AI System Log & History</h3>
                        <p class="text-sm text-slate-400 mb-4">Review all automated decisions made by the AI system with the option to revert recent actions.</p>
                        <div class="h-96 overflow-y-auto space-y-3 pr-2">
                             ${state.admin.systemLog.map((log, index) => `
                                <div class="bg-slate-800/50 p-3 rounded-lg text-sm">
                                    <p class="text-slate-400 font-mono text-xs mb-1">${log.time}</p>
                                    <p class="text-slate-200">${log.action}</p>
                                    <button data-log-index="${index}" class="revert-btn text-xs text-cyan-400 hover:text-cyan-200 mt-1">Revert</button>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            `;
                };

                return `
            <div class="page transition-opacity duration-700 ${isVisible ? 'opacity-100' : 'opacity-0'}" style="${isVisible ? 'display: block;' : ''}">
                <div class="max-w-7xl mx-auto animate-fade-in-up">
                    <!-- Admin Tabs -->
                    <div class="flex border-b border-teal-500/20 mb-6 overflow-x-auto">
                        ${adminTabs.map(tab => `
                            <button data-tab="${tab}" class="admin-tab-btn flex-shrink-0 py-3 px-6 text-base font-medium transition-colors duration-300 
                                ${state.admin.activeTab === tab
                        ? 'text-cyan-300 border-b-2 border-cyan-400'
                        : 'text-slate-400 hover:text-cyan-300'
                    }">
                                ${tab}
                            </button>
                        `).join('')}
                    </div>
                    <!-- Tab Content Area -->
                    <div id="admin-tab-content-area">
                        ${renderTabContent()}
                    </div>
                </div>
            </div>`;
            };

            const renderAboutPage = () => {
                const isVisible = state.activePage === 'About';
                return `
            <div class="page transition-opacity duration-700 ${isVisible ? 'opacity-100' : 'opacity-0'}" style="${isVisible ? 'display: block;' : ''}">
                <div class="max-w-4xl mx-auto p-8 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up">
                    <h2 class="text-3xl font-bold text-cyan-300 mb-4">About the Smart Traffic Management System</h2>
                    <p class="text-slate-300 leading-relaxed mb-6">
                        This project is a proof-of-concept for an AI-powered system designed to monitor, analyze, and optimize urban traffic flow in real-time. By leveraging machine learning, we can predict congestion, prevent gridlocks, and prioritize emergency vehicles, creating a safer and more efficient city environment.
                    </p>
                    
                    <h3 class="text-2xl font-bold text-cyan-300 mb-4">Technology Stack</h3>
                    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 text-center">
                        ${['Python', 'TensorFlow', 'Flask', 'Firebase', 'JavaScript'].map((tech, i) => `
                            <div class="p-4 bg-slate-800/70 border border-slate-700 rounded-lg" style="animation: fade-in-up 0.5s ${i * 100 + 500}ms ease-out forwards; opacity: 0;">
                                <p class="font-bold text-slate-200">${tech}</p>
                            </div>`).join('')}
                    </div>
                </div>
            </div>`;
            };

            // --- Main Render Function ---
            const render = () => {
                // Render navigation
                desktopNav.innerHTML = navItems.map(item => `
            <button data-page="${item}" class="nav-button text-lg font-medium relative transition-colors duration-300 ${state.activePage === item ? 'text-cyan-300' : 'text-slate-400 hover:text-cyan-300'}">
                ${item}
                ${state.activePage === item ? '<span class="absolute left-0 -bottom-1 w-full h-0.5 bg-cyan-400 rounded-full animate-nav-underline"></span>' : ''}
            </button>`).join('');

                mobileNav.innerHTML = navItems.map((item, index) => `
            <button data-page="${item}" class="nav-button flex flex-col items-center text-xs w-full p-1 rounded-md transition-colors ${state.activePage === item ? 'text-cyan-300 bg-cyan-900/50' : 'text-slate-400'}">
                ${mobileIcons[index]}
                ${item.split(' ')[0]}
            </button>`).join('');

                // Render notifications
                notificationArea.innerHTML = state.notifications.map((note, index) => `
            <div class="p-4 bg-cyan-900/50 border border-cyan-500/50 rounded-2xl shadow-lg animate-fade-in-up flex justify-between items-center">
                <p class="text-cyan-200">${note}</p>
                <button data-note-index="${index}" class="dismiss-notification-btn text-cyan-200 hover:text-white font-bold text-xl">&times;</button>
            </div>
        `).join('');

                // Render current page content (HTML structure)
                let currentPageHTML = '';
                switch (state.activePage) {
                    case 'Dashboard': currentPageHTML = renderDashboardPage(); break;
                    case 'Analytics': currentPageHTML = renderAnalyticsPage(); break;
                    case 'Admin Control': currentPageHTML = renderAdminControlPage(); break;
                    case 'About': currentPageHTML = renderAboutPage(); break;
                    default: currentPageHTML = renderDashboardPage();
                }
                pageContent.innerHTML = currentPageHTML; // Set the basic HTML structure

                // AFTER setting HTML, handle map loading/initialization
                if (state.activePage === 'Dashboard') {
                    if (!googleMapsScriptLoaded) {
                        console.log("Loading Google Maps script...");
                        const script = document.createElement('script');
                        // IMPORTANT: Replace YOUR_API_KEY with your actual key if needed, although it's already hardcoded below
                        script.src = `https://maps.googleapis.com/maps/api/js?key=AIzaSyB5suh0_dkL2x7Q_4j4FDLJne1LwmRfQ60&callback=initMap`;
                        script.async = true;
                        document.head.appendChild(script);
                        googleMapsScriptLoaded = true;
                    } else {
                        // Script is loaded. Call initMap to ensure map object is created if needed.
                        console.log("Script loaded, calling initMap() to ensure map object exists.");
                        initMap(); // initMap will check if map needs to be created or just markers updated
                    }
                } else {
                    // Agar dashboard se navigate kar rahe hain, to map object ko null set karein
                    // taaki wapas aane par dobara create ho sake.
                    if (map) { // Only set to null if it exists
                        console.log("Navigated away from Dashboard, setting map object to null.");
                        map = null;
                    }
                }


                // Add event listeners common to all pages/elements
                addPageEventListeners();
            };

            // --- Event Listeners ---
            const addPageEventListeners = () => {
                // Nav buttons
                document.querySelectorAll('.nav-button').forEach(button => {
                    button.addEventListener('click', (e) => {
                        state.activePage = e.currentTarget.dataset.page;
                        render(); // Call full render on page change
                    });
                });

                // Notification dismiss buttons
                document.querySelectorAll('.dismiss-notification-btn').forEach(button => {
                    button.addEventListener('click', e => {
                        const index = parseInt(e.currentTarget.dataset.noteIndex);
                        state.notifications.splice(index, 1);
                        render(); // Re-render to remove notification
                    });
                });

                // Add listeners specific to the current active page
                if (state.activePage === 'Dashboard') {
                    // Popup close button (needs to be added after popup is rendered)
                    const closePopup = document.getElementById('close-popup');
                    if (closePopup) {
                        closePopup.addEventListener('click', () => {
                            state.dashboard.activeNode = null;
                            updateDashboardData(); // Update UI without full rerender
                        });
                    }
                    // Camera feed modal listeners
                    document.querySelectorAll('.camera-feed').forEach(feed => {
                        feed.addEventListener('click', (e) => {
                            const camId = e.currentTarget.dataset.camId;
                            openModal('camera', camId);
                        });
                    });
                    // Simulation route click listeners
                    document.querySelectorAll('[data-route-id]').forEach(routeEl => {
                        routeEl.addEventListener('click', (e) => {
                            if (!state.simulationConfig.isActive) return;
                            // ... route toggling logic ...
                            render(); // Full render needed for visual change
                        });
                    });
                }

                if (state.activePage === 'Analytics') {
                    // ... analytics page listeners ...
                    const playBtn = document.getElementById('play-pause-btn');
                    const slider = document.getElementById('playback-slider');
                    playBtn?.addEventListener('click', () => { // Use optional chaining
                        state.analytics.isPlaying = !state.analytics.isPlaying;
                        render(); // Full render to update button text
                    });
                    slider?.addEventListener('input', (e) => { // Use optional chaining
                        state.analytics.playbackHour = Number(e.target.value);
                        updateAnalyticsTimeUI(); // Update only relevant parts
                    });
                }

                if (state.activePage === 'Admin Control') {
                    // ... admin page listeners ... (ensure elements exist before adding listeners)
                    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
                        btn.addEventListener('click', e => {
                            state.admin.activeTab = e.currentTarget.dataset.tab;
                            render();
                        });
                    });
                    // Add similar checks or use optional chaining for other admin listeners
                    document.getElementById('schedule-event-btn')?.addEventListener('click', () => {
                        openModal('event');
                    });
                    // ... other admin listeners ...
                }
            };

            // --- Dynamic Updates & Animations ---

            // --- Modal Controls ---
            const cameraModal = document.getElementById('camera-modal');
            const eventModal = document.getElementById('event-modal');

            const openModal = (type, data) => {
                if (type === 'camera') {
                    // 'data' here is the clicked element (div.camera-feed) or just the ID if passed simply.
                    // IMPORTANT: The click listener passes the element-id. Let's adjust to pass the element or find it.
                    // The click listener in addPageEventListeners passes 'camId'.
                    // We need to look up the video src based on the ID or change how the listener calls this.

                    // Helper to find the video src from the DOM (now img src)
                    const feedElement = document.querySelector(`.camera-feed[data-cam-id="${data}"]`);
                    const imgSrc = feedElement ? feedElement.dataset.imgSrc : '';

                    document.getElementById('modal-title').textContent = `Live Feed - CAM 0${data}`;

                    const modalMediaContainer = document.querySelector('#camera-modal .aspect-video');
                    // We replace the video with the animated image for consistency
                    modalMediaContainer.innerHTML = `
                         <div class="w-full h-full overflow-hidden relative rounded-lg">
                            <img src="${imgSrc}" class="w-full h-full object-cover animate-pan-camera">
                            <div class="absolute inset-0 opacity-10 pointer-events-none mix-blend-overlay" style="background-image: url('data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E');"></div>
                        </div>
                        <div class="absolute bottom-2 right-2 text-xs font-mono text-green-400 bg-black/50 px-2 py-1 rounded flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span> REC</div>
                        <div class="absolute top-0 left-0 w-full h-0.5 bg-cyan-400/70 animate-scan-line"></div>
                    `;

                    cameraModal.classList.remove('hidden');
                } else if (type === 'event') {
                    const eventTypeSelect = document.getElementById('event-type');
                    eventTypeSelect.innerHTML = eventTypes
                        .filter(t => t !== 'Normal' && t !== 'Accident') // Users schedule planned events
                        .map(t => `<option value="${t}">${t}</option>`)
                        .join('');
                    document.getElementById('event-form').reset();
                    eventModal.classList.remove('hidden');
                }
            };

            const closeModal = (type) => {
                if (type === 'camera') cameraModal.classList.add('hidden');
                if (type === 'event') eventModal.classList.add('hidden');
            };

            document.getElementById('modal-close-btn')?.addEventListener('click', () => closeModal('camera'));
            cameraModal?.addEventListener('click', (e) => { if (e.target === cameraModal) closeModal('camera'); });

            document.getElementById('event-modal-close-btn')?.addEventListener('click', () => closeModal('event'));
            document.getElementById('event-modal-cancel-btn')?.addEventListener('click', () => closeModal('event'));
            eventModal?.addEventListener('click', (e) => { if (e.target === eventModal) closeModal('event'); });

            // Event Form submission
            document.getElementById('event-form')?.addEventListener('submit', (e) => {
                e.preventDefault();
                const newEvent = {
                    id: Date.now(),
                    type: document.getElementById('event-type').value,
                    location: document.getElementById('event-location').value,
                    start: document.getElementById('event-start').value,
                    end: document.getElementById('event-end').value,
                    activated: false,
                };
                state.admin.scheduledEvents.push(newEvent);
                // Sort events by start date
                state.admin.scheduledEvents.sort((a, b) => new Date(a.start) - new Date(b.start));
                closeModal('event');
                render(); // Re-render admin page with new event
            });

            // Anomaly scroller
            setInterval(() => {
                if (state.activePage === 'Dashboard') {
                    const first = state.dashboard.anomalies.shift();
                    state.dashboard.anomalies.push(first);
                    const log = document.getElementById('anomaly-log');
                    if (log) {
                        log.innerHTML = `
                    ${state.dashboard.anomalies.map(anomaly => `<p class="text-sm">${anomaly}</p>`).join('')}
                    ${state.dashboard.anomalies.map(anomaly => `<p class="text-sm">${anomaly}</p>`).join('')}
                 `;
                    }
                }
            }, 5000);

            // Analytics playback
            const updateAnalyticsTimeUI = () => {
                const timeLabel = document.getElementById('playback-time');
                const chartContainer = document.getElementById('traffic-chart');
                if (!timeLabel || !chartContainer) return;

                timeLabel.textContent = `Time: ${String(state.analytics.playbackHour).padStart(2, '0')}:00`;
                const hourKey = Math.floor(state.analytics.playbackHour / 6) * 6;
                const chartData = historicalData[hourKey];
                chartContainer.innerHTML = chartData.map(h => {
                    let colorClass = 'from-emerald-500 to-green-400';
                    if (h > 7) colorClass = 'from-red-500 to-orange-400';
                    else if (h > 4) colorClass = 'from-yellow-500 to-amber-400';
                    return `<div class="w-full bg-gradient-to-t ${colorClass} rounded-t-md transition-all duration-300" style="height: ${h * 10}%"></div>`;
                }).join('');

                const summaryContainer = document.getElementById('ai-summary-container');
                if (summaryContainer) {
                    summaryContainer.innerHTML = `
                <h3 class="text-xl font-bold text-cyan-300 mb-4">AI-Generated Summary</h3>
                <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm">
                    <p class="text-slate-300 leading-relaxed">${getAIInsight(state.analytics.playbackHour)}</p>
                </div>
            `;
                }
            };

            const getAIInsight = (hour) => {
                if (hour >= 17 && hour <= 19) {
                    return " Peak congestion is observed during this evening rush hour. Historical data suggests a 35% increase in travel time along major arteries like the Western Expressway. The marathon event downtown is a significant contributing factor.";
                }
                if (hour >= 7 && hour <= 9) {
                    return " Morning commute is underway. Volume is high but flowing at 85% of capacity. The AI has preemptively adjusted signal timings on Oak St to prevent bottlenecks near the bridge entrance.";
                }
                if (hour >= 22 || hour <= 4) {
                    return " Traffic volume is minimal. The system has switched to an efficiency-first mode, minimizing red light wait times for detected vehicles. Road maintenance crews are active near the Industrial Park.";
                }
                return "Traffic is flowing at normal levels for this time of day. No major incidents or anomalies are currently predicted. The system continues to monitor for any developing situations.";
            };

            setInterval(() => {
                if (state.activePage === 'Analytics' && state.analytics.isPlaying) {
                    state.analytics.playbackHour = (state.analytics.playbackHour + 1) % 24;
                    const slider = document.getElementById('playback-slider');
                    if (slider) slider.value = state.analytics.playbackHour;
                    updateAnalyticsTimeUI();
                }
            }, 500);

            // --- System Check for Scheduled Events (Simulation) ---
            setInterval(() => {
                const now = new Date();
                let shouldRender = false;

                state.admin.scheduledEvents.forEach(event => {
                    const startTime = new Date(event.start);
                    const endTime = new Date(event.end);

                    // Check for activation
                    if (now >= startTime && now < endTime && !event.activated) {
                        event.activated = true;
                        state.admin.activeEvent = event.type;
                        state.notifications.push(`Scheduled '${event.type}' protocol for ${event.location} has been activated.`);
                        shouldRender = true;
                    }

                    // Check for deactivation
                    if (now >= endTime && event.activated) {
                        state.admin.activeEvent = 'Normal';
                        state.notifications.push(`Scheduled '${event.type}' protocol for ${event.location} has ended. Reverting to Normal operations.`);
                        // Remove the event after deactivation
                        state.admin.scheduledEvents = state.admin.scheduledEvents.filter(e => e.id !== event.id);
                        shouldRender = true;
                    }
                });

                if (shouldRender) {
                    render(); // Re-render if notifications or event status changed
                }
            }, 1000 * 30); // Check every 30 seconds instead of every second for efficiency

            // --- GOOGLE MAPS INTEGRATION ---
            window.initMap = function () {
                state.mapInitialized = true; // Mark as initialized once callback runs

                const mapElement = document.getElementById("live-map");

                // Only create map instance if element exists AND map object is currently null
                if (mapElement && map === null) {
                    console.log("Initializing Google Map object...");
                    const mapOptions = {
                        center: { lat: 28.6139, lng: 77.2090 }, // Default to Delhi
                        zoom: 12,
                        disableDefaultUI: true,
                        styles: [ /* styles array remains same */
                            { elementType: "geometry", stylers: [{ color: "#1d2c4d" }] },
                            { elementType: "labels.text.stroke", stylers: [{ color: "#0f172a" }] },
                            { elementType: "labels.text.fill", stylers: [{ color: "#74a5c9" }] },
                            { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
                            { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
                            { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#263c59" }] },
                            { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6b9a76" }] },
                            { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
                            { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
                            { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
                            { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#746855" }] },
                            { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1f2835" }] },
                            { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#f3d19c" }] },
                            { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2f3948" }] },
                            { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
                            { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
                            { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
                            { featureType: "water", elementType: "labels.text.stroke", stylers: [{ color: "#17263c" }] }
                        ]
                    };
                    map = new google.maps.Map(mapElement, mapOptions); // Assign to global map variable
                    const trafficLayer = new google.maps.TrafficLayer();
                    trafficLayer.setMap(map);
                    updateMapMarkers(); // Update markers right after map creation
                } else if (mapElement && map !== null) {
                    // Map object exists, ensure markers are updated
                    console.log("Map object already exists, ensuring markers are updated.");
                    updateMapMarkers();
                } else if (!mapElement) {
                    console.log("initMap called but map element not found (maybe navigated away).");
                }
            }

            // --- Function to Update Only Dashboard Specific Data ---
            function updateDashboardData() {
                // Yeh function sirf dashboard ke un parts ko update karega jo Firebase se data lene par badalte hain

                if (state.activePage !== 'Dashboard') return;

                // 1. Update Stats (Independent of Map)
                let totalVehicles = 0;
                let totalCongestion = 0;
                state.dashboard.nodes.forEach(node => {
                    totalVehicles += node.queue;
                    totalCongestion += (node.queue / 50) * 100;
                });
                const avgCongestion = state.dashboard.nodes.length > 0 ? Math.round(totalCongestion / state.dashboard.nodes.length) : 0;

                const totalVehiclesEl = document.getElementById('stats-total-vehicles');
                if (totalVehiclesEl) totalVehiclesEl.textContent = totalVehicles;

                const avgCongestionEl = document.getElementById('stats-avg-congestion');
                if (avgCongestionEl) avgCongestionEl.textContent = `${avgCongestion}%`;

                // Map Specific Updates
                if (!map) return; // Map object must exist for the rest

                // 2. Update Map Markers
                updateMapMarkers();

                // 3. Update Popup (agar khula hai)
                const nodePopupContainer = document.getElementById('live-map'); // Popup is inside map div
                const existingPopup = nodePopupContainer?.querySelector('.node-popup');

                if (state.dashboard.activeNode) {
                    // Agar active node hai, popup ko update karo ya create karo agar nahi hai
                    const nodeData = state.dashboard.activeNode; // Already updated from state
                    if (existingPopup) {
                        // Sirf andar ka text update karo
                        existingPopup.querySelector('h4').textContent = nodeData.name;
                        existingPopup.querySelectorAll('p')[0].innerHTML = `<span class="text-slate-400">Avg. Wait:</span> ${nodeData.wait.toFixed(1)} min`;
                        existingPopup.querySelectorAll('p')[1].innerHTML = `<span class="text-slate-400">Vehicle Queue:</span> ${nodeData.queue}`;
                    } else {
                        // Popup nahi hai, create karo
                        const nodePopupHTML = `
                    <div class="node-popup absolute p-4 bg-slate-900/80 backdrop-blur-md border border-cyan-500/50 rounded-lg shadow-lg animate-fade-in-up text-sm"
                         style="top: 50%; left: 50%; transform: translate(-50%, -120%); z-index: 10; animation-duration: 0.3s;">
                        <button id="close-popup" class="absolute top-1 right-1 text-slate-400 hover:text-white">&times;</button>
                        <h4 class="font-bold text-cyan-300 mb-2">${nodeData.name}</h4>
                        <p><span class="text-slate-400">Avg. Wait:</span> ${nodeData.wait.toFixed(1)} min</p>
                        <p><span class="text-slate-400">Vehicle Queue:</span> ${nodeData.queue}</p>
                    </div>`;
                        nodePopupContainer?.insertAdjacentHTML('beforeend', nodePopupHTML);
                        document.getElementById('close-popup')?.addEventListener('click', () => {
                            state.dashboard.activeNode = null;
                            updateDashboardData(); // Update UI to remove popup
                        });
                    }
                } else if (existingPopup) {
                    // Active node nahi hai, lekin popup hai, toh use hatao
                    existingPopup.remove();
                }
            }


            function updateMapMarkers() {
                if (!map) return; // Agar map object nahi hai to kuch na karein

                // Clear old markers
                markers.forEach(marker => marker.setMap(null));
                markers = [];

                if (!state.dashboard.nodes || state.dashboard.nodes.length === 0) return;

                state.dashboard.nodes.forEach(node => {
                    let iconUrl;
                    if (node.queue > 40) {
                        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/red-dot.png';
                    } else if (node.queue > 20) {
                        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/yellow-dot.png';
                    } else {
                        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/green-dot.png';
                    }

                    const marker = new google.maps.Marker({
                        position: { lat: node.lat, lng: node.lng },
                        map: map,
                        title: node.name,
                        icon: {
                            url: iconUrl
                        }
                    });

                    marker.addListener('click', () => {
                        state.dashboard.activeNode = node;
                        map.panTo({ lat: node.lat, lng: node.lng });
                        updateDashboardData(); // Update popup and stats
                    });
                    markers.push(marker);
                });
            }


            // --- REAL-TIME FIREBASE CONNECTION ---
            const intersectionsCol = collection(db, 'intersections');
            onSnapshot(intersectionsCol, (snapshot) => {
                const nodes = [];
                snapshot.docs.forEach((doc, index) => {
                    // Hum map par dots ki position ke liye hardcoded values use kar rahe hain
                    const positions = [
                        { lat: 28.6139, lng: 77.2090 }, // Delhi
                        { lat: 28.6315, lng: 77.2167 }, // Connaught Place
                        { lat: 28.5272, lng: 77.2120 }, // Hauz Khas
                        { lat: 28.6562, lng: 77.2410 }, // Red Fort
                        { lat: 28.5562, lng: 77.0999 }, // IGI Airport
                    ];
                    // Ensure data exists and queue/wait are numbers, provide defaults if not
                    const data = doc.data();
                    const queue = typeof data.queue === 'number' ? data.queue : 0;
                    const wait = typeof data.wait === 'number' ? data.wait : 0;

                    // Allow usage of lat/lng from database if available
                    const lat = data.lat !== undefined ? data.lat : positions[index % positions.length].lat;
                    const lng = data.lng !== undefined ? data.lng : positions[index % positions.length].lng;

                    nodes.push({ ...data, id: doc.id, queue, wait, lat, lng });
                });
                state.dashboard.nodes = nodes; // Update the state

                // Update active node details agar woh abhi bhi list mein hai
                if (state.dashboard.activeNode) {
                    state.dashboard.activeNode = state.dashboard.nodes.find(n => n.id === state.dashboard.activeNode.id) || null;
                }

                // Agar Dashboard page active hai, to data update karein
                if (state.activePage === 'Dashboard') {
                    updateDashboardData(); // Yeh function ab map check khud handle karta hai
                }

            }, (error) => {
                console.error("Firestore snapshot error: ", error);
                // Error display logic remains same
                const pageContent = document.getElementById('page-content');
                if (pageContent) {
                    pageContent.innerHTML = `
                <div class="max-w-4xl mx-auto p-8 bg-red-900/40 border border-red-500/50 rounded-2xl shadow-lg shadow-red-500/20 animate-fade-in-up">
                    <h2 class="text-3xl font-bold text-red-300 mb-4">Database Connection Error</h2>
                    <p class="text-slate-300 leading-relaxed mb-6">
                        Error: <code class="bg-slate-800 p-1 rounded-md text-red-300">${error.message}</code>
                    </p>
                    <p class="text-slate-300 leading-relaxed mb-2">
                        Yeh error aam taur par Firebase Security Rules ki wajah se aata hai. Iska matlab hai ki aapki website ko database se data padhne (read) ki permission nahi hai.
                    </p>
                    <h3 class="text-xl font-bold text-cyan-300 mt-6 mb-2">Ise Kaise Theek Karein:</h3>
                    <ol class="list-decimal list-inside text-slate-300 space-y-2">
                        <li>Apne Firebase project mein **Firestore Database > Rules** tab par jaayein.</li>
                        <li>Wahan likhe hue code ko neeche diye gaye code se badal dein.</li>
                        <li>**Publish** par click karein.</li>
                    </ol>
                    <pre class="bg-slate-900/70 p-4 rounded-lg mt-4 text-cyan-200 overflow-x-auto"><code>
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      // Development ke liye, read/write allow karein.
      // Production app ke liye isey secure karna zaroori hai.
      allow read, write: if true;
    }
  }
}
                    </code></pre>
                </div>
            `;
                }
            });


            // --- SYSTEM STATS LISTENER (Weather & AI) ---
            const statsDoc = doc(db, 'system_stats', 'live');
            onSnapshot(statsDoc, (docSnap) => {
                if (docSnap.exists()) {
                    const data = docSnap.data();

                    // Update State Logic so re-renders are correct
                    state.systemStats.weather_temp = data.weather_temp;
                    state.systemStats.weather_desc = data.weather_desc;
                    state.systemStats.ai_insight = data.ai_insight;

                    // Update Weather Widget in Contextual Factors
                    // We target it specifically now
                    const weatherRow = document.getElementById('weather-context-row');
                    if (weatherRow) {
                        weatherRow.querySelector('.font-semibold').textContent = "Live Weather";
                        weatherRow.querySelector('.text-sm').textContent = `${data.weather_desc}, ${data.weather_temp}°C`;
                    }

                    // Update AI Insight / Anomaly Area with real data
                    // We can inject this into the "Live Alert" or "AI Summary" area
                    const aiSummaryContainer = document.getElementById('ai-summary-container');
                    if (aiSummaryContainer) {
                        aiSummaryContainer.innerHTML = `
                            <h3 class="text-xl font-bold text-cyan-300 mb-4">AI-Generated Live Insight</h3>
                            <div class="p-6 bg-slate-900/50 border border-teal-500/30 rounded-2xl shadow-lg shadow-teal-500/10 backdrop-blur-sm animate-fade-in-up">
                                <p class="text-slate-300 leading-relaxed">${data.ai_insight}</p>
                                <p class="text-xs text-slate-500 mt-2 text-right">Powered by Groq Llama-3 (${data.city || 'Local'})</p>
                            </div>
                        `;
                    }

                    // Also update the flashy alert box if needed
                    const alertBoxp = document.querySelector('.bg-cyan-900\\/30');
                    if (alertBoxp) {
                        alertBoxp.innerHTML = `<span class="font-bold">Latest Insight:</span> ${data.ai_insight}`;
                    }
                }
            });

            // --- Initial Load ---
            document.getElementById('header-icon').innerHTML = TrafficLightIcon('w-8 h-8 text-cyan-400');
            document.getElementById('ai-gear-icon').innerHTML = AIGearIcon('w-5 h-5 animate-spin-slow');

            // City Coordinates Map for Frontend Panning
            const cityCoordinates = {
                "Delhi": { lat: 28.6139, lng: 77.2090 },
                "Mumbai": { lat: 19.0760, lng: 72.8777 },
                "Bangalore": { lat: 12.9716, lng: 77.5946 },
                "New York": { lat: 40.7128, lng: -74.0060 },
                "London": { lat: 51.5074, lng: -0.1278 },
                "Tokyo": { lat: 35.6762, lng: 139.6503 }
            };

            // City Selector Logic
            const citySelector = document.getElementById('city-selector');
            if (citySelector) {
                citySelector.addEventListener('change', async (e) => {
                    const selectedCity = e.target.value;

                    // 1. Pan Map Immediately
                    if (map && cityCoordinates[selectedCity]) {
                        map.setCenter(cityCoordinates[selectedCity]);
                        map.setZoom(12);
                    }

                    // Show Notification
                    const notifArea = document.getElementById('notification-area');
                    if (notifArea) {
                        const notif = document.createElement('div');
                        notif.className = "flex items-center gap-3 bg-slate-800 border-l-4 border-yellow-500 p-4 rounded-lg shadow-lg animate-fade-in-up";
                        notif.innerHTML = `
                            <div class="p-2 bg-yellow-500/20 rounded-full text-yellow-500 animate-pulse">
                                ${TrafficLightIcon('w-5 h-5 animate-spin')} 
                            </div>
                            <div>
                                <p class="text-sm font-bold text-slate-200">System Update Initiated</p>
                                <p class="text-xs text-slate-400">Re-calibrating AI models for ${selectedCity}...</p>
                            </div>
                        `;
                        notifArea.appendChild(notif);
                        setTimeout(() => notif.remove(), 4000);
                    }

                    try {
                        const response = await fetch('http://127.0.0.1:5000/api/update-city', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({ city: selectedCity })
                        });
                        const data = await response.json();
                        console.log("City updated:", data);
                    } catch (err) {
                        console.error("Failed to update city:", err);
                        alert("Could not update city. Ensure backend is running.");
                    }
                });
            }

            render(); // Pehli baar UI render karein
        });
