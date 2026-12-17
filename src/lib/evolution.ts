import {
  computeTypingDelay,
  extractEvolutionError,
  extractSentMessageId,
  formatPhone,
  getInstanceToken,
  parseProxyUrl,
  type ConnectionStateResponse,
  type CreateInstanceResponse,
  type GroupParticipant,
  type WhatsAppGroup,
} from './evolution/client';
import {
  createInstance,
  deleteInstance,
  fetchInstances,
  getConnectionState,
  getPairingCode,
  getQRCode,
  logoutInstance,
} from './evolution/instance-lifecycle';
import {
  restartInstance,
  setInstanceProxy,
  setWebhook,
  updateProfileName,
  updateProfilePicture,
  updateProfileStatus,
} from './evolution/instance-settings';
import {
  markAsRead,
  sendMediaMessage,
  sendReaction,
  sendTextMessage,
} from './evolution/messaging';
import {
  sendAudioUrl,
  sendContactCard,
  sendLocationMessage,
  sendPollMessage,
  sendStatusUpdate,
  sendSticker,
} from './evolution/rich-messaging';
import {
  checkWhatsAppNumber,
  checkWhatsAppNumbers,
  fetchContactInfo,
  fetchGroupParticipants,
  fetchGroups,
  fetchGroupsWithParticipants,
  fetchUserAvatar,
  findChats,
  findMessages,
  getBase64Media,
} from './evolution/queries';

export type {
  ConnectionStateResponse,
  CreateInstanceResponse,
  GroupParticipant,
  WhatsAppGroup,
};

export {
  computeTypingDelay,
  extractEvolutionError,
  extractSentMessageId,
  parseProxyUrl,
};

export const evolutionApi = {
  getInstanceToken,
  createInstance,
  fetchInstances,
  getQRCode,
  getPairingCode,
  logoutInstance,
  deleteInstance,
  getConnectionState,
  sendTextMessage,
  sendMediaMessage,
  setWebhook,
  sendReaction,
  markAsRead,
  sendAudioUrl,
  sendSticker,
  sendStatusUpdate,
  updateProfileName,
  updateProfileStatus,
  updateProfilePicture,
  sendPollMessage,
  sendContactCard,
  sendLocationMessage,
  setInstanceProxy,
  restartInstance,
  fetchGroups,
  fetchGroupsWithParticipants,
  fetchGroupParticipants,
  fetchContactInfo,
  fetchUserAvatar,
  findChats,
  findMessages,
  getBase64Media,
  checkWhatsAppNumber,
  checkWhatsAppNumbers,
  formatPhone,
};
