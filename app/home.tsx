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
            <Text style={styles.greetingText}>Signed in as</Text>
            <Text style={styles.userName}>{user?.displayName || 'User'}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleSignOut}>
          <LogOut size={20} color="#FFFFFF" />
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
              <Eye size={32} color="#008069" />
            </View>
            <View style={styles.bannerTextContainer}>
              <Text style={styles.bannerTitle}>Write by blinking</Text>
              <Text style={styles.bannerDescription}>
                Short blink for a dot, long blink for a dash.
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Messages Section */}
        <View style={styles.conversationsHeader}>
          <Text style={styles.sectionTitle}>Messages</Text>
          <TouchableOpacity
            style={styles.newChatButton}
            onPress={() => router.push('/contacts')}
          >
            <Plus size={16} color="#008069" />
            <Text style={styles.newChatText}>New Chat</Text>
          </TouchableOpacity>
        </View>

        {isLoadingChats ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#008069" />
          </View>
        ) : userChats.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MessageSquare size={40} color="#D1D7DB" />
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.emptySubtitle}>
              Choose a contact to start a chat.
            </Text>
            <TouchableOpacity
              style={styles.browseContactsBtn}
              onPress={() => router.push('/contacts')}
            >
              <Users size={16} color="#FFFFFF" />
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
          <MessageSquare size={22} color="#008069" />
          <Text style={[styles.navText, styles.navTextActive]}>Chats</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/contacts')}
        >
          <Users size={22} color="#667781" />
          <Text style={styles.navText}>Contacts</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItemEye}
          onPress={() => router.push('/eye-detection')}
        >
          <Eye size={22} color="#667781" />
          <Text style={styles.navText}>Blink</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => router.push('/settings')}
        >
          <Settings size={22} color="#667781" />
          <Text style={styles.navText}>Settings</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 40 : 12,
    paddingBottom: 16,
    backgroundColor: '#008069',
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
    backgroundColor: '#00A884',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  greetingText: {
    color: '#FFFFFF',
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
    borderRadius: 8,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 16,
  },
  eyeBlinkBanner: {
    backgroundColor: '#F0F2F5',
    borderRadius: 8,
    padding: 18,
    marginBottom: 20,
    marginHorizontal: 16,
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
    backgroundColor: '#E9EDEF',
    justifyContent: 'center',
    alignItems: 'center',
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
    color: '#008069',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  bannerTitle: {
    color: '#111B21',
    fontSize: 19,
    fontWeight: '700',
  },
  bannerDescription: {
    color: '#667781',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  conversationsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  sectionTitle: {
    color: '#111B21',
    fontSize: 18,
    fontWeight: '700',
  },
  newChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E9EDEF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  newChatText: {
    color: '#008069',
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
  browseContactsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#008069',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 8,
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
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 14,
    marginBottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  chatAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E9EDEF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  chatAvatarText: {
    color: '#111B21',
    fontSize: 18,
    fontWeight: '700',
  },
  chatInfo: {
    flex: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E9EDEF',
    paddingBottom: 10,
  },
  chatHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  chatName: {
    color: '#111B21',
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  chatTime: {
    color: '#667781',
    fontSize: 11,
    marginLeft: 8,
  },
  chatLastMessage: {
    color: '#667781',
    fontSize: 13,
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
    borderTopWidth: 1,
    borderTopColor: '#E9EDEF',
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
    color: '#667781',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  navTextActive: {
    color: '#008069',
  },
  navItemEye: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
});

