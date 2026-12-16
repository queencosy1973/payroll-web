/**
 * QueenCosy AI Payroll & Job Sheet Scanner - Data, Mapping & Gemini Vision Service
 * Standalone module (100% isolated from traceability-web QR operations, shares read-only Master Wage/Worker sync)
 */
const PayrollDB = (function () {
  'use strict';

  const APP_VERSION = 'v2.8';
  const DEFAULT_APPROVER_PIN = '1973';

  const STORAGE_KEYS = {
    CONFIG: 'qc_payroll_config_v1',
    SKU_MAP: 'qc_payroll_sku_mapping_v1',
    WORKER_MAP: 'qc_payroll_worker_mapping_v1',
    SHEETS: 'qc_payroll_sheets_v1'
  };

  // Shared Supabase & Google Sheet Master sources (from QueenCosy system)
  const DEFAULT_SUPABASE_URL = 'https://yercmidyvfetvbbrewlf.supabase.co';
  const DEFAULT_SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllcmNtaWR5dmZldHZiYnJld2xmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg2MTA4MzUsImV4cCI6MjEwNDE4NjgzNX0.7tGbXNoogdLh6UQOJBJe9MABmY7W5J1aixPLJSXGSGk';
  const DEFAULT_WAGE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1gllvDgFUmXSGtGEkbw_COHJC18_fFD9-icubSpzVvbU/export?format=csv&gid=0';
  const DEFAULT_WORKER_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1GO6Xg2Nn0-rtk4YcrDaBmk3ncU-ANFpl4-EZJjwG5RM/export?format=csv&gid=0';
  const DEFAULT_GEMINI_API_KEY = '';
  const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest';
  const RETIRED_GEMINI_MODELS = new Set([
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-1.5-pro'
  ]);

  // Default 18 Master SKU Models with Upholstery (ค่าหุ้ม) & Sewing (ค่าเย็บ) wages + Initial Handwritten Aliases
  const DEFAULT_SKU_MAPPINGS = [
    {
      model: 'mn',
      name: 'โซฟาตัวแอลมินิมอล (Mn/Mncf/Mnh/Mnn/Mnpy)',
      category: 'ตัวแอล',
      upholsteryWage: 170,
      sewingWage: 50,
      aliases: ['mn', 'mnh', 'mncf', 'mnn', 'mnpy', 'แอลมินิมอล', 'ตัวแอล', 'โซฟาแอล'],
      note: 'โซฟาตัวแอลมินิมอล ซ้าย/ขวา'
    },
    {
      model: 'ln3',
      name: 'โซฟา 3 ที่นั่งกระดุมวางแก้ว (ln3)',
      category: 'ตัวใหญ่',
      upholsteryWage: 140,
      sewingWage: 30,
      aliases: ['ln3', '3◊11', '3<>11', '3 ◊ 11', '3 ข้าวหลามตัด 11', '3ข้าวหลามตัด11', '3◊11(ln3)', '3011(ln3)'],
      note: 'ในใบงานเขียน 3 ข้าวหลามตัด 11 หรือมีวงเล็บ (LN3)'
    },
    {
      model: 'rcs',
      name: 'โซฟาเบดปรับนอนเรียบ (rcs)',
      category: 'โซฟาเบด',
      upholsteryWage: 130,
      sewingWage: 20,
      aliases: ['rcs', 'เบดเรียบ', 'ปรับนอนเรียบ'],
      note: 'โซฟาเบดปรับนอนแบบเรียบ'
    },
    {
      model: 'rc',
      name: 'โซฟาเบดปรับนอน (rc/rcII/rch/rcn/rcw/rcpm)',
      category: 'โซฟาเบด',
      upholsteryWage: 130,
      sewingWage: 20,
      aliases: ['rc', 'rcii', 'rch', 'rcn', 'rcw', 'rcpm', 'โซฟาเบด', 'โซฟาเบดกันน้ำ', 'เบดปรับนอน'],
      note: 'โซฟาเบดปรับนอนดึงกระดุม'
    },
    {
      model: 'bs3s',
      name: 'โซฟา 3 ที่นั่งเรียบมีแขน (bs3s)',
      category: 'ตัวใหญ่',
      upholsteryWage: 120,
      sewingWage: 35,
      aliases: ['bs3s', '3เรียบมีแขน', '311เรียบ'],
      note: 'โซฟา 3 ที่นั่งแบบเรียบมีแขน'
    },
    {
      model: 'bs3',
      name: 'โซฟา 3 ที่นั่งท้าวแขน (bs3)',
      category: 'ตัวใหญ่',
      upholsteryWage: 120,
      sewingWage: 35,
      aliases: ['bs3', '3 11 lit', '311 lit', '3 11 lit(bs3)', '311lit', '3◊3 lit', '3 ข้าวหลามตัด 3 lit'],
      note: 'ในใบงานเขียน 3 11 Lit หรือมีวงเล็บ (BS3)'
    },
    {
      model: 'rss',
      name: 'โซฟาเบดหัวกระดกเรียบ (rss)',
      category: 'โซฟาเบด',
      upholsteryWage: 120,
      sewingWage: 20,
      aliases: ['rss', 'หัวกระดกเรียบ', 'กระดกเรียบ'],
      note: 'โซฟาเบดหัวกระดกแบบเรียบ'
    },
    {
      model: 'rs',
      name: 'โซฟาเบดหัวกระดก (rs/rsII/rsh/rsn/rsw/rspm)',
      category: 'โซฟาเบด',
      upholsteryWage: 120,
      sewingWage: 20,
      aliases: ['rs', 'rsii', 'rsh', 'rsn', 'rsw', 'rspm', 'หัวกระดก', 'โซฟาหัวกระดกกันน้ำ'],
      note: 'โซฟาเบดหัวกระดก'
    },
    {
      model: 'lz',
      name: 'โซฟา 3 ที่นั่งเบาะกระดุมเล็ก (lz)',
      category: 'ตัวใหญ่',
      upholsteryWage: 120,
      sewingWage: 15,
      aliases: ['lz', 'กระดุมเล็ก', 'เบาะกระดุมเล็ก'],
      note: 'โซฟา 3 ที่นั่งเบาะกระดุมเล็ก'
    },
    {
      model: 'lu3',
      name: 'โซฟา 3 ที่นั่งวางแก้ว (lu3)',
      category: 'ตัวใหญ่',
      upholsteryWage: 110,
      sewingWage: 30,
      aliases: ['lu3', '3วางแก้วเรียบ', '3 วางแก้ว'],
      note: 'โซฟา 3 ที่นั่งวางแก้วแบบเรียบ'
    },
    {
      model: 'bs2',
      name: 'โซฟา 2 ที่นั่งท้าวแขน (bs2)',
      category: 'ตัวใหญ่',
      upholsteryWage: 90,
      sewingWage: 20,
      aliases: ['bs2', '3◊2 lit', '3<>2 lit', '3 ◊ 2 lit', '3 ข้าวหลามตัด 2 lit', '3ข้าวหลามตัด2lit', '2 lit', '2lit', '2 11 lit', '211 lit'],
      note: 'ในใบงานเขียน 3 เครื่องหมายข้าวหลามตัด 2 lit หรือ 2 lit'
    },
    {
      model: 'cs3',
      name: 'โซฟา 3 ที่นั่งเรียบเบาะใหญ่ (cs3)',
      category: 'ตัวเล็ก',
      upholsteryWage: 50,
      sewingWage: 13,
      aliases: ['cs3', '3เรียบเบาะใหญ่', 'เบาะใหญ่3'],
      note: 'โซฟา 3 ที่นั่งเรียบเบาะใหญ่'
    },
    {
      model: 'cs2',
      name: 'โซฟา 2 ที่นั่งเรียบเบาะใหญ่ (cs2)',
      category: 'ตัวเล็ก',
      upholsteryWage: 40,
      sewingWage: 10,
      aliases: ['cs2', '2เรียบเบาะใหญ่', 'เบาะใหญ่2'],
      note: 'โซฟา 2 ที่นั่งเรียบเบาะใหญ่'
    },
    {
      model: 'cu',
      name: 'เก้าอี้สตูลเหลี่ยม (cu)',
      category: 'สตูล',
      upholsteryWage: 20,
      sewingWage: 4,
      aliases: ['cu', 'st□', 'st □', 'st[]', 'st []', 'st สี่เหลี่ยม', 'stสี่เหลี่ยม', 'สตูลเหลี่ยม', 'สตูลสี่เหลี่ยม'],
      note: 'ในใบงานเขียน st สี่เหลี่ยม (st □)'
    },
    {
      model: 'cl',
      name: 'เก้าอี้สตูลกลม (cl)',
      category: 'สตูล',
      upholsteryWage: 20,
      sewingWage: 4,
      aliases: ['cl', 'st○', 'st ○', 'st()', 'st กลม', 'stกลม', 'สตูลกลม', 'st วงกลม'],
      note: 'เก้าอี้สตูลกลม (st ○)'
    },
    {
      model: 'rv3',
      name: 'ผ้าเปลี่ยนผิวโซฟา 3 ที่นั่ง (Rv3)',
      category: 'อุปกรณ์เสริม',
      upholsteryWage: 13,
      sewingWage: 13,
      aliases: ['rv3', 'ผ้าเปลี่ยน3', 'ผ้าคลุม3'],
      note: 'ผ้าเปลี่ยนผิวโซฟา 3 ที่นั่ง'
    },
    {
      model: 'rv2',
      name: 'ผ้าเปลี่ยนผิวโซฟา 2 ที่นั่ง (Rv2)',
      category: 'อุปกรณ์เสริม',
      upholsteryWage: 10,
      sewingWage: 10,
      aliases: ['rv2', 'ผ้าเปลี่ยน2', 'ผ้าคลุม2'],
      note: 'ผ้าเปลี่ยนผิวโซฟา 2 ที่นั่ง'
    },
    {
      model: 'pl',
      name: 'หมอนอิง (Pl/Plcf/Plh/Pln/Plpy)',
      category: 'สตูล',
      upholsteryWage: 3,
      sewingWage: 3,
      aliases: ['pl', 'plcf', 'plh', 'pln', 'plpy', 'หมอน', 'หมอนอิง'],
      note: 'หมอนอิงทุกสี/ทุกรุ่น'
    }
  ];

  // Default 28 Master Workers from QueenCosy System + Handwritten Aliases
  const DEFAULT_WORKER_MAPPINGS = [
    { code: 'cv1',  name: 'นาย',     dept: 'หุ้ม', aliases: ['นาย', 'cv1', 'nai', 'nine'] },
    { code: 'cv2',  name: 'เอ',      dept: 'หุ้ม', aliases: ['เอ', 'cv2', 'a', 'ae', 'aye'] },
    { code: 'cv3',  name: 'บายมอญ',  dept: 'หุ้ม', aliases: ['บายมอญ', 'cv3', 'blai morn', 'blai mon', 'blaimorn', 'blaimon', 'บายมอน', 'บานมอญ'] },
    { code: 'cv4',  name: 'พู',      dept: 'หุ้ม', aliases: ['พู', 'cv4', 'phu', 'poo', 'phoo'] },
    { code: 'cv5',  name: 'หลวย',    dept: 'หุ้ม', aliases: ['หลวย', 'cv5', 'luay', 'lwin'] },
    { code: 'cv6',  name: 'ตะไป',    dept: 'หุ้ม', aliases: ['ตะไป', 'cv6', 'tapai'] },
    { code: 'cv7',  name: 'โทน',     dept: 'หุ้ม', aliases: ['โทน', 'cv7', 'tone', 'thon', 'tun'] },
    { code: 'cv8',  name: 'จอซียะ',  dept: 'หุ้ม', aliases: ['จอซียะ', 'cv8', 'jorsiya'] },
    { code: 'cv9',  name: 'ตู๋มิธ',   dept: 'หุ้ม', aliases: ['ตู๋มิธ', 'cv9', 'tumit', 'thu'] },
    { code: 'cv10', name: 'วินเหวง',  dept: 'หุ้ม', aliases: ['วินเหวง', 'cv10', 'winweng', 'win'] },
    { code: 'cv11', name: 'ไซ',      dept: 'หุ้ม', aliases: ['ไซ', 'cv11', 'sai'] },
    { code: 'cv12', name: 'แทนไท',   dept: 'หุ้ม', aliases: ['แทนไท', 'cv12', 'thaenthai', 'than'] },
    { code: 'cv13', name: 'ศิริชัย',  dept: 'หุ้ม', aliases: ['ศิริชัย', 'cv13', 'sirichai', 'xai'] },
    { code: 'cv14', name: 'ชา',      dept: 'หุ้ม', aliases: ['ชา', 'cv14', 'cha'] },
    { code: 'cv15', name: 'มิ้นท์',    dept: 'หุ้ม', aliases: ['มิ้นท์', 'มิ้น', 'cv15', 'mint', 'chat'] },
    { code: 'cv16', name: 'ตู 2',    dept: 'หุ้ม', aliases: ['ตู 2', 'ตู2', 'cv16', 'tu 2', 'tu2', 'thu2'] },
    { code: 'cv17', name: 'อาโป',    dept: 'หุ้ม', aliases: ['อาโป', 'เอโป', 'cv17', 'apo', 'a-po'] },
    { code: 'cv18', name: 'อ๋อง',     dept: 'หุ้ม', aliases: ['อ๋อง', 'Aung', 'aung', 'cv18'] },
    { code: 'cv19', name: 'เทด',     dept: 'หุ้ม', aliases: ['เทด', 'Hhat', 'cv19'] },
    { code: 'CV20', name: 'เมา',     dept: 'หุ้ม', aliases: ['M', 'เมา', 'CV20'] },
    { code: 'sew1', name: 'อ่อน',     dept: 'เย็บ', aliases: ['อ่อน', 'sew1', 'on', 'aon'] },
    { code: 'sew2', name: 'เนยู',     dept: 'เย็บ', aliases: ['เนยู', 'sew2', 'neyu', 'hninyu'] },
    { code: 'sew3', name: 'บี',       dept: 'เย็บ', aliases: ['บี', 'sew3', 'bee', 'b'] },
    { code: 'sew4', name: 'มุ่ย',      dept: 'เย็บ', aliases: ['มุ่ย', 'sew4', 'mui', 'mwi'] },
    { code: 'sew5', name: 'แมว',      dept: 'เย็บ', aliases: ['แมว', 'sew5', 'maew', 'cat'] },
    { code: 'sew6', name: 'แจ๊ค',     dept: 'เย็บ', aliases: ['แจ๊ค', 'แจ็ค', 'sew6', 'jack'] },
    { code: 'sew7', name: 'พิว',      dept: 'เย็บ', aliases: ['พิว', 'phyu', 'sew7'] },
    { code: 'sew8', name: 'นุนุ',      dept: 'เย็บ', aliases: ['นุนุ', 'nunu', 'nu nu', 'nu win', 'sew8'] }
  ];

  let supabaseClient = null;
  let memorySheets = null;
  let memoryQueue = [];
  let cloudSyncListeners = [];
  let isSyncingFromCloud = false;
  let lastCloudSyncTime = null;
  let lastSuccessfulSyncIso = '';
  let consecutiveSyncFailures = 0;
  let nextAllowedSyncTimeMs = 0;
  const cloudWriteQueue = [];
  let isProcessingCloudWriteQueue = false;
  let lastLocalMappingEditMs = 0;
  let mappingPushTimer = null;
  let lastLocalSheetEditMs = 0;
  const localSheetEditTimes = new Map();
  const pendingSheetPushTimers = new Map();
  const activeSheetPushPromises = new Set();
  const memoryImageCache = new Map();
  const uploadedImageIds = new Set();
  const pendingImageFetchPromises = new Map();

  function getLocalMappingsUpdatedAt() {
    return localStorage.getItem('qc_payroll_mappings_updated_at_v1') || '';
  }

  function setLocalMappingsUpdatedAt(isoStr) {
    localStorage.setItem('qc_payroll_mappings_updated_at_v1', isoStr);
  }

  function schedulePushConfigAndMappings() {
    if (mappingPushTimer) clearTimeout(mappingPushTimer);
    mappingPushTimer = setTimeout(() => {
      pushConfigAndMappingsToCloud().catch(e => console.warn('Cloud config push warning:', e));
    }, 500);
  }

  function onCloudSync(cb) {
    if (typeof cb === 'function') cloudSyncListeners.push(cb);
  }

  function notifyCloudSync(meta = {}) {
    cloudSyncListeners.forEach(cb => {
      try { cb(meta); } catch (e) { console.warn('Cloud sync listener error:', e); }
    });
  }

  function getLastCloudSyncTime() {
    return lastCloudSyncTime;
  }

  function getConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.CONFIG) || '{}');
      const rawModel = saved.geminiModel || DEFAULT_GEMINI_MODEL;
      const safeModel = RETIRED_GEMINI_MODELS.has(rawModel) ? DEFAULT_GEMINI_MODEL : rawModel;
      return {
        geminiApiKey: (saved.geminiApiKey && String(saved.geminiApiKey).trim()) || DEFAULT_GEMINI_API_KEY,
        geminiModel: safeModel,
        supabaseUrl: saved.supabaseUrl || DEFAULT_SUPABASE_URL,
        supabaseKey: saved.supabaseKey || DEFAULT_SUPABASE_KEY,
        autoScanOnCapture: saved.autoScanOnCapture !== undefined ? saved.autoScanOnCapture : true,
        approverPin: (saved.approverPin && String(saved.approverPin).trim()) || DEFAULT_APPROVER_PIN
      };
    } catch (e) {
      return {
        geminiApiKey: DEFAULT_GEMINI_API_KEY,
        geminiModel: DEFAULT_GEMINI_MODEL,
        supabaseUrl: DEFAULT_SUPABASE_URL,
        supabaseKey: DEFAULT_SUPABASE_KEY,
        autoScanOnCapture: true,
        approverPin: DEFAULT_APPROVER_PIN
      };
    }
  }

  function saveConfig(newCfg, skipCloudPush = false) {
    const merged = { ...getConfig(), ...newCfg };
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(merged));
    initSupabase();
    if (!skipCloudPush) {
      pushConfigAndMappingsToCloud().catch(e => console.warn('Cloud config push warning:', e));
    }
    return merged;
  }

  function initSupabase() {
    const cfg = getConfig();
    if (typeof window !== 'undefined' && window.supabase && cfg.supabaseUrl && cfg.supabaseKey && !supabaseClient) {
      try {
        supabaseClient = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
        setupRealtimeSubscription();
      } catch (e) {
        console.warn('Supabase init warning:', e);
      }
    }
  }

  function setupRealtimeSubscription() {
    if (!supabaseClient) return;
    try {
      supabaseClient
        .channel('qc-payroll-cloud-sync')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'production_batches' },
          (payload) => {
            const src = payload?.new?.source || payload?.old?.source || '';
            const bid = payload?.new?.batch_id || payload?.old?.batch_id || '';
            if (src.startsWith('QC_PAYROLL_') || bid.startsWith('QC_PAYROLL_')) {
              syncFromCloud(true);
            }
          }
        )
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscription warning:', e);
    }
  }

  // ===========================================================================
  // SKU & WORKER MAPPING MANAGEMENT (SHARED ACROSS ALL DEVICES VIA CLOUD)
  // ===========================================================================
  function getSkuMappings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SKU_MAP);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT_SKU_MAPPINGS));
  }

  function saveSkuMappings(list, skipCloudPush = false) {
    if (!Array.isArray(list)) return;
    localStorage.setItem(STORAGE_KEYS.SKU_MAP, JSON.stringify(list));
    reconcileAllSavedSheetsWithMappings(!skipCloudPush);
    if (!skipCloudPush) {
      lastLocalMappingEditMs = Date.now();
      setLocalMappingsUpdatedAt(new Date().toISOString());
      schedulePushConfigAndMappings();
    }
  }

  function getWorkerMappings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.WORKER_MAP);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT_WORKER_MAPPINGS));
  }

  function saveWorkerMappings(list, skipCloudPush = false) {
    if (!Array.isArray(list)) return;
    localStorage.setItem(STORAGE_KEYS.WORKER_MAP, JSON.stringify(list));
    reconcileAllSavedSheetsWithMappings(!skipCloudPush);
    if (!skipCloudPush) {
      lastLocalMappingEditMs = Date.now();
      setLocalMappingsUpdatedAt(new Date().toISOString());
      schedulePushConfigAndMappings();
    }
  }

  function setWorkerDepartment(workerCodeOrName, newDept) {
    if (!workerCodeOrName || !newDept) return false;
    const cleanDept = newDept === 'เย็บ' ? 'เย็บ' : 'หุ้ม';
    const key = String(workerCodeOrName).trim().toLowerCase();
    const list = getWorkerMappings();
    const found = list.find(w =>
      String(w.code || '').trim().toLowerCase() === key ||
      String(w.name || '').trim().toLowerCase() === key
    );
    if (found) {
      found.dept = cleanDept;
      saveWorkerMappings(list, false);
      return true;
    }
    return false;
  }

  function resetMappingsToDefault() {
    localStorage.removeItem(STORAGE_KEYS.SKU_MAP);
    localStorage.removeItem(STORAGE_KEYS.WORKER_MAP);
  }

  // Add a single alias to a model and persist immediately ("จำคำนี้ไว้ใช้ครั้งหน้า")
  function learnSkuAlias(rawHandwriting, targetModel) {
    if (!rawHandwriting || !targetModel) return false;
    const cleanAlias = String(rawHandwriting).trim();
    const cleanModel = String(targetModel).trim().toLowerCase();
    const list = getSkuMappings();
    const found = list.find(m => m.model.toLowerCase() === cleanModel);
    if (!found) return false;
    if (!Array.isArray(found.aliases)) found.aliases = [];
    const exists = found.aliases.some(a => normalizeSymbolText(a) === normalizeSymbolText(cleanAlias));
    if (!exists) {
      found.aliases.push(cleanAlias);
      saveSkuMappings(list);
    }
    return true;
  }

  function learnWorkerAlias(rawWorkerText, targetWorkerCode) {
    if (!rawWorkerText || !targetWorkerCode) return false;
    const cleanAlias = String(rawWorkerText).trim();
    const cleanCode = String(targetWorkerCode).trim().toLowerCase();
    const list = getWorkerMappings();
    const found = list.find(w => w.code.toLowerCase() === cleanCode);
    if (!found) return false;
    if (!Array.isArray(found.aliases)) found.aliases = [];
    const exists = found.aliases.some(a => a.trim().toLowerCase() === cleanAlias.toLowerCase());
    if (!exists) {
      found.aliases.push(cleanAlias);
      saveWorkerMappings(list);
    }
    return true;
  }

  // ===========================================================================
  // SMART NORMALIZATION & MATCHING ENGINE (รองรับสัญลักษณ์ ข้าวหลามตัด ◊, สี่เหลี่ยม □)
  // ===========================================================================
  function normalizeSymbolText(str) {
    if (!str) return '';
    let s = String(str).toLowerCase().trim();
    // Normalize diamond symbols/words -> <>
    s = s.replace(/ข้าวหลามตัด|เครื่องหมายข้าวหลามตัด|เพชร|diamond|<diamond>|\[diamond\]/gi, '<>');
    s = s.replace(/[◊◇♦◆❖]/g, '<>');
    s = s.replace(/<\s*>/g, '<>');
    // Normalize square symbols/words -> []
    s = s.replace(/สี่เหลี่ยม|เหลี่ยม|square|<square>|\[square\]/gi, '[]');
    s = s.replace(/[□■▢▣]/g, '[]');
    s = s.replace(/\[\s*\]/g, '[]');
    // Normalize circle symbols/words -> ()
    s = s.replace(/วงกลม|กลม|circle|<circle>/gi, '()');
    s = s.replace(/[○◯●◎]/g, '()');
    // Remove spaces and punctuation except <>[]()
    s = s.replace(/\s+/g, '');
    return s;
  }

  function matchSkuFromText(rawText) {
    if (!rawText) return { matched: false, model: '', name: '', upholsteryWage: 0, sewingWage: 0, confidence: 'NONE' };
    const raw = String(rawText).trim();
    const skuList = getSkuMappings();

    // 1. Check if there's an explicit code inside parentheses or angle brackets, e.g., "3 ◊ 11 (LN3)" or "311 Lit <BS3>"
    const bracketMatch = raw.match(/[\(\[<]([a-zA-Z0-9]{2,6})[\)\]>]/);
    if (bracketMatch && bracketMatch[1]) {
      const codeCandidate = bracketMatch[1].toLowerCase().trim();
      const byBracket = skuList.find(m => m.model.toLowerCase() === codeCandidate);
      if (byBracket) {
        return {
          matched: true,
          model: byBracket.model,
          name: byBracket.name,
          upholsteryWage: Number(byBracket.upholsteryWage) || 0,
          sewingWage: Number(byBracket.sewingWage) || 0,
          confidence: 'EXACT_BRACKET'
        };
      }
    }

    const normInput = normalizeSymbolText(raw);
    const strippedInput = normInput.replace(/[\(\)<>\[\]]/g, '');

    // 2. Exact match on model code or normalized alias
    for (const item of skuList) {
      if (item.model.toLowerCase() === normInput || item.model.toLowerCase() === strippedInput) {
        return {
          matched: true,
          model: item.model,
          name: item.name,
          upholsteryWage: Number(item.upholsteryWage) || 0,
          sewingWage: Number(item.sewingWage) || 0,
          confidence: 'EXACT_MODEL'
        };
      }
      for (const alias of (item.aliases || [])) {
        const normAlias = normalizeSymbolText(alias);
        if (normAlias && (normAlias === normInput || normAlias === strippedInput)) {
          return {
            matched: true,
            model: item.model,
            name: item.name,
            upholsteryWage: Number(item.upholsteryWage) || 0,
            sewingWage: Number(item.sewingWage) || 0,
            confidence: 'EXACT_ALIAS'
          };
        }
      }
    }

    // 3. Substring / Partial match (longest alias first)
    const allAliasPairs = [];
    skuList.forEach(item => {
      (item.aliases || []).forEach(alias => {
        const na = normalizeSymbolText(alias);
        if (na.length >= 2) {
          allAliasPairs.push({ normAlias: na, item });
        }
      });
    });
    allAliasPairs.sort((a, b) => b.normAlias.length - a.normAlias.length);

    for (const pair of allAliasPairs) {
      if (normInput.includes(pair.normAlias)) {
        return {
          matched: true,
          model: pair.item.model,
          name: pair.item.name,
          upholsteryWage: Number(pair.item.upholsteryWage) || 0,
          sewingWage: Number(pair.item.sewingWage) || 0,
          confidence: 'PARTIAL_ALIAS'
        };
      }
    }

    // 4. Special heuristic rules for common handwriting patterns
    if (/3.*(<>|0).*2.*lit/i.test(normInput) || /2.*lit/i.test(normInput)) {
      const bs2 = skuList.find(m => m.model === 'bs2');
      if (bs2) return { matched: true, model: 'bs2', name: bs2.name, upholsteryWage: bs2.upholsteryWage, sewingWage: bs2.sewingWage, confidence: 'HEURISTIC' };
    }
    if (/3.*11.*lit/i.test(normInput)) {
      const bs3 = skuList.find(m => m.model === 'bs3');
      if (bs3) return { matched: true, model: 'bs3', name: bs3.name, upholsteryWage: bs3.upholsteryWage, sewingWage: bs3.sewingWage, confidence: 'HEURISTIC' };
    }
    if (/3.*(<>|0).*11/i.test(normInput)) {
      const ln3 = skuList.find(m => m.model === 'ln3');
      if (ln3) return { matched: true, model: 'ln3', name: ln3.name, upholsteryWage: ln3.upholsteryWage, sewingWage: ln3.sewingWage, confidence: 'HEURISTIC' };
    }
    if (/st.*\[\]/i.test(normInput)) {
      const cu = skuList.find(m => m.model === 'cu');
      if (cu) return { matched: true, model: 'cu', name: cu.name, upholsteryWage: cu.upholsteryWage, sewingWage: cu.sewingWage, confidence: 'HEURISTIC' };
    }

    return { matched: false, model: '', name: 'ยังไม่จับคู่ SKU', upholsteryWage: 0, sewingWage: 0, confidence: 'NONE' };
  }

  function matchWorkerFromText(rawName) {
    if (!rawName) return { matched: false, code: '', name: '', dept: 'หุ้ม' };
    const clean = String(rawName).trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ');
    const compact = clean.replace(/\s+/g, '');
    const workers = getWorkerMappings();

    // 1. Exact match on code, name, or aliases
    for (const w of workers) {
      if (w.code.toLowerCase() === compact || w.name.toLowerCase() === clean) {
        return { matched: true, code: w.code, name: w.name, dept: w.dept };
      }
      for (const alias of (w.aliases || [])) {
        const aClean = String(alias).trim().toLowerCase().replace(/\./g, '');
        const aCompact = aClean.replace(/\s+/g, '');
        if (aClean && (aClean === clean || aCompact === compact)) {
          return { matched: true, code: w.code, name: w.name, dept: w.dept };
        }
      }
    }

    // 2. Partial match
    for (const w of workers) {
      for (const alias of (w.aliases || [])) {
        const aCompact = String(alias).trim().toLowerCase().replace(/[\.\s]+/g, '');
        if (aCompact.length >= 3 && (compact.includes(aCompact) || aCompact.includes(compact))) {
          return { matched: true, code: w.code, name: w.name, dept: w.dept };
        }
      }
    }

    return { matched: false, code: '', name: rawName.trim(), dept: 'หุ้ม' };
  }

  // ===========================================================================
  // EXCEL TEMPLATE DOWNLOAD & IMPORT (SheetJS)
  // ===========================================================================
  function downloadMappingTemplateExcel() {
    if (typeof XLSX === 'undefined') {
      alert('ไม่พบไลบรารีสร้างไฟล์ Excel (XLSX) กรุณารีเฟรชหน้าเว็บ');
      return;
    }

    const skuMappings = getSkuMappings();
    const workerMappings = getWorkerMappings();

    // Sheet 1: SKU Mapping
    const skuRows = skuMappings.map((item, idx) => {
      const aliases = item.aliases || [];
      // Filter out the base model code itself so the alias columns show the handwritten examples clearly
      const customAliases = aliases.filter(a => a.toLowerCase() !== item.model.toLowerCase());
      return {
        'ลำดับ': idx + 1,
        'รหัสโมเดลในระบบ (SKU Model)': item.model,
        'ชื่อรุ่นสินค้าในระบบ': item.name,
        'หมวดหมู่': item.category || '',
        'ค่าแรงช่างหุ้ม (บาท/ชิ้น)': Number(item.upholsteryWage) || 0,
        'ค่าแรงช่างเย็บ (บาท/ชิ้น)': Number(item.sewingWage) || 0,
        'ชื่อในใบงาน_1 (ตัวอย่างหลัก)': customAliases[0] || '',
        'ชื่อในใบงาน_2': customAliases[1] || '',
        'ชื่อในใบงาน_3': customAliases[2] || '',
        'ชื่อในใบงาน_อื่นๆ (คั่นด้วยลูกน้ำ ,)': customAliases.slice(3).join(', '),
        'หมายเหตุ / ลักษณะการเขียน': item.note || ''
      };
    });

    // Sheet 2: Worker Mapping
    const workerRows = workerMappings.map((w, idx) => {
      const aliases = (w.aliases || []).filter(a => a.toLowerCase() !== w.code.toLowerCase() && a !== w.name);
      return {
        'ลำดับ': idx + 1,
        'รหัสช่างในระบบ (Worker Code)': w.code,
        'ชื่อช่างจริงในระบบ': w.name,
        'แผนก (หุ้ม / เย็บ)': w.dept,
        'ชื่อที่เขียนในใบงาน_1 (เช่น ภาษาอังกฤษ/ชื่อเล่น)': aliases[0] || '',
        'ชื่อที่เขียนในใบงาน_2': aliases[1] || '',
        'ชื่อที่เขียนในใบงาน_อื่นๆ (คั่นด้วยลูกน้ำ ,)': aliases.slice(2).join(', ')
      };
    });

    // Sheet 3: Instructions for Staff
    const guideRows = [
      { 'หัวข้อ': '1. วิธีกรอกชีต "1_จับคู่รหัสสินค้า_SKU"', 'คำอธิบายสำหรับเจ้าหน้าที่': 'ให้กรอกคำหรือรหัสที่ช่างเขียนในใบงานลงในคอลัมน์ "ชื่อในใบงาน_1", "ชื่อในใบงาน_2", "ชื่อในใบงาน_3" หรือคอลัมน์อื่นๆ (คั่นด้วยเครื่องหมายลูกน้ำ ,) ให้ตรงกับแถวรหัสโมเดลของโรงงาน' },
      { 'หัวข้อ': '2. วิธีพิมพ์สัญลักษณ์พิเศษ (ข้าวหลามตัด / สี่เหลี่ยม / กลม)', 'คำอธิบายสำหรับเจ้าหน้าที่': 'หากในใบงานเป็นรูปวาด ให้พิมพ์แทนได้ดังนี้:\n- เครื่องหมายข้าวหลามตัด (◊) พิมพ์เป็น <> หรือคำว่า ข้าวหลามตัด ได้เลย (เช่น 3<>11 หรือ 3 ข้าวหลามตัด 2 lit)\n- เครื่องหมายสี่เหลี่ยม (□) พิมพ์เป็น [] หรือคำว่า สี่เหลี่ยม ได้เลย (เช่น st [] หรือ st สี่เหลี่ยม)\n- เครื่องหมายวงกลม (○) พิมพ์เป็น () หรือคำว่า กลม ได้เลย (เช่น st () หรือ st กลม)' },
      { 'หัวข้อ': '3. กรณีมีรหัสโมเดลสินค้าใหม่เพิ่มเติม', 'คำอธิบายสำหรับเจ้าหน้าที่': 'สามารถพิมพ์เพิ่มแถวต่อท้ายในชีตที่ 1 ได้เลย โดยระบุ รหัสโมเดลในระบบ, ชื่อรุ่น, ค่าแรงช่างหุ้ม, ค่าแรงช่างเย็บ และคำที่ช่างเขียนในใบงาน' },
      { 'หัวข้อ': '4. วิธีกรอกชีต "2_จับคู่รายชื่อช่าง_Worker"', 'คำอธิบายสำหรับเจ้าหน้าที่': 'ให้กรอกชื่อที่ช่างชอบเซ็นหรือเขียนบนหัวใบงาน (เช่น Blai Morn, Blai Mon, ชื่อภาษาอังกฤษ หรือชื่อเล่นที่สะกดต่างกัน) ลงในคอลัมน์ "ชื่อที่เขียนในใบงาน" ให้ตรงกับชื่อช่างจริงในระบบ' },
      { 'หัวข้อ': '5. เมื่อกรอกเสร็จแล้วต้องทำอย่างไร', 'คำอธิบายสำหรับเจ้าหน้าที่': 'กดบันทึกไฟล์ Excel นี้ แล้วนำไปกดปุ่ม "📤 นำเข้าไฟล์ Excel จับคู่" บนหน้าเว็บ ระบบจะจำคำศัพท์ทั้งหมดและพร้อมสแกนใบงานคิดเงินทันที!' }
    ];

    const wb = XLSX.utils.book_new();

    const wsSku = XLSX.utils.json_to_sheet(skuRows);
    wsSku['!cols'] = [
      { wch: 7 },  // ลำดับ
      { wch: 24 }, // รหัสโมเดล
      { wch: 42 }, // ชื่อรุ่น
      { wch: 14 }, // หมวดหมู่
      { wch: 20 }, // ค่าแรงหุ้ม
      { wch: 20 }, // ค่าแรงเย็บ
      { wch: 26 }, // ชื่อในใบงาน 1
      { wch: 24 }, // ชื่อในใบงาน 2
      { wch: 24 }, // ชื่อในใบงาน 3
      { wch: 36 }, // ชื่อในใบงาน อื่นๆ
      { wch: 36 }  // หมายเหตุ
    ];

    const wsWorker = XLSX.utils.json_to_sheet(workerRows);
    wsWorker['!cols'] = [
      { wch: 7 },  // ลำดับ
      { wch: 26 }, // รหัสช่าง
      { wch: 22 }, // ชื่อช่างจริง
      { wch: 18 }, // แผนก
      { wch: 36 }, // ชื่อในใบงาน 1
      { wch: 26 }, // ชื่อในใบงาน 2
      { wch: 36 }  // ชื่อในใบงาน อื่นๆ
    ];

    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    wsGuide['!cols'] = [
      { wch: 42 },
      { wch: 95 }
    ];

    XLSX.utils.book_append_sheet(wb, wsSku, '1_จับคู่รหัสสินค้า_SKU');
    XLSX.utils.book_append_sheet(wb, wsWorker, '2_จับคู่รายชื่อช่าง_Worker');
    XLSX.utils.book_append_sheet(wb, wsGuide, '3_วิธีกรอกข้อมูล');

    const fileName = `QueenCosy_Mapping_Template_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  async function importMappingFromExcel(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: 'array' });

          let updatedSkuCount = 0;
          let updatedWorkerCount = 0;

          // 1. Parse Sheet 1 (SKU Mapping)
          const skuSheetName = wb.SheetNames.find(n => n.includes('SKU') || n.includes('สินค้า') || n.startsWith('1')) || wb.SheetNames[0];
          if (skuSheetName) {
            const rows = XLSX.utils.sheet_to_json(wb.Sheets[skuSheetName], { defval: '' });
            const newSkuList = [];

            rows.forEach(row => {
              const modelRaw = row['รหัสโมเดลในระบบ (SKU Model)'] || row['รหัสโมเดล'] || row['model'] || row['SKU'] || '';
              const model = String(modelRaw).trim().toLowerCase();
              if (!model) return;

              const name = String(row['ชื่อรุ่นสินค้าในระบบ'] || row['ชื่อรุ่น'] || row['name'] || model).trim();
              const category = String(row['หมวดหมู่'] || row['category'] || 'ทั่วไป').trim();
              const uphWage = parseFloat(row['ค่าแรงช่างหุ้ม (บาท/ชิ้น)'] !== undefined ? row['ค่าแรงช่างหุ้ม (บาท/ชิ้น)'] : row['upholsteryWage']) || 0;
              const sewWage = parseFloat(row['ค่าแรงช่างเย็บ (บาท/ชิ้น)'] !== undefined ? row['ค่าแรงช่างเย็บ (บาท/ชิ้น)'] : row['sewingWage']) || 0;
              const note = String(row['หมายเหตุ / ลักษณะการเขียน'] || row['หมายเหตุ'] || '').trim();

              const aliasSet = new Set([model]);
              const c1 = String(row['ชื่อในใบงาน_1 (ตัวอย่างหลัก)'] || row['ชื่อในใบงาน_1'] || '').trim();
              const c2 = String(row['ชื่อในใบงาน_2'] || '').trim();
              const c3 = String(row['ชื่อในใบงาน_3'] || '').trim();
              const cMore = String(row['ชื่อในใบงาน_อื่นๆ (คั่นด้วยลูกน้ำ ,)'] || row['ชื่อในใบงาน_อื่นๆ'] || '').trim();

              [c1, c2, c3].forEach(c => {
                if (c) aliasSet.add(c);
              });
              if (cMore) {
                cMore.split(',').map(s => s.trim()).filter(Boolean).forEach(a => aliasSet.add(a));
              }

              newSkuList.push({
                model,
                name,
                category,
                upholsteryWage: uphWage,
                sewingWage: sewWage,
                aliases: Array.from(aliasSet),
                note
              });
              updatedSkuCount++;
            });

            if (newSkuList.length > 0) {
              saveSkuMappings(newSkuList);
            }
          }

          // 2. Parse Sheet 2 (Worker Mapping)
          const workerSheetName = wb.SheetNames.find(n => n.includes('Worker') || n.includes('ช่าง') || n.startsWith('2'));
          if (workerSheetName) {
            const wRows = XLSX.utils.sheet_to_json(wb.Sheets[workerSheetName], { defval: '' });
            const newWorkerList = [];

            wRows.forEach(row => {
              const codeRaw = row['รหัสช่างในระบบ (Worker Code)'] || row['รหัสช่าง'] || row['code'] || '';
              const nameRaw = row['ชื่อช่างจริงในระบบ'] || row['ชื่อช่าง'] || row['name'] || '';
              const code = String(codeRaw).trim();
              const name = String(nameRaw).trim();
              if (!code && !name) return;

              const deptRaw = String(row['แผนก (หุ้ม / เย็บ)'] || row['แผนก'] || row['dept'] || 'หุ้ม').trim();
              const dept = deptRaw.includes('เย็บ') ? 'เย็บ' : 'หุ้ม';

              const aliasSet = new Set();
              if (name) aliasSet.add(name);
              if (code) aliasSet.add(code);

              const w1 = String(row['ชื่อที่เขียนในใบงาน_1 (เช่น ภาษาอังกฤษ/ชื่อเล่น)'] || row['ชื่อที่เขียนในใบงาน_1'] || '').trim();
              const w2 = String(row['ชื่อที่เขียนในใบงาน_2'] || '').trim();
              const wMore = String(row['ชื่อที่เขียนในใบงาน_อื่นๆ (คั่นด้วยลูกน้ำ ,)'] || row['ชื่อที่เขียนในใบงาน_อื่นๆ'] || '').trim();

              [w1, w2].forEach(w => {
                if (w) aliasSet.add(w);
              });
              if (wMore) {
                wMore.split(',').map(s => s.trim()).filter(Boolean).forEach(a => aliasSet.add(a));
              }

              newWorkerList.push({
                code: code || `w_${ newWorkerList.length + 1 }`,
                name: name || code,
                dept,
                aliases: Array.from(aliasSet)
              });
              updatedWorkerCount++;
            });

            if (newWorkerList.length > 0) {
              saveWorkerMappings(newWorkerList);
            }
          }

          resolve({
            success: true,
            skuCount: updatedSkuCount,
            workerCount: updatedWorkerCount
          });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ Excel ได้'));
      reader.readAsArrayBuffer(file);
    });
  }

  // Sync latest piece rates & workers from QueenCosy Google Sheets / Supabase while preserving custom aliases
  async function syncMasterDataFromCloud() {
    let syncedWageCount = 0;
    let syncedWorkerCount = 0;

    // 1. Sync Piece Rates from Google Sheet or Supabase
    try {
      const res = await fetch(DEFAULT_WAGE_SHEET_URL);
      if (res.ok) {
        const csvText = await res.text();
        const lines = csvText.split(/\r?\n/);
        const currentSkus = getSkuMappings();
        const skuMap = new Map(currentSkus.map(s => [s.model.toLowerCase(), s]));

        lines.forEach((line, idx) => {
          if (!line || idx === 0) return;
          const parts = line.split(',').map(s => s.trim());
          if (parts.length >= 3) {
            const skuExample = parts[0];
            const sewVal = parseFloat(parts[1]) || 0;
            const uphVal = parseFloat(parts[2]) || 0;
            if (skuExample) {
              const skuParts = skuExample.split('-');
              const modelCode = (skuParts.length >= 3 ? skuParts[2] : skuExample).trim().toLowerCase();
              const existing = skuMap.get(modelCode);
              if (existing) {
                existing.upholsteryWage = uphVal;
                existing.sewingWage = sewVal;
                syncedWageCount++;
              } else {
                skuMap.set(modelCode, {
                  model: modelCode,
                  name: skuParts[1] ? `${skuParts[1]} (${modelCode})` : skuExample,
                  category: 'Google Sheet',
                  upholsteryWage: uphVal,
                  sewingWage: sewVal,
                  aliases: [modelCode],
                  note: ''
                });
                syncedWageCount++;
              }
            }
          }
        });
        saveSkuMappings(Array.from(skuMap.values()));
      }
    } catch (e) {
      console.warn('Wage sheet sync warning:', e);
    }

    // 2. Sync Workers from Google Sheet
    try {
      const resW = await fetch(DEFAULT_WORKER_SHEET_URL);
      if (resW.ok) {
        const csvText = await resW.text();
        const lines = csvText.split(/\r?\n/);
        const currentWorkers = getWorkerMappings();
        const workerMap = new Map(currentWorkers.map(w => [w.code.toLowerCase(), w]));

        lines.forEach((line, idx) => {
          if (!line || idx === 0) return;
          const parts = line.split(',').map(s => s.trim());
          if (parts.length >= 3) {
            const code = parts[0];
            const name = parts[1];
            const dept = parts[2] || (code.startsWith('sew') ? 'เย็บ' : 'หุ้ม');
            if (code && name) {
              const key = code.toLowerCase();
              const existing = workerMap.get(key);
              if (existing) {
                // Preserve any custom department or name edits made in Tab 1
                if (!existing.name) existing.name = name;
                if (!existing.dept) existing.dept = dept;
                if (!existing.aliases.includes(name)) existing.aliases.push(name);
                syncedWorkerCount++;
              } else {
                workerMap.set(key, {
                  code,
                  name,
                  dept,
                  aliases: [name, code]
                });
                syncedWorkerCount++;
              }
            }
          }
        });
        saveWorkerMappings(Array.from(workerMap.values()));
      }
    } catch (e) {
      console.warn('Worker sheet sync warning:', e);
    }

    return { syncedWageCount, syncedWorkerCount };
  }

  // ===========================================================================
  // PAYROLL PERIOD CALCULATION (1-15 จ่าย 20 | 16-สิ้นเดือน จ่าย 5 เดือนถัดไป)
  // ===========================================================================
  function calculatePayrollPeriod(dateStr) {
    // dateStr format: YYYY-MM-DD
    const fallbackDate = new Date().toISOString().slice(0, 10);
    const cleanDate = (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) ? dateStr : fallbackDate;
    const [yyyy, mm, dd] = cleanDate.split('-').map(Number);

    const thaiMonths = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    const thaiYearShort = String((yyyy + 543) % 100);
    const mName = thaiMonths[(mm - 1) % 12];

    if (dd <= 15) {
      const periodKey = `${yyyy}-${String(mm).padStart(2, '0')}-P1`;
      return {
        periodKey,
        periodLabel: `งวด 1–15 ${mName} ${thaiYearShort} (จ่าย 20 ${mName})`,
        payDateLabel: `20 ${mName} ${thaiYearShort}`,
        half: 1,
        year: yyyy,
        month: mm
      };
    } else {
      const nextMonth = mm === 12 ? 1 : mm + 1;
      const nextYear = mm === 12 ? yyyy + 1 : yyyy;
      const nextMName = thaiMonths[(nextMonth - 1) % 12];
      const nextThaiYearShort = String((nextYear + 543) % 100);
      const lastDay = new Date(yyyy, mm, 0).getDate();
      const periodKey = `${yyyy}-${String(mm).padStart(2, '0')}-P2`;
      return {
        periodKey,
        periodLabel: `งวด 16–${lastDay} ${mName} ${thaiYearShort} (จ่าย 5 ${nextMName})`,
        payDateLabel: `5 ${nextMName} ${nextThaiYearShort}`,
        half: 2,
        year: yyyy,
        month: mm
      };
    }
  }

  function getNextPayrollPeriodKey(periodKey) {
    if (!periodKey) return '';
    const match = periodKey.match(/^(\d{4})-(\d{2})-(P1|P2)$/);
    if (!match) return periodKey;
    const yyyy = Number(match[1]);
    const mm = Number(match[2]);
    const half = match[3];
    if (half === 'P1') {
      return `${yyyy}-${String(mm).padStart(2, '0')}-P2`;
    } else {
      const nextM = mm === 12 ? 1 : mm + 1;
      const nextY = mm === 12 ? yyyy + 1 : yyyy;
      return `${nextY}-${String(nextM).padStart(2, '0')}-P1`;
    }
  }

  function getPeriodMetaFromKey(periodKey) {
    const match = String(periodKey || '').match(/^(\d{4})-(\d{2})-(P1|P2)$/);
    if (!match) return calculatePayrollPeriod(new Date().toISOString().slice(0, 10));
    const day = match[3] === 'P1' ? '10' : '20';
    return calculatePayrollPeriod(`${match[1]}-${match[2]}-${day}`);
  }

  // ===========================================================================
  // GEMINI API KEY VERIFICATION & AI VISION OCR ENGINE
  // ===========================================================================
  async function fetchAvailableGeminiModels(key) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { 'x-goog-api-key': key }
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = (data && data.error && data.error.message) ? data.error.message : `HTTP ${res.status}`;
      throw new Error(msg);
    }
    const allModels = (data && Array.isArray(data.models)) ? data.models : [];
    return allModels
      .filter(m =>
        m.name &&
        m.name.includes('gemini') &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        !m.name.includes('embedding') &&
        !m.name.includes('imagen') &&
        !m.name.includes('veo') &&
        !m.name.includes('tts') &&
        !m.name.includes('audio') &&
        !m.name.includes('computer-use') &&
        !m.name.includes('omni')
      )
      .map(m => m.name.replace(/^models\//, ''))
      .filter(name => !RETIRED_GEMINI_MODELS.has(name));
  }

  function pickBestGeminiModel(availableModels, preferredModel) {
    const cleanPreferred = (preferredModel && !RETIRED_GEMINI_MODELS.has(preferredModel)) ? preferredModel : '';
    if (!Array.isArray(availableModels) || availableModels.length === 0) {
      return cleanPreferred || DEFAULT_GEMINI_MODEL;
    }
    if (cleanPreferred && availableModels.includes(cleanPreferred)) {
      return cleanPreferred;
    }
    const priorityOrder = [
      'gemini-flash-latest',
      'gemini-3.8-flash',
      'gemini-3-flash-preview',
      'gemini-3.7-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
      'gemini-pro-latest',
      'gemini-3.1-pro-preview'
    ];
    for (const p of priorityOrder) {
      if (availableModels.includes(p)) return p;
    }
    const anyFlash = availableModels.find(m => m.includes('flash'));
    return anyFlash || availableModels[0];
  }

  async function verifyGeminiApiKey(apiKeyInput, preferredModel = DEFAULT_GEMINI_MODEL) {
    const key = String(apiKeyInput || getConfig().geminiApiKey || DEFAULT_GEMINI_API_KEY).trim();
    if (!key) {
      return { ok: false, message: 'กรุณากรอก Gemini API Key ก่อนกดตรวจสอบ' };
    }

    try {
      // 1. Call ModelService.ListModels to validate the key and discover exact supported models
      const availableModels = await fetchAvailableGeminiModels(key);
      const primaryChoice = pickBestGeminiModel(availableModels, preferredModel);
      const candidatesToTest = [
        primaryChoice,
        'gemini-flash-latest',
        'gemini-3.8-flash',
        'gemini-3-flash-preview',
        'gemini-3.5-flash',
        'gemini-pro-latest'
      ].filter((v, i, a) => v && !RETIRED_GEMINI_MODELS.has(v) && a.indexOf(v) === i);

      let lastErrMsg = '';
      for (const candidateModel of candidatesToTest) {
        const testUrl = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent?key=${encodeURIComponent(key)}`;
        const testRes = await fetch(testUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'OK' }] }]
          })
        });

        const testData = await testRes.json();
        if (testRes.ok && testData && testData.candidates) {
          saveConfig({ geminiApiKey: key, geminiModel: candidateModel, availableModels });
          return {
            ok: true,
            model: candidateModel,
            availableModels,
            message: `เชื่อมต่อสำเร็จ! พร้อมอ่านใบงานด้วยโมเดล ${candidateModel}`
          };
        }
        lastErrMsg = (testData && testData.error && testData.error.message) ? testData.error.message : `HTTP ${testRes.status}`;
      }

      return { ok: false, message: `ไม่สามารถเชื่อมต่อได้: ${lastErrMsg}` };
    } catch (err) {
      return {
        ok: false,
        message: `ไม่สามารถเชื่อมต่อได้: ${err.message || 'Network Error'}`
      };
    }
  }

  async function analyzeJobSheetWithGemini(imageDataUrl) {
    const cfg = getConfig();
    const apiKey = (cfg.geminiApiKey || DEFAULT_GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      throw new Error('ยังไม่ได้ตั้งค่า Gemini API Key (กรุณาไปที่แท็บ "1. ตารางจับคู่ & ตั้งค่า Gemini API" เพื่อใส่ API Key)');
    }

    const base64Match = String(imageDataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!base64Match) {
      throw new Error('รูปแบบไฟล์รูปภาพไม่ถูกต้อง');
    }
    const mimeType = base64Match[1];
    const base64Data = base64Match[2];

    const skuMappings = getSkuMappings();
    const workerMappings = getWorkerMappings();

    const skuContext = skuMappings.map(s => `- SKU "${s.model}" (${s.name}): คำในใบงานที่พบบ่อย = [${(s.aliases || []).join(', ')}]`).join('\n');
    const workerContext = workerMappings.map(w => `- รหัส "${w.code}" ชื่อจริง "${w.name}" (แผนก${w.dept}): ลายมือที่พบบ่อย = [${(w.aliases || []).join(', ')}]`).join('\n');

    const promptText = `คุณคือระบบ AI อ่านใบงานผลิตโรงงานโซฟา QueenCosy ("รายงานผลิตช่างเย็บ - ช่างหุ้ม")
กรุณาอ่านข้อมูลจากรูปภาพใบงานนี้และแปลงเป็น JSON ตามโครงสร้างที่กำหนดอย่างแม่นยำ:

กฎสำคัญในการอ่านสัญลักษณ์และลายมือ:
1. ในคอลัมน์ "รายการ(รุ่น)":
   - หากมีรูปทรงข้าวหลามตัด (◊ หรือ ◇ หรือเลข 0 เหลี่ยม) ให้แทนด้วยสัญลักษณ์ "<>" เช่น "3 ◊ 11" -> "3 <> 11" หรือ "3 ◊ 2 lit" -> "3 <> 2 lit"
   - หากมีรูปสี่เหลี่ยม (□) ให้แทนด้วย "[]" เช่น "st □" -> "st []"
   - หากมีตัวอักษรเขียนกำกับในวงเล็บ เช่น "(LN3)" หรือ "<BS3>" ให้ดึงมาใส่ใน rawModel ด้วย เช่น "3 <> 11 (LN3)" หรือ "311 Lit (BS3)"
   - จับคู่กับรหัส SKU จริงของโรงงานจากตารางอ้างอิงด้านล่างนี้:
${skuContext}

2. ชื่อช่าง (มุมบนซ้าย "ชื่อ..." หรือมุมล่างขวา "ลงชื่อผู้ผลิต..."):
   - อ่านชื่อตามลายมือที่เขียน เช่น "Blai Morn"
   - จับคู่กับรายชื่อช่างในระบบจากตารางอ้างอิงด้านล่างนี้:
${workerContext}

3. วันที่ (มุมบนขวา "วันที่..."):
   - ช่างอาจเขียนปีเป็น พ.ศ. (เช่น "15.6.69" หรือ "15/6/2569" ซึ่งปี 69/2569 = ค.ศ. 2026) หรือเขียนเป็น ค.ศ. (เช่น "15.6.26" หรือ "15/6/2026" ซึ่งคือ ค.ศ. 2026 อยู่แล้ว ห้ามนำ 2026 หรือ 26 ไปลบ 543 เด็ดขาด!)
   - แปลงเป็นรูปแบบ YYYY-MM-DD (ค.ศ. 2026 เสมอ เช่น "2026-06-15")

4. หมายเหตุพิเศษกลางหน้ากระดาษ:
   - หากมีข้อความเขียนหมายเหตุเพื่อขอปัดไปงวดถัดไป เช่น "เอาไปรวมยอด 16-30 มิ.ย. 69 เนื่องจากส่งใบงานล่าช้า" ให้ดึงมาใส่ในฟิลด์ specialNote และตั้งค่า isLateCarryOver = true (แต่ถ้าเขียนว่า "ไม่รวมยอด" เช่น "TT 18.10 ไม่รวมยอด" ห้ามตั้ง isLateCarryOver = true ให้ตั้งเป็น false เสมอ)

5. คอลัมน์ "พนง.แจกงาน":
   - หากมีการเขียนปีกกา "}" รวบหลายบรรทัดเข้าด้วยกัน (เช่น TikTok } 15/6) ให้กระจายค่าเดียวกันนั้นใส่ในทุกแถวที่อยู่ในปีกกา

ตอบกลับมาเป็น JSON เท่านั้น ตามโครงสร้างนี้:
{
  "rawWorkerName": "ข้อความชื่อช่างที่อ่านได้จากใบงาน",
  "matchedWorkerCode": "รหัสช่างที่ตรงที่สุด เช่น cv3 หรือเว้นว่างถ้าไม่แน่ใจ",
  "rawDate": "ข้อความวันที่ที่อ่านได้ เช่น 15.6.69",
  "isoDate": "YYYY-MM-DD เช่น 2026-06-15",
  "specialNote": "ข้อความหมายเหตุพิเศษถ้ามี เช่น เอาไปรวมยอด 16-30 มิ.ย. 69 เนื่องจากส่งใบงานล่าช้า",
  "isLateCarryOver": false,
  "items": [
    {
      "rowNo": 1,
      "rawModel": "ข้อความช่องรายการ(รุ่น) เช่น 3 <> 11 (LN3)",
      "matchedSku": "รหัส SKU ที่ตรง เช่น ln3",
      "color": "ข้อความช่องสี เช่น 337-22 หรือ CV หรือ Br หรือ Mc",
      "qty": 1,
      "channel": "ข้อความช่องพนง.แจกงาน เช่น Shopee 15/6 หรือ TikTok 15/6",
      "foamBy": "ข้อความช่องพนง.เบิกฟองน้ำถ้ามี",
      "stockReceiver": "ข้อความช่องพนง.รับเข้าสต๊อก/เวลาเซ็นต์ เช่น su 15.3 หรือ yok 20.11"
    }
  ]
}`;

    // Build prioritized list of active Gemini Vision models (excluding retired 2.5 models)
    const preferred = (!RETIRED_GEMINI_MODELS.has(cfg.geminiModel) && cfg.geminiModel) ? cfg.geminiModel : DEFAULT_GEMINI_MODEL;
    let candidateModels = [
      preferred,
      'gemini-flash-latest',
      'gemini-3.8-flash',
      'gemini-3-flash-preview',
      'gemini-3.7-flash',
      'gemini-3.5-flash',
      'gemini-pro-latest'
    ];
    const modelsToTry = candidateModels.filter((v, i, a) => v && !RETIRED_GEMINI_MODELS.has(v) && a.indexOf(v) === i);

    let lastErr = null;

    for (const modelName of modelsToTry) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: promptText },
                { inline_data: { mime_type: mimeType, data: base64Data } }
              ]
            }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json'
            }
          })
        });

        const resData = await response.json();
        if (!response.ok) {
          throw new Error((resData && resData.error && resData.error.message) || `HTTP ${response.status}`);
        }

        const parts = resData?.candidates?.[0]?.content?.parts || [];
        const textPart = parts.find(p => p.text && p.text.includes('{')) || parts[parts.length - 1] || {};
        const rawText = textPart.text || '';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        const cleanedJson = jsonMatch ? jsonMatch[0] : rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleanedJson);

        // Save working model so future calls go straight to the fastest working model
        if (cfg.geminiModel !== modelName) {
          saveConfig({ geminiModel: modelName });
        }

        return normalizeParsedSheet(parsed, imageDataUrl);
      } catch (err) {
        lastErr = err;
      }
    }

    throw lastErr || new Error('ไม่สามารถประมวลผลรูปภาพใบงานได้');
  }

  // Normalize AI output and enrich with our local SKU & Worker mapping dictionary
  function normalizeParsedSheet(aiData, imageDataUrl) {
    const rawWorker = aiData.rawWorkerName || aiData.workerName || '';
    let workerMatch = matchWorkerFromText(rawWorker);
    if (!workerMatch.matched && aiData.matchedWorkerCode) {
      workerMatch = matchWorkerFromText(aiData.matchedWorkerCode);
    }

    let isoDate = aiData.isoDate || '';
    if (aiData.rawDate) {
      // Parse D.M.YY or D.M.YYYY — supports BOTH Buddhist Era (69 / 2569) AND Christian Era (26 / 2026)
      const dmY = String(aiData.rawDate).trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
      if (dmY) {
        const d = String(dmY[1]).padStart(2, '0');
        const m = String(dmY[2]).padStart(2, '0');
        let y = parseInt(dmY[3], 10);
        if (y < 100) {
          // 2-digit year: 60..99 is Buddhist Era (e.g. 69 -> 2569 -> 2026), 00..59 is Christian Era (e.g. 26 -> 2026)
          y = y >= 60 ? (y + 2500) - 543 : 2000 + y;
        } else if (y >= 2400) {
          // 4-digit Buddhist Era (e.g. 2569 -> 2026)
          y = y - 543;
        }
        if (y < 2026 || y > 2028) y = 2026;
        isoDate = `${y}-${m}-${d}`;
      }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      let yr = parseInt(isoDate.slice(0, 4), 10);
      if (yr >= 2400) yr = yr - 543;
      if (yr < 2026 || yr > 2028) yr = 2026;
      isoDate = `${yr}-${isoDate.slice(5)}`;
    } else {
      isoDate = new Date().toISOString().slice(0, 10);
    }

    const basePeriod = calculatePayrollPeriod(isoDate);
    const noteText = String(aiData.specialNote || '').trim();
    const isNotCarryOver = /ไม่รวมยอด/.test(noteText);
    const isLate = !isNotCarryOver && (Boolean(aiData.isLateCarryOver) || /เอาไปรวมยอด|รวมยอดงวด|ส่งใบงานล่าช้า|ส่งช้า|ล่าช้า/.test(noteText));
    const assignedPeriodKey = isLate ? getNextPayrollPeriodKey(basePeriod.periodKey) : basePeriod.periodKey;

    const dept = workerMatch.dept || 'หุ้ม';

    const items = (aiData.items || []).map((row, idx) => {
      const rawModel = String(row.rawModel || row.model || row.item || '').trim();
      let skuMatch = matchSkuFromText(rawModel);
      if (!skuMatch.matched && row.matchedSku) {
        skuMatch = matchSkuFromText(row.matchedSku);
      }

      const qty = Math.max(1, parseInt(row.qty || row.quantity || 1, 10) || 1);
      const unitRate = dept === 'เย็บ' ? skuMatch.sewingWage : skuMatch.upholsteryWage;

      return {
        rowNo: row.rowNo || row.no || row.itemNumber || idx + 1,
        rawModel,
        matchedSku: skuMatch.model || '',
        skuName: skuMatch.name || '',
        isMatched: skuMatch.matched,
        color: String(row.color || '').trim(),
        qty,
        channel: String(row.channel || row.workDistribution || '').trim(),
        foamBy: String(row.foamBy || row.foamWithdrawn || '').trim(),
        stockReceiver: String(row.stockReceiver || row.stockReceiptTime || row.stockInTime || '').trim(),
        unitRate,
        lineTotal: qty * unitRate
      };
    });

    const builtSheet = {
      id: 'SH-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
      createdAt: new Date().toISOString(),
      imageDataUrl: imageDataUrl || '',
      rawWorkerName: rawWorker,
      workerCode: workerMatch.code || '',
      workerName: workerMatch.name || rawWorker || 'ไม่ระบุช่าง',
      workerDept: dept,
      isWorkerMatched: workerMatch.matched,
      rawDate: aiData.rawDate || isoDate,
      sheetDate: isoDate,
      specialNote: aiData.specialNote || '',
      isLateCarryOver: isLate,
      payrollPeriodKey: assignedPeriodKey,
      status: 'PENDING_ADMIN', // 'PENDING_ADMIN' (รอแอดมินตรวจ) -> 'ADMIN_VERIFIED' (รออนุมัติ) -> 'APPROVED' (อนุมัติตั้งจ่าย)
      editHistory: [],
      items
    };
    builtSheet.aiOriginalSnapshot = createSheetSnapshot(builtSheet);
    return builtSheet;
  }

  // Pre-built sample sheet from the user's actual photo (Blai Morn 15.6.69)
  function createSampleBlaiMornSheet() {
    const parsed = {
      rawWorkerName: 'Blai Morn',
      matchedWorkerCode: 'cv3',
      rawDate: '15.6.69',
      isoDate: '2026-06-15',
      specialNote: 'เอาไปรวมยอด 16-30 มิ.ย. 69 เนื่องจากส่งใบงานล่าช้า',
      isLateCarryOver: true,
      items: [
        { rowNo: 1, rawModel: '3 ◊ 11 (LN3)', matchedSku: 'ln3', color: '337-22', qty: 1, channel: 'Shopee 15/6', foamBy: '', stockReceiver: 'su 15.3' },
        { rowNo: 2, rawModel: '3 ◊ 11 (LN3)', matchedSku: 'ln3', color: 'CV',     qty: 1, channel: 'Shopee 15/6', foamBy: '6.16', stockReceiver: 'su 11.25' },
        { rowNo: 3, rawModel: '3 ◊ 11 (LN3)', matchedSku: 'ln3', color: '337-29', qty: 1, channel: 'TikTok 15/6', foamBy: '', stockReceiver: 'su 16.40' },
        { rowNo: 4, rawModel: '311 Lit (BS3)', matchedSku: 'bs3', color: 'Br',    qty: 1, channel: 'TikTok 15/6', foamBy: '', stockReceiver: 'yok 20.11' },
        { rowNo: 5, rawModel: '311 Lit (BS3)', matchedSku: 'bs3', color: 'Mc',    qty: 1, channel: 'TikTok 15/6', foamBy: '', stockReceiver: 'su 18.15' },
        { rowNo: 6, rawModel: '311 Lit (BS3)', matchedSku: 'bs3', color: 'Mc',    qty: 1, channel: 'TikTok 15/6', foamBy: '', stockReceiver: 'yok 18.49' }
      ]
    };
    return normalizeParsedSheet(parsed, 'sample_jobsheet.jpg');
  }

  // ===========================================================================
  // PERSISTENT BROWSER INDEXEDDB CACHE (Images + Full Sheets — Zero 5MB localStorage Limit!)
  // ===========================================================================
  const IDB_NAME = 'qc_payroll_images_idb';
  const IDB_VERSION = 2;
  const IDB_STORE = 'sheet_images';
  const IDB_DATA_STORE = 'app_data';
  const IDB_SHEETS_KEY = 'sheets_cache_v1';
  let idbPromise = null;

  function openImageIDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      const guardTimer = setTimeout(() => done(null), 2500);
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
          if (!db.objectStoreNames.contains(IDB_DATA_STORE)) {
            db.createObjectStore(IDB_DATA_STORE);
          }
        };
        req.onsuccess = (e) => {
          clearTimeout(guardTimer);
          const db = e.target.result;
          db.onversionchange = () => {
            try { db.close(); } catch (err) {}
            idbPromise = null;
          };
          done(db);
        };
        req.onerror = () => {
          clearTimeout(guardTimer);
          done(null);
        };
        req.onblocked = () => {
          clearTimeout(guardTimer);
          done(null);
        };
      } catch (e) {
        clearTimeout(guardTimer);
        done(null);
      }
    });
    return idbPromise;
  }

  async function saveSheetsToIDB(sheetsList) {
    if (!Array.isArray(sheetsList)) return;
    try {
      const db = await openImageIDB();
      if (!db || !db.objectStoreNames.contains(IDB_DATA_STORE)) return;
      const tx = db.transaction(IDB_DATA_STORE, 'readwrite');
      tx.objectStore(IDB_DATA_STORE).put(sheetsList, IDB_SHEETS_KEY);
    } catch (e) {}
  }

  async function getSheetsFromIDB() {
    try {
      const db = await openImageIDB();
      if (!db || !db.objectStoreNames.contains(IDB_DATA_STORE)) return null;
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_DATA_STORE, 'readonly');
        const req = tx.objectStore(IDB_DATA_STORE).get(IDB_SHEETS_KEY);
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : null);
        req.onerror = () => resolve(null);
      });
    } catch (e) {
      return null;
    }
  }

  async function hydrateSheetsFromIDB() {
    const idbSheets = await getSheetsFromIDB();
    if (!Array.isArray(idbSheets) || idbSheets.length === 0) return false;
    const current = getSavedSheets();
    // Merge IDB cache with any in-memory sheets (keeping newer updatedAt)
    const mergedMap = new Map();
    for (const s of idbSheets) {
      if (s && s.id) mergedMap.set(s.id, s);
    }
    for (const loc of current) {
      if (!loc || !loc.id) continue;
      const prev = mergedMap.get(loc.id);
      const locTime = loc.updatedAt || loc.createdAt || '';
      const prevTime = prev ? (prev.updatedAt || prev.createdAt || '') : '';
      if (!prev || locTime >= prevTime) {
        mergedMap.set(loc.id, loc);
      }
    }
    const merged = deduplicateSheetsByWorkerAndDate(Array.from(mergedMap.values()), false);
    if (merged.length > current.length) {
      memorySheets = merged;
      return true;
    }
    return false;
  }

  async function saveImageToIDB(sheetId, dataUrl) {
    if (!sheetId || !dataUrl || !dataUrl.startsWith('data:image')) return;
    try {
      const db = await openImageIDB();
      if (!db) return;
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, sheetId);
    } catch (e) {}
  }

  async function getImageFromIDB(sheetId) {
    if (!sheetId) return '';
    try {
      const db = await openImageIDB();
      if (!db) return '';
      return await new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(sheetId);
        req.onsuccess = () => resolve(req.result || '');
        req.onerror = () => resolve('');
      });
    } catch (e) {
      return '';
    }
  }

  // ===========================================================================
  // REAL-TIME MULTI-DEVICE CLOUD DATABASE SYNC (SUPABASE PostgreSQL JSONB)
  // Uses isolated namespace source IN ('QC_PAYROLL_CONFIG','QC_PAYROLL_SHEET','QC_PAYROLL_QUEUE')
  // and status = 'COMPLETED' so traceability-web (which only reads PENDING/APPROVED) is untouched.
  // ===========================================================================
  async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function enqueueCloudWrite(taskFn) {
    return new Promise((resolve) => {
      cloudWriteQueue.push({ taskFn, resolve });
      drainCloudWriteQueue();
    });
  }

  async function drainCloudWriteQueue() {
    if (isProcessingCloudWriteQueue) return;
    isProcessingCloudWriteQueue = true;
    while (cloudWriteQueue.length > 0) {
      const { taskFn, resolve } = cloudWriteQueue.shift();
      try {
        const ok = await taskFn();
        resolve(ok);
      } catch (e) {
        console.warn('Cloud write queue error:', e);
        resolve(false);
      }
      // 180ms gap between writes prevents saturating Supabase Free Tier connection pool & WAL
      await new Promise(r => setTimeout(r, 180));
    }
    isProcessingCloudWriteQueue = false;
  }

  async function cloudUpsertBatchRow(rowPayload) {
    const cfg = getConfig();
    const sUrl = cfg.supabaseUrl || DEFAULT_SUPABASE_URL;
    const sKey = cfg.supabaseKey || DEFAULT_SUPABASE_KEY;
    if (!sUrl || !sKey) return false;

    return enqueueCloudWrite(async () => {
      const res = await fetchWithTimeout(`${sUrl}/rest/v1/production_batches?on_conflict=batch_id`, {
        method: 'POST',
        headers: {
          'apikey': sKey,
          'Authorization': `Bearer ${sKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(rowPayload)
      }, 9000);
      return res.ok;
    });
  }

  async function cloudDeleteBatchRow(batchId) {
    const cfg = getConfig();
    const sUrl = cfg.supabaseUrl || DEFAULT_SUPABASE_URL;
    const sKey = cfg.supabaseKey || DEFAULT_SUPABASE_KEY;
    if (!sUrl || !sKey || !batchId) return false;

    return enqueueCloudWrite(async () => {
      const res = await fetchWithTimeout(`${sUrl}/rest/v1/production_batches?batch_id=eq.${encodeURIComponent(batchId)}`, {
        method: 'DELETE',
        headers: {
          'apikey': sKey,
          'Authorization': `Bearer ${sKey}`
        }
      }, 8000);
      return res.ok;
    });
  }

  async function pushConfigAndMappingsToCloud() {
    const cfg = getConfig();
    const skuMappings = getSkuMappings();
    const workerMappings = getWorkerMappings();
    const nowIso = getLocalMappingsUpdatedAt() || new Date().toISOString();
    const payload = {
      batch_id: 'QC_PAYROLL_CONFIG_V1',
      batch_name: 'QueenCosy Payroll Shared Config & Mappings',
      source: 'QC_PAYROLL_CONFIG',
      status: 'COMPLETED',
      total_skus: skuMappings.length,
      total_units: workerMappings.length,
      total_material_cost: 0,
      items_json: {
        updatedAt: nowIso,
        mappingsUpdatedAt: nowIso,
        geminiApiKey: cfg.geminiApiKey || '',
        geminiModel: cfg.geminiModel || DEFAULT_GEMINI_MODEL,
        approverPin: cfg.approverPin || DEFAULT_APPROVER_PIN,
        skuMappings,
        workerMappings
      },
      updated_at: new Date().toISOString()
    };
    return cloudUpsertBatchRow(payload);
  }

  async function pushSheetToCloud(sheetObj) {
    if (!sheetObj || !sheetObj.id) return false;

    const hasImg = Boolean(
      (sheetObj.imageDataUrl && sheetObj.imageDataUrl.startsWith('data:image')) ||
      sheetObj.hasCloudImage ||
      memoryImageCache.has(sheetObj.id)
    );

    // 1. Save image to RAM cache, IndexedDB, and isolated QC_PAYROLL_IMAGE row (uploaded once per sheet)
    if (sheetObj.imageDataUrl && sheetObj.imageDataUrl.startsWith('data:image')) {
      memoryImageCache.set(sheetObj.id, sheetObj.imageDataUrl);
      saveImageToIDB(sheetObj.id, sheetObj.imageDataUrl);
      if (!uploadedImageIds.has(sheetObj.id)) {
        const imgOk = await cloudUpsertBatchRow({
          batch_id: `QC_PAYROLL_IMG_${sheetObj.id}`,
          batch_name: `Image ${sheetObj.workerName || ''} (${sheetObj.sheetDate || ''})`,
          source: 'QC_PAYROLL_IMAGE',
          status: 'COMPLETED',
          total_skus: 1,
          total_units: 0,
          total_material_cost: 0,
          items_json: {
            sheetId: sheetObj.id,
            imageDataUrl: sheetObj.imageDataUrl
          },
          updated_at: new Date().toISOString()
        });
        if (imgOk) uploadedImageIds.add(sheetObj.id);
      }
    }

    // 2. Store lightweight metadata + items in QC_PAYROLL_SHEET (~1.5KB) so main sync stays fast
    const slimSheetForCloud = {
      ...sheetObj,
      imageDataUrl: '',
      hasCloudImage: hasImg,
      updatedAt: sheetObj.updatedAt || new Date().toISOString()
    };

    const payload = {
      batch_id: `QC_PAYROLL_SHEET_${sheetObj.id}`,
      batch_name: `${sheetObj.workerName || 'ช่าง'} (${sheetObj.sheetDate || ''}) [${sheetObj.payrollPeriodKey || ''}]`,
      source: 'QC_PAYROLL_SHEET',
      status: 'COMPLETED',
      total_skus: (sheetObj.items || []).length,
      total_units: Number(sheetObj.totalUnits) || 0,
      total_material_cost: Number(sheetObj.totalWage) || 0,
      items_json: slimSheetForCloud,
      imported_by: sheetObj.workerCode || sheetObj.workerName || '',
      notes: sheetObj.specialNote || '',
      updated_at: new Date().toISOString()
    };
    return cloudUpsertBatchRow(payload);
  }

  async function fetchSheetImage(sheetId) {
    if (!sheetId) return '';
    if (memoryImageCache.has(sheetId)) {
      return memoryImageCache.get(sheetId);
    }
    const existing = getSavedSheets().find(s => s.id === sheetId);
    if (existing && existing.imageDataUrl && existing.imageDataUrl.startsWith('data:image')) {
      memoryImageCache.set(sheetId, existing.imageDataUrl);
      saveImageToIDB(sheetId, existing.imageDataUrl);
      return existing.imageDataUrl;
    }
    const idbImg = await getImageFromIDB(sheetId);
    if (idbImg && idbImg.startsWith('data:image')) {
      memoryImageCache.set(sheetId, idbImg);
      if (existing) existing.imageDataUrl = idbImg;
      return idbImg;
    }
    if (pendingImageFetchPromises.has(sheetId)) {
      return pendingImageFetchPromises.get(sheetId);
    }

    const cfg = getConfig();
    const sUrl = cfg.supabaseUrl || DEFAULT_SUPABASE_URL;
    const sKey = cfg.supabaseKey || DEFAULT_SUPABASE_KEY;

    const promise = (async () => {
      try {
        const res = await fetch(
          `${sUrl}/rest/v1/production_batches?batch_id=eq.${encodeURIComponent('QC_PAYROLL_IMG_' + sheetId)}&select=items_json`,
          {
            headers: {
              'apikey': sKey,
              'Authorization': `Bearer ${sKey}`
            }
          }
        );
        if (!res.ok) return '';
        const rows = await res.json();
        const row = rows && rows[0];
        if (!row || !row.items_json) return '';
        const data = typeof row.items_json === 'string' ? JSON.parse(row.items_json) : row.items_json;
        const img = data?.imageDataUrl || '';
        if (img) {
          memoryImageCache.set(sheetId, img);
          saveImageToIDB(sheetId, img);
          uploadedImageIds.add(sheetId);
          const targetSheet = getSavedSheets().find(s => s.id === sheetId);
          if (targetSheet) {
            targetSheet.imageDataUrl = img;
          }
        }
        return img;
      } catch (e) {
        console.warn('Fetch sheet image warning:', e);
        return '';
      } finally {
        pendingImageFetchPromises.delete(sheetId);
      }
    })();

    pendingImageFetchPromises.set(sheetId, promise);
    return promise;
  }

  async function deleteSheetFromCloud(sheetId) {
    if (!sheetId) return false;
    cloudDeleteBatchRow(`QC_PAYROLL_IMG_${sheetId}`).catch(() => {});
    return cloudDeleteBatchRow(`QC_PAYROLL_SHEET_${sheetId}`);
  }

  // ===========================================================================
  // SHARED CLOUD PROCESSING QUEUE (แอดมินถ่ายรูปในมือถือ -> ขึ้นจอคอมทันที)
  // ===========================================================================
  function getQueueItems() {
    return memoryQueue;
  }

  async function upsertQueueItem(qItem, syncToCloud = true) {
    if (!qItem || !qItem.id) return null;
    if (!qItem.createdAt) qItem.createdAt = new Date().toISOString();
    qItem.updatedAt = new Date().toISOString();

    const idx = memoryQueue.findIndex(x => x.id === qItem.id);
    if (idx >= 0) {
      memoryQueue[idx] = { ...memoryQueue[idx], ...qItem };
    } else {
      memoryQueue.unshift(qItem);
    }

    if (syncToCloud) {
      if (qItem.status === 'DONE') {
        // Once AI has scanned the queue item into a verified Sheet, remove the heavy queue row from Cloud
        cloudDeleteBatchRow(`QC_PAYROLL_QUEUE_${qItem.id}`).catch(() => {});
      } else {
        cloudUpsertBatchRow({
          batch_id: `QC_PAYROLL_QUEUE_${qItem.id}`,
          batch_name: qItem.name || `Queue ${qItem.id}`,
          source: 'QC_PAYROLL_QUEUE',
          status: 'COMPLETED',
          total_skus: 1,
          total_units: 0,
          total_material_cost: 0,
          items_json: qItem,
          notes: qItem.status || 'PENDING',
          updated_at: new Date().toISOString()
        }).catch(e => console.warn('Queue cloud upsert warning:', e));
      }
    }
    return qItem;
  }

  async function deleteQueueItem(qId, syncToCloud = true) {
    memoryQueue = memoryQueue.filter(x => x.id !== qId);
    if (syncToCloud && qId) {
      cloudDeleteBatchRow(`QC_PAYROLL_QUEUE_${qId}`).catch(e => console.warn('Queue cloud delete warning:', e));
    }
  }

  async function clearFinishedQueueItems() {
    const doneItems = memoryQueue.filter(x => x.status === 'DONE');
    memoryQueue = memoryQueue.filter(x => x.status !== 'DONE');
    for (const item of doneItems) {
      cloudDeleteBatchRow(`QC_PAYROLL_QUEUE_${item.id}`).catch(() => {});
    }
  }

  // ===========================================================================
  // SAVED JOB SHEETS STORAGE & PAYROLL AGGREGATION (LOCAL + CLOUD SYNCED)
  // Rule: 1 Job Sheet per 1 Worker per 1 Date (1 ใบงาน = 1 ชื่อช่าง ต่อ 1 วัน)
  // ===========================================================================
  // ===========================================================================
  // AUDIT TRAIL & CHANGE DIFF ENGINE (Maker-Checker: AI -> Admin -> Approver)
  // ===========================================================================
  function createSheetSnapshot(s) {
    if (!s) return null;
    return {
      workerCode: String(s.workerCode || ''),
      workerName: String(s.workerName || ''),
      workerDept: String(s.workerDept || 'หุ้ม'),
      sheetDate: String(s.sheetDate || ''),
      payrollPeriodKey: String(s.payrollPeriodKey || ''),
      specialNote: String(s.specialNote || ''),
      totalUnits: Number(s.totalUnits) || 0,
      totalWage: Number(s.totalWage) || 0,
      items: (s.items || []).map((it, idx) => ({
        rowNo: idx + 1,
        rawModel: String(it.rawModel || ''),
        matchedSku: String(it.matchedSku || ''),
        skuName: String(it.skuName || ''),
        color: String(it.color || ''),
        qty: Number(it.qty) || 1,
        channel: String(it.channel || ''),
        stockReceiver: String(it.stockReceiver || ''),
        unitRate: Number(it.unitRate) || 0,
        lineTotal: Number(it.lineTotal) || 0
      }))
    };
  }

  function computeSheetDiffsBetween(baseSnap, currSnap) {
    const diffs = [];
    if (!baseSnap || !currSnap) return diffs;

    if ((baseSnap.workerName || '') !== (currSnap.workerName || '') || (baseSnap.workerCode || '') !== (currSnap.workerCode || '')) {
      diffs.push({
        type: 'HEADER',
        field: 'worker',
        summary: `ชื่อช่าง: "${baseSnap.workerName || '-'}" ➔ "${currSnap.workerName || '-'}"`
      });
    }
    if ((baseSnap.workerDept || 'หุ้ม') !== (currSnap.workerDept || 'หุ้ม')) {
      diffs.push({
        type: 'HEADER',
        field: 'dept',
        summary: `แผนก: "${baseSnap.workerDept || 'หุ้ม'}" ➔ "${currSnap.workerDept || 'หุ้ม'}"`
      });
    }
    if ((baseSnap.sheetDate || '') !== (currSnap.sheetDate || '')) {
      diffs.push({
        type: 'HEADER',
        field: 'sheetDate',
        summary: `วันที่ใบงาน: "${baseSnap.sheetDate || '-'}" ➔ "${currSnap.sheetDate || '-'}"`
      });
    }
    if ((baseSnap.payrollPeriodKey || '') !== (currSnap.payrollPeriodKey || '')) {
      diffs.push({
        type: 'HEADER',
        field: 'payrollPeriodKey',
        summary: `งวดจ่ายเงิน: "${baseSnap.payrollPeriodKey || '-'}" ➔ "${currSnap.payrollPeriodKey || '-'}"`
      });
    }
    if (String(baseSnap.specialNote || '').trim() !== String(currSnap.specialNote || '').trim()) {
      diffs.push({
        type: 'HEADER',
        field: 'specialNote',
        summary: `หมายเหตุ: "${baseSnap.specialNote || '-'}" ➔ "${currSnap.specialNote || '-'}"`
      });
    }

    const baseItems = Array.isArray(baseSnap.items) ? baseSnap.items : [];
    const currItems = Array.isArray(currSnap.items) ? currSnap.items : [];
    const maxLen = Math.max(baseItems.length, currItems.length);

    for (let i = 0; i < maxLen; i++) {
      const b = baseItems[i];
      const c = currItems[i];
      const rowNum = i + 1;

      if (!b && c) {
        diffs.push({
          type: 'ROW_ADDED',
          rowIndex: i,
          rowNo: rowNum,
          summary: `เพิ่มแถวที่ ${rowNum}: ${(c.matchedSku || c.rawModel || '-').toUpperCase()} จำนวน ${c.qty} ชิ้น (${c.lineTotal}฿)`
        });
      } else if (b && !c) {
        diffs.push({
          type: 'ROW_REMOVED',
          rowIndex: i,
          rowNo: rowNum,
          summary: `ลบแถวที่ ${rowNum} เดิม: ${(b.matchedSku || b.rawModel || '-').toUpperCase()} จำนวน ${b.qty} ชิ้น (${b.lineTotal}฿)`
        });
      } else if (b && c) {
        const rowChanges = [];
        if (String(b.matchedSku || '').toLowerCase() !== String(c.matchedSku || '').toLowerCase()) {
          rowChanges.push(`SKU ${(b.matchedSku || 'ไม่ระบุ').toUpperCase()} ➔ ${(c.matchedSku || 'ไม่ระบุ').toUpperCase()}`);
        }
        if ((Number(b.qty) || 1) !== (Number(c.qty) || 1)) {
          rowChanges.push(`จำนวน ${b.qty} ➔ ${c.qty} ชิ้น`);
        }
        if (String(b.color || '').trim() !== String(c.color || '').trim()) {
          rowChanges.push(`สี "${b.color || '-'}" ➔ "${c.color || '-'}"`);
        }
        if ((Number(b.unitRate) || 0) !== (Number(c.unitRate) || 0)) {
          rowChanges.push(`เรท ${b.unitRate}฿ ➔ ${c.unitRate}฿`);
        }
        if (rowChanges.length > 0) {
          diffs.push({
            type: 'ROW_MODIFIED',
            rowIndex: i,
            rowNo: rowNum,
            changes: rowChanges,
            summary: `แถวที่ ${rowNum}: ${rowChanges.join(' | ')}`
          });
        }
      }
    }
    return diffs;
  }

  function computeSheetAuditReport(sheet) {
    if (!sheet) {
      return { hasChanges: false, totalDiffCount: 0, headerDiffs: [], rowDiffMap: {}, rowDiffList: [], editHistory: [] };
    }
    const currSnap = createSheetSnapshot(sheet);
    const baseSnap = sheet.aiOriginalSnapshot || currSnap;
    const netDiffs = computeSheetDiffsBetween(baseSnap, currSnap);
    const headerDiffs = netDiffs.filter(d => d.type === 'HEADER');
    const rowDiffList = netDiffs.filter(d => d.type !== 'HEADER');
    const rowDiffMap = {};
    rowDiffList.forEach(d => {
      if (typeof d.rowIndex === 'number') {
        rowDiffMap[d.rowIndex] = d;
      }
    });

    const editHistory = Array.isArray(sheet.editHistory) ? sheet.editHistory : [];
    const historyDiffCount = editHistory.reduce((acc, h) => acc + ((h.diffs && h.diffs.length) || 0), 0);
    const totalDiffCount = netDiffs.length > 0 ? netDiffs.length : historyDiffCount;

    return {
      hasChanges: totalDiffCount > 0,
      totalDiffCount,
      netDiffs,
      headerDiffs,
      rowDiffList,
      rowDiffMap,
      editHistory
    };
  }

  function normalizeSheetYearInPlace(s) {
    if (!s || s.isDemo) return;
    if (s.sheetDate && /^\d{4}-\d{2}-\d{2}$/.test(s.sheetDate)) {
      let yr = parseInt(s.sheetDate.slice(0, 4), 10);
      if (yr >= 2400) yr = yr - 543;
      if (yr < 2026 || yr > 2028) {
        s.sheetDate = `2026-${s.sheetDate.slice(5)}`;
        const baseP = calculatePayrollPeriod(s.sheetDate);
        s.payrollPeriodKey = s.isLateCarryOver ? getNextPayrollPeriodKey(baseP.periodKey) : baseP.periodKey;
      }
    }
    if (s.payrollPeriodKey && /^(\d{4})-(\d{2})-(P1|P2)$/.test(s.payrollPeriodKey)) {
      const pYr = parseInt(s.payrollPeriodKey.slice(0, 4), 10);
      if (pYr < 2026 || pYr > 2028) {
        s.payrollPeriodKey = `2026-${s.payrollPeriodKey.slice(5)}`;
      }
    }
    // Auto-heal false-positive late carry-over when note contains "ไม่รวมยอด" (e.g. "TT 18.10 ไม่รวมยอด")
    if (s.specialNote && /ไม่รวมยอด/.test(s.specialNote) && s.isLateCarryOver && s.sheetDate) {
      s.isLateCarryOver = false;
      s.payrollPeriodKey = calculatePayrollPeriod(s.sheetDate).periodKey;
    }
  }

  function reconcileSheetWithMappingsInPlace(s, workerList, skuList) {
    if (!s) return false;
    if (s.isDemo) {
      if (!s.status || s.status === 'VERIFIED') s.status = 'APPROVED';
      return false;
    }
    const workers = workerList || getWorkerMappings();
    const skus = skuList || getSkuMappings();
    let changed = false;

    // Normalize legacy status 'VERIFIED' -> 'ADMIN_VERIFIED' (รอผู้มีอำนาจอนุมัติในแท็บ 4)
    if (!s.status || s.status === 'VERIFIED') {
      s.status = 'ADMIN_VERIFIED';
    }
    if (!Array.isArray(s.editHistory)) {
      s.editHistory = [];
    }

    const prevPeriod = s.payrollPeriodKey;
    normalizeSheetYearInPlace(s);
    if (s.payrollPeriodKey !== prevPeriod) changed = true;

    const wCodeKey = String(s.workerCode || '').trim().toLowerCase();
    const wNameKey = String(s.workerName || '').trim().toLowerCase();
    const matchedWorker = workers.find(w =>
      (wCodeKey && String(w.code || '').trim().toLowerCase() === wCodeKey) ||
      (wNameKey && String(w.name || '').trim().toLowerCase() === wNameKey)
    );
    if (matchedWorker && matchedWorker.dept && s.workerDept !== matchedWorker.dept) {
      s.workerDept = matchedWorker.dept;
      changed = true;
    }

    const dept = s.workerDept || 'หุ้ม';
    let sheetTotalUnits = 0;
    let sheetTotalWage = 0;

    (s.items || []).forEach((item, i) => {
      item.rowNo = i + 1;
      const skuInfo = skus.find(k => k.model.toLowerCase() === String(item.matchedSku || '').toLowerCase());
      if (skuInfo) {
        const expectedRate = dept === 'เย็บ' ? Number(skuInfo.sewingWage) : Number(skuInfo.upholsteryWage);
        if (Number(item.unitRate) !== expectedRate || item.skuName !== skuInfo.name) {
          item.skuName = skuInfo.name;
          item.unitRate = expectedRate;
          changed = true;
        }
        item.isMatched = true;
      } else {
        item.isMatched = Boolean(item.matchedSku);
        item.unitRate = Number(item.unitRate) || 0;
      }
      item.qty = Math.max(1, parseInt(item.qty, 10) || 1);
      const nextLineTotal = item.qty * item.unitRate;
      if (Number(item.lineTotal) !== nextLineTotal) {
        item.lineTotal = nextLineTotal;
        changed = true;
      }
      sheetTotalUnits += item.qty;
      sheetTotalWage += item.lineTotal;
    });

    if (Number(s.totalUnits) !== sheetTotalUnits || Number(s.totalWage) !== sheetTotalWage) {
      s.totalUnits = sheetTotalUnits;
      s.totalWage = sheetTotalWage;
      changed = true;
    }
    if (!s.aiOriginalSnapshot) {
      s.aiOriginalSnapshot = createSheetSnapshot(s);
    }
    return changed;
  }

  function reconcileAllSavedSheetsWithMappings(pushChangedToCloud = false) {
    const sheets = getSavedSheets();
    if (!Array.isArray(sheets) || sheets.length === 0) return 0;
    const workers = getWorkerMappings();
    const skus = getSkuMappings();
    const changedSheets = [];

    for (const s of sheets) {
      if (reconcileSheetWithMappingsInPlace(s, workers, skus)) {
        s.updatedAt = new Date().toISOString();
        changedSheets.push(s);
      }
    }
    if (changedSheets.length > 0) {
      saveSheets(sheets);
      if (pushChangedToCloud) {
        changedSheets.forEach(cs => {
          localSheetEditTimes.set(cs.id, Date.now());
          pushSheetToCloud(cs).catch(() => {});
        });
      }
    }
    return changedSheets.length;
  }

  function getSheetWorkerDayKey(sheet) {
    if (!sheet || sheet.isDemo) return '';
    normalizeSheetYearInPlace(sheet);
    const dt = String(sheet.sheetDate || '').trim();
    const wKey = String(sheet.workerCode || sheet.workerName || '').trim().toLowerCase();
    if (!dt || !wKey || wKey === 'ไม่ระบุช่าง') return '';
    return `${dt}__${wKey}`;
  }

  function deduplicateSheetsByWorkerAndDate(sheets, deleteRemovedFromCloud = false) {
    if (!Array.isArray(sheets)) return [];
    const byWorkerDay = new Map();
    const result = [];

    for (const s of sheets) {
      if (!s || !s.id) continue;
      const wdKey = getSheetWorkerDayKey(s);
      if (!wdKey) {
        result.push(s);
        continue;
      }
      if (!byWorkerDay.has(wdKey)) {
        byWorkerDay.set(wdKey, s);
        result.push(s);
      } else {
        const existing = byWorkerDay.get(wdKey);
        const exCreatedMs = Date.parse(existing.createdAt || 0) || 0;
        const exUpdatedMs = Date.parse(existing.updatedAt || existing.createdAt || 0) || 0;
        const exEdited = (exUpdatedMs - exCreatedMs) > 5000;

        const curCreatedMs = Date.parse(s.createdAt || 0) || 0;
        const curUpdatedMs = Date.parse(s.updatedAt || s.createdAt || 0) || 0;
        const curEdited = (curUpdatedMs - curCreatedMs) > 5000;

        const preferCurrent = (curEdited && !exEdited) || (curEdited === exEdited && curUpdatedMs > exUpdatedMs);
        if (preferCurrent) {
          if (!s.imageDataUrl && existing.imageDataUrl) {
            s.imageDataUrl = existing.imageDataUrl;
          }
          const idx = result.indexOf(existing);
          if (idx >= 0) result[idx] = s;
          byWorkerDay.set(wdKey, s);
          if (deleteRemovedFromCloud && existing.id !== s.id) {
            deleteSheetFromCloud(existing.id).catch(() => {});
          }
        } else {
          if (!existing.imageDataUrl && s.imageDataUrl) {
            existing.imageDataUrl = s.imageDataUrl;
          }
          if (deleteRemovedFromCloud && s.id !== existing.id) {
            deleteSheetFromCloud(s.id).catch(() => {});
          }
        }
      }
    }
    return result;
  }

  function getSavedSheets() {
    if (Array.isArray(memorySheets)) {
      return memorySheets;
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SHEETS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memorySheets = deduplicateSheetsByWorkerAndDate(parsed, false);
          return memorySheets;
        }
      }
    } catch (e) {}
    memorySheets = [];
    return memorySheets;
  }

  function saveSheets(sheets) {
    if (!Array.isArray(sheets)) return;
    const deduped = deduplicateSheetsByWorkerAndDate(sheets, false);
    memorySheets = deduped;

    // 1. Always persist every image + FULL sheet list into IndexedDB (unlimited quota, survives F5 / Ctrl+F5!)
    const metaOnlyAll = deduped.map((s) => {
      if (s && s.id && s.imageDataUrl && s.imageDataUrl.startsWith('data:image')) {
        memoryImageCache.set(s.id, s.imageDataUrl);
        saveImageToIDB(s.id, s.imageDataUrl);
      }
      return {
        ...s,
        imageDataUrl: (s && s.imageDataUrl && s.imageDataUrl.startsWith('data:image')) ? '' : (s?.imageDataUrl || '')
      };
    });
    saveSheetsToIDB(metaOnlyAll);

    // 2. Keep a fast localStorage cache without ever hitting the 5MB browser quota wall
    try {
      if (metaOnlyAll.length <= 350) {
        localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(metaOnlyAll));
      } else {
        // When >350 sheets exist, cache the 220 newest sheets in localStorage for instant 0ms boot;
        // full history loads from IndexedDB (~20ms) + paginated Supabase Cloud (~500ms)
        const newestForQuickBoot = metaOnlyAll
          .slice()
          .sort((a, b) => (b.sheetDate || b.createdAt || '').localeCompare(a.sheetDate || a.createdAt || ''))
          .slice(0, 220);
        localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(newestForQuickBoot));
      }
    } catch (quotaErr) {
      try {
        const compactNewest = metaOnlyAll
          .slice()
          .sort((a, b) => (b.sheetDate || b.createdAt || '').localeCompare(a.sheetDate || a.createdAt || ''))
          .slice(0, 100);
        localStorage.setItem(STORAGE_KEYS.SHEETS, JSON.stringify(compactNewest));
      } catch (e) {}
    }
  }

  function isContinuationSheetOfExisting(existingSheet, newSheet) {
    const exItems = Array.isArray(existingSheet?.items) ? existingSheet.items : [];
    const newItems = Array.isArray(newSheet?.items) ? newSheet.items : [];
    if (exItems.length < 15 || newItems.length === 0) return false;
    if (existingSheet.imageDataUrl && newSheet.imageDataUrl && existingSheet.imageDataUrl === newSheet.imageDataUrl) {
      return false;
    }
    const rowSig = (it) => `${String(it.matchedSku || it.rawModel || '').toLowerCase()}|${String(it.color || '').toLowerCase()}|${it.qty || 1}`;
    const exSigs = exItems.map(rowSig);
    const newSigs = newItems.map(rowSig);

    // Check if newItems are already appended at the tail of exItems
    if (exSigs.length >= newSigs.length) {
      const tailSlice = exSigs.slice(exSigs.length - newSigs.length);
      let tailMatches = 0;
      for (let i = 0; i < newSigs.length; i++) {
        if (tailSlice[i] === newSigs[i]) tailMatches++;
      }
      if (tailMatches / newSigs.length >= 0.7) return false;
    }

    // If same length and >= 65% positional match, it's a duplicate scan of the same page
    if (exSigs.length === newSigs.length) {
      let posMatches = 0;
      for (let i = 0; i < newSigs.length; i++) {
        if (exSigs[i] === newSigs[i]) posMatches++;
      }
      if (posMatches / newSigs.length >= 0.65) return false;
    }

    return true;
  }

  function upsertSheet(sheetObj, skipCloudPush = false, options = {}) {
    if (!sheetObj || !sheetObj.id) return;
    const skuList = getSkuMappings();
    const all = getSavedSheets();
    let idx = all.findIndex(s => s.id === sheetObj.id);

    // Enforce 1 Sheet per 1 Worker per 1 Date:
    // - If it's a continuation page (แผ่นที่ 2+, when Page 1 has >=15 rows and different items), auto-append items onto Page 1!
    // - If it's an accidental duplicate scan of the same page, update Page 1 in place without duplicating!
    const incomingWdKey = getSheetWorkerDayKey(sheetObj);
    if (idx < 0 && incomingWdKey) {
      const sameWorkerDayIdx = all.findIndex(s => getSheetWorkerDayKey(s) === incomingWdKey);
      if (sameWorkerDayIdx >= 0) {
        const existingSheet = all[sameWorkerDayIdx];
        idx = sameWorkerDayIdx;
        sheetObj.id = existingSheet.id;
        sheetObj.createdAt = existingSheet.createdAt || sheetObj.createdAt;
        if (isContinuationSheetOfExisting(existingSheet, sheetObj)) {
          sheetObj.items = [...(existingSheet.items || []), ...(sheetObj.items || [])].map((it, i) => ({
            ...it,
            rowNo: i + 1
          }));
          if (existingSheet.imageDataUrl) {
            sheetObj.imageDataUrl = existingSheet.imageDataUrl;
          }
        }
      }
    }

    const prevExisting = idx >= 0 ? all[idx] : null;
    const prevSnapshotBeforeEdit = prevExisting ? createSheetSnapshot(prevExisting) : null;

    if (prevExisting) {
      if (!sheetObj.aiOriginalSnapshot && prevExisting.aiOriginalSnapshot) {
        sheetObj.aiOriginalSnapshot = prevExisting.aiOriginalSnapshot;
      }
      if (!Array.isArray(sheetObj.editHistory)) {
        sheetObj.editHistory = Array.isArray(prevExisting.editHistory) ? [...prevExisting.editHistory] : [];
      }
      if (!sheetObj.status && prevExisting.status) {
        sheetObj.status = prevExisting.status;
      }
    } else {
      if (!Array.isArray(sheetObj.editHistory)) {
        sheetObj.editHistory = [];
      }
    }

    if (!sheetObj.status || sheetObj.status === 'VERIFIED') {
      sheetObj.status = sheetObj.isDemo ? 'APPROVED' : 'ADMIN_VERIFIED';
    }

    // Sync workerDept from Master Worker Mappings & recalculate totals before saving
    const workerList = getWorkerMappings();
    const wCodeKey = String(sheetObj.workerCode || '').trim().toLowerCase();
    const wNameKey = String(sheetObj.workerName || '').trim().toLowerCase();
    const masterWorker = workerList.find(w =>
      (wCodeKey && String(w.code || '').trim().toLowerCase() === wCodeKey) ||
      (wNameKey && String(w.name || '').trim().toLowerCase() === wNameKey)
    );
    if (masterWorker && masterWorker.dept) {
      sheetObj.workerDept = masterWorker.dept;
    }
    const dept = sheetObj.workerDept || 'หุ้ม';
    let sheetTotalUnits = 0;
    let sheetTotalWage = 0;

    (sheetObj.items || []).forEach((item, i) => {
      item.rowNo = i + 1;
      const skuInfo = skuList.find(s => s.model.toLowerCase() === String(item.matchedSku || '').toLowerCase());
      if (skuInfo) {
        item.skuName = skuInfo.name;
        item.unitRate = dept === 'เย็บ' ? Number(skuInfo.sewingWage) : Number(skuInfo.upholsteryWage);
        item.isMatched = true;
      } else {
        item.isMatched = Boolean(item.matchedSku);
        item.unitRate = Number(item.unitRate) || 0;
      }
      item.qty = Math.max(1, parseInt(item.qty, 10) || 1);
      item.lineTotal = item.qty * item.unitRate;
      sheetTotalUnits += item.qty;
      sheetTotalWage += item.lineTotal;
    });

    sheetObj.totalUnits = sheetTotalUnits;
    sheetObj.totalWage = sheetTotalWage;
    sheetObj.updatedAt = new Date().toISOString();

    if (!sheetObj.aiOriginalSnapshot) {
      sheetObj.aiOriginalSnapshot = createSheetSnapshot(sheetObj);
    }

    // Record Audit Trail diffs when an existing sheet is modified or explicitly saved/approved
    if (prevSnapshotBeforeEdit && !options.skipAuditLog) {
      const nextSnapshot = createSheetSnapshot(sheetObj);
      const stepDiffs = computeSheetDiffsBetween(prevSnapshotBeforeEdit, nextSnapshot);
      const actorRole = options.actorRole || 'ADMIN';
      if (stepDiffs.length > 0 || options.recordActionEvenIfUnchanged) {
        const defaultLabel = actorRole === 'APPROVER' ? 'ผู้มีอำนาจอนุมัติแก้ไขข้อมูล' : 'แอดมินแก้ไขข้อมูล (แท็บ 3)';
        sheetObj.editHistory.push({
          at: sheetObj.updatedAt,
          role: actorRole,
          label: options.actionLabel || defaultLabel,
          diffs: stepDiffs.map(d => d.summary)
        });
        if (sheetObj.editHistory.length > 30) {
          sheetObj.editHistory = sheetObj.editHistory.slice(-30);
        }
      }
      // Safety rule: if an ADMIN edits a sheet that was already APPROVED, revert status to ADMIN_VERIFIED so Approver re-checks!
      if (stepDiffs.length > 0 && actorRole === 'ADMIN' && sheetObj.status === 'APPROVED' && !options.keepApprovedStatus) {
        sheetObj.status = 'ADMIN_VERIFIED';
      }
    }

    if (idx >= 0) {
      if (!sheetObj.imageDataUrl && all[idx].imageDataUrl) {
        sheetObj.imageDataUrl = all[idx].imageDataUrl;
      } else if (
        sheetObj.imageDataUrl &&
        all[idx].imageDataUrl &&
        sheetObj.imageDataUrl !== all[idx].imageDataUrl
      ) {
        // Re-upload updated/stitched image to QC_PAYROLL_IMAGE
        uploadedImageIds.delete(sheetObj.id);
      }
      all[idx] = sheetObj;
      // Also remove any other sheet that now collides on (sheetDate, workerCode) if the user changed worker or date
      if (incomingWdKey) {
        for (let i = all.length - 1; i >= 0; i--) {
          if (i !== idx && getSheetWorkerDayKey(all[i]) === incomingWdKey) {
            const removed = all.splice(i, 1)[0];
            if (removed && removed.id && !skipCloudPush) {
              deleteSheetFromCloud(removed.id).catch(() => {});
            }
            if (i < idx) idx--;
          }
        }
      }
    } else {
      all.unshift(sheetObj);
    }
    saveSheets(all);

    if (!skipCloudPush) {
      lastLocalSheetEditMs = Date.now();
      localSheetEditTimes.set(sheetObj.id, Date.now());
      if (pendingSheetPushTimers.has(sheetObj.id)) {
        clearTimeout(pendingSheetPushTimers.get(sheetObj.id));
      }
      const timerId = setTimeout(() => {
        pendingSheetPushTimers.delete(sheetObj.id);
        const latestSheet = getSavedSheets().find(s => s.id === sheetObj.id) || sheetObj;
        activeSheetPushPromises.add(latestSheet.id);
        pushSheetToCloud(latestSheet)
          .catch(e => console.warn('Cloud sheet push warning:', e))
          .finally(() => activeSheetPushPromises.delete(latestSheet.id));
      }, 250);
      pendingSheetPushTimers.set(sheetObj.id, timerId);
    }
    return sheetObj;
  }

  function approveSheetsBatch(sheetIds, actorLabel = 'ผู้มีอำนาจอนุมัติ') {
    if (!Array.isArray(sheetIds) || sheetIds.length === 0) return 0;
    const idSet = new Set(sheetIds);
    const all = getSavedSheets();
    const nowIso = new Date().toISOString();
    const updatedList = [];

    all.forEach(s => {
      if (s && idSet.has(s.id) && s.status !== 'APPROVED') {
        s.status = 'APPROVED';
        s.approvedAt = nowIso;
        s.approvedBy = actorLabel;
        s.updatedAt = nowIso;
        if (!Array.isArray(s.editHistory)) s.editHistory = [];
        s.editHistory.push({
          at: nowIso,
          role: 'APPROVER',
          label: 'อนุมัติใบงานเข้าตั้งจ่ายเงิน',
          diffs: []
        });
        updatedList.push(s);
      }
    });

    if (updatedList.length > 0) {
      saveSheets(all);
      lastLocalSheetEditMs = Date.now();
      updatedList.forEach((s, i) => {
        localSheetEditTimes.set(s.id, Date.now());
        setTimeout(() => {
          pushSheetToCloud(s).catch(e => console.warn('Batch approve push warning:', e));
        }, Math.min(i * 60, 2500));
      });
    }
    return updatedList.length;
  }

  function deleteSheet(sheetId, skipCloudDelete = false) {
    const all = getSavedSheets().filter(s => s.id !== sheetId);
    saveSheets(all);
    if (!skipCloudDelete) {
      deleteSheetFromCloud(sheetId).catch(e => console.warn('Cloud sheet delete warning:', e));
    }
  }

  // Paginated PostgREST fetcher (never truncates at Supabase's 1,000-row cap!)
  async function fetchAllCloudRowsPaginated(baseFilterUrl, headers, pageSize = 500, timeoutMs = 15000) {
    const allRows = [];
    const maxPages = 200; // Up to 100,000 rows safely
    for (let page = 0; page < maxPages; page++) {
      const offset = page * pageSize;
      const pageUrl = `${baseFilterUrl}&order=batch_id.asc&limit=${pageSize}&offset=${offset}`;
      const res = await fetchWithTimeout(pageUrl, { headers }, timeoutMs);
      if (!res.ok) {
        throw new Error(`Supabase HTTP ${res.status} (page ${page + 1})`);
      }
      const pageRows = await res.json();
      if (!Array.isArray(pageRows)) {
        throw new Error('Invalid cloud response');
      }
      allRows.push(...pageRows);
      if (pageRows.length < pageSize) {
        break;
      }
    }
    return allRows;
  }

  // Pull & Merge all Config, Queue Photos, and Verified Job Sheets from Supabase Cloud
  async function syncFromCloud(isBackground = false) {
    if (isSyncingFromCloud) return { ok: false, busy: true };
    if (isBackground && Date.now() < nextAllowedSyncTimeMs) {
      return { ok: true, skippedBackoff: true };
    }
    isSyncingFromCloud = true;

    const cfg = getConfig();
    const sUrl = cfg.supabaseUrl || DEFAULT_SUPABASE_URL;
    const sKey = cfg.supabaseKey || DEFAULT_SUPABASE_KEY;
    const authHeaders = {
      'apikey': sKey,
      'Authorization': `Bearer ${sKey}`
    };

    try {
      const useIncremental = Boolean(isBackground && lastSuccessfulSyncIso);
      const syncStartTimeIso = new Date(Date.now() - 10000).toISOString();
      let rows = [];
      let explicitConfigChecked = false;
      let explicitConfigExists = false;

      if (useIncremental) {
        const incBaseUrl = `${sUrl}/rest/v1/production_batches?source=in.(QC_PAYROLL_CONFIG,QC_PAYROLL_SHEET,QC_PAYROLL_QUEUE)&select=batch_id,source,items_json,updated_at,created_at&updated_at=gt.${encodeURIComponent(lastSuccessfulSyncIso)}`;
        rows = await fetchAllCloudRowsPaginated(incBaseUrl, authHeaders, 500, 12000);
      } else {
        // 1. Always fetch QC_PAYROLL_CONFIG_V1 in its own dedicated query so it can NEVER be cut off by sheet count
        const cfgRes = await fetchWithTimeout(
          `${sUrl}/rest/v1/production_batches?batch_id=eq.QC_PAYROLL_CONFIG_V1&select=batch_id,source,items_json,updated_at,created_at`,
          { headers: authHeaders },
          10000
        );
        if (!cfgRes.ok) {
          throw new Error(`Supabase Config HTTP ${cfgRes.status}`);
        }
        const cfgRows = await cfgRes.json();
        explicitConfigChecked = true;
        if (Array.isArray(cfgRows) && cfgRows.length > 0) {
          explicitConfigExists = true;
          rows.push(...cfgRows);
        }

        // 2. Fetch ALL QC_PAYROLL_SHEET + QC_PAYROLL_QUEUE across ALL pages (500 rows/page, ordered by batch_id)
        const sheetsBaseUrl = `${sUrl}/rest/v1/production_batches?source=in.(QC_PAYROLL_SHEET,QC_PAYROLL_QUEUE)&select=batch_id,source,items_json,updated_at,created_at`;
        const paginatedRows = await fetchAllCloudRowsPaginated(sheetsBaseUrl, authHeaders, 500, 15000);
        rows.push(...paginatedRows);
      }

      consecutiveSyncFailures = 0;
      nextAllowedSyncTimeMs = 0;
      lastSuccessfulSyncIso = syncStartTimeIso;

      // Fast path: if incremental sync returned 0 changed rows, we're 100% in sync!
      if (useIncremental && rows.length === 0) {
        lastCloudSyncTime = new Date();
        notifyCloudSync({
          ok: true,
          isBackground: true,
          mappingsChangedFromCloud: false,
          sheetsChangedFromCloud: false,
          sheetsCount: getSavedSheets().length,
          queueCount: memoryQueue.length,
          syncedAt: lastCloudSyncTime
        });
        return {
          ok: true,
          sheetsCount: getSavedSheets().length,
          queueCount: memoryQueue.length,
          syncedAt: lastCloudSyncTime
        };
      }

      let cloudConfigRow = null;
      const cloudSheets = [];
      const cloudQueue = [];

      rows.forEach(r => {
        if (!r || !r.items_json) return;
        const data = typeof r.items_json === 'string' ? JSON.parse(r.items_json) : r.items_json;
        if (r.source === 'QC_PAYROLL_CONFIG' && r.batch_id === 'QC_PAYROLL_CONFIG_V1') {
          cloudConfigRow = data;
        } else if (r.source === 'QC_PAYROLL_SHEET' && data && data.id) {
          if (!data.imageDataUrl && memoryImageCache.has(data.id)) {
            data.imageDataUrl = memoryImageCache.get(data.id);
          }
          cloudSheets.push(data);
        } else if (r.source === 'QC_PAYROLL_QUEUE' && data && data.id) {
          cloudQueue.push(data);
        }
      });

      // 1. Sync Config & Mappings (Respecting timestamp so local edits are never overwritten by older cloud data)
      let mappingsChangedFromCloud = false;
      if (cloudConfigRow) {
        const localCfg = getConfig();
        const updates = {};
        if (cloudConfigRow.geminiApiKey && !localCfg.geminiApiKey) {
          updates.geminiApiKey = cloudConfigRow.geminiApiKey;
        } else if (cloudConfigRow.geminiApiKey && cloudConfigRow.geminiApiKey !== localCfg.geminiApiKey) {
          updates.geminiApiKey = cloudConfigRow.geminiApiKey;
        }
        if (cloudConfigRow.geminiModel && !RETIRED_GEMINI_MODELS.has(cloudConfigRow.geminiModel)) {
          updates.geminiModel = cloudConfigRow.geminiModel;
        }
        if (cloudConfigRow.approverPin && String(cloudConfigRow.approverPin).trim() !== String(localCfg.approverPin || '').trim()) {
          updates.approverPin = String(cloudConfigRow.approverPin).trim();
        }
        if (Object.keys(updates).length > 0) {
          saveConfig(updates, true);
        }

        const cloudMapTime = cloudConfigRow.mappingsUpdatedAt || cloudConfigRow.updatedAt || '';
        const localMapTime = getLocalMappingsUpdatedAt();
        const isEditingRecently = (Date.now() - lastLocalMappingEditMs) < 8000;

        if (!isEditingRecently) {
          if (cloudMapTime && (!localMapTime || cloudMapTime > localMapTime)) {
            if (Array.isArray(cloudConfigRow.skuMappings) && cloudConfigRow.skuMappings.length > 0) {
              const prevSkuJson = JSON.stringify(getSkuMappings());
              const nextSkuJson = JSON.stringify(cloudConfigRow.skuMappings);
              if (prevSkuJson !== nextSkuJson) {
                saveSkuMappings(cloudConfigRow.skuMappings, true);
                mappingsChangedFromCloud = true;
              }
            }
            if (Array.isArray(cloudConfigRow.workerMappings) && cloudConfigRow.workerMappings.length > 0) {
              const prevWJson = JSON.stringify(getWorkerMappings());
              const nextWJson = JSON.stringify(cloudConfigRow.workerMappings);
              if (prevWJson !== nextWJson) {
                saveWorkerMappings(cloudConfigRow.workerMappings, true);
                mappingsChangedFromCloud = true;
              }
            }
            setLocalMappingsUpdatedAt(cloudMapTime);
          } else if (localMapTime && (!cloudMapTime || localMapTime > cloudMapTime)) {
            pushConfigAndMappingsToCloud().catch(() => {});
          }
        }

        if (localCfg.geminiApiKey && !cloudConfigRow.geminiApiKey) {
          pushConfigAndMappingsToCloud().catch(() => {});
        }
      } else if (!useIncremental && explicitConfigChecked && !explicitConfigExists) {
        pushConfigAndMappingsToCloud().catch(() => {});
      }

      // 2. Merge Sheets (Respecting updatedAt & recent local edits so Tab 3 edits NEVER bounce back)
      const currentLocalSheets = getSavedSheets();
      const localSheetMap = new Map(currentLocalSheets.map(s => [s.id, s]));
      const mergedSheetMap = useIncremental
        ? new Map(currentLocalSheets.map(s => [s.id, s]))
        : new Map(cloudSheets.map(s => [s.id, s]));
      let sheetsChangedFromCloud = false;

      for (const cSheet of cloudSheets) {
        const id = cSheet.id;
        const loc = localSheetMap.get(id);
        if (!loc) {
          mergedSheetMap.set(id, cSheet);
          sheetsChangedFromCloud = true;
          continue;
        }
        const recentlyEditedLocally =
          pendingSheetPushTimers.has(id) ||
          activeSheetPushPromises.has(id) ||
          (Date.now() - (localSheetEditTimes.get(id) || 0)) < 15000;

        const locTime = loc.updatedAt || loc.createdAt || '';
        const cloudTime = cSheet.updatedAt || cSheet.createdAt || '';

        if (recentlyEditedLocally || (locTime && (!cloudTime || locTime >= cloudTime))) {
          if (!loc.imageDataUrl && cSheet.imageDataUrl) {
            loc.imageDataUrl = cSheet.imageDataUrl;
          }
          mergedSheetMap.set(id, loc);
        } else if (cloudTime > locTime) {
          if (!cSheet.imageDataUrl && loc.imageDataUrl) {
            cSheet.imageDataUrl = loc.imageDataUrl;
          }
          mergedSheetMap.set(id, cSheet);
          sheetsChangedFromCloud = true;
        }
      }

      // Keep any local non-demo sheets that aren't in cloud yet (only if no sheet for that Worker+Date exists in Cloud)
      if (!useIncremental) {
        const cloudWorkerDays = new Set();
        for (const cs of mergedSheetMap.values()) {
          const wd = getSheetWorkerDayKey(cs);
          if (wd) cloudWorkerDays.add(wd);
        }
        let pushedMissingCount = 0;
        for (const loc of currentLocalSheets) {
          const locWd = getSheetWorkerDayKey(loc);
          if (loc && loc.id && !mergedSheetMap.has(loc.id) && !loc.isDemo) {
            if (locWd && cloudWorkerDays.has(locWd)) {
              // A sheet for this worker + date already exists in Cloud; do NOT resurrect local duplicate
              continue;
            }
            mergedSheetMap.set(loc.id, loc);
            if (locWd) cloudWorkerDays.add(locWd);
            if (pushedMissingCount < 2) {
              pushedMissingCount++;
              pushSheetToCloud(loc).catch(() => {});
            }
          } else if (
            loc &&
            loc.id &&
            loc.imageDataUrl &&
            loc.imageDataUrl.startsWith('data:image') &&
            !uploadedImageIds.has(loc.id)
          ) {
            const mergedTarget = mergedSheetMap.get(loc.id);
            if (mergedTarget && !mergedTarget.imageDataUrl) {
              mergedTarget.imageDataUrl = loc.imageDataUrl;
            }
            if (mergedTarget && pushedMissingCount < 3) {
              pushedMissingCount++;
              pushSheetToCloud(mergedTarget).catch(() => {});
            }
          }
        }
      }

      const sortedMerged = Array.from(mergedSheetMap.values()).sort((a, b) => {
        const tA = a.createdAt || a.sheetDate || '';
        const tB = b.createdAt || b.sheetDate || '';
        return tB.localeCompare(tA);
      });
      const mergedSheets = deduplicateSheetsByWorkerAndDate(sortedMerged, !useIncremental);
      const currentWorkers = getWorkerMappings();
      const currentSkus = getSkuMappings();
      mergedSheets.forEach(ms => {
        if (reconcileSheetWithMappingsInPlace(ms, currentWorkers, currentSkus)) {
          ms.updatedAt = new Date().toISOString();
          sheetsChangedFromCloud = true;
          if (!useIncremental) {
            pushSheetToCloud(ms).catch(() => {});
          }
        }
      });
      saveSheets(mergedSheets);

      // 3. Merge Queue Items
      if (!useIncremental || cloudQueue.length > 0) {
        const cloudQueueMap = useIncremental
          ? new Map(memoryQueue.map(q => [q.id, q]))
          : new Map(cloudQueue.map(q => [q.id, q]));
        for (const cQ of cloudQueue) {
          if (cQ && cQ.id) cloudQueueMap.set(cQ.id, cQ);
        }
        for (const locQ of memoryQueue) {
          if (locQ && locQ.id && (!cloudQueueMap.has(locQ.id) || locQ.status === 'PROCESSING' || locQ.status === 'DONE')) {
            cloudQueueMap.set(locQ.id, locQ);
          }
        }
        memoryQueue = Array.from(cloudQueueMap.values()).sort((a, b) => {
          const tA = a.createdAt || '';
          const tB = b.createdAt || '';
          return tB.localeCompare(tA);
        });
      }

      lastCloudSyncTime = new Date();
      notifyCloudSync({
        ok: true,
        isBackground,
        mappingsChangedFromCloud,
        sheetsChangedFromCloud,
        sheetsCount: mergedSheets.length,
        queueCount: memoryQueue.length,
        syncedAt: lastCloudSyncTime
      });

      return {
        ok: true,
        sheetsCount: mergedSheets.length,
        queueCount: memoryQueue.length,
        syncedAt: lastCloudSyncTime
      };
    } catch (err) {
      consecutiveSyncFailures++;
      // Exponential backoff (25s -> 45s -> 90s) when Supabase Free Tier is busy so it recovers immediately
      const backoffMs = Math.min(90000, 20000 * Math.pow(1.6, consecutiveSyncFailures));
      nextAllowedSyncTimeMs = Date.now() + backoffMs;
      console.warn(`Cloud sync warning (backoff ${Math.round(backoffMs / 1000)}s):`, err);
      notifyCloudSync({
        ok: false,
        isBackground,
        consecutiveSyncFailures,
        lastSyncedAt: lastCloudSyncTime,
        error: err.message
      });
      return { ok: false, error: err.message };
    } finally {
      isSyncingFromCloud = false;
    }
  }

  // Generate 3 months (6 periods) of realistic demo data for testing Executive Charts
  function seedDemoMultiMonthData() {
    const existing = getSavedSheets().filter(s => !s.isDemo);
    const demoWorkers = [
      { code: 'cv1', name: 'นาย', dept: 'หุ้ม', raw: 'นาย' },
      { code: 'cv2', name: 'เอ', dept: 'หุ้ม', raw: 'Ae' },
      { code: 'cv3', name: 'บายมอญ', dept: 'หุ้ม', raw: 'Blai Morn' },
      { code: 'cv4', name: 'พู', dept: 'หุ้ม', raw: 'Phu' },
      { code: 'cv5', name: 'หลวย', dept: 'หุ้ม', raw: 'หลวย' },
      { code: 'sew1', name: 'อ่อน', dept: 'เย็บ', raw: 'อ่อน' },
      { code: 'sew2', name: 'เนยู', dept: 'เย็บ', raw: 'Neyu' },
      { code: 'sew3', name: 'บี', dept: 'เย็บ', raw: 'Bee' }
    ];
    const demoSkus = [
      { raw: '3 <> 11 (LN3)', sku: 'ln3', uph: 140, sew: 30 },
      { raw: '311 Lit (BS3)', sku: 'bs3', uph: 120, sew: 35 },
      { raw: 'แอลมินิมอล (MN)', sku: 'mn', uph: 170, sew: 50 },
      { raw: 'เบดปรับนอน (RC)', sku: 'rc', uph: 130, sew: 20 },
      { raw: '3 <> 2 lit (BS2)', sku: 'bs2', uph: 90, sew: 20 },
      { raw: 'st [] (CU)', sku: 'cu', uph: 20, sew: 4 }
    ];

    const datesToSeed = [
      // ส.ค. 69 (2026-08)
      { date: '2026-08-05', period: '2026-08-P1', mult: 1.0 },
      { date: '2026-08-12', period: '2026-08-P1', mult: 1.2 },
      { date: '2026-08-15', period: '2026-08-P1', mult: 1.4, late: false },
      { date: '2026-08-20', period: '2026-08-P2', mult: 1.1 },
      { date: '2026-08-28', period: '2026-08-P2', mult: 1.3 },
      // ก.ย. 69 (2026-09)
      { date: '2026-09-04', period: '2026-09-P1', mult: 1.1 },
      { date: '2026-09-11', period: '2026-09-P1', mult: 1.3 },
      { date: '2026-09-15', period: '2026-09-P2', mult: 1.2, late: true, note: 'เอาไปรวมยอด 16-30 ก.ย. 69 เนื่องจากส่งใบงานล่าช้า' },
      { date: '2026-09-22', period: '2026-09-P2', mult: 1.4 },
      { date: '2026-09-29', period: '2026-09-P2', mult: 1.5 },
      // ต.ค. 69 (2026-10)
      { date: '2026-10-05', period: '2026-10-P1', mult: 1.3 },
      { date: '2026-10-12', period: '2026-10-P1', mult: 1.5 },
      { date: '2026-10-15', period: '2026-10-P1', mult: 1.6 },
      { date: '2026-10-18', period: '2026-10-P2', mult: 1.4 },
      { date: '2026-10-21', period: '2026-10-P2', mult: 1.5 }
    ];

    const generated = [];
    let seq = 1;

    datesToSeed.forEach((dObj, dIdx) => {
      demoWorkers.forEach((w, wIdx) => {
        const items = [];
        let totalUnits = 0;
        let totalWage = 0;
        const itemCount = 3 + ((dIdx + wIdx) % 3);

        for (let i = 0; i < itemCount; i++) {
          const s = demoSkus[(dIdx + wIdx + i) % demoSkus.length];
          const qty = Math.max(1, Math.round((1 + ((i + wIdx) % 2)) * dObj.mult));
          const rate = w.dept === 'เย็บ' ? s.sew : s.uph;
          const lineTotal = qty * rate;
          totalUnits += qty;
          totalWage += lineTotal;
          items.push({
            rowNo: i + 1,
            rawModel: s.raw,
            matchedSku: s.sku,
            skuName: s.raw,
            isMatched: true,
            color: ['337-22', '337-29', 'Br', 'Mc', 'CV'][(i + dIdx) % 5],
            qty,
            channel: i % 2 === 0 ? 'Shopee' : 'TikTok',
            foamBy: '',
            stockReceiver: 'su 16.30',
            unitRate: rate,
            lineTotal
          });
        }

        generated.push({
          id: `SH-DEMO-${String(seq++).padStart(3, '0')}`,
          isDemo: true,
          createdAt: new Date().toISOString(),
          imageDataUrl: 'sample_jobsheet.jpg',
          rawWorkerName: w.raw,
          workerCode: w.code,
          workerName: w.name,
          workerDept: w.dept,
          isWorkerMatched: true,
          rawDate: dObj.date,
          sheetDate: dObj.date,
          specialNote: dObj.late && wIdx === 2 ? dObj.note : '',
          isLateCarryOver: Boolean(dObj.late && wIdx === 2),
          payrollPeriodKey: dObj.period,
          status: 'APPROVED',
          totalUnits,
          totalWage,
          items
        });
      });
    });

    const combined = [...existing, ...generated];
    saveSheets(combined);
    return generated.length;
  }

  function clearDemoSheets() {
    const demoIds = getSavedSheets().filter(s => s.isDemo).map(s => s.id);
    const realOnly = getSavedSheets().filter(s => !s.isDemo);
    saveSheets(realOnly);
    demoIds.forEach(id => {
      deleteSheetFromCloud(id).catch(() => {});
    });
    return realOnly.length;
  }

  function exportHistoryBackupJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      skuMappings: getSkuMappings(),
      workerMappings: getWorkerMappings(),
      sheets: getSavedSheets().map(s => ({ ...s, imageDataUrl: s.imageDataUrl && s.imageDataUrl.length > 500 ? '' : s.imageDataUrl }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `QueenCosy_Payroll_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importHistoryBackupJson(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          if (Array.isArray(data.skuMappings) && data.skuMappings.length > 0) {
            saveSkuMappings(data.skuMappings);
          }
          if (Array.isArray(data.workerMappings) && data.workerMappings.length > 0) {
            saveWorkerMappings(data.workerMappings);
          }
          if (Array.isArray(data.sheets)) {
            saveSheets(data.sheets);
            data.sheets.forEach(s => {
              if (!s.isDemo) pushSheetToCloud(s).catch(() => {});
            });
          }
          resolve({ sheetsCount: (data.sheets || []).length });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์สำรองข้อมูลได้'));
      reader.readAsText(file);
    });
  }

  initSupabase();

  // Auto-sync when tab gains focus or every 20 seconds (with incremental delta sync & backoff)
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => syncFromCloud(true));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') syncFromCloud(true);
    });
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncFromCloud(true);
      }
    }, 20000);
  }

  return {
    APP_VERSION,
    getConfig,
    saveConfig,
    getSkuMappings,
    saveSkuMappings,
    getWorkerMappings,
    saveWorkerMappings,
    setWorkerDepartment,
    resetMappingsToDefault,
    learnSkuAlias,
    learnWorkerAlias,
    normalizeSymbolText,
    matchSkuFromText,
    matchWorkerFromText,
    downloadMappingTemplateExcel,
    importMappingFromExcel,
    syncMasterDataFromCloud,
    calculatePayrollPeriod,
    getNextPayrollPeriodKey,
    getPeriodMetaFromKey,
    verifyGeminiApiKey,
    analyzeJobSheetWithGemini,
    createSampleBlaiMornSheet,
    getSavedSheets,
    saveSheets,
    hydrateSheetsFromIDB,
    upsertSheet,
    approveSheetsBatch,
    createSheetSnapshot,
    computeSheetAuditReport,
    deleteSheet,
    fetchSheetImage,
    getQueueItems,
    upsertQueueItem,
    deleteQueueItem,
    clearFinishedQueueItems,
    syncFromCloud,
    onCloudSync,
    getLastCloudSyncTime,
    seedDemoMultiMonthData,
    clearDemoSheets,
    exportHistoryBackupJson,
    importHistoryBackupJson
  };
})();

if (typeof window !== 'undefined') {
  window.PayrollDB = PayrollDB;
}
