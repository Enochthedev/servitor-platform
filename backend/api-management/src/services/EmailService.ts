export interface EmailOptions {
    to: string;
    subject: string;
    html: string;
    text?: string;
}

export interface PasswordResetEmailData {
    userName: string;
    resetUrl: string;
    expiryHours: number;
}

export class EmailService {
    private static readonly FROM_EMAIL = process.env.FROM_EMAIL || 'noreply@servitor.dev';
    private static readonly FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

    /**
     * Send email (placeholder implementation)
     * In production, this would integrate with services like SendGrid, AWS SES, etc.
     */
    static async sendEmail(options: EmailOptions): Promise<{ success: boolean; error?: string }> {
        try {
            // TODO: Implement actual email sending
            // For now, just log the email content
            console.log('📧 Email would be sent:');
            console.log(`To: ${options.to}`);
            console.log(`Subject: ${options.subject}`);
            console.log(`HTML: ${options.html}`);

            if (process.env.NODE_ENV === 'development') {
                console.log('Email sending is mocked in development mode');
            }

            return { success: true };
        } catch (error) {
            console.error('Email sending error:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown email error'
            };
        }
    }

    /**
     * Send password reset email
     */
    static async sendPasswordResetEmail(
        email: string,
        data: PasswordResetEmailData
    ): Promise<{ success: boolean; error?: string }> {
        const subject = 'Reset Your Servitor Password';

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Password Reset</title>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
                    .content { padding: 30px 20px; background: #f9fafb; }
                    .button { 
                        display: inline-block; 
                        background: #2563eb; 
                        color: white; 
                        padding: 12px 24px; 
                        text-decoration: none; 
                        border-radius: 6px; 
                        margin: 20px 0; 
                    }
                    .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 14px; }
                    .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 6px; margin: 20px 0; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>Servitor</h1>
                        <p>Password Reset Request</p>
                    </div>
                    
                    <div class="content">
                        <h2>Hello ${data.userName},</h2>
                        
                        <p>We received a request to reset your password for your Servitor account. If you didn't make this request, you can safely ignore this email.</p>
                        
                        <p>To reset your password, click the button below:</p>
                        
                        <div style="text-align: center;">
                            <a href="${data.resetUrl}" class="button">Reset Password</a>
                        </div>
                        
                        <p>Or copy and paste this link into your browser:</p>
                        <p style="word-break: break-all; background: #f3f4f6; padding: 10px; border-radius: 4px;">
                            ${data.resetUrl}
                        </p>
                        
                        <div class="warning">
                            <strong>⚠️ Important:</strong> This link will expire in ${data.expiryHours} hour${data.expiryHours > 1 ? 's' : ''} for security reasons.
                        </div>
                        
                        <p>If you're having trouble with the button above, copy and paste the URL into your web browser.</p>
                        
                        <p>For security reasons, we recommend:</p>
                        <ul>
                            <li>Using a strong, unique password</li>
                            <li>Not sharing your password with anyone</li>
                            <li>Enabling two-factor authentication when available</li>
                        </ul>
                    </div>
                    
                    <div class="footer">
                        <p>This email was sent by Servitor. If you didn't request this password reset, please contact our support team.</p>
                        <p>&copy; ${new Date().getFullYear()} Servitor. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
            Hello ${data.userName},

            We received a request to reset your password for your Servitor account.

            To reset your password, visit this link:
            ${data.resetUrl}

            This link will expire in ${data.expiryHours} hour${data.expiryHours > 1 ? 's' : ''} for security reasons.

            If you didn't request this password reset, you can safely ignore this email.

            Best regards,
            The Servitor Team
        `;

        return this.sendEmail({
            to: email,
            subject,
            html,
            text
        });
    }

    /**
     * Send welcome email to new users
     */
    static async sendWelcomeEmail(
        email: string,
        userName: string
    ): Promise<{ success: boolean; error?: string }> {
        const subject = 'Welcome to Servitor!';

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Welcome to Servitor</title>
                <style>
                    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: #2563eb; color: white; padding: 20px; text-align: center; }
                    .content { padding: 30px 20px; background: #f9fafb; }
                    .button { 
                        display: inline-block; 
                        background: #2563eb; 
                        color: white; 
                        padding: 12px 24px; 
                        text-decoration: none; 
                        border-radius: 6px; 
                        margin: 20px 0; 
                    }
                    .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 14px; }
                    .feature { background: white; padding: 15px; margin: 10px 0; border-radius: 6px; border-left: 4px solid #2563eb; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>🚀 Welcome to Servitor!</h1>
                        <p>Your API Performance & Security Platform</p>
                    </div>
                    
                    <div class="content">
                        <h2>Hello ${userName},</h2>
                        
                        <p>Welcome to Servitor! We're excited to help you monitor, optimize, and showcase your API performance and security.</p>
                        
                        <div style="text-align: center;">
                            <a href="${this.FRONTEND_URL}/dashboard" class="button">Get Started</a>
                        </div>
                        
                        <h3>What you can do with Servitor:</h3>
                        
                        <div class="feature">
                            <h4>📊 Real-time Monitoring</h4>
                            <p>Track your API's performance metrics including latency, throughput, and error rates.</p>
                        </div>
                        
                        <div class="feature">
                            <h4>🔒 Security Scanning</h4>
                            <p>Automated security scans to identify vulnerabilities and ensure OWASP compliance.</p>
                        </div>
                        
                        <div class="feature">
                            <h4>🤖 AI-Powered Insights</h4>
                            <p>Get intelligent recommendations for performance optimization and security improvements.</p>
                        </div>
                        
                        <div class="feature">
                            <h4>🌟 Public Showcase</h4>
                            <p>Create professional portfolios to demonstrate your API quality to employers and clients.</p>
                        </div>
                        
                        <p>Ready to get started? <a href="${this.FRONTEND_URL}/dashboard">Visit your dashboard</a> to begin monitoring your first API.</p>
                        
                        <p>If you have any questions, don't hesitate to reach out to our support team.</p>
                    </div>
                    
                    <div class="footer">
                        <p>Happy monitoring!</p>
                        <p>The Servitor Team</p>
                        <p>&copy; ${new Date().getFullYear()} Servitor. All rights reserved.</p>
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
            Welcome to Servitor, ${userName}!

            We're excited to help you monitor, optimize, and showcase your API performance and security.

            Get started: ${this.FRONTEND_URL}/dashboard

            What you can do with Servitor:
            - Real-time API performance monitoring
            - Automated security scanning and OWASP compliance
            - AI-powered optimization insights
            - Professional API portfolio showcase

            If you have any questions, don't hesitate to reach out to our support team.

            Happy monitoring!
            The Servitor Team
        `;

        return this.sendEmail({
            to: email,
            subject,
            html,
            text
        });
    }
}