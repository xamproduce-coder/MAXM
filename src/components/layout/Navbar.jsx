import React from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutGrid, Folder, User, LogOut, Disc3 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, signOut } = useAuth();
  const [showUserMenu, setShowUserMenu] = React.useState(false);
  const userMenuRef = React.useRef(null);
  const [scrolled, setScrolled] = React.useState(false);

  // --- Profile Identity Engine ---
  const pastelColors = [
    '#C8E0F4', // Soft Blue
    '#F5E0E8', // Soft Pink
    '#E8E8E8', // Soft Grey
    '#FDBCB4', // Soft Peach
    '#ADD8E6', // Baby Blue
    '#98FF98', // Mint
    '#E6E6FA'  // Lilac
  ];

  // Derive stable random color from UID
  const getProfileColor = () => {
    if (!user?.uid) return pastelColors[0];
    const hash = user.uid.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return pastelColors[hash % pastelColors.length];
  };

  const profileColor = getProfileColor();

  const isHome = location.pathname === '/';
  const isDashboard = location.pathname === '/dashboard';
  const isAdmin = location.pathname === '/admin';
  const isAccount = location.pathname === '/account';

  const activeTab = searchParams.get('tab') || 'vault';

  const setActiveTab = (tab) => {
    setSearchParams({ tab });
  };

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 600);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      if (showUserMenu && userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showUserMenu]);

  return (
    <motion.div 
      initial={false}
      animate={{ 
        paddingLeft: isDashboard ? 0 : (isHome && scrolled ? 0 : 40),
        paddingRight: isDashboard ? 0 : (isHome && scrolled ? 0 : 40)
      }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="fixed top-0 left-0 right-0 z-[200] pt-6 pb-2 pointer-events-none"
    >
      <motion.nav 
        initial={false}
        animate={{ 
          backgroundColor: isDashboard ? 'rgba(11, 11, 11, 1)' : 'rgba(17, 17, 17, 0.95)',
          borderTopLeftRadius: isDashboard || (isHome && scrolled) ? 0 : 40,
          borderBottomLeftRadius: isDashboard || (isHome && scrolled) ? 0 : 40,
          borderTopRightRadius: isDashboard || (isHome && scrolled) ? 0 : 40,
          borderBottomRightRadius: isDashboard || (isHome && scrolled) ? 0 : 40,
        }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="h-20 bg-[#111111] border-y border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.6)] flex items-center justify-between pointer-events-auto relative overflow-hidden"
        style={{ 
           borderLeftWidth: isDashboard || (isHome && scrolled) ? 0 : 1,
           borderRightWidth: isDashboard || (isHome && scrolled) ? 0 : 1
        }}
      >
        <div className="absolute top-0 right-0 w-2/3 h-full bg-gradient-to-l from-[#EF4444]/[0.05] via-transparent to-transparent pointer-events-none opacity-40" />
        
        {/* Sub-Brand Section (Logo) - Positioned Left */}
        <Link to="/" className="h-full px-12 flex items-center border-r border-white/5 hover:bg-white/[0.03] transition-colors group shrink-0">
          <div className="flex flex-col items-start justify-center">
              <span className="font-display font-black text-3xl tracking-[-0.05em] text-white leading-none">MAXM</span>
              <span className="text-[8px] font-black uppercase tracking-[0.4em] text-[#EF4444] mt-1 shrink-0">STUDIO_PROTOCOL</span>
          </div>
        </Link>

        {/* --- DYNAMIC NAVIGATION ENGINE --- */}
        <div className="flex-1 h-full relative flex items-center justify-end pr-4">
          
          <AnimatePresence mode="wait">
            {/* 1. Dashboard Contextual Nav - Sliding Oval Design */}
            {isDashboard && (
              <motion.div 
                key="dashboard-nav"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center h-full mr-6 relative"
              >
                {[
                  { id: 'vault', label: 'UPLOAD' },
                  { id: 'masters', label: 'DOWNLOAD' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className="h-full px-16 transition-all duration-300 font-black text-[12px] uppercase tracking-[0.5em] relative min-w-[240px] flex items-center justify-center z-10 group"
                  >
                    <span className={`relative z-20 transition-colors duration-300 ${activeTab === item.id ? 'text-white' : 'text-white/20 hover:text-white/40'}`}>
                      {item.label}
                    </span>
                    
                    {activeTab === item.id && (
                      <motion.div 
                        layoutId="dash-nav-pill"
                        className="absolute inset-y-3 inset-x-4 bg-white/10 backdrop-blur-3xl rounded-full border border-white/10 shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
                        transition={{ type: "spring", stiffness: 400, damping: 35 }}
                      />
                    )}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Account Module - Pure Minimalist Link (Right-Aligned, Locked for Internal) */}
          {(isDashboard || isAccount || isAdmin) && (
            <Link 
              to="/account"
              className="h-full flex items-center px-12 border-l border-white/5 hover:bg-white/[0.03] transition-all group pointer-events-auto"
              title="Account Configuration"
            >
               <div 
                 className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-500 overflow-hidden border-2 relative border-white/10 group-hover:border-[#EF4444]/60 shadow-[0_4px_15px_rgba(0,0,0,0.4)]"
                 style={{ backgroundColor: profileColor }}
               >
                  <User 
                    size={18} 
                    className="text-black/50 group-hover:text-black transition-colors" 
                    strokeWidth={2.5}
                  />
               </div>
            </Link>
          )}
        </div>

        {/* Homepage Overlays (Absolute-Global to Nav) */}
        <AnimatePresence>
          {isHome && scrolled && (
            <motion.div 
              key="homepage-scrolled-nav"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 flex items-center gap-1 p-1 bg-white/5 backdrop-blur-3xl border border-white/10 rounded-full shadow-[0_10px_40px_rgba(0,0,0,0.5)] z-[300]"
            >
              {[
                { label: 'SERVICES', path: '/services' },
                { label: 'DASHBOARD', path: '/dashboard' },
                { label: 'ACCOUNT', path: '/account' }
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.path}
                  className="px-12 py-4 rounded-full text-[11px] font-black uppercase tracking-[0.4em] transition-all flex items-center justify-center min-w-[180px] bg-[#1A1A1A] text-white/50 border border-white/5 hover:text-white hover:bg-[#252525]"
                >
                  {item.label}
                </Link>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </motion.div>
  );
}
