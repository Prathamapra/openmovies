export const ADGUARD_DOH_URL = 'https://dns.adguard-dns.com/dns-query';
export const ADGUARD_DOT_HOST = 'dns.adguard-dns.com';

export function buildAdGuardDnsMobileConfig(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>DNSSettings</key>
      <dict>
        <key>DNSProtocol</key>
        <string>HTTPS</string>
        <key>ServerURL</key>
        <string>${ADGUARD_DOH_URL}</string>
        <key>ServerAddresses</key>
        <array>
          <string>94.140.14.14</string>
          <string>94.140.15.15</string>
        </array>
      </dict>
      <key>PayloadDescription</key>
      <string>Blocks ad and popup networks system-wide using AdGuard Encrypted DNS (DoH).</string>
      <key>PayloadDisplayName</key>
      <string>Open Movies · AdGuard DNS</string>
      <key>PayloadIdentifier</key>
      <string>com.openmovies.dns.adguard.doh</string>
      <key>PayloadType</key>
      <string>com.apple.dnsSettings.managed</string>
      <key>PayloadUUID</key>
      <string>7F42B91E-5D24-4A3F-9D6E-9A8421B730A1</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Encrypted DNS profile that blocks third-party ad and popup networks without iframe sandboxing.</string>
  <key>PayloadDisplayName</key>
  <string>Open Movies Ad &amp; Popup Blocker DNS</string>
  <key>PayloadIdentifier</key>
  <string>com.openmovies.dns.profile</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>A93E1B20-38C2-4E47-8B1F-4C22910E5D12</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  setHeader: (name: string, value: string) => void;
  send: (body: string) => void;
}

export default function handler(_req: unknown, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="OpenMovies-AdGuard-DNS.mobileconfig"'
  );
  res.status(200).send(buildAdGuardDnsMobileConfig());
}
