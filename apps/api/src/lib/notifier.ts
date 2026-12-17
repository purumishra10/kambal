import { PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Notification, NotificationType } from '@blanket-run/shared';
import { ulid } from 'ulid';
import { getConfig } from './config.js';
import { getDocClient, tableName } from './db.js';
import { listUsers } from './repos.js';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  message: string;
  bundleId?: string;
}

export interface Notifier {
  notify(input: NotifyInput): Promise<Notification>;
  notifyVolunteers(input: Omit<NotifyInput, 'userId'>): Promise<void>;
}

export class InAppNotifier implements Notifier {
  async notify(input: NotifyInput): Promise<Notification> {
    const now = new Date().toISOString();
    const id = ulid();
    const item: Notification = {
      userId: input.userId,
      sk: `${now}#${id}`,
      notificationId: id,
      type: input.type,
      message: input.message,
      bundleId: input.bundleId,
      createdAt: now,
    };

    await getDocClient().send(
      new PutCommand({
        TableName: tableName('Notifications'),
        Item: item,
      }),
    );
    return item;
  }

  async notifyVolunteers(input: Omit<NotifyInput, 'userId'>): Promise<void> {
    const users = await listUsers();
    const volunteers = users.filter((u) => u.role === 'VOLUNTEER');
    await Promise.all(
      volunteers.map((v) =>
        this.notify({
          userId: v.userId,
          type: input.type,
          message: input.message,
          bundleId: input.bundleId,
        }),
      ),
    );
  }
}

export function getNotifier(): Notifier {
  const cfg = getConfig();
  if (cfg.notifierMode === 'sns') {
    // Phase 2 task 2.5 extends this with SnsNotifier; falls back to in-app row persistence until then.
    return new InAppNotifier();
  }
  return new InAppNotifier();
}
