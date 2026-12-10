import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { UserProfile } from '../types';
import { MessageSquare, Circle } from 'lucide-react-native';

interface ContactCardProps {
  contact: UserProfile;
  onPress: () => void;
  isOnline?: boolean;
}

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  onPress,
  isOnline = false,
}) => {
  const initial = contact.displayName ? contact.displayName.charAt(0).toUpperCase() : '?';

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      {/* Avatar with Online Badge */}
      <View style={styles.avatarContainer}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <View
          style={[
            styles.onlineBadge,
            { backgroundColor: isOnline ? '#22C55E' : '#64748B' },
          ]}
        />
      </View>

      {/* User Information */}
      <View style={styles.infoContainer}>
        <Text style={styles.displayName} numberOfLines={1}>
          {contact.displayName || 'Anonymous User'}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {contact.email}
        </Text>
        <Text style={[styles.statusText, { color: isOnline ? '#22C55E' : '#64748B' }]}>
          {isOnline ? 'Online now' : 'Offline'}
        </Text>
      </View>

      {/* Start Chat Action Button */}
      <View style={styles.actionButton}>
        <MessageSquare size={18} color="#6366F1" />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#151D32',
    borderRadius: 16,
    padding: 14,
    marginVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#151D32',
  },
  infoContainer: {
    flex: 1,
  },
  displayName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  email: {
    color: '#94A3B8',
    fontSize: 13,
    marginBottom: 2,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});

