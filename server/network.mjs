import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { X509Certificate } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import selfsigned from 'selfsigned';

const VIRTUAL_INTERFACE = /^(docker|br-|veth|virbr|vmnet|vboxnet|tun|tap|utun|zt|cni|flannel)/;

/** LAN addresses a phone could reach, physical interfaces first. */
export function lanAddresses() {
  const found = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? [])
      .filter((a) => a.family === 'IPv4' && !a.internal)
      .map((a) => ({ address: a.address, virtual: VIRTUAL_INTERFACE.test(name) })),
  );
  const physical = found.filter((a) => !a.virtual);
  return (physical.length ? physical : found).map((a) => a.address);
}

/**
 * Phones only expose motion sensors on HTTPS pages. Uses BMN_CERT/BMN_KEY when
 * set, otherwise a self-signed certificate that is cached in .certs.
 */
export async function loadCertificate(root) {
  const { BMN_CERT, BMN_KEY } = process.env;
  if (BMN_CERT && BMN_KEY) return { cert: await readFile(BMN_CERT), key: await readFile(BMN_KEY) };

  const dir = path.join(root, '.certs');
  const files = { cert: path.join(dir, 'cert.pem'), key: path.join(dir, 'key.pem') };
  const addresses = lanAddresses();
  try {
    const [cert, key] = await Promise.all([readFile(files.cert), readFile(files.key)]);
    const x509 = new X509Certificate(cert);
    const fresh = new Date(x509.validTo).getTime() > Date.now() + 86_400_000;
    if (fresh && addresses.every((ip) => x509.checkIP(ip))) return { cert, key };
  } catch {
    // none yet
  }

  const notAfterDate = new Date(Date.now() + 365 * 86_400_000);
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'Body Move Ninja (local)' }], {
    keySize: 2048,
    algorithm: 'sha256',
    notAfterDate,
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      {
        name: 'subjectAltName',
        altNames: [
          { type: 2, value: 'localhost' },
          { type: 7, ip: '127.0.0.1' },
          ...addresses.map((ip) => ({ type: 7, ip })),
        ],
      },
    ],
  });
  await mkdir(dir, { recursive: true });
  await writeFile(files.cert, pems.cert);
  await writeFile(files.key, pems.private, { mode: 0o600 });
  return { cert: pems.cert, key: pems.private };
}
