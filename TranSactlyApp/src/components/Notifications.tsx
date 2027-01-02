import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AppState,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useLedger } from '../context/LedgerContext';
import { useTheme } from '../context/ThemeContext';
import { apiClient } from '../services/api/client';
import {
  disablePush,
  enablePush,
  endpoint,
  listen,
  registered,
} from '../services/push';
import { useNotice } from './Notice';

const labels = {
  budgets: 'Budget alerts',
  insights: 'Spending insights',
  aiHighlights: 'Let Groq select highlights using category totals',
  savings: 'Savings progress',
  subscriptions: 'Subscription renewals',
  unusual: 'Unusual or duplicate expenses',
  weekly: 'Sunday summary',
  monthly: 'Monthly summary',
  daily: 'Daily reminder for manual entries',
  hideAmounts: 'Private lock screen',
};
type Rules = {
  enabled: boolean;
  consumed: number[];
  remaining: number[];
  daysBefore: number[];
  monthlyDay: number;
  completed: boolean;
  exceeded: boolean;
};
type Options = Record<keyof typeof labels, boolean> & {
  quietStart: number;
  quietEnd: number;
  reminderHour: number;
  savingsTarget: number;
  rules: Record<string, Rules>;
};
type Item = {
  id: string;
  kind: string;
  title: string;
  body: string;
  destination: string;
  budget?: string;
  read: boolean;
  created: string;
};
type Inbox = {
  options: Options;
  events: Item[];
  budgets: Record<string, string>;
  mode: string;
};
const defaults: Rules = {
  enabled: true,
  consumed: [50, 80, 100],
  remaining: [],
  daysBefore: [3],
  monthlyDay: 0,
  completed: true,
  exceeded: true,
};
const Center = createContext<{
  count: number;
  open: (budget?: string) => void;
}>({ count: 0, open: () => {} });
export const useNotifications = () => useContext(Center);

function BudgetRules({
  initial,
  save,
}: {
  initial: Rules;
  save: (r: Rules) => void;
}) {
  const { theme: t } = useTheme();
  const [draft, set] = useState({
    ...initial,
    consumed: initial.consumed.join(', '),
    remaining: initial.remaining.join(', '),
    daysBefore: initial.daysBefore.join(', '),
    monthlyDay: String(initial.monthlyDay || ''),
  });
  const [error, fail] = useState('');
  function submit() {
    function list(raw: string, min: number, max: number) {
      if (!raw.trim()) return [];
      const parts = raw.split(',').map(v => v.trim());
      if (
        parts.length > 10 ||
        parts.some(v => !/^\d+$/.test(v) || Number(v) < min || Number(v) > max)
      )
        throw Error();
      return Array.from(new Set(parts.map(Number)));
    }
    try {
      const days = list(draft.monthlyDay, 1, 31);
      if (days.length > 1) throw Error();
      save({
        ...draft,
        consumed: list(draft.consumed, 1, 100),
        remaining: list(draft.remaining, 0, 99),
        daysBefore: list(draft.daysBefore, 0, 3650),
        monthlyDay: days[0] || 0,
      });
      fail('');
    } catch {
      fail(
        'Check the ranges. Enter up to ten whole numbers separated by commas, or one monthly day.',
      );
    }
  }
  return (
    <View style={{ gap: 12 }}>
      {(
        [
          ['enabled', 'Alerts for this budget'],
          ['completed', 'End-of-period summary'],
          ['exceeded', 'Over budget'],
        ] as const
      ).map(([key, name]) => (
        <Row
          key={key}
          title={name}
          value={draft[key]}
          change={v => set({ ...draft, [key]: v })}
        />
      ))}
      <Text style={{ color: t.textSecondary }}>
        Use commas for multiple alerts. Clear a field to turn it off.
      </Text>
      {(
        [
          ['consumed', 'Consumed % (1–100)'],
          ['remaining', 'Remaining % (0–99)'],
          ['daysBefore', 'Days before deadline (0 means on the day)'],
          ['monthlyDay', 'Day of every month (1–31)'],
        ] as const
      ).map(([key, name]) => (
        <Field
          key={key}
          title={name}
          value={draft[key]}
          change={v => set({ ...draft, [key]: v })}
        />
      ))}
      <Text style={{ color: t.textSecondary }}>
        For an annual budget, enter 1 for a check-in on the first of each month.
        Shorter months use their last day.
      </Text>
      {!!error && <Text style={{ color: t.debit }}>{error}</Text>}
      <Button title="Save budget alerts" press={submit} />
    </View>
  );
}

function Button({ title, press }: { title: string; press: () => void }) {
  const { theme: t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={press}
      style={{ padding: 12, backgroundColor: t.goldMuted, borderRadius: 20 }}
    >
      <Text style={{ fontWeight: '600', color: t.gold, textAlign: 'center' }}>
        {title}
      </Text>
    </Pressable>
  );
}
function Row({
  title,
  value,
  change,
}: {
  title: string;
  value: boolean;
  change: (v: boolean) => void;
}) {
  const { theme: t } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 44,
      }}
    >
      <Text style={{ flex: 1, color: t.textPrimary, fontSize: 16 }}>
        {title}
      </Text>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={change}
        trackColor={{ true: t.gold }}
      />
    </View>
  );
}
function Field({
  title,
  value,
  change,
}: {
  title: string;
  value: string;
  change: (v: string) => void;
}) {
  const { theme: t } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.textSecondary }}>{title}</Text>
      <TextInput
        accessibilityLabel={title}
        value={value}
        maxLength={64}
        onChangeText={change}
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: t.border,
          padding: 12,
          color: t.textPrimary,
          fontSize: 16,
        }}
      />
    </View>
  );
}

function Settings({
  options,
  save,
}: {
  options: Options;
  save: (o: Options) => void;
}) {
  const { theme: t } = useTheme();
  const [draft, set] = useState(options);
  const [fields, edit] = useState({
    quietStart: String(options.quietStart),
    quietEnd: String(options.quietEnd),
    reminderHour: String(options.reminderHour),
    savingsTarget: String(options.savingsTarget),
  });
  const valid =
    [fields.quietStart, fields.quietEnd, fields.reminderHour].every(
      x => /^\d{1,2}$/.test(x) && Number(x) < 24,
    ) &&
    /^\d{1,8}(\.\d{1,2})?$/.test(fields.savingsTarget) &&
    Number(fields.savingsTarget) <= 99999999;
  return (
    <View style={{ gap: 10 }}>
      {(Object.keys(labels) as Array<keyof typeof labels>).map(k => (
        <Row
          key={k}
          title={labels[k]}
          value={draft[k]}
          change={v => set({ ...draft, [k]: v })}
        />
      ))}
      <Text style={{ color: t.textSecondary }}>
        Private notifications hide financial details outside the app. Turning
        this off allows amounts and budget names on your lock screen.
      </Text>
      <Text style={{ color: t.textSecondary }}>
        Hours are in India time (0–23). Equal start and end hours disable quiet
        time.
      </Text>
      {(
        [
          ['quietStart', 'Quiet from'],
          ['quietEnd', 'Quiet until'],
          ['reminderHour', 'Daily reminder hour'],
          ['savingsTarget', 'Monthly savings target in INR (0 disables)'],
        ] as const
      ).map(([k, name]) => (
        <Field
          key={k}
          title={name}
          value={fields[k]}
          change={v => edit({ ...fields, [k]: v })}
        />
      ))}
      <Text style={{ color: t.textSecondary }}>
        Savings progress is recorded income minus expenses for this calendar
        month. It resets each month.
      </Text>
      {valid ? (
        <Button
          title="Save preferences"
          press={() =>
            save({
              ...draft,
              quietStart: Number(fields.quietStart),
              quietEnd: Number(fields.quietEnd),
              reminderHour: Number(fields.reminderHour),
              savingsTarget: Number(fields.savingsTarget),
            })
          }
        />
      ) : (
        <Text style={{ color: t.debit }}>Check the hours and target.</Text>
      )}
    </View>
  );
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { state } = useLedger();
  const { theme: t } = useTheme();
  const nav = useNavigation<any>();
  const { show, notice } = useNotice();
  const [data, set] = useState<Inbox>();
  const [page, go] = useState<'inbox' | 'settings' | 'budget'>();
  const [budget, pick] = useState('');
  const [push, setPush] = useState(false);
  const [status, tell] = useState('');
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const n = ++seq.current;
    try {
      const res = (await apiClient.get<Inbox>(endpoint)).data;
      if (n !== seq.current || res.mode !== state.mode) return;
      set(res);
      fail(false);
      return res;
    } catch {
      if (n === seq.current) fail(true);
    }
  }, [state.mode, state.revision]);
  const open = useCallback(
    (id?: string) => {
      pick(id || '');
      tell('');
      go(id ? 'budget' : 'inbox');
      void load();
    },
    [load],
  );
  const read = useCallback(async (id: string) => {
    await apiClient.put(endpoint + '/read/' + id);
    set(
      old =>
        old && {
          ...old,
          events: old.events.map(e =>
            id === 'all' || e.id === id ? { ...e, read: true } : e,
          ),
        },
    );
  }, []);
  const visit = useCallback(
    (event: Item) => {
      void read(event.id).catch(() => show('Unable to mark as read.'));
      go(undefined);
      const screen = ['Home', 'Money', 'Filter', 'Chat'].includes(
        event.destination,
      )
        ? event.destination
        : 'Home';
      const prompt =
        event.kind === 'subscriptions'
          ? 'Show my subscriptions'
          : event.kind === 'savings'
          ? 'How can I increase savings?'
          : 'Review my spending habits';
      nav.navigate('MainTabs', {
        screen,
        params: { eventId: event.id, budgetId: event.budget, prompt },
      });
    },
    [nav, read, show],
  );
  useEffect(() => {
    void load();
    void registered()
      .then(v => setPush(!!v))
      .catch(() => {});
    const app = AppState.addEventListener('change', s => {
      if (s === 'active') void load();
    });
    let stop: (() => void) | undefined;
    try {
      stop = listen(
        async id => {
          const d = await load();
          const event = d?.events.find(e => e.id === id);
          if (event) visit(event);
          else open();
        },
        () => {
          void load();
          show('New Centfluence update', 'View', () => open());
        },
      );
    } catch {
      /* An unconfigured build still supports the inbox. */
    }
    return () => {
      seq.current++;
      stop?.();
      app.remove();
    };
  }, [load, visit, open, show]);
  async function toggle(v: boolean) {
    if (busy) return;
    wait(true);
    tell('');
    try {
      if (v) await enablePush();
      else await disablePush();
      setPush(v);
      tell(v ? 'Push notifications enabled.' : 'Push notifications disabled.');
    } catch {
      setPush(!!(await registered().catch(() => null)));
      tell(
        'Could not update push. Check Firebase setup, connection and notification permissions.',
      );
    } finally {
      wait(false);
    }
  }
  async function save(options: Options) {
    if (busy) return;
    wait(true);
    try {
      await apiClient.put(endpoint + '/preferences', options);
      set(old => old && { ...old, options });
      tell('Preferences saved.');
      go('inbox');
      void load();
    } catch {
      tell('Could not save preferences. Refresh and retry.');
    } finally {
      wait(false);
    }
  }
  const count = data?.events.filter(e => !e.read).length || 0;
  return (
    <Center.Provider value={{ count, open }}>
      {children}
      <Modal
        visible={!!page}
        animationType="slide"
        onRequestClose={() => go(undefined)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
          <View
            style={{
              padding: 16,
              gap: 8,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Button
              title={page === 'inbox' ? 'Close' : 'Back'}
              press={() => {
                tell('');
                go(page === 'inbox' ? undefined : 'inbox');
              }}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 20,
                fontWeight: '600',
                color: t.textPrimary,
              }}
            >
              {page === 'settings'
                ? 'Preferences'
                : page === 'budget'
                ? 'Budget alerts'
                : 'Notifications'}
            </Text>
          </View>
          <ScrollView
            key={page}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 16, gap: 16 }}
            refreshControl={
              <RefreshControl
                refreshing={false}
                onRefresh={() => void load()}
              />
            }
          >
            <Text style={{ color: t.textSecondary }}>
              {state.mode === 'demo' ? 'Demo data' : 'Manual entries'}{' '}
              {busy ? ' / Saving...' : ''}
            </Text>
            {!!status && (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: t.textPrimary }}
              >
                {status}
              </Text>
            )}
            {failed && (
              <Button title="Sync failed. Retry" press={() => void load()} />
            )}
            {data && page === 'inbox' && (
              <>
                <Button
                  title="Notification preferences"
                  press={() => {
                    tell('');
                    go('settings');
                  }}
                />
                {count > 0 && (
                  <Button
                    title="Mark all as read"
                    press={() =>
                      void read('all').catch(() => tell('Please retry.'))
                    }
                  />
                )}
                {!data.events.length && (
                  <Text style={{ color: t.textSecondary }}>
                    You're all caught up.
                  </Text>
                )}
                {data.events.map(e => (
                  <Pressable
                    key={e.id}
                    onPress={() => visit(e)}
                    style={{
                      padding: 16,
                      gap: 8,
                      borderRadius: 18,
                      backgroundColor: t.bgSurface,
                      borderWidth: 1,
                      borderColor: e.read ? t.border : t.gold,
                    }}
                  >
                    <Text
                      style={{
                        color: t.textPrimary,
                        fontWeight: e.read ? '500' : '700',
                        fontSize: 16,
                      }}
                    >
                      {e.title}
                    </Text>
                    <Text style={{ color: t.textSecondary, lineHeight: 22 }}>
                      {e.body}
                    </Text>
                    <Text style={{ color: t.textMuted, fontSize: 12 }}>
                      {new Date(e.created).toLocaleString()}{' '}
                      {e.read ? '' : ' / Unread'}
                    </Text>
                  </Pressable>
                ))}
              </>
            )}
            {data && page === 'settings' && (
              <>
                <Row title="Push on this device" value={push} change={toggle} />
                <Settings options={data.options} save={save} />
                <Text
                  style={{
                    fontSize: 18,
                    color: t.textPrimary,
                    fontWeight: '600',
                  }}
                >
                  Individual budgets
                </Text>
                {Object.entries(data.budgets).map(([id, name]) => (
                  <Button key={id} title={name} press={() => open(id)} />
                ))}
                {!Object.keys(data.budgets).length && (
                  <Text style={{ color: t.textSecondary }}>
                    Create a budget in Money to customize alerts.
                  </Text>
                )}
              </>
            )}
            {data &&
              page === 'budget' &&
              (data.budgets[budget] ? (
                <>
                  <Text style={{ fontSize: 18, color: t.textPrimary }}>
                    {data.budgets[budget]}
                  </Text>
                  {!data.options.budgets && (
                    <Text style={{ color: t.debit }}>
                      Budget alerts are off in Preferences.
                    </Text>
                  )}
                  <BudgetRules
                    key={budget}
                    initial={data.options.rules[budget] || defaults}
                    save={rules =>
                      save({
                        ...data.options,
                        rules: { ...data.options.rules, [budget]: rules },
                      })
                    }
                  />
                </>
              ) : (
                <Text style={{ color: t.textSecondary }}>
                  Budget unavailable. Pull down to refresh.
                </Text>
              ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
      {notice}
    </Center.Provider>
  );
}
