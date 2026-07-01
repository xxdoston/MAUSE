import React, { useState, useEffect, useRef } from "react";
import { 
  Play, 
  RotateCcw, 
  ShoppingBag, 
  Award, 
  Settings, 
  Volume2, 
  VolumeX, 
  ChevronRight, 
  Sparkles, 
  X, 
  Check, 
  Home, 
  ArrowLeft,
  Lock,
  Battery as BatteryIcon,
  HelpCircle,
  Clock,
  BookOpen
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// --- CLIENT-SIDE SYNTHESIZED SOUND EFFECTS (WEB AUDIO API) ---
class SoundEffects {
  static ctx: AudioContext | null = null;
  static isMuted: boolean = false;

  static init() {
    if (this.isMuted) return;
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  static toggleMute() {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  static playCoin() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, this.ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, this.ctx.currentTime + 0.08); // A5
    
    gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.25);
  }

  static playBattery() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    
    osc.type = "triangle";
    osc.frequency.setValueAtTime(261.63, this.ctx.currentTime); // C4
    osc.frequency.exponentialRampToValueAtTime(523.25, this.ctx.currentTime + 0.2); // C5
    
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.2);
  }

  static playCorrect() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const now = this.ctx.currentTime;
    const playTone = (freq: number, start: number, duration: number) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.005, start + duration);
      osc.start(start);
      osc.stop(start + duration);
    };
    
    playTone(523.25, now, 0.1);     // C5
    playTone(659.25, now + 0.1, 0.1); // E5
    playTone(783.99, now + 0.2, 0.1); // G5
    playTone(1046.50, now + 0.3, 0.2); // C6
  }

  static playIncorrect() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(200, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(120, this.ctx.currentTime + 0.3);
    
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  static playDizzy() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    
    osc.type = "sine";
    osc.frequency.setValueAtTime(350, this.ctx.currentTime);
    for (let i = 0; i < 8; i++) {
      osc.frequency.setValueAtTime(350 + (i % 2 === 0 ? 40 : -40), this.ctx.currentTime + i * 0.05);
    }
    
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }

  static playClick() {
    this.init(); if (!this.ctx || this.isMuted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain); gain.connect(this.ctx.destination);
    
    osc.type = "sine";
    osc.frequency.setValueAtTime(1000, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(500, this.ctx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
    
    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }
}

// --- TYPES & INTERFACES ---
interface LevelData {
  id: number;
  name: string;
  theme: "kids_room" | "kitchen" | "living_room" | "garden" | "secret_lab";
  description: string;
  gridSize: number; // e.g. 15 for 15x15
  themeColors: {
    bg: string;
    floor: string;
    wall: string;
  };
  obstacles: { x: number; y: number; type: "block" | "plant" | "toy" | "wall" | "furniture" }[];
  coins: { x: number; y: number; collected: boolean }[];
  batteries: { x: number; y: number; collected: boolean }[];
  cheese: { x: number; y: number };
}

interface ShopItem {
  id: string;
  name: string;
  type: "accessory" | "light_color";
  value: string; // "bowtie", "glasses", "crown", or hex/rgb color
  price: number;
  unlocked: boolean;
  image?: string;
}

// --- STATIC GAME DATA ---
const STAGES: LevelData[] = [
  {
    id: 1,
    name: "Bolalar Xonasi 🧸",
    theme: "kids_room",
    description: "Sichqonchaga pishloqni topishga yordam bering! Yo'lda batareya yig'ishni unutmang.",
    gridSize: 15,
    themeColors: {
      bg: "bg-amber-50",
      floor: "#FDF6EC", // soft warm sand
      wall: "#D7CCC8"
    },
    obstacles: [
      { x: 3, y: 3, type: "block" },
      { x: 3, y: 4, type: "block" },
      { x: 7, y: 7, type: "toy" },
      { x: 11, y: 10, type: "block" },
      { x: 10, y: 10, type: "block" },
      { x: 5, y: 11, type: "plant" }
    ],
    coins: [
      { x: 2, y: 2, collected: false },
      { x: 5, y: 3, collected: false },
      { x: 9, y: 5, collected: false },
      { x: 12, y: 2, collected: false },
      { x: 12, y: 8, collected: false },
      { x: 7, y: 12, collected: false },
      { x: 2, y: 10, collected: false }
    ],
    batteries: [
      { x: 8, y: 2, collected: false },
      { x: 3, y: 9, collected: false }
    ],
    cheese: { x: 13, y: 12 }
  },
  {
    id: 2,
    name: "Shirin Oshxona 🧀",
    theme: "kitchen",
    description: "Oshxonada pishloq hidi kelyapti! Oshxona stoli oyoqlari atrofidan aylanib o'ting.",
    gridSize: 15,
    themeColors: {
      bg: "bg-rose-50",
      floor: "#FFF3E0", // checkered soft peach
      wall: "#FFE0B2"
    },
    obstacles: [
      { x: 4, y: 3, type: "furniture" },
      { x: 5, y: 3, type: "furniture" },
      { x: 6, y: 3, type: "furniture" },
      { x: 4, y: 4, type: "furniture" },
      { x: 5, y: 4, type: "furniture" },
      { x: 6, y: 4, type: "furniture" },
      { x: 10, y: 10, type: "furniture" },
      { x: 11, y: 10, type: "furniture" },
      { x: 2, y: 9, type: "plant" },
      { x: 12, y: 3, type: "toy" }
    ],
    coins: [
      { x: 2, y: 2, collected: false },
      { x: 8, y: 2, collected: false },
      { x: 13, y: 2, collected: false },
      { x: 2, y: 6, collected: false },
      { x: 8, y: 6, collected: false },
      { x: 13, y: 6, collected: false },
      { x: 5, y: 8, collected: false },
      { x: 11, y: 12, collected: false }
    ],
    batteries: [
      { x: 13, y: 5, collected: false },
      { x: 2, y: 12, collected: false }
    ],
    cheese: { x: 8, y: 12 }
  },
  {
    id: 3,
    name: "Shinam Mehmonxona 🛋️",
    theme: "living_room",
    description: "Mehmonxona juda katta! Bu yerda batareyalar kam, quvvatni tejab harakat qiling.",
    gridSize: 15,
    themeColors: {
      bg: "bg-blue-50",
      floor: "#E1F5FE", // soft sky blue carpet
      wall: "#B3E5FC"
    },
    obstacles: [
      { x: 2, y: 4, type: "furniture" },
      { x: 3, y: 4, type: "furniture" },
      { x: 4, y: 4, type: "furniture" },
      { x: 5, y: 4, type: "furniture" },
      { x: 6, y: 4, type: "furniture" },
      { x: 10, y: 5, type: "furniture" },
      { x: 10, y: 6, type: "furniture" },
      { x: 10, y: 7, type: "furniture" },
      { x: 10, y: 8, type: "furniture" },
      { x: 4, y: 10, type: "plant" },
      { x: 12, y: 11, type: "plant" }
    ],
    coins: [
      { x: 1, y: 3, collected: false },
      { x: 8, y: 2, collected: false },
      { x: 13, y: 2, collected: false },
      { x: 13, y: 9, collected: false },
      { x: 1, y: 13, collected: false },
      { x: 5, y: 13, collected: false },
      { x: 8, y: 13, collected: false },
      { x: 7, y: 7, collected: false },
      { x: 5, y: 7, collected: false }
    ],
    batteries: [
      { x: 8, y: 4, collected: false },
      { x: 1, y: 8, collected: false },
      { x: 13, y: 13, collected: false }
    ],
    cheese: { x: 7, y: 10 }
  },
  {
    id: 4,
    name: "Yashil Bog'cha 🌸",
    theme: "garden",
    description: "Maysazor va chiroyli gullar orasidan pishloq qidiramiz! Gul tuvaklaridan ehtiyot bo'ling.",
    gridSize: 15,
    themeColors: {
      bg: "bg-green-50",
      floor: "#E8F5E9", // soft pastel grass green
      wall: "#C8E6C9"
    },
    obstacles: [
      { x: 2, y: 2, type: "plant" },
      { x: 3, y: 2, type: "plant" },
      { x: 7, y: 4, type: "plant" },
      { x: 7, y: 5, type: "plant" },
      { x: 12, y: 6, type: "plant" },
      { x: 12, y: 7, type: "plant" },
      { x: 4, y: 9, type: "block" },
      { x: 5, y: 9, type: "block" },
      { x: 9, y: 11, type: "plant" },
      { x: 10, y: 11, type: "plant" }
    ],
    coins: [
      { x: 1, y: 5, collected: false },
      { x: 5, y: 1, collected: false },
      { x: 10, y: 1, collected: false },
      { x: 14, y: 3, collected: false },
      { x: 14, y: 10, collected: false },
      { x: 2, y: 12, collected: false },
      { x: 6, y: 12, collected: false },
      { x: 9, y: 7, collected: false },
      { x: 11, y: 14, collected: false }
    ],
    batteries: [
      { x: 10, y: 4, collected: false },
      { x: 2, y: 7, collected: false },
      { x: 13, y: 12, collected: false }
    ],
    cheese: { x: 13, y: 1 }
  },
  {
    id: 5,
    name: "Maxfiy Laboratoriya 🧪",
    theme: "secret_lab",
    description: "Mause yaratilgan joy! Yuqori texnologiyali laboratoriya xonalari va burchaklari.",
    gridSize: 15,
    themeColors: {
      bg: "bg-slate-100",
      floor: "#ECEFF1", // cyber gray steel floor
      wall: "#CFD8DC"
    },
    obstacles: [
      { x: 2, y: 2, type: "wall" },
      { x: 2, y: 3, type: "wall" },
      { x: 2, y: 4, type: "wall" },
      { x: 2, y: 5, type: "wall" },
      { x: 6, y: 6, type: "furniture" },
      { x: 7, y: 6, type: "furniture" },
      { x: 8, y: 6, type: "furniture" },
      { x: 12, y: 10, type: "wall" },
      { x: 12, y: 11, type: "wall" },
      { x: 12, y: 12, type: "wall" },
      { x: 12, y: 13, type: "wall" },
      { x: 5, y: 12, type: "furniture" }
    ],
    coins: [
      { x: 1, y: 12, collected: false },
      { x: 4, y: 2, collected: false },
      { x: 10, y: 2, collected: false },
      { x: 13, y: 4, collected: false },
      { x: 10, y: 9, collected: false },
      { x: 8, y: 11, collected: false },
      { x: 1, y: 7, collected: false },
      { x: 13, y: 14, collected: false }
    ],
    batteries: [
      { x: 1, y: 1, collected: false },
      { x: 13, y: 1, collected: false },
      { x: 1, y: 14, collected: false },
      { x: 13, y: 8, collected: false }
    ],
    cheese: { x: 7, y: 14 }
  }
];

export default function App() {
  // --- STATE ---
  const [screen, setScreen] = useState<"menu" | "level_select" | "game" | "shop" | "about">("menu");
  
  // Game states
  const [currentLevelId, setCurrentLevelId] = useState<number>(1);
  const [levelData, setLevelData] = useState<LevelData>(JSON.parse(JSON.stringify(STAGES[0])));
  const [score, setScore] = useState<number>(0);
  const [coinsCollectedThisRun, setCoinsCollectedThisRun] = useState<number>(0);
  const [totalCoins, setTotalCoins] = useState<number>(() => {
    return Number(localStorage.getItem("mause_coins") || "10"); // start with 10 coins
  });
  const [highestLevelUnlocked, setHighestLevelUnlocked] = useState<number>(() => {
    return Number(localStorage.getItem("mause_unlocked_level") || "1");
  });

  // Sound and speed settings
  const [isMuted, setIsMuted] = useState<boolean>(SoundEffects.isMuted);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("easy");
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);

  // Shop & Customizations
  const [shopItems, setShopItems] = useState<ShopItem[]>(() => {
    const saved = localStorage.getItem("mause_shop_items");
    if (saved) {
      return JSON.parse(saved);
    }
    return [
      { id: "accessory_none", name: "Hech narsa", type: "accessory", value: "none", price: 0, unlocked: true },
      { id: "accessory_bowtie", name: "Qizil Kapalak-bo'yinbog' 🎀", type: "accessory", value: "bowtie", price: 15, unlocked: false },
      { id: "accessory_glasses", name: "Detektiv Ko'zoynak 🕶️", type: "accessory", value: "glasses", price: 25, unlocked: false },
      { id: "accessory_crown", name: "Qirol Toji 👑", type: "accessory", value: "crown", price: 50, unlocked: false },
      
      { id: "light_green", name: "Zumrad Yashil 💚", type: "light_color", value: "#10B981", price: 0, unlocked: true },
      { id: "light_blue", name: "Neon Ko'k 💙", type: "light_color", value: "#3B82F6", price: 20, unlocked: false },
      { id: "light_pink", name: "Yoqimli Pushti 💖", type: "light_color", value: "#EC4899", price: 30, unlocked: false },
      { id: "light_rainbow", name: "Kamalak Jilosi 🌈", type: "light_color", value: "rainbow", price: 60, unlocked: false }
    ];
  });

  const [activeAccessory, setActiveAccessory] = useState<string>(() => {
    return localStorage.getItem("mause_active_accessory") || "none";
  });
  const [activeLightColor, setActiveLightColor] = useState<string>(() => {
    return localStorage.getItem("mause_active_light") || "#10B981";
  });

  // Gameplay Dynamic States
  const [mousePos, setMousePos] = useState({ x: 40, y: 40 });
  const [mouseAngle, setMouseAngle] = useState(0);
  const [chipPower, setChipPower] = useState(100); // 0 to 100
  const [isDizzy, setIsDizzy] = useState(false);
  const [isGameActive, setIsGameActive] = useState(false);
  const [gameState, setGameState] = useState<"playing" | "math_quiz" | "victory" | "lost">("playing");

  // Math Quiz States
  const [mathQuestion, setMathQuestion] = useState<{
    qText: string;
    choices: number[];
    answer: number;
    visualAidsNum1: number;
    visualAidsNum2: number;
    operator: string;
  }>({ qText: "", choices: [], answer: 0, visualAidsNum1: 0, visualAidsNum2: 0, operator: "+" });
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [mathFeedback, setMathFeedback] = useState<"correct" | "incorrect" | null>(null);

  // References
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestRef = useRef<number | null>(null);
  const [canvasMounted, setCanvasMounted] = useState(false);
  const targetPosRef = useRef({ x: 40, y: 40 });

  // --- LOCALSTORAGE PERSISTENCE SYNC ---
  useEffect(() => {
    localStorage.setItem("mause_coins", totalCoins.toString());
  }, [totalCoins]);

  useEffect(() => {
    localStorage.setItem("mause_unlocked_level", highestLevelUnlocked.toString());
  }, [highestLevelUnlocked]);

  useEffect(() => {
    localStorage.setItem("mause_shop_items", JSON.stringify(shopItems));
  }, [shopItems]);

  useEffect(() => {
    localStorage.setItem("mause_active_accessory", activeAccessory);
  }, [activeAccessory]);

  useEffect(() => {
    localStorage.setItem("mause_active_light", activeLightColor);
  }, [activeLightColor]);

  // --- AUDIO MUTING TOGGLE ---
  const handleMuteToggle = () => {
    const muted = SoundEffects.toggleMute();
    setIsMuted(muted);
  };

  const handlePlayClickSound = () => {
    SoundEffects.playClick();
  };

  // --- INIT LEVEL ---
  const handleSelectLevel = (levelId: number) => {
    SoundEffects.playClick();
    const orig = STAGES.find(s => s.id === levelId) || STAGES[0];
    const cloned: LevelData = JSON.parse(JSON.stringify(orig));
    
    setLevelData(cloned);
    setCurrentLevelId(levelId);
    
    // Spawn mouse at safe grid point (usually 1, 1)
    setMousePos({ x: 60, y: 60 });
    targetPosRef.current = { x: 60, y: 60 };
    setMouseAngle(0);
    setChipPower(100);
    setIsDizzy(false);
    setCoinsCollectedThisRun(0);
    setGameState("playing");
    setScreen("game");
    setIsGameActive(true);
  };

  // --- GENERATE MATH PUZZLE ---
  const generateMathQuiz = () => {
    let num1 = 0;
    let num2 = 0;
    let op = "+";
    let text = "";
    let ans = 0;

    if (difficulty === "easy") {
      num1 = Math.floor(Math.random() * 6) + 1; // 1 to 6
      num2 = Math.floor(Math.random() * 4) + 1; // 1 to 4
      const isMinus = Math.random() > 0.5 && num1 > num2;
      
      if (isMinus) {
        op = "-";
        ans = num1 - num2;
        text = `${num1} - ${num2} = ?`;
      } else {
        op = "+";
        ans = num1 + num2;
        text = `${num1} + ${num2} = ?`;
      }
    } else if (difficulty === "medium") {
      num1 = Math.floor(Math.random() * 12) + 2;
      num2 = Math.floor(Math.random() * 8) + 2;
      const isMult = Math.random() > 0.6;

      if (isMult) {
        num1 = Math.floor(Math.random() * 5) + 2; // 2 to 6
        num2 = Math.floor(Math.random() * 4) + 2; // 2 to 5
        op = "x";
        ans = num1 * num2;
        text = `${num1} x ${num2} = ?`;
      } else {
        const isMinus = Math.random() > 0.5 && num1 > num2;
        if (isMinus) {
          op = "-";
          ans = num1 - num2;
          text = `${num1} - ${num2} = ?`;
        } else {
          op = "+";
          ans = num1 + num2;
          text = `${num1} + ${num2} = ?`;
        }
      }
    } else {
      // Hard: multiplication, patterns or division
      const isPattern = Math.random() > 0.6;
      if (isPattern) {
        const start = Math.floor(Math.random() * 5) + 1;
        const diffValue = Math.floor(Math.random() * 4) + 2;
        // e.g. start, start+diff, start+diff*2, ?
        num1 = start + diffValue * 2; // representation
        num2 = diffValue;
        op = "pattern";
        ans = start + diffValue * 3;
        text = `${start}, ${start + diffValue}, ${start + diffValue * 2}, [ ? ]`;
      } else {
        // Simple division or double multiplication
        num1 = Math.floor(Math.random() * 6) + 3; // 3 to 8
        num2 = Math.floor(Math.random() * 3) + 2; // 2 to 4
        const product = num1 * num2;
        op = "÷";
        ans = num1;
        text = `${product} ÷ ${num2} = ?`;
        // for illustration
        num1 = product; 
      }
    }

    // Generate choices
    const choicesSet = new Set<number>();
    choicesSet.add(ans);
    while (choicesSet.size < 4) {
      const offset = (Math.floor(Math.random() * 5) + 1) * (Math.random() > 0.5 ? 1 : -1);
      const fake = ans + offset;
      if (fake >= 0 && fake !== ans) {
        choicesSet.add(fake);
      }
    }
    const choices = Array.from(choicesSet).sort((a, b) => a - b);

    setMathQuestion({
      qText: text,
      choices,
      answer: ans,
      visualAidsNum1: num1,
      visualAidsNum2: num2,
      operator: op
    });
    setSelectedAnswer(null);
    setMathFeedback(null);
  };

  // --- SUBMIT MATH ANSWER ---
  const handleAnswerClick = (val: number) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(val);

    if (val === mathQuestion.answer) {
      setMathFeedback("correct");
      SoundEffects.playCorrect();
      // Level completely finished! Award coins
      const earnedCoins = coinsCollectedThisRun + (difficulty === "easy" ? 10 : difficulty === "medium" ? 20 : 30);
      setTimeout(() => {
        setTotalCoins(prev => prev + earnedCoins);
        // Unlock next stage
        if (currentLevelId === highestLevelUnlocked && currentLevelId < STAGES.length) {
          setHighestLevelUnlocked(prev => prev + 1);
        }
        setGameState("victory");
      }, 1500);
    } else {
      setMathFeedback("incorrect");
      SoundEffects.playIncorrect();
      setTimeout(() => {
        // Regenerate or let them try again
        setSelectedAnswer(null);
        setMathFeedback(null);
      }, 1500);
    }
  };

  // --- COLLISION HELPER ---
  const checkCircleRectCollision = (cx: number, cy: number, radius: number, rx: number, ry: number, rw: number, rh: number) => {
    // Find closest point on rectangle to circle
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));

    // Calculate distance between circle center and closest point
    const distanceX = cx - closestX;
    const distanceY = cy - closestY;
    const distanceSquared = (distanceX * distanceX) + (distanceY * distanceY);

    return distanceSquared < (radius * radius);
  };

  // --- CANVAS GAME LOOP & RENDERING ---
  useEffect(() => {
    if (!canvasRef.current || screen !== "game" || !isGameActive || gameState !== "playing") {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let localMousePos = { ...mousePos };
    let localChipPower = chipPower;
    let localIsDizzy = isDizzy;

    // Grid size parameters
    const tileCount = levelData.gridSize;
    const tileSize = canvas.width / tileCount;

    // Mouse stats
    const mouseRadius = tileSize * 0.45;
    const mouseSpeed = 2.8;

    const gameLoop = () => {
      if (gameState !== "playing" || !isGameActive) return;

      // 1. UPDATE MOUSE POSITION (Scarry follow cursor)
      if (!localIsDizzy && localChipPower > 0) {
        const tx = targetPosRef.current.x;
        const ty = targetPosRef.current.y;
        
        const dx = tx - localMousePos.x;
        const dy = ty - localMousePos.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 5) {
          // Calculate desired angle and rotate smoothly
          const targetAngle = Math.atan2(dy, dx);
          setMouseAngle(targetAngle);

          // Move step
          const moveX = (dx / dist) * mouseSpeed;
          const moveY = (dy / dist) * mouseSpeed;

          // Attempt new position with potential sliding collision
          let nextX = localMousePos.x + moveX;
          let nextY = localMousePos.y + moveY;

          // Resolve collisions with boundary walls
          if (nextX < mouseRadius) nextX = mouseRadius;
          if (nextX > canvas.width - mouseRadius) nextX = canvas.width - mouseRadius;
          if (nextY < mouseRadius) nextY = mouseRadius;
          if (nextY > canvas.height - mouseRadius) nextY = canvas.height - mouseRadius;

          // Check collisions with obstacles
          let collidesX = false;
          let collidesY = false;

          for (const obs of levelData.obstacles) {
            const rx = obs.x * tileSize;
            const ry = obs.y * tileSize;
            
            // Check X collision
            if (checkCircleRectCollision(nextX, localMousePos.y, mouseRadius, rx, ry, tileSize, tileSize)) {
              collidesX = true;
            }
            // Check Y collision
            if (checkCircleRectCollision(localMousePos.x, nextY, mouseRadius, rx, ry, tileSize, tileSize)) {
              collidesY = true;
            }
          }

          if (!collidesX) localMousePos.x = nextX;
          if (!collidesY) localMousePos.y = nextY;

          setMousePos({ x: localMousePos.x, y: localMousePos.y });

          // Slowly deplete power based on movement
          localChipPower -= 0.05;
          if (localChipPower <= 0) {
            localChipPower = 0;
            localIsDizzy = true;
            setIsDizzy(true);
            SoundEffects.playDizzy();
          }
          setChipPower(Math.max(0, Math.floor(localChipPower)));
        }
      }

      // 2. CHECK ITEMS COLLECTION
      // Coins
      levelData.coins.forEach((coin, idx) => {
        if (coin.collected) return;
        const cx = (coin.x + 0.5) * tileSize;
        const cy = (coin.y + 0.5) * tileSize;
        const dx = localMousePos.x - cx;
        const dy = localMousePos.y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < mouseRadius + tileSize * 0.3) {
          levelData.coins[idx].collected = true;
          setCoinsCollectedThisRun(prev => prev + 1);
          setScore(prev => prev + 10);
          SoundEffects.playCoin();
        }
      });

      // Batteries
      levelData.batteries.forEach((bat, idx) => {
        if (bat.collected) return;
        const bx = (bat.x + 0.5) * tileSize;
        const by = (bat.y + 0.5) * tileSize;
        const dx = localMousePos.x - bx;
        const dy = localMousePos.y - by;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < mouseRadius + tileSize * 0.3) {
          levelData.batteries[idx].collected = true;
          localChipPower = Math.min(100, localChipPower + 40);
          setChipPower(Math.floor(localChipPower));
          
          if (localIsDizzy && localChipPower > 10) {
            localIsDizzy = false;
            setIsDizzy(false);
          }
          SoundEffects.playBattery();
        }
      });

      // Cheese (Goal!)
      const cheeseX = (levelData.cheese.x + 0.5) * tileSize;
      const cheeseY = (levelData.cheese.y + 0.5) * tileSize;
      const cheeseDx = localMousePos.x - cheeseX;
      const cheeseDy = localMousePos.y - cheeseY;
      const cheeseDist = Math.sqrt(cheeseDx * cheeseDx + cheeseDy * cheeseDy);

      if (cheeseDist < mouseRadius + tileSize * 0.4) {
        // Start Math Quiz!
        setIsGameActive(false);
        generateMathQuiz();
        setGameState("math_quiz");
        return;
      }

      // --- RENDERING ---
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // A. DRAW FLOOR
      ctx.fillStyle = levelData.themeColors.floor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid Lines (for structure)
      ctx.strokeStyle = "rgba(0, 0, 0, 0.04)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= tileCount; i++) {
        ctx.beginPath();
        ctx.moveTo(i * tileSize, 0);
        ctx.lineTo(i * tileSize, canvas.height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, i * tileSize);
        ctx.lineTo(canvas.width, i * tileSize);
        ctx.stroke();
      }

      // Special grid patterns depending on level
      if (levelData.theme === "kitchen") {
        // Red-white checkered tiles border
        ctx.fillStyle = "rgba(239, 68, 68, 0.04)";
        for (let x = 0; x < tileCount; x++) {
          for (let y = 0; y < tileCount; y++) {
            if ((x + y) % 2 === 0) {
              ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
            }
          }
        }
      } else if (levelData.theme === "garden") {
        // Small flowers drawn randomly on the ground
        ctx.fillStyle = "rgba(236, 72, 153, 0.15)";
        for (let i = 0; i < 15; i++) {
          const fx = (i * 7.5) % tileCount;
          const fy = (i * 11.2) % tileCount;
          ctx.beginPath();
          ctx.arc((fx + 0.5) * tileSize, (fy + 0.5) * tileSize, tileSize * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // B. DRAW ITEMS & OBSTACLES
      // 1. Coins (Stars)
      levelData.coins.forEach(coin => {
        if (coin.collected) return;
        const cx = (coin.x + 0.5) * tileSize;
        const cy = (coin.y + 0.5) * tileSize;
        
        // Spinning/Floating animation using timestamp
        const floatOffset = Math.sin(Date.now() / 150) * 3;
        
        ctx.save();
        ctx.translate(cx, cy + floatOffset);
        
        // Shiny star shape
        ctx.fillStyle = "#F59E0B"; // Gold
        ctx.strokeStyle = "#D97706";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const p = 5;
        const rOuter = tileSize * 0.25;
        const rInner = tileSize * 0.12;
        for (let i = 0; i < p * 2; i++) {
          const r = i % 2 === 0 ? rOuter : rInner;
          const theta = (Math.PI * i) / p;
          ctx.lineTo(Math.cos(theta) * r, Math.sin(theta) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // Inner highlights
        ctx.fillStyle = "#FEF3C7";
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      });

      // 2. Batteries
      levelData.batteries.forEach(bat => {
        if (bat.collected) return;
        const bx = (bat.x + 0.5) * tileSize;
        const by = (bat.y + 0.5) * tileSize;

        ctx.save();
        ctx.translate(bx, by);

        // Cylinder Battery shape
        ctx.fillStyle = "#3B82F6"; // Blue casing
        ctx.beginPath();
        ctx.roundRect(-tileSize * 0.2, -tileSize * 0.35, tileSize * 0.4, tileSize * 0.65, 4);
        ctx.fill();

        // Battery Cap
        ctx.fillStyle = "#94A3B8";
        ctx.fillRect(-tileSize * 0.1, -tileSize * 0.42, tileSize * 0.2, tileSize * 0.08);

        // Green Charge indicator
        ctx.fillStyle = "#10B981";
        ctx.fillRect(-tileSize * 0.14, -tileSize * 0.1, tileSize * 0.28, tileSize * 0.35);

        // Sparkle icon
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -tileSize * 0.25);
        ctx.lineTo(0, -tileSize * 0.15);
        ctx.moveTo(-tileSize * 0.05, -tileSize * 0.2);
        ctx.lineTo(tileSize * 0.05, -tileSize * 0.2);
        ctx.stroke();

        ctx.restore();
      });

      // 3. Cheese 🧀
      const chX = (levelData.cheese.x + 0.5) * tileSize;
      const chY = (levelData.cheese.y + 0.5) * tileSize;
      ctx.save();
      ctx.translate(chX, chY);
      
      const bounce = Math.sin(Date.now() / 200) * 4;
      ctx.translate(0, bounce);

      // Cheese Triangle
      ctx.fillStyle = "#FBBF24"; // Bright cheese yellow
      ctx.strokeStyle = "#D97706";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-tileSize * 0.4, tileSize * 0.3);
      ctx.lineTo(tileSize * 0.4, tileSize * 0.3);
      ctx.lineTo(0, -tileSize * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cheese holes
      ctx.fillStyle = "#D97706";
      ctx.beginPath();
      ctx.arc(-tileSize * 0.1, tileSize * 0.1, tileSize * 0.06, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.15, tileSize * 0.15, tileSize * 0.08, 0, Math.PI * 2);
      ctx.arc(-tileSize * 0.05, -tileSize * 0.1, tileSize * 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 4. Obstacles
      levelData.obstacles.forEach(obs => {
        const ox = obs.x * tileSize;
        const oy = obs.y * tileSize;

        ctx.save();
        if (obs.type === "block") {
          // Colorful toy alphabet block
          ctx.fillStyle = (obs.x + obs.y) % 2 === 0 ? "#F87171" : "#60A5FA";
          ctx.strokeStyle = "rgba(0,0,0,0.15)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(ox + 4, oy + 4, tileSize - 8, tileSize - 8, 8);
          ctx.fill();
          ctx.stroke();

          // Letter A or B inside
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `bold ${tileSize * 0.4}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText((obs.x + obs.y) % 2 === 0 ? "A" : "B", ox + tileSize / 2, oy + tileSize / 2);

        } else if (obs.type === "plant") {
          // Flower pot
          // Terracotta Pot
          ctx.fillStyle = "#CA8A04";
          ctx.beginPath();
          ctx.moveTo(ox + tileSize * 0.25, oy + tileSize * 0.85);
          ctx.lineTo(ox + tileSize * 0.75, oy + tileSize * 0.85);
          ctx.lineTo(ox + tileSize * 0.8, oy + tileSize * 0.5);
          ctx.lineTo(ox + tileSize * 0.2, oy + tileSize * 0.5);
          ctx.closePath();
          ctx.fill();

          // Green leaves
          ctx.fillStyle = "#16A34A";
          ctx.beginPath();
          ctx.ellipse(ox + tileSize * 0.35, oy + tileSize * 0.4, tileSize * 0.2, tileSize * 0.1, -0.3, 0, Math.PI * 2);
          ctx.ellipse(ox + tileSize * 0.65, oy + tileSize * 0.4, tileSize * 0.2, tileSize * 0.1, 0.3, 0, Math.PI * 2);
          ctx.ellipse(ox + tileSize * 0.5, oy + tileSize * 0.3, tileSize * 0.15, tileSize * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Pink Flower on top
          ctx.fillStyle = "#EC4899";
          ctx.beginPath();
          ctx.arc(ox + tileSize * 0.5, oy + tileSize * 0.2, tileSize * 0.08, 0, Math.PI * 2);
          ctx.arc(ox + tileSize * 0.42, oy + tileSize * 0.25, tileSize * 0.08, 0, Math.PI * 2);
          ctx.arc(ox + tileSize * 0.58, oy + tileSize * 0.25, tileSize * 0.08, 0, Math.PI * 2);
          ctx.arc(ox + tileSize * 0.5, oy + tileSize * 0.28, tileSize * 0.08, 0, Math.PI * 2);
          ctx.fill();

          // Yellow center
          ctx.fillStyle = "#FBBF24";
          ctx.beginPath();
          ctx.arc(ox + tileSize * 0.5, oy + tileSize * 0.24, tileSize * 0.05, 0, Math.PI * 2);
          ctx.fill();

        } else if (obs.type === "toy") {
          // Toy beach ball
          const cx = ox + tileSize / 2;
          const cy = oy + tileSize / 2;
          const r = tileSize * 0.4;

          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = "#60A5FA";
          ctx.fill();

          // Draw colorful stripes
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.clip();

          ctx.fillStyle = "#F87171";
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, -Math.PI / 4, Math.PI / 4);
          ctx.fill();

          ctx.fillStyle = "#FBBF24";
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 1.25);
          ctx.fill();

          ctx.restore();
          
          ctx.strokeStyle = "rgba(0,0,0,0.1)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

        } else if (obs.type === "wall") {
          // Technological wall or metal block
          ctx.fillStyle = "#78909C";
          ctx.strokeStyle = "#455A64";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(ox + 2, oy + 2, tileSize - 4, tileSize - 4, 6);
          ctx.fill();
          ctx.stroke();

          // Tech bolt indicators
          ctx.fillStyle = "#B0BEC5";
          ctx.fillRect(ox + 6, oy + 6, 4, 4);
          ctx.fillRect(ox + tileSize - 10, oy + 6, 4, 4);
          ctx.fillRect(ox + 6, oy + tileSize - 10, 4, 4);
          ctx.fillRect(ox + tileSize - 10, oy + tileSize - 10, 4, 4);

        } else if (obs.type === "furniture") {
          // Chair/Sofa leg or block
          ctx.fillStyle = "#8D6E63";
          ctx.strokeStyle = "#5D4037";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(ox + 4, oy + 4, tileSize - 8, tileSize - 8, 4);
          ctx.fill();
          ctx.stroke();
          
          // Fabric weave texture
          ctx.fillStyle = "rgba(255,255,255,0.15)";
          ctx.fillRect(ox + 6, oy + 6, tileSize - 12, 4);
          ctx.fillRect(ox + 6, oy + tileSize - 10, tileSize - 12, 4);
        }
        ctx.restore();
      });

      // C. FOG OF WAR EFFECT (Pristine soft radial light bulb hole!)
      // Save canvas state
      ctx.save();
      
      // Create a full-screen semi-transparent overlay
      // For children, we don't want pitch black so they don't get scared!
      // We use a beautiful dark twilight blue with 82% opacity
      ctx.fillStyle = "rgba(16, 20, 36, 0.82)";
      
      // We will draw the fog mask using destination-out
      // To do this, we draw a full black overlay on a helper/temporary canvas or directly on screen
      // Direct approach:
      // 1. Draw dark blue over the whole screen
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // 2. Compute dynamic light radius based on battery power
      // 100% power = 130px radius. 0% power = 30px radius (flickering!)
      const flicker = localIsDizzy ? (Math.sin(Date.now() / 50) * 6) : (Math.sin(Date.now() / 150) * 3);
      const baseRadius = tileSize * (1.2 + (localChipPower / 100) * 2.2);
      const lightRadius = Math.max(tileSize * 1.0, baseRadius + flicker);

      // 3. Subtract light centered at the mouse
      ctx.globalCompositeOperation = "destination-out";
      
      const lightGrad = ctx.createRadialGradient(
        localMousePos.x, localMousePos.y, 0,
        localMousePos.x, localMousePos.y, lightRadius
      );
      lightGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
      lightGrad.addColorStop(0.4, "rgba(0, 0, 0, 0.85)");
      lightGrad.addColorStop(0.7, "rgba(0, 0, 0, 0.3)");
      lightGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      
      ctx.fillStyle = lightGrad;
      ctx.beginPath();
      ctx.arc(localMousePos.x, localMousePos.y, lightRadius, 0, Math.PI * 2);
      ctx.fill();
      
      // Restore default compositing
      ctx.restore();

      // D. DRAW THE MAUSE ITSELF! (Drawn on top of fog so it is fully visible)
      ctx.save();
      ctx.translate(localMousePos.x, localMousePos.y);
      ctx.rotate(mouseAngle);

      // Soft light glow under mouse
      ctx.save();
      const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, tileSize * 0.9);
      // Glow color depends on purchased chip light color!
      const bulbColor = activeLightColor === "rainbow" 
        ? `hsl(${(Date.now() / 15) % 360}, 100%, 70%)` 
        : activeLightColor;
      
      glowGrad.addColorStop(0, `${bulbColor}44`);
      glowGrad.addColorStop(0.5, `${bulbColor}22`);
      glowGrad.addColorStop(1, `${bulbColor}00`);
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, tileSize * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Scurrying tail animation
      const tailWiggle = Math.sin(Date.now() / 60) * 0.25;
      ctx.strokeStyle = "#D7CCC8";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-mouseRadius, 0);
      ctx.bezierCurveTo(
        -mouseRadius - 10, -10 * tailWiggle,
        -mouseRadius - 15, 15 * tailWiggle,
        -mouseRadius - 22, 0
      );
      ctx.stroke();

      // Body (Pear-shape, pointing right. x-axis is forward)
      ctx.fillStyle = "#C4A482"; // soft brown mouse body
      ctx.beginPath();
      ctx.ellipse(0, 0, mouseRadius * 1.1, mouseRadius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ears (Two round pink-centered ears)
      ctx.fillStyle = "#C4A482";
      ctx.beginPath();
      ctx.arc(-mouseRadius * 0.4, -mouseRadius * 0.7, mouseRadius * 0.35, 0, Math.PI * 2);
      ctx.arc(-mouseRadius * 0.4, mouseRadius * 0.7, mouseRadius * 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFA7A7"; // pink ear inner
      ctx.beginPath();
      ctx.arc(-mouseRadius * 0.4, -mouseRadius * 0.7, mouseRadius * 0.22, 0, Math.PI * 2);
      ctx.arc(-mouseRadius * 0.4, mouseRadius * 0.7, mouseRadius * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Nose (Small pink triangle on the right/front tip)
      ctx.fillStyle = "#FFA7A7";
      ctx.beginPath();
      ctx.arc(mouseRadius, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      // Eyes (Two happy black eyes with white glare)
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.arc(mouseRadius * 0.4, -mouseRadius * 0.3, 4, 0, Math.PI * 2);
      ctx.arc(mouseRadius * 0.4, mouseRadius * 0.3, 4, 0, Math.PI * 2);
      ctx.fill();

      // Eyes white glare
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(mouseRadius * 0.45, -mouseRadius * 0.33, 1.5, 0, Math.PI * 2);
      ctx.arc(mouseRadius * 0.45, mouseRadius * 0.27, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Intelligence Chip on head! (Metallic square)
      ctx.fillStyle = "#475569"; // Steel gray
      ctx.strokeStyle = "#F1F5F9";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-mouseRadius * 0.2, -mouseRadius * 0.2, mouseRadius * 0.4, mouseRadius * 0.4, 2);
      ctx.fill();
      ctx.stroke();

      // Gold pins on sides of chip
      ctx.fillStyle = "#FBBF24";
      ctx.fillRect(-mouseRadius * 0.25, -mouseRadius * 0.15, 2, 2);
      ctx.fillRect(-mouseRadius * 0.25, 0, 2, 2);
      ctx.fillRect(-mouseRadius * 0.25, mouseRadius * 0.1, 2, 2);
      ctx.fillRect(mouseRadius * 0.18, -mouseRadius * 0.15, 2, 2);
      ctx.fillRect(mouseRadius * 0.18, 0, 2, 2);
      ctx.fillRect(mouseRadius * 0.18, mouseRadius * 0.1, 2, 2);

      // Light bulb led emitting on the chip!
      ctx.fillStyle = bulbColor;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      // Draw light bulb glass envelope (extends slightly upwards)
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();

      // E. ACCESSORIES RENDERING ON MAUSE
      if (activeAccessory === "bowtie") {
        // Red Bowtie at back of head/neck
        ctx.fillStyle = "#EF4444";
        ctx.beginPath();
        ctx.moveTo(-mouseRadius * 0.3, -mouseRadius * 0.4);
        ctx.lineTo(-mouseRadius * 0.3, mouseRadius * 0.4);
        ctx.lineTo(-mouseRadius * 0.7, -mouseRadius * 0.4);
        ctx.lineTo(-mouseRadius * 0.7, mouseRadius * 0.4);
        ctx.closePath();
        ctx.fill();
        // center knot
        ctx.fillStyle = "#B91C1C";
        ctx.beginPath();
        ctx.arc(-mouseRadius * 0.5, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (activeAccessory === "glasses") {
        // Cool Inspector Sunglasses over eyes
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.beginPath();
        ctx.ellipse(mouseRadius * 0.4, -mouseRadius * 0.32, 6, 4, Math.PI/12, 0, Math.PI*2);
        ctx.ellipse(mouseRadius * 0.4, mouseRadius * 0.32, 6, 4, -Math.PI/12, 0, Math.PI*2);
        ctx.fill();

        // Glasses bridge
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mouseRadius * 0.4, -mouseRadius * 0.1);
        ctx.lineTo(mouseRadius * 0.4, mouseRadius * 0.1);
        ctx.stroke();
      } else if (activeAccessory === "crown") {
        // Golden crown sitting centered on head
        ctx.save();
        ctx.rotate(-Math.PI / 2); // Rotate to stand upright on head
        ctx.translate(0, -5); // Shift up

        ctx.fillStyle = "#F59E0B";
        ctx.strokeStyle = "#78350F";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-6, -2);
        ctx.lineTo(-10, 8); // left prong
        ctx.lineTo(-3, 3);
        ctx.lineTo(0, 10);  // center peak
        ctx.lineTo(3, 3);
        ctx.lineTo(10, 8);  // right prong
        ctx.lineTo(6, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Little crown jewels
        ctx.fillStyle = "#EF4444";
        ctx.beginPath();
        ctx.arc(-10, 8, 1.5, 0, Math.PI * 2);
        ctx.arc(0, 10, 1.5, 0, Math.PI * 2);
        ctx.arc(10, 8, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Dizzy animation (stars/spiral over head if dizzy/lost power)
      if (localIsDizzy) {
        ctx.save();
        ctx.rotate(Date.now() / 150);
        ctx.fillStyle = "#FBBF24";
        // Draw 3 tiny dizzy stars
        for (let j = 0; j < 3; j++) {
          const sx = Math.cos((j * Math.PI * 2) / 3) * 14;
          const sy = Math.sin((j * Math.PI * 2) / 3) * 14;
          ctx.beginPath();
          ctx.arc(sx, sy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // Request next frame
      requestRef.current = requestAnimationFrame(gameLoop);
    };

    // Begin Loop
    requestRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [screen, isGameActive, gameState, levelData, activeAccessory, activeLightColor, canvasMounted]);

  // --- MOUSE/TOUCH INTERACTION ON CANVAS ---
  const handleCanvasInteraction = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || isDizzy || gameState !== "playing") return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    
    let clientX = 0;
    let clientY = 0;

    if ("touches" in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    // Scale coordinates correctly matching CSS bounding rect
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    targetPosRef.current = { x, y };
  };

  // --- RESTART LEVEL ---
  const handleRestartLevel = () => {
    handleSelectLevel(currentLevelId);
  };

  // --- NEXT LEVEL CLICK ---
  const handleNextLevel = () => {
    const nextId = currentLevelId + 1;
    if (nextId <= STAGES.length) {
      handleSelectLevel(nextId);
    } else {
      setScreen("level_select");
    }
  };

  // --- PURCHASE SHOP ITEM ---
  const handleBuyItem = (item: ShopItem) => {
    SoundEffects.playClick();
    if (item.unlocked) {
      // Just equip it
      if (item.type === "accessory") {
        setActiveAccessory(item.value);
      } else {
        setActiveLightColor(item.value);
      }
      return;
    }

    if (totalCoins >= item.price) {
      setTotalCoins(prev => prev - item.price);
      setShopItems(prev => prev.map(si => {
        if (si.id === item.id) {
          return { ...si, unlocked: true };
        }
        return si;
      }));
      
      // Auto-equip purchased item
      if (item.type === "accessory") {
        setActiveAccessory(item.value);
      } else {
        setActiveLightColor(item.value);
      }
      SoundEffects.playCorrect();
    } else {
      SoundEffects.playIncorrect();
      alert("Tanga yetarli emas! O'yinlarni o'ynab ko'proq tanga to'plang.");
    }
  };

  return (
    <div id="mause-root" className="min-h-screen bg-[#FFFBF7] text-slate-800 font-sans flex flex-col justify-between overflow-x-hidden select-none">
      
      {/* --- HEADER BAR --- */}
      <header className="px-6 py-4 bg-white/80 backdrop-blur-md border-b border-orange-50/50 shadow-sm flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => { handlePlayClickSound(); setScreen("menu"); }}>
          <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center text-xl font-bold shadow-sm">
            🐭
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-amber-600 to-orange-500 bg-clip-text text-transparent">
              Mause
            </h1>
            <p className="text-xs font-semibold text-amber-500">Sinov Maydoni</p>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {/* Tanga ko'rsatkichi */}
          <div className="flex items-center space-x-2 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-100 shadow-sm">
            <span className="text-lg">⭐</span>
            <span className="font-bold text-amber-700 text-sm">{totalCoins}</span>
          </div>

          {/* Ovoz sozlamasi */}
          <button 
            id="sound-toggle-btn"
            onClick={handleMuteToggle}
            className="w-10 h-10 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition-all"
            title="Ovoz"
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {/* Settings */}
          <button 
            id="settings-btn"
            onClick={() => { SoundEffects.playClick(); setShowSettingsModal(true); }}
            className="w-10 h-10 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition-all"
            title="Sozlamalar"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* --- MAIN SCREENS --- */}
      <main className="flex-grow flex items-center justify-center px-4 py-6">
        <AnimatePresence mode="wait">
          
          {/* --- MAIN MENU --- */}
          {screen === "menu" && (
            <motion.div 
              id="main-menu-screen"
              key="menu"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-lg text-center"
            >
              {/* Grand Banner */}
              <div className="relative mb-8 flex justify-center">
                <div className="absolute -top-6 -left-6 w-12 h-12 bg-amber-200/50 rounded-full filter blur-xl animate-pulse"></div>
                <div className="absolute -bottom-6 -right-6 w-16 h-16 bg-emerald-200/50 rounded-full filter blur-xl animate-pulse delay-500"></div>
                
                <div className="bg-white p-8 rounded-[3rem] border border-orange-100/50 shadow-xl shadow-amber-100/30 flex flex-col items-center max-w-sm">
                  {/* Glowing custom mouse preview */}
                  <div className="w-40 h-40 bg-amber-50 rounded-full flex items-center justify-center border-4 border-amber-200/50 relative mb-4 shadow-inner">
                    <span className="text-8xl select-none animate-bounce">🐭</span>
                    <div className="absolute top-8 right-12 w-5 h-5 bg-emerald-400 rounded-full border-2 border-white animate-ping"></div>
                    <div className="absolute top-8 right-12 w-5 h-5 bg-emerald-400 rounded-full border-2 border-white"></div>
                  </div>
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">Mause</h2>
                  <p className="text-sm font-medium text-slate-500 mt-1">Aqlli sichqonchaning sarguzashtlari</p>
                </div>
              </div>

              {/* Game Mode Buttons */}
              <div className="space-y-4 max-w-xs mx-auto">
                <button
                  id="play-game-btn"
                  onClick={() => { SoundEffects.playClick(); setScreen("level_select"); }}
                  className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold rounded-2xl shadow-lg shadow-orange-500/20 active:scale-[0.98] transition-all flex items-center justify-center space-x-2 text-lg border-b-4 border-orange-700"
                >
                  <Play size={20} fill="currentColor" />
                  <span>O'YINNI BOSHLASH</span>
                </button>

                <button
                  id="shop-btn"
                  onClick={() => { SoundEffects.playClick(); setScreen("shop"); }}
                  className="w-full py-3.5 bg-white border-2 border-amber-200 hover:bg-amber-50 text-amber-700 font-bold rounded-2xl shadow-sm active:scale-[0.98] transition-all flex items-center justify-center space-x-2 border-b-4"
                >
                  <ShoppingBag size={18} />
                  <span>SICHQONCHA USTAXONASI</span>
                </button>

                <button
                  id="about-btn"
                  onClick={() => { SoundEffects.playClick(); setScreen("about"); }}
                  className="w-full py-3.5 bg-white border-2 border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-2xl shadow-sm active:scale-[0.98] transition-all flex items-center justify-center space-x-2"
                >
                  <BookOpen size={18} />
                  <span>O'YIN HAQIDA</span>
                </button>
              </div>

              <div className="mt-8 text-xs font-semibold text-amber-500 bg-amber-50/50 py-2 px-4 rounded-full inline-block">
                Sarguzashtli va ta'limiy bolalar o'yini • 5-10 yosh
              </div>
            </motion.div>
          )}

          {/* --- LEVEL SELECT --- */}
          {screen === "level_select" && (
            <motion.div 
              id="level-select-screen"
              key="levels"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="w-full max-w-4xl"
            >
              <div className="flex items-center space-x-3 mb-6">
                <button 
                  onClick={() => { SoundEffects.playClick(); setScreen("menu"); }}
                  className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h3 className="text-2xl font-black text-slate-800">Xonani Tanlang 📍</h3>
                  <p className="text-sm font-medium text-slate-500">Aqlli sichqonchamiz hozir qaysi xonada sarguzasht o'tkazsin?</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {STAGES.map((level, idx) => {
                  const isUnlocked = level.id <= highestLevelUnlocked;
                  return (
                    <div 
                      key={level.id}
                      id={`level-card-${level.id}`}
                      className={`relative bg-white p-6 rounded-3xl border border-orange-50 shadow-md flex flex-col justify-between transition-all ${
                        isUnlocked 
                          ? "hover:shadow-lg hover:-translate-y-1 cursor-pointer border-amber-100" 
                          : "opacity-75 bg-slate-50"
                      }`}
                      onClick={() => isUnlocked && handleSelectLevel(level.id)}
                    >
                      <div>
                        {/* Level number label */}
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-xs font-extrabold text-amber-500 bg-amber-50 px-2 py-1 rounded-md">
                            {idx + 1}-BOSQICH
                          </span>
                          {!isUnlocked && (
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                              <Lock size={14} />
                            </div>
                          )}
                        </div>

                        <h4 className="text-lg font-bold text-slate-800 mb-1 flex items-center space-x-1.5">
                          <span>{level.name}</span>
                        </h4>
                        <p className="text-xs font-medium text-slate-500 leading-relaxed mb-4">
                          {level.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-xs">
                        <div className="flex items-center space-x-1 text-slate-500 font-medium">
                          <span>⭐</span>
                          <span>{level.coins.length * 10} tangagacha</span>
                        </div>
                        {isUnlocked ? (
                          <span className="text-amber-600 font-extrabold flex items-center space-x-1 hover:underline">
                            <span>KIRISH</span>
                            <ChevronRight size={14} />
                          </span>
                        ) : (
                          <span className="text-slate-400 font-bold">QULFLANGAN</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* --- GAMEPLAY VIEW --- */}
          {screen === "game" && (
            <motion.div 
              id="gameplay-screen"
              key="game"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Chap taraf: Interactive 2D Canvas & controls */}
              <div className="lg:col-span-8 flex flex-col items-center">
                
                {/* Level Details Header */}
                <div className="w-full bg-white px-6 py-4 rounded-2xl border border-orange-50 shadow-sm flex flex-col sm:flex-row justify-between items-center mb-4 space-y-2 sm:space-y-0">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">📍</span>
                    <div>
                      <h4 className="font-extrabold text-slate-800">{levelData.name}</h4>
                      <p className="text-xs text-slate-500 font-medium">{levelData.description}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    {/* Chip Power system indicator */}
                    <div className="flex items-center space-x-2">
                      <div className="flex flex-col items-end">
                        <span className="text-xs font-bold text-slate-500">Chip Quvvati</span>
                        <span className={`text-xs font-black ${
                          chipPower > 50 ? "text-emerald-500" : chipPower > 20 ? "text-amber-500" : "text-rose-500 animate-pulse"
                        }`}>{chipPower}%</span>
                      </div>
                      <div className="w-16 h-6 bg-slate-100 border border-slate-200 rounded-lg p-0.5 relative overflow-hidden flex items-center">
                        <div 
                          className={`h-full rounded-md transition-all ${
                            chipPower > 50 ? "bg-emerald-500" : chipPower > 20 ? "bg-amber-50" : "bg-rose-500 animate-pulse"
                          }`}
                          style={{ width: `${chipPower}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Level run progress score */}
                    <div className="flex items-center space-x-1.5 bg-amber-50/50 px-3 py-1 rounded-full border border-amber-100">
                      <span>⭐</span>
                      <span className="font-bold text-amber-700 text-sm">+{coinsCollectedThisRun * 10}</span>
                    </div>
                  </div>
                </div>

                {/* Canvas Container */}
                <div className="relative bg-slate-900 rounded-[2rem] overflow-hidden p-2 shadow-2xl border-4 border-slate-800 max-w-full">
                  <canvas
                    id="mause-canvas"
                    ref={(el) => { canvasRef.current = el; setCanvasMounted(!!el); }}
                    width={600}
                    height={600}
                    className="w-[320px] h-[320px] sm:w-[450px] sm:h-[450px] md:w-[500px] md:h-[500px] cursor-crosshair rounded-[1.6rem]"
                    onMouseMove={handleCanvasInteraction}
                    onTouchMove={handleCanvasInteraction}
                    onTouchStart={handleCanvasInteraction}
                  />

                  {/* Lost / Dizzy Overlay */}
                  {isDizzy && (
                    <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                      <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center text-4xl mb-4 animate-spin">
                        💫
                      </div>
                      <h4 className="text-2xl font-black text-amber-400">Chip Quvvati Tugadi!</h4>
                      <p className="text-sm text-slate-300 max-w-xs mt-2 mb-6 font-medium">
                        Sichqonchamiz yura olmaydi! Davom etish uchun batareya yig'ing yoki o'yinni qayta boshlang.
                      </p>
                      <button
                        onClick={handleRestartLevel}
                        className="px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold rounded-2xl shadow-lg active:scale-95 transition-all flex items-center space-x-2"
                      >
                        <RotateCcw size={16} />
                        <span>QAYTA BOSHLASH</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Bottom guidance hint */}
                <div className="w-full mt-4 flex items-center justify-between px-4">
                  <button 
                    onClick={() => { SoundEffects.playClick(); setScreen("level_select"); setIsGameActive(false); }}
                    className="px-4 py-2 bg-slate-50 border border-slate-100 hover:bg-slate-100 text-slate-600 text-sm font-bold rounded-xl flex items-center space-x-1"
                  >
                    <ArrowLeft size={16} />
                    <span>Ortga qaytish</span>
                  </button>

                  <div className="flex items-center space-x-2 text-slate-500 text-xs font-bold bg-slate-100/50 py-2 px-4 rounded-xl">
                    <HelpCircle size={14} />
                    <span>Kompyuterda sichqonchani harakatlantiring, telefonda esa ekranga bosing!</span>
                  </div>
                </div>

              </div>

              {/* O'ng taraf: Math Quiz & Completion Modal/Section */}
              <div className="lg:col-span-4 flex flex-col space-y-6">
                
                {/* Math Interactive Card */}
                <div className="bg-white p-6 rounded-[2rem] border border-orange-50 shadow-md flex flex-col relative overflow-hidden">
                  
                  {/* Decorative element */}
                  <div className="absolute top-0 right-0 w-24 h-24 bg-amber-100/30 rounded-full filter blur-xl"></div>
                  
                  <div className="flex items-center space-x-2 mb-4">
                    <span className="text-xl">🎓</span>
                    <h4 className="font-extrabold text-slate-800">Chip Kompyuteri</h4>
                  </div>

                  {gameState === "playing" ? (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-2xl mx-auto mb-4 animate-pulse">
                        🧀
                      </div>
                      <h5 className="font-bold text-slate-700 text-sm mb-1">Pishloqni Qidiring</h5>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Sichqoncha pishloqqa yetib borganda, uning super-miya chipi faollashadi va sizga qiziqarli matematik savol beradi!
                      </p>
                    </div>
                  ) : gameState === "math_quiz" ? (
                    <div className="flex flex-col">
                      <div className="bg-slate-50 rounded-2xl p-4 text-center border border-slate-100 mb-6 relative">
                        <span className="text-xs font-bold text-slate-400 absolute top-2 left-3">BOSHQUVCHANI ECHING:</span>
                        <div className="text-2xl font-black text-slate-800 tracking-tight py-4">
                          {mathQuestion.qText}
                        </div>
                      </div>

                      {/* VISUAL AIDS FOR KIDS! (Visual cheese/apples helper) */}
                      {mathQuestion.operator !== "pattern" && (
                        <div className="bg-orange-50/50 rounded-2xl p-3 border border-orange-100/50 mb-6 flex flex-col items-center justify-center">
                          <span className="text-[10px] font-bold text-amber-500 mb-2">Yordamchi pishloqlar (sanoq):</span>
                          
                          <div className="flex items-center flex-wrap justify-center space-x-2">
                            {/* Num 1 items */}
                            <div className="flex flex-wrap max-w-[120px] justify-center bg-white p-1 rounded-lg border">
                              {Array.from({ length: mathQuestion.visualAidsNum1 }).map((_, i) => (
                                <span key={`v1-${i}`} className="text-base">🧀</span>
                              ))}
                            </div>

                            {/* Operator sign */}
                            <span className="font-extrabold text-slate-500 text-base">{mathQuestion.operator}</span>

                            {/* Num 2 items */}
                            <div className="flex flex-wrap max-w-[120px] justify-center bg-white p-1 rounded-lg border">
                              {Array.from({ length: mathQuestion.visualAidsNum2 }).map((_, i) => (
                                <span key={`v2-${i}`} className="text-base">🧀</span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Choice Buttons */}
                      <div className="grid grid-cols-2 gap-3">
                        {mathQuestion.choices.map((choice) => {
                          const isSelected = selectedAnswer === choice;
                          let btnClass = "bg-white border-2 border-slate-200 text-slate-800 hover:bg-slate-50 active:scale-95";
                          
                          if (isSelected) {
                            if (mathFeedback === "correct") {
                              btnClass = "bg-emerald-500 border-emerald-600 text-white";
                            } else if (mathFeedback === "incorrect") {
                              btnClass = "bg-rose-500 border-rose-600 text-white";
                            }
                          }

                          return (
                            <button
                              key={choice}
                              onClick={() => handleAnswerClick(choice)}
                              disabled={selectedAnswer !== null}
                              className={`py-3 px-4 font-black rounded-xl text-lg tracking-tight transition-all shadow-sm ${btnClass}`}
                            >
                              {choice}
                            </button>
                          );
                        })}
                      </div>

                      {/* Live Feedback Text */}
                      {mathFeedback && (
                        <div className="mt-4 text-center">
                          {mathFeedback === "correct" ? (
                            <motion.span 
                              initial={{ scale: 0.8 }}
                              animate={{ scale: 1 }}
                              className="text-sm font-extrabold text-emerald-600 flex items-center justify-center space-x-1"
                            >
                              <span>Barakalla! 🎉 To'g'ri javob!</span>
                            </motion.span>
                          ) : (
                            <motion.span 
                              initial={{ scale: 0.8 }}
                              animate={{ scale: 1 }}
                              className="text-sm font-extrabold text-rose-600 flex items-center justify-center space-x-1"
                            >
                              <span>Qayta urinib ko'ring... 💫</span>
                            </motion.span>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <div className="text-4xl mb-4">🏆</div>
                      <h5 className="font-extrabold text-slate-800 text-lg">BOSQICH TAMOMLANDI!</h5>
                      <p className="text-xs text-slate-500 leading-relaxed mb-6">
                        Barakalla! Sichqoncha pishloqni topdi va matematik savolga ajoyib javob berdi!
                      </p>

                      <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100 flex justify-around mb-6">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Yig'ilgan tanga</span>
                          <span className="text-lg font-black text-amber-700">+{coinsCollectedThisRun * 10} ⭐</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">Bonus tanga</span>
                          <span className="text-lg font-black text-amber-700">+{difficulty === "easy" ? 10 : difficulty === "medium" ? 20 : 30} ⭐</span>
                        </div>
                      </div>

                      <button
                        onClick={handleNextLevel}
                        className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2"
                      >
                        <span>KEYINGI BOSQICH</span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  )}

                </div>

                {/* Accessory Workshop Preview Card */}
                <div className="bg-gradient-to-r from-amber-500 to-orange-400 p-6 rounded-[2rem] text-white shadow-lg shadow-orange-500/15 relative overflow-hidden flex items-center justify-between">
                  <div className="z-10">
                    <h5 className="font-extrabold text-lg">Sichqoncha kiyimlari</h5>
                    <p className="text-xs text-orange-50 mt-1 max-w-[180px]">Tangalaringiz evaziga sichqonchaga yangi kiyim va chiroqlar oling!</p>
                    <button 
                      onClick={() => { SoundEffects.playClick(); setScreen("shop"); }}
                      className="mt-4 px-4 py-2 bg-white text-orange-600 hover:bg-orange-50 text-xs font-bold rounded-xl transition-all shadow-sm"
                    >
                      Ustaxonaga o'tish
                    </button>
                  </div>
                  <div className="text-6xl select-none relative right-2">👑</div>
                </div>

              </div>
            </motion.div>
          )}

          {/* --- SHOP (CUSTOMIZATION WORKSHOP) --- */}
          {screen === "shop" && (
            <motion.div 
              id="shop-screen"
              key="shop"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-4xl"
            >
              <div className="flex items-center space-x-3 mb-8">
                <button 
                  onClick={() => { SoundEffects.playClick(); setScreen("menu"); }}
                  className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h3 className="text-2xl font-black text-slate-800">Sichqoncha Ustaxonasi 🛠️</h3>
                  <p className="text-sm font-medium text-slate-500">Bu yerda aqlli sichqonchaga turli chiroq ranglari va qiziqarli kiyimlar taqishingiz mumkin.</p>
                </div>
              </div>

              {/* Accessories Section */}
              <div className="mb-8">
                <h4 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center space-x-2">
                  <span>🧢 Kiyim va Aksessuarlar</span>
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  {shopItems.filter(item => item.type === "accessory").map(item => {
                    const isActive = activeAccessory === item.value;
                    return (
                      <div 
                        key={item.id}
                        id={`shop-item-${item.id}`}
                        className={`bg-white p-6 rounded-3xl border flex flex-col justify-between shadow-sm relative transition-all hover:shadow-md ${
                          isActive ? "border-amber-500 shadow-md shadow-amber-50" : "border-slate-100"
                        }`}
                      >
                        <div className="text-center mb-4">
                          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-3xl mx-auto mb-3 border">
                            {item.value === "none" ? "🐭" : item.value === "bowtie" ? "🎀" : item.value === "glasses" ? "🕶️" : "👑"}
                          </div>
                          <h5 className="font-bold text-slate-800 text-sm">{item.name}</h5>
                        </div>

                        <button
                          onClick={() => handleBuyItem(item)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center space-x-1 ${
                            isActive 
                              ? "bg-amber-500 text-white" 
                              : item.unlocked 
                                ? "bg-slate-100 hover:bg-slate-200 text-slate-700" 
                                : "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90"
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Check size={12} />
                              <span>TAQILGAN</span>
                            </>
                          ) : item.unlocked ? (
                            <span>TAQISH</span>
                          ) : (
                            <>
                              <span>⭐ {item.price} Tanga</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Light Bulb Color Section */}
              <div>
                <h4 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center space-x-2">
                  <span>💡 Chip Chirog'ining Rangi</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                  {shopItems.filter(item => item.type === "light_color").map(item => {
                    const isActive = activeLightColor === item.value;
                    return (
                      <div 
                        key={item.id}
                        id={`shop-item-${item.id}`}
                        className={`bg-white p-6 rounded-3xl border flex flex-col justify-between shadow-sm relative transition-all hover:shadow-md ${
                          isActive ? "border-amber-500 shadow-md shadow-amber-50" : "border-slate-100"
                        }`}
                      >
                        <div className="text-center mb-4">
                          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3 border relative">
                            {/* Colorful glow bulb */}
                            <div 
                              className="w-8 h-8 rounded-full shadow-inner animate-pulse"
                              style={{ 
                                background: item.value === "rainbow" 
                                  ? "linear-gradient(to right, red, orange, yellow, green, blue, indigo, violet)" 
                                  : item.value 
                              }}
                            ></div>
                          </div>
                          <h5 className="font-bold text-slate-800 text-sm">{item.name}</h5>
                        </div>

                        <button
                          onClick={() => handleBuyItem(item)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center space-x-1 ${
                            isActive 
                              ? "bg-amber-500 text-white" 
                              : item.unlocked 
                                ? "bg-slate-100 hover:bg-slate-200 text-slate-700" 
                                : "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90"
                          }`}
                        >
                          {isActive ? (
                            <>
                              <Check size={12} />
                              <span>TAQILGAN</span>
                            </>
                          ) : item.unlocked ? (
                            <span>TAQISH</span>
                          ) : (
                            <>
                              <span>⭐ {item.price} Tanga</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

            </motion.div>
          )}

          {/* --- ABOUT GAME --- */}
          {screen === "about" && (
            <motion.div 
              id="about-screen"
              key="about"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="w-full max-w-2xl bg-white p-8 rounded-[3rem] border border-orange-50 shadow-md"
            >
              <div className="flex items-center space-x-3 mb-6">
                <button 
                  onClick={() => { SoundEffects.playClick(); setScreen("menu"); }}
                  className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100"
                >
                  <ArrowLeft size={18} />
                </button>
                <h3 className="text-2xl font-black text-slate-800">O'yin Haqida 🐭</h3>
              </div>

              <div className="prose prose-slate max-w-none text-sm leading-relaxed text-slate-600 space-y-4">
                <p>
                  <strong>Mause: Sinov Maydoni</strong> — bu 5-10 yoshli bolalar uchun maxsus ishlab chiqilgan qiziqarli top-down mantiqiy o'yin.
                </p>
                <p>
                  Sarguzashtimiz bosh qahramoni — laboratoriyada aqlli chip o'rnatilgan yoqimtoy sichqoncha. U uydagi turli xonalarda pishloq qidiradi, o'z yo'lidagi to'siqlardan oshib o'tadi va eng muhimi — miyasidagi chipni quvvatlab turish uchun batareyalar yig'adi.
                </p>
                <p className="bg-amber-50 p-4 rounded-2xl border border-amber-100 font-medium text-amber-800">
                  💡 <strong>Ta'limiy jihati:</strong> Har bir xonada pishloq topilgandan so'ng, aqlli chip matematik mantiqiy savol tayyorlaydi. Savollarni to'g'ri yechish orqali bolalar qo'shish, ayirish, ko'paytirish va oddiy mantiqiy hisoblashlarni oson va qiziqarli o'rganadilar!
                </p>
                <p>
                  <strong>O'yin Qoidalari:</strong>
                </p>
                <ul className="list-disc list-inside space-y-2 pl-2">
                  <li>Sichqonchani harakatlantirish uchun kursorga yoki ekrandagi istalgan nuqtaga bosing.</li>
                  <li>Sichqonchaning chirog'i yo'lni yoritib turadi. Quvvat kamayganda batareyalar yig'ing.</li>
                  <li>Sariq tangalarni yig'ib sichqonchaga Toj, Detektiv qalpoq yoki chiroyli ranglar xarid qiling!</li>
                </ul>
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                <button
                  onClick={() => { SoundEffects.playClick(); setScreen("level_select"); }}
                  className="px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold rounded-2xl shadow-md hover:opacity-90"
                >
                  O'yinni boshlash!
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* --- FOOTER / CREDIT BAR --- */}
      <footer className="px-6 py-4 bg-white border-t border-slate-50 text-center text-xs font-semibold text-slate-400">
        <div>Mause © 2026 • 1-Qism (Sinov Maydoni)</div>
      </footer>

      {/* --- SETTINGS MODAL --- */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div 
            id="settings-modal"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white w-full max-w-sm rounded-[2.5rem] border p-6 relative shadow-2xl"
          >
            <button 
              onClick={() => { SoundEffects.playClick(); setShowSettingsModal(false); }}
              className="absolute top-4 right-4 p-1 rounded-full hover:bg-slate-100 text-slate-400"
            >
              <X size={18} />
            </button>

            <h4 className="text-xl font-black text-slate-800 mb-6 flex items-center space-x-2">
              <Settings size={20} className="text-amber-500" />
              <span>O'yin Sozlamalari</span>
            </h4>

            {/* Difficulty Level Setup */}
            <div className="mb-6">
              <span className="text-xs font-bold text-slate-400 block mb-2">MATEMATIK DARAXT (YOSH GA MOS):</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "easy", label: "Oson (1-sinf)", desc: "+ / -" },
                  { value: "medium", label: "O'rta (2-sinf)", desc: "+ / - / *" },
                  { value: "hard", label: "Qiyin (3-sinf)", desc: "* / / / seq" }
                ].map((diff) => {
                  const isSel = difficulty === diff.value;
                  return (
                    <button
                      key={diff.value}
                      onClick={() => { SoundEffects.playClick(); setDifficulty(diff.value as any); }}
                      className={`py-2 px-1 rounded-xl flex flex-col items-center border transition-all ${
                        isSel 
                          ? "border-amber-500 bg-amber-50 text-amber-700 font-extrabold" 
                          : "border-slate-100 hover:bg-slate-50 text-slate-500 font-medium"
                      }`}
                    >
                      <span className="text-xs">{diff.label}</span>
                      <span className="text-[10px] opacity-70">{diff.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Sound and Muting controls */}
            <div className="mb-6 flex items-center justify-between py-3 border-t border-slate-100">
              <div>
                <span className="text-xs font-bold text-slate-400 block">OVOZ EFFECTLARI:</span>
                <span className="text-sm font-semibold text-slate-600">O'yin tovushlarini yoqish</span>
              </div>
              <button
                onClick={() => { SoundEffects.playClick(); handleMuteToggle(); }}
                className={`w-12 h-6 rounded-full p-0.5 transition-all ${
                  isMuted ? "bg-slate-200" : "bg-emerald-500"
                }`}
              >
                <div 
                  className={`w-5 h-5 bg-white rounded-full transition-all shadow-sm ${
                    isMuted ? "translate-x-0" : "translate-x-6"
                  }`}
                ></div>
              </button>
            </div>

            <button
              onClick={() => { SoundEffects.playClick(); setShowSettingsModal(false); }}
              className="w-full py-3 bg-slate-800 text-white hover:bg-slate-900 font-bold rounded-2xl shadow-md transition-all text-sm"
            >
              SOZLAMALARNI SAQLASH
            </button>
          </motion.div>
        </div>
      )}

    </div>
  );
}
