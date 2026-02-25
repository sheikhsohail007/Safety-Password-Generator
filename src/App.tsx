import { useState, useEffect, useCallback } from 'react';
import { Copy, RefreshCw, ShieldCheck, History, Check, Moon, Sun, QrCode, X, Info, Trash2, Download, Eye, EyeOff, Cloud, LogIn, Github, Mail, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import { generatePassword, generatePassphrase, calculateStrength } from './utils/passwordUtils';

type Mode = 'password' | 'passphrase';

interface PasswordHistoryItem {
  id: string;
  value: string;
  type: Mode;
  timestamp: number;
  strength: { score: number; label: string; color: string };
}

function getRelativeTime(timestamp: number): string {
  const diff = (Date.now() - timestamp) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

export default function App() {
  // Theme
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('darkMode');
      return saved ? JSON.parse(saved) : true; // Default to dark
    }
    return true;
  });

  // State
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('mode') as Mode) || 'password');
  const [generatedValue, setGeneratedValue] = useState('');
  const [history, setHistory] = useState<PasswordHistoryItem[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem('history');
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      return parsed.map((item: any) => ({
        ...item,
        id: item.id || generateId()
      }));
    } catch (e) {
      return [];
    }
  });
  const [showHistory, setShowHistory] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [copiedAltIndex, setCopiedAltIndex] = useState<number | null>(null);
  
  // Hybrid History & Login State
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string; avatar: string } | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [revealedHistoryItems, setRevealedHistoryItems] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{show: boolean, message: string}>({show: false, message: ''});

  useEffect(() => {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
    } else {
      localStorage.removeItem('user');
    }
  }, [user]);

  const handleLogin = (provider: 'google' | 'github') => {
    setIsLoggingIn(true);
    // Simulate API call
    setTimeout(() => {
      const mockUser = {
        name: 'Demo User',
        email: `user@${provider}.com`,
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${Date.now()}`
      };
      setUser(mockUser);
      setIsLoggingIn(false);
      setShowLoginModal(false);
      showToastMessage(`Signed in with ${provider === 'google' ? 'Google' : 'GitHub'}`);
    }, 1500);
  };

  const handleLogout = () => {
    if (confirm('Are you sure you want to sign out?')) {
      setUser(null);
      showToastMessage('Signed out successfully');
    }
  };

  // Password Options
  const [length, setLength] = useState(() => parseInt(localStorage.getItem('length') || '16'));
  const [useUppercase, setUseUppercase] = useState(() => JSON.parse(localStorage.getItem('useUppercase') || 'true'));
  const [useLowercase, setUseLowercase] = useState(() => JSON.parse(localStorage.getItem('useLowercase') || 'true'));
  const [useNumbers, setUseNumbers] = useState(() => JSON.parse(localStorage.getItem('useNumbers') || 'true'));
  const [useSymbols, setUseSymbols] = useState(() => JSON.parse(localStorage.getItem('useSymbols') || 'true'));
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(() => JSON.parse(localStorage.getItem('excludeAmbiguous') || 'false'));

  // Passphrase Options
  const [wordCount, setWordCount] = useState(() => parseInt(localStorage.getItem('wordCount') || '4'));
  const [separator, setSeparator] = useState(() => localStorage.getItem('separator') || '-');
  const [capitalize, setCapitalize] = useState(() => JSON.parse(localStorage.getItem('capitalize') || 'false'));
  const [includeNumber, setIncludeNumber] = useState(() => JSON.parse(localStorage.getItem('includeNumber') || 'false'));

  // Strength
  const [strength, setStrength] = useState({ score: 0, label: '', color: 'bg-gray-200 dark:bg-gray-700', percent: 0 });

  // Persist settings
  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('mode', mode);
    localStorage.setItem('length', length.toString());
    localStorage.setItem('useUppercase', JSON.stringify(useUppercase));
    localStorage.setItem('useLowercase', JSON.stringify(useLowercase));
    localStorage.setItem('useNumbers', JSON.stringify(useNumbers));
    localStorage.setItem('useSymbols', JSON.stringify(useSymbols));
    localStorage.setItem('excludeAmbiguous', JSON.stringify(excludeAmbiguous));
    localStorage.setItem('wordCount', wordCount.toString());
    localStorage.setItem('separator', separator);
    localStorage.setItem('capitalize', JSON.stringify(capitalize));
    localStorage.setItem('includeNumber', JSON.stringify(includeNumber));
    localStorage.setItem('history', JSON.stringify(history));
  }, [mode, length, useUppercase, useLowercase, useNumbers, useSymbols, excludeAmbiguous, wordCount, separator, capitalize, includeNumber, history]);

  const generateOne = useCallback(() => {
    if (mode === 'password') {
      if (!useUppercase && !useLowercase && !useNumbers && !useSymbols) {
        return '';
      }
      return generatePassword({
        length,
        useUppercase,
        useLowercase,
        useNumbers,
        useSymbols,
        excludeAmbiguous
      });
    } else {
      return generatePassphrase({
        wordCount,
        separator,
        capitalize,
        includeNumber
      });
    }
  }, [mode, length, useUppercase, useLowercase, useNumbers, useSymbols, excludeAmbiguous, wordCount, separator, capitalize, includeNumber]);

  const generate = useCallback(() => {
    const newValue = generateOne();
    if (!newValue) {
        // If no options selected, force lowercase to avoid empty string
        if (mode === 'password') setUseLowercase(true);
        return;
    }

    setGeneratedValue(newValue);
    
    // Generate alternatives
    const alts = [];
    for (let i = 0; i < 3; i++) {
      alts.push(generateOne());
    }
    setAlternatives(alts);

    // Calculate strength
    let newStrength;
    if (mode === 'passphrase') {
      const score = Math.min(wordCount + (includeNumber ? 1 : 0), 5);
       const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500', 'bg-emerald-500'];
       const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];
       const percent = (score / 5) * 100;
       newStrength = { score, label: labels[score], color: colors[score], percent };
    } else {
      newStrength = calculateStrength(newValue);
    }
    setStrength(newStrength);

    // Add to history
    setHistory(prev => {
      const newItem: PasswordHistoryItem = { 
        id: generateId(),
        value: newValue, 
        type: mode, 
        timestamp: Date.now(), 
        strength: newStrength 
      };
      const newHistory = [newItem, ...prev].slice(0, 50); // Keep max 50 items
      return newHistory;
    });
    
    setCopied(false);
  }, [generateOne, mode, wordCount, includeNumber]);

  // Initial generation
  useEffect(() => {
    generate();
  }, []); 

  // Regenerate when options change
  useEffect(() => {
    generate();
  }, [mode, length, useUppercase, useLowercase, useNumbers, useSymbols, excludeAmbiguous, wordCount, separator, capitalize, includeNumber]);

  const showToastMessage = (message: string) => {
    setToast({ show: true, message });
    setTimeout(() => setToast({ show: false, message: '' }), 3000);
  };

  const copyToClipboard = async (text: string, isAlt = false, index?: number) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isAlt && index !== undefined) {
        setCopiedAltIndex(index);
        setTimeout(() => setCopiedAltIndex(null), 2000);
      } else {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
      if (!isAlt) showToastMessage('Copied to clipboard');
    } catch (err) {
      console.error('Failed to copy!', err);
      showToastMessage('Failed to copy to clipboard');
    }
  };

  const toggleHistoryReveal = (id: string) => {
    setRevealedHistoryItems(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteHistoryItem = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const clearHistory = () => {
    if (confirm('Are you sure you want to clear your history?')) {
      setHistory([]);
      showToastMessage('History cleared');
    }
  };

  const exportHistory = () => {
    const content = history.map(h => `[${new Date(h.timestamp).toLocaleString()}] ${h.type.toUpperCase()} (${h.strength.label}): ${h.value}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fortresskey-history-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToastMessage('History exported successfully');
  };

  const generateQR = async () => {
    try {
      const url = await QRCode.toDataURL(generatedValue, {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });
      setQrDataUrl(url);
      setShowQR(true);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 sm:p-6 font-sans transition-colors duration-300 ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <div className={`w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden border transition-colors duration-300 ${darkMode ? 'bg-slate-900 border-slate-800 shadow-emerald-900/10' : 'bg-white border-slate-200 shadow-slate-200/50'}`}>
        
        {/* Header */}
        <div className={`p-6 sm:p-8 flex justify-between items-center border-b ${darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-white'}`}>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-3">
              <ShieldCheck className={`w-8 h-8 ${darkMode ? 'text-emerald-400' : 'text-emerald-600'}`} />
              <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">FortressKey</span>
            </h1>
            <p className={`mt-1 text-sm sm:text-base ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Secure Password & Passphrase Generator</p>
          </div>
          <div className="flex gap-2 items-center">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right">
                  <p className={`text-xs font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{user.name}</p>
                  <p className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{user.email}</p>
                </div>
                <button 
                  onClick={handleLogout}
                  className="relative group"
                  title="Sign Out"
                >
                  <img src={user.avatar} alt="Avatar" className="w-9 h-9 rounded-full border-2 border-emerald-500/50" />
                  <div className="absolute inset-0 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <LogOut className="w-4 h-4 text-white" />
                  </div>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowLoginModal(true)}
                className={`hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${darkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                <Cloud className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className={`p-2.5 rounded-xl transition-all ${darkMode ? 'bg-slate-800 text-yellow-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              title="Toggle Theme"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button 
              onClick={() => setShowHistory(!showHistory)}
              className={`p-2.5 rounded-xl transition-all ${showHistory ? (darkMode ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700') : (darkMode ? 'bg-slate-800 text-slate-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}`}
              title="History"
            >
              <History className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row">
          
          {/* Main Content */}
          <div className="flex-1 p-6 sm:p-8">
            
            {/* Display Area */}
            <div className="relative mb-8 group">
              <div 
                className={`relative border-2 rounded-2xl p-8 text-center break-all transition-all cursor-pointer ${darkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}`}
                onClick={() => copyToClipboard(generatedValue)}
              >
                <p className={`font-mono text-2xl sm:text-3xl font-medium tracking-tight ${darkMode ? 'text-emerald-400' : 'text-slate-800'}`}>
                  {generatedValue}
                </p>
                
                {/* Copied Toast */}
                <AnimatePresence>
                  {copied && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute top-2 left-1/2 -translate-x-1/2 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg"
                    >
                      Copied!
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              <div className="absolute top-4 right-4 flex gap-2">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={(e) => { e.stopPropagation(); copyToClipboard(generatedValue); }}
                  className={`p-2 rounded-lg border transition-colors ${darkMode ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/50' : 'bg-white border-slate-200 text-slate-500 hover:text-emerald-600 hover:border-emerald-200'}`}
                  title="Copy to clipboard"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5" />}
                </motion.button>
                <motion.button
                  whileTap={{ rotate: 180 }}
                  onClick={(e) => { e.stopPropagation(); generate(); }}
                  className={`p-2 rounded-lg border transition-colors ${darkMode ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-blue-400 hover:border-blue-500/50' : 'bg-white border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200'}`}
                  title="Regenerate"
                >
                  <RefreshCw className="w-5 h-5" />
                </motion.button>
              </div>

              {/* Strength Bar */}
              <div className="mt-4">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-medium ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>Strength:</span>
                    <span className={`text-sm font-bold ${strength.color.replace('bg-', 'text-')}`}>{strength.label}</span>
                  </div>
                  <div className="group relative">
                    <Info className={`w-4 h-4 ${darkMode ? 'text-slate-600' : 'text-slate-400'} cursor-help`} />
                    <div className={`absolute bottom-full right-0 mb-2 w-64 p-3 rounded-lg text-xs shadow-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 ${darkMode ? 'bg-slate-800 text-slate-300 border border-slate-700' : 'bg-white text-slate-600 border border-slate-200'}`}>
                      Tip: Use a mix of uppercase, lowercase, numbers, and symbols. Longer passwords are exponentially stronger.
                    </div>
                  </div>
                </div>
                <div className={`h-2 w-full rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${strength.percent}%` }}
                    transition={{ type: "spring", stiffness: 100 }}
                    className={`h-full ${strength.color}`} 
                  />
                </div>
              </div>
            </div>

            {/* Controls */}
            <div className="space-y-8">
              
              {/* Tabs */}
              <div className={`flex p-1 rounded-xl ${darkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                <button
                  onClick={() => setMode('password')}
                  className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${mode === 'password' ? (darkMode ? 'bg-slate-700 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm') : (darkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700')}`}
                >
                  Generate Password
                </button>
                <button
                  onClick={() => setMode('passphrase')}
                  className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${mode === 'passphrase' ? (darkMode ? 'bg-slate-700 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm') : (darkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700')}`}
                >
                  Passphrase Mode
                </button>
              </div>

              <AnimatePresence mode="wait">
                {mode === 'password' ? (
                  <motion.div
                    key="password-controls"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div>
                      <div className="flex justify-between mb-2">
                        <label className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Length</label>
                        <span className={`text-sm font-mono px-2 py-0.5 rounded ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'}`}>{length}</span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="32"
                        value={length}
                        onChange={(e) => setLength(parseInt(e.target.value))}
                        className={`w-full h-2 rounded-lg appearance-none cursor-pointer accent-emerald-500 ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {[
                        { label: 'Uppercase', state: useUppercase, setter: setUseUppercase },
                        { label: 'Lowercase', state: useLowercase, setter: setUseLowercase },
                        { label: 'Numbers', state: useNumbers, setter: setUseNumbers },
                        { label: 'Symbols', state: useSymbols, setter: setUseSymbols },
                      ].map((opt) => (
                        <label key={opt.label} className={`flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${darkMode ? 'border-slate-800 hover:bg-slate-800/50' : 'border-slate-200 hover:bg-slate-50'}`}>
                          <input
                            type="checkbox"
                            checked={opt.state}
                            onChange={(e) => opt.setter(e.target.checked)}
                            className="w-5 h-5 text-emerald-500 rounded focus:ring-emerald-500 border-gray-300 bg-transparent"
                          />
                          <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{opt.label}</span>
                        </label>
                      ))}
                      
                      <label className={`col-span-2 flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${darkMode ? 'border-slate-800 hover:bg-slate-800/50' : 'border-slate-200 hover:bg-slate-50'}`}>
                        <input
                          type="checkbox"
                          checked={excludeAmbiguous}
                          onChange={(e) => setExcludeAmbiguous(e.target.checked)}
                          className="w-5 h-5 text-emerald-500 rounded focus:ring-emerald-500 border-gray-300 bg-transparent"
                        />
                        <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Exclude Ambiguous Characters (e.g. 0, O, 1, l)</span>
                      </label>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="passphrase-controls"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-6"
                  >
                    <div>
                      <div className="flex justify-between mb-2">
                        <label className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Word Count</label>
                        <span className={`text-sm font-mono px-2 py-0.5 rounded ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'}`}>{wordCount}</span>
                      </div>
                      <input
                        type="range"
                        min="3"
                        max="6"
                        value={wordCount}
                        onChange={(e) => setWordCount(parseInt(e.target.value))}
                        className={`w-full h-2 rounded-lg appearance-none cursor-pointer accent-emerald-500 ${darkMode ? 'bg-slate-800' : 'bg-slate-200'}`}
                      />
                    </div>

                    <div>
                      <label className={`text-sm font-medium mb-2 block ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Separator</label>
                      <div className="flex gap-2">
                        {['-', '_', '.', 'Space'].map((sep) => (
                          <button
                            key={sep}
                            onClick={() => setSeparator(sep === 'Space' ? ' ' : sep)}
                            className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-all ${
                              (separator === ' ' && sep === 'Space') || separator === sep
                                ? 'bg-emerald-500 text-white border-emerald-500'
                                : (darkMode ? 'bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-600' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300')
                            }`}
                          >
                            {sep}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <label className={`flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${darkMode ? 'border-slate-800 hover:bg-slate-800/50' : 'border-slate-200 hover:bg-slate-50'}`}>
                        <input
                          type="checkbox"
                          checked={capitalize}
                          onChange={(e) => setCapitalize(e.target.checked)}
                          className="w-5 h-5 text-emerald-500 rounded focus:ring-emerald-500 border-gray-300 bg-transparent"
                        />
                        <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Capitalize</span>
                      </label>
                      <label className={`flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${darkMode ? 'border-slate-800 hover:bg-slate-800/50' : 'border-slate-200 hover:bg-slate-50'}`}>
                        <input
                          type="checkbox"
                          checked={includeNumber}
                          onChange={(e) => setIncludeNumber(e.target.checked)}
                          className="w-5 h-5 text-emerald-500 rounded focus:ring-emerald-500 border-gray-300 bg-transparent"
                        />
                        <span className={`text-sm font-medium ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Add Number</span>
                      </label>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex gap-3">
                <button
                  onClick={generate}
                  className="flex-1 py-4 bg-emerald-500 text-white rounded-xl font-bold text-lg hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 active:scale-[0.99] flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-5 h-5" />
                  Generate {mode === 'password' ? 'Password' : 'Passphrase'}
                </button>
                <button
                  onClick={generateQR}
                  className={`p-4 rounded-xl transition-colors border ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  title="Show QR Code"
                >
                  <QrCode className="w-6 h-6" />
                </button>
              </div>

              {/* Multiple Passwords */}
              <div className={`pt-6 border-t ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
                <div className="flex justify-between items-center mb-4">
                  <h3 className={`font-semibold ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>Alternatives</h3>
                  <button 
                    onClick={generate}
                    className={`text-xs font-medium ${darkMode ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-600 hover:text-emerald-700'}`}
                  >
                    Refresh All
                  </button>
                </div>
                <div className="space-y-3">
                  {alternatives.map((alt, idx) => (
                    <div key={idx} className={`flex justify-between items-center p-3 rounded-lg border ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                      <span className={`font-mono text-sm truncate mr-4 ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>{alt}</span>
                      <button
                        onClick={() => copyToClipboard(alt, true, idx)}
                        className={`p-1.5 rounded-md transition-colors ${darkMode ? 'hover:bg-slate-800 text-slate-500' : 'hover:bg-slate-200 text-slate-400'}`}
                      >
                        {copiedAltIndex === idx ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* History Sidebar */}
          <AnimatePresence>
            {showHistory && (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 350, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                className={`border-l overflow-hidden flex flex-col ${darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'}`}
              >
                <div className="p-6 flex-1 overflow-y-auto min-w-[350px] flex flex-col h-full">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className={`font-semibold flex items-center gap-2 ${darkMode ? 'text-slate-200' : 'text-slate-900'}`}>
                      <History className="w-4 h-4" /> History
                    </h3>
                    <div className="flex gap-2">
                      <button onClick={exportHistory} className={`p-1.5 rounded-lg transition-colors ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-500'}`} title="Export History">
                        <Download className="w-4 h-4" />
                      </button>
                      <button onClick={clearHistory} className={`p-1.5 rounded-lg transition-colors ${darkMode ? 'hover:bg-red-900/30 text-red-400' : 'hover:bg-red-100 text-red-500'}`} title="Clear History">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-3 flex-1 overflow-y-auto pr-2">
                    {history.map((item) => (
                      <div key={item.id} className={`p-3 rounded-lg border shadow-sm group relative ${darkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200'}`}>
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider border border-slate-700 px-1.5 rounded">{item.type === 'password' ? 'PWD' : 'PHR'}</span>
                            <span className={`text-[10px] px-1.5 rounded font-medium ${item.strength.color.replace('bg-', 'text-').replace('500', '400')} bg-opacity-10`}>
                              {item.strength.label}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500">{getRelativeTime(item.timestamp)}</span>
                        </div>
                        
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <p className={`font-mono text-sm break-all ${darkMode ? 'text-slate-300' : 'text-slate-800'} ${!revealedHistoryItems.has(item.id) ? 'blur-[3px] select-none' : ''}`}>
                            {item.value}
                          </p>
                          <button 
                            onClick={() => toggleHistoryReveal(item.id)}
                            className={`p-1 rounded hover:bg-opacity-10 flex-shrink-0 ${darkMode ? 'text-slate-500 hover:bg-slate-700' : 'text-slate-400 hover:bg-slate-200'}`}
                          >
                            {revealedHistoryItems.has(item.id) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-dashed border-opacity-50 ${darkMode ? 'border-slate-800' : 'border-slate-200'}">
                          <button
                            onClick={() => deleteHistoryItem(item.id)}
                            className={`text-xs flex items-center gap-1 transition-colors px-2 py-1 rounded ${darkMode ? 'text-slate-500 hover:text-red-400 hover:bg-red-900/20' : 'text-slate-400 hover:text-red-600 hover:bg-red-50'}`}
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                          <button
                            onClick={() => { copyToClipboard(item.value); showToastMessage('Copied to clipboard'); }}
                            className={`text-xs flex items-center gap-1 transition-colors px-2 py-1 rounded ${darkMode ? 'text-slate-400 hover:text-emerald-400 hover:bg-emerald-900/20' : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'}`}
                          >
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                        </div>
                      </div>
                    ))}
                    {history.length === 0 && (
                      <div className="flex flex-col items-center justify-center h-40 text-center opacity-50">
                        <History className="w-8 h-8 mb-2" />
                        <p className="text-sm">No history yet</p>
                      </div>
                    )}
                  </div>
                  
                  {/* Guest Mode Badge */}
                  <div className={`mt-4 p-3 rounded-lg text-xs text-center border ${darkMode ? 'bg-slate-800/50 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
                    {user ? (
                      <p className="flex items-center justify-center gap-1.5 mb-1 text-emerald-500">
                        <Cloud className="w-3 h-3" /> Synced with Cloud
                      </p>
                    ) : (
                      <p className="flex items-center justify-center gap-1.5 mb-1">
                        <Cloud className="w-3 h-3" /> Guest Mode
                      </p>
                    )}
                    {user ? 'Your history is backed up securely.' : 'History is saved locally on this device.'}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
      </div>

      {/* Global Toast */}
      <AnimatePresence>
        {toast.show && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white shadow-lg flex items-center gap-2 text-sm font-medium"
          >
            <Check className="w-4 h-4 text-emerald-400" />
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Login Modal */}
      <AnimatePresence>
        {showLoginModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowLoginModal(false)}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative p-6 sm:p-8 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden ${darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}`}
            >
              <button 
                onClick={() => setShowLoginModal(false)}
                className="absolute top-4 right-4 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              {isLoggingIn ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                    <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
                  </div>
                  <h3 className="text-xl font-bold mb-2">Signing in...</h3>
                  <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    Connecting to secure server
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-center mb-8">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                      <Cloud className="w-6 h-6 text-emerald-500" />
                    </div>
                    <h3 className="text-xl font-bold mb-2">Sync Your History</h3>
                    <p className={`text-sm ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      Sign in to backup your password history and access it across all your devices.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <button 
                      onClick={() => handleLogin('google')}
                      className={`w-full py-3 px-4 rounded-xl border flex items-center justify-center gap-3 font-medium transition-all ${darkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
                    >
                      <Mail className="w-5 h-5" />
                      Continue with Google
                    </button>
                    <button 
                      onClick={() => handleLogin('github')}
                      className={`w-full py-3 px-4 rounded-xl border flex items-center justify-center gap-3 font-medium transition-all ${darkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
                    >
                      <Github className="w-5 h-5" />
                      Continue with GitHub
                    </button>
                  </div>

                  <p className="text-center text-xs text-slate-500 mt-6">
                    By continuing, you agree to our Terms of Service and Privacy Policy.
                  </p>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* QR Code Modal */}
      <AnimatePresence>
        {showQR && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowQR(false)}>
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative p-6 rounded-2xl shadow-2xl max-w-sm w-full ${darkMode ? 'bg-slate-900 text-white' : 'bg-white text-slate-900'}`}
            >
              <button 
                onClick={() => setShowQR(false)}
                className="absolute top-4 right-4 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h3 className="text-lg font-bold mb-4 text-center">Scan Password</h3>
              <div className="flex justify-center mb-4 bg-white p-4 rounded-xl">
                {qrDataUrl && <img src={qrDataUrl} alt="QR Code" className="w-full h-auto" />}
              </div>
              <p className="text-center text-sm text-slate-500">
                Scan this code to transfer the password to your mobile device.
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
