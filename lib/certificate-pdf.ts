import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import { credentialDate, skillLabel } from './credentials.ts';
import type { WalletCredential } from './credentials.ts';

export async function createCertificatePdf(credential: WalletCredential, verification: string, approvedName?: string) {
  const document = await PDFDocument.create();
  const page = document.addPage([842, 595]);
  const standard = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(.043, .071, .125);
  const gold = rgb(.78, .62, .24);
  page.drawRectangle({ x: 26, y: 26, width: 790, height: 543, borderColor: gold, borderWidth: 2 });
  page.drawText('NEXSKILL AI', { x: 63, y: 514, size: 20, font: bold, color: navy });
  page.drawText('Verified Skill Certificate', { x: 63, y: 424, size: 38, font: bold, color: navy });
  if (approvedName) {
    try {
      const width = standard.widthOfTextAtSize(approvedName, 18);
      page.drawText(approvedName, { x: 63, y: 402, size: Math.min(18, 650 * 18 / Math.max(1, width)), font: standard, color: navy });
    } catch { /* The standard PDF font cannot represent every writing system. */ }
  }
  page.drawText(skillLabel(credential.skill), { x: 63, y: 367, size: 26, font: standard, color: navy });
  page.drawText(`Independent JavaScript assessment | Score ${credential.score}%`, { x: 63, y: 324, size: 16, font: standard, color: navy });
  const qr = await document.embedPng(await QRCode.toBuffer(verification, { margin: 1 }));
  page.drawImage(qr, { x: 669, y: 123, width: 92, height: 92 });
  const lines = [
    'Assessment version ' + credential.version,
    'Issued ' + credentialDate(credential.issued_at) + ' | Expires ' + credentialDate(credential.expires_at),
    'Credential ID ' + credential.id,
    'Verification ' + verification,
    credential.publicly_shared ? 'Scan the code to check the current status.' : 'The verification link requires the holder to enable sharing.',
  ];
  lines.forEach((line, index) => page.drawText(line, { x: 63, y: 248 - index * 29, size: 12, font: standard, color: navy }));
  document.setTitle('NexSkill AI skill certificate');
  return document.save();
}
