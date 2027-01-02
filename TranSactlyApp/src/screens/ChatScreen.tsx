import { useNotice } from '../components/Notice';
import AmbientLight from '../components/AmbientLight';
import { TypeSize } from '../theme/scale';
import {useLedger} from '../context/LedgerContext';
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
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import uuid from 'react-native-uuid';
import {useFocusEffect,useRoute} from '@react-navigation/native';
import { fetchAIInsight, getHistory, deleteThread } from '../services/api/chatApi';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../context/ThemeContext';
import { DarkColors, ThemeColors } from '../theme';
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
  source?: string;
  matchCount?: number;
  filters?: unknown;
  goal?: {kind:string; months:number};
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
  { label: 'Where did I spend most this month?' },
  { label: 'Show top merchants' },
  { label: 'Spending by category' },
  { label: 'How much income did I receive?' },
  { label: 'Show recent transactions' },
  { label: 'Find payments related to commuting' },
  { label: 'How much did I save?' },
  { label: 'Detect unusual spending' },
];

const CAT = {
  spending: { color: C.amber, label: 'Spending' },
  categories: { color: C.teal, label: 'Categories' },
  subscriptions: { color: C.purple, label: 'Subscriptions' },
  income: { color: C.green, label: 'Income' },
  savings: { color: C.green, label: 'Savings' },
  anomaly: { color: C.red, label: 'Anomaly' },
  merchant: { color: C.teal, label: 'Merchant' },
  summary: { color: C.gold, label: 'Summary' },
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
    style={{ marginTop: 16 }}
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
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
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
  const isUser = message.role === 'user';
  const { width } = useWindowDimensions();
  const meta = message.meta;
  const merchants = meta?.merchants ?? [];
  const bars = meta?.bars ?? [];
  const insightType = meta?.insightType;

  if (isUser) {
    return (
      <View style={g.userRow}>
        <View style={[g.userBubble, { maxWidth: width * 0.82 }]}>
          <Text style={g.userText}>{message.text}</Text>
          <Text style={g.userTime}>{fmtTime(message.timestamp)}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={g.aiRow}>
      <View style={{ flex: 1, gap: 8 }}>
        <View style={g.aiCard}>
          <Text selectable style={g.aiText}>{message.text}</Text>
          {message.source && (
            <Text style={g.aiTime}>
              Source &middot; {message.source}{message.matchCount != null ? " / " + message.matchCount + " matches" : ""}
            </Text>
          )}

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
    </View>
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

      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={[g.sessionTitle, isActive && { color: C.goldBright }]}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text style={g.sessionPreview} numberOfLines={1}>
          {item.preview}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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
  const {state}=useLedger();
  const {show, notice} = useNotice();
  const { theme } = useTheme();
  setRuntimeChatTheme(theme);
  const insets = useSafeAreaInsets();
  const { width: SCREEN_W } = useWindowDimensions();

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const route=useRoute<any>();
  useEffect(()=>{
    if(route.params?.eventId && route.params?.prompt)
      setInputText(old=>old || route.params.prompt);
  },[route.params]);
  const [isTyping, setIsTyping] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [headerH, setHeaderH] = useState(56);
  const flatListRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const historySlide = useRef(new Animated.Value(-SCREEN_W * 0.84)).current;
  const historyAlpha = useRef(new Animated.Value(0)).current;
  const selected = useRef<string|null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const [failed,setFailed] = useState(false);
  const choose = useCallback((session?:ChatSession)=>{
    selected.current = session?.id ?? '';
    setActiveSessionId(selected.current);
    setMessages(session?.messages ?? []);
  },[]);
  const startNewChat = () => {
    if (busy.current) return;
    setIsLoading(false);
    choose();
    setInputText('');
    inputRef.current?.focus();
  };
  const refresh = useCallback(async () => {
    const key = ++generation.current;
    try {
      const rows: {id:number;thread_id:string;created_at:string;role:string;content:string;insight?:(MessageMeta & Pick<Message,"source"|"matchCount"|"filters"|"goal">) | null}[] = await getHistory();
      if (key !== generation.current) return;
      const groups = new Map<string,ChatSession>();
      for (const row of rows) {
        const id = row.thread_id || 'legacy';
        const timestamp = Date.parse(row.created_at);
        const session: ChatSession = groups.get(id) ?? {id,createdAt:timestamp,updatedAt:timestamp,
          title:id==='legacy'?'Earlier chats':row.content.slice(0,52),preview:'',category:'summary',messages:[]};
        session.messages.push({id:String(row.id), text:row.content,timestamp,
          source:row.insight?.source, matchCount:row.insight?.matchCount, filters:row.insight?.filters, goal:row.insight?.goal,
          role:row.role==='user'?'user':'ai',meta:row.insight?.insightType ? row.insight : undefined});
        session.updatedAt=timestamp;
        session.category=row.insight?.insightType ?? session.category;
        session.preview=row.content.slice(0,80);
        groups.delete(id);
        groups.set(id,session);
      }
      const list=Array.from(groups.values()).reverse();
      if (rows.length && !rows[0].thread_id && busy.current) selected.current='legacy';
      for (const session of list) {
        const last = session.messages[session.messages.length-1];
        if (last?.goal?.kind==="target" && last.goal.months===1) last.suggestions = ["What about over 3 months?"];
        if (last?.filters) last.suggestions = ["What about last month?"];
      }
      setSessions(list);
      choose(selected.current===null ? list[0] : groups.get(selected.current));
      setFailed(false);
    } catch {
      if (key===generation.current) setFailed(true);
    } finally {
      if (key===generation.current) setIsLoading(false);
    }
  },[choose]);
  useFocusEffect(useCallback(()=>{
    if (!busy.current) void refresh();
  },[refresh]));
  useEffect(()=>()=>{generation.current++},[]);
  useEffect(()=>{
    if (!messages.length) return;
    const frame = requestAnimationFrame(()=>flatListRef.current?.scrollToEnd({animated:false}));
    return ()=>cancelAnimationFrame(frame);
  },[activeSessionId, messages.length]);
  const openHistory = useCallback(() => {
    if (busy.current) return;
    void refresh();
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

  const selectSession = (session:ChatSession)=>{
    choose(session);
    setInputText('');
    closeHistory();
  };
  const deleteSession = (id:string)=>{
    closeHistory();
    show('Delete this conversation on all devices?', 'Delete', async ()=>{
      if(busy.current) return;
      busy.current=true;
      generation.current++;
      try {
        await deleteThread(id);
        if (selected.current===id) choose();
        setSessions(prev=>prev.filter(item=>item.id!==id));
        await refresh();
      } catch { show('Could not delete this conversation.'); }
      finally { busy.current=false; }
    });
  };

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
      if (busy.current || !text.trim()) return;
      if (looksNonFinancial(text)) {
        show('Ask about spending, income, savings or budgets.');
        return;
      }
      setInputText('');

      const userMsg: Message = {
        id: uuid.v4().toString(),
        role: 'user',
        text: text.trim(),
        timestamp: Date.now(),
      };

      busy.current=true;
      generation.current++;
      const currentSessionId=(selected.current !== "legacy" && selected.current) || uuid.v4().toString();
      selected.current=currentSessionId;
      setActiveSessionId(currentSessionId);
      const withUser = currentSessionId === activeSessionId ? [...messages, userMsg] : [userMsg];
      setMessages(withUser);
      setIsTyping(true);
      setIsLoading(false);
      try {
        const aiResponse = await fetchAIInsight(text, currentSessionId);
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
          source:aiResponse.source, matchCount:aiResponse.matchCount, filters:aiResponse.filters, goal:aiResponse.goal,
          timestamp: Date.now(),
          suggestions: aiResponse.goal?.kind==="target" && aiResponse.goal.months===1
            ? ["What about over 3 months?"] : aiResponse.goal ? [] : aiResponse.filters ? ["What about last month?", ...suggestions.slice(0,2)] : suggestions,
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

      } catch (err) {
        const errorMsg: Message = {
          id: uuid.v4().toString(),
          role: 'ai',
          text: 'Unable to fetch insights right now. Check your connection and try again.',
          timestamp: Date.now(),
        };
        setMessages(prev => [...prev, errorMsg]);
      } finally {
        busy.current=false;
        setIsTyping(false);
      }
    },
    [activeSessionId, messages, show],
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
  const showWelcome = !isLoading && messages.length === 0;

  const inputPaddingBottom = 8;
  return (
    <SafeAreaView style={g.safe} edges={['top', 'left', 'right']}>
      <AmbientLight />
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
              setTimeout(() => startNewChat(), 310);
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

      <View style={{paddingHorizontal:16,paddingVertical:8,gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.border}} onLayout={e=>setHeaderH(e.nativeEvent.layout.height)}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text style={{flex:1,color:C.textPrimary,fontSize:20,fontWeight:'700'}} numberOfLines={1} adjustsFontSizeToFit>Assistant</Text>
          <TouchableOpacity disabled={isTyping} onPress={openHistory} style={{padding:8}}>
            <Text style={{color:C.textSecondary,fontSize:16}}>History</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={isTyping} onPress={startNewChat} style={{backgroundColor:C.bgSurface,borderWidth:1,borderColor:C.border,paddingHorizontal:16,paddingVertical:12,borderRadius:24}}>
            <Text style={{color:C.textPrimary,fontSize:12,fontWeight:'700'}}>New chat</Text>
          </TouchableOpacity>
        </View>
        {failed && <TouchableOpacity disabled={isTyping} onPress={refresh}><Text style={{color:C.gold}}>Couldn’t load history. Tap to retry.</Text></TouchableOpacity>}
        {!!activeSession && <Text numberOfLines={1} style={{color:C.textSecondary,fontSize:12}}>{state.mode==='demo'?'Demo':'Manual'} · {activeSession.title}</Text>}
      </View>
      {/* Content area ── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={headerH}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={m => m.id}
          renderItem={({ item, index }) => (
            <MessageBubble message={index===messages.length-1 ? item : {...item, suggestions:undefined}} onSuggestionPress={sendMessage} />
          )}
          contentContainerStyle={g.msgList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            showWelcome ? (
              <View style={{gap:16,paddingVertical:16}}>
                <Text style={{color:C.gold,fontSize:12,textAlign:'center',fontWeight:'600'}}>{state.mode==='demo'?'Demo data':'Manual entries'}</Text>
                <Text style={{color:C.textPrimary,fontSize:28,textAlign:'center',fontWeight:'600',letterSpacing:-0.8}}>What would you like to explore?</Text>
                <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:8}}>
                  <TouchableOpacity onPress={()=>{
                    const question = "How can I save \u20b910,000 next month?";
                    setInputText(question);
                    requestAnimationFrame(()=>{
                      inputRef.current?.focus();
                      const start = question.indexOf("10,000");
                      inputRef.current?.setSelection(start, start+6);
                    });
                  }} style={{paddingHorizontal:16,paddingVertical:10,minHeight:44,borderRadius:24,
                    backgroundColor:C.goldMuted,borderWidth:1,borderColor:C.goldBorder,justifyContent:'center'}}>
                    <Text style={{color:C.textPrimary,fontSize:TypeSize.body,fontWeight:'600'}}>Plan a savings goal</Text>
                  </TouchableOpacity>
                  {QUICK_PROMPTS.map(q=><TouchableOpacity key={q.label} onPress={()=>sendMessage(q.label)}
                    style={{paddingHorizontal:16,paddingVertical:10,minHeight:44,borderRadius:24,backgroundColor:C.bgSurface,borderWidth:1,borderColor:C.border,justifyContent:'center'}}>
                    <Text style={{color:C.textPrimary,fontSize:16,lineHeight:24,fontWeight:'500'}}>{q.label}</Text>
                  </TouchableOpacity>)}
                </View>
              </View>
            ) : null
          }
          ListFooterComponent={
            isTyping ? (
              <Text accessibilityLiveRegion="polite" style={g.aiTime}>Checking your account...</Text>
            ) : null
          }
        />

        {/* Input bar ── */}
        <View style={[g.inputBar, { paddingBottom: inputPaddingBottom }]}>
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
                keyboardAppearance={theme.statusBarStyle==='light-content'?'dark':'light'}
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
              accessibilityLabel="Send message"
              disabled={!inputText.trim() || isTyping}
              activeOpacity={0.82}
            >
              <MaterialCommunityIcons
                name='arrow-up'
                size={22}
                color={
                  inputText.trim() && !isTyping ? C.textInverse : C.textTertiary
                }
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
      {notice}
    </SafeAreaView>
  );
};

// ═══════════════════════════════════════════════════════════════════════════
// Styles
// ═══════════════════════════════════════════════════════════════════════════
const create_g = () => StyleSheet.create({
  // Screen
  safe: { flex: 1, backgroundColor: C.bg },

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
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  drawerTitle: {
    fontSize: TypeSize.body,
    fontWeight: '700',
    color: C.textPrimary,
    letterSpacing: 0.1,
  },
  drawerSub: {
    fontSize: TypeSize.caption,
    color: C.textTertiary,
    marginTop: 4,
    letterSpacing: 0.3,
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: C.gold,
  },
  newChatBtnText: {
    fontSize: TypeSize.caption,
    fontWeight: '700',
    color: C.textInverse,
    letterSpacing: 0.2,
  },

  // Session items
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: C.borderSoft,
  },
  sessionItemActive: { backgroundColor: C.goldDim },
  sessionTitle: { fontSize: TypeSize.caption, fontWeight: '500', color: C.textPrimary },
  sessionPreview: { fontSize: TypeSize.caption, color: C.textSecondary, lineHeight: 16 },
  sessionDate: { fontSize: TypeSize.caption, color: C.textTertiary },
  catPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5 },
  catPillText: { fontSize: TypeSize.caption, fontWeight: '600', letterSpacing: 0.3 },
  emptyHistoryWrap: { alignItems: 'center', paddingTop: 48, gap: 8 },
  emptyHistory: { fontSize: TypeSize.caption, color: C.textSecondary, fontWeight: '500' },
  emptyHistorySub: { fontSize: TypeSize.caption, color: C.textTertiary },

  // Header
  header: {
    backgroundColor: currentChatTheme.bgGlass,
    borderBottomWidth: 0.5,
    borderBottomColor: C.border,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerMid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingHorizontal: 8,
    minWidth: 0,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerName: {
    fontSize: TypeSize.body,
    fontWeight: '600',
    color: C.goldText,
    letterSpacing: 0.15,
    flexShrink: 1,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  pulseDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: C.green,
  },
  statusText: { fontSize: TypeSize.caption, color: C.green, letterSpacing: 0.5 },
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
    gap: 4,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  encText: { fontSize: TypeSize.caption, color: C.textTertiary, letterSpacing: 0.5 },

  // Messages
  msgList: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 16,
  },

  // Welcome
  welcomeBlock: { alignItems: 'center', backgroundColor:currentChatTheme.bgGlass, padding:24, borderRadius:24, marginTop:24, gap: 8 },
  welcomeTitle: {
    fontSize: TypeSize.heading,
    fontWeight: '700',
    color: C.textPrimary,
    letterSpacing: 0.5,
  },
  welcomeSub: { textAlign: 'center', fontSize: TypeSize.body, color: C.textSecondary, letterSpacing: 0.2 },
  welcomePillText: { fontSize: TypeSize.caption, color: C.textSecondary },

  // Quick prompts
  promptsWrap: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  promptsLabel: {
    fontSize: TypeSize.caption,
    color: C.textTertiary,
    letterSpacing: 1.2,
    fontWeight: '600',
  },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    backgroundColor: C.bgSurface,
    borderWidth: 0.5,
    borderColor: C.border,
  },
  promptChipText: { fontSize: TypeSize.caption, color: C.textSecondary, fontWeight: '400' },

  // User message
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  userBubble: {
    backgroundColor: C.bgSurface,
    borderColor: C.border, borderWidth: 1,
    borderRadius: 20,
    borderBottomRightRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  userText: {
    fontSize: TypeSize.body,
    color: C.textPrimary,
    lineHeight: 24,
    fontWeight: '500',
  },
  userTime: {
    fontSize: TypeSize.caption,
    color: C.textPrimary,
    textAlign: 'right',
    marginTop: 4,
  },

  // AI message
  aiRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  insightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 0.5,
  },
  insightBadgeText: { fontSize: TypeSize.caption, fontWeight: '700', letterSpacing: 0.5 },
  aiCard: { paddingVertical: 8 },
  aiText: { fontSize: TypeSize.body, color: C.textPrimary, lineHeight: 24 },
  aiTime: { fontSize: TypeSize.caption, color: C.textTertiary, marginTop: 8 },

  // Merchant chips
  merchantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.bgElevated,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: C.border,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  merchantDot: { width: 7, height: 7, borderRadius: 3.5 },
  merchantName: { fontSize: TypeSize.caption, fontWeight: '600', color: C.textPrimary },
  merchantMeta: { fontSize: TypeSize.caption, color: C.textSecondary, marginTop: 4 },

  // Category chart
  categoryCard: {
    backgroundColor: C.bgElevated,
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    borderWidth: 0.5,
    borderColor: C.border,
    gap: 16,
  },
  categoryRow: { gap: 0 },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryLabel: { color: C.textPrimary, fontSize: TypeSize.caption, fontWeight: '500' },
  categoryAmount: { fontSize: TypeSize.caption, fontWeight: '700' },
  progressTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  categoryPercent: {
    color: C.textTertiary,
    fontSize: TypeSize.caption,
    marginTop: 8,
    textAlign: 'right',
  },

  // Anomaly card
  anomalyCard: {
    backgroundColor: C.redDim,
    borderWidth: 0.5,
    borderColor: C.redBdr,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
  },
  anomalyIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: C.red + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  anomalyRef: {
    fontSize: TypeSize.caption,
    color: C.red,
    fontWeight: '600',
    marginBottom: 4,
  },
  anomalyDesc: { fontSize: TypeSize.caption, color: C.textSecondary, lineHeight: 16 },
  anomalyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  anomalyAmt: { fontSize: TypeSize.body, fontWeight: '700', color: C.red },
  reviewBtn: {
    backgroundColor: C.red + '22',
    borderWidth: 0.5,
    borderColor: C.red + '55',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  reviewBtnText: { fontSize: TypeSize.caption, color: C.red, fontWeight: '600' },

  // Savings pill
  savingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.greenDim,
    borderWidth: 0.5,
    borderColor: C.greenBdr,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginTop: 16,
  },
  savingsPillIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.green + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingsPillText: { fontSize: TypeSize.caption, color: C.green, fontWeight: '500', flex: 1 },

  // Semantic cards (income / subscriptions)
  semanticCard: {
    borderWidth: 0.5,
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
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
  semanticCardTitle: { fontSize: TypeSize.caption, fontWeight: '700', letterSpacing: 0.2 },
  semanticCardText: { fontSize: TypeSize.caption, color: C.textPrimary, lineHeight: 24 },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  subName: { fontSize: TypeSize.caption, color: C.textPrimary },
  subAmount: { fontSize: TypeSize.caption, fontWeight: '700' },

  // Suggestions
  suggestionContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 16,
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: C.goldMuted,
    borderWidth: 0.5,
    borderColor: C.gold + '30',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  suggestionContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  suggestionText: { color: C.gold, fontSize: TypeSize.caption, fontWeight: '600' },

  // Input bar
  inputBar: { paddingHorizontal: 16, paddingTop: 8 },
  inputRow: {
    flexDirection:'row', alignItems:'flex-end', gap:8, padding:6,
    paddingLeft:16, backgroundColor:C.bgSurface, borderRadius:28,
    borderWidth:1, borderColor:C.border,
  },
  inputWrap: { flex:1, minHeight:44, justifyContent:'center', paddingVertical:8 },
  input: {
    fontSize: TypeSize.body,
    color: C.textPrimary,
    maxHeight: 120,
    lineHeight: 24,
    padding: 0,
    margin: 0,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
