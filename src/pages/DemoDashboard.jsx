import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Disc3, Search, LayoutGrid, Clock, ChevronRight, 
  Settings, User, LogOut, Download, Play, Pause, 
  Sparkles, Plus, MoreHorizontal, History, 
  CheckCircle2, AlertCircle, FileAudio, Folder, ArrowLeft,
  ArrowUpRight, Share2, Trash2, X, FileText,
  Sliders, AudioLines, Flame, Shield, Mail, Lock,
  Upload, Check, LayoutList, Zap
} from 'lucide-react';
import { useNavigate, useLocation, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  getVaultFolders, 
  getUserAssets, 
  getOrderRevisions,
  submitOrder,
  submitRevision,
  saveAssetMetadata,
  verifyPaymentAndUnlock,
  createVaultFolder,
  updateVaultFolder
} from '../lib/db';
import { uploadVaultFile, uploadProjectStem } from '../lib/storage';
import { useRealtimeOrders } from '../hooks/useRealtimeOrders';
import Navbar from '../components/layout/Navbar';

export default function DemoDashboard() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  // ─── Real-Time Engine ───────────────────────────────────────
  const { orders = [] } = useRealtimeOrders(user?.uid);
  const [vaultFolders, setVaultFolders] = useState([]);
  const [vaultAssets, setVaultAssets] = useState([]);
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'vault';
  const [drilldownFolderId, setDrilldownFolderId] = useState(null);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [vaultViewMode, setVaultViewMode] = useState('list'); // 'list' | 'grid'
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  
  // ─── Audio Engine ───────────────────────────────────────────
  const audioRef = useRef(new Audio());
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [revisions, setRevisions] = useState([]);
  const [currentAudioUrl, setCurrentAudioUrl] = useState(null);
  
  // ─── UI & Integration Engine ────────────────────────────────
  const [showEngineerTip, setShowEngineerTip] = useState(true);
  const [showNotes, setShowNotes] = useState(true);
  const [reviewTrack, setReviewTrack] = useState(null);
  const [revisionNote, setRevisionNote] = useState('');
  
  // ─── Upload Engine ──────────────────────────────────────────
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  // ─── Modal Engine ───────────────────────────────────────────
  const [showMixRequestModal, setShowMixRequestModal] = useState(false);
  const [showEquitablePrompt, setShowEquitablePrompt] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [orderFormData, setOrderFormData] = useState({ referenceUrl: '', notes: '', selectedFiles: [] });
  const [folderMetadata, setFolderMetadata] = useState({ notes: '', referenceLinks: '' });

  // ─── Data Initialization ───────────────────────────────────
  const userMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showUserMenu && userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showUserMenu]);

  useEffect(() => {
    if (!user) return;
    getVaultFolders(user.uid).then(setVaultFolders);
    getUserAssets(user.uid).then(setVaultAssets);
  }, [user]);

  useEffect(() => {
    if (expandedOrderId) {
      getOrderRevisions(expandedOrderId).then(setRevisions);
    }
  }, [expandedOrderId]);

  // ─── Audio Sync ─────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    
    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration);
    const handleEnded = () => setPlaying(false);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', handleEnded);
      audio.pause();
    };
  }, []);

  useEffect(() => {
    if (playing) {
      audioRef.current.play().catch(e => console.error("Playback failed:", e));
    } else {
      audioRef.current.pause();
    }
  }, [playing]);

  const handleTogglePlay = (url) => {
    if (currentAudioUrl !== url) {
      audioRef.current.src = url;
      setCurrentAudioUrl(url);
      setPlaying(true);
    } else {
      setPlaying(!playing);
    }
  };

  const handleSeek = (e) => {
    const time = parseFloat(e.target.value);
    audioRef.current.currentTime = time;
    setCurrentTime(time);
  };

  // ─── Logic Handlers ─────────────────────────────────────────
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !user) return;

    setIsUploading(true);
    setUploadProgress(0);
    
    let completed = 0;
    try {
      for (const file of files) {
        const { name, url, refPath } = await uploadVaultFile(
          user.uid, 
          drilldownFolderId || 'root',
          file, 
          (p) => {
            // Calculate aggregate progress roughly
            const baseProgress = (completed / files.length) * 100;
            const fileProgress = (p / files.length);
            setUploadProgress(baseProgress + fileProgress);
          }
        );

        await saveAssetMetadata(user.uid, {
          name,
          fileUrl: url,
          storagePath: refPath,
          size: file.size,
          type: file.type,
          folderId: drilldownFolderId || 'root',
          isVaulted: true
        });
        
        completed++;
        setUploadProgress((completed / files.length) * 100);
      }

      const assets = await getUserAssets(user.uid);
      setVaultAssets(assets);
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleCreateFolder = async () => {
    const name = prompt('ENTER_FOLDER_NAME:');
    if (!name || !user) return;
    try {
      await createVaultFolder(user.uid, name);
      const folders = await getVaultFolders(user.uid);
      setVaultFolders(folders);
    } catch (err) {
      console.error('Folder creation failed:', err);
    }
  };

  const updateFolderNotes = async (field, value) => {
    if (!drilldownFolderId || drilldownFolderId === 'root') return;
    setFolderMetadata(prev => ({ ...prev, [field]: value }));
    try {
      await updateVaultFolder(drilldownFolderId, { [field]: value });
    } catch (err) {
      console.error('Failed to update folder notes:', err);
    }
  };

  useEffect(() => {
    if (drilldownFolderId && drilldownFolderId !== 'root') {
      const folder = (vaultFolders || []).find(f => f.id === drilldownFolderId);
      if (folder) {
        setFolderMetadata({
          notes: folder.notes || '',
          referenceLinks: folder.referenceLinks || ''
        });
      }
    }
  }, [drilldownFolderId, vaultFolders]);

  const handleSubmitOrder = async () => {
    if (!user) return;
    try {
      await submitOrder(user.uid, {
        email: user.email,
        artistName: profile?.artistName || user.displayName || 'Unknown Artist',
        projectName: orderFormData.projectName || 'NEW_MIX_REQUEST',
        referenceUrl: orderFormData.referenceUrl,
        notes: orderFormData.notes,
        stems: orderFormData.selectedFiles.map(id => {
          const asset = vaultAssets.find(a => a.id === id);
          return { name: asset.name, url: asset.fileUrl };
        })
      });
      setShowMixRequestModal(false);
      setShowEquitablePrompt(true);
    } catch (err) {
      console.error('Order creation failed:', err);
    }
  };

  const handleAddRevision = async (orderId) => {
    const note = prompt('ENTERING_REVISION_DATA... (TIMELINE_REF + NOTES)');
    if (!note || !user) return;
    try {
      await submitRevision(orderId, user.uid, {
        note,
        status: 'pending'
      });
      const revs = await getOrderRevisions(orderId);
      setRevisions(revs);
    } catch (err) {
      console.error('Revision submission failed:', err);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusStyle = (status) => {
    switch(status?.toLowerCase()) {
      case 'finalized': return { color: '#10B981', icon: <CheckCircle2 size={12} />, bg: 'bg-[#10B981]/10', border: 'border-[#10B981]/40' };
      case 'review': 
      case 'review required': return { color: '#EF4444', icon: <AlertCircle size={12} />, bg: 'bg-[#EF4444]/10', border: 'border-[#EF4444]/40' };
      default: return { color: '#3B82F6', icon: <Clock size={12} />, bg: 'bg-[#3B82F6]/10', border: 'border-[#3B82F6]/40' };
    }
  };

  return (
    <div className="flex h-screen bg-[#0A0A0A] text-white overflow-hidden selection:bg-[#EF4444]/30">
      
      {/* 1. Main Content Stack */}
      <div className="flex-1 flex flex-col min-w-0 z-10 relative">
        <div className="h-28 shrink-0" />

        <main className="flex-1 overflow-hidden relative p-10 flex flex-col">
          <AnimatePresence mode="wait">
            
            {/* MASTERS LEDGER (RE-SOLDERED) */}
            {activeTab === 'masters' && (
              <motion.div key="masters" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="max-w-[1200px] mx-auto w-full h-full flex flex-col overflow-hidden">
                <div className="flex items-center justify-between mb-12">
                   <h2 className="text-3xl font-display uppercase tracking-tight m-0 italic">PROJECT_ALBUM</h2>
                   <div className="flex items-center gap-4">
                      <div className="bg-[#111111] border border-white/5 rounded-full flex items-center gap-3 px-4 py-2">
                         <div className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                         <span className="text-[10px] font-black uppercase tracking-widest text-white/60">{(orders || []).length} ACTIVE NODES</span>
                      </div>
                      <button 
                        onClick={() => setShowMixRequestModal(true)}
                        className="px-10 py-5 bg-[#EF4444] text-white rounded-sm font-black text-[12px] uppercase tracking-[0.4em] shadow-[0_20px_50px_rgba(239,68,68,0.4)] hover:scale-[1.05] active:scale-[0.98] transition-all flex items-center gap-3 border border-white/10"
                      >
                        <Zap size={18} className="animate-pulse" /> NEW_PROJECT
                      </button>
                   </div>
                </div>

                <div className="perona-card p-0 bg-[#0A0A0A] border-white/5 rounded-sm overflow-hidden shadow-2xl">
                   <div className="grid grid-cols-12 gap-4 px-10 py-6 bg-[#111111] border-b border-white/5 text-[9px] font-black uppercase tracking-[0.4em] text-white/20">
                      <div className="col-span-1">STATE</div>
                      <div className="col-span-4 pl-4">OBJECT_ID</div>
                      <div className="col-span-2">TIMESTAMP</div>
                      <div className="col-span-2 text-center">ARTIFACTS</div>
                      <div className="col-span-3 text-right">DIRECTIVE</div>
                   </div>

                   <div className="flex flex-col overflow-y-auto custom-scrollbar flex-1">
                      {(orders || []).map((o) => {
                        const style = getStatusStyle(o.status);
                        return (
                          <React.Fragment key={o.id}>
                            <div 
                              onClick={() => setExpandedOrderId(expandedOrderId === o.id ? null : o.id)}
                              className={`grid grid-cols-12 gap-4 px-10 py-8 items-center cursor-pointer border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors group ${expandedOrderId === o.id ? 'bg-white/[0.03]' : ''}`}
                            >
                               <div className="col-span-1 flex justify-center">
                                  <div className={`w-5 h-5 rounded-sm flex items-center justify-center ${style.bg} border ${style.border} text-[${style.color}]`}>
                                     {style.icon}
                                  </div>
                               </div>
                               <div className="col-span-4 flex items-center gap-6 pl-4">
                                  <div className="w-12 h-12 bg-black border border-white/5 rounded-sm flex items-center justify-center">
                                     <Disc3 size={20} className="text-white/10 group-hover:text-[#EF4444] transition-colors" />
                                  </div>
                                  <div>
                                     <p className="text-[11px] font-black uppercase tracking-widest text-white group-hover:text-[#EF4444] transition-colors">{o.projectName}</p>
                                     <p className="text-[8px] font-black uppercase tracking-widest text-white/20 mt-1.5">{o.artistName}</p>
                                  </div>
                               </div>
                               <div className="col-span-2 text-[10px] font-black text-white/20 tracking-widest uppercase">
                                  {o.createdAt?.seconds ? new Date(o.createdAt.seconds * 1000).toLocaleDateString() : 'REALTIME'}
                                </div>
                               <div className="col-span-2 text-center text-[10px] font-black tabular-nums text-white/40 tracking-widest uppercase">
                                  {o.status === 'Finalized' ? '1 MASTER' : 'PROCESSING'}
                               </div>
                               <div className="col-span-3 text-right flex justify-end gap-3">
                                  {o.status === 'Finalized' || o.masterUrl ? (
                                    <a href={o.masterUrl || '#'} download className="px-6 py-3 bg-[#10B981] text-white rounded-sm font-black text-[9px] uppercase tracking-widest shadow-lg shadow-emerald-950/20 hover:scale-[1.02] transition-transform">DOWNLOAD</a>
                                  ) : (
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setReviewTrack(o);
                                        setActiveTab('review');
                                        if (o.masterUrl) {
                                          handleTogglePlay(o.masterUrl);
                                        }
                                      }}
                                      className="px-6 py-3 bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20 rounded-sm font-black text-[9px] uppercase tracking-widest hover:bg-[#EF4444] hover:text-white transition-all shadow-lg"
                                    >
                                      REQUEST CHANGES
                                    </button>
                                  )}
                               </div>
                            </div>

                            {/* Revision Player Integrated */}
                            <AnimatePresence>
                               {expandedOrderId === o.id && (
                                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden bg-black/60 border-b border-white/5">
                                     <div className="p-10">
                                        {o.status === 'Review Required' || o.masterUrl ? (
                                          <div className="w-full bg-[#111111] border border-white/5 p-8 rounded-sm">
                                             <div className="flex items-center gap-8 mb-10">
                                                <button onClick={() => setPlaying(!playing)} className="w-14 h-14 bg-[#EF4444] text-white flex items-center justify-center rounded-sm">
                                                   {playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
                                                </button>
                                                <div className="flex-1 h-[2px] bg-white/10 relative">
                                                   <div className="absolute top-0 left-0 h-full bg-[#EF4444]" style={{ width: '45%' }} />
                                                </div>
                                                <span className="text-xl font-display font-black tabular-nums">01:42</span>
                                             </div>
                                             <div className="flex items-center justify-between">
                                                <h3 className="text-xs font-black uppercase tracking-[0.4em] text-white/20">SIGNAL_PATH: {o.projectName}_MASTER.WAV</h3>
                                                <button 
                                                   onClick={() => handleAddRevision(o.id)}
                                                   className="text-[10px] font-black text-[#EF4444] uppercase tracking-widest hover:brightness-125 transition-all"
                                                 >
                                                   ADD PROTOCOL PIN +
                                                </button>
                                             </div>
                                          </div>
                                        ) : (
                                          <div className="text-center py-10">
                                             <p className="text-[10px] font-black text-white/10 uppercase tracking-[0.6em]">WAITING FOR ENGINEER DISPATCH...</p>
                                          </div>
                                        )}
                                     </div>
                                  </motion.div>
                               )}
                            </AnimatePresence>
                          </React.Fragment>
                        );
                      })}
                   </div>
                </div>
              </motion.div>
            )}

            {/* VAULT NODE: FOLDER GRID VIEW */}
            {activeTab === 'vault' && !drilldownFolderId && (
              <motion.div key="vault" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-[1200px] mx-auto w-full h-full flex flex-col overflow-hidden px-2 pb-10">
                 <div className="flex flex-col lg:flex-row items-stretch gap-10 mt-8 flex-1 min-h-0">
                    {/* Main Folders Area - Scrollable Zone */}
                    <div className="flex-1 w-full min-w-0 h-full overflow-y-auto custom-scrollbar pr-4">
                       <div className="flex items-center justify-between mb-8">
                         <h2 className="text-3xl font-display uppercase tracking-tight m-0 italic">VAULT_STORAGE</h2>
                         <div className="flex items-center gap-4">
                           <div className="flex items-center bg-[#111111] p-1 rounded-sm border border-white/5">
                              <button 
                                onClick={() => setVaultViewMode('list')} 
                                className={`p-2 rounded-sm transition-colors ${vaultViewMode === 'list' ? 'bg-[#EF4444] text-white' : 'text-white/40 hover:text-white'}`}
                              >
                                <LayoutList size={16} />
                              </button>
                              <button 
                                onClick={() => setVaultViewMode('grid')} 
                                className={`p-2 rounded-sm transition-colors ${vaultViewMode === 'grid' ? 'bg-[#EF4444] text-white' : 'text-white/40 hover:text-white'}`}
                              >
                                <LayoutGrid size={16} />
                              </button>
                           </div>
                           <button onClick={handleCreateFolder} className="px-8 py-3 bg-[#EF4444] text-white font-black text-[10px] uppercase tracking-[0.2em] rounded-sm hover:brightness-110 transition-all shadow-xl shadow-red-950/20">
                              CREATE_NEW_FOLDER
                           </button>
                         </div>
                       </div>
                       
                       <div className={vaultViewMode === 'grid' ? "grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6" : "flex flex-col gap-4"}>
                          {(vaultFolders || []).length > 0 ? (vaultFolders || []).map((f) => (
                            <div 
                              key={f.id} 
                              onClick={() => setSelectedFolderId(f.id)}
                              onDoubleClick={() => setDrilldownFolderId(f.id)}
                              className={`bg-[#111111] border ${selectedFolderId === f.id ? 'border-[#EF4444] shadow-lg shadow-red-500/10' : 'border-white/5'} hover:border-[#EF4444]/60 cursor-pointer transition-all group rounded-sm shadow-xl ${
                                vaultViewMode === 'list' 
                                  ? 'flex items-center justify-between p-6'
                                  : 'p-8 flex flex-col'
                              }`}
                            >
                               <div className={`flex ${vaultViewMode === 'list' ? 'items-center gap-6' : 'flex-col'}`}>
                                  <Folder size={vaultViewMode === 'list' ? 24 : 32} className="text-white/20 group-hover:text-[#EF4444] transition-colors" />
                                  <div>
                                     <h3 className={`font-black uppercase tracking-widest text-white group-hover:text-[#EF4444] transition-colors ${vaultViewMode === 'list' ? 'text-xs' : 'text-sm mt-4'}`}>{f.name}</h3>
                                     {vaultViewMode === 'grid' && (
                                        <p className="text-[10px] font-bold uppercase text-white/40 mt-2">{(vaultAssets || []).filter(a => a.folderId === f.id).length} FILES</p>
                                     )}
                                  </div>
                               </div>
                               {vaultViewMode === 'list' && (
                                  <div className="flex items-center gap-8">
                                     <p className="text-[10px] font-bold uppercase text-white/40">{(vaultAssets || []).filter(a => a.folderId === f.id).length} FILES</p>
                                     <ChevronRight size={16} className="text-white/20 group-hover:text-[#EF4444] transition-transform group-hover:translate-x-1" />
                                  </div>
                               )}
                            </div>
                          )) : (
                            <div className="col-span-full py-20 text-center border border-dashed border-white/5 rounded-sm">
                               <p className="text-[10px] font-black text-white/10 uppercase tracking-[0.6em]">NO_FOLDERS_FOUND. INITIALIZE_STORAGE_NODE.</p>
                            </div>
                          )}
                       </div>
                       

                    </div>

                    {/* EXCLUSIVE IN-HOUSE STUDIO PROTOCOL - RIGHT SIDEBAR */}
                    <div className="w-full lg:w-[350px] xl:w-[380px] shrink-0 bg-[#0A0A0A] border-l border-white/5 p-12 rounded-sm shadow-2xl sticky top-0 h-full flex flex-col justify-between overflow-hidden">
                       <div className="flex flex-col flex-1 overflow-y-auto custom-scrollbar pr-2">
                          <div className="mb-14">
                             <div className="flex items-center gap-3 mb-5">
                                <Shield size={14} className="text-[#EF4444]" />
                                <h3 className="text-[10px] font-black text-[#EF4444] uppercase tracking-[0.5em]">Exclusive_In_House</h3>
                             </div>
                             <h2 className="text-2xl font-display font-black uppercase text-white tracking-tighter leading-none italic">Studio_Engine_v.1</h2>
                             <p className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mt-5 leading-relaxed">
                                Our bespoke signal path is optimized for <span className="text-white/60">radio-ready translation</span> and <span className="text-white/60">commercial impact</span>. 
                                Adherence to these protocols ensures your track passes through our high-fidelity analog bridge without artifacts.
                             </p>
                          </div>

                          <div className="space-y-16">
                             {/* STEP 01 */}
                             <div className="relative border-l border-white/10 pl-8 space-y-4">
                                <div className="absolute top-0 -left-[18px] w-9 h-9 bg-[#111111] text-[#EF4444] font-black text-[11px] flex items-center justify-center border border-white/5 rounded-sm shadow-xl">01</div>
                                <div className="space-y-2">
                                   <h4 className="text-[12px] font-black uppercase text-white tracking-widest">Frequency Separation</h4>
                                   <p className="text-[9.5px] font-bold text-white/30 uppercase tracking-[0.1em] leading-relaxed">
                                      Isolate stems by frequency band. High-fidelity containment prevents cross-talk and ensures <span className="text-white/60">transparent mix depth</span> in the final master.
                                   </p>
                                </div>
                             </div>

                             {/* STEP 02 */}
                             <div className="relative border-l border-white/10 pl-8 space-y-4">
                                <div className="absolute top-0 -left-[18px] w-9 h-9 bg-[#111111] text-[#EF4444] font-black text-[11px] flex items-center justify-center border border-white/5 rounded-sm shadow-xl">02</div>
                                <div className="space-y-2">
                                   <h4 className="text-[12px] font-black uppercase text-white tracking-widest">Metadata Precision</h4>
                                   <p className="text-[9.5px] font-bold text-white/30 uppercase tracking-[0.1em] leading-relaxed">
                                      Accurate nomenclature allows our engineering core to apply <span className="text-[#EF4444]">bespoke processing chains</span> tailored to your specific sonic identity.
                                   </p>
                                </div>
                             </div>

                             {/* STEP 03 */}
                             <div className="relative border-l border-white/10 pl-8 space-y-4">
                                <div className="absolute top-0 -left-[18px] w-9 h-9 bg-[#111111] text-[#EF4444] font-black text-[11px] flex items-center justify-center border border-white/5 rounded-sm shadow-xl">03</div>
                                <div className="space-y-2">
                                   <h4 className="text-[12px] font-black uppercase text-white tracking-widest">Transient Integrity</h4>
                                   <p className="text-[9.5px] font-bold text-white/30 uppercase tracking-[0.1em] leading-relaxed">
                                      Synchronous 0:00 alignment is mandatory. Preserves initial attack transients and <span className="text-white/60">phase-coherent punch</span> for maximum club impact.
                                   </p>
                                </div>
                             </div>

                             {/* THE PRODUCT SPECS */}
                             <div className="pt-10 border-t border-white/[0.03] space-y-6">
                                <h5 className="text-[9px] font-black text-[#EF4444] uppercase tracking-[0.4em]">Engine_Artifact_Specs:</h5>
                                <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-white tracking-widest uppercase">96kHz / 32-Bit</p>
                                      <p className="text-[8px] font-bold text-white/20 uppercase tracking-widest">High-Res Capture</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-white tracking-widest uppercase">-9 LUFS Integrated</p>
                                      <p className="text-[8px] font-bold text-white/20 uppercase tracking-widest">Commercially Competitive</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-white tracking-widest uppercase">Linear Phase</p>
                                      <p className="text-[8px] font-bold text-white/20 uppercase tracking-widest">Total Transparency</p>
                                   </div>
                                   <div className="space-y-1">
                                      <p className="text-[10px] font-black text-white tracking-widest uppercase">Analog Glue</p>
                                      <p className="text-[8px] font-bold text-white/20 uppercase tracking-widest">SSL / Neve Hardware</p>
                                   </div>
                                </div>
                             </div>
                          </div>
                       </div>

                      <div className="mt-12 shrink-0">
                         {/* Persistent / Pinned Mix Button Container */}
                         <div className={`relative border-l p-8 space-y-4 transition-all duration-500 bg-[#EF4444]/5 ${selectedFolderId ? 'border-[#EF4444] bg-[#EF4444]/10' : 'border-white/10 opacity-30 grayscale'}`}>
                            <div className={`absolute top-0 -left-[14px] w-7 h-7 font-black text-[10px] flex items-center justify-center border rounded-sm transition-all duration-500 ${
                              selectedFolderId 
                                ? 'bg-[#EF4444] text-white border-transparent shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                                : 'bg-[#0A0A0A] text-white/20 border-white/10'
                            }`}>04</div>
                            
                            <div className="space-y-2">
                               <h4 className={`text-[10px] font-black uppercase tracking-widest transition-colors ${selectedFolderId ? 'text-[#EF4444]' : 'text-white/40'}`}>SIGNAL_DISPATCH</h4>
                               <p className={`text-[9px] font-bold uppercase tracking-[0.1em] leading-relaxed transition-colors ${selectedFolderId ? 'text-white/80' : 'text-white/20'}`}>
                                  Hold to execute studio allocation. final node handover to engine.
                                </p>
                            </div>

                            <HoldToConfirmButton 
                              onConfirm={() => navigate('/services')} 
                              disabled={!selectedFolderId}
                            />
                         </div>
                      </div>
                    </div>
                 </div>
              </motion.div>
            )}

            {/* VAULT NODE: DRILLDOWN (FULL PAGE) */}
            {activeTab === 'vault' && drilldownFolderId && (
              <motion.div key="drilldown" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col h-full w-full pb-8">
                 <div className="flex items-center justify-between mb-8 shrink-0 flex-wrap gap-4">
                    <button onClick={() => setDrilldownFolderId(null)} className="px-5 py-3 border border-white/5 rounded-sm hover:bg-white/5 flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all text-white/60 hover:text-white">
                       <ArrowLeft size={16}/> BACK_TO_VAULT
                    </button>
                    <button 
                      onClick={() => setShowMixRequestModal(true)} 
                      className="px-10 py-4 bg-[#EF4444] text-white font-black text-[12px] uppercase tracking-[0.4em] rounded-sm shadow-[0_15px_40px_rgba(239,68,68,0.3)] hover:-translate-y-1 hover:brightness-125 transition-all flex items-center gap-3 border border-white/10"
                    >
                       <Zap size={16} className="animate-pulse" />
                       INITIALIZE MIX
                    </button>
                 </div>
                 
                 <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-8">
                    {/* Left Column (Upload & Stems) */}
                    <div className="flex-1 flex flex-col min-h-0 pr-0 lg:pr-2 overflow-y-auto custom-scrollbar">
                       
                       {/* Dismissible Engineer Tip */}
                       <AnimatePresence>
                         {showEngineerTip && (
                           <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="shrink-0 w-full mb-6 relative z-20">
                             <div className="px-8 py-8 rounded-sm bg-[#EF4444]/10 border border-[#EF4444]/20 flex flex-col items-center justify-center text-center relative shadow-lg">
                               <button onClick={() => setShowEngineerTip(false)} className="absolute right-4 top-4 text-[#EF4444]/50 hover:text-[#EF4444] transition-colors p-2 bg-black/20 rounded-sm hover:bg-black/40">
                                 <X size={16} />
                               </button>
                               <h4 className="text-sm font-black uppercase tracking-tight text-[#EF4444] mb-3 flex items-center justify-center gap-2 w-full">
                                 <Sparkles size={16} /> Ready for Engineering?
                               </h4>
                               <p className="text-xs font-black text-white/90 uppercase tracking-[0.15em] leading-loose w-full">
                                 Once correctly organized and uploaded onto the grid below, click the <span className="text-[#EF4444] border-b border-[#EF4444]/30">'Send Mix Request'</span> button above to securely lock in your submission and alert the studio.
                               </p>
                             </div>
                           </motion.div>
                         )}
                       </AnimatePresence>
                       
                       {/* Upload Area */}
                       <div className="p-8 border border-dashed border-white/10 rounded-sm bg-[#111111] flex flex-col items-center justify-center text-center mb-6 shrink-0 relative overflow-hidden group transition-colors hover:bg-white/[0.02]">
                         <div className="absolute inset-0 bg-[#EF4444]/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                         <Upload size={28} className="text-white/20 mb-3 group-hover:text-[#EF4444] transition-colors relative z-10" />
                         <h4 className="text-xs font-black uppercase tracking-widest text-white/80 mb-2 relative z-10">Select or Drop Stems Here</h4>
                         <p className="text-[10px] font-bold text-white/40 max-w-lg uppercase tracking-wider leading-relaxed relative z-10">
                           Ensure all stems are exported at the identical sample rate, start accurately from 0:00, and are completely dry.
                         </p>
                         <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer z-20" onChange={handleFileUpload} disabled={isUploading} />
                       </div>
                       
                       {isUploading && (
                         <div className="mb-6 w-full h-1 bg-[#111111] border border-white/5">
                            <div className="h-full bg-[#EF4444]" style={{ width: `${uploadProgress}%` }} />
                         </div>
                       )}

                       {/* Data Table */}
                       <div className="flex-1 min-h-0 flex flex-col">
                          <div className="w-full bg-[#0A0A0A] border border-white/5 flex flex-col font-mono text-[10px] uppercase tracking-widest shadow-xl overflow-hidden rounded-sm shrink-0">
                             <div className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-white/5 bg-[#111111] text-white/40 font-black shrink-0">
                                <div className="col-span-8">Stem Name</div>
                                <div className="col-span-4 text-right">Size</div>
                             </div>
                             <div className="divide-y divide-white/5">
                                {(vaultAssets || []).map(a => (
                                  <div key={a.id} className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-white/[0.02] transition-colors">
                                     <div className="col-span-8 flex items-center gap-4">
                                        <FileAudio size={14} className="text-white/20" />
                                        <span className="truncate">{a.name}</span>
                                     </div>
                                     <div className="col-span-4 text-right text-white/40">{(a.size / (1024*1024)).toFixed(2)} MB</div>
                                  </div>
                                ))}
                                {(vaultAssets || []).length === 0 && (
                                   <div className="p-10 text-center text-white/20">NO ASSETS UPLOADED YET</div>
                                )}
                             </div>
                          </div>
                       </div>
                    </div>
                    
                    {/* Right Column (Project Notes Accordion) */}
                    <div className="w-full lg:w-[320px] xl:w-[400px] shrink-0 flex flex-col bg-[#0A0A0A] border border-white/5 rounded-sm overflow-hidden shadow-xl lg:h-full">
                       <button onClick={() => setShowNotes(!showNotes)} className="px-6 py-6 border-b border-white/5 bg-[#111111] hover:bg-white/[0.02] transition-colors w-full flex items-center justify-between group shrink-0">
                         <div className="text-[#EF4444] font-black text-[11px] uppercase tracking-[0.2em] flex items-center gap-3">
                           <FileText size={16} /> Project Notes
                         </div>
                         <ChevronRight size={16} className={`text-white/40 group-hover:text-white transition-transform duration-300 ${showNotes ? 'rotate-90 text-white' : ''}`} />
                       </button>
                       <AnimatePresence>
                         {showNotes && (
                           <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0 bg-[#0E0E0E]">
                             <div className="p-6 flex flex-col gap-8">
                               <div className="flex flex-col gap-3">
                                 <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/80">General Notes</label>
                                 <textarea 
                                   className="w-full h-40 bg-black border border-white/5 rounded-sm p-5 resize-none text-[11px] font-bold text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#EF4444]/50 transition-colors custom-scrollbar leading-relaxed" 
                                   placeholder="Add creative direction, BPM/Key info, and any specific mixing requests for the engineer here..."
                                   value={folderMetadata.notes}
                                   onChange={(e) => setFolderMetadata(prev => ({ ...prev, notes: e.target.value }))}
                                   onBlur={(e) => updateFolderNotes('notes', e.target.value)}
                                 ></textarea>
                               </div>
                               <div className="flex flex-col gap-3">
                                 <label className="text-[10px] font-black uppercase tracking-[0.2em] text-[#3B82F6] flex flex-col gap-1.5">
                                   Reference Links
                                   <span className="text-[8px] font-black tracking-widest text-[#3B82F6]/40">Drop Spotify, Apple Music, or YouTube links</span>
                                 </label>
                                 <textarea 
                                   className="w-full h-32 bg-black border border-[#3B82F6]/20 rounded-sm p-5 resize-none text-[11px] font-bold text-[#3B82F6]/90 placeholder:text-[#3B82F6]/30 focus:outline-none focus:border-[#3B82F6] transition-colors custom-scrollbar leading-relaxed" 
                                   placeholder="Paste URLs here..."
                                   value={folderMetadata.referenceLinks}
                                   onChange={(e) => setFolderMetadata(prev => ({ ...prev, referenceLinks: e.target.value }))}
                                   onBlur={(e) => updateFolderNotes('referenceLinks', e.target.value)}
                                 ></textarea>
                               </div>
                             </div>
                           </motion.div>
                         )}
                       </AnimatePresence>
                    </div>

                 </div>
              </motion.div>
            )}

            {/* REVIEW / REVISIONS PAGE (New Integration) */}
            {activeTab === 'review' && reviewTrack && (
              <motion.div key="review" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col h-full w-full pb-8">
                 <div className="flex items-center gap-4 mb-10 shrink-0">
                     <button onClick={() => { setActiveTab('masters'); setReviewTrack(null); }} className="w-12 h-12 rounded-sm bg-white/5 border border-white/10 text-white/40 hover:text-[#EF4444] hover:bg-white/10 flex items-center justify-center transition-all">
                       <ArrowLeft size={20} />
                     </button>
                     <div>
                       <h2 className="text-3xl font-display uppercase tracking-tight text-white mb-0 italic">{reviewTrack.projectName}</h2>
                       <p className="text-[10px] font-black text-[#EF4444] uppercase tracking-[0.4em] mt-1">Review Session Active</p>
                     </div>
                 </div>
                 
                 <div className="flex-1 flex gap-8 min-h-0">
                   {/* Left Column: Revision Input */}
                   <div className="flex-1 flex flex-col bg-[#0A0A0A] border border-white/5 rounded-sm overflow-hidden shadow-2xl">
                     <div className="px-8 py-6 border-b border-white/5 bg-[#111111] flex items-center gap-3 shrink-0">
                       <Sparkles size={16} className="text-[#EF4444]" />
                       <h3 className="text-xs font-black uppercase tracking-[0.2em] text-[#EF4444]">Submit Mix Notes</h3>
                     </div>
                     <div className="flex-1 p-10 flex flex-col items-center justify-center relative bg-[#0E0E0E]">
                       <div className="w-full max-w-2xl text-center mb-8">
                         <h4 className="text-[18px] font-black text-white tracking-tight mb-2 uppercase">Notice something to fix?</h4>
                         <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Your note will automatically attach to the global timeline's current position.</p>
                       </div>
                       <textarea className="w-full max-w-2xl h-40 bg-black border border-white/10 rounded-sm p-6 resize-none text-[12px] font-bold text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#EF4444]/50 transition-colors custom-scrollbar leading-loose mx-auto shadow-inner" placeholder="Example: Turn the kick drum up 2dB and widen the stereo synth slightly..."></textarea>
                       <button className="mt-8 px-20 py-6 bg-[#EF4444] text-white font-black uppercase tracking-[0.4em] text-[11px] rounded-sm hover:-translate-y-1.5 transition-all shadow-[0_20px_50px_rgba(239,68,68,0.4)] flex items-center gap-3 active:scale-[0.98] group">
                          <Zap size={16} className="group-hover:animate-pulse" />
                          Commit Revision Note
                       </button>
                    </div>
                   </div>
                   
                   {/* Right Column: Revision Ledger */}
                   <div className="w-[400px] shrink-0 flex flex-col bg-[#111111] border border-white/5 rounded-sm overflow-hidden shadow-xl">
                     <div className="px-6 py-6 border-b border-white/5 bg-[#0A0A0A] shrink-0">
                       <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Active Change Log</h3>
                     </div>
                     <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
                       <div className="p-6 rounded-sm border border-white/5 bg-black">
                         <div className="flex items-center justify-between mb-4">
                           <span className="text-[10px] font-black tracking-widest text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/20 px-3 py-1.5 rounded-sm">0:45</span>
                           <span className="text-[8px] font-black text-white/30 uppercase tracking-[0.2em] bg-white/5 px-2 py-1 rounded-sm">PENDING</span>
                         </div>
                         <p className="text-[11px] font-bold text-white/80 leading-relaxed uppercase tracking-widest">The 808 is dropping out slightly here, can we boost the sub frequencies?</p>
                       </div>
                     </div>
                   </div>
                 </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>

      {/* OVERLAY: MODALS */}
      <AnimatePresence>
        {showMixRequestModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-3xl">
            <motion.div initial={{ scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.98, opacity: 0 }} className="w-full max-w-xl bg-[#0A0A0A] border border-white/5 p-12 rounded-sm shadow-2xl relative">
                <button onClick={() => setShowMixRequestModal(false)} className="absolute top-10 right-10 text-white/20 hover:text-[#EF4444] transition-colors"><X size={24} /></button>
                <h2 className="text-3xl font-display font-black uppercase tracking-tight mb-2 italic">INITIALIZE_NODE</h2>
                <p className="text-[10px] font-black text-[#EF4444] uppercase tracking-[0.4em] mb-12">DIRECT SIGNAL CONTACT REQUEST</p>
                <div className="space-y-10">
                   <div className="space-y-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">REFERENCE_URL</label>
                      <input 
                        type="url" 
                        value={orderFormData.referenceUrl}
                        onChange={(e) => setOrderFormData({...orderFormData, referenceUrl: e.target.value})}
                        placeholder="YT / SPOTIFY IDENTITY..." 
                        className="w-full bg-black border border-white/5 p-5 text-xs font-black uppercase text-white placeholder:text-white/5 rounded-sm outline-none focus:border-[#EF4444]/40" 
                      />
                   </div>
                   <div className="space-y-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">SIGNAL_DIRECTIVES</label>
                      <textarea 
                        rows={3} 
                        value={orderFormData.notes}
                        onChange={(e) => setOrderFormData({...orderFormData, notes: e.target.value})}
                        placeholder="SONIC_OBJECTIVES..." 
                        className="w-full bg-black border border-white/5 p-5 text-xs font-black uppercase text-white placeholder:text-white/5 rounded-sm outline-none focus:border-[#EF4444]/40 resize-none" 
                      />
                   </div>
                   <div className="space-y-4">
                      <label className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">ATTACH_VAULT_STEMS</label>
                      <div className="max-h-40 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                         {(vaultAssets || []).map(a => (
                            <button
                               key={a.id}
                               onClick={() => {
                                  const alreadySelected = orderFormData.selectedFiles.includes(a.id);
                                  setOrderFormData({
                                     ...orderFormData,
                                     selectedFiles: alreadySelected 
                                        ? orderFormData.selectedFiles.filter(id => id !== a.id)
                                        : [...orderFormData.selectedFiles, a.id]
                                  });
                               }}
                               className={`w-full flex items-center justify-between p-4 rounded-sm border transition-all ${
                                  orderFormData.selectedFiles.includes(a.id)
                                     ? 'bg-[#EF4444]/10 border-[#EF4444] text-white'
                                     : 'bg-black border-white/5 text-white/40 hover:border-white/10'
                               }`}
                            >
                               <span className="text-[10px] font-black uppercase truncate">{a.name}</span>
                               <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                  orderFormData.selectedFiles.includes(a.id) ? 'bg-[#EF4444] border-transparent' : 'border-white/10'
                               }`}>
                                  {orderFormData.selectedFiles.includes(a.id) && <Check size={10} className="text-black" />}
                                </div>
                            </button>
                         ))}
                         {vaultAssets.length === 0 && (
                            <p className="text-[10px] font-black text-white/10 uppercase py-4">NO_ASSETS_FOUND</p>
                         )}
                      </div>
                   </div>
                   <button onClick={handleSubmitOrder} className="w-full py-7 bg-[#EF4444] text-white font-black uppercase tracking-[0.5em] text-[13px] rounded-sm shadow-[0_25px_60px_rgba(239,68,68,0.4)] hover:brightness-125 active:scale-[0.97] transition-all flex items-center justify-center gap-4 border border-white/5">
                      <Zap size={20} className="animate-pulse" />
                      ESTABLISH CONNECTION
                   </button>
                </div>
            </motion.div>
          </div>
        )}

        {showEquitablePrompt && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/95 backdrop-blur-3xl">
            <motion.div initial={{ scale: 0.98, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.98, opacity: 0 }} className="w-full max-w-md bg-[#0A0A0A] border border-white/5 p-16 rounded-sm shadow-2xl text-center relative">
                <button onClick={() => setShowEquitablePrompt(false)} className="absolute top-10 right-10 text-white/20 hover:text-[#EF4444] transition-colors"><X size={24} /></button>
                <div className="w-24 h-24 bg-[#EF4444]/5 border border-[#EF4444]/20 flex items-center justify-center mx-auto mb-10 text-[#EF4444] rounded-sm"><FileText size={48} /></div>
                <h2 className="text-3xl font-display font-black uppercase tracking-tight mb-4 italic">PROTOCOL_DISPATCHED</h2>
                <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.4em] leading-loose mb-12">CONTACT ESTABLISHED. REACH ENGINEER ON <span className="text-[#EF4444]">@PERONASTUDIO</span> FOR FINAL ALLOCATION.</p>
                <button onClick={() => setShowEquitablePrompt(false)} className="w-full py-6 border border-white/5 bg-white/[0.02] text-white/40 font-black uppercase tracking-[0.4em] text-[10px] hover:text-white hover:bg-white/5 transition-all rounded-sm">RETURN_TO_TERMINAL</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>    </div>
  );
}

// ─── HIGH-FIDELITY HOLD-TO-CONFIRM COMPONENT ────────────────
function HoldToConfirmButton({ onConfirm, disabled }) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (holding && !disabled) {
      const startTime = Date.now();
      const duration = 1500; // 1.5 seconds to fill

      const update = () => {
        const elapsed = Date.now() - startTime;
        const p = Math.min((elapsed / duration) * 100, 100);
        setProgress(p);

        if (p < 100) {
          timerRef.current = requestAnimationFrame(update);
        } else {
          onConfirm();
          setHolding(false);
          setProgress(0);
        }
      };
      timerRef.current = requestAnimationFrame(update);
    } else {
      cancelAnimationFrame(timerRef.current);
      setProgress(0);
    }

    return () => cancelAnimationFrame(timerRef.current);
  }, [holding, disabled, onConfirm]);

  return (
    <div className="fixed bottom-10 right-10 z-[150] group pointer-events-auto">
      <button 
        onMouseDown={() => setHolding(true)}
        onMouseUp={() => setHolding(false)}
        onMouseLeave={() => setHolding(false)}
        onTouchStart={() => setHolding(true)}
        onTouchEnd={() => setHolding(false)}
        disabled={disabled}
        className={`relative w-[320px] h-[70px] rounded-full overflow-hidden transition-all duration-500 border flex items-center justify-center gap-4 ${
          disabled 
            ? 'bg-[#111111]/80 text-white/5 border-white/5 cursor-not-allowed opacity-50' 
            : 'bg-[#0A0A0A] border-white/10 text-white shadow-[0_20px_60px_rgba(0,0,0,0.6)] hover:border-[#EF4444]/40 active:scale-[0.98]'
        }`}
      >
        {/* Fill Bar - Background Layer */}
        <div 
          className="absolute left-0 top-0 bottom-0 bg-[#EF4444] transition-all duration-100 ease-linear shadow-[0_0_30px_rgba(239,68,68,0.4)]"
          style={{ width: `${progress}%` }}
        />

        {/* Gloss Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-white/[0.05] to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <Zap size={18} className={holding ? 'animate-pulse text-white' : (disabled ? 'text-white/5' : 'text-[#EF4444]')} />
          <span className={`font-black text-[13px] uppercase tracking-[0.5em] transition-colors ${holding ? 'text-white' : (disabled ? 'text-white/5' : 'text-white')}`}>
            {progress > 0 ? `INITIALIZING... ${Math.round(progress)}%` : 'HOLD_TO_MIX'}
          </span>
        </div>
      </button>

      {!disabled && (
        <motion.div 
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute inset-0 bg-[#EF4444]/10 rounded-full blur-2xl -z-10"
        />
      )}
    </div>
  );
}
