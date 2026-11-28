export const FREE_DAILY_LIMIT = 5;

const sameUtcDay = (a, b) =>
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate();

// analysisCount only counts for the day of lastAnalysisDate (UTC); resets daily
export function analysesUsedToday(user) {
    if (!user.lastAnalysisDate || !sameUtcDay(user.lastAnalysisDate, new Date())) return 0;
    return user.analysisCount || 0;
}

// User object safe to send to the client
export function publicUser(user) {
    const u = user.toObject ? user.toObject() : { ...user };
    delete u.password;
    u.analysisCount = analysesUsedToday(user);
    u.dailyLimit = u.plan === "pro" ? null : FREE_DAILY_LIMIT;
    return u;
}
