// SourceConnectionCard Component
// Grid item for connecting health data sources

import React from 'react';
import { View, Text, StyleSheet, Switch } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../theme';
import { SourceConnection } from '../types';

interface SourceConnectionCardProps {
  source: SourceConnection;
  onToggle: (id: string, connected: boolean) => void;
}

export const SourceConnectionCard: React.FC<SourceConnectionCardProps> = ({
  source,
  onToggle,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>
        <Text style={styles.icon}>{source.icon}</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.name}>{source.name}</Text>
        {source.isConnected && source.lastSynced && (
          <Text style={styles.synced}>Last synced: {source.lastSynced}</Text>
        )}
      </View>
      <Switch
        value={source.isConnected}
        onValueChange={(value) => onToggle(source.id, value)}
        trackColor={{ false: colors.surfaceLight, true: colors.emerald + '40' }}
        thumbColor={source.isConnected ? colors.emerald : colors.textMuted}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  icon: {
    fontSize: 22,
  },
  content: {
    flex: 1,
  },
  name: {
    ...typography.bodyBold,
    color: colors.text,
  },
  synced: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
});