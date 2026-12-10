import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as net from 'net';
import * as tls from 'tls';

@Injectable()
export class MailService {
  private readonly logger = new Logger('MailService');

  constructor(private configService: ConfigService) {}

  async sendOtpEmail(email: string, otp: string, fullName: string): Promise<boolean> {
    const mailWebhookUrl = this.configService.get<string>('MAIL_WEBHOOK_URL')?.trim();
    const mailWebhookSecret = this.configService.get<string>('MAIL_WEBHOOK_SECRET')?.trim() || '';
    const smtpHost = this.configService.get<string>('SMTP_HOST');
    const smtpPort = parseInt(this.configService.get<string>('SMTP_PORT') || '587', 10);
    const smtpUser = this.configService.get<string>('SMTP_USER');
    const smtpPass = this.configService.get<string>('SMTP_PASS');
    const smtpFrom = this.configService.get<string>('SMTP_FROM') || 'LogiSim Arena <no-reply@logisim.vn>';

    this.logger.log(`\n===============================================================`);
    this.logger.log(`📧 [LOGISIM ARENA - EMAIL VERIFICATION OTP]`);
    this.logger.log(`👤 Người nhận: ${fullName} <${email}>`);
    this.logger.log(`🔑 MÃ XÁC THỰC OTP: [ ${otp} ]`);
    this.logger.log(`⏰ Thời hạn hiệu lực: 5 phút`);
    this.logger.log(`===============================================================\n`);

    const subject = `[LogiSim Arena] Mã xác thực đăng ký tài khoản: ${otp}`;
    const html = this.buildEmailHtml(fullName, otp);

    if (mailWebhookUrl) {
      try {
        await this.sendViaWebhook({
          url: mailWebhookUrl,
          secret: mailWebhookSecret,
          to: email,
          subject,
          html,
          senderName: 'LogiSim Arena',
        });
        this.logger.log(`✅ Đã gửi email OTP qua HTTPS Webhook tới: ${email}`);
        return true;
      } catch (err: any) {
        this.logger.warn(`⚠️ Gửi email qua HTTPS Webhook thất bại (${err.message}).`);
        return false;
      }
    }

    const cleanUser = smtpUser?.trim();
    const cleanPass = smtpPass?.replace(/\s+/g, '');
    const isGmail = smtpHost?.toLowerCase().includes('gmail');
    const port = isGmail && smtpPort === 587 ? 465 : smtpPort;

    if (smtpHost && cleanUser && cleanPass && !cleanUser.includes('dien_email')) {
      try {
        await this.sendViaSmtp({
          host: smtpHost,
          port: port,
          user: cleanUser,
          pass: cleanPass,
          from: smtpFrom.includes('dien_email') ? `LogiSim Arena <${cleanUser}>` : smtpFrom,
          to: email,
          subject,
          html,
        });
        this.logger.log(`✅ Đã gửi email OTP thực tế tới: ${email}`);
        return true;
      } catch (err: any) {
        this.logger.warn(`⚠️ Gửi email qua SMTP thất bại (${err.message}). Đã sử dụng mã OTP từ console log.`);
        return false;
      }
    }

    return true;
  }

  private async sendViaWebhook(options: {
    url: string;
    secret: string;
    to: string;
    subject: string;
    html: string;
    senderName: string;
  }): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(options.url, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          secret: options.secret,
          to: options.to,
          subject: options.subject,
          html: options.html,
          senderName: options.senderName,
        }),
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
      }
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
      if (parsed && parsed.ok === false) {
        throw new Error(parsed.error || 'Webhook returned ok=false');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  private buildEmailHtml(fullName: string, otp: string): string {
    return `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #fdfdfe; border: 1px solid #dde2f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
        <div style="background: linear-gradient(135deg, #243a8a, #3b5bdb); padding: 28px 24px; text-align: center; color: #fff;">
          <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">LOGISIM ARENA</h1>
          <p style="margin: 6px 0 0; font-size: 13px; opacity: 0.9;">Nền tảng Mô phỏng Chuỗi cung ứng & Logistics Số</p>
        </div>
        <div style="padding: 32px 28px; color: #1b2240; line-height: 1.6;">
          <p style="font-size: 15px; margin-top: 0;">Xin chào <strong>${fullName}</strong>,</p>
          <p style="font-size: 14px; color: #4a5170;">Cảm ơn bạn đã đăng ký tham gia đấu trường mô phỏng <strong>LogiSim Arena</strong>. Dưới đây là mã xác thực OTP dùng để kích hoạt tài khoản sinh viên của bạn:</p>
          <div style="margin: 28px 0; text-align: center;">
            <span style="display: inline-block; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #3b5bdb; background: #f0f4ff; border: 2px dashed #7aa2ff; padding: 12px 28px; border-radius: 12px; font-family: monospace;">
              ${otp}
            </span>
          </div>
          <p style="font-size: 13px; color: #e5484d; text-align: center; margin-bottom: 24px;">
            ⚠️ Mã xác thực có hiệu lực trong vòng <strong>5 phút</strong>. Tuyệt đối không chia sẻ mã này cho người khác.
          </p>
          <hr style="border: 0; border-top: 1px solid #eef1f7; margin: 24px 0;" />
          <p style="font-size: 12px; color: #8d99b8; margin-bottom: 0;">
            Nếu bạn không yêu cầu đăng ký tài khoản này, vui lòng bỏ qua email. Hệ thống sẽ tự động hủy mã sau khi hết hạn.
          </p>
        </div>
      </div>
    `;
  }

  private sendViaSmtp(options: {
    host: string;
    port: number;
    user: string;
    pass: string;
    from: string;
    to: string;
    subject: string;
    html: string;
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      const isSecure = options.port === 465 || options.host.includes('gmail');
      const socket = isSecure
        ? tls.connect({ host: options.host, port: options.port === 587 ? 465 : options.port, rejectUnauthorized: false })
        : net.connect({ host: options.host, port: options.port });

      let step = 0;
      let buffer = '';

      const send = (cmd: string) => {
        socket.write(cmd + '\r\n');
      };

      socket.on('data', (data) => {
        buffer += data.toString();
        const lines = buffer.split('\r\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const code = parseInt(line.substring(0, 3), 10);
          if (isNaN(code) || line.charAt(3) === '-') continue;

          if (step === 0 && code === 220) {
            step++;
            send(`EHLO localhost`);
          } else if (step === 1 && code === 250) {
            step++;
            send(`AUTH LOGIN`);
          } else if (step === 2 && code === 334) {
            step++;
            send(Buffer.from(options.user).toString('base64'));
          } else if (step === 3 && code === 334) {
            step++;
            send(Buffer.from(options.pass).toString('base64'));
          } else if (step === 4 && code === 235) {
            step++;
            send(`MAIL FROM:<${options.user}>`);
          } else if (step === 5 && code === 250) {
            step++;
            send(`RCPT TO:<${options.to}>`);
          } else if (step === 6 && code === 250) {
            step++;
            send(`DATA`);
          } else if (step === 7 && code === 354) {
            step++;
            const msg = [
              `From: ${options.from}`,
              `To: ${options.to}`,
              `Subject: ${options.subject}`,
              `MIME-Version: 1.0`,
              `Content-Type: text/html; charset=UTF-8`,
              ``,
              options.html,
              `.`,
            ].join('\r\n');
            send(msg);
          } else if (step === 8 && code === 250) {
            step++;
            send(`QUIT`);
            socket.end();
            resolve();
          } else if (code >= 400) {
            socket.end();
            reject(new Error(`SMTP error ${code}: ${line}`));
          }
        }
      });

      socket.on('error', (err) => {
        reject(err);
      });

      socket.setTimeout(10000, () => {
        socket.end();
        reject(new Error('SMTP connection timed out (10s)'));
      });
    });
  }
}

