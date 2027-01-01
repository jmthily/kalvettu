import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';

/** Amazon SES email delivery for family tree invitations */
@Injectable()
export class SesService {
  private client: SESClient;
  private fromEmail: string;

  constructor(private readonly config: ConfigService) {
    const region = this.config.get<string>('aws.region');
    this.client = new SESClient({ region });
    this.fromEmail = this.config.get<string>('ses.fromEmail') ?? 'noreply@example.com';
  }

  /** In dev, log links to the terminal instead of calling SES (unless SES_SEND_ENABLED=true). */
  private useDevConsole(): boolean {
    return (
      process.env.NODE_ENV !== 'production' &&
      process.env.SES_SEND_ENABLED !== 'true'
    );
  }

  async sendFamilyTreeInviteEmail(
    email: string,
    inviteLink: string,
    profileName: string,
    personName: string,
    relationshipLabel: string,
  ): Promise<void> {
    const subject = "You've been invited to contribute to our Kalvettu family tree";
    const text = `Hi ${personName},

You have been added to the family tree for ${profileName} as ${relationshipLabel}.

Please click the link below to confirm your details and contribute memories, photos, videos, or stories.

${inviteLink}

With love,
The Kalvettu Family`;

    const html = `<p>Hi ${personName},</p>
<p>You have been added to the family tree for <strong>${profileName}</strong> as <strong>${relationshipLabel}</strong>.</p>
<p>Please click the link below to confirm your details and contribute memories, photos, videos, or stories.</p>
<p><a href="${inviteLink}">Accept Invitation</a></p>
<p>With love,<br/>The Kalvettu Family</p>`;

    if (this.useDevConsole()) {
      console.log(`[SES] Invite to ${email}: ${inviteLink}`);
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }

  async sendPasswordResetEmail(email: string, resetLink: string): Promise<void> {
    const subject = 'Reset your Kalvettu admin password';
    const text = `You requested a password reset for your Kalvettu admin account.

Click the link below to set a new password. This link expires in 1 hour.

${resetLink}

If you did not request this, you can ignore this email.`;

    const html = `<p>You requested a password reset for your Kalvettu admin account.</p>
<p><a href="${resetLink}">Set a new password</a></p>
<p>This link expires in 1 hour.</p>
<p>If you did not request this, you can ignore this email.</p>`;

    if (this.useDevConsole()) {
      console.log(`[SES] Password reset to ${email}: ${resetLink}`);
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }

  async sendAdminInviteEmail(
    email: string,
    inviteLink: string,
  ): Promise<{ delivered: boolean; mode: 'ses' | 'console'; error?: string }> {
    const subject = "You've been invited to help manage Kalvettu memorials";
    const text = `You have been invited to help manage one or more memorial pages on Kalvettu.

Click the link below to set your password and accept. This link expires in 7 days.

${inviteLink}

If you did not expect this, you can ignore this email.`;

    const html = `<p>You have been invited to help manage one or more memorial pages on Kalvettu.</p>
<p><a href="${inviteLink}">Accept invitation &amp; set password</a></p>
<p>This link expires in 7 days.</p>
<p>If you did not expect this, you can ignore this email.</p>`;

    if (this.useDevConsole()) {
      console.log(`[SES] Admin invite to ${email}: ${inviteLink}`);
      return { delivered: false, mode: 'console' };
    }

    try {
      await this.client.send(
        new SendEmailCommand({
          Source: this.fromEmail,
          Destination: { ToAddresses: [email] },
          Message: {
            Subject: { Data: subject },
            Body: { Text: { Data: text }, Html: { Data: html } },
          },
        }),
      );
      return { delivered: true, mode: 'ses' };
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.error(`[SES] Admin invite failed for ${email}: ${error}`);
      return { delivered: false, mode: 'ses', error };
    }
  }

  async sendFamilyEditorInviteEmail(
    email: string,
    inviteLink: string,
    profileName: string,
    inviteeName: string,
    rootPersonName: string,
    includeChildren: boolean,
  ): Promise<void> {
    const scope = includeChildren
      ? `${rootPersonName} and their children`
      : rootPersonName;
    const subject = `You're invited to update family details for ${profileName}`;
    const text = `Hi ${inviteeName},

You've been invited to help update family tree details on the memorial for ${profileName}.

You can edit: ${scope}.

Open this link to accept and start editing (no password needed):

${inviteLink}

With love,
The Kalvettu Family`;

    const html = `<p>Hi ${inviteeName},</p>
<p>You've been invited to help update family tree details on the memorial for <strong>${profileName}</strong>.</p>
<p>You can edit: <strong>${scope}</strong>.</p>
<p><a href="${inviteLink}">Accept invitation &amp; edit details</a></p>
<p>With love,<br/>The Kalvettu Family</p>`;

    if (this.useDevConsole()) {
      console.log(`[SES] Family editor invite to ${email}: ${inviteLink}`);
      return;
    }

    try {
      await this.client.send(
        new SendEmailCommand({
          Source: this.fromEmail,
          Destination: { ToAddresses: [email] },
          Message: {
            Subject: { Data: subject },
            Body: { Text: { Data: text }, Html: { Data: html } },
          },
        }),
      );
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.error(`[SES] Family editor invite failed for ${email}: ${error}`);
      throw err;
    }
  }

  async sendFriendTributeInviteEmail(
    email: string,
    inviteLink: string,
    profileName: string,
    friendName: string,
  ): Promise<void> {
    const subject = `Share a memory of ${profileName} on Kalvettu`;
    const text = `Hi ${friendName},

You have been invited to share memories and tribute messages for ${profileName} on Kalvettu.

Please click the link below to accept and write your message.

${inviteLink}

With gratitude,
The Kalvettu Family`;

    const html = `<p>Hi ${friendName},</p>
<p>You have been invited to share memories and tribute messages for <strong>${profileName}</strong> on Kalvettu.</p>
<p><a href="${inviteLink}">Accept invitation & share a memory</a></p>
<p>With gratitude,<br/>The Kalvettu Family</p>`;

    if (this.useDevConsole()) {
      console.log(`[SES] Friend invite to ${email}: ${inviteLink}`);
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }
  async sendHymnLibraryReviewEmail(
    email: string,
    payload: {
      kind: 'new' | 'correction';
      title: string;
      category: string;
      proposedByEmail: string;
      memorialName?: string;
      note?: string;
      preview: string;
      reviewUrl: string;
    },
  ): Promise<void> {
    const kindLabel =
      payload.kind === 'correction'
        ? 'correction to an existing hymn'
        : 'new hymn for the shared pool';
    const subject = `Kalvettu hymn library: review ${kindLabel} — ${payload.title}`;
    const text = `A Kalvettu admin proposed a ${kindLabel}.

Title: ${payload.title}
Category: ${payload.category}
Proposed by: ${payload.proposedByEmail}${
      payload.memorialName ? `\nMemorial: ${payload.memorialName}` : ''
    }${payload.note ? `\nNote: ${payload.note}` : ''}

Preview:
${payload.preview}

Review and approve or reject:
${payload.reviewUrl}

Only ${email} can publish corrections to the shared Thevaram / thothirappadalkal pool.`;

    const html = `<p>A Kalvettu admin proposed a <strong>${kindLabel}</strong>.</p>
<p><strong>Title:</strong> ${payload.title}<br/>
<strong>Category:</strong> ${payload.category}<br/>
<strong>Proposed by:</strong> ${payload.proposedByEmail}${
      payload.memorialName
        ? `<br/><strong>Memorial:</strong> ${payload.memorialName}`
        : ''
    }${payload.note ? `<br/><strong>Note:</strong> ${payload.note}` : ''}</p>
<pre style="white-space:pre-wrap;background:#faf7f2;padding:12px;border-radius:8px;font-size:13px;">${payload.preview
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')}</pre>
<p><a href="${payload.reviewUrl}">Review pending hymns</a></p>
<p>Only the curator can publish corrections to the shared Thevaram / thothirappadalkal pool.</p>`;

    if (this.useDevConsole()) {
      console.log(
        `[SES] Hymn library review to ${email}: ${payload.kind} “${payload.title}” → ${payload.reviewUrl}`,
      );
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }

  async sendVoteOfThanksEmail(
    email: string,
    subject: string,
    text: string,
    html: string,
  ): Promise<void> {
    if (this.useDevConsole()) {
      console.log(`[SES] Vote of thanks to ${email}:\n${text}`);
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }

  async sendEventReminderEmail(
    email: string,
    memorialName: string,
    eventTitle: string,
    eventDate: string,
    location?: string,
    note?: string,
  ): Promise<void> {
    const subject = `${eventTitle} reminder — ${memorialName}`;
    const text = `This is a reminder for ${eventTitle} in memory of ${memorialName}.

Date: ${eventDate}${location ? `
Location: ${location}` : ''}${note ? `

Note: ${note}` : ''}`;

    const html = `<p>This is a reminder for <strong>${eventTitle}</strong> in memory of <strong>${memorialName}</strong>.</p><p><strong>Date:</strong> ${eventDate}</p>${location ? `<p><strong>Location:</strong> ${location}</p>` : ''}${note ? `<p><strong>Note:</strong> ${note}</p>` : ''}`;

    if (this.useDevConsole()) {
      console.log(`[SES] Event reminder to ${email}: ${eventTitle} (${eventDate})`);
      return;
    }

    await this.client.send(
      new SendEmailCommand({
        Source: this.fromEmail,
        Destination: { ToAddresses: [email] },
        Message: {
          Subject: { Data: subject },
          Body: { Text: { Data: text }, Html: { Data: html } },
        },
      }),
    );
  }

}
