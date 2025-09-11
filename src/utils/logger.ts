export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  component: string;
  message: string;
  data?: any;
  error?: Error;
}

export class Logger {
  private static globalLevel: LogLevel = LogLevel.INFO;
  private readonly component: string;

  constructor(component: string) {
    this.component = component;
  }

  static setGlobalLevel(level: LogLevel): void {
    Logger.globalLevel = level;
  }

  static getGlobalLevel(): LogLevel {
    return Logger.globalLevel;
  }

  debug(message: string, data?: any): void {
    this.log(LogLevel.DEBUG, message, data);
  }

  info(message: string, data?: any): void {
    this.log(LogLevel.INFO, message, data);
  }

  warn(message: string, data?: any): void {
    this.log(LogLevel.WARN, message, data);
  }

  error(message: string, error?: Error | any, data?: any): void {
    const errorObj = error instanceof Error ? error : undefined;
    const dataObj = error instanceof Error ? data : error;
    this.log(LogLevel.ERROR, message, dataObj, errorObj);
  }

  private log(level: LogLevel, message: string, data?: any, error?: Error): void {
    if (level < Logger.globalLevel) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      component: this.component,
      message,
      data,
      error
    };

    this.output(entry);
  }

  private output(entry: LogEntry): void {
    const timestamp = entry.timestamp.toISOString();
    const levelName = LogLevel[entry.level];
    const prefix = `[${timestamp}] [${levelName}] [${entry.component}]`;

    const baseMessage = `${prefix} ${entry.message}`;

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(baseMessage, entry.data || '');
        break;
      case LogLevel.INFO:
        console.info(baseMessage, entry.data || '');
        break;
      case LogLevel.WARN:
        console.warn(baseMessage, entry.data || '');
        break;
      case LogLevel.ERROR:
        console.error(baseMessage, entry.error || entry.data || '');
        if (entry.error?.stack) {
          console.error('Stack trace:', entry.error.stack);
        }
        break;
    }
  }

  child(subComponent: string): Logger {
    return new Logger(`${this.component}:${subComponent}`);
  }
}