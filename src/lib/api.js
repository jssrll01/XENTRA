import { supabase } from './supabase';

/*
 * DATA CONTRACT. Every backend call lives here. The SQL phase implements exactly these functions.
 * Every RPC returns jsonb: { ok: true, data: <payload> } or { ok: false, error: '<message>' }.
 *
 * get_my_profile()            -> { id, username, first_name, last_name, phone, avatar_url }
 * update_profile(p_first, p_last, p_username, p_phone) -> {}
 * set_avatar(p_url)           -> {}
 * home_summary()              -> { unread:{value,series[7]}, active:{..}, invites:{..}, scheduled:{..}, notifications:int }
 * list_notifications(p_limit) -> [{ id, type, title, body, link, read_at, created_at }]
 * mark_notifications_read(p_ids uuid[] | null) -> {}   (null = mark all)
 */

const NOT_READY = new Set(['PGRST202', 'PGRST205', '42883', '42P01']);

async function call(name, args = {}) {
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (error) {
      if (NOT_READY.has(error.code)) return { ok: false, notReady: true, error: 'The database is still being set up.' };
      return { ok: false, network: navigator.onLine === false || /fetch|network/i.test(error.message || ''), error: error.message || 'Request failed.' };
    }
    if (data && typeof data === 'object' && data.ok === false) return { ok: false, error: data.error || 'Request failed.' };
    const payload = data && typeof data === 'object' && 'data' in data ? data.data : data;
    return { ok: true, data: payload };
  } catch (e) {
    return { ok: false, network: true, error: 'Network problem. Check your connection and try again.' };
  }
}

export const getMyProfile = () => call('get_my_profile');
export const updateProfile = (p) => call('update_profile', { p_first: p.first, p_last: p.last, p_username: p.username, p_phone: p.phone || null });
export const setAvatar = (url) => call('set_avatar', { p_url: url });
export const homeSummary = () => call('home_summary');
export const listNotifications = (limit = 50) => call('list_notifications', { p_limit: limit });
export const markNotificationsRead = (ids = null) => call('mark_notifications_read', { p_ids: ids });
export const startDirect = (userId) => call('start_direct', { p_user: userId });
export const listConversations = () => cachedCall('conversations', () => call('list_conversations'));
export const listMessages = (cid, before = null, limit = 50) => {
  const run = () => call('list_messages', { p_conversation: cid, p_before: before, p_limit: limit });
  return before === null ? cachedCall('msgs:' + cid, run) : run();
};
export const sendMessage = (cid, body, clientId, replyTo = null) => call('send_message', { p_conversation: cid, p_body: body, p_client_id: clientId, p_reply_to: replyTo });
export const editMessage = (id, body) => call('edit_message', { p_id: id, p_body: body });
export const deleteMessage = (id) => call('delete_message', { p_id: id });
export const markRead = (cid) => call('mark_read', { p_conversation: cid });
export const toggleReaction = (id, emoji) => call('toggle_reaction', { p_message: id, p_emoji: emoji });
export const setFlags = (cid, f) => call('set_conversation_flags', { p_conversation: cid, ...f });
export const setMute = (cid, secs, unmute = false) => call('set_conversation_mute', { p_conversation: cid, p_seconds: secs, p_unmute: unmute });
export const deleteConversation = (cid) => call('delete_conversation_for_me', { p_conversation: cid });
export const exportConversation = (cid, fmt) => call('export_conversation', { p_conversation: cid, p_format: fmt });
export const togglePin = (id) => call('toggle_pin_message', { p_message: id });
export const listPins = (cid) => call('list_pins', { p_conversation: cid });
export const forwardMessage = (id, cid, clientId) => call('forward_message', { p_message: id, p_conversation: cid, p_client_id: clientId });
export const searchMessages = (cid, q) => call('search_messages', { p_conversation: cid, p_q: q });
export const scheduleMessage = (cid, body, at) => call('schedule_message', { p_conversation: cid, p_body: body, p_send_at: at });
export const listScheduled = (cid = null) => call('list_scheduled', { p_conversation: cid });
export const cancelScheduled = (id) => call('cancel_scheduled', { p_id: id });
export const createReminder = (note, at, cid = null, mid = null) => call('create_reminder', { p_note: note, p_remind_at: at, p_conversation: cid, p_message: mid });
export const listReminders = () => call('list_reminders');
export const cancelReminder = (id) => call('cancel_reminder', { p_id: id });
export const createPoll = (cid, q, options, multiple, clientId, anonymous, closesAt, context) => call('create_poll', { p_conversation: cid, p_question: q, p_options: options, p_multiple: multiple, p_client_id: clientId, p_anonymous: Boolean(anonymous), p_closes_at: closesAt || null, p_context: context || 'chat' });
export const votePoll = (pid, oid) => call('vote_poll', { p_poll: pid, p_option: oid });
export const closePoll = (pid) => call('close_poll', { p_poll: pid });
export const retractVote = (pid) => call('retract_vote', { p_poll: pid });
export const pollVoters = (pid) => call('poll_voters', { p_poll: pid });
export const listThread = (rid) => call('list_thread', { p_root: rid });
export const sendThreadReply = (rid, body, clientId) => call('send_thread_reply', { p_root: rid, p_body: body, p_client_id: clientId });
export const reserveUpload = (cid, name, mime, size) => call('reserve_upload', { p_conversation: cid, p_name: name, p_mime: mime, p_size: size });
export const releaseUpload = (id) => call('release_upload', { p_id: id });
export const getUploadQuota = () => call('get_upload_quota');
export const sendAttachment = (cid, path, name, mime, size, clientId, caption = null) => call('send_attachment', { p_conversation: cid, p_path: path, p_name: name, p_mime: mime, p_size: size, p_caption: caption || null, p_client_id: clientId });
export const getMyCode = () => call('get_my_code');
export const regenerateMyCode = () => call('regenerate_my_code');
export const lookupCode = (code) => call('lookup_code', { p_code: code });
export const sendContactRequest = (uid) => call('send_contact_request', { p_user: uid });
export const respondContactRequest = (id, accept) => call('respond_contact_request', { p_id: id, p_accept: accept });
export const cancelContactRequest = (id) => call('cancel_contact_request', { p_id: id });
export const removeContact = (uid) => call('remove_contact', { p_user: uid });
export const setFavorite = (uid, on) => call('set_favorite', { p_user: uid, p_on: on });
export const listLabels = () => call('list_labels');
export const createLabel = (name) => call('create_label', { p_name: name });
export const renameLabel = (id, name) => call('rename_label', { p_id: id, p_name: name });
export const deleteLabel = (id) => call('delete_label', { p_id: id });
export const blockUser = (uid) => call('block_user', { p_user: uid });
export const unblockUser = (uid) => call('unblock_user', { p_user: uid });
export const listBlocks = () => call('list_blocks');
export const listContacts = () => call('list_contacts');
export const listRequests = () => call('list_requests');
export const contactRelations = (ids) => call('contact_relations', { p_ids: ids });
export const mutualContacts = (uid) => call('mutual_contacts', { p_user: uid });
export const createGroup = (name, members, description) => call('create_group', { p_name: name, p_members: members, p_description: description || null });
export const updateGroup = (id, name, description, announcement) => call('update_group', { p_id: id, p_name: name, p_description: description, p_announcement: announcement });
export const setGroupAvatar = (id, url) => call('set_group_avatar', { p_id: id, p_url: url });
export const getGroup = (id) => call('get_group', { p_id: id });
export const listGroupMembers = (id) => call('list_group_members', { p_id: id });
export const previewGroup = (code) => call('preview_group', { p_code: code });
export const joinGroup = (code) => call('join_group', { p_code: code });
export const resetGroupInvite = (id) => call('reset_group_invite', { p_id: id });
export const setGroupInviteEnabled = (id, on) => call('set_group_invite_enabled', { p_id: id, p_on: on });
export const addGroupMembers = (id, users) => call('add_group_members', { p_id: id, p_users: users });
export const removeGroupMember = (id, uid) => call('remove_group_member', { p_id: id, p_user: uid });
export const leaveGroup = (id) => call('leave_group', { p_id: id });
export const setMemberRole = (id, uid, role) => call('set_member_role', { p_id: id, p_user: uid, p_role: role });
export const transferOwnership = (id, uid) => call('transfer_ownership', { p_id: id, p_user: uid });
export const createTeam = (name, description, mode, discoverable) => call('create_team', { p_name: name, p_description: description || null, p_join_mode: mode, p_discoverable: discoverable });
export const updateTeam = (id, name, description, mode, discoverable) => call('update_team', { p_id: id, p_name: name, p_description: description, p_join_mode: mode, p_discoverable: discoverable });
export const setTeamAvatar = (id, url) => call('set_team_avatar', { p_id: id, p_url: url });
export const getTeam = (id) => call('get_team', { p_id: id });
export const listMyTeams = () => call('list_my_teams');
export const discoverTeams = (q, category, size) => call('discover_teams', { p_q: q || null, p_category: category || null, p_size: size || null });
export const previewTeam = (code) => call('preview_team', { p_code: code });
export const joinTeam = (id) => call('join_team', { p_id: id });
export const joinTeamByCode = (code) => call('join_team_by_code', { p_code: code });
export const listJoinRequests = (team) => call('list_join_requests', { p_team: team });
export const respondJoinRequest = (id, accept) => call('respond_join_request', { p_id: id, p_accept: accept });
export const resetTeamInvite = (id) => call('reset_team_invite', { p_id: id });
export const setTeamInviteEnabled = (id, on) => call('set_team_invite_enabled', { p_id: id, p_on: on });
export const listTeamMembers = (team) => call('list_team_members', { p_team: team });
export const setTeamRole = (team, uid, role) => call('set_team_role', { p_team: team, p_user: uid, p_role: role });
export const transferTeamOwner = (team, uid) => call('transfer_team_owner', { p_team: team, p_user: uid });
export const leaveTeam = (team) => call('leave_team', { p_team: team });
export const kickMember = (team, uid) => call('kick_member', { p_team: team, p_user: uid });
export const banMember = (team, uid) => call('ban_member', { p_team: team, p_user: uid });
export const unbanMember = (team, uid) => call('unban_member', { p_team: team, p_user: uid });
export const listBans = (team) => call('list_bans', { p_team: team });
export const muteMember = (team, uid, on) => call('mute_member', { p_team: team, p_user: uid, p_on: on });
export const createChannel = (team, name, modsOnly) => call('create_channel', { p_team: team, p_name: name, p_mods_only: modsOnly });
export const updateChannel = (cid, name, modsOnly) => call('update_channel', { p_cid: cid, p_name: name, p_mods_only: modsOnly });
export const archiveChannel = (cid, on) => call('archive_channel', { p_cid: cid, p_on: on });
export const listChannels = (team) => call('list_channels', { p_team: team });
export const getChannelHead = (cid) => call('get_channel_head', { p_cid: cid });
export const conversationNames = (cid) => call('conversation_names', { p_cid: cid });
export const createPost = (team, body) => call('create_post', { p_team: team, p_body: body });
export const pinPost = (id, on) => call('pin_post', { p_id: id, p_on: on });
export const deletePost = (id) => call('delete_post', { p_id: id });
export const listPosts = (team) => call('list_posts', { p_team: team });
export const listTeamActivity = (team) => call('list_team_activity', { p_team: team });
export const getAnnouncement = () => call('get_announcement');
export const setPresence = (status, text, expires) => call('set_presence', { p_status: status, p_text: text || null, p_expires: expires || null });
export const pingPresence = () => call('ping_presence');
export const getMyPresence = () => call('get_my_presence');
export const getPresence = (ids) => call('get_presence', { p_ids: ids });
export const listDevices = () => call('list_devices');
export const removeDevice = (id) => call('remove_device', { p_id: id });
export const savePushSubscription = (endpoint, p256dh, auth, ua) => call('save_push_subscription', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_ua: ua || null });
export const removePushSubscription = (endpoint) => call('remove_push_subscription', { p_endpoint: endpoint });
export const checkUsername = (name) => call('username_available', { p_name: name });
export const markAllDelivered = () => call('mark_all_delivered');
export const getLinkPreview = (url) => call('get_link_preview', { p_url: url });
export const listReactors = (mid, emoji = null) => call('list_reactors', { p_message: mid, p_emoji: emoji });
export const searchAllMessages = (q) => call('search_all_messages', { p_q: q });
export const updateScheduledTime = (id, at) => call('update_scheduled_time', { p_id: id, p_send_at: at });
export const getDrafts = () => call('get_drafts');
export const setDraft = (cid, body) => call('set_draft', { p_conversation: cid, p_body: body });

export const getMyDetails = () => call('get_my_details');
export const setMyBanner = (url) => call('set_my_banner', { p_url: url || null });
export const setMyDetails = (bio, cover, accent) => call('set_my_details', { p_bio: bio || null, p_cover: cover || null, p_accent: accent || null });
export const getMyPrivacy = () => call('get_my_privacy');
export const setPrivacy = (settings) => call('set_privacy', { p_settings: settings });
export const usernameCooldown = () => call('username_cooldown');
export const logSignIn = (device) => call('log_signin', { p_device: device });
export const listMyActivity = (limit = 50) => call('list_my_activity', { p_limit: limit });
export const getPublicProfile = (username) => call('get_public_profile', { p_username: username });
export const searchPeopleRpc = (q) => call('search_people', { p_q: q });

export const toggleContactLabel = (uid, labelId, on) => call('toggle_contact_label', { p_user: uid, p_label: String(labelId), p_on: on });
export const setContactCategory = (uid, cat) => call('set_contact_category', { p_user: uid, p_category: cat || null });
export const listContactMeta = () => call('list_contact_meta');
export const acceptInvite = (code) => call('accept_invite', { p_code: code });

export const inviteToGroup = (id, uid) => call('invite_to_group', { p_id: id, p_user: uid });
export const listMyGroupInvites = () => call('list_my_group_invites');
export const respondGroupInvite = (id, accept) => call('respond_group_invite', { p_id: id, p_accept: accept });
export const setGroupJoinRules = (id, approval, days) => call('set_group_join_rules', { p_id: id, p_approval: approval, p_days: days });
export const getGroupRules = (id) => call('get_group_rules', { p_id: id });
export const respondGroupJoinRequest = (id, uid, accept) => call('respond_group_join_request', { p_id: id, p_user: uid, p_accept: accept });

export const setTeamRules = (id, rules) => call('set_team_rules', { p_id: id, p_rules: rules || null });
export const getTeamRules = (id) => call('get_team_rules', { p_id: id });
export const acceptTeamRules = (id) => call('accept_team_rules', { p_id: id });
export const awardTeamBadge = (id, uid, label) => call('award_team_badge', { p_id: id, p_user: uid, p_label: label });
export const removeTeamBadge = (id) => call('remove_team_badge', { p_id: id });
export const listTeamBadges = (team) => call('list_team_badges', { p_team: team });
export const muteMemberFor = (team, uid, minutes) => call('mute_member_for', { p_team: team, p_user: uid, p_minutes: minutes });
export const listTeamLog = (team) => call('list_team_log', { p_team: team });

export const setGroupPermissions = (id, p) => call('set_group_permissions', { p_id: id, p_send: p.send ?? null, p_edit_info: p.edit_info ?? null, p_add_members: p.add_members ?? null, p_pin: p.pin ?? null });

export const getTeamCategory = (id) => call('get_team_category', { p_id: id });
export const setTeamCategory = (id, category) => call('set_team_category', { p_id: id, p_category: category || null });
export const editPost = (id, body) => call('edit_post', { p_id: id, p_body: body });

export const listTeamRoles = (team) => call('list_team_roles', { p_team: team });
export const saveTeamRole = (team, id, name, p) => call('save_team_role', { p_team: team, p_id: id || null, p_name: name || null, p_edit: p.edit_posts ?? null, p_pin: p.pin_posts ?? null, p_del: p.delete_messages ?? null });
export const deleteTeamRole = (team, id) => call('delete_team_role', { p_team: team, p_id: id });
export const assignTeamRole = (team, uid, role) => call('assign_team_role', { p_team: team, p_user: uid, p_role: role || null });
export const listTeamMemberRoles = (team) => call('list_team_member_roles', { p_team: team });
export const getChannelPerms = (cid) => call('get_channel_perms', { p_cid: cid });
export const deleteChannelMessage = (id) => call('delete_channel_message', { p_id: id });


const CACHE = 'xentra-cache:';
async function cacheKey(name) {
  try {
    const { data } = await supabase.auth.getSession();
    const u = data && data.session && data.session.user;
    return u ? CACHE + u.id + ':' + name : null;
  } catch (e) { return null; }
}
async function cachedCall(name, run) {
  const r = await run();
  const k = await cacheKey(name);
  if (r.ok) {
    if (k) { try { localStorage.setItem(k, JSON.stringify(r.data)); } catch (e) { /* storage full */ } }
    return r;
  }
  if (r.network && k) {
    try {
      const v = localStorage.getItem(k);
      if (v) return { ok: true, data: JSON.parse(v), stale: true };
    } catch (e) { /* unreadable cache */ }
  }
  return r;
}

export const avatarCooldown = () => call('avatar_cooldown');

export const listAiDirectory = () => call('list_ai_directory');
export const getAiTool = (slug) => call('get_ai_tool', { p_slug: slug });

export const createOrg = (name, desc) => call('create_org', { p_name: name, p_description: desc || null });
export const listMyOrgs = () => call('list_my_orgs');
export const getOrg = (id) => call('get_org', { p_id: id });
export const updateOrg = (id, name, desc) => call('update_org', { p_id: id, p_name: name, p_description: desc || null });
export const setOrgLogo = (id, url) => call('set_org_logo', { p_id: id, p_url: url });
export const listOrgMembers = (org, q, role) => call('list_org_members', { p_org: org, p_q: q || null, p_role: role || null });
export const removeOrgMember = (org, user) => call('remove_org_member', { p_org: org, p_user: user });
export const leaveOrg = (org) => call('leave_org', { p_org: org });
export const transferOrg = (org, user) => call('transfer_org', { p_org: org, p_user: user });
export const setOrgMemberRole = (org, user, role) => call('set_org_member_role', { p_org: org, p_user: user, p_role: role });
export const createOrgInvite = (org, username, email, days) => call('create_org_invite', { p_org: org, p_username: username || null, p_email: email || null, p_days: days || null });
export const listOrgInvites = (org) => call('list_org_invites', { p_org: org });
export const revokeOrgInvite = (id) => call('revoke_org_invite', { p_id: id });
export const regenerateOrgCode = (org) => call('regenerate_org_code', { p_org: org });
export const setOrgInviteEnabled = (org, on) => call('set_org_invite_enabled', { p_org: org, p_on: on });
export const listMyOrgInvites = () => call('list_my_org_invites');
export const respondOrgInvite = (id, accept) => call('respond_org_invite', { p_id: id, p_accept: accept });
export const previewOrg = (code) => call('preview_org', { p_code: code });
export const acceptOrgPolicy = (org) => call('accept_org_policy', { p_org: org });
export const joinOrgByCode = (code) => call('join_org_by_code', { p_code: code });
export const listOrgJoinRequests = (org) => call('list_org_join_requests', { p_org: org });
export const respondOrgJoinRequest = (org, user, accept) => call('respond_org_join_request', { p_org: org, p_user: user, p_accept: accept });
export const listOrgRoles = (org) => call('list_org_roles', { p_org: org });
export const setOrgBuiltinPerms = (org, role, perms) => call('set_org_builtin_perms', { p_org: org, p_role: role, p_perms: perms });
export const saveOrgRole = (org, id, name, perms) => call('save_org_role', { p_org: org, p_id: id || null, p_name: name, p_perms: perms });
export const deleteOrgRole = (org, id) => call('delete_org_role', { p_org: org, p_id: id });
export const assignOrgRole = (org, user, role) => call('assign_org_role', { p_org: org, p_user: user, p_role: role || null });
export const listOrgAudit = (org, limit = 100) => call('list_org_audit', { p_org: org, p_limit: limit });
export const getOrgPolicy = (org) => call('get_org_policy', { p_org: org });
export const setOrgPolicy = (org, who, approval, domains, text) => call('set_org_policy', { p_org: org, p_who: who, p_approval: approval, p_domains: domains, p_text: text || null });
export const getOrgPolicyStats = (org) => call('get_org_policy_stats', { p_org: org });
export const postOrgAnnouncement = (org, title, body, pinned, publishAt, expiresAt) => call('post_org_announcement', { p_org: org, p_title: title, p_body: body, p_pinned: !!pinned, p_publish_at: publishAt || null, p_expires_at: expiresAt || null });
export const listOrgAnnouncements = (org) => call('list_org_announcements', { p_org: org });
export const markOrgAnnouncementRead = (id) => call('mark_org_announcement_read', { p_id: id });
export const pinOrgAnnouncement = (id, on) => call('pin_org_announcement', { p_id: id, p_on: on });
export const deleteOrgAnnouncement = (id) => call('delete_org_announcement', { p_id: id });
export const getOrgInvitePolicy = (id) => call('get_org_invite_policy', { p_id: id });
export const getChatHead = (cid) => call('get_chat_head', { p_cid: cid });
export const listTodos = () => call('list_todos');
export const addTodo = (text, due) => call('add_todo', { p_text: text, p_due: due || null });
export const updateTodo = (id, p) => call('update_todo', { p_id: id, p_text: p.text === undefined ? null : p.text, p_done: p.done === undefined ? null : p.done, p_due: p.due === undefined ? null : p.due, p_clear_due: p.clearDue === true });
export const deleteTodo = (id) => call('delete_todo', { p_id: id });
export const listEvents = (from, to) => call('list_events', { p_from: from, p_to: to });
export const addEvent = (title, starts, ends, note) => call('add_event', { p_title: title, p_starts: starts, p_ends: ends || null, p_note: note || null });
export const updateEvent = (id, title, starts, ends, note) => call('update_event', { p_id: id, p_title: title, p_starts: starts, p_ends: ends || null, p_note: note || null });
export const deleteEvent = (id) => call('delete_event', { p_id: id });
export const listNotes = () => call('list_notes');
export const getNote = (id) => call('get_note', { p_id: id });
export const addNote = (title, body) => call('add_note', { p_title: title, p_body: body });
export const updateNote = (id, title, body) => call('update_note', { p_id: id, p_title: title, p_body: body });
export const deleteNote = (id) => call('delete_note', { p_id: id });

export const deleteOrg = (org, confirm) => call('delete_org', { p_org: org, p_confirm: confirm });
export const deleteTeam = (team, confirm) => call('delete_team', { p_team: team, p_confirm: confirm });
export const deleteGroup = (cid, confirm) => call('delete_group', { p_conversation: cid, p_confirm: confirm });

export const listTrustedDevices = (device) => call('list_trusted_devices', { p_device: device || null });
export const revokeTrustedDevice = (id) => call('revoke_trusted_device', { p_id: id });
