import { NextResponse } from 'next/server';
import { writeFile, mkdir, unlink } from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { db } from '@/lib/db';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_STL_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_DB_MIRROR_BYTES = 15 * 1024 * 1024; // 15MB

function isValidStlBuffer(buffer: Buffer): boolean {
  if (buffer.length === 0) return false;
  const head = buffer.subarray(0, Math.min(256, buffer.length)).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('solid')) return buffer.length >= 15;
  return buffer.length >= 84;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const kind = String(formData.get('kind') || '').toLowerCase();

    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const isStlRequest = kind === 'stl' || ext === '.stl';
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.length === 0) {
      return NextResponse.json({ success: false, error: 'Uploaded file is empty' }, { status: 400 });
    }

    if (isStlRequest) {
      if (ext !== '.stl') {
        return NextResponse.json(
          { success: false, error: `Invalid STL file extension "${ext || 'none'}". Only .stl files are allowed.` },
          { status: 400 }
        );
      }
      if (buffer.length > MAX_STL_BYTES) {
        return NextResponse.json(
          { success: false, error: `STL file exceeds the 25MB limit (${(buffer.length / (1024 * 1024)).toFixed(1)}MB).` },
          { status: 400 }
        );
      }
      if (!isValidStlBuffer(buffer)) {
        return NextResponse.json(
          { success: false, error: 'Invalid or corrupted STL file content.' },
          { status: 400 }
        );
      }

      const assetId = `stl_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const storedFilename = `${assetId}.stl`;
      try {
        const modelsDir = path.join(process.cwd(), 'public', 'uploads', 'models');
        await mkdir(modelsDir, { recursive: true });
        await writeFile(path.join(modelsDir, storedFilename), buffer);
      } catch {
        // Ignore read-only FS errors in serverless environments (DB mirror holds the asset)
      }

      if (buffer.length <= MAX_DB_MIRROR_BYTES) {
        await db.setting.upsert({
          where: { key: `STL_ASSET:${assetId}` },
          update: {
            category: 'CAD_STL',
            value: JSON.stringify({
              id: assetId,
              originalName: file.name,
              storedFilename,
              size: buffer.length,
              mimeType: 'model/stl',
              base64: buffer.toString('base64'),
            }),
          },
          create: {
            key: `STL_ASSET:${assetId}`,
            category: 'CAD_STL',
            description: `Uploaded CAD STL asset for ${file.name}`,
            value: JSON.stringify({
              id: assetId,
              originalName: file.name,
              storedFilename,
              size: buffer.length,
              mimeType: 'model/stl',
              base64: buffer.toString('base64'),
            }),
          },
        });
      }

      return NextResponse.json({
        success: true,
        assetId,
        url: `/api/models/${assetId}`,
        localUrl: `/uploads/models/${storedFilename}`,
        filename: file.name,
        size: buffer.length,
      });
    }

    // Standard image/logo upload
    const safeExt = ext || '.png';
    if (!ALLOWED_IMAGE_EXTENSIONS.has(safeExt)) {
      return NextResponse.json(
        { success: false, error: `Unsupported file type "${safeExt}". Allowed: PNG, JPG, WEBP, GIF, SVG, STL.` },
        { status: 400 }
      );
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image file exceeds the 10MB limit.' },
        { status: 400 }
      );
    }

    const imgId = `img_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const filename = `logo-${Date.now()}${safeExt}`;
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
    };

    try {
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
      await mkdir(uploadsDir, { recursive: true });
      const filepath = path.join(uploadsDir, filename);
      await writeFile(filepath, buffer);
      return NextResponse.json({
        success: true,
        url: `/uploads/${filename}`,
        filename,
        size: buffer.length,
      });
    } catch {
      // Fallback to shared DB if serverless FS is read-only
      await db.setting.upsert({
        where: { key: `STL_ASSET:${imgId}` },
        update: {
          category: 'UPLOAD_IMAGE',
          value: JSON.stringify({
            id: imgId,
            originalName: file.name,
            storedFilename: filename,
            size: buffer.length,
            mimeType: mimeMap[safeExt] || 'image/png',
            base64: buffer.toString('base64'),
          }),
        },
        create: {
          key: `STL_ASSET:${imgId}`,
          category: 'UPLOAD_IMAGE',
          description: `Uploaded image ${file.name}`,
          value: JSON.stringify({
            id: imgId,
            originalName: file.name,
            storedFilename: filename,
            size: buffer.length,
            mimeType: mimeMap[safeExt] || 'image/png',
            base64: buffer.toString('base64'),
          }),
        },
      });
      return NextResponse.json({
        success: true,
        url: `/api/models/${imgId}`,
        filename,
        size: buffer.length,
      });
    }
  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to upload file' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const assetUrl = searchParams.get('url') || '';
    const match = assetUrl.match(/\/api\/models\/([a-zA-Z0-9_-]+)/);
    if (!match) {
      return NextResponse.json({ success: false, error: 'Invalid STL asset reference' }, { status: 400 });
    }
    const assetId = match[1];
    await db.setting.deleteMany({ where: { key: `STL_ASSET:${assetId}` } });
    const filePath = path.join(process.cwd(), 'public', 'uploads', 'models', `${assetId}.stl`);
    await unlink(filePath).catch(() => {});
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to remove asset' }, { status: 500 });
  }
}
