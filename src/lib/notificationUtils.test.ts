import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_ORGANIZATIONS, ROOT_ORG_ID } from '../data/organizationsData';
import { SEED_LETTERS, SEED_NEWS, SEED_PROGRAMS } from '../data/seedData';
import { buildLiveNotifications } from './notificationUtils';

test('buildLiveNotifications returns empty list when Firestore collections are purged', () => {
  const notifications = buildLiveNotifications({
    letters: [],
    programs: [],
    newsList: [],
    pendingUserApprovals: [],
    pendingBranchApprovals: [],
    isSuperAdmin: true,
    isPcAdmin: true,
    activeOrgId: ROOT_ORG_ID,
    organizations: INITIAL_ORGANIZATIONS,
  });

  assert.equal(notifications.length, 0);
});

test('buildLiveNotifications generates notifications from real letters and programs and tracks readIds', () => {
  const notifications = buildLiveNotifications({
    letters: SEED_LETTERS,
    programs: SEED_PROGRAMS,
    newsList: SEED_NEWS,
    isSuperAdmin: false,
    isPcAdmin: true,
    activeOrgId: ROOT_ORG_ID,
    organizations: INITIAL_ORGANIZATIONS,
    readIds: new Set([`notif-letter-${SEED_LETTERS[0].id}`]),
  });

  assert.ok(notifications.length > 0);
  const firstLetterNotif = notifications.find((n) => n.id === `notif-letter-${SEED_LETTERS[0].id}`);
  if (firstLetterNotif) {
    assert.equal(firstLetterNotif.isRead, true);
  }
  assert.ok(notifications.every((n) => !n.id.startsWith('ntf-')));
});

test('buildLiveNotifications scopes letters and programs for PAC/PR views', () => {
  const pacOnly = buildLiveNotifications({
    letters: SEED_LETTERS,
    programs: SEED_PROGRAMS,
    newsList: SEED_NEWS,
    isSuperAdmin: false,
    isPcAdmin: false,
    activeOrgId: 'pac-purworejo',
    organizations: INITIAL_ORGANIZATIONS,
  });

  for (const n of pacOnly) {
    assert.notEqual(n.type, 'news');
    assert.notEqual(n.type, 'system');
  }
});
