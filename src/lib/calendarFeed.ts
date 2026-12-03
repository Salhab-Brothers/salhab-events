/** The address of the family's calendar subscription (a Supabase function that serves an .ics file). */
export const feedUrl = (apiUrl: string) => `${apiUrl.replace(/\/+$/, '')}/functions/v1/calendar`;

/** The same address with webcal: in front, which phones open as "subscribe to this calendar". */
export const webcalUrl = (url: string) => url.replace(/^https?:/, 'webcal:');
