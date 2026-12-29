import {useLedger} from '../context/LedgerContext';
import { useTransactions } from '../context/TransactionContext';
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  StatusBar,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
  ScrollView,
  useWindowDimensions,
  Alert,
} from 'react-native';
import uuid from 'react-native-uuid';
import { fetchAIInsight } from '../services/api/chatApi';
import { secureSet } from '../services/secureStorage';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../context/ThemeContext';
import { DarkColors, ThemeColors } from '../theme';
import {secureGet,} from '../services/secureStorage';
// ─── Dynamic FinTech Design Tokens — Dark & Light Mode ─────────────────────
let currentChatTheme = DarkColors;
function setRuntimeChatTheme(t: ThemeColors) {
  if (currentChatTheme === t) return;
  currentChatTheme = t;
  g = create_g();
}

const C = {
  get bg() { return currentChatTheme.bg; },
  get bgSurface() { return currentChatTheme.bgCard; },
  get bgElevated() { return currentChatTheme.bgElevated; },
  get bgInput() { return currentChatTheme.bgInput; },
  get bgTint() { return currentChatTheme.bgSurface; },
  get bgOverlay() { return currentChatTheme.bg; },

  get gold() { return currentChatTheme.gold; },
  get goldBright() { return currentChatTheme.goldLight; },
  get goldDim() { return currentChatTheme.goldMuted; },
  get goldBorder() { return currentChatTheme.goldBorder; },
  get goldText() { return currentChatTheme.gold; },
  get goldMuted() { return currentChatTheme.goldMuted; },

  get border() { return currentChatTheme.border; },
  get borderSoft() { return currentChatTheme.borderLight; },
  get borderGold() { return currentChatTheme.goldBorder; },

  get textPrimary() { return currentChatTheme.textPrimary; },
  get textSecondary() { return currentChatTheme.textSecondary; },
  get textTertiary() { return currentChatTheme.textMuted; },
  get textInverse() { return currentChatTheme.textInverse; },

  get green() { return currentChatTheme.credit; },
  get greenDim() { return currentChatTheme.creditBg; },
  get greenBdr() { return currentChatTheme.borderGreen; },

  get red() { return currentChatTheme.debit; },
  get redDim() { return currentChatTheme.debitBg; },
  get redBdr() { return currentChatTheme.dangerMuted; },

  get purple() { return currentChatTheme.info; },
  get purpleDim() { return currentChatTheme.infoMuted; },
  get purpleBdr() { return currentChatTheme.borderActive; },

  get amber() { return currentChatTheme.warning; },
  get teal() { return currentChatTheme.info; },
  get tealDim() { return currentChatTheme.infoMuted; },
};

// ─── Suggestion icons ───────────────────────────────────────────────────────
const suggestionIcons: Record<string, string> = {
  'Top Merchants': 'store-outline',
  'Category Breakdown': 'chart-pie',
  'Savings Summary': 'piggy-bank-outline',
  'Income Breakdown': 'cash-plus',
  'Expenses Breakdown': 'cash-minus',
  'Top Category': 'trophy-outline',
  'Show Categories': 'view-grid-outline',
  'Reduce Spending': 'trending-down',
};

// ─── Types ──────────────────────────────────────────────────────────────────
type MessageRole = 'user' | 'ai';
type InsightType =
  | 'spending'
  | 'categories'
  | 'subscriptions'
  | 'income'
  | 'savings'
  | 'anomaly'
  | 'merchant'
  | 'summary';

interface Message {
  id: string;
  role: MessageRole;
  text: string;
  timestamp: number;
  meta?: MessageMeta;
  suggestions?: string[];
}
interface MerchantChip {
  name: string;
  category: string;
  amount: string;
  color: string;
}
interface MiniBar {
  label: string;
  amount: number;
  percent: number;
  color: string;
}
interface AnomalyAlert {
  ref: string;
  desc: string;
  amount: string;
}
interface MessageMeta {
  insightType?: InsightType;
  merchants?: MerchantChip[];
  bars?: MiniBar[];
  anomaly?: AnomalyAlert;
  savingsTip?: string;
}
interface ChatSession {
  id: string;
  title: string;
  preview: string;
  category: InsightType;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const QUICK_PROMPTS = [
  { icon: 'chart-pie', label: 'Where did I spend most this month?' },
  { icon: 'store-outline', label: 'Show top merchants' },
  { icon: 'view-grid-outline', label: 'Spending by category' },
  { icon: 'cash-multiple', label: 'How much income did I receive?' },
  { icon: 'piggy-bank-outline', label: 'How much did I save?' },
  { icon: 'alert-circle-outline', label: 'Detect unusual spending' },
];

const LOADING_PHRASES = [
  'Analyzing spending patterns…',
  'Reviewing transaction history…',
  'Generating financial insights…',
  'Checking your transactions…',
  'Identifying merchant categories…',
];

const CAT = {
  spending: { icon: 'chart-pie', color: C.amber, label: 'Spending' },
  categories: { icon: 'view-grid-outline', color: C.teal, label: 'Categories' },
  subscriptions: { icon: 'repeat', color: C.purple, label: 'Subscriptions' },
  income: { icon: 'cash-multiple', color: C.green, label: 'Income' },
  savings: { icon: 'piggy-bank-outline', color: C.green, label: 'Savings' },
  anomaly: { icon: 'alert-circle-outline', color: C.red, label: 'Anomaly' },
  merchant: { icon: 'store-outline', color: C.teal, label: 'Merchant' },
  summary: { icon: 'message-text-outline', color: C.gold, label: 'Summary' },
};

// ─── Utilities ───────────────────────────────────────────────────────────────
const deriveSessionTitle = (messages: Message[]): string => {
  const firstUser = messages.find(m => m.role === 'user');
  if (!firstUser) return 'New chat';
  const text = firstUser.text.trim();
  if (text.length <= 42) return text;
  const truncated = text.slice(0, 42);
  const lastSpace = truncated.lastIndexOf(' ');
  return (lastSpace > 28 ? truncated.slice(0, lastSpace) : truncated) + '…';
};

const fmtTime = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// ═══════════════════════════════════════════════════════════════════════════
// Sub-components
// ═══════════════════════════════════════════════════════════════════════════

// ── Pulse dot ────────────────────────────────────────────────────────────────
const PulseDot: React.FC = () => {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1.6,
            duration: 950,
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: 950,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, {
            toValue: 0.3,
            duration: 950,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 1,
            duration: 950,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ).start();
  }, []);

  return (
    <Animated.View style={[g.pulseDot, { transform: [{ scale }], opacity }]} />
  );
};

// ── Waveform loader ───────────────────────────────────────────────────────────
const WaveformLoader: React.FC<{ phrase: string }> = ({ phrase }) => {
  const anims = useRef(
    Array.from({ length: 9 }, (_, i) => ({
      a: new Animated.Value(0.2),
      d: i * 70,
    })),
  ).current;

  useEffect(() => {
    const loops = anims.map(({ a, d }) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(d),
          Animated.timing(a, {
            toValue: 1,
            duration: 380,
            useNativeDriver: true,
          }),
          Animated.timing(a, {
            toValue: 0.2,
            duration: 380,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, []);

  return (
    <View style={g.waveRow}>
      <View style={g.waveBars}>
        {anims.map(({ a }, i) => (
          <Animated.View
            key={i}
            style={[g.waveBar, { transform: [{ scaleY: a }] }]}
          />
        ))}
      </View>
      <Text style={g.waveLabel}>{phrase}</Text>
    </View>
  );
};

// ── Income card ───────────────────────────────────────────────────────────────
const IncomeCard = ({ text }: { text: string }) => (
  <View
    style={[
      g.semanticCard,
      { backgroundColor: C.greenDim, borderColor: C.greenBdr },
    ]}
  >
    <View style={g.semanticCardHeader}>
      <View style={[g.semanticIconWrap, { backgroundColor: C.green + '20' }]}>
        <MaterialCommunityIcons
          name="cash-multiple"
          size={16}
          color={C.green}
        />
      </View>
      <Text style={[g.semanticCardTitle, { color: C.green }]}>
        Income Summary
      </Text>
    </View>
    <Text style={g.semanticCardText}>{text}</Text>
  </View>
);

// ── Subscription card ─────────────────────────────────────────────────────────
const SubscriptionCard: React.FC<{ merchants: MerchantChip[] }> = ({
  merchants,
}) => (
  <View
    style={[
      g.semanticCard,
      { backgroundColor: C.purpleDim, borderColor: C.purpleBdr },
    ]}
  >
    <View style={g.semanticCardHeader}>
      <View style={[g.semanticIconWrap, { backgroundColor: C.purple + '20' }]}>
        <MaterialCommunityIcons name="repeat" size={16} color={C.purple} />
      </View>
      <Text style={[g.semanticCardTitle, { color: C.purple }]}>
        Recurring Subscriptions
      </Text>
    </View>
    {merchants.map(sub => (
      <View key={sub.name} style={g.subRow}>
        <Text style={g.subName}>{sub.name}</Text>
        <Text style={[g.subAmount, { color: C.purple }]}>{sub.amount}</Text>
      </View>
    ))}
  </View>
);

// ── Merchant chip row ─────────────────────────────────────────────────────────
const MerchantRow: React.FC<{ merchants: MerchantChip[] }> = ({
  merchants,
}) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    style={{ marginTop: 12 }}
    contentContainerStyle={{ gap: 8, flexDirection: 'row', paddingRight: 4 }}
  >
    {merchants.map((m, i) => (
      <View
        key={i}
        style={[
          g.merchantChip,
          { borderLeftColor: m.color, borderLeftWidth: 2.5 },
        ]}
      >
        <View style={[g.merchantDot, { backgroundColor: m.color }]} />
        <View>
          <Text style={g.merchantName}>{m.name}</Text>
          <Text style={g.merchantMeta}>
            {m.category}
            {'  '}
            <Text style={{ color: m.color, fontWeight: '700' }}>
              {m.amount}
            </Text>
          </Text>
        </View>
      </View>
    ))}
  </ScrollView>
);

// ── Category chart ────────────────────────────────────────────────────────────
const CategoryChart: React.FC<{ bars: MiniBar[] }> = ({ bars }) => (
  <View style={g.categoryCard}>
    {bars.map(item => {
      const max = Math.max(...bars.map(b => b.amount));
      const width = (item.amount / max) * 100;
      return (
        <View key={item.label} style={g.categoryRow}>
          <View style={g.categoryHeader}>
            <Text style={g.categoryLabel}>{item.label}</Text>
            <Text style={[g.categoryAmount, { color: C.goldBright }]}>
              ₹{item.amount}
            </Text>
          </View>
          <View style={g.progressTrack}>
            <Animated.View
              style={[
                g.progressFill,
                { width: `${width}%` as any, backgroundColor: item.color },
              ]}
            />
          </View>
          <Text style={g.categoryPercent}>{item.percent?.toFixed(1)}%</Text>
        </View>
      );
    })}
  </View>
);

// ── Anomaly card ──────────────────────────────────────────────────────────────
const AnomalyCard: React.FC<{ anomaly: AnomalyAlert }> = ({ anomaly }) => (
  <View style={g.anomalyCard}>
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={g.anomalyIconWrap}>
        <MaterialCommunityIcons name="alert-circle" size={14} color={C.red} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={g.anomalyRef}>{anomaly.ref}</Text>
        <Text style={g.anomalyDesc}>{anomaly.desc}</Text>
        <View style={g.anomalyFooter}>
          <Text style={g.anomalyAmt}>{anomaly.amount}</Text>
          <TouchableOpacity style={g.reviewBtn} activeOpacity={0.8}>
            <Text style={g.reviewBtnText}>Review</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </View>
);

// ── Savings pill ──────────────────────────────────────────────────────────────
const SavingsPill: React.FC<{ tip: string }> = ({ tip }) => (
  <View style={g.savingsPill}>
    <View style={g.savingsPillIcon}>
      <MaterialCommunityIcons name="trending-up" size={12} color={C.green} />
    </View>
    <Text style={g.savingsPillText}>{tip}</Text>
  </View>
);

// ── Message bubble ────────────────────────────────────────────────────────────
const MessageBubble: React.FC<{
  message: Message;
  onSuggestionPress?: (text: string) => void;
}> = ({ message, onSuggestionPress }) => {
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(16)).current;
  const isUser = message.role === 'user';
  const { width } = useWindowDimensions();

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.spring(slide, {
        toValue: 0,
        tension: 85,
        friction: 13,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const cat = message.meta?.insightType ? CAT[message.meta.insightType] : null;
  const meta = message.meta;
  const merchants = meta?.merchants ?? [];
  const bars = meta?.bars ?? [];
  const insightType = meta?.insightType;

  if (isUser) {
    return (
      <Animated.View
        style={[
          g.userRow,
          { opacity: fade, transform: [{ translateY: slide }] },
        ]}
      >
        <View style={[g.userBubble, { maxWidth: width * 0.72 }]}>
          <Text style={g.userText}>{message.text}</Text>
          <Text style={g.userTime}>{fmtTime(message.timestamp)}</Text>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[g.aiRow, { opacity: fade, transform: [{ translateY: slide }] }]}
    >
      <View style={g.aiAvatarSm}>
        <MaterialCommunityIcons name="message-text-outline" size={12} color={C.gold} />
      </View>

      <View style={{ flex: 1, gap: 6 }}>
        {cat && (
          <View
            style={[
              g.insightBadge,
              {
                backgroundColor: cat.color + '18',
                borderColor: cat.color + '35',
              },
            ]}
          >
            <MaterialCommunityIcons
              name={cat.icon}
              size={10}
              color={cat.color}
            />
            <Text style={[g.insightBadgeText, { color: cat.color }]}>
              {cat.label} insight
            </Text>
          </View>
        )}

        <View style={g.aiCard}>
          <Text style={g.aiText}>{message.text}</Text>

          {message.suggestions?.length ? (
            <View style={g.suggestionContainer}>
              {message.suggestions.map(suggestion => (
                <TouchableOpacity
                  key={suggestion}
                  style={g.suggestionChip}
                  onPress={() => onSuggestionPress?.(suggestion)}
                  activeOpacity={0.75}
                >
                  <View style={g.suggestionContent}>
                    <MaterialCommunityIcons
                      name={suggestionIcons[suggestion] || 'lightbulb-outline'}
                      size={13}
                      color={C.gold}
                    />
                    <Text style={g.suggestionText}>{suggestion}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {insightType === 'merchant' && merchants.length > 0 && (
            <MerchantRow merchants={merchants} />
          )}
          {bars.length > 0 && <CategoryChart bars={bars} />}
          {message.meta?.anomaly && (
            <AnomalyCard anomaly={message.meta.anomaly} />
          )}
          {message.meta?.savingsTip && (
            <SavingsPill tip={message.meta.savingsTip} />
          )}
          {insightType === 'subscriptions' && (merchants?.length ?? 0) > 0 && (
            <SubscriptionCard merchants={merchants!} />
          )}
          {insightType === 'income' && <IncomeCard text={message.text} />}

          <Text style={g.aiTime}>
            {fmtTime(message.timestamp)} · centfluence
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};

// ── Session item ──────────────────────────────────────────────────────────────
const SessionItem: React.FC<{
  item: Omit<ChatSession, 'messages'>;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}> = ({ item, isActive, onSelect, onDelete }) => {
  const cat = CAT[item.category];
  return (
    <TouchableOpacity
      style={[g.sessionItem, isActive && g.sessionItemActive]}
      onPress={onSelect}
      activeOpacity={0.72}
    >
      <View style={[g.sessionIcon, { backgroundColor: cat.color + '15' }]}>
        <MaterialCommunityIcons name={cat.icon} size={14} color={cat.color} />
      </View>

      <View style={{ flex: 1, gap: 3 }}>
        <Text
          style={[g.sessionTitle, isActive && { color: C.goldBright }]}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text style={g.sessionPreview} numberOfLines={1}>
          {item.preview}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={[g.catPill, { backgroundColor: cat.color + '15' }]}>
            <Text style={[g.catPillText, { color: cat.color }]}>
              {cat.label}
            </Text>
          </View>
          <Text style={g.sessionDate}>{fmtDate(item.updatedAt)}</Text>
        </View>
      </View>

      <TouchableOpacity
        onPress={onDelete}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <MaterialCommunityIcons name="close" size={13} color={C.textTertiary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// ChatScreen — main component
// ═══════════════════════════════════════════════════════════════════════════
const ChatScreen: React.FC = () => {
  const { owner } = useTransactions();
  const {state}=useLedger();
  const chatOwner=state.mode==='demo'?owner+':demo':owner;
  const SESSIONS_KEY = 'smartspend_sessions_v3:' + chatOwner;
  const ACTIVE_KEY = 'smartspend_active_v3:' + chatOwner;
  const { theme } = useTheme();
  setRuntimeChatTheme(theme);
  const insets = useSafeAreaInsets();
  const { width: SCREEN_W } = useWindowDimensions();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [loadingPhrase, setLoadingPhrase] = useState(LOADING_PHRASES[0]);
  const [showHistory, setShowHistory] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [headerH, setHeaderH] = useState(56);
  // Track if current session is "dirty" (has at least one user message sent)
  const [isSessionPersisted, setIsSessionPersisted] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const historySlide = useRef(new Animated.Value(-SCREEN_W * 0.84)).current;
  const historyAlpha = useRef(new Animated.Value(0)).current;
  const phraseIdx = useRef(0);
  // Ref to hold ephemeral session id (not yet saved)
  const pendingSessionRef = useRef<ChatSession | null>(null);

  // ─── Persistence ────────────────────────────────────────────────────────
  const saveSessions = useCallback(async (data: ChatSession[]) => {
    try {
      await secureSet(
  SESSIONS_KEY,
  data,
);
    } catch {}
  }, []);

  // Creates an ephemeral session (not saved until first user message)
  const createEphemeralSession = useCallback((): ChatSession => {
    const welcome: Message = {
      id: uuid.v4().toString(),
      role: 'ai',
      text: 'Ask me about your spending, savings, categories, subscriptions or anomalies.',
      timestamp: Date.now(),
    };
    const session: ChatSession = {
      id: uuid.v4().toString(),
      title: 'New chat',
      preview: welcome.text.slice(0, 64) + '…',
      category: 'summary',
      messages: [welcome],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    return session;
  }, []);

  const startNewChat = useCallback(
    (existing: ChatSession[]) => {
      const session = createEphemeralSession();
      pendingSessionRef.current = session;
      setActiveSessionId(session.id);
      setMessages(session.messages);
      setIsSessionPersisted(false);
      // NOTE: we do NOT add to sessions state or persist until user sends a message
    },
    [createEphemeralSession],
  );

  useEffect(() => {
    if (messages.length > 0) {
      flatListRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  useEffect(() => {
    (async () => {
      try {
        const parsed = await secureGet(SESSIONS_KEY,);
        const activeId = await AsyncStorage.getItem(ACTIVE_KEY);
        if (parsed) {
          const loaded: ChatSession[] = parsed;
          setSessions(loaded);
          const target = activeId
            ? loaded.find(s => s.id === activeId)
            : loaded[0];
          if (target) {
            setActiveSessionId(target.id);
            setMessages(target.messages);
            setIsSessionPersisted(true);
          } else {
            startNewChat(loaded);
          }
        } else {
          startNewChat([]);
        }
      } catch {
        startNewChat([]);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const persistUpdate = useCallback(
    (msgs: Message[], all: ChatSession[], sid: string) => {
      const next = all.map(s => {
        if (s.id !== sid) return s;
        const last = msgs[msgs.length - 1];
        return {
          ...s,
          title: deriveSessionTitle(msgs),
          preview: (last?.text?.slice(0, 64) ?? '') + '…',
          category: last?.meta?.insightType ?? s.category,
          messages: msgs,
          updatedAt: Date.now(),
        };
      });
      setSessions(next);
      saveSessions(next);
    },
    [saveSessions],
  );

  // ─── History drawer ──────────────────────────────────────────────────────
  const openHistory = useCallback(() => {
    setShowHistory(true);
    Animated.parallel([
      Animated.spring(historySlide, {
        toValue: 0,
        tension: 68,
        friction: 14,
        useNativeDriver: true,
      }),
      Animated.timing(historyAlpha, {
        toValue: 1,
        duration: 230,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const closeHistory = useCallback(() => {
    Animated.parallel([
      Animated.timing(historySlide, {
        toValue: -SCREEN_W * 0.84,
        duration: 290,
        useNativeDriver: true,
      }),
      Animated.timing(historyAlpha, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start(() => setShowHistory(false));
  }, [SCREEN_W]);

  const selectSession = useCallback(
    (session: ChatSession) => {
      setActiveSessionId(session.id);
      setMessages(session.messages);
      setIsSessionPersisted(true);
      pendingSessionRef.current = null;
      AsyncStorage.setItem(ACTIVE_KEY, session.id).catch(() => {});
      closeHistory();
    },
    [closeHistory],
  );

  const deleteSession = useCallback(
    (sid: string) => {
      setSessions(prev => {
        const next = prev.filter(s => s.id !== sid);
        saveSessions(next);
        if (sid === activeSessionId) {
          if (next.length > 0) {
            setActiveSessionId(next[0].id);
            setMessages(next[0].messages);
            setIsSessionPersisted(true);
          } else {
            startNewChat([]);
          }
        }
        return next;
      });
    },
    [activeSessionId, saveSessions, startNewChat],
  );

  // ─── Messaging ───────────────────────────────────────────────────────────
  const cyclePhrase = useCallback(() => {
    phraseIdx.current = (phraseIdx.current + 1) % LOADING_PHRASES.length;
    setLoadingPhrase(LOADING_PHRASES[phraseIdx.current]);
  }, []);

  const looksNonFinancial = (text: string) => {
    const query = text.toLowerCase();

    const obviousNonFinance = [
      'joke',
      'movie',
      'actor',
      'cricket',
      'football',
      'ipl',
      'politics',
      'election',
      'religion',
      'doctor',
      'medicine',
      'disease',
      'programming',
      'react native',
      'python',
      'java',
      'javascript',
      'hack',
      'malware',
      'virus',
    ];

    return obviousNonFinance.some(keyword => query.includes(keyword));
  };

  const sendMessage = useCallback(
    async (text: string) => {
      if (looksNonFinancial(text)) {
        Alert.alert(
          'Financial Assistant',
          'centfluence AI is designed for spending, income, savings and transaction analysis.',
        );
      }
      setInputText('');

      const userMsg: Message = {
        id: uuid.v4().toString(),
        role: 'user',
        text: text.trim(),
        timestamp: Date.now(),
      };

      let currentSessions = sessions;
      let currentSessionId = activeSessionId;

      // ── Lazy session creation: persist the ephemeral session on first message ──
      if (!isSessionPersisted && pendingSessionRef.current) {
        const s = pendingSessionRef.current;
        const sessionToSave: ChatSession = {
          ...s,
          title:
            text.trim().length <= 42
              ? text.trim()
              : text.trim().slice(0, 42) + '…',
        };
        const newSessions = [sessionToSave, ...sessions];
        setSessions(newSessions);
        saveSessions(newSessions);
        AsyncStorage.setItem(ACTIVE_KEY, sessionToSave.id).catch(() => {});
        currentSessions = newSessions;
        currentSessionId = sessionToSave.id;
        setIsSessionPersisted(true);
        pendingSessionRef.current = null;
      }

      if (!currentSessionId) return;

      const withUser = [...messages, userMsg];
      setMessages(withUser);
      persistUpdate(withUser, currentSessions, currentSessionId);
      setIsTyping(true);
      setLoadingPhrase(LOADING_PHRASES[0]);
      phraseIdx.current = 0;

      const timer = setInterval(cyclePhrase, 1100);

      try {
        const aiResponse = await fetchAIInsight(text);
        let suggestions: string[] = [];

        switch (aiResponse.insightType) {
          case 'merchant':
            suggestions = [
              'Category Breakdown',
              'Savings Summary',
              'How can I reduce spending?',
            ];
            break;
          case 'spending':
            suggestions = [
              'Top Merchants',
              'Savings Summary',
              'Show Categories',
            ];
            break;
          case 'savings':
            suggestions = [
              'Income Breakdown',
              'Expenses Breakdown',
              'Top Category',
            ];
            break;
          case 'income':
            suggestions = [
              'Top Income Sources',
              'Savings Summary',
              'Monthly Overview',
            ];
            break;
          default:
            suggestions = [
              'Top Merchants',
              'Category Breakdown',
              'Savings Summary',
            ];
        }

        const aiMsg: Message = {
          id: uuid.v4().toString(),
          role: 'ai',
          text: aiResponse.text,
          timestamp: Date.now(),
          suggestions,
          meta: {
            insightType: aiResponse.insightType,
            bars: aiResponse.bars || [],
            merchants: aiResponse.merchants || [],
            savingsTip: aiResponse.savingsTip,
            anomaly: aiResponse.anomaly,
          },
        };

        const final = [...withUser, aiMsg];
        setMessages(final);

        setSessions(prev => {
          const next = prev.map(s =>
            s.id === currentSessionId
              ? {
                  ...s,
                  title: deriveSessionTitle(final),
                  preview: aiResponse.text.slice(0, 64) + '…',
                  category: aiResponse.insightType ?? s.category,
                  messages: final,
                  updatedAt: Date.now(),
                }
              : s,
          );
          saveSessions(next);
          return next;
        });
      } catch (err) {
        const errorMsg: Message = {
          id: uuid.v4().toString(),
          role: 'ai',
          text: 'Unable to fetch insights right now. Check your connection and try again.',
          timestamp: Date.now(),
        };
        setMessages(prev => [...prev, errorMsg]);
      } finally {
        clearInterval(timer);
        setIsTyping(false);
      }
    },
    [
      messages,
      activeSessionId,
      sessions,
      isTyping,
      isSessionPersisted,
      persistUpdate,
      saveSessions,
      cyclePhrase,
    ],
  );

  // ─── Derived state ───────────────────────────────────────────────────────
  const allHistory = useMemo(() => {
    return sessions
      .map(({ id, title, preview, category, createdAt, updatedAt }) => ({
        id,
        title,
        preview,
        category,
        createdAt,
        updatedAt,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [sessions]);

  const activeSession = sessions.find(s => s.id === activeSessionId);
  const showWelcome = messages.length <= 1;

  if (isLoading) {
    return (
      <SafeAreaView style={g.safe}>
        <StatusBar barStyle={theme.statusBarStyle} backgroundColor={C.bg} />
        <View style={g.loadingcenter}>
          <View style={g.loadingLogo}>
            <MaterialCommunityIcons name="message-text-outline" size={28} color={C.gold} />
          </View>
          <Text style={g.loadingTitle}>centfluence</Text>
          <Text style={g.loadingText}>Initializing engine…</Text>
          <ActivityIndicator
            size="small"
            color={C.gold}
            style={{ marginTop: 20 }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const inputPaddingBottom = Math.max(insets.bottom, 12);
  return (
    <SafeAreaView style={g.safe} edges={['top', 'left', 'right']}>
      <StatusBar barStyle={theme.statusBarStyle} backgroundColor={C.bg} />

      {/* ── Drawer overlay ── */}
      {showHistory && (
        <Animated.View
          style={[g.drawerOverlay, { opacity: historyAlpha }]}
          pointerEvents="auto"
        >
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={closeHistory}
          />
        </Animated.View>
      )}

      {/* ── History drawer ── */}
      <Animated.View
        style={[
          g.drawer,
          {
            width: SCREEN_W * 0.84,
            paddingTop: insets.top + 12,
            transform: [{ translateX: historySlide }],
          },
        ]}
        pointerEvents={showHistory ? 'auto' : 'none'}
      >
        <View style={g.drawerHeader}>
          <View>
            <Text style={g.drawerTitle}>Conversations</Text>
            <Text style={g.drawerSub}>Your financial sessions</Text>
          </View>
          <TouchableOpacity
            style={g.newChatBtn}
            activeOpacity={0.82}
            onPress={() => {
              closeHistory();
              setTimeout(() => startNewChat(sessions), 310);
            }}
          >
            <MaterialCommunityIcons
              name="plus"
              size={12}
              color={C.textInverse}
            />
            <Text style={g.newChatBtnText}>New chat</Text>
          </TouchableOpacity>
        </View>
            
        <FlatList
          data={allHistory}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
          renderItem={({ item }) => {
            const real = sessions.find(s => s.id === item.id);
            return (
              <SessionItem
                item={item}
                isActive={item.id === activeSessionId}
                onSelect={() => (real ? selectSession(real) : closeHistory())}
                onDelete={() => real && deleteSession(item.id)}
              />
            );
          }}
          ListEmptyComponent={
            <View style={g.emptyHistoryWrap}>
              <MaterialCommunityIcons
                name="chat-outline"
                size={32}
                color={C.textTertiary}
              />
              <Text style={g.emptyHistory}>No conversations yet</Text>
              <Text style={g.emptyHistorySub}>
                Start chatting to see your history
              </Text>
            </View>
          }
        />
      </Animated.View>

      {/* ── Top header ── */}
      <View
        style={g.header}
        onLayout={e => setHeaderH(e.nativeEvent.layout.height)}
      >
        <View style={g.headerRow}>
          <TouchableOpacity
            style={g.iconBtn}
            onPress={openHistory}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="menu"
              size={18}
              color={C.textSecondary}
            />
          </TouchableOpacity>

          <View style={g.headerMid}>
            <View style={g.aiAvatarLg}>
              <MaterialCommunityIcons name="message-text-outline" size={16} color={C.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={g.headerName} numberOfLines={1}>
                {activeSession && activeSession.title !== 'New chat'
                  ? activeSession.title
                  : 'centfluence'}
              </Text>
              <View style={g.statusRow}>
                <PulseDot />
                <Text style={g.statusText}>Financial assistant</Text>
              </View>
            </View>
          </View>

          <View style={g.headerRight}>
            <View style={g.encBadge}>
              <MaterialCommunityIcons
                name="lock-outline"
                size={9}
                color={C.textTertiary}
              />
              <Text style={g.encText}>E2E</Text>
            </View>
            <TouchableOpacity
              style={[g.iconBtn, { borderColor: C.goldBorder }]}
              onPress={() => startNewChat(sessions)}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons
                name="plus-circle-outline"
                size={17}
                color={C.gold}
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* ── Content area ── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={headerH}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={m => m.id}
          renderItem={({ item }) => (
            <MessageBubble message={item} onSuggestionPress={sendMessage} />
          )}
          contentContainerStyle={g.msgList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            showWelcome ? (
              <View style={g.welcomeBlock}>
                <View style={g.welcomeAvatarXL}>
                  <MaterialCommunityIcons
                    name="message-text-outline"
                    size={30}
                    color={C.gold}
                  />
                </View>
                <Text style={g.welcomeTitle}>centfluence</Text>
                <Text style={g.welcomeSub}>
                  Personal financial intelligence
                </Text>
                <View style={g.welcomePillRow}>
                  <View style={g.welcomePill}>
                    <MaterialCommunityIcons
                      name="lock-outline"
                      size={10}
                      color={C.green}
                    />
                    <Text style={g.welcomePillText}>Private</Text>
                  </View>
                  <View style={g.welcomePill}>
                    <MaterialCommunityIcons
                      name="message-text-outline"
                      size={10}
                      color={C.purple}
                    />
                    <Text style={g.welcomePillText}>{state.mode==='demo'?'Demo data':'Manual entries'}</Text>
                  </View>
                  <View style={g.welcomePill}>
                    <MaterialCommunityIcons
                      name="flash-outline"
                      size={10}
                      color={C.gold}
                    />
                    <Text style={g.welcomePillText}>Real-time</Text>
                  </View>
                </View>
              </View>
            ) : null
          }
          ListFooterComponent={
            isTyping ? (
              <View style={[g.aiRow, { marginTop: 4 }]}>
                <View style={g.aiAvatarSm}>
                  <MaterialCommunityIcons
                    name="message-text-outline"
                    size={12}
                    color={C.gold}
                  />
                </View>
                <View style={g.aiCard}>
                  <WaveformLoader phrase={loadingPhrase} />
                </View>
              </View>
            ) : null
          }
        />

        {/* ── Quick prompts ── */}
        {showWelcome && (
          <View style={g.promptsWrap}>
            <Text style={g.promptsLabel}>Suggested questions</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={{
                gap: 8,
                flexDirection: 'row',
                paddingRight: 16,
              }}
            >
              {QUICK_PROMPTS.map(q => (
                <TouchableOpacity
                  key={q.label}
                  style={g.promptChip}
                  onPress={() => sendMessage(q.label)}
                  activeOpacity={0.76}
                >
                  <View
                    style={[
                      g.promptChipIcon,
                      { backgroundColor: C.gold + '20' },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={q.icon}
                      size={12}
                      color={C.gold}
                    />
                  </View>
                  <Text style={g.promptChipText}>{q.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Input bar ── */}
        <View style={[g.inputBar, { paddingBottom: inputPaddingBottom }]}>
          <View style={g.inputSep} />
          <View style={g.inputRow}>
            <View style={g.inputWrap}>
              <TextInput
                ref={inputRef}
                style={g.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder="Ask about spending, savings…"
                placeholderTextColor={C.textTertiary}
                multiline
                maxLength={500}
                keyboardAppearance="dark"
                returnKeyType="send"
                onSubmitEditing={() => sendMessage(inputText)}
              />
            </View>

            <TouchableOpacity
              style={[
                g.sendBtn,
                inputText.trim() && !isTyping ? g.sendBtnActive : g.sendBtnIdle,
              ]}
              onPress={() => sendMessage(inputText)}
              disabled={!inputText.trim() || isTyping}
              activeOpacity={0.82}
            >
              <MaterialCommunityIcons
                name={isTyping ? 'dots-horizontal' : 'send'}
                size={15}
                color={
                  inputText.trim() && !isTyping ? C.textInverse : C.textTertiary
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// Styles
// ═══════════════════════════════════════════════════════════════════════════
const create_g = () => StyleSheet.create({
  // Screen
  safe: { flex: 1, backgroundColor: C.bg },

  loadingcenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingLogo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.bgSurface,
    borderWidth: 1.5,
    borderColor: C.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  loadingTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: C.textPrimary,
    letterSpacing: 0.3,
  },
  loadingText: { fontSize: 12, color: C.textSecondary, letterSpacing: 0.3 },

  // Drawer overlay
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.78)',
    zIndex: 15,
  },

  // History drawer
  drawer: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: C.bgSurface,
    borderRightWidth: 0.5,
    borderRightColor: C.border,
    zIndex: 25,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  drawerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.textPrimary,
    letterSpacing: 0.1,
  },
  drawerSub: {
    fontSize: 10,
    color: C.textTertiary,
    marginTop: 2,
    letterSpacing: 0.3,
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: C.gold,
  },
  newChatBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: C.textInverse,
    letterSpacing: 0.2,
  },

  // Session items
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderSoft,
  },
  sessionItemActive: { backgroundColor: C.goldDim },
  sessionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTitle: { fontSize: 13, fontWeight: '500', color: C.textPrimary },
  sessionPreview: { fontSize: 10, color: C.textSecondary, lineHeight: 14 },
  sessionDate: { fontSize: 9, color: C.textTertiary },
  catPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  catPillText: { fontSize: 9, fontWeight: '600', letterSpacing: 0.3 },
  emptyHistoryWrap: { alignItems: 'center', paddingTop: 48, gap: 8 },
  emptyHistory: { fontSize: 13, color: C.textSecondary, fontWeight: '500' },
  emptyHistorySub: { fontSize: 11, color: C.textTertiary },

  // Header
  header: {
    backgroundColor: C.bg,
    borderBottomWidth: 0.5,
    borderBottomColor: C.border,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerMid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    paddingHorizontal: 8,
    minWidth: 0,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  aiAvatarLg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.bgElevated,
    borderWidth: 1.5,
    borderColor: C.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerName: {
    fontSize: 13,
    fontWeight: '600',
    color: C.goldText,
    letterSpacing: 0.15,
    flexShrink: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  pulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: C.green,
  },
  statusText: { fontSize: 9, color: C.green, letterSpacing: 0.5 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  encBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  encText: { fontSize: 9, color: C.textTertiary, letterSpacing: 0.5 },

  // Messages
  msgList: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },

  // Welcome
  welcomeBlock: { alignItems: 'center', paddingVertical: 36, gap: 10 },
  welcomeAvatarXL: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: C.bgSurface,
    borderWidth: 1.5,
    borderColor: C.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '300',
    color: C.textPrimary,
    letterSpacing: 0.5,
  },
  welcomeSub: { fontSize: 12, color: C.textSecondary, letterSpacing: 0.2 },
  welcomePillRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  welcomePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  welcomePillText: { fontSize: 10, color: C.textSecondary },

  // Quick prompts
  promptsWrap: { paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  promptsLabel: {
    fontSize: 9,
    color: C.textTertiary,
    letterSpacing: 1.2,
    fontWeight: '600',
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
  },
  promptChipIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promptChipText: { fontSize: 11, color: C.textSecondary, fontWeight: '400' },

  // User message
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  userBubble: {
    backgroundColor: C.gold,
    borderRadius: 20,
    borderBottomRightRadius: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  userText: {
    fontSize: 13,
    color: C.textInverse,
    lineHeight: 19,
    fontWeight: '500',
  },
  userTime: {
    fontSize: 9,
    color: C.textInverse,
    textAlign: 'right',
    marginTop: 4,
  },

  // AI message
  aiRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  aiAvatarSm: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.bgElevated,
    borderWidth: 1,
    borderColor: C.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 24,
  },
  insightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 0.5,
  },
  insightBadgeText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  aiCard: {
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
    borderRadius: 18,
    borderBottomLeftRadius: 5,
    padding: 14,
    flex: 1,
  },
  aiText: { fontSize: 13, color: C.textPrimary, lineHeight: 20 },
  aiTime: { fontSize: 9, color: C.textTertiary, marginTop: 10 },

  // Merchant chips
  merchantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: C.bgElevated,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: C.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  merchantDot: { width: 7, height: 7, borderRadius: 3.5 },
  merchantName: { fontSize: 11, fontWeight: '600', color: C.textPrimary },
  merchantMeta: { fontSize: 10, color: C.textSecondary, marginTop: 1 },

  // Category chart
  categoryCard: {
    backgroundColor: C.bgElevated,
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
    borderWidth: 0.5,
    borderColor: C.border,
    gap: 14,
  },
  categoryRow: { gap: 0 },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryLabel: { color: C.textPrimary, fontSize: 13, fontWeight: '500' },
  categoryAmount: { fontSize: 13, fontWeight: '700' },
  progressTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  categoryPercent: {
    color: C.textTertiary,
    fontSize: 11,
    marginTop: 5,
    textAlign: 'right',
  },

  // Anomaly card
  anomalyCard: {
    backgroundColor: C.redDim,
    borderWidth: 0.5,
    borderColor: C.redBdr,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  anomalyIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.red + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  anomalyRef: {
    fontSize: 11,
    color: C.red,
    fontWeight: '600',
    marginBottom: 3,
  },
  anomalyDesc: { fontSize: 12, color: C.textSecondary, lineHeight: 17 },
  anomalyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  anomalyAmt: { fontSize: 16, fontWeight: '700', color: C.red },
  reviewBtn: {
    backgroundColor: C.red + '22',
    borderWidth: 0.5,
    borderColor: C.red + '55',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  reviewBtnText: { fontSize: 11, color: C.red, fontWeight: '600' },

  // Savings pill
  savingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.greenDim,
    borderWidth: 0.5,
    borderColor: C.greenBdr,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 12,
  },
  savingsPillIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.green + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingsPillText: { fontSize: 12, color: C.green, fontWeight: '500', flex: 1 },

  // Semantic cards (income / subscriptions)
  semanticCard: {
    borderWidth: 0.5,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 8,
  },
  semanticCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  semanticIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  semanticCardTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  semanticCardText: { fontSize: 12, color: C.textPrimary, lineHeight: 18 },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  subName: { fontSize: 12, color: C.textPrimary },
  subAmount: { fontSize: 12, fontWeight: '700' },

  // Waveform loader
  waveRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  waveBars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 22 },
  waveBar: { width: 3, height: 18, borderRadius: 2, backgroundColor: C.gold },
  waveLabel: { fontSize: 11, color: C.textSecondary, fontStyle: 'italic' },

  // Suggestions
  suggestionContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 7,
  },
  suggestionChip: {
    backgroundColor: C.goldMuted,
    borderWidth: 0.5,
    borderColor: C.gold + '30',
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  suggestionContent: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  suggestionText: { color: C.gold, fontSize: 11, fontWeight: '600' },

  // Input bar
  inputBar: { backgroundColor: C.bg, paddingHorizontal: 14, paddingTop: 8 },
  inputSep: { height: 0.5, backgroundColor: C.border, marginBottom: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 9 },
  inputWrap: {
    flex: 1,
    backgroundColor: C.bgSurface,
    borderRadius: 26,
    borderWidth: 0.5,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 11 : 8,
    paddingBottom: Platform.OS === 'ios' ? 11 : 8,
    minHeight: 46,
    justifyContent: 'flex-start',
  },
  input: {
    fontSize: 13,
    color: C.textPrimary,
    maxHeight: 120,
    lineHeight: 20,
    padding: 0,
    margin: 0,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sendBtnActive: { backgroundColor: C.gold },
  sendBtnIdle: {
    backgroundColor: C.bgElevated,
    borderWidth: 0.5,
    borderColor: C.border,
  },
});
let g = create_g();

export default ChatScreen;
