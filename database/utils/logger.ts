interface LogLevel {
    ERROR: 'error';
    WARN: 'warn';
    INFO: 'info';
    DEBUG: 'debug';
}

const LOG_LEVELS: LogLevel = {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug',
};

class Logger {
    private logLevel: string;

    constructor() {
        this.logLevel = process.env.LOG_LEVEL || 'info';
    }

    private shouldLog(level: string): boolean {
        const levels = ['error', 'warn', 'info', 'debug'];
        const currentLevelIndex = levels.indexOf(this.logLevel);
        const messageLevelIndex = levels.indexOf(level);

        return messageLevelIndex <= currentLevelIndex;
    }

    private formatMessage(level: string, message: string, ...args: any[]): string {
        const timestamp = new Date().toISOString();
        const formattedArgs = args.length > 0 ? ' ' + args.map(arg =>
            typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
        ).join(' ') : '';

        return `[${timestamp}] [${level.toUpperCase()}] ${message}${formattedArgs}`;
    }

    error(message: string, ...args: any[]): void {
        if (this.shouldLog(LOG_LEVELS.ERROR)) {
            console.error(this.formatMessage(LOG_LEVELS.ERROR, message, ...args));
        }
    }

    warn(message: string, ...args: any[]): void {
        if (this.shouldLog(LOG_LEVELS.WARN)) {
            console.warn(this.formatMessage(LOG_LEVELS.WARN, message, ...args));
        }
    }

    info(message: string, ...args: any[]): void {
        if (this.shouldLog(LOG_LEVELS.INFO)) {
            console.info(this.formatMessage(LOG_LEVELS.INFO, message, ...args));
        }
    }

    debug(message: string, ...args: any[]): void {
        if (this.shouldLog(LOG_LEVELS.DEBUG)) {
            console.debug(this.formatMessage(LOG_LEVELS.DEBUG, message, ...args));
        }
    }
}

export const logger = new Logger();