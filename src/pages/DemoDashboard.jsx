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
  updateVaultFolder,
  updateAsset,
  deleteAsset,
  updateFolderName,
  deleteVaultFolder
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
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'vault';
  const setActiveTab = (tab) => setSearchParams({ tab });
  const [searchQuery, setSearchQuery] = useState('');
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
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const newFolderInputRef = useRef(null);

  const [selectedItemId, setSelectedItemId] = useState(null);
  const [itemType, setItemType] = useState(null); // 'folder' | 'asset'
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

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

   const handleCreateFolder = () => {
     setIsCreatingFolder(true);
     setNewFolderName('');
     // Focus handled by useEffect
   };

   const commitNewFolder = async () => {
     if (!newFolderName.trim() || !user) {
        setIsCreatingFolder(false);
        return;
     }
     try {
       await createVaultFolder(user.uid, newFolderName.trim());
       const folders = await getVaultFolders(user.uid);
       setVaultFolders(folders);
       setIsCreatingFolder(false);
       setNewFolderName('');
     } catch (err) {
       console.error('Folder creation failed:', err);
       setIsCreatingFolder(false);
     }
   };

   useEffect(() => {
     if (isCreatingFolder && newFolderInputRef.current) {
        newFolderInputRef.current.focus();
     }
   }, [isCreatingFolder]);

   const handleSelectItem = (id, type) => {
     setSelectedItemId(id === selectedItemId ? null : id);
     setItemType(type);
     if (id !== selectedItemId) {
       const item = type === 'folder' 
         ? vaultFolders.find(f => f.id === id) 
         : vaultAssets.find(a => a.id === id);
       setRenameValue(item?.name || '');
     }
     setIsRenaming(false);
   };

   const handleRename = async () => {
     if (!renameValue.trim() || !selectedItemId) return;
     try {
       if (itemType === 'folder') {
         await updateFolderName(selectedItemId, renameValue.trim());
         setVaultFolders(prev => prev.map(f => f.id === selectedItemId ? { ...f, name: renameValue.trim() } : f));
       } else {
         await updateAsset(selectedItemId, { name: renameValue.trim() });
         setVaultAssets(prev => prev.map(a => a.id === selectedItemId ? { ...a, name: renameValue.trim() } : a));
       }
       setIsRenaming(false);
     } catch (err) {
       console.error('Rename failed:', err);
     }
   };

   const handleDeleteItem = async () => {
     if (!selectedItemId || !confirm('REALLY_DELETE_OBJECT?')) return;
     try {
       if (itemType === 'folder') {
         await deleteVaultFolder(selectedItemId);
         setVaultFolders(prev => prev.filter(f => f.id !== selectedItemId));
         if (drilldownFolderId === selectedItemId) setDrilldownFolderId(null);
       } else {
         await deleteAsset(selectedItemId);
         setVaultAssets(prev => prev.filter(a => a.id !== selectedItemId));
       }
       setSelectedItemId(null);
     } catch (err) {
       console.error('Delete failed:', err);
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
      <aside className="w-[80px] hover:w-[224px] bg-[#0E0E0E] border-r border-white/5 flex flex-col transition-all duration-[500ms] delay-[2000ms] hover:delay-[0ms] ease-[0.16,1,0.3,1] group/sidebar z-[110] relative">
         <div className="h-28 shrink-0 flex items-center justify-center border-b border-white/5 bg-[#111111]">
            <div className="w-10 h-10 rounded-sm bg-[#EF4444]/10 border border-[#EF4444]/20 flex items-center justify-center text-[#EF4444]">
               <Folder size={18} />
            </div>
         </div>
         
         <div className="flex-1 overflow-y-auto custom-scrollbar py-6">
            <div className="px-5 mb-6 text-[9px] font-black uppercase tracking-[0.3em] text-white/20 opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms]">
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
                   className={`shrink-0 transition-transform duration-[500ms] ${drilldownFolderId === f.id ? 'text-[#EF4444]' : 'group-hover/item:scale-110'}`} 
                 />
                 <span className="text-[10px] font-black uppercase tracking-[0.3em] truncate opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms] whitespace-nowrap">
                   {f.name}
                 </span>
                 {drilldownFolderId === f.id && (
                   <div className="absolute left-0 w-[3px] h-8 bg-[#EF4444] rounded-r-full shadow-[0_0_15px_rgba(239,68,68,0.8)]" />
                 )}
              </button>
            ))}

            {isCreatingFolder && (
              <div className="w-full flex items-center gap-6 px-7 py-5 bg-[#EF4444]/5 border-y border-[#EF4444]/10 relative group-hover/sidebar:animate-pulse">
                 <Folder size={22} className="shrink-0 text-[#EF4444]" />
                 <input 
                   ref={newFolderInputRef}
                   type="text"
                   value={newFolderName}
                   onChange={(e) => setNewFolderName(e.target.value)}
                   onKeyDown={(e) => {
                      if (e.key === 'Enter') commitNewFolder();
                      if (e.key === 'Escape') setIsCreatingFolder(false);
                   }}
                   onBlur={commitNewFolder}
                   placeholder="TYPE_NAME..."
                   className="bg-transparent border-none text-[10px] font-black uppercase tracking-[0.3em] text-white focus:outline-none w-full opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms] placeholder:text-white/10"
                 />
                 <div className="absolute left-0 w-[3px] h-8 bg-[#EF4444] rounded-r-full" />
              </div>
            )}

            <button 
              onClick={handleCreateFolder}
              className="w-full mt-4 flex items-center gap-6 px-7 py-5 text-white/10 hover:text-[#EF4444] group/add transition-colors border-t border-white/[0.02]"
            >
               <Plus size={22} className="shrink-0 group-hover/add:rotate-90 transition-transform duration-[500ms]" />
               <span className="text-[9px] font-black uppercase tracking-[0.3em] opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms] whitespace-nowrap">
                 Init_New_Folder
               </span>
            </button>
         </div>

         <div className="mt-auto border-t border-white/5 bg-black/40 overflow-hidden">
            {/* Reallocated Upload Signal */}
            <div className="relative group/upload h-20 flex items-center transition-all cursor-pointer hover:bg-[#EF4444]/10">
               <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={handleFileUpload} disabled={isUploading} />
               <div className="flex items-center gap-6 px-7 w-full">
                  <Upload size={22} className="shrink-0 text-[#EF4444]" />
                  <div className="flex flex-col opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms]">
                     <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white whitespace-nowrap">
                        {isUploading ? 'Ingesting...' : 'Import_Signal_Node'}
                     </span>
                     <span className="text-[7px] font-black uppercase tracking-[0.4em] text-white/20 mt-1">Multi-track_Handover</span>
                  </div>
               </div>
            </div>

            {/* System Telemetry */}
            <div className="h-16 flex items-center px-7 gap-6">
               <div className="relative">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <div className="absolute inset-0 bg-emerald-500/40 rounded-full blur-[4px] animate-pulse" />
               </div>
               <div className="flex flex-col opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-[500ms] delay-[2000ms] group-hover/sidebar:delay-[0ms]">
                  <span className="text-[9px] font-black uppercase tracking-[0.4em] text-emerald-500/80">Protocol_Online</span>
                  <span className="text-[7px] font-black uppercase tracking-[0.4em] text-white/10 mt-0.5">Secure_Signal_Encrypted</span>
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
              <motion.div 
                key="console" 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }} 
                transition={{ duration: 1.5 }}
                className="max-w-[1400px] mx-auto w-full h-full flex gap-12 overflow-hidden"
              >
                 {/* EXPLORER MAIN AREA */}
                 <div className="flex-1 flex flex-col min-w-0">
                    <div className="flex items-center justify-between mb-10 shrink-0">
                       <div className="flex items-center gap-6">
                          {drilldownFolderId && (
                             <button 
                               onClick={() => setDrilldownFolderId(null)}
                               className="w-10 h-10 rounded-sm bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white transition-colors"
                             >
                                <ArrowLeft size={16} />
                             </button>
                          )}
                          <div>
                             <h2 className="text-3xl font-display uppercase tracking-tight m-0 italic flex items-center gap-4">
                                {drilldownFolderId 
                                   ? (vaultFolders.find(f => f.id === drilldownFolderId)?.name || 'ACTIVE_NODE') 
                                   : 'VAULT_ROOT'}
                                <span className="text-[10px] font-black text-[#EF4444] border border-[#EF4444]/20 px-3 py-1 bg-[#EF4444]/5 rounded-sm not-italic tracking-[0.3em]">SECURE_STORAGE</span>
                             </h2>
                             <div className="flex items-center gap-2 mt-2">
                                <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.4em]">
                                   {drilldownFolderId ? 'Subnode_Exploration' : 'Root_Directory'}
                                </span>
                                {drilldownFolderId && (
                                  <>
                                    <div className="w-1 h-1 rounded-full bg-white/10" />
                                    <span className="text-[9px] font-black text-[#EF4444] uppercase tracking-[0.4em] animate-pulse">Live_Signal</span>
                                  </>
                                )}
                             </div>
                          </div>
                       </div>

                       <div className="flex items-center gap-6">
                          <div className="relative w-64">
                             <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20" />
                             <input 
                                type="text"
                                placeholder="SEARCH_VAULT..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-black border border-white/5 pl-10 pr-4 py-3 text-[9px] font-black uppercase tracking-widest text-white placeholder:text-white/10 rounded-sm focus:border-[#EF4444]/40 outline-none transition-all"
                             />
                          </div>
                          <button 
                            onClick={() => setIsCreatingFolder(true)}
                            className="px-6 py-3 border border-white/5 bg-white/[0.03] text-white/40 text-[9px] font-black uppercase tracking-widest hover:border-white/20 hover:text-white transition-all rounded-sm flex items-center gap-3"
                          >
                             <Folder size={14} /> NEW_FOLDER
                          </button>
                          
                          <label className="px-6 py-3 border border-white/5 bg-white/[0.03] text-white/40 text-[9px] font-black uppercase tracking-widest hover:border-white/20 hover:text-white transition-all rounded-sm flex items-center gap-3 cursor-pointer">
                             <Upload size={14} /> ADD_SOUNDTRACK
                             <input type="file" multiple className="hidden" onChange={handleFileUpload} />
                          </label>
                          <HoldToConfirmButton 
                            onConfirm={() => setShowMixRequestModal(true)} 
                            disabled={!drilldownFolderId}
                            compact={true}
                          />
                       </div>
                    </div>

                    {/* FOLDER/FILE GRID */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar pr-4 pb-12">
                       <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                          
                          {/* ROOT FOLDERS (Only if in root) */}
                          {!drilldownFolderId && (vaultFolders || [])
                            .filter(f => f.name?.toLowerCase().includes(searchQuery.toLowerCase()))
                            .map((f) => (
                             <motion.div 
                               key={f.id}
                               whileHover={{ y: -5 }}
                               onDoubleClick={() => setDrilldownFolderId(f.id)}
                               onClick={() => handleSelectItem(f.id, 'folder')}
                               className={`p-6 rounded-sm border transition-all cursor-pointer group flex flex-col items-center gap-4 text-center ${
                                 selectedItemId === f.id 
                                   ? 'bg-[#EF4444]/10 border-[#EF4444]/40 shadow-[0_0_30px_rgba(239,68,68,0.1)]' 
                                   : 'bg-[#111111]/40 border-white/5 hover:border-white/20'
                               }`}
                             >
                                <div className={`w-16 h-16 rounded-sm flex items-center justify-center transition-colors ${
                                   selectedItemId === f.id ? 'bg-[#EF4444]/20 text-[#EF4444]' : 'bg-black text-white/10 group-hover:text-white/40'
                                }`}>
                                   <Folder size={32} />
                                </div>
                                <div className="space-y-1 w-full overflow-hidden">
                                   <p className={`text-[11px] font-black uppercase tracking-widest truncate ${selectedItemId === f.id ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>
                                      {f.name}
                                   </p>
                                   <p className="text-[8px] font-black text-white/10 uppercase tracking-widest">Folder</p>
                                </div>
                             </motion.div>
                          ))}

                          {/* ASSETS */}
                          {(vaultAssets || [])
                            .filter(a => a.folderId === (drilldownFolderId || 'root'))
                            .filter(a => a.name?.toLowerCase().includes(searchQuery.toLowerCase()))
                            .map((asset) => (
                             <motion.div 
                               key={asset.id}
                               whileHover={{ y: -5 }}
                               onClick={() => handleSelectItem(asset.id, 'asset')}
                               className={`p-6 rounded-sm border transition-all cursor-pointer group flex flex-col items-center gap-4 text-center ${
                                 selectedItemId === asset.id 
                                   ? 'bg-[#EF4444]/10 border-[#EF4444]/40 shadow-[0_0_30px_rgba(239,68,68,0.1)]' 
                                   : 'bg-[#111111]/40 border-white/5 hover:border-white/20'
                               }`}
                             >
                                <div className={`w-16 h-16 rounded-sm flex items-center justify-center transition-colors ${
                                   selectedItemId === asset.id ? 'bg-[#EF4444]/20 text-[#EF4444]' : 'bg-black text-white/10 group-hover:text-white/40'
                                }`}>
                                   <FileAudio size={32} />
                                </div>
                                <div className="space-y-1 w-full overflow-hidden">
                                   <p className={`text-[11px] font-black uppercase tracking-widest truncate ${selectedItemId === asset.id ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>
                                      {asset.name}
                                   </p>
                                   <p className="text-[8px] font-black text-white/10 uppercase tracking-widest">
                                      {(asset.size / (1024*1024)).toFixed(1)}MB AUDIO
                                   </p>
                                </div>
                             </motion.div>
                          ))}

                          {/* EMPTY STATE */}
                          {!drilldownFolderId && (vaultFolders || []).length === 0 && (vaultAssets || []).filter(a => a.folderId === 'root').length === 0 && (
                             <div className="col-span-full py-40 text-center border border-dashed border-white/5 rounded-sm bg-[#111111]/20">
                                <Search size={40} className="mx-auto text-white/5 mb-6" />
                                <p className="text-[10px] font-black text-white/10 uppercase tracking-[0.6em]">NO_OBJECTS_DETECTED_IN_ROOT</p>
                             </div>
                          )}

                          {drilldownFolderId && (vaultAssets || []).filter(a => a.folderId === drilldownFolderId).length === 0 && (
                             <div className="col-span-full py-40 text-center border border-dashed border-white/5 rounded-sm bg-[#111111]/20">
                                <Upload size={40} className="mx-auto text-[#EF4444]/20 mb-6" />
                                <p className="text-[10px] font-black text-white/10 uppercase tracking-[0.6em] mb-4">NODE_CONTENT_EMPTY</p>
                                <p className="text-[8px] font-black text-white/5 uppercase tracking-[0.4em]">DROP_SIGNAL_ARTIFACTS_INTO_TASKBAR_TO_INGEST</p>
                             </div>
                          )}
                       </div>
                    </div>
                 </div>

                 {/* INFO PANEL (RIGHT SIDEBAR) */}
                 <div className={`w-[350px] shrink-0 bg-[#0E0E0E] border-l border-white/5 transition-all duration-500 overflow-hidden flex flex-col ${selectedItemId ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 w-0'}`}>
                    {selectedItemId && (
                       <div className="flex-1 flex flex-col p-8">
                          <div className="flex items-center justify-between mb-10">
                             <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Object_Telemetry</h3>
                             <button onClick={() => setSelectedItemId(null)} className="text-white/20 hover:text-white transition-colors">
                                <X size={16} />
                             </button>
                          </div>

                          <div className="flex flex-col items-center text-center mb-10">
                             <div className="w-24 h-24 bg-black border border-white/5 rounded-sm flex items-center justify-center text-[#EF4444] mb-6 shadow-2xl shadow-black">
                                {itemType === 'folder' ? <Folder size={40} /> : <FileAudio size={40} />}
                             </div>
                             
                             {isRenaming ? (
                                <div className="w-full space-y-4">
                                   <input 
                                      type="text"
                                      value={renameValue}
                                      onChange={(e) => setRenameValue(e.target.value)}
                                      onKeyDown={(e) => {
                                         if (e.key === 'Enter') handleRename();
                                         if (e.key === 'Escape') setIsRenaming(false);
                                      }}
                                      autoFocus
                                      className="w-full bg-black border border-[#EF4444]/40 p-4 text-xs font-black uppercase text-white rounded-sm outline-none text-center"
                                   />
                                   <div className="flex gap-2">
                                      <button onClick={handleRename} className="flex-1 py-3 bg-[#EF4444] text-white text-[9px] font-black uppercase tracking-widest rounded-sm">SAVE</button>
                                      <button onClick={() => setIsRenaming(false)} className="flex-1 py-3 bg-white/5 text-white/40 text-[9px] font-black uppercase tracking-widest rounded-sm">CANCEL</button>
                                   </div>
                                </div>
                             ) : (
                                <>
                                   <h4 className="text-xl font-display uppercase italic tracking-tight mb-2 truncate w-full px-4">
                                      {itemType === 'folder' 
                                         ? vaultFolders.find(f => f.id === selectedItemId)?.name 
                                         : vaultAssets.find(a => a.id === selectedItemId)?.name}
                                   </h4>
                                   <p className="text-[10px] font-black text-[#EF4444] uppercase tracking-[0.3em]">
                                      {itemType === 'folder' ? 'Sub-node Directory' : 'Audio Signal Stream'}
                                   </p>
                                </>
                             )}
                          </div>

                          <div className="space-y-6 flex-1">
                             <div className="space-y-2">
                                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-white/10">Parameters</p>
                                <div className="grid grid-cols-2 gap-2">
                                   <div className="bg-black/40 border border-white/[0.02] p-4 rounded-sm">
                                      <p className="text-[7px] font-black text-white/20 uppercase mb-1">Created</p>
                                      <p className="text-[9px] font-black text-white/60">
                                         {(() => {
                                            const item = itemType === 'folder' ? vaultFolders.find(f => f.id === selectedItemId) : vaultAssets.find(a => a.id === selectedItemId);
                                            return item?.createdAt?.seconds ? new Date(item.createdAt.seconds * 1000).toLocaleDateString() : 'REALTIME';
                                         })()}
                                      </p>
                                   </div>
                                   <div className="bg-black/40 border border-white/[0.02] p-4 rounded-sm">
                                      <p className="text-[7px] font-black text-white/20 uppercase mb-1">Status</p>
                                      <p className="text-[9px] font-black text-emerald-500">ENCRYPTED</p>
                                   </div>
                                </div>
                             </div>

                             {itemType === 'asset' && (
                                <div className="space-y-2">
                                   <p className="text-[8px] font-black uppercase tracking-[0.3em] text-white/10">Audio_Specs</p>
                                   <div className="bg-black/40 border border-white/[0.02] p-4 rounded-sm flex items-center justify-between">
                                      <div className="space-y-1">
                                         <p className="text-[7px] font-black text-white/20 uppercase">File_Size</p>
                                         <p className="text-[10px] font-black text-white/80">
                                            {(vaultAssets.find(a => a.id === selectedItemId)?.size / (1024*1024)).toFixed(2)} MB
                                         </p>
                                      </div>
                                      <div className="space-y-1 text-right">
                                         <p className="text-[7px] font-black text-white/20 uppercase">Format</p>
                                         <p className="text-[10px] font-black text-white/80 uppercase">
                                            {vaultAssets.find(a => a.id === selectedItemId)?.type?.split('/')[1] || 'WAV'}
                                         </p>
                                      </div>
                                   </div>
                                </div>
                             )}

                             {itemType === 'asset' && (
                                <button 
                                  onClick={() => handleTogglePlay(vaultAssets.find(a => a.id === selectedItemId)?.fileUrl)}
                                  className="w-full py-5 border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444] text-[10px] font-black uppercase tracking-widest rounded-sm hover:bg-[#EF4444] hover:text-white transition-all flex items-center justify-center gap-4"
                                >
                                   {playing && currentAudioUrl === vaultAssets.find(a => a.id === selectedItemId)?.fileUrl ? (
                                      <><Pause size={14} fill="currentColor" /> PAUSE_SIGNAL_STREAM</>
                                   ) : (
                                      <><Play size={14} fill="currentColor" /> PREVIEW_SIGNAL_STREAM</>
                                   )}
                                </button>
                             )}
                          </div>

                          <div className="pt-8 border-t border-white/5 grid grid-cols-3 gap-4">
                             <button 
                               onClick={() => setIsRenaming(true)}
                               className="flex flex-col items-center gap-2 text-white/20 hover:text-white transition-colors"
                             >
                                <div className="w-10 h-10 rounded-sm bg-white/5 flex items-center justify-center"><Download size={14} className="rotate-180" /></div>
                                <span className="text-[7px] font-black uppercase tracking-widest">Rename</span>
                             </button>
                             <a 
                               href={itemType === 'asset' ? vaultAssets.find(a => a.id === selectedItemId)?.fileUrl : '#'} 
                               download 
                               className={`flex flex-col items-center gap-2 transition-colors ${itemType === 'folder' ? 'opacity-20 cursor-not-allowed' : 'text-white/20 hover:text-white'}`}
                             >
                                <div className="w-10 h-10 rounded-sm bg-white/5 flex items-center justify-center"><Download size={14} /></div>
                                <span className="text-[7px] font-black uppercase tracking-widest">Decrypt</span>
                             </a>
                             <button 
                               onClick={handleDeleteItem}
                               className="flex flex-col items-center gap-2 text-white/20 hover:text-[#EF4444] transition-colors"
                             >
                                <div className="w-10 h-10 rounded-sm bg-white/5 flex items-center justify-center"><Trash2 size={14} /></div>
                                <span className="text-[7px] font-black uppercase tracking-widest">Purge</span>
                             </button>
                          </div>
                       </div>
                    )}
                 </div>
              </motion.div>
            )}

            {/* TAB: REVIEW (Session Workspace) */}
            {activeTab === 'review' && reviewTrack && (
              <motion.div 
                key="review" 
                initial={{ opacity: 0, x: 20 }} 
                animate={{ opacity: 1, x: 0 }} 
                exit={{ opacity: 0, x: -20 }} 
                transition={{ duration: 2 }}
                className="flex flex-col h-full w-full"
              >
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

        {/* 3. GLOBAL_PLAYER (BOTTOM CONTROL STATION) - CONDITIONAL & SLIMMED */}
        <AnimatePresence>
          {currentAudioUrl && (
            <motion.div 
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 20, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="h-20 bg-[#0E0E0E] border-t border-white/5 z-[100] px-12 flex items-center justify-between shadow-[0_-20px_50px_rgba(0,0,0,0.5)] shrink-0 overflow-hidden"
            >
                <div className="flex items-center gap-10 w-[400px]">
                   <div className="flex items-center gap-6">
                      <button className="text-white/20 hover:text-white transition-colors group">
                        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
                      </button>
                      <button 
                        onClick={() => setPlaying(!playing)}
                        className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:scale-105 active:scale-95 transition-all"
                      >
                         {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-0.5" />}
                      </button>
                      <button className="text-white/20 hover:text-white transition-colors group">
                        <ArrowLeft size={18} className="rotate-180 group-hover:translate-x-1 transition-transform" />
                      </button>
                   </div>

                   <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] truncate text-white">
                         {vaultAssets.find(a => a.fileUrl === currentAudioUrl)?.name || 'ACTIVE_SIGNAL'}
                      </h4>
                      <div className="flex items-center gap-3">
                         <span className="text-[8px] font-black text-[#EF4444] uppercase tracking-[0.3em] animate-pulse">Live_Signal</span>
                         <div className="flex-1 h-[1px] bg-white/5 rounded-full overflow-hidden">
                            <motion.div 
                              animate={{ width: playing ? ['10%', '70%', '30%', '90%', '50%'] : '0%' }}
                              transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                              className="h-full bg-[#EF4444] shadow-[0_0_10px_rgba(239,68,68,1)]"
                            />
                         </div>
                      </div>
                   </div>
                </div>

                {/* Central Timeline */}
                <div className="flex-1 max-w-[800px] flex items-center gap-8 px-12">
                   <span className="text-[10px] font-black tabular-nums text-white/30 tracking-widest">{formatTime(currentTime)}</span>
                   <div className="flex-1 group relative py-4">
                      <input 
                        type="range" 
                        min="0"
                        max={duration || 100}
                        value={currentTime}
                        onChange={handleSeek}
                        className="w-full h-[2px] bg-white/5 rounded-full appearance-none cursor-pointer focus:outline-none accent-[#EF4444] hover:bg-white/10 transition-all" 
                      />
                      <div className="absolute top-1/2 -translate-y-1/2 left-0 h-[2px] bg-[#EF4444] rounded-full pointer-events-none shadow-[0_0_5px_rgba(239,68,68,0.5)]" style={{ width: `${(currentTime / (duration || 1)) * 100}%` }} />
                   </div>
                   <span className="text-[10px] font-black tabular-nums text-white/30 tracking-widest">{formatTime(duration)}</span>
                </div>

                {/* Master Modulation Controls */}
                <div className="w-[300px] flex justify-end items-center gap-8 pr-6">
                   <div className="flex items-center gap-4 group cursor-pointer">
                      <div className="w-10 h-[2px] bg-white/5 overflow-hidden relative rounded-full">
                         <div className="absolute inset-0 bg-[#EF4444] w-3/4" />
                      </div>
                      <span className="text-[9px] font-black text-white/20 group-hover:text-[#EF4444] transition-colors tracking-widest">0dB</span>
                   </div>
                   <div className="h-8 w-[1px] bg-white/5" />
                   <div className="flex items-center gap-6">
                      <AudioLines size={18} className="text-white/20 hover:text-[#EF4444] cursor-pointer transition-colors" />
                      <Sliders size={18} className="text-white/20 hover:text-[#EF4444] cursor-pointer transition-colors" />
                   </div>
                </div>
            </motion.div>
          )}
        </AnimatePresence>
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
function HoldToConfirmButton({ onConfirm, disabled, compact = false }) {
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

  if (compact) {
    return (
      <button 
        onMouseDown={() => setHolding(true)}
        onMouseUp={() => setHolding(false)}
        onMouseLeave={() => setHolding(false)}
        onTouchStart={() => setHolding(true)}
        onTouchEnd={() => setHolding(false)}
        disabled={disabled}
        className={`relative px-12 py-6 overflow-hidden transition-all duration-300 border rounded-sm flex items-center justify-center gap-4 ${
          disabled 
            ? 'bg-white/[0.02] text-white/5 border-white/5 cursor-not-allowed' 
            : 'bg-[#EF4444] border-white/10 text-white shadow-[0_20px_40px_rgba(239,68,68,0.2)] hover:brightness-110 active:scale-[0.98]'
        }`}
      >
        {/* Fill Bar */}
        <div 
          className="absolute left-0 top-0 bottom-0 bg-white/20 transition-all duration-100 ease-linear"
          style={{ width: `${progress}%` }}
        />

        <div className="relative z-10 flex items-center gap-3">
          <Zap size={14} className={holding ? 'animate-pulse' : ''} />
          <span className="font-black text-[12px] uppercase tracking-[0.4em]">
            {progress > 0 ? `SYNCING...` : 'HOLD_TO_MIX'}
          </span>
        </div>
      </button>
    );
  }

  return null;
}
