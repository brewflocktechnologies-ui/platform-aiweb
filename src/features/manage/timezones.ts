/** The timezones offered for a region (the template's `tzListForRegion`). */
export function tzListForRegion(region: string | undefined): string[] {
  const r = (region ?? '').toLowerCase();
  if (r.includes('india')) return ['Asia/Kolkata'];
  if (r.includes('uk') || r.includes('united kingdom')) return ['Europe/London'];
  if (r.includes('us') || r.includes('united states') || r.includes('america')) {
    return ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles'];
  }
  if (r.includes('singapore')) return ['Asia/Singapore'];
  if (r.includes('china')) return ['Asia/Shanghai'];
  if (r.includes('japan')) return ['Asia/Tokyo'];
  if (r.includes('europe') || r.includes('germany') || r.includes('france')) {
    return ['Europe/Berlin', 'Europe/Paris', 'Europe/London'];
  }
  return ['UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'Asia/Singapore'];
}

/** The timezone to select: the current one when the region offers it, else the first. */
export function pickTimezone(region: string | undefined, current: string): string {
  const list = tzListForRegion(region);
  return list.includes(current) ? current : (list[0] ?? 'UTC');
}
