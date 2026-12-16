import React, { useState } from 'react';
import { StyleSheet, View, ScrollView, Pressable, Alert, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { ThemedText } from '@/components/ThemedText';
import { useTheme } from '@/hooks/useTheme';
import { Spacing, BorderRadius } from '@/constants/theme';
import {
  buildTransactionsCsv,
  buildBackupJson,
  restoreBackupJson,
  clearAllData,
  toDateKey,
} from '@/lib/storage';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme, isDark } = useTheme();
  const [clearing, setClearing] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const shareTextFile = async (filename: string, content: string, mimeType: string) => {
    const uri = `${FileSystem.cacheDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Sharing not available', 'This device cannot share files.');
      return;
    }
    await Sharing.shareAsync(uri, { mimeType, dialogTitle: filename });
  };

  const handleExportCsv = async () => {
    try {
      Haptics.selectionAsync();
      const csv = await buildTransactionsCsv();
      await shareTextFile(`buildledger-transactions-${toDateKey()}.csv`, csv, 'text/csv');
    } catch (error) {
      console.error('Export failed:', error);
      Alert.alert('Export failed', 'Could not create the CSV file.');
    }
  };

  const handleBackup = async () => {
    try {
      Haptics.selectionAsync();
      const json = await buildBackupJson();
      await shareTextFile(`buildledger-backup-${toDateKey()}.json`, json, 'application/json');
    } catch (error) {
      console.error('Backup failed:', error);
      Alert.alert('Backup failed', 'Could not create the backup file.');
    }
  };

  const handleRestore = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const json = await FileSystem.readAsStringAsync(result.assets[0].uri);
      Alert.alert(
        'Restore backup',
        'This replaces ALL data currently in the app with the contents of the backup file.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              try {
                const counts = await restoreBackupJson(json);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert(
                  'Restored',
                  `${counts.transactions} transactions, ${counts.payments} payments and ${counts.workers} workers restored.`
                );
              } catch (error: any) {
                Alert.alert('Restore failed', error?.message ?? 'Could not read the backup file.');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('Restore failed:', error);
      Alert.alert('Restore failed', 'Could not open the selected file.');
    }
  };

  const handleClearData = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all transactions, payments, workers and saved estimates. Tip: make a backup first. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            setClearing(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            try {
              await clearAllData();
              Alert.alert('Success', 'All data has been cleared.');
            } catch (error) {
              console.error('Error clearing data:', error);
              Alert.alert('Error', 'Failed to clear data.');
            } finally {
              setClearing(false);
            }
          },
        },
      ]
    );
  };

  const SettingItem = ({
    icon,
    title,
    subtitle,
    onPress,
    danger = false,
  }: {
    icon: keyof typeof Feather.glyphMap;
    title: string;
    subtitle: string;
    onPress?: () => void;
    danger?: boolean;
  }) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.settingItem,
        { backgroundColor: theme.backgroundDefault },
        pressed && { opacity: 0.8 },
      ]}
    >
      <View style={[
        styles.settingIcon,
        { backgroundColor: danger ? `${theme.error}20` : `${theme.primary}20` },
      ]}>
        <Feather name={icon} size={20} color={danger ? theme.error : theme.primary} />
      </View>
      <View style={styles.settingContent}>
        <ThemedText type="body" style={[styles.settingTitle, danger && { color: theme.error }]}>
          {title}
        </ThemedText>
        <ThemedText type="small" style={{ color: theme.textSecondary }}>
          {subtitle}
        </ThemedText>
      </View>
      <Feather name="chevron-right" size={20} color={theme.textSecondary} />
    </Pressable>
  );

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={{
        paddingTop: headerHeight + Spacing.xl,
        paddingBottom: insets.bottom + Spacing.xl,
        paddingHorizontal: Spacing.lg,
      }}
      scrollIndicatorInsets={{ bottom: insets.bottom }}
    >
      <View style={[styles.profileCard, { backgroundColor: theme.backgroundDefault }]}>
        <View style={[styles.avatar, { backgroundColor: `${theme.primary}20` }]}>
          <Feather name="tool" size={32} color={theme.primary} />
        </View>
        <ThemedText type="h3">My Business</ThemedText>
        <ThemedText type="small" style={{ color: theme.textSecondary }}>
          Construction Company
        </ThemedText>
      </View>

      <ThemedText type="small" style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        PREFERENCES
      </ThemedText>

      <View style={styles.settingsGroup}>
        <SettingItem
          icon="globe"
          title="Currency"
          subtitle="Bangladeshi Taka (BDT, \u09F3)"
        />
        <SettingItem
          icon={isDark ? 'moon' : 'sun'}
          title="Appearance"
          subtitle={isDark ? 'Dark Mode' : 'Light Mode'}
        />
      </View>

      <ThemedText type="small" style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        DATA
      </ThemedText>

      <View style={styles.settingsGroup}>
        <SettingItem
          icon="download"
          title="Export Transactions"
          subtitle="Share all transactions as a CSV (opens in Excel)"
          onPress={handleExportCsv}
        />
        <SettingItem
          icon="upload-cloud"
          title="Backup Data"
          subtitle="Save everything to a file (Drive, WhatsApp, email)"
          onPress={handleBackup}
        />
        <SettingItem
          icon="download-cloud"
          title="Restore Backup"
          subtitle="Load data from a BuildLedger backup file"
          onPress={handleRestore}
        />
        <SettingItem
          icon="trash-2"
          title="Clear All Data"
          subtitle="Delete all transactions and workers"
          onPress={handleClearData}
          danger
        />
      </View>

      <ThemedText type="small" style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        ABOUT
      </ThemedText>

      <View style={styles.settingsGroup}>
        <SettingItem
          icon="info"
          title="About BuildLedger"
          subtitle={`Version ${appVersion}`}
        />
        <SettingItem
          icon="help-circle"
          title="Help & Support"
          subtitle="Get help with the app"
        />
      </View>

      <View style={styles.footer}>
        <Image
          source={require('../../assets/images/icon.png')}
          style={styles.footerIcon}
          resizeMode="contain"
        />
        <ThemedText type="small" style={{ color: theme.textSecondary }}>
          BuildLedger
        </ThemedText>
        <ThemedText type="caption" style={{ color: theme.textSecondary }}>
          Construction Financial Tracker
        </ThemedText>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  profileCard: {
    padding: Spacing['2xl'],
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  sectionLabel: {
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    marginTop: Spacing.lg,
  },
  settingsGroup: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    gap: 1,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  settingIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontWeight: '500',
    marginBottom: Spacing.xs,
  },
  footer: {
    alignItems: 'center',
    marginTop: Spacing['3xl'],
    paddingVertical: Spacing.xl,
  },
  footerIcon: {
    width: 48,
    height: 48,
    marginBottom: Spacing.sm,
    opacity: 0.6,
  },
});
