import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import fs from 'fs';
import path from 'path';

export async function GET(
  request: Request,
  { params }: { params: { fileId: string } }
) {
  try {
    const file = await db.customPrintFile.findUnique({
      where: { id: params.fileId },
    });

    if (!file) {
      return NextResponse.json({ error: 'File record not found' }, { status: 404 });
    }

    // Remote URL (e.g. Cloudinary / S3)
    if (file.fileUrl.startsWith('http://') || file.fileUrl.startsWith('https://')) {
      const upstream = await fetch(file.fileUrl);
      if (!upstream.ok) {
        return NextResponse.json({ error: 'Unable to fetch remote file' }, { status: 502 });
      }
      const buf = await upstream.arrayBuffer();
      return new NextResponse(buf, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(file.filename)}"`,
        },
      });
    }

    // Local shared file resolution (BOS public/ or sibling Website public/)
    const relPath = file.fileUrl.replace(/^\/+/, '');
    const candidates = [
      path.resolve(process.cwd(), 'public', relPath),
      path.resolve(process.cwd(), '..', 'PrintX - Website', 'public', relPath),
    ];

    const resolvedPath = candidates.find((p) => {
      const normalizedPublic = path.resolve(path.dirname(p));
      return normalizedPublic.includes('public') && fs.existsSync(p);
    });

    if (resolvedPath) {
      const buffer = await fs.promises.readFile(resolvedPath);
      return new NextResponse(buffer, {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(file.filename)}"`,
        },
      });
    }

    // Fallback to live Website URL if deployed separately
    const websiteUrl = process.env.NEXT_PUBLIC_WEBSITE_URL;
    if (websiteUrl) {
      const upstream = await fetch(`${websiteUrl.replace(/\/$/, '')}${file.fileUrl}`);
      if (upstream.ok) {
        const buf = await upstream.arrayBuffer();
        return new NextResponse(buf, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${encodeURIComponent(file.filename)}"`,
          },
        });
      }
    }

    return NextResponse.json({ error: 'Original file not found on storage' }, { status: 404 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to read file' }, { status: 500 });
  }
}
