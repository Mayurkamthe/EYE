import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';
import { useChatStore } from '../src/store/useChatStore';
import { ContactCard } from '../src/components/ContactCard';
import { Search, Users, X } from 'lucide-react-native';
import { UserProfile } from '../src/types';

export default function ContactsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { contacts, fetchContacts, openChatWithUser } = useChatStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      loadContacts();
    }
  }, [user]);

  const loadContacts = async (queryText?: string) => {
    if (!user) return;
    setLoading(true);
    await fetchContacts(user.uid, queryText);
    setLoading(false);
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    loadContacts(text);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    loadContacts('');
  };

  const handleSelectContact = async (contact: UserProfile) => {
    if (!user) return;
    const chatId = await openChatWithUser(user, contact);
    router.push({ pathname: '/chat/[id]', params: { id: chatId } });
  };

  return (
    <View style={styles.container}>
      {/* Search Input Bar */}
      <View style={styles.searchBarContainer}>
        <Search size={18} color="#667781" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search registered contacts..."
          placeholderTextColor="#8696A0"
          value={searchQuery}
          onChangeText={handleSearchChange}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={handleClearSearch} style={styles.clearBtn}>
            <X size={16} color="#667781" />
          </TouchableOpacity>
        )}
      </View>

      {/* Contacts List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#008069" />
          <Text style={styles.loadingText}>Searching contacts...</Text>
        </View>
      ) : contacts.length === 0 ? (
        <View style={styles.centerContainer}>
          <Users size={44} color="#D1D7DB" />
          <Text style={styles.emptyTitle}>No contacts found</Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery
              ? `No users matched "${searchQuery}".`
              : 'Registered users will appear here automatically.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(item) => item.uid}
          renderItem={({ item }) => (
            <ContactCard
              contact={item}
              isOnline={item.isOnline}
              onPress={() => handleSelectContact(item)}
            />
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F2F5',
    borderRadius: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E9EDEF',
    marginBottom: 16,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#111B21',
    paddingVertical: 12,
    fontSize: 15,
  },
  clearBtn: {
    padding: 6,
  },
  listContent: {
    paddingBottom: 24,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    color: '#667781',
    marginTop: 12,
    fontSize: 14,
  },
  emptyTitle: {
    color: '#111B21',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
  },
  emptySubtitle: {
    color: '#667781',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});

