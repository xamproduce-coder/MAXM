import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Disc3, ShieldCheck, Zap, AudioLines, Sparkles, FolderSync, Timer, ChevronRight, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getActiveClientCount } from '../lib/db';

export default function Services() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [capacity, setCapacity] = useState(0);

  useEffect(() => {
    getActiveClientCount().then(setCapacity).catch(console.error);
  }, []);

  const isFull = capacity >= 3;

  const packages = [
    {
      id: 'master',
      title: "MASTER_ONLY",
      price: "£40",
      type: "SIGNAL_POLISH",
      description: "Final analog saturation and competitive loudness optimization for commercial translation.",
      features: [
        "Headroom: -6dB Unmixed WAV",
        "Analog Saturation",
        "Competitive Loudness",
        "Standard Metadata"
      ],
      icon: <Disc3 size={24} />,
      color: "blue"
    },
    {
      id: 'mix',
      title: "FULL_MIX_MASTER",
      price: "£140",
      type: "COMPLETE_OVERHAUL",
      description: "Full vocal cleaning, surgical EQ, creative FX, and high-fidelity mastering for industry-standard quality.",
      features: [
        "4-10 Day Turnaround",
        "3 Track Limit (Standard)",
        "2 Revision Cycles Included",
        "A&R Consultation",
        "Full Creative FX"
      ],
      icon: <AudioLines size={24} />,
      premium: true,
      color: "red"
    },
    {
      id: 'recording',
      title: "LIVE_SESSION",
      price: "£225",
      type: "STUDIO_DOMINANCE",
      description: "Intensive 1-to-1 tracking in Brighton. Artistic direction, live modulation, and professional engineering.",
      features: [
        "In-Person A&R Guidance",
        "Beat Procurement Included",
        "Live Vocal Modulation",
        "Brighton Studio Access",
        "Rough Master by EOD"
      ],
      icon: <Zap size={24} />,
      color: "emerald"
    }
  ];

  const handleSelectPackage = (id) => {
    if (!user) {
      navigate('/login');
      return;
    }
    // Redirecting to dashboard as requested, where they can now start the "SYNC_SESSION"
    navigate('/dashboard?action=new_project');
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pt-40 px-6 pb-40 overflow-x-hidden selection:bg-[#EF4444]/30">
      
      {/* Background Atmosphere */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-[#EF4444]/5 blur-[200px] rounded-full" />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-blue-500/5 blur-[150px] rounded-full" />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        
        {/* Selection Header */}
        <div className="text-center mb-24">
           <motion.div 
             initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
             className="inline-flex items-center gap-4 px-6 py-2 bg-[#EF4444]/5 border border-[#EF4444]/20 rounded-full mb-8"
           >
              <div className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-[0.4em] text-[#EF4444]">Selection_Station_Live</span>
           </motion.div>
           <motion.h1 
             initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
             className="text-6xl md:text-8xl font-display uppercase tracking-tighter m-0 italic leading-none"
           >
             CHOOSE_YOUR_SIGNAL
           </motion.h1>
           <motion.p 
             initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
             className="text-[11px] font-black text-white/20 uppercase tracking-[0.6em] mt-8"
           >
             Professional_Audio_Allocation_Grid
           </motion.p>
        </div>

        {/* Tactical Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
           {packages.map((pkg, i) => (
             <motion.div
               key={pkg.id}
               initial={{ opacity: 0, y: 30 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.3 + (i * 0.1) }}
               className={`group relative p-10 bg-[#0E0E0E] border border-white/5 rounded-sm hover:border-[#EF4444]/40 transition-all duration-500 ${pkg.premium ? 'lg:scale-105 shadow-[0_40px_100px_rgba(239,68,68,0.1)] z-20' : 'z-10'}`}
             >
                {/* Visual Artifacts */}
                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-20 transition-opacity">
                   {pkg.icon}
                </div>
                
                <div className="flex items-center gap-4 mb-2">
                   <div className={`w-1.5 h-1.5 rounded-full ${pkg.color === 'red' ? 'bg-[#EF4444]' : pkg.color === 'blue' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
                   <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">{pkg.type}</span>
                </div>

                <h3 className="text-3xl font-display uppercase tracking-tight italic mb-10 group-hover:text-[#EF4444] transition-colors">{pkg.title}</h3>
                
                <div className="mb-10 flex items-baseline gap-2">
                   <span className="text-5xl font-black uppercase tracking-tighter italic">{pkg.price}</span>
                   <span className="text-[10px] font-black text-white/10 uppercase tracking-widest">/ Per_Signal</span>
                </div>

                <p className="text-[12px] font-bold text-white/40 leading-relaxed uppercase tracking-widest mb-10 min-h-[60px]">
                   {pkg.description}
                </p>

                <div className="space-y-4 mb-12 border-t border-white/5 pt-10">
                   {pkg.features.map((f, idx) => (
                     <div key={idx} className="flex items-center gap-6 group/feat">
                        <div className="w-1.5 h-1.5 border border-white/20 group-hover/feat:border-[#EF4444] transition-colors" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/20 group-hover/feat:text-white transition-colors">{f}</span>
                     </div>
                   ))}
                </div>

                <button 
                  onClick={() => handleSelectPackage(pkg.id)}
                  className={`w-full py-6 font-black uppercase tracking-[0.5em] text-[11px] rounded-sm transition-all relative overflow-hidden flex items-center justify-center gap-3 ${
                    pkg.premium 
                      ? 'bg-[#EF4444] text-white shadow-[0_20px_40px_rgba(239,68,68,0.2)] hover:scale-[1.02]' 
                      : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'
                  }`}
                >
                   ALLOCATE_NODE
                   <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
             </motion.div>
           ))}
        </div>

        {/* Protocol Footer */}
        <div className="mt-32 border-t border-white/5 pt-20 flex flex-col md:flex-row items-center justify-between gap-12 opacity-40 hover:opacity-100 transition-opacity">
           <div className="flex items-center gap-12">
              <div className="flex flex-col gap-2">
                 <p className="text-[9px] font-black uppercase tracking-[0.4em] text-white/20">Operational_Status</p>
                 <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">Accepting_Signals</span>
                 </div>
              </div>
              <div className="flex flex-col gap-2 border-l border-white/10 pl-12">
                 <p className="text-[9px] font-black uppercase tracking-[0.4em] text-white/20">Active_Nodes</p>
                 <p className="text-[10px] font-black uppercase tracking-[0.3em]">{capacity}/3 Allotted</p>
              </div>
           </div>

           <div className="flex items-center gap-8">
              <div className="flex -space-x-3">
                 {[1,2,3,4].map(i => (
                    <div key={i} className="w-10 h-10 rounded-sm bg-[#111111] border border-white/10 flex items-center justify-center text-[9px] font-black text-white/20 uppercase tracking-tighter">NI</div>
                 ))}
              </div>
              <p className="text-[9px] font-black uppercase tracking-[0.4em] text-white/20 text-right">Trusted_by_Active_Artists<br/>Global_Signal_Network</p>
           </div>
        </div>

      </div>

      {/* Floating Artifacts */}
      <div className="absolute top-[20%] -left-20 w-80 h-80 opacity-5 pointer-events-none">
         <Disc3 size={320} className="animate-[spin_40s_linear_infinite]" />
      </div>
      <div className="absolute bottom-[20%] -right-20 w-80 h-80 opacity-5 pointer-events-none">
         <FolderSync size={320} className="animate-[pulse_10s_ease-in-out_infinite]" />
      </div>

    </div>
  );
}
