import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';

export function formatDate(date: string | Date, formatStr: string = 'MMM d, yyyy'): string {
    try {
        const dateObj = typeof date === 'string' ? parseISO(date) : date;
        if (!isValid(dateObj)) return 'Invalid date';
        return format(dateObj, formatStr);
    } catch {
        return 'Invalid date';
    }
}

export function formatRelativeTime(date: string | Date): string {
    try {
        const dateObj = typeof date === 'string' ? parseISO(date) : date;
        if (!isValid(dateObj)) return 'Invalid date';
        return formatDistanceToNow(dateObj, { addSuffix: true });
    } catch {
        return 'Invalid date';
    }
}

export function formatDateTime(date: string | Date): string {
    return formatDate(date, 'MMM d, yyyy h:mm a');
}

export function truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + '...';
}

export function formatUrl(url: string): string {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname + (urlObj.pathname !== '/' ? urlObj.pathname : '');
    } catch {
        return url;
    }
}

export function getEnvironmentColor(name: string): string {
    const colors: Record<string, string> = {
        production: 'bg-red-100 text-red-800',
        prod: 'bg-red-100 text-red-800',
        staging: 'bg-yellow-100 text-yellow-800',
        stage: 'bg-yellow-100 text-yellow-800',
        development: 'bg-green-100 text-green-800',
        dev: 'bg-green-100 text-green-800',
        test: 'bg-blue-100 text-blue-800',
        testing: 'bg-blue-100 text-blue-800',
    };

    return colors[name.toLowerCase()] || 'bg-gray-100 text-gray-800';
}

export function getStatusColor(isActive: boolean): string {
    return isActive
        ? 'bg-green-100 text-green-800'
        : 'bg-gray-100 text-gray-800';
}