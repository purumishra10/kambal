import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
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

export interface SnsPublisher {
  send(command: PublishCommand): Promise<unknown>;
}

/**
 * Wraps InAppNotifier so in-app Notifications rows are always written to DynamoDB,
 * while also publishing alerts to the configured AWS SNS topic.
 */
export class SnsNotifier implements Notifier {
  private readonly inApp: InAppNotifier;
  private readonly topicArn: string;
  private readonly sns: SnsPublisher;

  constructor(opts: {
    topicArn: string;
    region?: string;
    snsClient?: SnsPublisher;
    inApp?: InAppNotifier;
  }) {
    this.topicArn = opts.topicArn;
    this.inApp = opts.inApp ?? new InAppNotifier();
    this.sns = opts.snsClient ?? new SNSClient({ region: opts.region || getConfig().awsRegion });
  }

  private async publishToTopic(payload: {
    type: NotificationType;
    message: string;
    userId?: string;
    bundleId?: string;
  }): Promise<void> {
    const attributes: Record<string, { DataType: string; StringValue: string }> = {
      type: { DataType: 'String', StringValue: payload.type },
    };
    if (payload.userId) {
      attributes.userId = { DataType: 'String', StringValue: payload.userId };
    }
    if (payload.bundleId) {
      attributes.bundleId = { DataType: 'String', StringValue: payload.bundleId };
    }

    const rawSubject = `Kambal - ${payload.type.replace(/_/g, ' ')}`;
    const asciiSubject =
      rawSubject.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 100) || 'Kambal Alert';

    await this.sns.send(
      new PublishCommand({
        TopicArn: this.topicArn,
        Subject: asciiSubject,
        Message: payload.message,
        MessageAttributes: attributes,
      }),
    );
  }

  async notify(input: NotifyInput): Promise<Notification> {
    const notification = await this.inApp.notify(input);
    await this.publishToTopic({
      type: input.type,
      message: input.message,
      userId: input.userId,
      bundleId: input.bundleId,
    });
    return notification;
  }

  async notifyVolunteers(input: Omit<NotifyInput, 'userId'>): Promise<void> {
    await this.inApp.notifyVolunteers(input);
    await this.publishToTopic({
      type: input.type,
      message: input.message,
      bundleId: input.bundleId,
    });
  }
}

export function getNotifier(): Notifier {
  const cfg = getConfig();
  if (cfg.notifierMode === 'sns' && cfg.snsTopicArn) {
    return new SnsNotifier({
      topicArn: cfg.snsTopicArn,
      region: cfg.awsRegion,
    });
  }
  return new InAppNotifier();
}
