import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import AmbientLight from '../components/AmbientLight';
import { Font } from '../theme';
import { useNotice } from '../components/Notice';

const pages = [
  {
    title: 'Track your spending',
    copy: 'Start with sample transactions in Demo mode, or enter your own income and expenses in Manual mode.',
    label: 'Spent this month',
    amount: '₹18,420',
    detail: 'Income    ₹42,000',
    foot: 'Saved    ₹23,580',
    rows: [
      ['House rent', '₹12,000'],
      ['Groceries', '₹4,200'],
      ['Travel', '₹2,220'],
    ],
  },
  {
    title: 'Set a spending limit',
    copy: 'Choose a category and a deadline. Track what’s left and turn on email reminders when you want them.',
    label: 'Groceries remaining',
    amount: '₹1,800',
    detail: 'Monthly budget    ₹6,000',
    foot: 'Spent    ₹4,200',
    rows: [
      ['Week one', '₹1,600'],
      ['Week two', '₹1,400'],
      ['Week three', '₹1,200'],
    ],
  },
  {
    title: 'Ask about spending',
    copy: 'Ask the assistant about your purchases and savings. Sign in with the same Google account on the web to see your activity there.',
    label: 'Largest expense',
    amount: '₹12,000',
    detail: 'What did I spend most on?',
    foot: 'House rent',
    rows: [
      ['Monthly income', '₹42,000'],
      ['Expenses', '₹18,420'],
      ['Savings', '₹23,580'],
    ],
  },
];

export default function Onboarding() {
  const navigation = useNavigation<any>();
  const { theme: t } = useTheme();
  const { show, notice } = useNotice();
  const [index, setIndex] = useState(0);
  const page = pages[index];
  const finish = async () => {
    try {
      await AsyncStorage.setItem('onboarding_complete', 'true');
      navigation.replace('Login');
    } catch {
      show('Could not save setup. Try again.');
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <AmbientLight />
      <ScrollView
        contentContainerStyle={s.page}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.row}>
          <View style={s.brand}>
            <Image
              style={{ width: 32, height: 32 }}
              source={require('../assets/screenLogo.png')}
            />
            <Text style={[Font.displayM, { color: t.textPrimary }]}>
              centfluence
            </Text>
          </View>
          <Pressable onPress={finish} accessibilityRole="button" hitSlop={12}>
            <Text style={[Font.labelL, { color: t.gold }]}>Skip</Text>
          </Pressable>
        </View>
        <View style={s.preview}>
          <View style={s.back}>
            <Text style={[Font.labelM, { color: '#543411' }]}>
              {page.detail}
            </Text>
          </View>
          <View style={s.front}>
            <View style={s.row}>
              <Text style={[Font.labelL, s.light]}>{page.label}</Text>
              <Text style={[Font.caption, s.gold]}>Sample</Text>
            </View>
            <Text style={[Font.numXL, s.light]}>{page.amount}</Text>
            <Text style={[Font.bodyM, s.gold]}>{page.foot}</Text>
          </View>
          <View
            style={[
              s.list,
              {
                backgroundColor: t.bgGlass,
                borderColor: t.cardBorderHighlight,
              },
            ]}
          >
            {page.rows.map(([label, amount]) => (
              <View key={label} style={s.row}>
                <Text style={[Font.bodyM, { color: t.textSecondary }]}>
                  {label}
                </Text>
                <Text style={[Font.numS, { color: t.textPrimary }]}>
                  {amount}
                </Text>
              </View>
            ))}
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <View style={s.brand}>
            {pages.map((p, i) => (
              <Pressable
                key={p.title}
                accessibilityRole="button"
                accessibilityLabel={'Step ' + (i + 1)}
                accessibilityState={{ selected: i === index }}
                onPress={() => setIndex(i)}
                style={{ paddingVertical: 16, flex: 1 }}
              >
                <View
                  style={{
                    height: 4,
                    borderRadius: 4,
                    backgroundColor: i <= index ? t.gold : t.border,
                  }}
                />
              </Pressable>
            ))}
          </View>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={[Font.displayL, { color: t.textPrimary }]}
          >
            {page.title}
          </Text>
          <Text style={[Font.bodyL, { color: t.textSecondary }]}>
            {page.copy}
          </Text>
        </View>
        <View style={s.brand}>
          {index > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setIndex(index - 1)}
              style={[s.button, { backgroundColor: t.bgGlass }]}
            >
              <Text style={[Font.labelL, { color: t.textPrimary }]}>Back</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              index === pages.length - 1 ? finish() : setIndex(index + 1)
            }
            style={[s.button, { backgroundColor: t.textPrimary, flex: 1 }]}
          >
            <Text style={[Font.labelL, { color: t.bg }]}>
              {index === pages.length - 1 ? 'Get started' : 'Continue'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
      {notice}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: 'space-between',
    padding: 24,
    gap: 16,
    maxWidth: 520,
    alignSelf: 'center',
    width: '100%',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  preview: { marginTop: 8 },
  back: {
    backgroundColor: '#F4CC82',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 40,
  },
  front: {
    marginTop: -24,
    padding: 24,
    borderRadius: 24,
    backgroundColor: '#162D49',
    gap: 8,
  },
  list: { borderRadius: 24, borderWidth: 1, padding: 16, gap: 8, marginTop: 8 },
  light: { color: '#FFFFFF' },
  gold: { color: '#FFDF9E' },
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 24,
    borderRadius: 32,
  },
});
