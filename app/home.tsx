import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../src/store/useAuthStore';
import { useChatStore } from '../src/store/useChatStore';
import {
  Eye,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Plus,
  Clock,
  Sparkles,
} from 'lucide-react-native';
import { ChatSession } from '../src/types';

export default function HomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuthStore();
  const { userChats, isLoadingChats, subscribeUserConversations, openChatById } = useChatStore();

  useEffect(() => {
    if (!user) {
      router.replace('/login');
      return;
    }

    const unsubscribe = subscribeUserConversations(user.uid);
    return () => {
      unsubscribe();
    };
  }, [user]);

  const handleOpenChat = async (chat: ChatSession) => {
    if (!user) return;
    await openChatById(chat.id, user.uid);
    router.push({ pathname: '/chat/[id]', params: { id: chat.id } });
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/login');
  };

  const renderChatItem = ({ item }: { item: ChatSession }) => {
    if (!user) return null;
    const otherUid = item.participants.find((uid) => uid !== user.uid);
    const otherDetails = otherUid && item.participantDetails ? item.participantDetails[otherUid] : null;
    const recipientName = otherDetails ? otherDetails.displayName : 'Contact';
    const lastMsgText = item.lastMessage ? item.lastMessage.text : 'No messages yet';
    const timeStr = item.lastMessage
      ? new Date(item.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';

    return (
      <TouchableOpacity
        style={styles.chatCard}
        onPress={() => handleOpenChat(item)}
        activeOpacity={0.7}
      >
        <View style={styles.chatAvatar}>
          <Text style={styles.chatAvatarText}>{recipientName.charAt(0).toUpperCase()}</Text>
        </View>

        <View style={styles.chatInfo}>
          <View style={styles.chatHeaderRow}>
            <Text style={styles.chatName} numberOfLines={1}>
              {recipientName}
            </Text>
            {timeStr ? <Text style={styles.chatTime}>{timeStr}</Text> : null}
          </View>
          <Text style={styles.chatLastMessage} numberOfLines={1}>
            {lastMsgText}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          <View style={styles.userAvatar}>
            <Text style={styles.userAvatarText}>
              {user?.displayName ? user.displayName.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View>
            <Text style={styles.greetingText}>Hello,</Text>
            <Text style={styles.userName}>{user?.displayName || 'User'}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
          <LogOut size={20} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      <View style={styles.content}>
        {/* Prominent Eye Blink Mode Card */}
        <TouchableOpacity
          style={styles.eyeBlinkBanner}
          activeOpacity={0.8}
          onPress={() => router.push('/eye-detection')}
        >
          <View style={styles.bannerGlow}>
            <View style={styles.bannerIconCircle}>
              <Eye size={32} color="#22D3EE" />
            </View>
            <View style={styles.bannerTextContainer}>
              <View style={styles.bannerTagRow}>
                <Sparkles size={12} color="#22D3EE" />
                <Text style={styles.bannerTag}>COMPUTER VISION ACTIVE</Text>
              </View>
              <Text style={styles.bannerTitle}>Eye Blink Morse</Text>
              <Text style={styles.bannerDescription}>
                Short blink = Dot (•), Long blink = Dash (—). Real-time hands-free communication.
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Recent Conversations Section */}
        <View style={styles.conversationsHeader}>
          <Text style={styles.sectionTitle}>Recent Conversations</Text>
          <TouchableOpacity
            style={styles.newChatButton}
            onPress={() => router.push('/contacts')}
          >
            <Plus size={16} color="#22D3EE" />
            <Text style={styles.newChatText}>New Chat</Text>
          </TouchableOpacity>
        </View>

        {isLoadingChats ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#6366F1" />
          </View>
        ) : userChats.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MessageSquare size={40} color="#334155" />
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap "New Chat" or "Contacts" to start communicating via Morse code.
            </Text>
            <TouchableOpacity
              style={styles.browseContactsBtn}
              onPress={() => router.push('/contacts')}
            >
              <Users size={16} color="#FFF" />
              <Text style={styles.browseContactsText}>Find Contacts</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={userChats}
            keyExtractor={(item) => item.id}
            renderItem={renderChatItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Modern Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={[styles.navItem, styles.navItemActive]} onPress={() => {}}>
          <MessageSquare size={22} color="#6366F1" />
          <Text style={[styles.navText, styles.navTextActive]}>Chats</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/contacts')}
        >
          <Users size={22} color="#94A3B8" />
          <Text style={styles.navText}>Contacts</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItemEye}
          onPress={() => router.push('/eye-detection')}
        >
          <View style={styles.navEyeCircle}>
            <Eye size={24} color="#0B1020" />
          </View>
          <Text style={[styles.navText, { color: '#22D3EE', marginTop: 4 }]}>Blink</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/settings')}
        >
          <Settings size={22} color="#94A3B8" />
          <Text style={styles.navText}>Settings</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B1020',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 40 : 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  greetingText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  userName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#151D32',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  eyeBlinkBanner: {
    backgroundColor: '#151D32',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(99, 102, 241, 0.4)',
    marginBottom: 20,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  bannerGlow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  bannerIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(34, 211, 238, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#22D3EE',
  },
  bannerTextContainer: {
    flex: 1,
  },
  bannerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  bannerTag: {
    color: '#22D3EE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  bannerDescription: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  conversationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  newChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(34, 211, 238, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  newChatText: {
    color: '#22D3EE',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 14,
  },
  emptySubtitle: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  browseContactsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6366F1',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 20,
  },
  browseContactsText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 20,
  },
  chatCard: {
    backgroundColor: '#151D32',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.04)',
  },
  chatAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  chatAvatarText: {
    color: '#22D3EE',
    fontSize: 18,
    fontWeight: '700',
  },
  chatInfo: {
    flex: 1,
  },
  chatHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  chatTime: {
    color: '#64748B',
    fontSize: 11,
    marginLeft: 8,
  },
  chatLastMessage: {
    color: '#94A3B8',
    fontSize: 13,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#151D32',
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navItemActive: {
    //
  },
  navText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  navTextActive: {
    color: '#6366F1',
  },
  navItemEye: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
    flex: 1,
  },
  navEyeCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#22D3EE',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#22D3EE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
});

