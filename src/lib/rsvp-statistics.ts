// A declined response represents the named guest only; accompanying guests are
// counted only for ATTENDING. Upserts keep one current response per browser token.
export function rsvpStatistics(rows: Array<{ attendance: string; guestCount: number }>) {
  return {
    responses: rows.length,
    attendingGuests: rows.reduce((sum, row) => sum + (row.attendance === "ATTENDING" ? row.guestCount : 0), 0),
    declinedGuests: rows.filter((row) => row.attendance === "DECLINED").length,
  };
}
