// utils/cidrUtils.js
// Expand IPv4 CIDR into array of hosts (excludes network and broadcast by default if possible)
function ipToNumber(ip) {
  return ip.split('.').reduce((acc, oct) => (acc << 8) + Number(oct), 0) >>> 0;
}
function numberToIp(num) {
  return [(num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255].join('.');
}

function expandCidr(cidr) {
  // cidr: "192.168.1.0/28"
  const parts = cidr.split('/');
  if (parts.length !== 2) return [];
  const baseIp = parts[0];
  const prefix = Number(parts[1]);
  if (isNaN(prefix) || prefix < 0 || prefix > 32) return [];
  const baseNum = ipToNumber(baseIp);
  const hostBits = 32 - prefix;
  if (hostBits > 30) {
    // Too many hosts; avoid creating massive arrays; return empty to be safe
    throw new Error('CIDR block too large. Please scan smaller ranges (e.g., /24 or smaller).');
  }
  const count = Math.pow(2, hostBits);
  const network = baseNum & (~0 << hostBits) >>> 0;
  const ips = [];
  for (let i = 1; i < count - 1; i++) {
    const ipNum = (network + i) >>> 0;
    ips.push(numberToIp(ipNum));
  }
  // If count <= 2 (like /31 or /32), include them directly
  if (ips.length === 0) {
    for (let i = 0; i < count; i++) {
      ips.push(numberToIp(network + i));
    }
  }
  return ips;
}

module.exports = {
  expandCidr
};
