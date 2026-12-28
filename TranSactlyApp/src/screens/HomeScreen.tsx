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
  FlatList,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  Animated,
  RefreshControl,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { Buffer } from 'buffer';
import { parseSMSIntoTransactions } from '../services/readSms';
import { type InsightObject, type ComparisonPeriod } from '../utils/insights';
import TransactionCard from '../components/TransactionCard';
import { useTransactions } from '../context/TransactionContext';
import { useTheme } from '../context/ThemeContext';
import { downloadExcel } from '../services/api/exportApi';
import {
  checkSmsPermission,
  requestSmsPermission,
  type PermState,
} from '../services/smsPermissions';
import { fetchHomeData } from '../services/api/homeApi';
import { fetchInsights } from '../services/api/insightsApi';
import HomeHeader from '../components/home/HomeHeader';
import AIInsightsSection from '../components/home/AIInsightsSection';
import ChartsSection from '../components/home/ChartsSection';
import FloatingActionButton from '../components/home/FloatingActionButton';
import EmptyState from '../components/home/EmptyState';
import SecurityStatusCard from '../components/home/SecurityStatusCard';
import { Space, Font } from '../theme';

/** ₹12,34,567 (Indian digit grouping, no decimals) */
const formatINR = (value: number): string => {
  const n = Math.round(Number.isFinite(value) ? value : 0);
  return `${n < 0 ? '-' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`;
};

const PERIOD_LABEL: Record<ComparisonPeriod, string> = {
  month: 'in the last month',
  sixMonths: 'in the last 6 months',
  year: 'in the last year',
};

const getDateRange = (period: ComparisonPeriod) => {
  const end = new Date();
  const start = new Date();

  switch (period) {
    case 'month':
      start.setMonth(end.getMonth() - 1);
      break;
    case 'sixMonths':
      start.setMonth(end.getMonth() - 6);
      break;
    case 'year':
      start.setFullYear(end.getFullYear() - 1);
      break;
  }

  return { startDate: start.toISOString(), endDate: end.toISOString() };
};

const HomeScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<any>();
  const { transactions, setTransactions } = useTransactions();

  const [homeData, setHomeData] = useState<any>(null);
  const [insightsData, setInsightsData] = useState<any>(null);
  const [permState, setPermState] = useState<PermState>('checking');
  const [comparisonPeriod, setComparisonPeriod] =
    useState<ComparisonPeriod>('month');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const heroFade = useRef(new Animated.Value(0)).current;
  const heroSlide = useRef(new Animated.Value(16)).current;
  const homeRequestId = useRef(0);

  /* ───────────── Data loading ───────────── */

  const loadHomeData = useCallback(
    async (period: ComparisonPeriod, pageNum: number) => {
      // Ignore responses from outdated requests (fast period switching)
      const id = ++homeRequestId.current;
      try {
        const { startDate, endDate } = getDateRange(period);
        const data = await fetchHomeData(startDate, endDate, pageNum);
        if (id !== homeRequestId.current) return;

        setHomeData((prev: any) => {
          if (!prev || pageNum === 1) return data;
          return {
            ...data,
            recentTransactions: [
              ...new Map(
                [...prev.recentTransactions, ...data.recentTransactions].map(
                  (tx: any) => [tx.id, tx],
                ),
              ).values(),
            ],
          };
        });
        setHasError(false);
      } catch (e) {
        if (id === homeRequestId.current) setHasError(true);
      } finally {
        if (id === homeRequestId.current) {
          setLoadingMore(false);
          setInitialLoading(false);
        }
      }
    },
    [],
  );

  const loadInsights = useCallback(async (period: ComparisonPeriod) => {
    try {
      const { startDate, endDate } = getDateRange(period);
      const data = await fetchInsights(new Date(startDate), new Date(endDate));
      setInsightsData(data);
    } catch (e) {
      // Insights are secondary; the home error banner covers connectivity
    }
  }, []);

  // One effect owns home data. Changing period resets page in the same render,
  // so only one request goes out.
  useEffect(() => {
    loadHomeData(comparisonPeriod, page);
  }, [comparisonPeriod, page, loadHomeData]);

  useEffect(() => {
    loadInsights(comparisonPeriod);
  }, [comparisonPeriod, loadInsights]);

  const handlePeriodChange = useCallback((period: ComparisonPeriod) => {
    setComparisonPeriod(period);
    setPage(1);
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setPage(1);
    await Promise.all([
      loadHomeData(comparisonPeriod, 1),
      loadInsights(comparisonPeriod),
    ]);
    setRefreshing(false);
  }, [comparisonPeriod, loadHomeData, loadInsights]);

  const handleEndReached = useCallback(() => {
    if (loadingMore || initialLoading || !homeData?.pagination?.hasMore) return;
    setLoadingMore(true);
    setPage(prev => prev + 1);
  }, [loadingMore, initialLoading, homeData]);

  /* ───────────── Export ───────────── */

  const handleExportExcel = useCallback(async () => {
    try {
      const { startDate, endDate } = getDateRange(comparisonPeriod);
      const file = await downloadExcel(new Date(startDate), new Date(endDate));
      const base64 = Buffer.from(file).toString('base64');
      const path = `${RNFS.DownloadDirectoryPath}/centfluence_Transactions.xlsx`;

      await RNFS.writeFile(path, base64, 'base64');
      await Share.open({
        url: `file://${path}`,
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    } catch (e: any) {
      // Share.open rejects when the user simply closes the sheet
      if (e?.message?.includes('User did not share')) return;
      Alert.alert(
        'Export failed',
        'We could not create your report. Check your connection and try again.',
      );
    }
  }, [comparisonPeriod]);

  /* ───────────── SMS + permissions ───────────── */

  useEffect(() => {
    const init = async () => {
      const state = await checkSmsPermission();
      if (state === 'idle') {
        setPermState(await requestSmsPermission());
      } else {
        setPermState(state);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (permState !== 'granted' || transactions.length > 0) return;
    (async () => {
      try {
        const parsed = await parseSMSIntoTransactions();
        if (parsed.length > 0) setTransactions(parsed);
      } catch (e) {
        // SMS parsing failure should not block the dashboard
      }
    })();
  }, [permState]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRequestPermission = useCallback(async () => {
    if (permState === 'denied') {
      Linking.openSettings();
      return;
    }
    setPermState('checking');
    setPermState(await requestSmsPermission());
  }, [permState]);

  /* ───────────── Entrance animation ───────────── */

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroFade, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(heroSlide, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [heroFade, heroSlide]);

  /* ───────────── Derived data ───────────── */

  const dashboardStats = useMemo(
    () => ({
      income: homeData?.totalIncome ?? 0,
      spending: homeData?.totalExpenses ?? 0,
      savings: homeData?.totalSavings ?? 0,
      savingsRate: homeData?.totalIncome
        ? (homeData.totalSavings / homeData.totalIncome) * 100
        : 0,
      transactionCount: homeData?.recentTransactions?.length ?? 0,
    }),
    [homeData],
  );

  const spendingCategories = useMemo(
    () =>
      (homeData?.categoryBreakdown ?? []).map((item: any) => ({
        name: item.category,
        amount: item.amount,
        percent: item.percent ?? 0,
      })),
    [homeData],
  );

  const earningData = useMemo(() => homeData?.monthlyTrend ?? [], [homeData]);

  const currentInsights = useMemo<InsightObject[]>(() => {
    if (!insightsData) return [];

    const list: InsightObject[] = [
      {
        icon: 'cash',
        text: `Income ${formatINR(insightsData.totalIncome)}`,
        change: '',
        changePercent: 0,
        category: 'Income',
        type: 'info',
      },
      {
        icon: 'credit-card',
        text: `Spent ${formatINR(insightsData.totalExpenses)}`,
        change: '',
        changePercent: 0,
        category: 'Spending',
        type: 'warn',
      },
      {
        icon: 'piggy-bank',
        text: `Saved ${formatINR(insightsData.totalSavings)}`,
        change: '',
        changePercent: 0,
        category: 'Savings',
        type: insightsData.totalSavings < 0 ? 'alert' : 'info',
      },
    ];

    const top = homeData?.categoryBreakdown?.[0];
    if (homeData?.topCategory && top) {
      list.push({
        icon: 'trending-up',
        text: `${homeData.topCategory} is your biggest expense`,
        change: formatINR(top.amount),
        changePercent: top.percent ?? 0,
        category: homeData.topCategory,
        type: (top.percent ?? 0) > 50 ? 'alert' : 'warn',
      });
    }
    return list;
  }, [insightsData, homeData]);

  /* ───────────── List pieces ───────────── */

  const txCount = homeData?.recentTransactions?.length ?? 0;

  // Passed as an element (not a function) so the header never remounts on re-render
  const header = useMemo(
    () => (
      <View>
        <HomeHeader
          dashboardStats={dashboardStats}
          homeData={homeData}
          heroFade={heroFade}
          heroSlide={heroSlide}
          onExportExcel={handleExportExcel}
          periodLabel={PERIOD_LABEL[comparisonPeriod]}
        />

        {hasError && (
          <TouchableOpacity
            onPress={handleRefresh}
            activeOpacity={0.8}
            style={[
              styles.errorBanner,
              { backgroundColor: theme.debitBg, borderColor: theme.dangerMuted },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Retry loading data"
          >
            <Text style={[styles.errorText, { color: theme.debit }]}>
              Couldn’t refresh your data. Tap to try again.
            </Text>
          </TouchableOpacity>
        )}

        <AIInsightsSection
          insights={currentInsights}
          period={comparisonPeriod}
          onPeriodChange={handlePeriodChange}
        />
        <ChartsSection
          spendingCategories={spendingCategories}
          earningData={earningData}
          homeData={homeData}
          hasTransactions={txCount > 0}
          permState={permState}
          transactionCount={txCount}
        />
      </View>
    ),
    [
      dashboardStats,
      homeData,
      heroFade,
      heroSlide,
      handleExportExcel,
      comparisonPeriod,
      hasError,
      handleRefresh,
      handlePeriodChange,
      currentInsights,
      spendingCategories,
      earningData,
      txCount,
      permState,
      theme,
    ],
  );

  const footer = useMemo(() => {
    if (permState !== 'granted') {
      return (
        <EmptyState permState={permState} onRequest={handleRequestPermission} />
      );
    }
    if (!initialLoading && txCount === 0) {
      return (
        <EmptyState
          message="No transactions found in your SMS inbox yet."
          icon="inbox-outline"
        />
      );
    }
    return (
      <View>
        {loadingMore && (
          <ActivityIndicator
            style={styles.loadingMore}
            color={theme.accent}
          />
        )}
        <SecurityStatusCard />
        <View style={{ height: Space.s40 }} />
      </View>
    );
  }, [
    permState,
    initialLoading,
    txCount,
    loadingMore,
    theme,
    handleRequestPermission,
  ]);

  /* ───────────── Render ───────────── */

  const showSpinner = permState === 'checking' || (initialLoading && !homeData);

  if (showSpinner && !hasError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <StatusBar barStyle={theme.statusBarStyle} backgroundColor={theme.bg} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={theme.statusBarStyle} backgroundColor={theme.bg} />
      <FlatList
        data={homeData?.recentTransactions ?? []}
        keyExtractor={item => item.id.toString()}
        renderItem={({ item }) => <TransactionCard transaction={item} />}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
            progressBackgroundColor={theme.bgCard}
          />
        }
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.5}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={5}
        updateCellsBatchingPeriod={50}
      />

      <FloatingActionButton onPress={() => navigation.navigate('Chat')} />
    </SafeAreaView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingBottom: 96 },
  loadingMore: { paddingVertical: Space.lg },
  errorBanner: {
    marginHorizontal: Space.lg,
    marginTop: Space.md,
    paddingHorizontal: Space.lg,
    paddingVertical: Space.md,
    borderRadius: 14,
    borderWidth: 1,
  },
  errorText: { ...Font.labelL },
});