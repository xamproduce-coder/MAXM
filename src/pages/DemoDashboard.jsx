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
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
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
      
      {/* 1. VAULT_TASKBAR (LEFT SIDEBAR) */}
      <aside className="w-[80px] hover:w-[280px] bg-[#0E0E0E] border-r border-white/5 flex flex-col transition-all duration-500 group/sidebar z-[110] relative">
         <div className="h-28 shrink-0 flex items-center justify-center border-b border-white/5 bg-[#111111]">
            <div className="w-10 h-10 rounded-sm bg-[#EF4444]/10 border border-[#EF4444]/20 flex items-center justify-center text-[#EF4444]">
               <Folder size={18} />
            </div>
         </div>
         
         <div className="flex-1 overflow-y-auto custom-scrollbar py-6">
            <div className="px-5 mb-6 text-[9px] font-black uppercase tracking-[0.3em] text-white/20 opacity-0 group-hover/sidebar:opacity-100 transition-opacity">
               Vault_Storage
            </div>
            {(vaultFolders || []).map((f) => (
              <button 
                key={f.id} 
                onClick={() => {
                  setDrilldownFolderId(f.id);
                  setActiveTab('vault');
                }}
                className={`w-full flex items-center gap-6 px-7 py-5 transition-all group/item relative ${
                  drilldownFolderId === f.id ? 'bg-[#EF4444]/10 text-white' : 'text-white/20 hover:bg-white/[0.03] hover:text-white'
                }`}
              >
                 <Folder 
                   size={22} 
                   className={`shrink-0 transition-transform ${drilldownFolderId === f.id ? 'text-[#EF4444]' : 'group-hover/item:scale-110'}`} 
                 />
                 <span className="text-[10px] font-black uppercase tracking-[0.3em] truncate opacity-0 group-hover/sidebar:opacity-100 transition-opacity whitespace-nowrap">
                   {f.name}
                 </span>
                 {drilldownFolderId === f.id && (
                   <div className="absolute left-0 w-[3px] h-8 bg-[#EF4444] rounded-r-full shadow-[0_0_15px_rgba(239,68,68,0.8)]" />
                 )}
              </button>
            ))}

            <button 
              onClick={handleCreateFolder}
              className="w-full mt-4 flex items-center gap-6 px-7 py-5 text-white/10 hover:text-[#EF4444] group/add transition-colors border-t border-white/[0.02]"
            >
               <Plus size={22} className="shrink-0 group-hover/add:rotate-90 transition-transform" />
               <span className="text-[9px] font-black uppercase tracking-[0.3em] opacity-0 group-hover/sidebar:opacity-100 transition-opacity whitespace-nowrap">
                 Init_New_Folder
               </span>
            </button>
         </div>

         <div className="p-6 border-t border-white/5 opacity-0 group-hover/sidebar:opacity-100 transition-opacity text-center">
            <div className="p-4 bg-black rounded-sm border border-white/5 inline-block w-full">
                <p className="text-[8px] font-black text-white/20 uppercase tracking-widest mb-2">Node_Status</p>
                <div className="flex items-center justify-center gap-2">
                   <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                   <span className="text-[9px] font-black uppercase tracking-widest">Connected</span>
                </div>
            </div>
         </div>
      </aside>

      {/* 2. Main Terminal Content */}
      <div className="flex-1 flex flex-col min-w-0 z-10 relative">
        <div className="h-28 shrink-0 border-b border-white/[0.02]" />

        <main className="flex-1 overflow-hidden relative p-12 flex flex-col">
          <AnimatePresence mode="wait">
            
            {/* TAB: MASTERS (Project Stream) */}
            {activeTab === 'masters' && (
              <motion.div key="masters" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-[1400px] mx-auto w-full h-full flex flex-col overflow-hidden">
                <div className="flex items-center justify-between mb-12 shrink-0">
                    <div>
                       <h2 className="text-3xl font-display uppercase tracking-tight m-0 italic flex items-center gap-4">
                          PROJECT_ALBUM
                          <span className="text-[10px] font-black text-emerald-500 border border-emerald-500/20 px-3 py-1 bg-emerald-500/5 rounded-sm not-italic tracking-[0.3em]">FINALIZED_NODES</span>
                       </h2>
                       <p className="text-[10px] font-black text-white/20 mt-3 uppercase tracking-[0.4em]">Broadcast-ready_Artifact_Ledger</p>
                    </div>
                </div>

                <div className="perona-card p-0 bg-[#0A0A0A] border-white/5 rounded-sm overflow-hidden shadow-2xl flex-1 flex flex-col min-h-0">
                   <div className="grid grid-cols-12 gap-4 px-10 py-6 bg-[#111111] border-b border-white/5 text-[9px] font-black uppercase tracking-[0.4em] text-white/20 shrink-0">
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
                          <div 
                            key={o.id}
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
                                    }}
                                    className="px-6 py-3 bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20 rounded-sm font-black text-[9px] uppercase tracking-widest hover:bg-[#EF4444] hover:text-white transition-all shadow-lg"
                                  >
                                    REQUEST CHANGES
                                  </button>
                                )}
                             </div>
                          </div>
                        );
                      })}
                   </div>
                </div>
              </motion.div>
            )}

            {/* TAB: CONSOLE_CENTRE (Stems) */}
            {activeTab === 'vault' && (
              <motion.div key="console" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-[1400px] mx-auto w-full h-full flex flex-col overflow-hidden pb-12">
                 
                 <div className="flex items-center justify-between mb-10 shrink-0">
                    <div>
                       <h2 className="text-3xl font-display uppercase tracking-tight m-0 italic flex items-center gap-4">
                          {drilldownFolderId 
                             ? (vaultFolders.find(f => f.id === drilldownFolderId)?.name || 'ACTIVE_NODE') 
                             : 'CONSOLE_CENTRE'}
                          <span className="text-[10px] font-black text-[#EF4444] border border-[#EF4444]/20 px-3 py-1 bg-[#EF4444]/5 rounded-sm not-italic tracking-[0.3em]">LIVE_SIGNAL</span>
                       </h2>
                       <p className="text-[10px] font-black text-white/20 mt-3 uppercase tracking-[0.4em]">Multi-track_Stem_Allocation_Grid</p>
                    </div>

                    <div className="flex items-center gap-6">
                       <div className="p-8 border border-dashed border-white/5 rounded-sm bg-[#111111]/40 flex items-center gap-6 group hover:border-[#EF4444]/20 transition-all cursor-pointer relative overflow-hidden">
                          <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={handleFileUpload} disabled={isUploading} />
                          <Upload size={18} className="text-[#EF4444] group-hover:scale-110 transition-transform" />
                          <div className="text-left">
                             <p className="text-[10px] font-black uppercase text-white tracking-widest">Import_Signal</p>
                             <p className="text-[8px] font-black uppercase text-white/20 tracking-widest mt-0.5">WAV / MP3 Handover</p>
                          </div>
                       </div>
                       <button onClick={() => setShowMixRequestModal(true)} className="px-10 py-6 bg-[#EF4444] text-white font-black text-[12px] uppercase tracking-[0.4em] rounded-sm shadow-[0_20px_40px_rgba(239,68,68,0.3)] hover:-translate-y-1 transition-all border border-white/10 active:scale-[0.98]">
                          SYNC_SESSION
                       </button>
                    </div>
                 </div>

                 {/* Console Layer Grid */}
                 <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto custom-scrollbar pr-2 pb-12">
                    <div className="grid grid-cols-12 gap-10 px-10 py-4 bg-[#111111] border-b border-white/5 text-[9px] font-black uppercase tracking-[0.5em] text-white/20 shrink-0 rounded-t-sm">
                       <div className="col-span-5">SIGNAL_SOURCE (STEM)</div>
                       <div className="col-span-2 text-center">ANALYTICS</div>
                       <div className="col-span-2 text-center">METERING</div>
                       <div className="col-span-3 text-right pr-6">SIGNAL_MODULATION</div>
                    </div>

                    <div className="space-y-2">
                       {(vaultAssets || []).filter(a => a.folderId === (drilldownFolderId || 'root')).length > 0 ? (
                         (vaultAssets || []).filter(a => a.folderId === (drilldownFolderId || 'root')).map((stem, idx) => (
                           <div 
                             key={stem.id} 
                             className="grid grid-cols-12 gap-10 px-10 py-6 items-center bg-[#111111]/40 border border-white/5 hover:border-[#EF4444]/30 hover:bg-white/[0.02] transition-all group/stem rounded-sm relative overflow-hidden"
                           >
                              <div className="absolute left-0 top-0 bottom-0 w-[4px] bg-white/5 group-hover/stem:bg-[#EF4444] transition-colors" />

                              <div className="col-span-5 flex items-center gap-8">
                                 <div className="w-14 h-14 bg-black border border-white/5 rounded-sm flex items-center justify-center relative">
                                    <FileAudio size={20} className="text-white/10 group-hover/stem:text-[#EF4444] transition-colors" />
                                    <span className="absolute -bottom-2 -left-2 text-[8px] font-black bg-black border border-white/5 text-white/20 px-1.5 py-0.5 rounded-sm">0{idx + 1}</span>
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <input 
                                       type="text" 
                                       defaultValue={stem.name}
                                       className="bg-transparent border-none text-[13px] font-black uppercase tracking-widest text-white group-hover/stem:text-[#EF4444] transition-colors w-full focus:outline-none focus:text-[#EF4444]"
                                    />
                                    <div className="flex items-center gap-4 mt-2">
                                       <span className="text-[8px] font-black text-white/15 uppercase tracking-widest">DRY_SIGNAL</span>
                                       <div className="w-1 h-1 rounded-full bg-white/5" />
                                       <span className="text-[8px] font-black text-white/15 uppercase tracking-widest">{(stem.size / (1024*1024)).toFixed(1)}MB</span>
                                    </div>
                                 </div>
                              </div>

                              <div className="col-span-2 flex flex-col items-center gap-1">
                                 <p className="text-[10px] font-black text-white/60 tabular-nums uppercase tracking-widest">{stem.type?.split('/')[1] || 'WAV'}</p>
                                 <div className="w-20 h-1 bg-white/5 rounded-full overflow-hidden">
                                     <div className="h-full bg-[#EF4444]/40 w-full" />
                                 </div>
                              </div>

                              <div className="col-span-2 flex justify-center">
                                 <div className="flex items-end gap-[3px] h-6">
                                    {[0.4, 0.7, 0.3, 0.9, 0.5, 0.8].map((h, i) => (
                                      <motion.div 
                                        key={i}
                                        animate={{ height: playing && currentAudioUrl === stem.fileUrl ? [`${h*100}%`, `${h*40}%`, `${h*100}%`] : `15%` }}
                                        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                                        className="w-[4px] bg-[#EF4444]/30 rounded-t-full"
                                      />
                                    ))}
                                 </div>
                              </div>

                              <div className="col-span-3 flex justify-end gap-3 items-center">
                                 <button 
                                   onClick={() => handleTogglePlay(stem.fileUrl)}
                                   className={`w-12 h-12 rounded-sm border transition-all flex items-center justify-center ${
                                     currentAudioUrl === stem.fileUrl && playing 
                                       ? 'bg-[#EF4444] border-transparent text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                                       : 'bg-black border-white/5 text-white/40 hover:text-white hover:border-white/20'
                                   }`}
                                 >
                                    {currentAudioUrl === stem.fileUrl && playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
                                 </button>
                                 <button className="px-6 py-3 rounded-sm border border-white/5 bg-white/[0.03] text-white/20 text-[9px] font-black uppercase tracking-widest hover:border-[#EF4444]/40 hover:text-[#EF4444] transition-all ml-4">
                                    MODULATE
                                 </button>
                              </div>
                           </div>
                         ))
                       ) : (
                         <div className="py-40 text-center border border-dashed border-white/5 rounded-sm bg-[#111111]/20">
                            <Upload size={40} className="mx-auto text-[#EF4444]/20 mb-6" />
                            <p className="text-[10px] font-black text-white/10 uppercase tracking-[0.6em] mb-8">NO_SIGNALS_DETECTED_IN_THIS_NODE</p>
                         </div>
                       )}
                    </div>
                 </div>
              </motion.div>
            )}

            {/* TAB: REVIEW (Session Workspace) */}
            {activeTab === 'review' && reviewTrack && (
              <motion.div key="review" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col h-full w-full">
                 <div className="flex items-center gap-6 mb-12 shrink-0">
                     <button onClick={() => { setActiveTab('masters'); setReviewTrack(null); }} className="w-14 h-14 rounded-sm bg-white/5 border border-white/10 text-white/40 hover:text-[#EF4444] hover:bg-white/10 flex items-center justify-center transition-all">
                       <ArrowLeft size={22} />
                     </button>
                     <div>
                        <h2 className="text-3xl font-display uppercase tracking-tight text-white mb-0 italic">{reviewTrack.projectName}</h2>
                        <p className="text-[10px] font-black text-[#EF4444] uppercase tracking-[0.4em] mt-2">Active_Signal_Critique</p>
                     </div>
                 </div>
                 
                 <div className="flex-1 flex gap-10 min-h-0">
                    <div className="flex-1 flex flex-col bg-[#0A0A0A] border border-white/5 rounded-sm overflow-hidden shadow-2xl">
                      <div className="px-8 py-8 border-b border-white/5 bg-[#111111] flex items-center gap-4 shrink-0">
                        <Sparkles size={18} className="text-[#EF4444]" />
                        <h3 className="text-xs font-black uppercase tracking-[0.3em] text-[#EF4444]">Signal_Modulation_Notes</h3>
                      </div>
                      <div className="flex-1 p-12 flex flex-col items-center justify-center relative bg-[#0E0E0E]">
                        <textarea className="w-full max-w-2xl h-60 bg-black border border-white/10 rounded-sm p-8 resize-none text-[13px] font-bold text-white/90 placeholder:text-white/20 focus:outline-none focus:border-[#EF4444]/50 transition-colors custom-scrollbar leading-loose mx-auto shadow-inner" placeholder="INPUT_SIGNAL_DIRECTIVES..."></textarea>
                        <button className="mt-12 px-20 py-8 bg-[#EF4444] text-white font-black uppercase tracking-[0.5em] text-[12px] rounded-sm hover:-translate-y-1.5 transition-all shadow-[0_25px_60px_rgba(239,68,68,0.4)] flex items-center gap-4 active:scale-[0.98] group">
                           <Zap size={18} className="group-hover:animate-pulse" />
                           COMMIT_MOD_PINS
                        </button>
                     </div>
                    </div>
                    
                    <div className="w-[450px] shrink-0 flex flex-col bg-[#111111] border border-white/5 rounded-sm overflow-hidden shadow-xl">
                      <div className="px-8 py-8 border-b border-white/5 bg-[#0A0A0A] shrink-0">
                        <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">Protocol_Revision_Ledger</h3>
                      </div>
                      <div className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-6">
                        <div className="p-8 rounded-sm border border-white/5 bg-black/40 relative">
                          <div className="flex items-center justify-between mb-6">
                            <span className="text-[11px] font-black tracking-[0.3em] text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/20 px-4 py-2 rounded-sm">01:42_REF</span>
                            <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.3em] bg-white/5 px-3 py-1.5 rounded-sm">PENDING</span>
                          </div>
                          <p className="text-[12px] font-bold text-white/70 leading-relaxed uppercase tracking-widest">The transient attack on the lead synth is too aggressive in the mid-range. needs softening.</p>
                        </div>
                      </div>
                    </div>
                 </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>

        {/* 3. GLOBAL_PLAYER (BOTTOM CONTROL STATION) */}
        <div className="h-32 bg-[#0E0E0E] border-t border-white/5 z-[100] px-12 flex items-center justify-between shadow-[0_-20px_50px_rgba(0,0,0,0.5)] shrink-0 pr-[400px]">
            <div className="flex items-center gap-12 w-[450px]">
               <div className="flex items-center gap-8">
                  <button className="text-white/20 hover:text-white transition-colors group">
                    <ArrowLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => setPlaying(!playing)}
                    className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:scale-105 active:scale-95 transition-all"
                  >
                     {playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" className="ml-1" />}
                  </button>
                  <button className="text-white/20 hover:text-white transition-colors group">
                    <ArrowLeft size={24} className="rotate-180 group-hover:translate-x-1 transition-transform" />
                  </button>
               </div>

               <div className="flex flex-col gap-2.5 flex-1 min-w-0">
                  <h4 className="text-[12px] font-black uppercase tracking-[0.2em] truncate text-white">
                     {vaultAssets.find(a => a.fileUrl === currentAudioUrl)?.name || 'NO_SIGNAL_LOCKED'}
                  </h4>
                  <div className="flex items-center gap-4">
                     <span className="text-[9px] font-black text-[#EF4444] uppercase tracking-[0.4em] animate-pulse">Live_Signal</span>
                     <div className="flex-1 h-[2px] bg-white/5 rounded-full overflow-hidden">
                        <motion.div 
                          animate={{ width: playing ? ['10%', '70%', '30%', '90%', '50%'] : '0%' }}
                          transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                          className="h-full bg-[#EF4444] shadow-[0_0_15px_rgba(239,68,68,1)]"
                        />
                     </div>
                  </div>
               </div>
            </div>

            {/* Central Timeline */}
            <div className="flex-1 max-w-[900px] flex items-center gap-10 px-12">
               <span className="text-[12px] font-black tabular-nums text-white/30 tracking-widest">{formatTime(currentTime)}</span>
               <div className="flex-1 group relative py-6">
                  <input 
                    type="range" 
                    min="0"
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-[4px] bg-white/5 rounded-full appearance-none cursor-pointer focus:outline-none accent-[#EF4444] hover:bg-white/10 transition-all" 
                  />
                  <div className="absolute top-1/2 -translate-y-1/2 left-0 h-[4px] bg-[#EF4444] rounded-full pointer-events-none shadow-[0_0_10px_rgba(239,68,68,0.5)]" style={{ width: `${(currentTime / (duration || 1)) * 100}%` }} />
               </div>
               <span className="text-[12px] font-black tabular-nums text-white/30 tracking-widest">{formatTime(duration)}</span>
            </div>

            {/* Master Modulation Controls */}
        </div>
      </div>

      <HoldToConfirmButton 
        onConfirm={() => navigate('/services')} 
        disabled={!drilldownFolderId}
      />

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
      </AnimatePresence>
    </div>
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
    <div className="fixed bottom-36 right-10 z-[150] group pointer-events-auto">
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
