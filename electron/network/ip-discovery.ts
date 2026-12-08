import os from 'node:os';

/**
 * Find the addresses a phone on the same Wi-Fi can reach.
 * Ordered by how likely they are to be the church LAN address.
 */
export function listLocalAddresses(): string[] {
  const interfaces = os.networkInterfaces();
  const candidates: Array<{ address: string; score: number }> = [];

  for (const name of Object.keys(interfaces)) {
    const entries = interfaces[name] ?? [];
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue;
      candidates.push({ address: entry.address, score: scoreAddress(entry.address, name) });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).map((candidate) => candidate.address);
}

function scoreAddress(address: string, interfaceName: string): number {
  let score = 0;
  if (address.startsWith('192.168.')) score += 30;
  if (address.startsWith('10.')) score += 20;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) score += 15;
  // Wi-Fi adapters are usually named Wi-Fi / WLAN / wlan0.
  if (/wlan|wi-?fi|wlp|wl/i.test(interfaceName)) score += 10;
  // Virtual adapters (VirtualBox, Hyper-V, Docker) are unlikely to be the LAN.
  if (/virtual|vbox|vmnet|docker|hyper-v|vethernet/i.test(interfaceName)) score -= 20;
  if (address.startsWith('169.254.')) score -= 50;
  return score;
}

export function pickPrimaryAddress(): string | null {
  return listLocalAddresses()[0] ?? null;
}
